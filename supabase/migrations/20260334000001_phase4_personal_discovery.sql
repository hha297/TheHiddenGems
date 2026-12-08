-- Phase 4: Want to Visit / Visited, personal map RPC, richer feed types,
-- collection itinerary days, route reorder helper.
-- New migration only — does not edit applied migrations.

-- ---------------------------------------------------------------------------
-- A: user_place_status (distinct from saved_places)
-- ---------------------------------------------------------------------------

create table if not exists public.user_place_status (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  status text not null check (status in ('want_to_visit', 'visited')),
  visited_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_place_status_unique unique (user_id, place_id)
);

create index if not exists user_place_status_user_status_idx
  on public.user_place_status (user_id, status, updated_at desc);

create index if not exists user_place_status_place_idx
  on public.user_place_status (place_id);

drop trigger if exists user_place_status_set_updated_at on public.user_place_status;
create trigger user_place_status_set_updated_at
  before update on public.user_place_status
  for each row execute function public.set_updated_at();

create or replace function public.user_place_status_set_visited_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'visited' then
    if tg_op = 'INSERT' or old.status is distinct from 'visited' then
      new.visited_at := coalesce(new.visited_at, now());
    end if;
  else
    new.visited_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists user_place_status_set_visited_at on public.user_place_status;
create trigger user_place_status_set_visited_at
  before insert or update of status on public.user_place_status
  for each row execute function public.user_place_status_set_visited_at();

alter table public.user_place_status enable row level security;

drop policy if exists "user_place_status_select_own" on public.user_place_status;
create policy "user_place_status_select_own"
  on public.user_place_status for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "user_place_status_insert_own" on public.user_place_status;
create policy "user_place_status_insert_own"
  on public.user_place_status for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "user_place_status_update_own" on public.user_place_status;
create policy "user_place_status_update_own"
  on public.user_place_status for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "user_place_status_delete_own" on public.user_place_status;
create policy "user_place_status_delete_own"
  on public.user_place_status for delete
  to authenticated
  using (user_id = auth.uid());

revoke all on table public.user_place_status from anon;
grant select, insert, update, delete on table public.user_place_status to authenticated, service_role;

comment on table public.user_place_status is
  'Private Want to Visit / Visited relationship. Distinct from saved_places and collections.';

-- Upsert / clear helper
create or replace function public.set_user_place_status(
  p_place_id uuid,
  p_status text
)
returns public.user_place_status
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
  v_row public.user_place_status;
begin
  if viewer is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if p_status is null then
    delete from public.user_place_status
    where user_id = viewer and place_id = p_place_id;
    return null;
  end if;
  if p_status not in ('want_to_visit', 'visited') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  insert into public.user_place_status (user_id, place_id, status)
  values (viewer, p_place_id, p_status)
  on conflict (user_id, place_id) do update
    set status = excluded.status,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.set_user_place_status(uuid, text) from public;
