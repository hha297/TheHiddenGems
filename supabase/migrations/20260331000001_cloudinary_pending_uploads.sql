-- Track Cloudinary assets uploaded before a DB commit succeeds.
-- Abandoned rows (status=pending past expires_at) are cleaned by /api/cloudinary/cleanup.

create table if not exists public.cloudinary_pending_uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  public_id text not null,
  resource_type text not null default 'image'
    check (resource_type in ('image', 'video', 'raw')),
  status text not null default 'pending'
    check (status in ('pending', 'committed', 'destroyed', 'cleanup_failed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  committed_at timestamptz,
  destroyed_at timestamptz,
  last_error text,
  constraint cloudinary_pending_uploads_public_id_unique unique (public_id)
);

create index if not exists cloudinary_pending_uploads_user_idx
  on public.cloudinary_pending_uploads (user_id);

create index if not exists cloudinary_pending_uploads_cleanup_idx
  on public.cloudinary_pending_uploads (status, expires_at)
  where status = 'pending';

alter table public.cloudinary_pending_uploads enable row level security;

-- Authenticated users can read/insert/update their own pending rows.
-- Deletion of Cloudinary binaries always goes through a trusted server route.

create policy "cloudinary_pending_select_own"
  on public.cloudinary_pending_uploads for select
  to authenticated
  using (auth.uid() = user_id);

create policy "cloudinary_pending_insert_own"
  on public.cloudinary_pending_uploads for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "cloudinary_pending_update_own"
  on public.cloudinary_pending_uploads for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.cloudinary_pending_uploads to authenticated;
grant all on public.cloudinary_pending_uploads to service_role;
