-- Global community place search (name, description, locality, region, country).
-- Respects public visibility: published + approved (RLS still applies for owners).

create or replace function public.search_places(
  search_query text,
  result_limit integer default 12,
  category_slug text default null
)
returns table (
  id uuid,
  slug text,
  name text,
  locality text,
  region text,
  country_code char(2),
  longitude double precision,
  latitude double precision,
  rank real
)
language sql
stable
security invoker
as $$
  with q as (
    select nullif(btrim(search_query), '') as term
  )
  select
    p.id,
    p.slug,
    p.name,
    p.locality,
    p.region,
    p.country_code,
    ST_X(p.location::geometry) as longitude,
    ST_Y(p.location::geometry) as latitude,
    (
      case
        when p.name ilike (select term from q) then 3.0
        when p.name ilike ((select term from q) || '%') then 2.5
        when p.name ilike ('%' || (select term from q) || '%') then 2.0
        when coalesce(p.locality, '') ilike ('%' || (select term from q) || '%') then 1.5
        when coalesce(p.region, '') ilike ('%' || (select term from q) || '%') then 1.2
        when coalesce(p.description, '') ilike ('%' || (select term from q) || '%') then 1.0
        else 0.5
      end
    )::real as rank
  from public.places p
  cross join q
  where q.term is not null
    and char_length(q.term) >= 2
    and (
      p.created_by = auth.uid()
      or (p.status = 'published' and p.moderation_status = 'approved')
    )
    and (
      p.name ilike ('%' || q.term || '%')
      or coalesce(p.description, '') ilike ('%' || q.term || '%')
      or coalesce(p.locality, '') ilike ('%' || q.term || '%')
      or coalesce(p.region, '') ilike ('%' || q.term || '%')
      or coalesce(p.country_code::text, '') ilike ('%' || q.term || '%')
    )
    and (
      category_slug is null
      or btrim(category_slug) = ''
      or exists (
        select 1
        from public.place_categories pc
        join public.categories c on c.id = pc.category_id
        where pc.place_id = p.id
          and c.slug = btrim(category_slug)
      )
    )
  order by rank desc, p.created_at desc
  limit least(greatest(result_limit, 1), 40);
$$;

grant execute on function public.search_places(text, integer, text) to anon, authenticated, service_role;

comment on function public.search_places is
  'Full-database community place search by name/description/locality. Visibility-aware.';

-- Optional trigram indexes (skip silently if pg_trgm unavailable).
do $$
begin
  create extension if not exists pg_trgm;
  execute 'create index if not exists places_name_trgm_idx on public.places using gin (name gin_trgm_ops)';
  execute 'create index if not exists places_locality_trgm_idx on public.places using gin (locality gin_trgm_ops)';
exception
  when others then
    raise notice 'pg_trgm indexes skipped: %', sqlerrm;
end $$;
