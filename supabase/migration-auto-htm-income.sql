-- Automatically sync paid participants into event income.
-- One generated income row per participant; manual transactions remain untouched.

alter table public.event_financial_transactions
  add column if not exists participant_id uuid
  references public.participants(id) on delete cascade;

create unique index if not exists event_financial_participant_unique_idx
  on public.event_financial_transactions(participant_id)
  where participant_id is not null;

create or replace function public.sync_participant_htm(p_participant_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_participant public.participants%rowtype;
  v_event public.events%rowtype;
  v_amount bigint;
begin
  select * into v_participant
  from public.participants
  where id = p_participant_id;

  if not found then
    delete from public.event_financial_transactions
    where participant_id = p_participant_id;
    return;
  end if;

  select * into v_event
  from public.events
  where id = v_participant.event_id;

  v_amount := nullif(regexp_replace(coalesce(v_event.fee::text, ''), '[^0-9]', '', 'g'), '')::bigint;

  if coalesce(v_participant.paid, false) and coalesce(v_amount, 0) > 0 then
    insert into public.event_financial_transactions
      (event_id, participant_id, transaction_type, category, description, amount, transaction_date)
    values
      (v_participant.event_id, v_participant.id, 'income', 'HTM Peserta',
       'HTM - ' || v_participant.name, v_amount, v_event.event_date)
    on conflict (participant_id) where participant_id is not null
    do update set
      event_id = excluded.event_id,
      transaction_type = excluded.transaction_type,
      category = excluded.category,
      description = excluded.description,
      amount = excluded.amount,
      transaction_date = excluded.transaction_date,
      updated_at = now();
  else
    delete from public.event_financial_transactions
    where participant_id = v_participant.id;
  end if;
end;
$$;

create or replace function public.handle_participant_htm_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.event_financial_transactions
    where participant_id = old.id;
    return old;
  end if;

  perform public.sync_participant_htm(new.id);
  return new;
end;
$$;

drop trigger if exists participants_sync_htm_financial on public.participants;
create trigger participants_sync_htm_financial
after insert or update of paid, name, event_id or delete
on public.participants
for each row execute function public.handle_participant_htm_sync();

create or replace function public.handle_event_htm_fee_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_participant record;
begin
  if new.fee is distinct from old.fee or new.event_date is distinct from old.event_date then
    for v_participant in
      select id from public.participants
      where event_id = new.id and coalesce(paid, false) = true
    loop
      perform public.sync_participant_htm(v_participant.id);
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists events_sync_htm_financial on public.events;
create trigger events_sync_htm_financial
after update of fee, event_date on public.events
for each row execute function public.handle_event_htm_fee_sync();

-- Backfill participants who were already marked as paid before this feature.
do $$
declare
  v_participant record;
begin
  for v_participant in
    select id from public.participants where coalesce(paid, false) = true
  loop
    perform public.sync_participant_htm(v_participant.id);
  end loop;
end;
$$;
