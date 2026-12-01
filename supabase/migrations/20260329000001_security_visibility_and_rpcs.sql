-- Phase 0: public visibility, freeze moderation fields, tighten media inserts,
-- transactional place create, and server-side nearby duplicate search.

-- ---------------------------------------------------------------------------
-- Public place/post visibility: published + approved (owners still see own)
-- ---------------------------------------------------------------------------

drop policy if exists "places_select_published" on public.places;
create policy "places_select_published"
  on public.places for select
  using (
    created_by = auth.uid()
    or (
      status = 'published'
      and moderation_status = 'approved'
    )
  );

drop policy if exists "posts_select_visible" on public.posts;
create policy "posts_select_visible"
  on public.posts for select
  using (
    author_id = auth.uid()
    or (
      status = 'published'
      and visibility = 'public'
      and moderation_status = 'approved'
    )
  );

-- Place categories readable only when parent place is readable under new rules
drop policy if exists "place_categories_select" on public.place_categories;
create policy "place_categories_select"
  on public.place_categories for select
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

-- ---------------------------------------------------------------------------
-- Viewport RPC: only publicly approved places
-- ---------------------------------------------------------------------------

create or replace function public.places_in_viewport(
  min_lng double precision,
  min_lat double precision,
  max_lng double precision,
  max_lat double precision,
  result_limit integer default 100
)
returns setof public.places
language sql
stable
security invoker
as $$
  select p.*
  from public.places p
  where p.status = 'published'
    and p.moderation_status = 'approved'
    and p.location && ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326)::geography
  order by p.created_at desc
  limit least(greatest(result_limit, 1), 200);
$$;

comment on function public.places_in_viewport is
  'Returns published+approved places intersecting a WGS84 viewport envelope.';

-- ---------------------------------------------------------------------------
-- Prevent clients from changing moderation_status (and related privileged fields)
-- ---------------------------------------------------------------------------

create or replace function public.enforce_place_privilege_columns()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    if new.moderation_status is distinct from old.moderation_status
       and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'moderation_status cannot be changed by clients'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists places_enforce_privilege_columns on public.places;
create trigger places_enforce_privilege_columns
  before update on public.places
  for each row execute function public.enforce_place_privilege_columns();

create or replace function public.enforce_post_privilege_columns()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    if new.moderation_status is distinct from old.moderation_status
       and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'moderation_status cannot be changed by clients'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists posts_enforce_privilege_columns on public.posts;
create trigger posts_enforce_privilege_columns
  before update on public.posts
  for each row execute function public.enforce_post_privilege_columns();

-- Inserts from clients must start as pending (service_role may set otherwise)
create or replace function public.enforce_place_insert_moderation()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    new.moderation_status := 'pending';
  end if;
  return new;
end;
$$;

drop trigger if exists places_enforce_insert_moderation on public.places;
create trigger places_enforce_insert_moderation
  before insert on public.places
  for each row execute function public.enforce_place_insert_moderation();

create or replace function public.enforce_post_insert_moderation()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    new.moderation_status := 'pending';
  end if;
  return new;
end;
$$;

drop trigger if exists posts_enforce_insert_moderation on public.posts;
create trigger posts_enforce_insert_moderation
  before insert on public.posts
  for each row execute function public.enforce_post_insert_moderation();

-- ---------------------------------------------------------------------------
-- Media insert: must own the referenced place/post (user media = own profile)
-- ---------------------------------------------------------------------------

drop policy if exists "media_insert_own" on public.media;
create policy "media_insert_own"
  on public.media for insert
  to authenticated
  with check (
    created_by = auth.uid()
    and (
      (
        owner_type = 'place'
        and exists (
          select 1 from public.places p
          where p.id = owner_id and p.created_by = auth.uid()
        )
      )
      or (
        owner_type = 'post'
        and exists (
          select 1 from public.posts po
          where po.id = owner_id and po.author_id = auth.uid()
        )
      )
      or (
        owner_type = 'user'
        and owner_id = auth.uid()
      )
    )
  );

