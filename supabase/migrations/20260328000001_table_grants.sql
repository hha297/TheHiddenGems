-- Table privileges for PostgREST roles.
-- RLS still constrains rows; without GRANT, clients get "permission denied for table …".

grant usage on schema public to anon, authenticated, service_role;

grant select on table public.profiles to anon, authenticated, service_role;
grant insert, update on table public.profiles to authenticated, service_role;

-- Allow a signed-in user to create their own profile row if the signup trigger missed it.
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

grant select on table public.categories to anon, authenticated, service_role;

grant select on table public.places to anon, authenticated, service_role;
grant insert, update, delete on table public.places to authenticated, service_role;

grant select on table public.place_categories to anon, authenticated, service_role;
grant insert, update, delete on table public.place_categories to authenticated, service_role;

grant select on table public.posts to anon, authenticated, service_role;
grant insert, update, delete on table public.posts to authenticated, service_role;

grant select on table public.media to anon, authenticated, service_role;
grant insert, update, delete on table public.media to authenticated, service_role;

grant select, insert on table public.reports to authenticated, service_role;

grant execute on function public.places_in_viewport(double precision, double precision, double precision, double precision, integer) to anon, authenticated, service_role;
