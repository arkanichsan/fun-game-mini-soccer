alter table public.round_site_settings
  add column if not exists homepage_backgrounds jsonb not null default '{}'::jsonb;

comment on column public.round_site_settings.homepage_backgrounds is
  'Per-card homepage background image URLs and gradient overlay presets.';
