-- Ensure core discovery categories exist on a clean remote push.
-- `supabase db push` does not run seed.sql; base rows lived only there before.

insert into public.categories (slug, name, description) values
  ('nature', 'Nature', 'Natural landscapes, trails, viewpoints, and outdoor discoveries'),
  ('food-drink', 'Food & Drink', 'Cafés, restaurants, bakeries, and local food finds'),
  ('shops', 'Shops', 'Retail stores and local shopping discoveries'),
  ('services', 'Services', 'Useful local services and workshops'),
  ('accommodation', 'Accommodation', 'Places to stay recommended by the community'),
  ('work-study', 'Work & Study', 'Coworking spaces, libraries, and quiet work spots'),
  ('attractions', 'Attractions', 'Cultural sites, landmarks, and experiences'),
  ('housing', 'Housing', 'Residential buildings and neighborhoods with community notes'),
  ('arts-culture', 'Arts & Culture', 'Galleries, theaters, street art, and cultural venues'),
  ('wellness', 'Wellness', 'Saunas, spas, parks for wellbeing, and active recovery spots'),
  ('nightlife', 'Nightlife', 'Bars, live music, and evening hangouts')
on conflict (slug) do nothing;
