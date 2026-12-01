-- Global place browse for List View: search, filters, sort, offset pagination.
-- Visibility matches public discovery: published + approved (owners still see own via RLS on direct selects;
-- this RPC is intentionally public-catalog oriented).

create or replace function public.browse_places(
  search_query text default null,
  category_slugs text[] default null,
  country_code_filter text default null,
  region_filter text default null,
  locality_filter text default null,
  has_photos boolean default null,
  has_contributions boolean default null,
  sort_by text default 'newest',
  page_offset integer default 0,
  page_limit integer default 24
)
returns table (
  id uuid,
  slug text,
  name text,
  description text,
  locality text,
  region text,
  country_code char(2),
  created_at timestamptz,
  updated_at timestamptz,
  category_slug text,
  cover_url text,
  like_count bigint,
  contribution_count bigint,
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
      nullif(btrim(coalesce(region_filter, '')), '') as region_f,
      nullif(btrim(coalesce(locality_filter, '')), '') as locality_f,
      case
        when category_slugs is null then null
        else array(
          select distinct btrim(s)
          from unnest(category_slugs) as s
          where btrim(s) <> ''
        )
      end as cats,
      lower(coalesce(nullif(btrim(sort_by), ''), 'newest')) as sort_key,
      greatest(coalesce(page_offset, 0), 0) as off,
      least(greatest(coalesce(page_limit, 24), 1), 48) as lim
  ),
  visible as (
    select p.*
    from public.places p
    cross join params
    where p.status = 'published'
      and p.moderation_status = 'approved'
      and (
        params.term is null
        or char_length(params.term) < 2
        or p.name ilike ('%' || params.term || '%')
        or coalesce(p.description, '') ilike ('%' || params.term || '%')
        or coalesce(p.locality, '') ilike ('%' || params.term || '%')
        or coalesce(p.region, '') ilike ('%' || params.term || '%')
        or coalesce(p.address_line, '') ilike ('%' || params.term || '%')
        or coalesce(p.country_code::text, '') ilike ('%' || params.term || '%')
      )
      and (
        params.country_f is null
        or upper(p.country_code::text) = upper(params.country_f)
      )
      and (
        params.region_f is null
        or lower(coalesce(p.region, '')) = lower(params.region_f)
      )
      and (
        params.locality_f is null
        or lower(coalesce(p.locality, '')) = lower(params.locality_f)
      )
      and (
        params.cats is null
        or cardinality(params.cats) = 0
        or exists (
          select 1
          from public.place_categories pc
          join public.categories c on c.id = pc.category_id
          where pc.place_id = p.id
            and c.slug = any (params.cats)
        )
      )
      and (
        has_photos is null
        or has_photos = false
        or exists (
          select 1
          from public.media m
          where m.owner_type = 'place'
            and m.owner_id = p.id
            and m.kind = 'image'
        )
      )
      and (
        has_contributions is null
        or has_contributions = false
        or exists (
          select 1
          from public.posts po
          where po.place_id = p.id
            and po.status = 'published'
            and po.visibility = 'public'
            and po.moderation_status = 'approved'
        )
      )
  ),
  counted as (
    select count(*)::bigint as total from visible
  ),
  enriched as (
    select
      v.id,
      v.slug,
      v.name,
      v.description,
      v.locality,
      v.region,
      v.country_code,
      v.created_at,
      v.updated_at,
      (
        select c.slug
        from public.place_categories pc
        join public.categories c on c.id = pc.category_id
        where pc.place_id = v.id
        order by c.slug asc
        limit 1
      ) as category_slug,
      (
        select m.url
        from public.media m
        where m.owner_type = 'place'
          and m.owner_id = v.id
          and m.kind = 'image'
        order by m.sort_order asc nulls last, m.created_at asc
        limit 1
      ) as cover_url,
      (
        select count(*)::bigint
        from public.likes l
        where l.target_type = 'place'
          and l.target_id = v.id
      ) as like_count,
      (
        select count(*)::bigint
        from public.posts po
        where po.place_id = v.id
          and po.status = 'published'
          and po.visibility = 'public'
          and po.moderation_status = 'approved'
      ) as contribution_count,
      (select total from counted) as total_count
    from visible v
  )
  select
    e.id,
    e.slug,
    e.name,
    e.description,
    e.locality,
    e.region,
    e.country_code,
    e.created_at,
    e.updated_at,
    e.category_slug,
    e.cover_url,
    e.like_count,
    e.contribution_count,
    e.total_count
  from enriched e
  cross join params
  order by
    case when params.sort_key = 'oldest' then e.created_at end asc nulls last,
    case when params.sort_key = 'newest' then e.created_at end desc nulls last,
    case when params.sort_key = 'updated' then e.updated_at end desc nulls last,
    case when params.sort_key = 'popular' then e.like_count end desc nulls last,
    case when params.sort_key = 'name_asc' then lower(e.name) end asc nulls last,
    case when params.sort_key = 'name_desc' then lower(e.name) end desc nulls last,
    e.created_at desc,
    e.id asc
  offset (select off from params)
  limit (select lim from params);
$$;

grant execute on function public.browse_places(
  text, text[], text, text, text, boolean, boolean, text, integer, integer
) to anon, authenticated, service_role;

comment on function public.browse_places is
  'Paginated global browse of published+approved places with search, filters, and sort.';

-- Facets for filter sidebar (countries always; regions/cities scoped by parent filters).
create or replace function public.browse_place_facets(
  country_code_filter text default null,
  region_filter text default null
)
returns json
language sql
stable
security invoker
as $$
  with base as (
    select
      p.country_code,
      p.region,
      p.locality
    from public.places p
    where p.status = 'published'
      and p.moderation_status = 'approved'
  ),
  countries as (
    select
      upper(b.country_code::text) as code,
      count(*)::int as count
    from base b
    where b.country_code is not null
    group by 1
    order by count desc, code asc
  ),
  regions as (
    select
      b.region as name,
      count(*)::int as count
    from base b
    where nullif(btrim(coalesce(country_code_filter, '')), '') is not null
      and upper(b.country_code::text) = upper(btrim(country_code_filter))
      and nullif(btrim(coalesce(b.region, '')), '') is not null
    group by 1
    order by count desc, name asc
  ),
  localities as (
    select
      b.locality as name,
      count(*)::int as count
    from base b
    where nullif(btrim(coalesce(country_code_filter, '')), '') is not null
      and upper(b.country_code::text) = upper(btrim(country_code_filter))
      and (
        nullif(btrim(coalesce(region_filter, '')), '') is null
        or lower(coalesce(b.region, '')) = lower(btrim(region_filter))
      )
      and nullif(btrim(coalesce(b.locality, '')), '') is not null
    group by 1
    order by count desc, name asc
    limit 200
  )
  select json_build_object(
    'countries', coalesce((select json_agg(json_build_object('code', code, 'count', count)) from countries), '[]'::json),
    'regions', coalesce((select json_agg(json_build_object('name', name, 'count', count)) from regions), '[]'::json),
    'localities', coalesce((select json_agg(json_build_object('name', name, 'count', count)) from localities), '[]'::json)
  );
$$;

grant execute on function public.browse_place_facets(text, text) to anon, authenticated, service_role;

comment on function public.browse_place_facets is
  'Distinct country/region/locality facets for List View filters.';

create index if not exists places_browse_created_idx
  on public.places (created_at desc)
  where status = 'published' and moderation_status = 'approved';

create index if not exists places_browse_country_idx
  on public.places (country_code, region, locality)
  where status = 'published' and moderation_status = 'approved';
