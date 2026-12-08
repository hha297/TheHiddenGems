-- Expose verification_status on slim map markers for verified badge overlays.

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
  verification_status text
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
    p.address_line,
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
    p.verification_status::text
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

grant execute on function public.places_in_viewport_markers(
  double precision,
  double precision,
  double precision,
  double precision,
  integer
) to anon, authenticated, service_role;

comment on function public.places_in_viewport_markers is
  'Slim viewport markers for discovery map. Includes verification_status for badge overlays.';
