-- Keep the original award photo alongside the transparent cutout.
alter table public.event_awards
  add column if not exists original_photo_url text;
