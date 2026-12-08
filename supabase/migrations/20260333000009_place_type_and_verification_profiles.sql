-- Place Type taxonomy + expanded verification field keys for profile-driven verification.

-- ---------------------------------------------------------------------------
-- places.place_type (nullable for existing rows)
-- ---------------------------------------------------------------------------

alter table public.places
  add column if not exists place_type text null;

alter table public.places
  drop constraint if exists places_place_type_check;

alter table public.places
  add constraint places_place_type_check
  check (
    place_type is null
    or place_type in (
      'natural_feature', 'natural_area', 'water_feature', 'outdoor_recreation',
      'trail_route', 'viewpoint', 'park_garden', 'protected_area',
      'building', 'historic_site', 'monument_memorial', 'cultural_venue',
      'arts_venue', 'entertainment_venue', 'food_drink_venue', 'accommodation',
      'retail_store', 'market', 'shopping_centre', 'wellness_facility',
      'sports_facility', 'public_facility', 'service_facility',
      'educational_facility', 'workspace', 'residential_property',
      'event_venue', 'transport_facility', 'other'
    )
  );

create index if not exists places_place_type_idx
  on public.places (place_type)
  where place_type is not null;

comment on column public.places.place_type is
  'Product Place Type slug. Null = unspecified (legacy). Category remains for discovery.';

-- ---------------------------------------------------------------------------
-- Expand field_key checks for profile-driven verification
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
begin
  for r in
    select c.conname, c.conrelid::regclass as tbl
    from pg_constraint c
    where c.contype = 'c'
      and c.conrelid in (
        'public.place_field_verification'::regclass,
        'public.place_field_confirmations'::regclass
      )
      and pg_get_constraintdef(c.oid) ilike '%field_key%'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;

alter table public.place_field_verification
  add constraint place_field_verification_field_key_check
  check (field_key in (
    'existence', 'name', 'address', 'location', 'access_point', 'access_info',
    'accessible', 'opening_hours', 'website', 'contact', 'description',
    'category', 'operational', 'trail_route', 'trail_condition', 'photos'
  ));

alter table public.place_field_confirmations
  add constraint place_field_confirmations_field_key_check
  check (field_key in (
    'existence', 'name', 'address', 'location', 'access_point', 'access_info',
    'accessible', 'opening_hours', 'website', 'contact', 'description',
    'category', 'operational', 'trail_route', 'trail_condition', 'photos'
  ));

-- ---------------------------------------------------------------------------
-- Freshness + required helpers driven by place_type profiles (SQL mirror of TS)
-- ---------------------------------------------------------------------------

create or replace function public.place_field_freshness_days(p_field text)
returns integer
language sql
immutable
as $$
  select case p_field
    when 'existence' then 365
    when 'name' then 180
    when 'address' then 365
    when 'location' then 365
    when 'access_point' then 180
    when 'access_info' then 180
    when 'accessible' then 90
    when 'opening_hours' then 60
    when 'website' then 180
    when 'contact' then 180
    when 'description' then 180
    when 'category' then 180
    when 'operational' then 90
    when 'trail_route' then 180
    when 'trail_condition' then 60
    when 'photos' then 180
    else 180
  end;
$$;

create or replace function public.place_verification_profile(p_place_type text)
returns text
language sql
immutable
as $$
  select case p_place_type
    when 'natural_feature' then 'natural'
    when 'natural_area' then 'natural'
    when 'water_feature' then 'natural'
    when 'viewpoint' then 'natural'
    when 'park_garden' then 'natural'
    when 'outdoor_recreation' then 'trail'
    when 'trail_route' then 'trail'
    when 'protected_area' then 'trail'
    when 'building' then 'attraction'
    when 'historic_site' then 'attraction'
    when 'monument_memorial' then 'attraction'
    when 'cultural_venue' then 'attraction'
    when 'arts_venue' then 'attraction'
    when 'entertainment_venue' then 'attraction'
    when 'event_venue' then 'attraction'
    when 'food_drink_venue' then 'business'
    when 'accommodation' then 'business'
    when 'retail_store' then 'business'
    when 'market' then 'business'
    when 'shopping_centre' then 'business'
    when 'wellness_facility' then 'business'
    when 'sports_facility' then 'business'
    when 'service_facility' then 'business'
    else 'generic'
  end;
$$;

