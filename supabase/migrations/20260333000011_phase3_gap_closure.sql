-- Phase 3 gap closure: report dedupe (C4), coordinate visibility (P5),
-- content versioning (B1), freshness processing (A2), outdated report window (C3),
-- approximate-area fields (P2/P3), legacy profile parity note (A5/P6).
-- New migration only — does not edit applied migrations.

-- ---------------------------------------------------------------------------
-- C4: Report deduplication
-- Identity = (reporter, target_type, target_id, reason) while open/reviewing.
-- Resolved/dismissed rows stay in history and do not block future reports.
-- ---------------------------------------------------------------------------

alter table public.reports
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists reports_set_updated_at on public.reports;
create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

-- Soft-reconcile historical duplicates (keep newest open/reviewing per key).
with ranked as (
  select
    id,
    row_number() over (
      partition by reporter_id, target_type, target_id, reason
      order by created_at desc, id desc
    ) as rn
  from public.reports
  where status in ('open', 'reviewing')
)
update public.reports r
set
  status = 'dismissed',
  details = trim(both E'\n' from coalesce(r.details, '') || E'\n[system] duplicate_reconciled'),
  updated_at = now()
from ranked
where r.id = ranked.id
  and ranked.rn > 1;

create unique index if not exists reports_active_dedupe_uidx
  on public.reports (reporter_id, target_type, target_id, reason)
  where status in ('open', 'reviewing');

create index if not exists reports_outdated_window_idx
  on public.reports (target_id, reason, created_at desc)
  where target_type = 'place'
    and status in ('open', 'reviewing')
    and reason like 'outdated_%';

