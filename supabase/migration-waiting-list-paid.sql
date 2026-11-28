-- Preserve payment status when an admin moves a participant into the waiting list.
alter table public.event_waiting_list
  add column if not exists paid boolean not null default false;
