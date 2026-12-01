-- Social community foundation: blocks, follows, notifications, activity feed.
-- Profiles remain public; sensitive auth fields stay out of public APIs (application layer).

-- ---------------------------------------------------------------------------
-- Blocks (created first — follow policies reference this table)
-- ---------------------------------------------------------------------------

create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_blocks_no_self check (blocker_id <> blocked_id),
  constraint user_blocks_unique unique (blocker_id, blocked_id)
);

create index if not exists user_blocks_blocker_idx on public.user_blocks (blocker_id, created_at desc);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id);

alter table public.user_blocks enable row level security;

drop policy if exists "user_blocks_select_own" on public.user_blocks;
create policy "user_blocks_select_own"
  on public.user_blocks for select
  to authenticated
  using (blocker_id = auth.uid());

drop policy if exists "user_blocks_insert_own" on public.user_blocks;
create policy "user_blocks_insert_own"
  on public.user_blocks for insert
  to authenticated
  with check (blocker_id = auth.uid() and blocker_id <> blocked_id);

drop policy if exists "user_blocks_delete_own" on public.user_blocks;
create policy "user_blocks_delete_own"
  on public.user_blocks for delete
  to authenticated
  using (blocker_id = auth.uid());

grant select, insert, delete on table public.user_blocks to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Follows (one-way)
-- ---------------------------------------------------------------------------

create table if not exists public.user_follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_follows_no_self check (follower_id <> following_id),
  constraint user_follows_unique unique (follower_id, following_id)
);

create index if not exists user_follows_follower_idx on public.user_follows (follower_id, created_at desc);
create index if not exists user_follows_following_idx on public.user_follows (following_id, created_at desc);

alter table public.user_follows enable row level security;

drop policy if exists "user_follows_select_public" on public.user_follows;
create policy "user_follows_select_public"
  on public.user_follows for select
  using (true);

-- Client inserts allowed only as self and when not blocked either way.
-- Prefer follow_user() for notifications; direct insert remains safe under RLS.
drop policy if exists "user_follows_insert_own" on public.user_follows;
create policy "user_follows_insert_own"
  on public.user_follows for insert
  to authenticated
  with check (
    follower_id = auth.uid()
    and follower_id <> following_id
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = following_id)
         or (b.blocker_id = following_id and b.blocked_id = auth.uid())
    )
  );

drop policy if exists "user_follows_delete_own" on public.user_follows;
create policy "user_follows_delete_own"
  on public.user_follows for delete
  to authenticated
  using (follower_id = auth.uid());

grant select on table public.user_follows to anon, authenticated, service_role;
grant insert, delete on table public.user_follows to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  type text not null check (type in ('new_follower', 'followed_place', 'followed_contribution')),
  entity_type text check (entity_type in ('user', 'place', 'post')),
  entity_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);
create index if not exists notifications_recipient_unread_idx
  on public.notifications (recipient_id)
  where is_read = false;

alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using (recipient_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

grant select, update on table public.notifications to authenticated, service_role;
grant insert, delete on table public.notifications to service_role;

-- ---------------------------------------------------------------------------
-- Notification preferences
-- ---------------------------------------------------------------------------

create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  new_followers boolean not null default true,
  followed_activity boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

drop policy if exists "notification_preferences_select_own" on public.notification_preferences;
create policy "notification_preferences_select_own"
  on public.notification_preferences for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "notification_preferences_insert_own" on public.notification_preferences;
create policy "notification_preferences_insert_own"
  on public.notification_preferences for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "notification_preferences_update_own" on public.notification_preferences;
create policy "notification_preferences_update_own"
  on public.notification_preferences for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update on table public.notification_preferences to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Activity events (following feed)
-- ---------------------------------------------------------------------------

create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles (id) on delete cascade,
  event_type text not null check (event_type in ('place_created', 'post_created')),
  entity_type text not null check (entity_type in ('place', 'post')),
  entity_id uuid not null,
  place_id uuid references public.places (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists activity_events_actor_created_idx
  on public.activity_events (actor_id, created_at desc);
create index if not exists activity_events_created_idx
  on public.activity_events (created_at desc);

alter table public.activity_events enable row level security;

drop policy if exists "activity_events_select_visible" on public.activity_events;
create policy "activity_events_select_visible"
  on public.activity_events for select
  using (
    not exists (
      select 1 from public.user_blocks b
      where auth.uid() is not null
        and (
          (b.blocker_id = auth.uid() and b.blocked_id = actor_id)
          or (b.blocker_id = actor_id and b.blocked_id = auth.uid())
        )
    )
  );

grant select on table public.activity_events to anon, authenticated, service_role;
grant insert, delete on table public.activity_events to service_role;

-- ---------------------------------------------------------------------------
-- Follow / unfollow / block RPCs
-- ---------------------------------------------------------------------------

create or replace function public.follow_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null then
    raise exception 'not_authenticated';
  end if;
  if target_user_id is null or target_user_id = viewer then
    raise exception 'invalid_follow_target';
  end if;
  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = viewer and b.blocked_id = target_user_id)
       or (b.blocker_id = target_user_id and b.blocked_id = viewer)
  ) then
    raise exception 'blocked';
  end if;

  insert into public.user_follows (follower_id, following_id)
  values (viewer, target_user_id)
  on conflict (follower_id, following_id) do nothing;

  -- FOUND is false when ON CONFLICT DO NOTHING skips an existing row.
  if found then
    insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
    select target_user_id, viewer, 'new_follower', 'user', viewer
    where coalesce(
      (select new_followers from public.notification_preferences where user_id = target_user_id),
      true
    )
    and not exists (
      select 1 from public.notifications n
      where n.recipient_id = target_user_id
        and n.actor_id = viewer
        and n.type = 'new_follower'
        and n.created_at > now() - interval '1 day'
    );
  end if;
