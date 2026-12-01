-- Allow a large curated client-side icon/color set without enumerating keys in SQL.

alter table public.collections
  drop constraint if exists collections_icon_key_check;

alter table public.collections
  drop constraint if exists collections_color_key_check;

alter table public.collections
  add constraint collections_icon_key_length
  check (char_length(icon_key) between 1 and 48);

alter table public.collections
  add constraint collections_color_key_length
  check (char_length(color_key) between 1 and 32);
