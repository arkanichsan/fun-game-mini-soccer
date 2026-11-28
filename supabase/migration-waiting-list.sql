-- Jalankan sekali di Supabase SQL Editor.
create table if not exists public.event_waiting_list (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 50),
  role text not null default 'player' check (role in ('player','goalkeeper')),
  whatsapp text,
  created_at timestamptz not null default now()
);
create index if not exists event_waiting_list_event_created_idx
  on public.event_waiting_list(event_id, created_at);
alter table public.event_waiting_list enable row level security;
