create table if not exists public.event_financial_transactions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('income','expense')),
  category text not null check (char_length(category) between 2 and 60),
  description text not null check (char_length(description) between 2 and 180),
  amount bigint not null check (amount > 0),
  transaction_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists event_financial_event_date_idx
  on public.event_financial_transactions(event_id, transaction_date desc, created_at desc);
create index if not exists event_financial_date_idx
  on public.event_financial_transactions(transaction_date desc);
alter table public.event_financial_transactions enable row level security;
