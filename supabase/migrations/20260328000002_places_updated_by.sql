-- Track who last modified core place fields (name/location/category/description).
-- Community notes/photos do not write this column — they are contributions, not updates.

alter table public.places
  add column if not exists updated_by uuid references public.profiles (id) on delete set null;

create index if not exists places_updated_by_idx on public.places (updated_by);
