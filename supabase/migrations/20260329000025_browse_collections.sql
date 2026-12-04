-- Public collections discovery: featured curation, denormalized save counts,
-- published_at lifecycle, and browse_collections RPC (public visibility only).

-- ---------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------

alter table public.collections
  add column if not exists featured_at timestamptz null;

alter table public.collections
  add column if not exists save_count integer not null default 0;

alter table public.collections
  add column if not exists published_at timestamptz null;

comment on column public.collections.featured_at is
  'Admin/service curation timestamp. Null = not featured. Clients cannot set.';
comment on column public.collections.save_count is
  'Denormalized count of saved_collections rows. Maintained by trigger.';
comment on column public.collections.published_at is
  'First time visibility became public. Used for discovery recency.';

-- Backfill published_at for existing public collections
update public.collections
set published_at = coalesce(published_at, updated_at, created_at)
where visibility = 'public'
  and published_at is null;

-- Backfill save_count
update public.collections c
set save_count = coalesce(s.cnt, 0)
from (
  select collection_id, count(*)::integer as cnt
  from public.saved_collections
  group by collection_id
) s
where c.id = s.collection_id;

create index if not exists collections_featured_idx
  on public.collections (featured_at desc nulls last)
  where featured_at is not null and visibility = 'public';

create index if not exists collections_public_published_idx
  on public.collections (published_at desc nulls last)
  where visibility = 'public';

create index if not exists collections_public_save_count_idx
  on public.collections (save_count desc, published_at desc)
  where visibility = 'public';

create index if not exists collections_public_updated_idx
  on public.collections (updated_at desc)
  where visibility = 'public';

-- ---------------------------------------------------------------------------
-- Privilege freeze: featured_at + save_count not client-writable
-- ---------------------------------------------------------------------------

create or replace function public.enforce_collection_privilege_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.role() <> 'service_role'
       and current_user not in ('postgres', 'supabase_admin')
       and public.current_app_role() <> 'admin' then
      new.featured_at := null;
      new.save_count := 0;
    end if;
    if new.visibility = 'public' and new.published_at is null then
      new.published_at := now();
    end if;
    return new;
  end if;

  -- UPDATE
  if auth.role() <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin')
     and public.current_app_role() <> 'admin' then
    new.featured_at := old.featured_at;
    new.save_count := old.save_count;
  end if;

  if new.visibility = 'public'
     and old.visibility is distinct from 'public'
     and new.published_at is null then
    new.published_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists collections_enforce_privilege_columns on public.collections;
create trigger collections_enforce_privilege_columns
  before insert or update on public.collections
  for each row
  execute function public.enforce_collection_privilege_columns();

-- ---------------------------------------------------------------------------
-- Maintain save_count from saved_collections
-- ---------------------------------------------------------------------------

create or replace function public.collections_refresh_save_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_id uuid;
begin
  target_id := coalesce(new.collection_id, old.collection_id);
  update public.collections c
  set save_count = (
    select count(*)::integer
    from public.saved_collections sc
    where sc.collection_id = target_id
  )
  where c.id = target_id;
  return coalesce(new, old);
end;
$$;

drop trigger if exists saved_collections_refresh_save_count on public.saved_collections;
create trigger saved_collections_refresh_save_count
  after insert or delete on public.saved_collections
  for each row
  execute function public.collections_refresh_save_count();

-- ---------------------------------------------------------------------------
-- browse_collections — public catalog only (excludes private + unlisted)
-- ---------------------------------------------------------------------------

