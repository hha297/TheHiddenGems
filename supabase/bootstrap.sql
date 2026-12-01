-- Enable required PostgreSQL extensions for The Hidden Gems.
-- PostGIS powers geographic queries; citext helps with case-insensitive usernames.

create extension if not exists "pgcrypto";
create extension if not exists "citext";
create extension if not exists "postgis";

comment on extension postgis is 'Geographic objects and spatial indexes for place discovery';

-- Initial schema foundation for The Hidden Gems.
-- Intentionally lean: ownership, Place/Post separation, media metadata, moderation hooks,
-- and spatial indexes. Expand as product requirements demand.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.place_status as enum ('draft', 'published', 'archived', 'hidden');
create type public.post_status as enum ('draft', 'published', 'archived', 'removed');
create type public.post_visibility as enum ('public', 'followers', 'private');
create type public.moderation_status as enum ('pending', 'approved', 'flagged', 'rejected');
create type public.media_kind as enum ('image', 'video');
create type public.media_owner_type as enum ('user', 'place', 'post');

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username citext not null unique,
  display_name text,
  bio text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_length check (char_length(username) between 3 and 32)
);

create index profiles_username_idx on public.profiles (username);

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  parent_id uuid references public.categories (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Places
-- ---------------------------------------------------------------------------

create table public.places (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  -- geography(Point, 4326) for global distance / viewport queries
  location geography(point, 4326) not null,
  address_line text,
  locality text,
  region text,
  country_code char(2),
  status public.place_status not null default 'draft',
  moderation_status public.moderation_status not null default 'pending',
  created_by uuid not null references public.profiles (id) on delete restrict,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint places_name_length check (char_length(name) between 2 and 120)
);

create index places_location_gix on public.places using gist (location);
create index places_updated_by_idx on public.places (updated_by);
create index places_status_idx on public.places (status);
create index places_created_by_idx on public.places (created_by);
create index places_moderation_idx on public.places (moderation_status);

create table public.place_categories (
  place_id uuid not null references public.places (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  primary key (place_id, category_id)
);

-- ---------------------------------------------------------------------------
-- Posts (community contributions linked to Places)
-- ---------------------------------------------------------------------------

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text,
  body text,
  visibility public.post_visibility not null default 'public',
  status public.post_status not null default 'draft',
  moderation_status public.moderation_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index posts_place_id_idx on public.posts (place_id);
create index posts_author_id_idx on public.posts (author_id);
create index posts_status_visibility_idx on public.posts (status, visibility);

-- ---------------------------------------------------------------------------
-- Media metadata (assets live in Cloudinary)
-- ---------------------------------------------------------------------------

create table public.media (
  id uuid primary key default gen_random_uuid(),
  owner_type public.media_owner_type not null,
  owner_id uuid not null,
  kind public.media_kind not null,
  cloudinary_public_id text not null,
  url text not null,
  width integer,
  height integer,
  mime_type text,
  bytes integer,
  alt_text text,
  sort_order integer not null default 0,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index media_owner_idx on public.media (owner_type, owner_id);
create index media_created_by_idx on public.media (created_by);

-- ---------------------------------------------------------------------------
-- Reports (moderation / trust)
-- ---------------------------------------------------------------------------

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('place', 'post', 'media', 'user')),
  target_id uuid not null,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create index reports_status_idx on public.reports (status);
create index reports_target_idx on public.reports (target_type, target_id);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger places_set_updated_at
before update on public.places
for each row execute function public.set_updated_at();

create trigger posts_set_updated_at
before update on public.posts
for each row execute function public.set_updated_at();

-- Auto-create a profile row when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  final_username text;
  meta_name text;
  meta_avatar text;
begin
  base_username := coalesce(
    nullif(regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9_]', '', 'g'), ''),
    'user'
  );
  final_username := substr(base_username, 1, 24) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);

  meta_name := nullif(trim(coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    new.raw_user_meta_data->>'display_name',
    ''
  )), '');

  meta_avatar := nullif(trim(coalesce(
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'picture',
    ''
  )), '');

  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id,
    final_username,
    coalesce(meta_name, split_part(new.email, '@', 1)),
    meta_avatar
  );

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Viewport query helper for map loading.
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
    and p.moderation_status in ('approved', 'pending')
    and p.location && ST_MakeEnvelope(min_lng, min_lat, max_lng, max_lat, 4326)::geography
  order by p.created_at desc
  limit least(greatest(result_limit, 1), 200);
$$;

comment on function public.places_in_viewport is
  'Returns published places intersecting a WGS84 viewport envelope. Use with map camera bounds.';

-- Row Level Security policies
-- Principle: never rely on frontend authorization alone.
-- Service-role key must never be exposed to clients.

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.places enable row level security;
alter table public.place_categories enable row level security;
alter table public.posts enable row level security;
alter table public.media enable row level security;
alter table public.reports enable row level security;

-- Profiles: public read; users update their own profile
create policy "profiles_select_public"
  on public.profiles for select
  using (true);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Categories: public read
