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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint places_name_length check (char_length(name) between 2 and 120)
);

create index places_location_gix on public.places using gist (location);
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
begin
  base_username := coalesce(
    nullif(regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9_]', '', 'g'), ''),
    'user'
  );
  final_username := substr(base_username, 1, 24) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);

  insert into public.profiles (id, username, display_name)
  values (new.id, final_username, split_part(new.email, '@', 1));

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