create or replace function public.browse_collections(
  search_query text default null,
  category_slugs text[] default null,
  country_code_filter text default null,
  locality_filter text default null,
  min_place_count integer default null,
  featured_only boolean default false,
  near_lat double precision default null,
  near_lng double precision default null,
  near_radius_m double precision default null,
  sort_by text default 'recommended',
  page_offset integer default 0,
  page_limit integer default 24
)
returns table (
  id uuid,
  name text,
  description text,
  cover_image_url text,
  icon_key text,
  color_key text,
  owner_id uuid,
  owner_username text,
  owner_display_name text,
  owner_avatar_url text,
  place_count bigint,
  save_count integer,
  featured_at timestamptz,
  published_at timestamptz,
  updated_at timestamptz,
  created_at timestamptz,
  primary_category_slug text,
  geo_locality text,
  geo_region text,
  geo_country_code text,
  collage_urls text[],
  total_count bigint
)
language sql
stable
security invoker
as $$
  with params as (
    select
      nullif(btrim(search_query), '') as term,
      nullif(btrim(coalesce(country_code_filter, '')), '') as country_f,
      nullif(btrim(coalesce(locality_filter, '')), '') as locality_f,
      case
        when category_slugs is null then null
        else array(
          select distinct btrim(s)
          from unnest(category_slugs) as s
          where btrim(s) <> ''
        )
      end as cats,
      nullif(min_place_count, 0) as min_places,
      coalesce(featured_only, false) as feat_only,
      near_lat as lat,
      near_lng as lng,
      least(greatest(coalesce(near_radius_m, 50000), 1000), 500000) as radius_m,
      lower(coalesce(nullif(btrim(sort_by), ''), 'recommended')) as sort_key,
      greatest(coalesce(page_offset, 0), 0) as off,
      least(greatest(coalesce(page_limit, 24), 1), 48) as lim
  ),
  base as (
    select c.*
    from public.collections c
    cross join params
    where c.visibility = 'public'
      and coalesce(c.is_default, false) = false
      and (
        not params.feat_only
        or c.featured_at is not null
      )
      and (
        params.term is null
        or char_length(params.term) < 2
        or c.name ilike ('%' || params.term || '%')
        or coalesce(c.description, '') ilike ('%' || params.term || '%')
        or exists (
          select 1
          from public.profiles pr
          where pr.id = c.owner_id
            and (
              coalesce(pr.username, '') ilike ('%' || params.term || '%')
              or coalesce(pr.display_name, '') ilike ('%' || params.term || '%')
            )
        )
        or exists (
          select 1
          from public.collection_places cp
          join public.places p on p.id = cp.place_id
          where cp.collection_id = c.id
            and p.status = 'published'
            and p.moderation_status = 'approved'
            and (
              coalesce(p.locality, '') ilike ('%' || params.term || '%')
              or coalesce(p.region, '') ilike ('%' || params.term || '%')
              or coalesce(p.country_code::text, '') ilike ('%' || params.term || '%')
              or coalesce(p.name, '') ilike ('%' || params.term || '%')
            )
        )
      )
      and (
        params.cats is null
        or cardinality(params.cats) = 0
        or exists (
          select 1
          from public.collection_places cp
          join public.place_categories pc on pc.place_id = cp.place_id
          join public.categories cat on cat.id = pc.category_id
          join public.places p on p.id = cp.place_id
          where cp.collection_id = c.id
            and p.status = 'published'
            and p.moderation_status = 'approved'
            and cat.slug = any (params.cats)
        )
      )
      and (
        params.country_f is null
        or exists (
          select 1
          from public.collection_places cp
          join public.places p on p.id = cp.place_id
          where cp.collection_id = c.id
            and p.status = 'published'
            and p.moderation_status = 'approved'
            and upper(p.country_code::text) = upper(params.country_f)
        )
      )
      and (
        params.locality_f is null
        or exists (
          select 1
          from public.collection_places cp
          join public.places p on p.id = cp.place_id
          where cp.collection_id = c.id
            and p.status = 'published'
            and p.moderation_status = 'approved'
            and lower(coalesce(p.locality, '')) = lower(params.locality_f)
        )
      )
      and (
        params.lat is null
        or params.lng is null
        or exists (
          select 1
          from public.collection_places cp
          join public.places p on p.id = cp.place_id
          where cp.collection_id = c.id
            and p.status = 'published'
            and p.moderation_status = 'approved'
            and p.location is not null
            and ST_DWithin(
              p.location,
              ST_SetSRID(ST_MakePoint(params.lng, params.lat), 4326)::geography,
              params.radius_m
            )
        )
      )
  ),
  with_counts as (
    select
      b.*,
      (
        select count(*)::bigint
        from public.collection_places cp
        join public.places p on p.id = cp.place_id
        where cp.collection_id = b.id
          and p.status = 'published'
          and p.moderation_status = 'approved'
      ) as pub_place_count
    from base b
  ),
  filtered as (
    select w.*
    from with_counts w
    cross join params
    where params.min_places is null
      or w.pub_place_count >= params.min_places
  ),
  counted as (
    select count(*)::bigint as total from filtered
  ),
  enriched as (
    select
      f.id,
      f.name,
      f.description,
      f.cover_image_url,
      f.icon_key,
      f.color_key,
      f.owner_id,
      pr.username as owner_username,
      pr.display_name as owner_display_name,
      pr.avatar_url as owner_avatar_url,
      f.pub_place_count as place_count,
      f.save_count,
      f.featured_at,
      f.published_at,
      f.updated_at,
      f.created_at,
      (
        select cat.slug
        from public.collection_places cp
        join public.place_categories pc on pc.place_id = cp.place_id
        join public.categories cat on cat.id = pc.category_id
        join public.places p on p.id = cp.place_id
        where cp.collection_id = f.id
          and p.status = 'published'
          and p.moderation_status = 'approved'
        group by cat.slug
        order by count(*) desc, cat.slug asc
        limit 1
      ) as primary_category_slug,
      (
        select p.locality
        from public.collection_places cp
        join public.places p on p.id = cp.place_id
        where cp.collection_id = f.id
          and p.status = 'published'
          and p.moderation_status = 'approved'
          and p.locality is not null
        group by p.locality
        order by count(*) desc, p.locality asc
        limit 1
      ) as geo_locality,
      (
        select p.region
        from public.collection_places cp
        join public.places p on p.id = cp.place_id
        where cp.collection_id = f.id
          and p.status = 'published'
          and p.moderation_status = 'approved'
          and p.region is not null
        group by p.region
        order by count(*) desc, p.region asc
        limit 1
      ) as geo_region,
      (
        select p.country_code::text
        from public.collection_places cp
        join public.places p on p.id = cp.place_id
        where cp.collection_id = f.id
          and p.status = 'published'
          and p.moderation_status = 'approved'
          and p.country_code is not null
        group by p.country_code
        order by count(*) desc, p.country_code::text asc
        limit 1
      ) as geo_country_code,
      (
        select coalesce(
          array_agg(img.url order by img.ord),
          array[]::text[]
        )
        from (
          select m.url, row_number() over (order by cp.sort_order asc, m.sort_order asc nulls last) as ord
          from public.collection_places cp
          join public.places p on p.id = cp.place_id
          join public.media m
            on m.owner_type = 'place'
           and m.owner_id = p.id
           and m.kind = 'image'
          where cp.collection_id = f.id
            and p.status = 'published'
            and p.moderation_status = 'approved'
          limit 4
        ) img
      ) as collage_urls,
      (select total from counted) as total_count,
      (
        select count(*)::bigint
        from public.saved_collections sc
        where sc.collection_id = f.id
          and sc.created_at > now() - interval '7 days'
      ) as saves_7d
    from filtered f
    left join public.profiles pr on pr.id = f.owner_id
  )
  select
    e.id,
    e.name,
    e.description,
    e.cover_image_url,
    e.icon_key,
    e.color_key,
    e.owner_id,
    e.owner_username,
    e.owner_display_name,
    e.owner_avatar_url,
    e.place_count,
    e.save_count,
    e.featured_at,
    e.published_at,
    e.updated_at,
    e.created_at,
    e.primary_category_slug,
    e.geo_locality,
    e.geo_region,
    e.geo_country_code,
    e.collage_urls,
    e.total_count
  from enriched e
  cross join params
  order by
    case when params.sort_key = 'featured' then e.featured_at end desc nulls last,
    case when params.sort_key = 'recent' then coalesce(e.published_at, e.created_at) end desc nulls last,
    case when params.sort_key = 'updated' then e.updated_at end desc nulls last,
    case when params.sort_key = 'popular' then e.save_count end desc nulls last,
    case when params.sort_key = 'most_saved' then e.save_count end desc nulls last,
    case when params.sort_key = 'trending' then e.saves_7d end desc nulls last,
    case
      when params.sort_key = 'recommended' then
        (coalesce(e.save_count, 0) * 3)
        + (case when e.featured_at is not null then 50 else 0 end)
        + (least(e.place_count, 20)::integer * 2)
        + (case when e.cover_image_url is not null or cardinality(e.collage_urls) > 0 then 10 else 0 end)
        + (case
            when coalesce(e.published_at, e.created_at) > now() - interval '14 days' then 15
            when coalesce(e.published_at, e.created_at) > now() - interval '60 days' then 5
            else 0
          end)
    end desc nulls last,
    coalesce(e.published_at, e.created_at) desc,
    e.id asc
  offset (select off from params)
  limit (select lim from params);
