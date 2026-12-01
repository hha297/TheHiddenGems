-- Notify followers when someone they follow publishes activity.

create or replace function public.notify_followers_on_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  notif_type text;
begin
  notif_type := case new.event_type
    when 'place_created' then 'followed_place'
    when 'post_created' then 'followed_contribution'
    else null
  end;

  if notif_type is null then
    return new;
  end if;

  insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
  select
    f.follower_id,
    new.actor_id,
    notif_type,
    new.entity_type,
    new.entity_id
  from public.user_follows f
  where f.following_id = new.actor_id
    and f.follower_id <> new.actor_id
    and coalesce(
      (select np.followed_activity from public.notification_preferences np where np.user_id = f.follower_id),
      true
    )
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = f.follower_id and b.blocked_id = new.actor_id)
         or (b.blocker_id = new.actor_id and b.blocked_id = f.follower_id)
    );

  return new;
end;
$$;

drop trigger if exists activity_events_notify_followers on public.activity_events;
create trigger activity_events_notify_followers
  after insert on public.activity_events
  for each row
  execute function public.notify_followers_on_activity();

grant update on table public.reports to service_role;