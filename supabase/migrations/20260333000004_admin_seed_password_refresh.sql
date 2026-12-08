-- Ensure default admin exists with the current seed password.
-- Email: admin@thehiddengems.net
-- Password: adminthehiddengems.net
-- Rotate before public launch.

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  admin_id uuid := 'a0110000-0000-4000-8000-000000000001';
  admin_email text := 'admin@thehiddengems.net';
  admin_password text := 'adminthehiddengems.net';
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
      extensions.crypt(admin_password, extensions.gen_salt('bf')),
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
  else
    update auth.users
    set
      encrypted_password = extensions.crypt(admin_password, extensions.gen_salt('bf')),
      email_confirmed_at = coalesce(email_confirmed_at, now()),
      updated_at = now()
    where id = existing_id;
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