$$;

grant execute on function public.browse_collections(
  text, text[], text, text, integer, boolean, double precision, double precision, double precision, text, integer, integer
) to anon, authenticated, service_role;

comment on function public.browse_collections is
  'Paginated public collections discovery. Excludes private and unlisted. Filters by search, place categories, geo, and nearby radius.';

-- ---------------------------------------------------------------------------
-- Country facets for discovery filters
-- ---------------------------------------------------------------------------

create or replace function public.browse_collection_country_facets(
  search_query text default null,
  category_slugs text[] default null
)
returns table (
  country_code text,
  collection_count bigint
)
language sql
stable
security invoker
as $$
  with params as (
    select
      nullif(btrim(search_query), '') as term,
      case
        when category_slugs is null then null
        else array(
          select distinct btrim(s)
          from unnest(category_slugs) as s
          where btrim(s) <> ''
        )
      end as cats
  ),
  public_cols as (
    select c.id
    from public.collections c
    cross join params
    where c.visibility = 'public'
      and coalesce(c.is_default, false) = false
      and (
        params.term is null
        or char_length(params.term) < 2
        or c.name ilike ('%' || params.term || '%')
        or coalesce(c.description, '') ilike ('%' || params.term || '%')
      )
      and (
        params.cats is null
        or cardinality(params.cats) = 0
        or exists (
          select 1
          from public.collection_places cp
          join public.place_categories pc on pc.place_id = cp.place_id
          join public.categories cat on cat.id = pc.category_id
          join public.places p on p.id = cp.place_id
          where cp.collection_id = c.id
            and p.status = 'published'
            and p.moderation_status = 'approved'
            and cat.slug = any (params.cats)
        )
      )
  ),
  place_countries as (
    select
      upper(p.country_code::text) as country_code,
      cp.collection_id
    from public_cols pc
    join public.collection_places cp on cp.collection_id = pc.id
    join public.places p on p.id = cp.place_id
    where p.status = 'published'
      and p.moderation_status = 'approved'
      and p.country_code is not null
  )
  select
    pc.country_code,
    count(distinct pc.collection_id)::bigint as collection_count
  from place_countries pc
  group by pc.country_code
  order by collection_count desc, pc.country_code asc
  limit 40;
$$;

grant execute on function public.browse_collection_country_facets(text, text[])
  to anon, authenticated, service_role;