end;
$$;

create or replace function public.unfollow_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  delete from public.user_follows
  where follower_id = auth.uid() and following_id = target_user_id;
end;
$$;

create or replace function public.block_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null then
    raise exception 'not_authenticated';
  end if;
  if target_user_id is null or target_user_id = viewer then
    raise exception 'invalid_block_target';
  end if;

  insert into public.user_blocks (blocker_id, blocked_id)
  values (viewer, target_user_id)
  on conflict (blocker_id, blocked_id) do nothing;

  delete from public.user_follows
  where (follower_id = viewer and following_id = target_user_id)
     or (follower_id = target_user_id and following_id = viewer);
end;
$$;

create or replace function public.unblock_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  delete from public.user_blocks
  where blocker_id = auth.uid() and blocked_id = target_user_id;
end;
$$;

grant execute on function public.follow_user(uuid) to authenticated;
grant execute on function public.unfollow_user(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Activity event triggers
-- ---------------------------------------------------------------------------

create or replace function public.record_place_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'published'
     and new.moderation_status = 'approved'
     and (
       tg_op = 'INSERT'
       or old.status is distinct from new.status
       or old.moderation_status is distinct from new.moderation_status
     )
  then
    insert into public.activity_events (actor_id, event_type, entity_type, entity_id, place_id)
    values (new.created_by, 'place_created', 'place', new.id, new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists places_record_activity on public.places;
create trigger places_record_activity
  after insert or update of status, moderation_status
  on public.places
  for each row
  execute function public.record_place_activity();

create or replace function public.record_post_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'published'
     and new.visibility = 'public'
     and new.moderation_status = 'approved'
     and (
       tg_op = 'INSERT'
       or old.status is distinct from new.status
       or old.visibility is distinct from new.visibility
       or old.moderation_status is distinct from new.moderation_status
     )
  then
    insert into public.activity_events (actor_id, event_type, entity_type, entity_id, place_id)
    values (new.author_id, 'post_created', 'post', new.id, new.place_id);
  end if;
  return new;
end;
$$;

drop trigger if exists posts_record_activity on public.posts;
create trigger posts_record_activity
  after insert or update of status, visibility, moderation_status
  on public.posts
  for each row
  execute function public.record_post_activity();

-- ---------------------------------------------------------------------------
-- Following feed + suggested people RPCs
-- ---------------------------------------------------------------------------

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
  total_count bigint
)
language sql
stable
security invoker
as $$
  with viewer as (
    select auth.uid() as id
  ),
  following as (
    select f.following_id
    from public.user_follows f
    cross join viewer v
    where v.id is not null and f.follower_id = v.id
  ),
  filtered as (
    select e.*
    from public.activity_events e
    join following fo on fo.following_id = e.actor_id
    cross join viewer v
    where v.id is not null
      and not exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = v.id and b.blocked_id = e.actor_id)
           or (b.blocker_id = e.actor_id and b.blocked_id = v.id)
      )
  ),
  counted as (
    select count(*)::bigint as total from filtered
  )
  select
    e.id,
    e.actor_id,
    e.event_type,
    e.entity_type,
    e.entity_id,
    e.place_id,
    e.created_at,
    p.username::text as actor_username,
    coalesce(nullif(p.display_name, ''), p.username::text) as actor_display_name,
    p.avatar_url as actor_avatar_url,
    pl.slug as place_slug,
    pl.name as place_name,
    pl.locality as place_locality,
    pl.region as place_region,
    pl.country_code as place_country_code,
    (
      select m.url
      from public.media m
      where m.owner_type = 'place'
        and m.owner_id = e.place_id
        and m.kind = 'image'
      order by m.sort_order asc nulls last, m.created_at asc
      limit 1
    ) as cover_url,
    (select total from counted) as total_count
  from filtered e
  join public.profiles p on p.id = e.actor_id
  left join public.places pl on pl.id = e.place_id
  where pl.id is null
     or (pl.status = 'published' and pl.moderation_status = 'approved')
  order by e.created_at desc, e.id desc
  offset greatest(coalesce(page_offset, 0), 0)
  limit least(greatest(coalesce(page_limit, 20), 1), 50);
$$;

grant execute on function public.following_feed(integer, integer) to authenticated;

create or replace function public.suggested_people(limit_count integer default 8)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  bio text,
  places_count bigint
)
language sql
stable
security invoker
as $$
  with viewer as (
    select auth.uid() as id
  )
  select
    p.id,
    p.username::text,
    coalesce(nullif(p.display_name, ''), p.username::text) as display_name,
    p.avatar_url,
    p.bio,
    (
      select count(*)::bigint
      from public.places pl
      where pl.created_by = p.id
        and pl.status = 'published'
        and pl.moderation_status = 'approved'
    ) as places_count
  from public.profiles p
  cross join viewer v
  where (v.id is null or p.id <> v.id)
    and (v.id is null or not exists (
      select 1 from public.user_follows f
      where f.follower_id = v.id and f.following_id = p.id
    ))
    and (v.id is null or not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = v.id and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = v.id)
    ))
    and exists (
      select 1 from public.places pl
      where pl.created_by = p.id
        and pl.status = 'published'
        and pl.moderation_status = 'approved'
    )
  order by places_count desc, p.created_at desc
  limit least(greatest(coalesce(limit_count, 8), 1), 24);
$$;

grant execute on function public.suggested_people(integer) to anon, authenticated;