-- User-owned media is private to the owner (avatars can still be public via profiles.avatar_url)
drop policy if exists "media_select_publicish" on public.media;
create policy "media_select_publicish"
  on public.media for select
  using (
    created_by = auth.uid()
    or (
      owner_type = 'place'
      and exists (
        select 1 from public.places p
        where p.id = owner_id
          and (
            p.created_by = auth.uid()
            or (p.status = 'published' and p.moderation_status = 'approved')
          )
      )
    )
    or (
      owner_type = 'post'
      and exists (
        select 1 from public.posts po
        where po.id = owner_id
          and (
            po.author_id = auth.uid()
            or (
              po.status = 'published'
              and po.visibility = 'public'
              and po.moderation_status = 'approved'
            )
          )
      )
    )
    or (
      owner_type = 'user'
      and owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Nearby places for duplicate detection (server-side spatial)
-- ---------------------------------------------------------------------------

create or replace function public.find_nearby_places(
  center_lng double precision,
  center_lat double precision,
  radius_meters double precision default 80,
  name_query text default null,
  result_limit integer default 10
)
returns table (
  id uuid,
  slug text,
  name text,
  distance_meters double precision,
  longitude double precision,
  latitude double precision,
  locality text,
  country_code char(2),
  status public.place_status,
  moderation_status public.moderation_status
)
language sql
stable
security invoker
as $$
  select
    p.id,
    p.slug,
    p.name,
    ST_Distance(
      p.location,
      ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)::geography
    ) as distance_meters,
    ST_X(p.location::geometry) as longitude,
    ST_Y(p.location::geometry) as latitude,
    p.locality,
    p.country_code,
    p.status,
    p.moderation_status
  from public.places p
  where
    (
      p.created_by = auth.uid()
      or (p.status = 'published' and p.moderation_status = 'approved')
    )
    and ST_DWithin(
      p.location,
      ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)::geography,
      greatest(radius_meters, 1)
    )
    and (
      name_query is null
      or btrim(name_query) = ''
      or p.name ilike '%' || btrim(name_query) || '%'
    )
  order by distance_meters asc
  limit least(greatest(result_limit, 1), 25);
$$;

grant execute on function public.find_nearby_places(
  double precision, double precision, double precision, text, integer
) to anon, authenticated, service_role;

comment on function public.find_nearby_places is
  'Spatial nearby search for duplicate suggestions. Respects place RLS visibility.';

-- ---------------------------------------------------------------------------
-- Transactional place + optional inaugural post + media metadata
-- Cloudinary uploads remain client-side; pass already-uploaded media JSON.
-- ---------------------------------------------------------------------------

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
  p_media jsonb default '[]'::jsonb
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

  insert into public.places (
    slug,
    name,
    description,
    location,
    address_line,
    locality,
    region,
    country_code,
    status,
    moderation_status,
    created_by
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
    'pending',
    uid
  )
  returning id, slug into place_id, place_slug;

  if p_category_id is not null then
    insert into public.place_categories (place_id, category_id)
    values (place_id, p_category_id);
  end if;

  if (p_post_body is not null and btrim(p_post_body) <> '')
     or jsonb_array_length(coalesce(p_media, '[]'::jsonb)) > 0 then
    insert into public.posts (
      place_id,
      author_id,
      title,
      body,
      visibility,
      status,
      moderation_status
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
      owner_type,
      owner_id,
      kind,
      cloudinary_public_id,
      url,
      width,
      height,
      mime_type,
      bytes,
      sort_order,
      created_by
    )
    values (
      'place',
      place_id,
      'image',
      media_item ->> 'publicId',
      media_item ->> 'url',
      nullif(media_item ->> 'width', '')::integer,
      nullif(media_item ->> 'height', '')::integer,
      media_item ->> 'mimeType',
      nullif(media_item ->> 'bytes', '')::integer,
      idx,
      uid
    );

    if post_id is not null then
      insert into public.media (
        owner_type,
        owner_id,
        kind,
        cloudinary_public_id,
        url,
        width,
        height,
        mime_type,
        bytes,
        sort_order,
        created_by
      )
      values (
        'post',
        post_id,
        'image',
        media_item ->> 'publicId',
        media_item ->> 'url',
        nullif(media_item ->> 'width', '')::integer,
        nullif(media_item ->> 'height', '')::integer,
        media_item ->> 'mimeType',
        nullif(media_item ->> 'bytes', '')::integer,
        idx,
        uid
      );
    end if;

    idx := idx + 1;
  end loop;

  return jsonb_build_object(
    'id', place_id,
    'slug', place_slug,
    'status', allowed_status,
    'postId', post_id
  );
end;
$$;

revoke all on function public.create_place_bundle(
  text, text, text, double precision, double precision, text, text, text, char,
  public.place_status, uuid, text, text, jsonb
) from public;

grant execute on function public.create_place_bundle(
  text, text, text, double precision, double precision, text, text, text, char,
  public.place_status, uuid, text, text, jsonb
) to authenticated, service_role;

comment on function public.create_place_bundle is
  'Atomic place (+ optional post/media metadata) create for authenticated users. Moderation forced to pending.';
