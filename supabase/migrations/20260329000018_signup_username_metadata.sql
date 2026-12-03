-- Prefer an explicit username from auth user metadata when creating profiles.
-- Falls back to the previous email-derived unique username when missing/invalid/taken.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  final_username text;
  preferred_username text;
  meta_name text;
  meta_avatar text;
begin
  preferred_username := nullif(
    lower(trim(coalesce(new.raw_user_meta_data->>'username', ''))),
    ''
  );

  if preferred_username is not null
     and preferred_username ~ '^[a-z0-9_]{3,32}$'
     and not exists (
       select 1 from public.profiles p where p.username = preferred_username
     )
  then
    final_username := preferred_username;
  else
    base_username := coalesce(
      nullif(regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9_]', '', 'g'), ''),
      'user'
    );
    final_username := substr(base_username, 1, 24) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  meta_name := nullif(trim(coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    new.raw_user_meta_data->>'display_name',
    ''
  )), '');

  meta_avatar := nullif(trim(coalesce(
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'picture',
    ''
  )), '');

  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id,
    final_username,
    coalesce(meta_name, split_part(new.email, '@', 1)),
    meta_avatar
  );

  return new;
end;
$$;
