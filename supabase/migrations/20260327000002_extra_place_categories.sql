-- Extra discovery categories for More filters.

insert into public.categories (slug, name, description) values
  ('arts-culture', 'Arts & Culture', 'Galleries, theaters, street art, and cultural venues'),
  ('wellness', 'Wellness', 'Saunas, spas, parks for wellbeing, and active recovery spots'),
  ('nightlife', 'Nightlife', 'Bars, live music, and evening hangouts')
on conflict (slug) do nothing;
