-- Collections v1: visibility (private|unlisted|public), cover image, saved_collections, RLS.

do $$ begin
  create type public.collection_visibility as enum ('private', 'unlisted', 'public');
exception
  when duplicate_object then null;
end $$;

alter table public.collections
  add column if not exists visibility public.collection_visibility;

update public.collections
set visibility = case
  when is_public then 'public'::public.collection_visibility
  else 'private'::public.collection_visibility
end
where visibility is null;

alter table public.collections
  alter column visibility set default 'private'::public.collection_visibility;

alter table public.collections
  alter column visibility set not null;

alter table public.collections
  add column if not exists cover_image_url text;

create or replace function public.collections_sync_visibility_flags()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if new.visibility is null then
      new.visibility := case
        when new.is_public then 'public'::public.collection_visibility
        else 'private'::public.collection_visibility
      end;
    end if;
    new.is_public := (new.visibility = 'public');
    return new;
  end if;

  if new.visibility is distinct from old.visibility then
    new.is_public := (new.visibility = 'public');
  elsif new.is_public is distinct from old.is_public then
    new.visibility := case
      when new.is_public then 'public'::public.collection_visibility
      else 'private'::public.collection_visibility
    end;
  else
    new.is_public := (new.visibility = 'public');
  end if;
  return new;
end;
$$;

drop trigger if exists collections_sync_visibility_flags on public.collections;
create trigger collections_sync_visibility_flags
  before insert or update on public.collections
  for each row
  execute function public.collections_sync_visibility_flags();

create index if not exists collections_visibility_idx
  on public.collections (visibility)
  where visibility = 'public';

create index if not exists collections_owner_visibility_idx
  on public.collections (owner_id, visibility);

-- ---------------------------------------------------------------------------
-- saved_collections (save another user's public collection)
-- ---------------------------------------------------------------------------

create table if not exists public.saved_collections (
  user_id uuid not null references public.profiles (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, collection_id)
);

create index if not exists saved_collections_user_idx
  on public.saved_collections (user_id, created_at desc);

create index if not exists saved_collections_collection_idx
  on public.saved_collections (collection_id);

create or replace function public.enforce_saved_collection_public()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  vis public.collection_visibility;
  owner uuid;
begin
  select c.visibility, c.owner_id into vis, owner
  from public.collections c
  where c.id = new.collection_id;

  if owner is null then
    raise exception 'collection_not_found';
  end if;
  if owner = new.user_id then
    raise exception 'cannot_save_own_collection';
  end if;
  if vis is distinct from 'public'::public.collection_visibility then
    raise exception 'collection_not_public';
  end if;
  return new;
end;
$$;

drop trigger if exists saved_collections_enforce_public on public.saved_collections;
create trigger saved_collections_enforce_public
  before insert on public.saved_collections
  for each row
  execute function public.enforce_saved_collection_public();

alter table public.saved_collections enable row level security;

drop policy if exists "saved_collections_select_own" on public.saved_collections;
create policy "saved_collections_select_own"
  on public.saved_collections for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "saved_collections_insert_own" on public.saved_collections;
create policy "saved_collections_insert_own"
  on public.saved_collections for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "saved_collections_delete_own" on public.saved_collections;
create policy "saved_collections_delete_own"
  on public.saved_collections for delete
  to authenticated
  using (user_id = auth.uid());

grant select, insert, delete on table public.saved_collections to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- RLS: collections + collection_places (public + unlisted readable by link)
-- ---------------------------------------------------------------------------

drop policy if exists "collections_select_own_or_public" on public.collections;
create policy "collections_select_own_or_readable"
  on public.collections for select
  using (
    owner_id = auth.uid()
    or visibility in (
      'public'::public.collection_visibility,
      'unlisted'::public.collection_visibility
    )
  );

drop policy if exists "collection_places_select" on public.collection_places;
create policy "collection_places_select"
  on public.collection_places for select
  using (
    exists (
      select 1 from public.collections c
      where c.id = collection_id
        and (
          c.owner_id = auth.uid()
          or c.visibility in (
            'public'::public.collection_visibility,
            'unlisted'::public.collection_visibility
          )
        )
    )
  );

-- ---------------------------------------------------------------------------
-- Map / detail helper: place summaries for a readable collection
-- ---------------------------------------------------------------------------

create or replace function public.collection_map_places(p_collection_id uuid)
returns table (
  id uuid,
  slug text,
  name text,
  description text,
  location geography,
  locality text,
  region text,
  country_code char(2),
  status public.place_status,
  sort_order integer
)
language sql
stable
security invoker
as $$
  select
    p.id,
    p.slug,
    p.name,
    p.description,
    p.location,
    p.locality,
    p.region,
    p.country_code,
    p.status,
    cp.sort_order
  from public.collection_places cp
  join public.places p on p.id = cp.place_id
  join public.collections c on c.id = cp.collection_id
  where cp.collection_id = p_collection_id
    and (
      c.owner_id = auth.uid()
      or c.visibility in (
        'public'::public.collection_visibility,
        'unlisted'::public.collection_visibility
      )
    )
    and (
      p.status = 'published'
      or p.created_by = auth.uid()
    )
  order by cp.sort_order asc, cp.added_at asc;
$$;

grant execute on function public.collection_map_places(uuid) to anon, authenticated, service_role;

comment on column public.collections.visibility is
  'private: owner only; unlisted: direct link; public: discoverable + savable';
comment on column public.collections.cover_image_url is
  'Optional cover image URL (Cloudinary). Falls back to style badge / place imagery in UI.';
comment on table public.saved_collections is
  'User library of other users'' public collections (does not grant edit rights).';
