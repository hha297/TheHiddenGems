-- App roles on profiles (user | tester | admin) + seed default admin account.
-- Clients cannot change their own role (trigger). Admin APIs check profiles.role.

create extension if not exists pgcrypto with schema extensions;

do $$ begin
  create type public.app_role as enum ('user', 'tester', 'admin');
exception
  when duplicate_object then null;
end $$;

alter table public.profiles
  add column if not exists role public.app_role not null default 'user';

create index if not exists profiles_role_idx on public.profiles (role);

create or replace function public.enforce_profile_role_immutable()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and new.role is distinct from old.role
     and auth.role() <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'profiles.role is not client-writable';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_enforce_role on public.profiles;
create trigger profiles_enforce_role
  before update on public.profiles
  for each row
  execute function public.enforce_profile_role_immutable();

create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.role from public.profiles p where p.id = auth.uid()),
    'user'::public.app_role
  );
$$;

revoke all on function public.current_app_role() from public;
grant execute on function public.current_app_role() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Seed admin auth user (idempotent). Password: adminthehiddengems
-- Rotate this credential before any public launch.
-- ---------------------------------------------------------------------------

do $$
declare
  admin_id uuid := 'a0110000-0000-4000-8000-000000000001';
  admin_email text := 'admin@thehiddengems.net';
  existing_id uuid;
begin
  select id into existing_id from auth.users where email = admin_email limit 1;

  if existing_id is null then
    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      admin_id,
      'authenticated',
      'authenticated',
      admin_email,
      extensions.crypt('adminthehiddengems', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Hidden Gems Admin","display_name":"Admin"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      admin_id,
      admin_id,
      jsonb_build_object(
        'sub', admin_id::text,
        'email', admin_email,
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      admin_id::text,
      now(),
      now(),
      now()
    );

    existing_id := admin_id;
  end if;

  insert into public.profiles (id, username, display_name, role)
  values (
    existing_id,
    'hiddengems_admin',
    'Admin',
    'admin'
  )
  on conflict (id) do update
    set role = 'admin',
        display_name = coalesce(public.profiles.display_name, excluded.display_name);

  update public.profiles
  set username = 'hiddengems_admin'
  where id = existing_id
    and (
      username is distinct from 'hiddengems_admin'
      and not exists (
        select 1 from public.profiles p2
        where p2.username = 'hiddengems_admin' and p2.id <> existing_id
      )
    );
end;
$$;

comment on column public.profiles.role is
  'App role: user (default), tester, admin. Not writable by clients.';
