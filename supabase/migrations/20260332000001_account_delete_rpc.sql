-- Transactional account data wipe + Cloudinary pending rows survive profile delete
-- so /api/cloudinary/cleanup can retry orphaned assets after account deletion.

-- ---------------------------------------------------------------------------
-- Keep pending Cloudinary rows after profile deletion (retry queue)
-- ---------------------------------------------------------------------------

alter table public.cloudinary_pending_uploads
  alter column user_id drop not null;

alter table public.cloudinary_pending_uploads
  drop constraint if exists cloudinary_pending_uploads_user_id_fkey;

alter table public.cloudinary_pending_uploads
  add constraint cloudinary_pending_uploads_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete set null;

create index if not exists cloudinary_pending_uploads_orphan_cleanup_idx
  on public.cloudinary_pending_uploads (status, expires_at)
  where status in ('pending', 'cleanup_failed');

-- ---------------------------------------------------------------------------
-- delete_user_account_data — single-transaction wipe of user-owned rows
-- Callable only via service_role (account delete route).
-- ---------------------------------------------------------------------------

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

  -- Posts on owned places (may include other authors); cascade would orphan polymorphic media/likes.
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
    where owner_type = 'place'
      and owner_id = any (place_ids);

    delete from public.likes
    where target_type = 'place'
      and target_id = any (place_ids);
  end if;

  if cardinality(all_post_ids) > 0 then
    delete from public.media
    where owner_type = 'post'
      and owner_id = any (all_post_ids);

    delete from public.comments
    where post_id = any (all_post_ids);

    delete from public.likes
    where target_type = 'post'
      and target_id = any (all_post_ids);

    delete from public.posts
    where id = any (all_post_ids);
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
    delete from public.collection_places where collection_id = any (collection_ids);
    delete from public.saved_collections where collection_id = any (collection_ids);
  end if;

  delete from public.collections where owner_id = target_user_id;

  delete from public.user_follows
  where follower_id = target_user_id
     or following_id = target_user_id;

  delete from public.user_blocks
  where blocker_id = target_user_id
     or blocked_id = target_user_id;

  delete from public.notifications where recipient_id = target_user_id;
  delete from public.notification_preferences where user_id = target_user_id;

  delete from public.reports where reporter_id = target_user_id;
  delete from public.reports
  where target_type = 'user'
    and target_id = target_user_id;

  delete from public.activity_events where actor_id = target_user_id;

  -- Do not delete pending Cloudinary rows — FK SET NULL keeps them for cleanup retry.
  update public.cloudinary_pending_uploads
  set
    user_id = null,
    status = case when status = 'committed' then 'pending' else status end,
    expires_at = least(expires_at, now())
  where user_id = target_user_id
    and status in ('pending', 'committed', 'cleanup_failed');

  if cardinality(place_ids) > 0 then
    delete from public.place_categories where place_id = any (place_ids);
    delete from public.places where created_by = target_user_id;
  end if;

  delete from public.media where created_by = target_user_id;
  delete from public.profiles where id = target_user_id;
end;
$$;

revoke all on function public.delete_user_account_data(uuid) from public;
revoke all on function public.delete_user_account_data(uuid) from anon;
revoke all on function public.delete_user_account_data(uuid) from authenticated;
grant execute on function public.delete_user_account_data(uuid) to service_role;
