-- Moderation audit trail + comment moderation_status for hide/restore.
-- Place/post visibility already uses moderation_status (approved = public).

-- ---------------------------------------------------------------------------
-- Comments: add moderation_status (default approved for existing rows)
-- ---------------------------------------------------------------------------

alter table public.comments
  add column if not exists moderation_status public.moderation_status not null default 'approved';

create index if not exists comments_moderation_idx
  on public.comments (moderation_status);

drop policy if exists "comments_select_visible_post" on public.comments;
create policy "comments_select_visible_post"
  on public.comments for select
  using (
    author_id = auth.uid()
    or (
      moderation_status = 'approved'
      and exists (
        select 1
        from public.posts p
        where p.id = post_id
          and (
            p.author_id = auth.uid()
            or (
              p.status = 'published'
              and p.visibility = 'public'
              and p.moderation_status = 'approved'
            )
          )
      )
    )
  );

-- Clients must not self-approve / unflag comments.
create or replace function public.enforce_comment_privilege_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and new.moderation_status is distinct from old.moderation_status
     and auth.role() <> 'service_role' then
    raise exception 'moderation_status is not client-writable';
  end if;
  return new;
end;
$$;

drop trigger if exists comments_enforce_privilege_columns on public.comments;
create trigger comments_enforce_privilege_columns
  before update on public.comments
  for each row
  execute function public.enforce_comment_privilege_columns();

-- ---------------------------------------------------------------------------
-- Audit log (service_role only)
-- ---------------------------------------------------------------------------

create table if not exists public.moderation_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_type text not null check (target_type in ('place', 'post', 'comment', 'user', 'report')),
  target_id uuid not null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists moderation_audit_log_created_idx
  on public.moderation_audit_log (created_at desc);

create index if not exists moderation_audit_log_target_idx
  on public.moderation_audit_log (target_type, target_id);

alter table public.moderation_audit_log enable row level security;

revoke all on table public.moderation_audit_log from anon, authenticated;
grant all on table public.moderation_audit_log to service_role;

comment on table public.moderation_audit_log is
  'Admin moderation actions. Access via service role only.';
