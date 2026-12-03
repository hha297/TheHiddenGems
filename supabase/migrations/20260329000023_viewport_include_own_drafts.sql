-- Discovery map: owners can see their own draft places in the viewport
-- (distinct from public published pins). Guests still only see approved published.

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
  order by p.created_at desc
  limit least(greatest(result_limit, 1), 200);
$$;

comment on function public.places_in_viewport is
  'Viewport places: approved published for everyone, plus the caller''s own published/pending and drafts.';

create or replace function public.places_in_viewport_markers(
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
  locality text,
  region text,
  country_code text,
  status text,
  primary_category_slug text,
  updated_at timestamptz
)
language sql
stable
security invoker
as $$
  select
    p.id,
    p.slug,
    p.name,
    ST_X(p.location::geometry) as longitude,
    ST_Y(p.location::geometry) as latitude,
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
    p.updated_at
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
  order by p.created_at desc
  limit least(greatest(result_limit, 1), 200);
$$;

comment on function public.places_in_viewport_markers is
  'Marker DTO for viewport: approved published + caller own published/pending and drafts.';
