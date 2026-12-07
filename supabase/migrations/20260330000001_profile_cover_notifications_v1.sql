-- Profile cover image + expanded in-app notification types (v1).

alter table public.profiles
  add column if not exists cover_image_url text;

comment on column public.profiles.cover_image_url is
  'Optional profile banner image URL (typically Cloudinary). Owner may set via profiles update RLS.';

-- Notification preference toggles for contribution / place activity.
alter table public.notification_preferences
  add column if not exists contribution_likes boolean not null default true,
  add column if not exists contribution_comments boolean not null default true,
  add column if not exists place_contributions boolean not null default true;

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (
    type in (
      'new_follower',
      'followed_place',
      'followed_contribution',
      'contribution_liked',
      'contribution_commented',
      'place_contribution',
      'report_reviewed_action',
      'report_reviewed_no_action',
      'report_closed',
      'report_resolved',
      'report_dismissed',
      'content_hidden',
      'content_removed',
      'content_restored'
    )
  );

-- Like on a post contribution → notify post author.
create or replace function public.notify_on_contribution_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
begin
  if new.target_type <> 'post' then
    return new;
  end if;

  select p.author_id into recipient
  from public.posts p
  where p.id = new.target_id;

  if recipient is null or recipient = new.user_id then
    return new;
  end if;

  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = recipient and b.blocked_id = new.user_id)
       or (b.blocker_id = new.user_id and b.blocked_id = recipient)
  ) then
    return new;
  end if;

  if not coalesce(
    (select np.contribution_likes from public.notification_preferences np where np.user_id = recipient),
    true
  ) then
    return new;
  end if;

  if exists (
    select 1
    from public.notifications n
    where n.recipient_id = recipient
      and n.actor_id = new.user_id
      and n.type = 'contribution_liked'
      and n.entity_type = 'post'
      and n.entity_id = new.target_id
  ) then
    return new;
  end if;

  insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
  values (recipient, new.user_id, 'contribution_liked', 'post', new.target_id);

  return new;
end;
$$;

drop trigger if exists likes_notify_contribution_like on public.likes;
create trigger likes_notify_contribution_like
  after insert on public.likes
  for each row
  execute function public.notify_on_contribution_like();

-- Comment on a contribution → notify post author.
create or replace function public.notify_on_contribution_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
begin
  select p.author_id into recipient
  from public.posts p
  where p.id = new.post_id;

  if recipient is null or recipient = new.author_id then
    return new;
  end if;

  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = recipient and b.blocked_id = new.author_id)
       or (b.blocker_id = new.author_id and b.blocked_id = recipient)
  ) then
    return new;
  end if;

  if not coalesce(
    (select np.contribution_comments from public.notification_preferences np where np.user_id = recipient),
    true
  ) then
    return new;
  end if;

  if exists (
    select 1
    from public.notifications n
    where n.recipient_id = recipient
      and n.actor_id = new.author_id
      and n.type = 'contribution_commented'
      and n.entity_type = 'post'
      and n.entity_id = new.post_id
      and n.created_at > now() - interval '1 hour'
  ) then
    return new;
  end if;

  insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
  values (recipient, new.author_id, 'contribution_commented', 'post', new.post_id);

  return new;
end;
$$;

drop trigger if exists comments_notify_contribution_comment on public.comments;
create trigger comments_notify_contribution_comment
  after insert on public.comments
  for each row
  execute function public.notify_on_contribution_comment();

-- New contribution on a place → notify place creator.
create or replace function public.notify_on_place_contribution()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient uuid;
begin
  if new.author_id is null then
    return new;
  end if;

  if new.status::text <> 'published' or new.moderation_status::text <> 'approved' then
    return new;
  end if;

  select pl.created_by into recipient
  from public.places pl
  where pl.id = new.place_id;

  if recipient is null or recipient = new.author_id then
    return new;
  end if;

  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = recipient and b.blocked_id = new.author_id)
       or (b.blocker_id = new.author_id and b.blocked_id = recipient)
  ) then
    return new;
  end if;

  if not coalesce(
    (select np.place_contributions from public.notification_preferences np where np.user_id = recipient),
    true
  ) then
    return new;
  end if;

  insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
  values (recipient, new.author_id, 'place_contribution', 'post', new.id);

  return new;
end;
$$;

drop trigger if exists posts_notify_place_contribution on public.posts;
create trigger posts_notify_place_contribution
  after insert on public.posts
  for each row
  execute function public.notify_on_place_contribution();