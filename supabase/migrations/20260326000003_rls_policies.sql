-- Row Level Security policies
-- Principle: never rely on frontend authorization alone.
-- Service-role key must never be exposed to clients.

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.places enable row level security;
alter table public.place_categories enable row level security;
alter table public.posts enable row level security;
alter table public.media enable row level security;
alter table public.reports enable row level security;

-- Profiles: public read; users update their own profile
create policy "profiles_select_public"
  on public.profiles for select
  using (true);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Categories: public read
create policy "categories_select_public"
  on public.categories for select
  using (true);

-- Places: public can read published; owners manage their own
create policy "places_select_published"
  on public.places for select
  using (
    status = 'published'
    or created_by = auth.uid()
  );

create policy "places_insert_authenticated"
  on public.places for insert
  to authenticated
  with check (created_by = auth.uid());

create policy "places_update_own"
  on public.places for update
  to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

create policy "places_delete_own"
  on public.places for delete
  to authenticated
  using (created_by = auth.uid());

-- Place categories: readable with place; writable by place owner
create policy "place_categories_select"
  on public.place_categories for select
  using (
    exists (
      select 1 from public.places p
      where p.id = place_id
        and (p.status = 'published' or p.created_by = auth.uid())
    )
  );

create policy "place_categories_write_own_place"
  on public.place_categories for all
  to authenticated
  using (
    exists (
      select 1 from public.places p
      where p.id = place_id and p.created_by = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.places p
      where p.id = place_id and p.created_by = auth.uid()
    )
  );

-- Posts: public posts readable; authors manage own
create policy "posts_select_visible"
  on public.posts for select
  using (
    (status = 'published' and visibility = 'public')
    or author_id = auth.uid()
  );

create policy "posts_insert_authenticated"
  on public.posts for insert
  to authenticated
  with check (author_id = auth.uid());

create policy "posts_update_own"
  on public.posts for update
  to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

create policy "posts_delete_own"
  on public.posts for delete
  to authenticated
  using (author_id = auth.uid());

-- Media: readable when associated content is readable; creators manage own
create policy "media_select_publicish"
  on public.media for select
  using (
    created_by = auth.uid()
    or (
      owner_type = 'place'
      and exists (
        select 1 from public.places p
        where p.id = owner_id and (p.status = 'published' or p.created_by = auth.uid())
      )
    )
    or (
      owner_type = 'post'
      and exists (
        select 1 from public.posts po
        where po.id = owner_id
          and (
            (po.status = 'published' and po.visibility = 'public')
            or po.author_id = auth.uid()
          )
      )
    )
    or owner_type = 'user'
  );

create policy "media_insert_own"
  on public.media for insert
  to authenticated
  with check (created_by = auth.uid());

create policy "media_update_own"
  on public.media for update
  to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

create policy "media_delete_own"
  on public.media for delete
  to authenticated
  using (created_by = auth.uid());

-- Reports: authenticated users can create; reporters can read their own
create policy "reports_insert_authenticated"
  on public.reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

create policy "reports_select_own"
  on public.reports for select
  to authenticated
  using (reporter_id = auth.uid());

-- Security expectations (documented for operators):
-- 1. All user-owned tables have RLS enabled.
-- 2. Public content is explicitly gated by status/visibility columns.
-- 3. Moderation tooling should use a privileged server role / Edge Function, not the anon key.
-- 4. Never ship SUPABASE_SERVICE_ROLE_KEY to web or mobile clients.
