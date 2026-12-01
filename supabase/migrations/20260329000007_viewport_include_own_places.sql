-- Discovery map: owners must see their own published places while moderation is pending.
-- Public visitors still only get published + approved.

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
    and p.location && ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326)::geography
    and (
      p.moderation_status = 'approved'
      or p.created_by = auth.uid()
    )
  order by p.created_at desc
  limit least(greatest(result_limit, 1), 200);
$$;

comment on function public.places_in_viewport is
  'Returns published places in a WGS84 viewport: approved for everyone, plus the caller''s own (e.g. pending moderation).';
