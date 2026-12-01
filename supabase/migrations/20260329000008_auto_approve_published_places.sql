-- MVP: no staff moderation UI yet — auto-approve places/posts created as published
-- so they appear on the public discovery map. Drafts stay pending.
-- create_place_bundle is SECURITY DEFINER (postgres), so privilege triggers allow this.

create or replace function public.create_place_bundle(
  p_name text,
  p_slug text,
  p_description text,
  p_lng double precision,
  p_lat double precision,
  p_address_line text,
  p_locality text,
  p_region text,
  p_country_code char(2),
  p_status public.place_status,
  p_category_id uuid,
  p_post_title text,
  p_post_body text,
  p_media jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  place_id uuid;
  place_slug text;
  post_id uuid;
  media_item jsonb;
  idx integer := 0;
  allowed_status public.place_status;
  initial_moderation public.moderation_status;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  if p_name is null or char_length(btrim(p_name)) < 2 then
    raise exception 'invalid name' using errcode = '22023';
  end if;

  if p_slug is null or btrim(p_slug) = '' then
    raise exception 'invalid slug' using errcode = '22023';
  end if;

  if p_lng is null or p_lat is null
     or p_lng < -180 or p_lng > 180
     or p_lat < -90 or p_lat > 90 then
    raise exception 'invalid coordinates' using errcode = '22023';
  end if;

  if p_status is distinct from 'draft' and p_status is distinct from 'published' then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  allowed_status := p_status;
  -- Insert trigger still forces pending for JWT clients; we approve after insert when publishing.
  initial_moderation := 'pending';

  insert into public.places (
    slug,
    name,
    description,
    location,
    address_line,
    locality,
    region,
    country_code,
    status,
    moderation_status,
    created_by
  )
  values (
    btrim(p_slug),
    btrim(p_name),
    nullif(btrim(coalesce(p_description, '')), ''),
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    nullif(btrim(coalesce(p_address_line, '')), ''),
    nullif(btrim(coalesce(p_locality, '')), ''),
    nullif(btrim(coalesce(p_region, '')), ''),
    p_country_code,
    allowed_status,
    initial_moderation,
    uid
  )
  returning id, slug into place_id, place_slug;

  if p_category_id is not null then
    insert into public.place_categories (place_id, category_id)
    values (place_id, p_category_id);
  end if;

  if (p_post_body is not null and btrim(p_post_body) <> '')
     or jsonb_array_length(coalesce(p_media, '[]'::jsonb)) > 0 then
    insert into public.posts (
      place_id,
      author_id,
      title,
      body,
      visibility,
      status,
      moderation_status
    )
    values (
      place_id,
      uid,
      coalesce(nullif(btrim(coalesce(p_post_title, '')), ''), btrim(p_name)),
      nullif(btrim(coalesce(p_post_body, '')), ''),
      'public',
      case when allowed_status = 'published' then 'published'::public.post_status else 'draft'::public.post_status end,
      'pending'
    )
    returning id into post_id;
  end if;

  for media_item in
    select value from jsonb_array_elements(coalesce(p_media, '[]'::jsonb))
  loop
    insert into public.media (
      owner_type,
      owner_id,
      kind,
      cloudinary_public_id,
      url,
      width,
      height,
      mime_type,
      bytes,
      sort_order,
      created_by
    )
    values (
      'place',
      place_id,
      'image',
      media_item ->> 'publicId',
      media_item ->> 'url',
      nullif(media_item ->> 'width', '')::integer,
      nullif(media_item ->> 'height', '')::integer,
      media_item ->> 'mimeType',
      nullif(media_item ->> 'bytes', '')::integer,
      idx,
      uid
    );

    if post_id is not null then
      insert into public.media (
        owner_type,
        owner_id,
        kind,
        cloudinary_public_id,
        url,
        width,
        height,
        mime_type,
        bytes,
        sort_order,
        created_by
      )
      values (
        'post',
        post_id,
        'image',
        media_item ->> 'publicId',
        media_item ->> 'url',
        nullif(media_item ->> 'width', '')::integer,
        nullif(media_item ->> 'height', '')::integer,
        media_item ->> 'mimeType',
        nullif(media_item ->> 'bytes', '')::integer,
        idx,
        uid
      );
    end if;

    idx := idx + 1;
  end loop;

  -- Definer role may approve; JWT clients still cannot change moderation_status.
  if allowed_status = 'published' then
    update public.places
      set moderation_status = 'approved'
      where id = place_id;
    if post_id is not null then
      update public.posts
        set moderation_status = 'approved'
        where id = post_id;
    end if;
  end if;

  return jsonb_build_object(
    'id', place_id,
    'slug', place_slug,
    'status', allowed_status,
    'postId', post_id,
    'moderationStatus', case when allowed_status = 'published' then 'approved' else 'pending' end
  );
end;
$$;

comment on function public.create_place_bundle is
  'Atomic place create (+ category/post/media). Published places are auto-approved until a staff moderation path exists.';

-- Approve already-published places stuck in pending so they show on the map now.
update public.places
set moderation_status = 'approved'
where status = 'published'
  and moderation_status = 'pending';

update public.posts po
set moderation_status = 'approved'
where po.status = 'published'
  and po.moderation_status = 'pending'
  and exists (
    select 1
    from public.places p
    where p.id = po.place_id
      and p.status = 'published'
      and p.moderation_status = 'approved'
  );