create or replace function public.place_field_is_required_for_place(
  p_place_id uuid,
  p_field text
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_type text;
  v_profile text;
begin
  select place_type into v_type from public.places where id = p_place_id;
  v_profile := public.place_verification_profile(v_type);

  return case v_profile
    when 'natural' then p_field in ('existence', 'location')
    when 'business' then p_field in ('existence', 'name', 'location', 'operational')
    when 'attraction' then p_field in ('existence', 'name', 'location')
    when 'trail' then p_field in ('existence', 'location')
    else p_field in ('existence', 'location')
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- Recalculate overall from profile-required fields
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
  v_overall_prev public.place_verification_status;
  v_overall_next public.place_verification_status;
  v_required text[];
  v_req text;
  v_all_verified boolean;
  v_any_needs_review boolean;
begin
  if p_field_key not in (
    'existence', 'name', 'address', 'location', 'access_point', 'access_info',
    'accessible', 'opening_hours', 'website', 'contact', 'description',
    'category', 'operational', 'trail_route', 'trail_condition', 'photos'
  ) then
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

  select count(distinct r.reporter_id)::integer into v_report_count
  from public.reports r
  where r.target_type = 'place'
    and r.target_id = p_place_id
    and r.status in ('open', 'reviewing')
    and (
      (p_field_key in ('operational', 'existence', 'accessible') and r.reason = 'outdated_closed')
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
      coalesce(p_note, 'field_recalculated')
    );
  end if;

  select p.verification_status into v_overall_prev
  from public.places p where p.id = p_place_id;

  -- Required fields for this place's profile
  select array_agg(f) into v_required
  from unnest(array[
    'existence','name','address','location','access_point','access_info',
    'accessible','opening_hours','website','contact','description','category',
    'operational','trail_route','trail_condition','photos'
  ]) as f
  where public.place_field_is_required_for_place(p_place_id, f);

  v_all_verified := true;
  v_any_needs_review := false;

  if v_required is null or array_length(v_required, 1) is null then
    v_all_verified := false;
  else
    foreach v_req in array v_required loop
      if exists (
        select 1 from public.place_field_verification pfv
        where pfv.place_id = p_place_id and pfv.field_key = v_req and pfv.status = 'needs_review'
      ) then
        v_any_needs_review := true;
      end if;
      if not exists (
        select 1 from public.place_field_verification pfv
        where pfv.place_id = p_place_id and pfv.field_key = v_req and pfv.status = 'verified'
      ) then
        v_all_verified := false;
      end if;
    end loop;
  end if;

  if v_any_needs_review then
    v_overall_next := 'needs_review';
  elsif v_all_verified then
    v_overall_next := 'verified';
  else
    v_overall_next := 'unverified';
  end if;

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
        when v_overall_next in ('verified', 'unverified') then null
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
      coalesce(p_note, 'derived_from_profile_fields')
    );
  end if;

  return v_next;
end;
$$;

-- ---------------------------------------------------------------------------
-- submit_place_field_confirmation — allow new field keys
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
  v_field_status public.place_verification_status;
begin
  if viewer is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if p_stance not in ('confirm', 'disagree') then
    raise exception 'invalid_stance';
  end if;
  if p_field_key not in (
    'existence', 'name', 'address', 'location', 'access_point', 'access_info',
    'accessible', 'opening_hours', 'website', 'contact', 'description',
    'category', 'operational', 'trail_route', 'trail_condition', 'photos'
  ) then
    raise exception 'invalid_field_key';
  end if;

  select
    p.id, p.status, p.moderation_status, p.created_by
  into v_place
  from public.places p
  where p.id = p_place_id;

  if v_place.id is null then
    raise exception 'place_not_found';
  end if;
  if v_place.status <> 'published' or v_place.moderation_status <> 'approved' then
    raise exception 'place_not_eligible';
  end if;
  if v_place.created_by = viewer then
    raise exception 'owner_cannot_confirm';
  end if;

  if (
    select count(*) from public.place_field_confirmations c
    where c.user_id = viewer
      and c.created_at > now() - interval '1 hour'
  ) >= 40 then
    raise exception 'rate_limited';
  end if;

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
    p_place_id, viewer, 'confirmation_recorded', p_field_key, null, 'unverified', p_stance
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

-- ---------------------------------------------------------------------------
-- create_place_bundle — accept optional place_type (preserves 00008 behavior)
-- ---------------------------------------------------------------------------

drop function if exists public.create_place_bundle(
  text, text, text, double precision, double precision, text, text, text, char,
  public.place_status, uuid, text, text, jsonb
);

