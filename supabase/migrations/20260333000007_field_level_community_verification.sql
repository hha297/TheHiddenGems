-- Field-level community verification:
-- confirmations → field state → overall places.verification_status
-- Independent of moderation_status. Threshold defaults match apps/web policy.

-- ---------------------------------------------------------------------------
-- Field verification state (one row per place + field)
-- ---------------------------------------------------------------------------

create table if not exists public.place_field_verification (
  place_id uuid not null references public.places (id) on delete cascade,
  field_key text not null
    check (field_key in (
      'name', 'address', 'location', 'description', 'category', 'operational'
    )),
  status public.place_verification_status not null default 'unverified',
  eligible_confirm_count integer not null default 0
    check (eligible_confirm_count >= 0),
  disagree_count integer not null default 0
    check (disagree_count >= 0),
  last_confirmed_at timestamptz null,
  last_changed_at timestamptz null,
  admin_override public.place_verification_status null,
  admin_override_by uuid null references public.profiles (id) on delete set null,
  admin_override_at timestamptz null,
  admin_override_note text null,
  updated_at timestamptz not null default now(),
  primary key (place_id, field_key)
);

create index if not exists place_field_verification_status_idx
  on public.place_field_verification (status, updated_at desc);

alter table public.place_field_verification enable row level security;

drop policy if exists "place_field_verification_select_visible" on public.place_field_verification;
create policy "place_field_verification_select_visible"
  on public.place_field_verification for select
  using (
    exists (
      select 1 from public.places p
      where p.id = place_id
        and (
          p.created_by = auth.uid()
          or (
            p.status = 'published'
            and p.moderation_status = 'approved'
          )
          or exists (
            select 1 from public.profiles pr
            where pr.id = auth.uid() and pr.role = 'admin'
          )
        )
    )
  );

revoke all on table public.place_field_verification from anon, authenticated;
grant select on table public.place_field_verification to authenticated, anon;
grant all on table public.place_field_verification to service_role;

-- ---------------------------------------------------------------------------
-- Individual confirmations / disagreements
-- ---------------------------------------------------------------------------

create table if not exists public.place_field_confirmations (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  field_key text not null
    check (field_key in (
      'name', 'address', 'location', 'description', 'category', 'operational'
    )),
  user_id uuid not null references public.profiles (id) on delete cascade,
  stance text not null check (stance in ('confirm', 'disagree')),
  is_active boolean not null default true,
  invalidated_at timestamptz null,
  invalidation_reason text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One active contribution per user / place / field
create unique index if not exists place_field_confirmations_active_unique
  on public.place_field_confirmations (place_id, field_key, user_id)
  where is_active = true;

create index if not exists place_field_confirmations_place_field_idx
  on public.place_field_confirmations (place_id, field_key, is_active, stance);

create index if not exists place_field_confirmations_user_idx
  on public.place_field_confirmations (user_id, created_at desc);

alter table public.place_field_confirmations enable row level security;

drop policy if exists "place_field_confirmations_select_own_or_admin" on public.place_field_confirmations;
create policy "place_field_confirmations_select_own_or_admin"
  on public.place_field_confirmations for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.profiles pr
      where pr.id = auth.uid() and pr.role = 'admin'
    )
  );

-- Inserts/updates go through security-definer RPC only
revoke all on table public.place_field_confirmations from anon, authenticated;
grant select on table public.place_field_confirmations to authenticated;
grant all on table public.place_field_confirmations to service_role;

drop trigger if exists place_field_confirmations_set_updated_at on public.place_field_confirmations;
create trigger place_field_confirmations_set_updated_at
  before update on public.place_field_confirmations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Extend verification event actions for field-level audit
-- ---------------------------------------------------------------------------

alter table public.place_verification_events
  add column if not exists field_key text null;

alter table public.place_verification_events
  drop constraint if exists place_verification_events_action_check;

