-- Phase 3 Trust: place verification (independent of moderation) + edit suggestions.
-- Also denormalizes places.save_count for discovery ranking.

-- ---------------------------------------------------------------------------
-- Verification status (separate from moderation_status)
-- ---------------------------------------------------------------------------

do $$
begin
  create type public.place_verification_status as enum (
    'unverified',
    'verified',
    'needs_review'
  );
exception
  when duplicate_object then null;
end;
$$;

alter table public.places
  add column if not exists verification_status public.place_verification_status
    not null default 'unverified';

alter table public.places
  add column if not exists last_verified_at timestamptz null;

alter table public.places
  add column if not exists verified_by uuid null references public.profiles (id) on delete set null;

alter table public.places
  add column if not exists save_count integer not null default 0;

create index if not exists places_verification_status_idx
  on public.places (verification_status)
  where status = 'published' and moderation_status = 'approved';

create index if not exists places_last_verified_at_idx
  on public.places (last_verified_at desc nulls last)
  where verification_status = 'verified'
    and status = 'published'
    and moderation_status = 'approved';

create index if not exists places_save_count_idx
  on public.places (save_count desc, created_at desc)
  where status = 'published' and moderation_status = 'approved';

-- Backfill save_count
update public.places p
set save_count = coalesce(s.cnt, 0)
from (
  select place_id, count(*)::integer as cnt
  from public.saved_places
  group by place_id
) s
where p.id = s.place_id;

-- ---------------------------------------------------------------------------
-- Freeze verification + save_count from client JWTs (service_role may update)
-- ---------------------------------------------------------------------------

create or replace function public.enforce_place_privilege_columns()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    if new.moderation_status is distinct from old.moderation_status
       or new.verification_status is distinct from old.verification_status
       or new.last_verified_at is distinct from old.last_verified_at
       or new.verified_by is distinct from old.verified_by
       or new.save_count is distinct from old.save_count then
      if coalesce(auth.role(), '') = 'service_role'
         or current_user in ('postgres', 'supabase_admin')
         or current_setting('role', true) = 'service_role' then
        return new;
      end if;
      raise exception 'privileged place columns cannot be changed by clients'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- save_count maintenance
-- ---------------------------------------------------------------------------

create or replace function public.places_refresh_save_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_id uuid;
begin
  target_id := coalesce(new.place_id, old.place_id);
  update public.places p
  set save_count = (
    select count(*)::integer
    from public.saved_places sp
    where sp.place_id = target_id
  )
  where p.id = target_id;
  return coalesce(new, old);
end;
$$;

drop trigger if exists saved_places_refresh_save_count on public.saved_places;
create trigger saved_places_refresh_save_count
  after insert or delete on public.saved_places
  for each row
  execute function public.places_refresh_save_count();

-- ---------------------------------------------------------------------------
-- Verification history
-- ---------------------------------------------------------------------------

create table if not exists public.place_verification_events (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('verify', 'revoke', 'needs_review', 'reverify')),
  from_status public.place_verification_status,
  to_status public.place_verification_status not null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists place_verification_events_place_idx
  on public.place_verification_events (place_id, created_at desc);

alter table public.place_verification_events enable row level security;

drop policy if exists "place_verification_events_select_public" on public.place_verification_events;
create policy "place_verification_events_select_public"
  on public.place_verification_events for select
  using (
    exists (
      select 1 from public.places p
      where p.id = place_id
        and (
          p.created_by = auth.uid()
          or (p.status = 'published' and p.moderation_status = 'approved')
        )
    )
  );

grant select on table public.place_verification_events to anon, authenticated, service_role;
grant insert, update, delete on table public.place_verification_events to service_role;

-- ---------------------------------------------------------------------------
-- Edit suggestions (structured patch; never auto-applied)
-- ---------------------------------------------------------------------------

create table if not exists public.place_edit_suggestions (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  submitted_by uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'conflict')),
  proposed_changes jsonb not null,
  base_snapshot jsonb not null,
  base_updated_at timestamptz not null,
  reviewer_id uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  applied_changes jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint place_edit_suggestions_changes_object
    check (jsonb_typeof(proposed_changes) = 'object'),
  constraint place_edit_suggestions_snapshot_object
    check (jsonb_typeof(base_snapshot) = 'object')
);

