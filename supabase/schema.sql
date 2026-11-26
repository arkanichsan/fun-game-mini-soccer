create extension if not exists pgcrypto;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  event_date date not null,
  start_time time not null,
  end_time time,
  venue_name text not null,
  venue_address text not null,
  maps_url text,
  facilities text[] not null default '{}',
  capacity integer not null default 32 check (capacity > 0),\n  player_capacity integer not null default 28 check (player_capacity >= 0),\n  goalkeeper_capacity integer not null default 4 check (goalkeeper_capacity >= 0),
  fee text,
  description text,
  status text not null default 'open' check (status in ('open','closed','completed')),
  created_at timestamptz not null default now()
);

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 50),
  role text not null default 'player' check (role in ('player','goalkeeper')),
  paid boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists participants_event_created_idx on public.participants(event_id, created_at);

alter table public.events enable row level security;
alter table public.participants enable row level security;
-- The app accesses Supabase only through server-side API routes using the service-role key.
-- Never expose SUPABASE_SERVICE_ROLE_KEY in NEXT_PUBLIC_* variables.