alter table public.place_verification_events
  add constraint place_verification_events_action_check
  check (action in (
    'verify',
    'revoke',
    'needs_review',
    'reverify',
    'field_community_verified',
    'field_needs_review',
    'field_unverified',
    'field_admin_verified',
    'field_admin_revoked',
    'field_changed',
    'overall_recalculated',
    'confirmation_recorded'
  ));

-- ---------------------------------------------------------------------------
-- Freshness helpers (days) — keep in sync with place-verification-policy.ts
-- ---------------------------------------------------------------------------

create or replace function public.place_field_freshness_days(p_field text)
returns integer
language sql
immutable
as $$
  select case p_field
    when 'name' then 180
    when 'address' then 365
    when 'location' then 365
    when 'description' then 180
    when 'category' then 180
    when 'operational' then 90
    else 180
  end;
$$;

create or replace function public.place_field_is_required(
  p_field text,
  p_has_address boolean
)
returns boolean
language sql
immutable
as $$
  select case
    when p_field in ('name', 'location', 'operational') then true
    when p_field = 'address' then p_has_address
    else false
  end;
$$;

-- ---------------------------------------------------------------------------
-- Recalculate one field + overall place status
-- ---------------------------------------------------------------------------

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
  v_confirm_count integer;
  v_disagree_count integer;
  v_report_count integer;
  v_recently_changed boolean;
  v_override public.place_verification_status;
  v_prev public.place_verification_status;
  v_next public.place_verification_status;
  v_last_confirmed timestamptz;
  v_has_address boolean;
  v_overall_prev public.place_verification_status;
  v_overall_next public.place_verification_status;
  v_required_ok boolean;
  v_any_needs_review boolean;
begin
  if p_field_key not in ('name', 'address', 'location', 'description', 'category', 'operational') then
    raise exception 'invalid_field_key';
  end if;

  v_cutoff := now() - make_interval(days => public.place_field_freshness_days(p_field_key));

  select
    coalesce(pfv.status, 'unverified'),
    pfv.admin_override,
    coalesce(pfv.last_changed_at is not null and pfv.last_changed_at > v_cutoff, false)
  into v_prev, v_override, v_recently_changed
  from public.place_field_verification pfv
  where pfv.place_id = p_place_id and pfv.field_key = p_field_key;

  if not found then
    v_prev := 'unverified';
    v_override := null;
    v_recently_changed := false;
    insert into public.place_field_verification (place_id, field_key)
    values (p_place_id, p_field_key)
    on conflict do nothing;
  end if;

  select count(*)::integer into v_confirm_count
  from public.place_field_confirmations c
  join public.profiles pr on pr.id = c.user_id
  where c.place_id = p_place_id
    and c.field_key = p_field_key
    and c.is_active
    and c.stance = 'confirm'
    and c.created_at >= v_cutoff
    -- Eligible: authenticated profile exists (role is user|tester|admin; no ban column yet)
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

  -- Field-linked outdated reports (open/reviewing)
  select count(distinct r.reporter_id)::integer into v_report_count
  from public.reports r
  where r.target_type = 'place'
    and r.target_id = p_place_id
    and r.status in ('open', 'reviewing')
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
    place_id,
    field_key,
    status,
    eligible_confirm_count,
    disagree_count,
    last_confirmed_at,
    updated_at
  ) values (
    p_place_id,
    p_field_key,
    v_next,
    v_confirm_count,
    v_disagree_count,
    v_last_confirmed,
    now()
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
      coalesce(p_note, 'field_recalculated')
    );
  end if;

  -- Overall place status from required fields only
  select
    coalesce(p.address_line, '') <> ''
    or coalesce(p.locality, '') <> ''
    or coalesce(p.region, '') <> ''
    or p.country_code is not null
  into v_has_address
  from public.places p
  where p.id = p_place_id;

  select p.verification_status into v_overall_prev
  from public.places p where p.id = p_place_id;

  select
    case
      when exists (
        select 1 from public.place_field_verification pfv
        where pfv.place_id = p_place_id
          and public.place_field_is_required(pfv.field_key, v_has_address)
          and pfv.status = 'needs_review'
      ) then 'needs_review'::public.place_verification_status
      when
        exists (
          select 1 from public.place_field_verification pfv
          where pfv.place_id = p_place_id and pfv.field_key = 'name' and pfv.status = 'verified'
        )
        and exists (
          select 1 from public.place_field_verification pfv
          where pfv.place_id = p_place_id and pfv.field_key = 'location' and pfv.status = 'verified'
        )
        and exists (
          select 1 from public.place_field_verification pfv
          where pfv.place_id = p_place_id and pfv.field_key = 'operational' and pfv.status = 'verified'
        )
        and (
          not v_has_address
          or exists (
            select 1 from public.place_field_verification pfv
            where pfv.place_id = p_place_id and pfv.field_key = 'address' and pfv.status = 'verified'
          )
        )
      then 'verified'::public.place_verification_status
      else 'unverified'::public.place_verification_status
    end
  into v_overall_next;

  if v_overall_prev is distinct from v_overall_next then
    update public.places
    set
      verification_status = v_overall_next,
      last_verified_at = case
        when v_overall_next = 'verified' then now()
        when v_overall_next = 'unverified' then null
        else last_verified_at
      end,
      verified_by = case
        when v_overall_next = 'verified' then null -- community-derived; admin override sets separately
        when v_overall_next = 'unverified' then null
        else verified_by
      end
    where id = p_place_id;

    insert into public.place_verification_events (
      place_id, actor_id, action, from_status, to_status, note
    ) values (
      p_place_id,
      p_actor_id,
      'overall_recalculated',
      v_overall_prev,
      v_overall_next,
      coalesce(p_note, 'derived_from_fields')
    );
  end if;

  return v_next;