-- Upsert RPC — concurrent-safe; updates details on duplicate open issue.
create or replace function public.submit_or_update_report(
  p_target_type text,
  p_target_id uuid,
  p_reason text,
  p_details text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
  v_row public.reports%rowtype;
  v_created boolean := false;
begin
  if viewer is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  if p_target_type not in ('place', 'post', 'media', 'user') then
    raise exception 'invalid_target_type' using errcode = '22023';
  end if;

  if nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'invalid_reason' using errcode = '22023';
  end if;

  with upserted as (
    insert into public.reports (
      reporter_id, target_type, target_id, reason, details, status
    ) values (
      viewer,
      p_target_type,
      p_target_id,
      btrim(p_reason),
      nullif(btrim(coalesce(p_details, '')), ''),
      'open'
    )
    on conflict (reporter_id, target_type, target_id, reason)
      where (status in ('open', 'reviewing'))
    do update
      set
        details = coalesce(
          nullif(btrim(coalesce(excluded.details, '')), ''),
          public.reports.details
        ),
        updated_at = now()
    returning *, (xmax = 0) as inserted
  )
  select
    id, reporter_id, target_type, target_id, reason, details, status, created_at, updated_at,
    inserted
  into
    v_row.id, v_row.reporter_id, v_row.target_type, v_row.target_id, v_row.reason,
    v_row.details, v_row.status, v_row.created_at, v_row.updated_at, v_created
  from upserted;

  return jsonb_build_object(
    'id', v_row.id,
    'created', v_created,
    'status', v_row.status,
    'reason', v_row.reason,
    'targetType', v_row.target_type,
    'targetId', v_row.target_id
  );
end;
$$;

revoke all on function public.submit_or_update_report(text, uuid, text, text) from public;
grant execute on function public.submit_or_update_report(text, uuid, text, text)
  to authenticated, service_role;

comment on function public.submit_or_update_report is
  'C4: create or update an open/reviewing report for the same issue identity; concurrent-safe.';

-- ---------------------------------------------------------------------------
-- P5 + P2/P3: Coordinate visibility + approximate area metadata
-- ---------------------------------------------------------------------------

alter table public.places
  add column if not exists coordinate_visibility text not null default 'exact';

alter table public.places
  drop constraint if exists places_coordinate_visibility_check;

alter table public.places
  add constraint places_coordinate_visibility_check
  check (coordinate_visibility in ('exact', 'approximate', 'hidden'));

alter table public.places
  add column if not exists approximate_area_name text null;

alter table public.places
  add column if not exists public_location_note text null;

comment on column public.places.coordinate_visibility is
  'Public coordinate policy: exact | approximate (~100m) | hidden. Canonical location stays internal.';
comment on column public.places.approximate_area_name is
  'Optional public area label when street address is inappropriate (nature/trails/sensitive).';
comment on column public.places.public_location_note is
  'Public-facing access/area description that must not imply exact pin when visibility is approximate/hidden.';

-- Default protected_area creations toward approximate (explicit opt-out still allowed).
create or replace function public.places_default_protected_coordinate_visibility()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT'
     and new.place_type = 'protected_area'
     and new.coordinate_visibility = 'exact' then
    new.coordinate_visibility := 'approximate';
  end if;
  if tg_op = 'UPDATE'
     and new.place_type is distinct from old.place_type
     and new.place_type = 'protected_area'
     and new.coordinate_visibility = 'exact'
     and old.coordinate_visibility = 'exact' then
    new.coordinate_visibility := 'approximate';
  end if;
  return new;
end;
$$;

drop trigger if exists places_default_protected_coordinate_visibility on public.places;
create trigger places_default_protected_coordinate_visibility
  before insert or update of place_type on public.places
  for each row execute function public.places_default_protected_coordinate_visibility();

create or replace function public.viewer_can_see_exact_coordinates(
  p_created_by uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is not null
    and (
      auth.uid() = p_created_by
      or exists (
        select 1 from public.profiles pr
        where pr.id = auth.uid() and pr.role = 'admin'
      )
    );
$$;

create or replace function public.place_public_longitude(
  p_location geography,
  p_visibility text,
  p_created_by uuid
)
returns double precision
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_location is null then null
    when public.viewer_can_see_exact_coordinates(p_created_by) then ST_X(p_location::geometry)
    when coalesce(p_visibility, 'exact') = 'hidden' then null
    when coalesce(p_visibility, 'exact') = 'approximate'
      then round(ST_X(p_location::geometry)::numeric, 3)::double precision
    else ST_X(p_location::geometry)
  end;
$$;

create or replace function public.place_public_latitude(
  p_location geography,
  p_visibility text,
  p_created_by uuid
)
returns double precision
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_location is null then null
    when public.viewer_can_see_exact_coordinates(p_created_by) then ST_Y(p_location::geometry)
    when coalesce(p_visibility, 'exact') = 'hidden' then null
    when coalesce(p_visibility, 'exact') = 'approximate'
      then round(ST_Y(p_location::geometry)::numeric, 3)::double precision
    else ST_Y(p_location::geometry)
  end;
$$;

-- ---------------------------------------------------------------------------
-- B1: Content version for suggestion concurrency (covers category joins too)
-- ---------------------------------------------------------------------------

alter table public.places
  add column if not exists content_version bigint not null default 1;

alter table public.place_edit_suggestions
  add column if not exists base_content_version bigint null;

create or replace function public.places_bump_content_version()
returns trigger
language plpgsql
as $$
begin
  if tg_op <> 'UPDATE' then
    return new;
  end if;

  if new.name is distinct from old.name
     or new.description is distinct from old.description
     or new.location is distinct from old.location
     or new.address_line is distinct from old.address_line
     or new.locality is distinct from old.locality
     or new.region is distinct from old.region
     or new.country_code is distinct from old.country_code
     or new.place_type is distinct from old.place_type
     or new.coordinate_visibility is distinct from old.coordinate_visibility
     or new.approximate_area_name is distinct from old.approximate_area_name
     or new.public_location_note is distinct from old.public_location_note
     or new.status is distinct from old.status then
    new.content_version := coalesce(old.content_version, 1) + 1;
    -- set_updated_at already runs; ensure stamp even if only content_version mattered
    new.updated_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists places_bump_content_version on public.places;
create trigger places_bump_content_version
  before update on public.places
  for each row execute function public.places_bump_content_version();

-- Category changes must participate in concurrency (bump place updated_at + version).
create or replace function public.place_categories_bump_place_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid := coalesce(new.place_id, old.place_id);
begin
  update public.places
  set
    content_version = coalesce(content_version, 1) + 1,
    updated_at = now()
  where id = pid;
  return coalesce(new, old);
end;
$$;

drop trigger if exists place_categories_bump_place_version on public.place_categories;
create trigger place_categories_bump_place_version
  after insert or update or delete on public.place_categories
  for each row execute function public.place_categories_bump_place_version();

-- Self-approve guard at DB level (B3)
create or replace function public.place_edit_suggestions_reject_self_review()
returns trigger
language plpgsql
as $$
begin
  if new.status is distinct from old.status
     and new.status in ('approved', 'rejected', 'conflict')
     and new.reviewer_id is not null
     and new.reviewer_id = new.submitted_by then
    raise exception 'cannot_review_own' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists place_edit_suggestions_reject_self_review on public.place_edit_suggestions;
create trigger place_edit_suggestions_reject_self_review
  before update on public.place_edit_suggestions
  for each row execute function public.place_edit_suggestions_reject_self_review();

-- ---------------------------------------------------------------------------
-- A2: Expand scoped invalidation + idempotent expiry batch job
-- ---------------------------------------------------------------------------

create or replace function public.places_invalidate_field_verification_on_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fields text[] := array[]::text[];
  f text;
begin
  if tg_op <> 'UPDATE' then
    return new;
  end if;

  if new.name is distinct from old.name then
    fields := array_append(fields, 'name');
  end if;
  if new.address_line is distinct from old.address_line
     or new.locality is distinct from old.locality
     or new.region is distinct from old.region
     or new.country_code is distinct from old.country_code
     or new.approximate_area_name is distinct from old.approximate_area_name then
    fields := array_append(fields, 'address');
  end if;
  if new.location is distinct from old.location
     or new.coordinate_visibility is distinct from old.coordinate_visibility
     or new.public_location_note is distinct from old.public_location_note then
    fields := array_append(fields, 'location');
  end if;
  if new.description is distinct from old.description then
    fields := array_append(fields, 'description');
  end if;
  -- Place type change: recalculate existence/location requirements without inventing a type.
  if new.place_type is distinct from old.place_type then
    fields := array_append(fields, 'existence');
    fields := array_append(fields, 'location');
  end if;

  foreach f in array fields loop
    insert into public.place_field_verification (place_id, field_key, last_changed_at, status)
    values (new.id, f, now(), 'unverified')
    on conflict (place_id, field_key) do update
      set last_changed_at = now(),
          admin_override = null,
          admin_override_by = null,
          admin_override_at = null,
          admin_override_note = null,
          status = 'unverified',
          updated_at = now();

    update public.place_field_confirmations
    set
      is_active = false,
      invalidated_at = now(),
      invalidation_reason = 'field_changed',
      updated_at = now()
    where place_id = new.id
      and field_key = f
      and is_active;

    insert into public.place_verification_events (
      place_id, actor_id, action, field_key, from_status, to_status, note
    )
    select
      new.id,
      new.updated_by,
      'field_changed',
      f,
      null,
      'unverified',
      'content_edit'
    where not exists (
      select 1
      from public.place_verification_events e
      where e.place_id = new.id
        and e.field_key = f
        and e.action = 'field_changed'
        and e.note = 'content_edit'
        and e.created_at > now() - interval '2 seconds'
    );

    perform public.recalculate_place_field_verification(new.id, f, new.updated_by, 'after_edit');
  end loop;

  return new;
end;
$$;

-- C3: 90-day rolling window for outdated report threshold.
-- Rationale: seasonal travel cadence — long enough for multiple visitors,
-- short enough that stale pile-ons stop driving Needs Review.

create or replace function public.outdated_report_window_interval()
returns interval
language sql
immutable
as $$
  select interval '90 days';
$$;

create or replace function public.recalculate_place_field_verification(
  p_place_id uuid,
  p_field_key text,
  p_actor_id uuid default null,
  p_note text default null
)
returns public.place_verification_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cutoff timestamptz;
  v_confirm_count integer := 0;
  v_disagree_count integer := 0;
  v_report_count integer := 0;
  v_last_confirmed timestamptz;
  v_last_changed timestamptz;
  v_override public.place_verification_status;
  v_prev public.place_verification_status;
  v_next public.place_verification_status;
  v_recently_changed boolean := false;
  v_freshness_days integer;
  v_required boolean;
  v_any_needs_review boolean;
  v_all_verified boolean;
  v_req text;
begin
  v_freshness_days := public.place_field_freshness_days(p_field_key);
  v_cutoff := now() - make_interval(days => v_freshness_days);

  select
    pfv.status,
    pfv.last_changed_at,
    pfv.admin_override
  into v_prev, v_last_changed, v_override
  from public.place_field_verification pfv
  where pfv.place_id = p_place_id and pfv.field_key = p_field_key;

  if not found then
    v_prev := 'unverified';
    v_last_changed := null;
    v_override := null;
  end if;

  v_recently_changed := v_last_changed is not null and v_last_changed > v_cutoff
    and not exists (
      select 1 from public.place_field_confirmations c
      where c.place_id = p_place_id
        and c.field_key = p_field_key
        and c.is_active
        and c.stance = 'confirm'
        and c.created_at >= v_last_changed
    );

  select count(*)::integer into v_confirm_count
  from public.place_field_confirmations c
  join public.profiles pr on pr.id = c.user_id
  where c.place_id = p_place_id
    and c.field_key = p_field_key
    and c.is_active
    and c.stance = 'confirm'
    and c.created_at >= v_cutoff
    and pr.id is not null;

  select count(*)::integer into v_disagree_count
  from public.place_field_confirmations c
  where c.place_id = p_place_id
    and c.field_key = p_field_key
    and c.is_active
    and c.stance = 'disagree'
    and c.created_at >= v_cutoff;

  select max(c.created_at) into v_last_confirmed
  from public.place_field_confirmations c
  where c.place_id = p_place_id
    and c.field_key = p_field_key
    and c.is_active
    and c.stance = 'confirm';

  -- C3: distinct reporters within rolling window only
  select count(distinct r.reporter_id)::integer into v_report_count
  from public.reports r
  where r.target_type = 'place'
    and r.target_id = p_place_id
    and r.status in ('open', 'reviewing')
    and r.created_at >= now() - public.outdated_report_window_interval()
    and (
      (p_field_key = 'operational' and r.reason = 'outdated_closed')
      or (p_field_key = 'address' and r.reason = 'outdated_address')
      or (p_field_key = 'location' and r.reason = 'outdated_location')
      or (p_field_key = 'description' and r.reason = 'outdated_description')
      or (p_field_key = 'category' and r.reason = 'outdated_category')
    );

  if v_override in ('verified', 'needs_review') then
    v_next := v_override;
  elsif v_report_count >= 3 then
    v_next := 'needs_review';
  elsif v_disagree_count >= 2 and v_confirm_count < 5 then
    v_next := 'needs_review';
  elsif v_recently_changed then
    v_next := 'unverified';
  elsif v_confirm_count >= 5 then
    v_next := 'verified';
  else
    v_next := 'unverified';
  end if;

  insert into public.place_field_verification as pfv (
    place_id, field_key, status, eligible_confirm_count, disagree_count,
    last_confirmed_at, updated_at
  ) values (
    p_place_id, p_field_key, v_next, v_confirm_count, v_disagree_count,
    v_last_confirmed, now()
  )
  on conflict (place_id, field_key) do update
    set status = excluded.status,
        eligible_confirm_count = excluded.eligible_confirm_count,
        disagree_count = excluded.disagree_count,
        last_confirmed_at = excluded.last_confirmed_at,
        updated_at = now();

  if v_prev is distinct from v_next then
    insert into public.place_verification_events (
      place_id, actor_id, action, field_key, from_status, to_status, note
    ) values (
      p_place_id,
      p_actor_id,
      case v_next
        when 'verified' then 'field_community_verified'
        when 'needs_review' then 'field_needs_review'
        else 'field_unverified'
      end,
      p_field_key,
      v_prev,
      v_next,
      coalesce(p_note, 'recalculate')
    );
  end if;

  -- Overall from required fields only (null place_type → generic via SQL helper)
  v_any_needs_review := false;
  v_all_verified := true;

  for v_req in
    select unnest(array['existence', 'name', 'location', 'operational', 'address'])
  loop
    v_required := public.place_field_is_required_for_place(p_place_id, v_req);
    if not v_required then
      continue;
    end if;
    select coalesce(pfv.status, 'unverified') into v_prev
    from public.place_field_verification pfv
    where pfv.place_id = p_place_id and pfv.field_key = v_req;
    if not found then
      v_prev := 'unverified';
    end if;
    if v_prev = 'needs_review' then
      v_any_needs_review := true;
    end if;
    if v_prev is distinct from 'verified' then
      v_all_verified := false;
    end if;
  end loop;

  update public.places
  set
    verification_status = case
      when v_any_needs_review then 'needs_review'::public.place_verification_status
      when v_all_verified then 'verified'::public.place_verification_status
      else 'unverified'::public.place_verification_status
    end,
    last_verified_at = case
      when v_all_verified and not v_any_needs_review then coalesce(last_verified_at, now())
      else last_verified_at
    end
  where id = p_place_id;

  return v_next;
end;
$$;

create or replace function public.places_maybe_needs_review_from_reports()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_field text;
  reporter_count integer;
  current_status public.place_verification_status;
begin
  if new.target_type <> 'place' then
    return new;
  end if;
  if new.reason not like 'outdated_%' then
    return new;
  end if;

  v_field := case new.reason
    when 'outdated_closed' then 'operational'
    when 'outdated_address' then 'address'
    when 'outdated_location' then 'location'
    when 'outdated_description' then 'description'
    when 'outdated_category' then 'category'
    else null
  end;

  if v_field is not null then
    perform public.recalculate_place_field_verification(
      new.target_id, v_field, new.reporter_id, 'after_outdated_report'
    );
    return new;
  end if;

  select p.verification_status into current_status
  from public.places p
  where p.id = new.target_id;

  select count(distinct r.reporter_id)::integer into reporter_count
  from public.reports r
  where r.target_type = 'place'
    and r.target_id = new.target_id
    and r.reason like 'outdated_%'
    and r.status in ('open', 'reviewing')
    and r.created_at >= now() - public.outdated_report_window_interval();

  if reporter_count >= 3 and current_status is distinct from 'needs_review' then
    update public.places
    set verification_status = 'needs_review'
    where id = new.target_id
      and verification_status is distinct from 'needs_review';

    insert into public.place_verification_events (
      place_id, actor_id, action, field_key, from_status, to_status, note
    )
    select
      new.target_id,
      new.reporter_id,
      'place_needs_review',
      null,
      current_status,
      'needs_review',
      'outdated_report_threshold'
    where not exists (
      select 1 from public.place_verification_events e
      where e.place_id = new.target_id
        and e.action = 'place_needs_review'
        and e.note = 'outdated_report_threshold'
        and e.created_at > now() - interval '1 minute'
    );
  end if;

  return new;
end;
$$;

-- Idempotent batch expiry: verified fields whose confirms aged out → unverified
-- (NOT needs_review). No per-field notifications.
create or replace function public.process_expired_place_field_verifications(
  p_batch_size integer default 100
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  rec record;
  processed integer := 0;
  v_cutoff timestamptz;
  v_fresh integer;
begin
  for rec in
    select pfv.place_id, pfv.field_key, pfv.status, pfv.last_confirmed_at
    from public.place_field_verification pfv
    where pfv.status = 'verified'
      and pfv.admin_override is null
    order by pfv.updated_at asc
    limit least(greatest(coalesce(p_batch_size, 100), 1), 500)
  loop
    v_fresh := public.place_field_freshness_days(rec.field_key);
    v_cutoff := now() - make_interval(days => v_fresh);

    if rec.last_confirmed_at is null or rec.last_confirmed_at < v_cutoff then
      -- Only expire when active confirms inside window are below threshold
      if (
        select count(*) from public.place_field_confirmations c
        join public.profiles pr on pr.id = c.user_id
        where c.place_id = rec.place_id
          and c.field_key = rec.field_key
          and c.is_active
          and c.stance = 'confirm'
          and c.created_at >= v_cutoff
          and pr.id is not null
      ) < 5 then
        perform public.recalculate_place_field_verification(
          rec.place_id, rec.field_key, null, 'freshness_expiry'
        );
        processed := processed + 1;
      end if;
    end if;
  end loop;

  return processed;
end;
$$;

revoke all on function public.process_expired_place_field_verifications(integer) from public;
grant execute on function public.process_expired_place_field_verifications(integer)
  to service_role;

comment on function public.process_expired_place_field_verifications is
  'A2: batch-recalculate expired verified fields. Idempotent; service_role only. Schedule via cron.';

create index if not exists place_field_verification_expiry_idx
  on public.place_field_verification (status, updated_at asc)
  where status = 'verified' and admin_override is null;

-- ---------------------------------------------------------------------------
-- P5: Public viewport markers redact coordinates
-- ---------------------------------------------------------------------------

drop function if exists public.places_in_viewport_markers(
  double precision,
  double precision,
  double precision,
  double precision,
  integer
);

create function public.places_in_viewport_markers(
  min_lng double precision,
  min_lat double precision,
  max_lng double precision,
  max_lat double precision,
  result_limit integer default 100
)
returns table (
  id uuid,
  slug text,
  name text,
  longitude double precision,
  latitude double precision,
  address_line text,
  locality text,
  region text,
  country_code text,
  status text,
  primary_category_slug text,
  updated_at timestamptz,
  verification_status text,
  coordinate_visibility text,
  approximate_area_name text
)
language sql
stable
security invoker
as $$
  select
    p.id,
    p.slug,
    p.name,
    public.place_public_longitude(p.location, p.coordinate_visibility, p.created_by) as longitude,
    public.place_public_latitude(p.location, p.coordinate_visibility, p.created_by) as latitude,
    case
      when public.viewer_can_see_exact_coordinates(p.created_by)
        or coalesce(p.coordinate_visibility, 'exact') = 'exact'
      then p.address_line
      else null
    end as address_line,
    p.locality,
    p.region,
    p.country_code,
    p.status::text,
    (
      select c.slug
      from public.place_categories pc
      join public.categories c on c.id = pc.category_id
      where pc.place_id = p.id
      limit 1
    ) as primary_category_slug,
    p.updated_at,
    p.verification_status::text,
    p.coordinate_visibility,
    p.approximate_area_name
  from public.places p
  where p.location && ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326)::geography
    and (
      (
        p.status = 'published'
        and (
          p.moderation_status = 'approved'
          or p.created_by = auth.uid()
        )
      )
      or (
        p.status = 'draft'
        and p.created_by = auth.uid()
      )
    )
    and (
      coalesce(p.coordinate_visibility, 'exact') <> 'hidden'
      or public.viewer_can_see_exact_coordinates(p.created_by)
    )
  order by p.created_at desc
  limit least(greatest(result_limit, 1), 200);
$$;

grant execute on function public.places_in_viewport_markers(
  double precision,
  double precision,
  double precision,
  double precision,
  integer
) to anon, authenticated, service_role;

comment on function public.places_in_viewport_markers is
  'Slim viewport markers with public coordinate redaction (exact/approximate/hidden).';
