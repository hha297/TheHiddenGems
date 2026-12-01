-- Allow privileged DB roles (not end-user JWT clients) to change moderation_status.
-- Client JWTs still blocked unless role is service_role.

create or replace function public.enforce_place_privilege_columns()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    if new.moderation_status is distinct from old.moderation_status then
      if coalesce(auth.role(), '') = 'service_role'
         or current_user in ('postgres', 'supabase_admin')
         or current_setting('role', true) = 'service_role' then
        return new;
      end if;
      raise exception 'moderation_status cannot be changed by clients'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.enforce_post_privilege_columns()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    if new.moderation_status is distinct from old.moderation_status then
      if coalesce(auth.role(), '') = 'service_role'
         or current_user in ('postgres', 'supabase_admin')
         or current_setting('role', true) = 'service_role' then
        return new;
      end if;
      raise exception 'moderation_status cannot be changed by clients'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