create policy "categories_select_public"
  on public.categories for select
  using (true);

-- Places: public can read published; owners manage their own
create policy "places_select_published"
  on public.places for select
  using (
    status = 'published'
    or created_by = auth.uid()
  );

create policy "places_insert_authenticated"
  on public.places for insert
  to authenticated
  with check (created_by = auth.uid());

create policy "places_update_own"
  on public.places for update
  to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

create policy "places_delete_own"
  on public.places for delete
  to authenticated
  using (created_by = auth.uid());

-- Place categories: readable with place; writable by place owner
create policy "place_categories_select"
  on public.place_categories for select
  using (
    exists (
      select 1 from public.places p
      where p.id = place_id
        and (p.status = 'published' or p.created_by = auth.uid())
    )
  );

create policy "place_categories_write_own_place"
  on public.place_categories for all
  to authenticated
  using (
    exists (
      select 1 from public.places p
      where p.id = place_id and p.created_by = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.places p
      where p.id = place_id and p.created_by = auth.uid()
    )
  );

-- Posts: public posts readable; authors manage own
create policy "posts_select_visible"
  on public.posts for select
  using (
    (status = 'published' and visibility = 'public')
    or author_id = auth.uid()
  );

create policy "posts_insert_authenticated"
  on public.posts for insert
  to authenticated
  with check (author_id = auth.uid());

create policy "posts_update_own"
  on public.posts for update
  to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

create policy "posts_delete_own"
  on public.posts for delete
  to authenticated
  using (author_id = auth.uid());

-- Media: readable when associated content is readable; creators manage own
create policy "media_select_publicish"
  on public.media for select
  using (
    created_by = auth.uid()
    or (
      owner_type = 'place'
      and exists (
        select 1 from public.places p
        where p.id = owner_id and (p.status = 'published' or p.created_by = auth.uid())
      )
    )
    or (
      owner_type = 'post'
      and exists (
        select 1 from public.posts po
        where po.id = owner_id
          and (
            (po.status = 'published' and po.visibility = 'public')
            or po.author_id = auth.uid()
          )
      )
    )
    or owner_type = 'user'
  );

create policy "media_insert_own"
  on public.media for insert
  to authenticated
  with check (created_by = auth.uid());

create policy "media_update_own"
  on public.media for update
  to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

create policy "media_delete_own"
  on public.media for delete
  to authenticated
  using (created_by = auth.uid());

-- Reports: authenticated users can create; reporters can read their own
create policy "reports_insert_authenticated"
  on public.reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

create policy "reports_select_own"
  on public.reports for select
  to authenticated
  using (reporter_id = auth.uid());

-- Table privileges for PostgREST roles (RLS still applies).
grant usage on schema public to anon, authenticated;

grant select on table public.profiles to anon, authenticated;
grant insert, update on table public.profiles to authenticated;

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

grant select on table public.categories to anon, authenticated;

grant select on table public.places to anon, authenticated;
grant insert, update, delete on table public.places to authenticated;

grant select on table public.place_categories to anon, authenticated;
grant insert, update, delete on table public.place_categories to authenticated;

grant select on table public.posts to anon, authenticated;
grant insert, update, delete on table public.posts to authenticated;

grant select on table public.media to anon, authenticated;
grant insert, update, delete on table public.media to authenticated;

grant select on table public.reports to authenticated;
grant insert on table public.reports to authenticated;

grant execute on function public.places_in_viewport(double precision, double precision, double precision, double precision, integer) to anon, authenticated;

-- Security expectations (documented for operators):
-- 1. All user-owned tables have RLS enabled.
-- 2. Public content is explicitly gated by status/visibility columns.
-- 3. Moderation tooling should use a privileged server role / Edge Function, not the anon key.
-- 4. Never ship SUPABASE_SERVICE_ROLE_KEY to web or mobile clients.

-- Development seed data (categories only — no fake production places).

insert into public.categories (slug, name, description) values
  ('nature', 'Nature', 'Natural landscapes, trails, viewpoints, and outdoor discoveries'),
  ('food-drink', 'Food & Drink', 'Cafés, restaurants, bakeries, and local food finds'),
  ('shops', 'Shops', 'Retail stores and local shopping discoveries'),
  ('services', 'Services', 'Useful local services and workshops'),
  ('accommodation', 'Accommodation', 'Places to stay recommended by the community'),
  ('work-study', 'Work & Study', 'Coworking spaces, libraries, and quiet work spots'),
  ('attractions', 'Attractions', 'Cultural sites, landmarks, and experiences'),
  ('housing', 'Housing', 'Residential buildings and neighborhoods with community notes'),
  ('arts-culture', 'Arts & Culture', 'Galleries, theaters, street art, and cultural venues'),
  ('wellness', 'Wellness', 'Saunas, spas, parks for wellbeing, and active recovery spots'),
  ('nightlife', 'Nightlife', 'Bars, live music, and evening hangouts')
on conflict (slug) do nothing;

