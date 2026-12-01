-- Optional visual style for user collections (icon + accent color).

alter table public.collections
  add column if not exists icon_key text not null default 'bookmark',
  add column if not exists color_key text not null default 'forest';

alter table public.collections
  drop constraint if exists collections_icon_key_check;

alter table public.collections
  add constraint collections_icon_key_check
  check (
    icon_key in (
      'bookmark',
      'heart',
      'map-pin',
      'coffee',
      'tree',
      'camera',
      'star',
      'compass',
      'mountain',
      'utensils'
    )
  );

alter table public.collections
  drop constraint if exists collections_color_key_check;

alter table public.collections
  add constraint collections_color_key_check
  check (
    color_key in (
      'forest',
      'lime',
      'terracotta',
      'sky',
      'amber',
      'rose',
      'slate',
      'violet'
    )
  );
