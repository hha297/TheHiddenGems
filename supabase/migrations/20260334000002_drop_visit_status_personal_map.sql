-- Remove Want to Visit / Visited and Personal Map (product decision).
-- Keeps collection itinerary, route reorder, and collection_published feed.

drop function if exists public.personal_map_places(boolean, boolean, boolean, uuid, integer);
drop function if exists public.set_user_place_status(uuid, text);

drop trigger if exists user_place_status_set_updated_at on public.user_place_status;
drop trigger if exists user_place_status_set_visited_at on public.user_place_status;

drop function if exists public.user_place_status_set_visited_at();

drop table if exists public.user_place_status cascade;

-- Keep delete_user_account_data without user_place_status (table gone).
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