create index if not exists place_edit_suggestions_place_status_idx
  on public.place_edit_suggestions (place_id, status, created_at desc);

create index if not exists place_edit_suggestions_pending_idx
  on public.place_edit_suggestions (created_at asc)
  where status = 'pending';

-- One pending suggestion per user per place
create unique index if not exists place_edit_suggestions_one_pending_per_user
  on public.place_edit_suggestions (place_id, submitted_by)
  where status = 'pending';

alter table public.place_edit_suggestions enable row level security;

drop policy if exists "place_edit_suggestions_select_own_or_public_place" on public.place_edit_suggestions;
create policy "place_edit_suggestions_select_own_or_public_place"
  on public.place_edit_suggestions for select
  to authenticated
  using (
    submitted_by = auth.uid()
    or exists (
      select 1 from public.profiles pr
      where pr.id = auth.uid() and pr.role = 'admin'
    )
  );

drop policy if exists "place_edit_suggestions_insert_own" on public.place_edit_suggestions;
create policy "place_edit_suggestions_insert_own"
  on public.place_edit_suggestions for insert
  to authenticated
  with check (
    submitted_by = auth.uid()
    and exists (
      select 1 from public.places p
      where p.id = place_id
        and p.status = 'published'
        and p.moderation_status = 'approved'
        and p.created_by <> auth.uid()
    )
  );

-- Users cannot update status themselves; service_role / admin API only
grant select, insert on table public.place_edit_suggestions to authenticated;
grant all on table public.place_edit_suggestions to service_role;

create trigger place_edit_suggestions_set_updated_at
  before update on public.place_edit_suggestions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Outdated reports → needs_review (3 distinct reporters on verified places)
-- ---------------------------------------------------------------------------

create or replace function public.places_maybe_needs_review_from_reports()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  reporter_count integer;
  current_status public.place_verification_status;
begin
  if new.target_type <> 'place' then
    return new;
  end if;
  if new.reason not like 'outdated_%' then
    return new;
  end if;

  select p.verification_status into current_status
  from public.places p
  where p.id = new.target_id;

  if current_status is distinct from 'verified' then
    return new;
  end if;

  select count(distinct r.reporter_id)::integer into reporter_count
  from public.reports r
  where r.target_type = 'place'
    and r.target_id = new.target_id
    and r.reason like 'outdated_%'
    and r.status in ('open', 'reviewing');

  if reporter_count >= 3 then
    update public.places
    set
      verification_status = 'needs_review',
      updated_at = now()
    where id = new.target_id
      and verification_status = 'verified';

    if found then
      insert into public.place_verification_events (
        place_id, actor_id, action, from_status, to_status, note
      ) values (
        new.target_id,
        null,
        'needs_review',
        'verified',
        'needs_review',
        'auto: >=3 distinct outdated reports'
      );
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists reports_place_needs_review on public.reports;
create trigger reports_place_needs_review
  after insert on public.reports
  for each row
  execute function public.places_maybe_needs_review_from_reports();

-- ---------------------------------------------------------------------------
-- Notification types for suggestion outcomes
-- ---------------------------------------------------------------------------

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (
    type in (
      'new_follower',
      'followed_place',
      'followed_contribution',
      'contribution_liked',
      'contribution_commented',
      'place_contribution',
      'report_reviewed_action',
      'report_reviewed_no_action',
      'report_closed',
      'report_resolved',
      'report_dismissed',
      'content_hidden',
      'content_removed',
      'content_restored',
      'place_suggestion_approved',
      'place_suggestion_rejected'
    )
  );

-- Helpful index for trending windows
create index if not exists likes_place_created_idx
  on public.likes (target_id, created_at desc)
  where target_type = 'place';

create index if not exists saved_places_created_idx
  on public.saved_places (place_id, created_at desc);

create index if not exists posts_place_created_approved_idx
  on public.posts (place_id, created_at desc)
  where status = 'published'
    and visibility = 'public'
    and moderation_status = 'approved';