create or replace function public.create_place_bundle(
  p_name text,
  p_slug text,
  p_description text,
  p_lng double precision,
  p_lat double precision,
  p_address_line text,
  p_locality text,
  p_region text,
  p_country_code char(2),
  p_status public.place_status,
  p_category_id uuid,
  p_post_title text,
  p_post_body text,
  p_media jsonb default '[]'::jsonb,
  p_place_type text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  place_id uuid;
  place_slug text;
  post_id uuid;
  media_item jsonb;
  idx integer := 0;
  allowed_status public.place_status;
  initial_moderation public.moderation_status;
  v_place_type text := nullif(btrim(coalesce(p_place_type, '')), '');
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  if p_name is null or char_length(btrim(p_name)) < 2 then
    raise exception 'invalid name' using errcode = '22023';
  end if;

  if p_slug is null or btrim(p_slug) = '' then
    raise exception 'invalid slug' using errcode = '22023';
  end if;

  if p_lng is null or p_lat is null
     or p_lng < -180 or p_lng > 180
     or p_lat < -90 or p_lat > 90 then
    raise exception 'invalid coordinates' using errcode = '22023';
  end if;

  if p_status is distinct from 'draft' and p_status is distinct from 'published' then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  allowed_status := p_status;
  initial_moderation := 'pending';

  if v_place_type is not null and v_place_type not in (
    'natural_feature', 'natural_area', 'water_feature', 'outdoor_recreation',
    'trail_route', 'viewpoint', 'park_garden', 'protected_area',
    'building', 'historic_site', 'monument_memorial', 'cultural_venue',
    'arts_venue', 'entertainment_venue', 'food_drink_venue', 'accommodation',
    'retail_store', 'market', 'shopping_centre', 'wellness_facility',
    'sports_facility', 'public_facility', 'service_facility',
    'educational_facility', 'workspace', 'residential_property',
    'event_venue', 'transport_facility', 'other'
  ) then
    raise exception 'invalid place_type' using errcode = '22023';
  end if;

  insert into public.places (
    slug, name, description, location, address_line, locality, region,
    country_code, status, moderation_status, created_by, place_type
  )
  values (
    btrim(p_slug),
    btrim(p_name),
    nullif(btrim(coalesce(p_description, '')), ''),
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    nullif(btrim(coalesce(p_address_line, '')), ''),
    nullif(btrim(coalesce(p_locality, '')), ''),
    nullif(btrim(coalesce(p_region, '')), ''),
    p_country_code,
    allowed_status,
    initial_moderation,
    uid,
    v_place_type
  )
  returning id, slug into place_id, place_slug;

  if p_category_id is not null then
    insert into public.place_categories (place_id, category_id)
    values (place_id, p_category_id);
  end if;

  if (p_post_body is not null and btrim(p_post_body) <> '')
     or jsonb_array_length(coalesce(p_media, '[]'::jsonb)) > 0 then
    insert into public.posts (
      place_id, author_id, title, body, visibility, status, moderation_status
    )
    values (
      place_id,
      uid,
      coalesce(nullif(btrim(coalesce(p_post_title, '')), ''), btrim(p_name)),
      nullif(btrim(coalesce(p_post_body, '')), ''),
      'public',
      case when allowed_status = 'published' then 'published'::public.post_status else 'draft'::public.post_status end,
      'pending'
    )
    returning id into post_id;
  end if;

  for media_item in
    select value from jsonb_array_elements(coalesce(p_media, '[]'::jsonb))
  loop
    insert into public.media (
      owner_type, owner_id, kind, cloudinary_public_id, url,
      width, height, mime_type, bytes, sort_order, created_by
    )
    values (
      'place', place_id, 'image',
      media_item ->> 'publicId', media_item ->> 'url',
      nullif(media_item ->> 'width', '')::integer,
      nullif(media_item ->> 'height', '')::integer,
      media_item ->> 'mimeType',
      nullif(media_item ->> 'bytes', '')::integer,
      idx, uid
    );

    if post_id is not null then
      insert into public.media (
        owner_type, owner_id, kind, cloudinary_public_id, url,
        width, height, mime_type, bytes, sort_order, created_by
      )
      values (
        'post', post_id, 'image',
        media_item ->> 'publicId', media_item ->> 'url',
        nullif(media_item ->> 'width', '')::integer,
        nullif(media_item ->> 'height', '')::integer,
        media_item ->> 'mimeType',
        nullif(media_item ->> 'bytes', '')::integer,
        idx, uid
      );
    end if;

    idx := idx + 1;
  end loop;

  if allowed_status = 'published' then
    update public.places set moderation_status = 'approved' where id = place_id;
    if post_id is not null then
      update public.posts set moderation_status = 'approved' where id = post_id;
    end if;
  end if;

  return jsonb_build_object(
    'id', place_id,
    'slug', place_slug,
    'status', allowed_status,
    'postId', post_id,
    'moderationStatus', case when allowed_status = 'published' then 'approved' else 'pending' end
  );
end;
$$;

revoke all on function public.create_place_bundle(
  text, text, text, double precision, double precision, text, text, text, char,
  public.place_status, uuid, text, text, jsonb, text
) from public;
grant execute on function public.create_place_bundle(
  text, text, text, double precision, double precision, text, text, text, char,
  public.place_status, uuid, text, text, jsonb, text
) to authenticated;