end;
$$;

revoke all on function public.recalculate_place_field_verification(uuid, text, uuid, text) from public;
grant execute on function public.recalculate_place_field_verification(uuid, text, uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- Submit confirmation (authenticated) — one active stance per user/field
-- ---------------------------------------------------------------------------

create or replace function public.submit_place_field_confirmation(
  p_place_id uuid,
  p_field_key text,
  p_stance text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
  v_place record;
  v_has_address boolean;
  v_field_status public.place_verification_status;
begin
  if viewer is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if p_stance not in ('confirm', 'disagree') then
    raise exception 'invalid_stance';
  end if;
  if p_field_key not in ('name', 'address', 'location', 'description', 'category', 'operational') then
    raise exception 'invalid_field_key';
  end if;

  select
    p.id,
    p.status,
    p.moderation_status,
    p.created_by,
    p.address_line,
    p.locality,
    p.region,
    p.country_code,
    p.description
  into v_place
  from public.places p
  where p.id = p_place_id;

  if v_place.id is null then
    raise exception 'place_not_found';
  end if;
  if v_place.status <> 'published' or v_place.moderation_status <> 'approved' then
    raise exception 'place_not_eligible';
  end if;

  -- Owner cannot self-confirm their place fields as independent community evidence
  if v_place.created_by = viewer then
    raise exception 'owner_cannot_confirm';
  end if;

  v_has_address :=
    coalesce(v_place.address_line, '') <> ''
    or coalesce(v_place.locality, '') <> ''
    or coalesce(v_place.region, '') <> ''
    or v_place.country_code is not null;

  if p_field_key = 'address' and not v_has_address then
    raise exception 'field_not_applicable';
  end if;
  if p_field_key = 'description' and coalesce(v_place.description, '') = '' then
    raise exception 'field_not_applicable';
  end if;
  if p_field_key = 'category' and not exists (
    select 1 from public.place_categories pc where pc.place_id = p_place_id
  ) then
    raise exception 'field_not_applicable';
  end if;

  -- Soft rate limit: max 40 active contributions created in last hour
  if (
    select count(*) from public.place_field_confirmations c
    where c.user_id = viewer
      and c.created_at > now() - interval '1 hour'
  ) >= 40 then
    raise exception 'rate_limited';
  end if;

  -- Deactivate prior active row for this user/field (stance change)
  update public.place_field_confirmations
  set
    is_active = false,
    invalidated_at = now(),
    invalidation_reason = 'superseded',
    updated_at = now()
  where place_id = p_place_id
    and field_key = p_field_key
    and user_id = viewer
    and is_active;

  insert into public.place_field_confirmations (
    place_id, field_key, user_id, stance, is_active
  ) values (
    p_place_id, p_field_key, viewer, p_stance, true
  );

  insert into public.place_verification_events (
    place_id, actor_id, action, field_key, from_status, to_status, note
  ) values (
    p_place_id,
    viewer,
    'confirmation_recorded',
    p_field_key,
    null,
    'unverified',
    p_stance
  );

  v_field_status := public.recalculate_place_field_verification(
    p_place_id, p_field_key, viewer, 'after_confirmation'
  );

  return jsonb_build_object(
    'ok', true,
    'fieldKey', p_field_key,
    'stance', p_stance,
    'fieldStatus', v_field_status
  );
end;
$$;

revoke all on function public.submit_place_field_confirmation(uuid, text, text) from public;
grant execute on function public.submit_place_field_confirmation(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Invalidate affected fields when place content changes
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
     or new.country_code is distinct from old.country_code then
    fields := array_append(fields, 'address');
  end if;
  if new.location is distinct from old.location then
    fields := array_append(fields, 'location');
  end if;
  if new.description is distinct from old.description then
    fields := array_append(fields, 'description');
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

    -- Soft-invalidate confirmations older than the change (keep history, stop counting)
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
    ) values (
      new.id,
      new.updated_by,
      'field_changed',
      f,
      null,
      'unverified',
      'content_edit'
    );

    perform public.recalculate_place_field_verification(new.id, f, new.updated_by, 'after_edit');
  end loop;

  return new;
end;
$$;

drop trigger if exists places_invalidate_field_verification on public.places;
create trigger places_invalidate_field_verification
  after update on public.places
  for each row
  execute function public.places_invalidate_field_verification_on_edit();

-- Category changes via place_categories
create or replace function public.place_categories_invalidate_field_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid := coalesce(new.place_id, old.place_id);
begin
  insert into public.place_field_verification (place_id, field_key, last_changed_at, status)
  values (pid, 'category', now(), 'unverified')
  on conflict (place_id, field_key) do update
    set last_changed_at = now(),
        admin_override = null,
        status = 'unverified',
        updated_at = now();

  update public.place_field_confirmations
  set is_active = false,
      invalidated_at = now(),
      invalidation_reason = 'field_changed',
      updated_at = now()
  where place_id = pid and field_key = 'category' and is_active;

  perform public.recalculate_place_field_verification(pid, 'category', auth.uid(), 'category_edit');
  return coalesce(new, old);
end;
$$;

drop trigger if exists place_categories_invalidate_field_verification on public.place_categories;
create trigger place_categories_invalidate_field_verification
  after insert or update or delete on public.place_categories
  for each row
  execute function public.place_categories_invalidate_field_verification();

-- ---------------------------------------------------------------------------
-- Admin manual field verify / revoke (service_role / security definer)
-- ---------------------------------------------------------------------------

create or replace function public.admin_set_place_field_verification(
  p_place_id uuid,
  p_field_key text,
  p_action text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
  v_is_admin boolean;
  v_prev public.place_verification_status;
  v_next public.place_verification_status;
  v_event_action text;
begin
  if viewer is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.profiles pr
    where pr.id = viewer and pr.role = 'admin'
  ) into v_is_admin;

  if not v_is_admin then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_field_key not in ('name', 'address', 'location', 'description', 'category', 'operational') then
    raise exception 'invalid_field_key';
  end if;

  if p_action not in ('verify', 'revoke', 'needs_review') then
    raise exception 'invalid_action';
  end if;

  select coalesce(pfv.status, 'unverified') into v_prev
  from public.place_field_verification pfv
  where pfv.place_id = p_place_id and pfv.field_key = p_field_key;

  if not found then
    v_prev := 'unverified';
  end if;

  if p_action = 'verify' then
    v_next := 'verified';
    v_event_action := 'field_admin_verified';
  elsif p_action = 'needs_review' then
    v_next := 'needs_review';
    v_event_action := 'field_needs_review';
  else
    v_next := 'unverified';
    v_event_action := 'field_admin_revoked';
  end if;

  insert into public.place_field_verification as pfv (
    place_id,
    field_key,
    status,
    admin_override,
    admin_override_by,
    admin_override_at,
    admin_override_note,
    updated_at
  ) values (
    p_place_id,
    p_field_key,
    v_next,
    case when p_action = 'revoke' then null else v_next end,
    case when p_action = 'revoke' then null else viewer end,
    case when p_action = 'revoke' then null else now() end,
    case when p_action = 'revoke' then null else nullif(trim(p_note), '') end,
    now()
  )
  on conflict (place_id, field_key) do update
    set status = excluded.status,
        admin_override = excluded.admin_override,
        admin_override_by = excluded.admin_override_by,
        admin_override_at = excluded.admin_override_at,
        admin_override_note = excluded.admin_override_note,
        updated_at = now();

  insert into public.place_verification_events (
    place_id, actor_id, action, field_key, from_status, to_status, note
  ) values (
    p_place_id,
    viewer,
    v_event_action,
    p_field_key,
    v_prev,
    v_next,
    coalesce(nullif(trim(p_note), ''), 'admin_field_action')
  );

  -- Recompute overall from required fields (respects admin_override via status)
  perform public.recalculate_place_field_verification(
    p_place_id, p_field_key, viewer, 'after_admin_field_action'
  );

  return jsonb_build_object(
    'ok', true,
    'fieldKey', p_field_key,
    'status', v_next
  );
end;
$$;

revoke all on function public.admin_set_place_field_verification(uuid, text, text, text) from public;
grant execute on function public.admin_set_place_field_verification(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Outdated reports → field + overall needs_review (extends place-level trigger)
-- ---------------------------------------------------------------------------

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

  -- Generic outdated_other: bump overall to needs_review when ≥3 distinct reporters
  select p.verification_status into current_status
  from public.places p
  where p.id = new.target_id;

  select count(distinct r.reporter_id)::integer into reporter_count
  from public.reports r
  where r.target_type = 'place'
    and r.target_id = new.target_id
    and r.reason like 'outdated_%'
    and r.status in ('open', 'reviewing');

  if reporter_count >= 3 and current_status is distinct from 'needs_review' then
    update public.places
    set verification_status = 'needs_review'
    where id = new.target_id;

    insert into public.place_verification_events (
      place_id, actor_id, action, from_status, to_status, note
    ) values (
      new.target_id,
      new.reporter_id,
      'needs_review',
      current_status,
      'needs_review',
      'auto: >=3 distinct outdated reports'
    );
  end if;

  return new;
end;
$$;

comment on table public.place_field_verification is
  'Per-field verification state. Overall places.verification_status is derived from required fields.';
comment on table public.place_field_confirmations is
  'Community confirm/disagree evidence. One active row per user/place/field.';
comment on function public.submit_place_field_confirmation(uuid, text, text) is
  'Authenticated community contribution; recalculates field + overall verification.';
comment on function public.admin_set_place_field_verification(uuid, text, text, text) is
  'Admin-only field verify/revoke/needs_review; preserves confirmation history.';
