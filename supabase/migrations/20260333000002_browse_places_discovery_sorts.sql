-- Phase 3 Discovery: extend browse_places with trending / most_saved /
-- most_contributed / recently_verified / recommended.
-- Preserve popular = lifetime place likes.
-- Must drop first: return type gains save_count + verification columns.

drop function if exists public.browse_places(
  text, text[], text, text, text, boolean, boolean, text, integer, integer
);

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
  total_count bigint,
  save_count integer,
  verification_status text,
  last_verified_at timestamptz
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
        or (
          params.country_f = '__unknown__'
          and p.country_code is null
        )
        or (
          params.country_f = '__international__'
          and p.country_code is null
        )
        or (
          params.country_f not in ('__unknown__', '__international__')
          and upper(p.country_code::text) = upper(params.country_f)
        )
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
      and (
        params.sort_key <> 'recently_verified'
        or (
          p.verification_status = 'verified'
          and p.last_verified_at is not null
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
      v.save_count,
      v.verification_status::text as verification_status,
      v.last_verified_at,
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
      (
        -- Trending: unique users in last 7 days (saves*4 + likes*3 + contributions*5)
        (
          select count(distinct sp.user_id)::bigint
          from public.saved_places sp
          where sp.place_id = v.id
            and sp.created_at > now() - interval '7 days'
        ) * 4
        + (
          select count(distinct l.user_id)::bigint
          from public.likes l
          where l.target_type = 'place'
            and l.target_id = v.id
            and l.created_at > now() - interval '7 days'
        ) * 3
        + (
          select count(distinct po.author_id)::bigint
          from public.posts po
          where po.place_id = v.id
            and po.status = 'published'
            and po.visibility = 'public'
            and po.moderation_status = 'approved'
            and po.created_at > now() - interval '7 days'
        ) * 5
      ) as trending_score,
      (
        -- Recommended: quality + trust + engagement (not pure popularity)
        (coalesce(v.save_count, 0) * 2)
        + (
          select count(*)::integer
          from public.likes l
          where l.target_type = 'place' and l.target_id = v.id
        )
        + (
          select count(*)::integer * 3
          from public.posts po
          where po.place_id = v.id
            and po.status = 'published'
            and po.visibility = 'public'
            and po.moderation_status = 'approved'
        )
        + (case when v.verification_status = 'verified' then 25 else 0 end)
        + (case
            when exists (
              select 1 from public.media m
              where m.owner_type = 'place' and m.owner_id = v.id and m.kind = 'image'
            ) then 12 else 0
          end)
        + (case when coalesce(v.description, '') <> '' then 8 else 0 end)
        + (case when v.address_line is not null or v.locality is not null then 5 else 0 end)
        + (case
            when v.created_at > now() - interval '30 days' then 10
            when v.created_at > now() - interval '180 days' then 4
            else 0
          end)
      ) as recommended_score,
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
    e.total_count,
    e.save_count,
    e.verification_status,
    e.last_verified_at
  from enriched e
  cross join params
  order by
    case when params.sort_key = 'oldest' then e.created_at end asc nulls last,
    case when params.sort_key = 'newest' then e.created_at end desc nulls last,
    case when params.sort_key = 'updated' then e.updated_at end desc nulls last,
    case when params.sort_key = 'popular' then e.like_count end desc nulls last,
    case when params.sort_key = 'most_saved' then e.save_count end desc nulls last,
    case when params.sort_key = 'most_contributed' then e.contribution_count end desc nulls last,
    case when params.sort_key = 'trending' then e.trending_score end desc nulls last,
    case when params.sort_key = 'recently_verified' then e.last_verified_at end desc nulls last,
    case when params.sort_key = 'recommended' then e.recommended_score end desc nulls last,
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
  'Public place catalog. popular=lifetime likes; trending=7d unique engagement; most_saved=save_count; most_contributed=approved posts; recently_verified=last_verified_at; recommended=quality+trust+engagement score.';
