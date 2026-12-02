-- Security fix: activity_events must not be world-readable by anon.
-- Following feed uses following_feed RPC (authenticated) + joins; direct table
-- select for anon leaked the full activity graph (audit 2026-03-02).

revoke select on table public.activity_events from anon;

drop policy if exists "activity_events_select_visible" on public.activity_events;
create policy "activity_events_select_authenticated"
  on public.activity_events for select
  to authenticated
  using (
    -- Never surface activity from users the viewer has blocked / been blocked by.
    not exists (
      select 1
      from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = actor_id)
         or (b.blocker_id = actor_id and b.blocked_id = auth.uid())
    )
  );

grant select on table public.activity_events to authenticated, service_role;

comment on policy "activity_events_select_authenticated" on public.activity_events is
  'Authenticated users may read activity unless blocked; anon has no direct select.';

-- Comments: require approved posts for insert (parity with post SELECT RLS).
drop policy if exists "comments_insert_own" on public.comments;
create policy "comments_insert_own"
  on public.comments for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1
      from public.posts p
      where p.id = post_id
        and (
          p.author_id = auth.uid()
          or (
            p.status = 'published'
            and p.visibility = 'public'
            and p.moderation_status = 'approved'
          )
        )
    )
  );
