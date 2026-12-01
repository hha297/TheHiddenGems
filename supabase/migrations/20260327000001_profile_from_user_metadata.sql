-- Prefer full_name / name / display_name from auth user metadata when creating profiles.
-- Keeps OAuth and email registration display names accurate without overwriting later edits.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  final_username text;
  meta_name text;
  meta_avatar text;
begin
  base_username := coalesce(
    nullif(regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9_]', '', 'g'), ''),
    'user'
  );
  final_username := substr(base_username, 1, 24) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);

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
