alter table public.events add column if not exists event_images text[] not null default '{}';
