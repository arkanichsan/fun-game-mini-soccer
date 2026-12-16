create extension if not exists pgcrypto;

create table if not exists public.round_assets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, description)
);

create table if not exists public.round_asset_purchases (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.round_assets(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  unit_price bigint not null check (unit_price > 0),
  total_price bigint generated always as (quantity::bigint * unit_price) stored,
  purchase_date date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.general_financial_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_type text not null check (transaction_type in ('income','expense')),
  category text not null,
  description text not null default '',
  amount bigint not null check (amount > 0),
  transaction_date date not null default current_date,
  source_type text not null default 'manual',
  source_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists round_asset_purchases_asset_date_idx on public.round_asset_purchases(asset_id, purchase_date desc);
create index if not exists general_financial_transactions_date_idx on public.general_financial_transactions(transaction_date desc);

alter table public.round_assets enable row level security;
alter table public.round_asset_purchases enable row level security;
alter table public.general_financial_transactions enable row level security;