grant execute on function public.set_user_place_status(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- B: Personal map markers (private, auth.uid only)
-- ---------------------------------------------------------------------------

create or replace function public.personal_map_places(
  p_include_want boolean default true,
  p_include_visited boolean default true,
  p_include_saved boolean default true,
  p_collection_id uuid default null,
  result_limit integer default 300
)
returns table (
  id uuid,
  slug text,
  name text,
  longitude double precision,
  latitude double precision,
  primary_category_slug text,
  marker_kind text,
  status text,
  verification_status text
)
language sql
stable
security definer
set search_path = public
as $$
  with viewer as (
    select auth.uid() as uid
  ),
  candidates as (
    select
      p.id,
      p.slug,
      p.name,
      public.place_public_longitude(p.location, p.coordinate_visibility, p.created_by) as longitude,
      public.place_public_latitude(p.location, p.coordinate_visibility, p.created_by) as latitude,
      (
        select c.slug
        from public.place_categories pc
        join public.categories c on c.id = pc.category_id
        where pc.place_id = p.id
        limit 1
      ) as primary_category_slug,
      case
        when ups.status = 'visited' then 'visited'
        when ups.status = 'want_to_visit' then 'want_to_visit'
        when sp.place_id is not null then 'saved'
        else 'saved'
      end as marker_kind,
      p.status::text,
      p.verification_status::text
    from public.places p
    cross join viewer v
    left join public.user_place_status ups
      on ups.place_id = p.id and ups.user_id = v.uid
    left join public.saved_places sp
      on sp.place_id = p.id and sp.user_id = v.uid
    left join public.collection_places cp
      on cp.place_id = p.id and p_collection_id is not null and cp.collection_id = p_collection_id
    where v.uid is not null
      and p.location is not null
      and (
        p.status = 'published'
        and (p.moderation_status = 'approved' or p.created_by = v.uid)
        or (p.status = 'draft' and p.created_by = v.uid)
      )
      and (
        (p_include_want and ups.status = 'want_to_visit')
        or (p_include_visited and ups.status = 'visited')
        or (p_include_saved and sp.place_id is not null)
        or (p_collection_id is not null and cp.place_id is not null)
      )
      and (
        p_collection_id is null
        or exists (
          select 1 from public.collections col
          where col.id = p_collection_id
            and (col.owner_id = v.uid or col.visibility = 'public')
        )
      )
  )
  select *
  from candidates
  where longitude is not null and latitude is not null
  order by name
  limit least(greatest(coalesce(result_limit, 300), 1), 500);
$$;

revoke all on function public.personal_map_places(boolean, boolean, boolean, uuid, integer) from public;
grant execute on function public.personal_map_places(boolean, boolean, boolean, uuid, integer)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- F: Day-based itinerary on collections
-- ---------------------------------------------------------------------------

create table if not exists public.collection_itinerary_days (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  day_index integer not null check (day_index >= 1),
  title text null,
  notes text null,
  travel_mode text not null default 'auto'
    check (travel_mode in ('auto', 'walking', 'driving')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint collection_itinerary_days_unique unique (collection_id, day_index)
);

create index if not exists collection_itinerary_days_collection_idx
  on public.collection_itinerary_days (collection_id, day_index);

drop trigger if exists collection_itinerary_days_set_updated_at on public.collection_itinerary_days;
create trigger collection_itinerary_days_set_updated_at
  before update on public.collection_itinerary_days
  for each row execute function public.set_updated_at();

create table if not exists public.collection_itinerary_day_places (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references public.collection_itinerary_days (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  sort_order integer not null default 0,
  added_at timestamptz not null default now(),
  constraint collection_itinerary_day_places_unique unique (day_id, place_id)
);

create index if not exists collection_itinerary_day_places_day_idx
  on public.collection_itinerary_day_places (day_id, sort_order);

alter table public.collection_itinerary_days enable row level security;
alter table public.collection_itinerary_day_places enable row level security;

-- Owners manage; public collections readable by anyone; private by owner only.
drop policy if exists "collection_itinerary_days_select" on public.collection_itinerary_days;
create policy "collection_itinerary_days_select"
  on public.collection_itinerary_days for select
  using (
    exists (
      select 1 from public.collections c
      where c.id = collection_id
        and (c.owner_id = auth.uid() or c.visibility = 'public')
    )
  );

drop policy if exists "collection_itinerary_days_write_owner" on public.collection_itinerary_days;
create policy "collection_itinerary_days_write_owner"
  on public.collection_itinerary_days for all
  to authenticated
  using (
    exists (
      select 1 from public.collections c
      where c.id = collection_id and c.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.collections c
      where c.id = collection_id and c.owner_id = auth.uid()
    )
  );

drop policy if exists "collection_itinerary_day_places_select" on public.collection_itinerary_day_places;
create policy "collection_itinerary_day_places_select"
  on public.collection_itinerary_day_places for select
  using (
    exists (
      select 1
      from public.collection_itinerary_days d
      join public.collections c on c.id = d.collection_id
      where d.id = day_id
        and (c.owner_id = auth.uid() or c.visibility = 'public')
    )
  );

drop policy if exists "collection_itinerary_day_places_write_owner" on public.collection_itinerary_day_places;
create policy "collection_itinerary_day_places_write_owner"
  on public.collection_itinerary_day_places for all
  to authenticated
  using (
    exists (
      select 1
      from public.collection_itinerary_days d
      join public.collections c on c.id = d.collection_id
      where d.id = day_id and c.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.collection_itinerary_days d
      join public.collections c on c.id = d.collection_id
      where d.id = day_id and c.owner_id = auth.uid()
    )
    and exists (
      select 1
      from public.collection_itinerary_days d
      join public.collection_places cp
        on cp.collection_id = d.collection_id and cp.place_id = place_id
      where d.id = day_id
    )
  );

grant select on table public.collection_itinerary_days to anon, authenticated, service_role;
grant insert, update, delete on table public.collection_itinerary_days to authenticated, service_role;
grant select on table public.collection_itinerary_day_places to anon, authenticated, service_role;
grant insert, update, delete on table public.collection_itinerary_day_places to authenticated, service_role;

-- E: Bulk reorder collection_places (transactional)
create or replace function public.reorder_collection_places(
  p_collection_id uuid,
  p_place_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
  i integer;
begin
  if viewer is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.collections c
    where c.id = p_collection_id and c.owner_id = viewer
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_place_ids is null or cardinality(p_place_ids) = 0 then
    raise exception 'invalid_order' using errcode = '22023';
  end if;

  -- Ensure every id belongs to the collection and counts match
  if (
    select count(*) from public.collection_places
    where collection_id = p_collection_id
  ) <> cardinality(p_place_ids) then
    raise exception 'order_length_mismatch' using errcode = '22023';
  end if;

  if exists (
    select 1
    from unnest(p_place_ids) as pid(id)
    where not exists (
      select 1 from public.collection_places cp
      where cp.collection_id = p_collection_id and cp.place_id = pid.id
    )
  ) then
    raise exception 'unknown_place_in_order' using errcode = '22023';
  end if;

  for i in 1 .. cardinality(p_place_ids) loop
    update public.collection_places
    set sort_order = i - 1
    where collection_id = p_collection_id
      and place_id = p_place_ids[i];
  end loop;
end;
$$;

revoke all on function public.reorder_collection_places(uuid, uuid[]) from public;
grant execute on function public.reorder_collection_places(uuid, uuid[])
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- C: Richer activity feed — public collection published
-- ---------------------------------------------------------------------------

alter table public.activity_events
  drop constraint if exists activity_events_event_type_check;

alter table public.activity_events
  add constraint activity_events_event_type_check
  check (
    event_type in (
      'place_created',
      'post_created',
      'collection_published'
    )
  );

alter table public.activity_events
  drop constraint if exists activity_events_entity_type_check;

alter table public.activity_events
  add constraint activity_events_entity_type_check
  check (entity_type in ('place', 'post', 'collection'));

create or replace function public.record_collection_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.visibility = 'public'
     and (
       tg_op = 'INSERT'
       or old.visibility is distinct from new.visibility
     )
  then
    insert into public.activity_events (actor_id, event_type, entity_type, entity_id, place_id)
    values (new.owner_id, 'collection_published', 'collection', new.id, null);
  end if;
  return new;
end;
$$;

drop trigger if exists collections_record_activity on public.collections;
create trigger collections_record_activity
  after insert or update of visibility
  on public.collections
  for each row
  execute function public.record_collection_activity();

-- Extend following_feed to include collection events (keep place/post joins).
-- OUT row type changed (collection_title) — must drop before recreate.
drop function if exists public.following_feed(integer, integer);

create or replace function public.following_feed(
  page_limit integer default 20,
  page_offset integer default 0
)
returns table (
  id uuid,
  actor_id uuid,
  event_type text,
  entity_type text,
  entity_id uuid,
  place_id uuid,
  created_at timestamptz,
  actor_username text,
  actor_display_name text,
  actor_avatar_url text,
  place_slug text,
  place_name text,
  place_locality text,
  place_region text,
  place_country_code char(2),
  cover_url text,
  collection_title text,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
  lim integer := least(greatest(coalesce(page_limit, 20), 1), 50);
  off integer := greatest(coalesce(page_offset, 0), 0);
begin
  if viewer is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;

  return query
  with feed as (
    select
      e.id,
      e.actor_id,
      e.event_type,
      e.entity_type,
      e.entity_id,
      e.place_id,
      e.created_at,
      pr.username as actor_username,
      pr.display_name as actor_display_name,
      pr.avatar_url as actor_avatar_url,
      pl.slug as place_slug,
      pl.name as place_name,
      pl.locality as place_locality,
      pl.region as place_region,
      pl.country_code as place_country_code,
      (
        select m.url
        from public.media m
        where m.owner_type = 'place' and m.owner_id = coalesce(e.place_id, e.entity_id)
          and m.kind = 'image'
        order by m.sort_order
        limit 1
      ) as cover_url,
      col.name as collection_title,
      count(*) over () as total_count
    from public.activity_events e
    join public.user_follows f
      on f.following_id = e.actor_id and f.follower_id = viewer
    join public.profiles pr on pr.id = e.actor_id
    left join public.places pl on pl.id = coalesce(e.place_id, case when e.entity_type = 'place' then e.entity_id end)
    left join public.collections col
      on e.entity_type = 'collection' and col.id = e.entity_id
    where not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = viewer and b.blocked_id = e.actor_id)
         or (b.blocker_id = e.actor_id and b.blocked_id = viewer)
    )
    and (
      (e.event_type = 'place_created'
        and pl.id is not null
        and pl.status = 'published'
        and pl.moderation_status = 'approved')
      or (e.event_type = 'post_created'
        and exists (
          select 1 from public.posts po
          where po.id = e.entity_id
            and po.status = 'published'
            and po.visibility = 'public'
            and po.moderation_status = 'approved'
        ))
      or (e.event_type = 'collection_published'
        and col.id is not null
        and col.visibility = 'public')
    )
    order by e.created_at desc
    limit lim offset off
  )
  select * from feed;
end;
$$;

grant execute on function public.following_feed(integer, integer) to authenticated;

-- Account delete: prepend Phase 4 cleanup. Full body mirrors 20260332000001 + extras.
-- (create or replace keeps a single canonical function.)

create or replace function public.delete_user_account_data(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  place_ids uuid[];
  owned_post_ids uuid[];
  place_post_ids uuid[];
  all_post_ids uuid[];
  collection_ids uuid[];
begin
  if target_user_id is null then
    raise exception 'target_user_id_required';
  end if;

  delete from public.user_place_status where user_id = target_user_id;

  select coalesce(array_agg(id), '{}'::uuid[])
  into place_ids
  from public.places
  where created_by = target_user_id;

  select coalesce(array_agg(id), '{}'::uuid[])
  into owned_post_ids
  from public.posts
  where author_id = target_user_id;

  if cardinality(place_ids) > 0 then
    select coalesce(array_agg(id), '{}'::uuid[])
    into place_post_ids
    from public.posts
    where place_id = any (place_ids);
  else
    place_post_ids := '{}'::uuid[];
  end if;

  select coalesce(array_agg(distinct pid), '{}'::uuid[])
  into all_post_ids
  from unnest(owned_post_ids || place_post_ids) as pid;

  if cardinality(place_ids) > 0 then
    delete from public.media
    where owner_type = 'place' and owner_id = any (place_ids);
    delete from public.likes
    where target_type = 'place' and target_id = any (place_ids);
  end if;

  if cardinality(all_post_ids) > 0 then
    delete from public.media
    where owner_type = 'post' and owner_id = any (all_post_ids);
    delete from public.comments where post_id = any (all_post_ids);
    delete from public.likes
    where target_type = 'post' and target_id = any (all_post_ids);
    delete from public.posts where id = any (all_post_ids);
  end if;

  delete from public.comments where author_id = target_user_id;
  delete from public.posts where author_id = target_user_id;
  delete from public.likes where user_id = target_user_id;
  delete from public.saved_places where user_id = target_user_id;
  delete from public.saved_collections where user_id = target_user_id;

  select coalesce(array_agg(id), '{}'::uuid[])
  into collection_ids
  from public.collections
  where owner_id = target_user_id;

  if cardinality(collection_ids) > 0 then
    delete from public.collection_itinerary_day_places
    where day_id in (
      select d.id from public.collection_itinerary_days d
      where d.collection_id = any (collection_ids)
    );
    delete from public.collection_itinerary_days
    where collection_id = any (collection_ids);
    delete from public.collection_places where collection_id = any (collection_ids);
    delete from public.saved_collections where collection_id = any (collection_ids);
  end if;

  delete from public.collections where owner_id = target_user_id;

  delete from public.user_follows
  where follower_id = target_user_id or following_id = target_user_id;
  delete from public.user_blocks
  where blocker_id = target_user_id or blocked_id = target_user_id;
  delete from public.notifications where recipient_id = target_user_id;
  delete from public.notification_preferences where user_id = target_user_id;
  delete from public.reports where reporter_id = target_user_id;
  delete from public.reports
  where target_type = 'user' and target_id = target_user_id;
  delete from public.activity_events where actor_id = target_user_id;
  delete from public.place_edit_suggestions where submitted_by = target_user_id;
  delete from public.place_field_confirmations where user_id = target_user_id;

  update public.cloudinary_pending_uploads
  set
    user_id = null,
    status = case when status = 'committed' then 'pending' else status end,
    expires_at = least(expires_at, now())
  where user_id = target_user_id
    and status in ('pending', 'committed', 'cleanup_failed');

  if cardinality(place_ids) > 0 then
    delete from public.places where id = any (place_ids);
  end if;

  delete from public.profiles where id = target_user_id;
end;
$$;
