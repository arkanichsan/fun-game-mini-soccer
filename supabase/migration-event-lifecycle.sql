alter table public.events
  add column if not exists poster_image_url text,
  add column if not exists lifecycle_status text not null default 'scheduled';

alter table public.events
  drop constraint if exists events_lifecycle_status_check;

alter table public.events
  add constraint events_lifecycle_status_check
  check (lifecycle_status in ('scheduled', 'cancelled'));
