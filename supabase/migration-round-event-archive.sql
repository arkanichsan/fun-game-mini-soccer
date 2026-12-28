create table if not exists public.round_site_settings (
  id smallint primary key default 1 check (id = 1),
  archive_url text,
  background_image_url text,
  is_active boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.round_site_settings (id, is_active)
values (1, false)
on conflict (id) do nothing;

alter table public.round_site_settings enable row level security;

-- Reads and writes are performed by server routes using the Supabase service role key.
-- No public anon/authenticated table policies are required.
