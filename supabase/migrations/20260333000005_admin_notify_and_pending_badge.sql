-- 1) Pending-suggestion flag on places (public badge; avoids RLS on suggestions).
-- 2) Don't bump places.updated_at for metadata-only admin/sync updates
--    (verification, save_count, pending suggestion flag) so edit suggestions
--    don't spuriously conflict.
-- 3) Expand notification types for admin → owner / suggester / reporter flows.

alter table public.places
  add column if not exists has_pending_suggestion boolean not null default false;

create index if not exists places_has_pending_suggestion_idx
  on public.places (has_pending_suggestion)
  where has_pending_suggestion = true;

comment on column public.places.has_pending_suggestion is
  'True when at least one place_edit_suggestions row is pending. Public-readable badge flag.';

create or replace function public.places_sync_pending_suggestion_flag()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_place_id uuid;
begin
  target_place_id := coalesce(new.place_id, old.place_id);
  if target_place_id is null then
    return coalesce(new, old);
  end if;

  update public.places p
  set has_pending_suggestion = exists (
    select 1
    from public.place_edit_suggestions s
    where s.place_id = target_place_id
      and s.status = 'pending'
  )
  where p.id = target_place_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists place_edit_suggestions_sync_pending_flag on public.place_edit_suggestions;
create trigger place_edit_suggestions_sync_pending_flag
  after insert or update of status, place_id or delete
  on public.place_edit_suggestions
  for each row
  execute function public.places_sync_pending_suggestion_flag();

-- Backfill
update public.places p
set has_pending_suggestion = exists (
  select 1
  from public.place_edit_suggestions s
  where s.place_id = p.id
    and s.status = 'pending'
);

-- Preserve updated_at when only metadata columns change.
create or replace function public.places_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE'
     and new.name is not distinct from old.name
     and new.slug is not distinct from old.slug
     and new.description is not distinct from old.description
     and new.address_line is not distinct from old.address_line
     and new.locality is not distinct from old.locality
     and new.region is not distinct from old.region
     and new.country_code is not distinct from old.country_code
     and new.location is not distinct from old.location
     and new.status is not distinct from old.status
     and new.moderation_status is not distinct from old.moderation_status
     and new.created_by is not distinct from old.created_by
     and new.updated_by is not distinct from old.updated_by
  then
    new.updated_at := old.updated_at;
    return new;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists places_set_updated_at on public.places;
create trigger places_set_updated_at
  before update on public.places
  for each row
  execute function public.places_set_updated_at();

-- Notification types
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
      'content_restored',
      'content_report_reviewed',
      'place_suggestion_received',
      'place_suggestion_approved',
      'place_suggestion_rejected',
      'place_suggestion_applied',
      'place_suggestion_declined',
      'place_suggestion_conflict',
      'place_verified',
      'place_verification_revoked',
      'place_needs_review'
    )
  );

-- Expose pending flag on browse_places
drop function if exists public.browse_places(
  text, text[], text, text, text, boolean, boolean, text, integer, integer
);

