-- Slim marker DTO for discovery map: one round-trip, no description/media/posts.
-- Keeps existing places_in_viewport for callers that need full rows.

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
  where p.status = 'published'
    and p.location && ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326)::geography
    and (
      p.moderation_status = 'approved'
      or p.created_by = auth.uid()
    )
  order by p.created_at desc
  limit least(greatest(result_limit, 1), 200);
$$;

comment on function public.places_in_viewport_markers is
  'Marker-minimal published places in a WGS84 viewport (approved + caller own).';

grant execute on function public.places_in_viewport_markers(
  double precision,
  double precision,
  double precision,
  double precision,
  integer
) to anon, authenticated, service_role;
