create table if not exists public.page_analytics (
  id bigint generated always as identity primary key,
  event_id uuid references public.events(id) on delete set null,
  page_type text not null check (page_type in ('directory', 'ongoing_tab', 'history_tab', 'event_detail')),
  visitor_id text not null,
  page_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists page_analytics_created_at_idx
  on public.page_analytics(created_at desc);
create index if not exists page_analytics_event_created_idx
  on public.page_analytics(event_id, created_at desc);
create index if not exists page_analytics_visitor_idx
  on public.page_analytics(visitor_id);

alter table public.page_analytics enable row level security;
