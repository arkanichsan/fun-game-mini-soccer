-- Persistent portraits for the current ROUND all-time leaders.
create table if not exists public.all_time_leader_photos (
  leader_type text primary key check (leader_type in ('top_scorer','top_assist')),
  player_name text not null,
  photo_url text not null,
  updated_at timestamptz not null default now()
);
alter table public.all_time_leader_photos enable row level security;
-- Access remains server-side through the existing service-role API routes.
