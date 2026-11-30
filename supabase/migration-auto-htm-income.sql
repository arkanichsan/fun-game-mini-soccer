-- Automatically sync participant payments into event income.
-- Stable payment_ref keeps income linked when a paid participant moves between
-- the official list and Waiting List. Manual transactions are never touched.
-- Safe to run more than once.

alter table public.participants
  add column if not exists payment_ref uuid not null default gen_random_uuid();
alter table public.event_waiting_list
  add column if not exists payment_ref uuid not null default gen_random_uuid();
alter table public.event_financial_transactions
  add column if not exists source_ref uuid;

create unique index if not exists event_financial_source_ref_uidx
  on public.event_financial_transactions(source_ref)
  where source_ref is not null;

create or replace function public.sync_participant_htm_income()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_amount bigint;
begin
  if new.paid then
    select * into v_event from public.events where id = new.event_id;
    v_amount := nullif(regexp_replace(coalesce(v_event.fee::text, ''), '[^0-9]', '', 'g'), '')::bigint;
    if coalesce(v_amount, 0) > 0 then
      insert into public.event_financial_transactions
        (event_id, transaction_type, category, description, amount, transaction_date, source_ref)
      values
        (new.event_id, 'income', 'HTM Peserta', 'HTM - ' || new.name, v_amount, v_event.event_date, new.payment_ref)
      on conflict (source_ref) where source_ref is not null
      do update set
        event_id = excluded.event_id,
        amount = excluded.amount,
        description = excluded.description,
        transaction_date = excluded.transaction_date,
        updated_at = now();
    end if;
  else
    delete from public.event_financial_transactions where source_ref = new.payment_ref;
  end if;
  return new;
end;
$$;

drop trigger if exists participants_sync_htm_income on public.participants;
create trigger participants_sync_htm_income
after insert or update of paid, name, event_id on public.participants
for each row execute function public.sync_participant_htm_income();

create or replace function public.handle_event_htm_fee_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_participant public.participants%rowtype;
begin
  if new.fee is distinct from old.fee or new.event_date is distinct from old.event_date then
    for v_participant in
      select * from public.participants where event_id = new.id and paid = true
    loop
      update public.participants set name = v_participant.name
      where id = v_participant.id;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists events_sync_htm_financial on public.events;
create trigger events_sync_htm_financial
after update of fee, event_date on public.events
for each row execute function public.handle_event_htm_fee_sync();

-- Backfill existing paid participants. Trigger is idempotent by payment_ref.
update public.participants set paid = true where paid = true;

-- Preserve the same payment_ref during automatic paid-WL promotion.
create or replace function public.promote_paid_waiting_list(p_event_id uuid, p_waiting_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_waiting public.event_waiting_list%rowtype;
  v_last public.participants%rowtype;
  v_new_participant public.participants%rowtype;
  v_new_waiting public.event_waiting_list%rowtype;
begin
  select * into v_event from public.events where id = p_event_id for update;
  if not found or v_event.status <> 'open' then
    raise exception 'Pendaftaran event sudah ditutup atau event tidak ditemukan.';
  end if;

  select * into v_waiting from public.event_waiting_list
  where id = p_waiting_id and event_id = p_event_id for update;
  if not found then raise exception 'Peserta waiting list tidak ditemukan.'; end if;
  if v_waiting.paid then raise exception 'Peserta ini sudah ditandai lunas.'; end if;

  select * into v_last from public.participants
  where event_id = p_event_id and coalesce(role, 'player') = v_waiting.role
  order by created_at desc, id desc limit 1 for update;
  if not found then raise exception 'Tidak ada peserta resmi pada posisi ini untuk digantikan.'; end if;

  insert into public.participants(event_id, name, role, paid, payment_ref)
  values (p_event_id, v_waiting.name, v_waiting.role, true, v_waiting.payment_ref)
  returning * into v_new_participant;

  insert into public.event_waiting_list(event_id, name, role, whatsapp, paid, payment_ref)
  values (p_event_id, v_last.name, coalesce(v_last.role, 'player'), null, coalesce(v_last.paid, false), v_last.payment_ref)
  returning * into v_new_waiting;

  delete from public.event_waiting_list where id = p_waiting_id and event_id = p_event_id;
  delete from public.participants where id = v_last.id and event_id = p_event_id;

  insert into public.event_participant_movements(event_id,movement_type,participant_name,role,paid,counterpart_name)
  values
    (p_event_id,'paid_promotion',v_waiting.name,v_waiting.role,true,v_last.name),
    (p_event_id,'demoted',v_last.name,coalesce(v_last.role,'player'),coalesce(v_last.paid,false),v_waiting.name);

  return jsonb_build_object('ok',true,'promoted',v_waiting.name,'demoted',v_last.name);
end;
$$;

revoke all on function public.promote_paid_waiting_list(uuid, uuid) from public, anon, authenticated;
grant execute on function public.promote_paid_waiting_list(uuid, uuid) to service_role;