create or replace function public.browse_places(
  search_query text default null,
  category_slugs text[] default null,
  country_code_filter text default null,
  region_filter text default null,
  locality_filter text default null,
  has_photos boolean default null,
  has_contributions boolean default null,
  sort_by text default 'newest',
  page_offset integer default 0,
  page_limit integer default 24
)
returns table (
  id uuid,
  slug text,
  name text,
  description text,
  locality text,
  region text,
  country_code char(2),
  created_at timestamptz,
  updated_at timestamptz,
  category_slug text,
  cover_url text,
  like_count bigint,
  contribution_count bigint,
  total_count bigint,
  save_count integer,
  verification_status text,
  last_verified_at timestamptz,
  has_pending_suggestion boolean
)
language sql
stable
security invoker
as $$
  with params as (
    select
      nullif(btrim(search_query), '') as term,
      nullif(btrim(coalesce(country_code_filter, '')), '') as country_f,
      nullif(btrim(coalesce(region_filter, '')), '') as region_f,
      nullif(btrim(coalesce(locality_filter, '')), '') as locality_f,
      case
        when category_slugs is null then null
        else array(
          select distinct btrim(s)
          from unnest(category_slugs) as s
          where btrim(s) <> ''
        )
      end as cats,
      lower(coalesce(nullif(btrim(sort_by), ''), 'newest')) as sort_key,
      greatest(coalesce(page_offset, 0), 0) as off,
      least(greatest(coalesce(page_limit, 24), 1), 48) as lim
  ),
  visible as (
    select p.*
    from public.places p
    cross join params
    where p.status = 'published'
      and p.moderation_status = 'approved'
      and (
        params.term is null
        or char_length(params.term) < 2
        or p.name ilike ('%' || params.term || '%')
        or coalesce(p.description, '') ilike ('%' || params.term || '%')
        or coalesce(p.locality, '') ilike ('%' || params.term || '%')
        or coalesce(p.region, '') ilike ('%' || params.term || '%')
        or coalesce(p.address_line, '') ilike ('%' || params.term || '%')
        or coalesce(p.country_code::text, '') ilike ('%' || params.term || '%')
      )
      and (
        params.country_f is null
        or (
          params.country_f = '__unknown__'
          and p.country_code is null
        )
        or (
          params.country_f = '__international__'
          and p.country_code is null
        )
        or (
          params.country_f not in ('__unknown__', '__international__')
          and upper(p.country_code::text) = upper(params.country_f)
        )
      )
      and (
        params.region_f is null
        or lower(coalesce(p.region, '')) = lower(params.region_f)
      )
      and (
        params.locality_f is null
        or lower(coalesce(p.locality, '')) = lower(params.locality_f)
      )
      and (
        params.cats is null
        or cardinality(params.cats) = 0
        or exists (
          select 1
          from public.place_categories pc
          join public.categories c on c.id = pc.category_id
          where pc.place_id = p.id
            and c.slug = any (params.cats)
        )
      )
      and (
        has_photos is null
        or has_photos = false
        or exists (
          select 1
          from public.media m
          where m.owner_type = 'place'
            and m.owner_id = p.id
            and m.kind = 'image'
        )
      )
      and (
        has_contributions is null
        or has_contributions = false
        or exists (
          select 1
          from public.posts po
          where po.place_id = p.id
            and po.status = 'published'
            and po.visibility = 'public'
            and po.moderation_status = 'approved'
        )
      )
      and (
        params.sort_key <> 'recently_verified'
        or (
          p.verification_status = 'verified'
          and p.last_verified_at is not null
        )
      )
  ),
  counted as (
    select count(*)::bigint as total from visible
  ),
  enriched as (
    select
      v.id,
      v.slug,
      v.name,
      v.description,
      v.locality,
      v.region,
      v.country_code,
      v.created_at,
      v.updated_at,
      v.save_count,
      v.verification_status::text as verification_status,
      v.last_verified_at,
      v.has_pending_suggestion,
      (
        select c.slug
        from public.place_categories pc
        join public.categories c on c.id = pc.category_id
        where pc.place_id = v.id
        order by c.slug asc
        limit 1
      ) as category_slug,
      (
        select m.url
        from public.media m
        where m.owner_type = 'place'
          and m.owner_id = v.id
          and m.kind = 'image'
        order by m.sort_order asc nulls last, m.created_at asc
        limit 1
      ) as cover_url,
      (
        select count(*)::bigint
        from public.likes l
        where l.target_type = 'place'
          and l.target_id = v.id
      ) as like_count,
      (
        select count(*)::bigint
        from public.posts po
        where po.place_id = v.id
          and po.status = 'published'
          and po.visibility = 'public'
          and po.moderation_status = 'approved'
      ) as contribution_count,
      (
        (
          select count(distinct sp.user_id)::bigint
          from public.saved_places sp
          where sp.place_id = v.id
            and sp.created_at > now() - interval '7 days'
        ) * 4
        + (
          select count(distinct l.user_id)::bigint
          from public.likes l
          where l.target_type = 'place'
            and l.target_id = v.id
            and l.created_at > now() - interval '7 days'
        ) * 3
        + (
          select count(distinct po.author_id)::bigint
          from public.posts po
          where po.place_id = v.id
            and po.status = 'published'
            and po.visibility = 'public'
            and po.moderation_status = 'approved'
            and po.created_at > now() - interval '7 days'
        ) * 5
      ) as trending_score,
      (
        (coalesce(v.save_count, 0) * 2)
        + (
          select count(*)::integer
          from public.likes l
          where l.target_type = 'place' and l.target_id = v.id
        )
        + (
          select count(*)::integer * 3
          from public.posts po
          where po.place_id = v.id
            and po.status = 'published'
            and po.visibility = 'public'
            and po.moderation_status = 'approved'
        )
        + (case when v.verification_status = 'verified' then 25 else 0 end)
        + (case
            when exists (
              select 1 from public.media m
              where m.owner_type = 'place' and m.owner_id = v.id and m.kind = 'image'
            ) then 12 else 0
          end)
        + (case when coalesce(v.description, '') <> '' then 8 else 0 end)
        + (case when v.address_line is not null or v.locality is not null then 5 else 0 end)
        + (case
            when v.created_at > now() - interval '30 days' then 10
            when v.created_at > now() - interval '180 days' then 4
            else 0
          end)
      ) as recommended_score,
      (select total from counted) as total_count
    from visible v
  )
  select
    e.id,
    e.slug,
    e.name,
    e.description,
    e.locality,
    e.region,
    e.country_code,
    e.created_at,
    e.updated_at,
    e.category_slug,
    e.cover_url,
    e.like_count,
    e.contribution_count,
    e.total_count,
    e.save_count,
    e.verification_status,
    e.last_verified_at,
    e.has_pending_suggestion
  from enriched e
  cross join params
  order by
    case when params.sort_key = 'oldest' then e.created_at end asc nulls last,
    case when params.sort_key = 'newest' then e.created_at end desc nulls last,
    case when params.sort_key = 'updated' then e.updated_at end desc nulls last,
    case when params.sort_key = 'popular' then e.like_count end desc nulls last,
    case when params.sort_key = 'most_saved' then e.save_count end desc nulls last,
    case when params.sort_key = 'most_contributed' then e.contribution_count end desc nulls last,
    case when params.sort_key = 'trending' then e.trending_score end desc nulls last,
    case when params.sort_key = 'recently_verified' then e.last_verified_at end desc nulls last,
    case when params.sort_key = 'recommended' then e.recommended_score end desc nulls last,
    case when params.sort_key = 'name_asc' then lower(e.name) end asc nulls last,
    case when params.sort_key = 'name_desc' then lower(e.name) end desc nulls last,
    e.created_at desc,
    e.id asc
  offset (select off from params)
  limit (select lim from params);
$$;

grant execute on function public.browse_places(
  text, text[], text, text, text, boolean, boolean, text, integer, integer
) to anon, authenticated, service_role;
