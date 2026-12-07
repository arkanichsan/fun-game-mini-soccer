alter table public.events
  add column if not exists photo_documentation_url text,
  add column if not exists video_documentation_url text;
