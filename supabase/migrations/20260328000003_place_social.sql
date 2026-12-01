-- Social / community interactions for Place Detail:
-- likes (place|post), saved places, collections, comments on posts.
-- Extends reports to allow reporting comments.

-- ---------------------------------------------------------------------------
-- Likes (place or post contribution)
-- ---------------------------------------------------------------------------

create table if not exists public.likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('place', 'post')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

create index if not exists likes_target_idx on public.likes (target_type, target_id);

alter table public.likes enable row level security;

drop policy if exists "likes_select_public" on public.likes;
create policy "likes_select_public"
  on public.likes for select
  using (true);

drop policy if exists "likes_insert_own" on public.likes;
create policy "likes_insert_own"
  on public.likes for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "likes_delete_own" on public.likes;
create policy "likes_delete_own"
  on public.likes for delete
  to authenticated
  using (user_id = auth.uid());

grant select on table public.likes to anon, authenticated, service_role;
grant insert, delete on table public.likes to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Saved places (default bookmark list)
-- ---------------------------------------------------------------------------

create table if not exists public.saved_places (
  user_id uuid not null references public.profiles (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

create index if not exists saved_places_place_idx on public.saved_places (place_id);

alter table public.saved_places enable row level security;

drop policy if exists "saved_places_select_own" on public.saved_places;
create policy "saved_places_select_own"
  on public.saved_places for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "saved_places_insert_own" on public.saved_places;
create policy "saved_places_insert_own"
  on public.saved_places for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "saved_places_delete_own" on public.saved_places;
create policy "saved_places_delete_own"
  on public.saved_places for delete
  to authenticated
  using (user_id = auth.uid());

grant select, insert, delete on table public.saved_places to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Collections
-- ---------------------------------------------------------------------------

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text,
  is_default boolean not null default false,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint collections_name_length check (char_length(name) between 1 and 80)
);

create index if not exists collections_owner_idx on public.collections (owner_id);

create unique index if not exists collections_one_default_per_owner
  on public.collections (owner_id)
  where is_default = true;

create table if not exists public.collection_places (
  collection_id uuid not null references public.collections (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  sort_order integer not null default 0,
  added_at timestamptz not null default now(),
  primary key (collection_id, place_id)
);

create index if not exists collection_places_place_idx on public.collection_places (place_id);

alter table public.collections enable row level security;
alter table public.collection_places enable row level security;

drop policy if exists "collections_select_own_or_public" on public.collections;
create policy "collections_select_own_or_public"
  on public.collections for select
  using (owner_id = auth.uid() or is_public = true);

drop policy if exists "collections_insert_own" on public.collections;
create policy "collections_insert_own"
  on public.collections for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "collections_update_own" on public.collections;
create policy "collections_update_own"
  on public.collections for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "collections_delete_own" on public.collections;
create policy "collections_delete_own"
  on public.collections for delete
  to authenticated
  using (owner_id = auth.uid());

drop policy if exists "collection_places_select" on public.collection_places;
create policy "collection_places_select"
  on public.collection_places for select
  using (
    exists (
      select 1 from public.collections c
      where c.id = collection_id
        and (c.owner_id = auth.uid() or c.is_public = true)
    )
  );

drop policy if exists "collection_places_insert_own" on public.collection_places;
create policy "collection_places_insert_own"
  on public.collection_places for insert
  to authenticated
  with check (
    exists (
      select 1 from public.collections c
      where c.id = collection_id and c.owner_id = auth.uid()
    )
  );

drop policy if exists "collection_places_delete_own" on public.collection_places;
create policy "collection_places_delete_own"
  on public.collection_places for delete
  to authenticated
  using (
    exists (
      select 1 from public.collections c
      where c.id = collection_id and c.owner_id = auth.uid()
    )
  );

drop trigger if exists collections_set_updated_at on public.collections;
create trigger collections_set_updated_at
  before update on public.collections
  for each row execute function public.set_updated_at();

grant select on table public.collections to anon, authenticated, service_role;
grant insert, update, delete on table public.collections to authenticated, service_role;

grant select on table public.collection_places to anon, authenticated, service_role;
grant insert, delete on table public.collection_places to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Comments on posts (contributions)
-- ---------------------------------------------------------------------------

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint comments_body_length check (char_length(body) between 1 and 4000)
);

create index if not exists comments_post_idx on public.comments (post_id, created_at);
create index if not exists comments_parent_idx on public.comments (parent_id);

alter table public.comments enable row level security;

drop policy if exists "comments_select_visible_post" on public.comments;
create policy "comments_select_visible_post"
  on public.comments for select
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id
        and (
          p.author_id = auth.uid()
          or (p.status = 'published' and p.visibility = 'public')
        )
    )
  );

drop policy if exists "comments_insert_own" on public.comments;
create policy "comments_insert_own"
  on public.comments for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and (
          p.author_id = auth.uid()
          or (p.status = 'published' and p.visibility = 'public')
        )
    )
  );

drop policy if exists "comments_update_own" on public.comments;
create policy "comments_update_own"
  on public.comments for update
  to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

drop policy if exists "comments_delete_own" on public.comments;
create policy "comments_delete_own"
  on public.comments for delete
  to authenticated
  using (author_id = auth.uid());

drop trigger if exists comments_set_updated_at on public.comments;
create trigger comments_set_updated_at
  before update on public.comments
  for each row execute function public.set_updated_at();

grant select on table public.comments to anon, authenticated, service_role;
grant insert, update, delete on table public.comments to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Reports: allow commenting targets
-- ---------------------------------------------------------------------------

alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports
  add constraint reports_target_type_check
  check (target_type in ('place', 'post', 'media', 'user', 'comment'));
