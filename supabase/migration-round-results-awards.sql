-- ROUND match results, awards, player statistics, and publication state.
create table if not exists public.event_matches (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  team_a text not null check (team_a in ('Tim Merah','Tim Biru','Tim Hitam','Tim Putih')),
  team_b text not null check (team_b in ('Tim Merah','Tim Biru','Tim Hitam','Tim Putih')),
  score_a integer not null default 0 check (score_a >= 0),
  score_b integer not null default 0 check (score_b >= 0),
  match_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint event_matches_distinct_teams check (team_a <> team_b)
);
create index if not exists event_matches_event_order_idx on public.event_matches(event_id, match_order);

create table if not exists public.event_awards (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  category text not null check (category in ('champion','top_scorer','top_assist','top_goalkeeper')),
  winner_name text not null,
  photo_url text,
  winner_stat text,
  updated_at timestamptz not null default now(),
  unique(event_id, category)
);

create table if not exists public.event_player_stats (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  player_name text not null,
  photo_url text,
  goals integer not null default 0 check (goals >= 0),
  assists integer not null default 0 check (assists >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(event_id, player_name)
);
create index if not exists event_player_stats_event_idx on public.event_player_stats(event_id);

create table if not exists public.event_recaps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references public.events(id) on delete cascade,
  is_published boolean not null default false,
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.event_matches enable row level security;
alter table public.event_awards enable row level security;
alter table public.event_player_stats enable row level security;
alter table public.event_recaps enable row level security;
-- Access remains server-side through the existing service-role API routes.
