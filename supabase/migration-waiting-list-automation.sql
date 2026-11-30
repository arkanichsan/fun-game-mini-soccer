create table if not exists public.event_participant_movements (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  movement_type text not null check (movement_type in ('promoted','demoted','paid_promotion')),
  participant_name text not null,
  role text not null check (role in ('player','goalkeeper')),
  paid boolean not null default false,
  counterpart_name text,
  created_at timestamptz not null default now()
);
create index if not exists event_participant_movements_event_created_idx
  on public.event_participant_movements(event_id, created_at desc);
alter table public.event_participant_movements enable row level security;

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

  insert into public.participants(event_id, name, role, paid)
  values (p_event_id, v_waiting.name, v_waiting.role, true)
  returning * into v_new_participant;

  insert into public.event_waiting_list(event_id, name, role, whatsapp, paid)
  values (p_event_id, v_last.name, coalesce(v_last.role, 'player'), null, coalesce(v_last.paid, false))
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

