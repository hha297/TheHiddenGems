-- Membership tables used client upserts (ON CONFLICT DO UPDATE by default).
-- Without UPDATE grants + RLS policies, PostgREST returns 403.

-- ---------------------------------------------------------------------------
-- likes
-- ---------------------------------------------------------------------------

grant update on table public.likes to authenticated, service_role;

drop policy if exists "likes_update_own" on public.likes;
create policy "likes_update_own"
  on public.likes for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- saved_places
-- ---------------------------------------------------------------------------

grant update on table public.saved_places to authenticated, service_role;

drop policy if exists "saved_places_update_own" on public.saved_places;
create policy "saved_places_update_own"
  on public.saved_places for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- collection_places
-- ---------------------------------------------------------------------------

grant update on table public.collection_places to authenticated, service_role;

drop policy if exists "collection_places_update_own" on public.collection_places;
create policy "collection_places_update_own"
  on public.collection_places for update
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
