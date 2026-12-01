-- Append-only participant activity history. Run once in Supabase SQL Editor.
create table if not exists public.participant_activity_history (
  id bigint generated always as identity primary key,
  event_id uuid,
  event_title text not null default 'Event dihapus / tidak tersedia',
  event_slug text,
  participant_name text not null,
  role text,
  source_list text not null check (source_list in ('participants','event_waiting_list')),
  action text not null check (action in ('added','deleted','updated','moved')),
  target_list text check (target_list in ('participants','event_waiting_list')),
  before_data jsonb,
  after_data jsonb,
  occurred_at timestamptz not null default now()
);
create index if not exists participant_activity_history_time_idx on public.participant_activity_history(occurred_at desc);
create index if not exists participant_activity_history_event_idx on public.participant_activity_history(event_id, occurred_at desc);
create index if not exists participant_activity_history_name_idx on public.participant_activity_history using gin (to_tsvector('simple', participant_name));
alter table public.participant_activity_history enable row level security;

create or replace function public.log_participant_activity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_event_id uuid;
  v_name text;
  v_role text;
  v_action text;
  v_before jsonb;
  v_after jsonb;
  v_title text;
  v_slug text;
  v_source text := TG_TABLE_NAME;
begin
  if coalesce(current_setting('app.participant_move', true), 'false') = 'true' then
    if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
  end if;
  if TG_OP = 'DELETE' then
    v_event_id := OLD.event_id; v_name := OLD.name; v_role := OLD.role;
    v_action := 'deleted'; v_before := to_jsonb(OLD);
  elsif TG_OP = 'INSERT' then
    v_event_id := NEW.event_id; v_name := NEW.name; v_role := NEW.role;
    v_action := 'added'; v_after := to_jsonb(NEW);
  else
    if OLD.name is not distinct from NEW.name
       and OLD.role is not distinct from NEW.role
       and coalesce(to_jsonb(OLD)->>'paid','false') is not distinct from coalesce(to_jsonb(NEW)->>'paid','false') then
      return NEW;
    end if;
    v_event_id := NEW.event_id; v_name := NEW.name; v_role := NEW.role;
    v_action := 'updated'; v_before := to_jsonb(OLD); v_after := to_jsonb(NEW);
  end if;

  select title, slug into v_title, v_slug from public.events where id = v_event_id;
  insert into public.participant_activity_history
    (event_id,event_title,event_slug,participant_name,role,source_list,action,before_data,after_data)
  values
    (v_event_id,coalesce(v_title,'Event dihapus / tidak tersedia'),v_slug,coalesce(v_name,'(nama kosong)'),v_role,v_source,v_action,v_before,v_after);

  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;

drop trigger if exists participants_activity_history on public.participants;
create trigger participants_activity_history after insert or update or delete on public.participants
for each row execute function public.log_participant_activity();

drop trigger if exists waiting_list_activity_history on public.event_waiting_list;
create trigger waiting_list_activity_history after insert or update or delete on public.event_waiting_list
for each row execute function public.log_participant_activity();

-- Keep existing installations compatible when this migration is reapplied.
alter table public.participant_activity_history add column if not exists target_list text;
alter table public.participant_activity_history drop constraint if exists participant_activity_history_action_check;
alter table public.participant_activity_history add constraint participant_activity_history_action_check check (action in ('added','deleted','updated','moved'));

-- Atomic list transfer: suppress the two row-trigger events and write one explicit "moved" event.
create or replace function public.move_participant_between_lists(p_event_id uuid, p_source_id uuid, p_direction text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_source text;
  v_target text;
  v_person jsonb;
  v_new_id uuid;
  v_title text;
  v_slug text;
begin
  if p_direction = 'demote' then
    v_source := 'participants'; v_target := 'event_waiting_list';
  elsif p_direction = 'promote' then
    v_source := 'event_waiting_list'; v_target := 'participants';
  else
    raise exception 'Invalid move direction';
  end if;

  if v_source = 'participants' then
    select to_jsonb(p) into v_person from public.participants p where p.id = p_source_id and p.event_id = p_event_id for update;
  else
    select to_jsonb(w) into v_person from public.event_waiting_list w where w.id = p_source_id and w.event_id = p_event_id for update;
  end if;
  if v_person is null then raise exception 'Participant not found'; end if;

  perform set_config('app.participant_move', 'true', true);
  if v_target = 'event_waiting_list' then
    insert into public.event_waiting_list(event_id,name,role,whatsapp,paid,payment_ref)
    values (p_event_id,v_person->>'name',coalesce(v_person->>'role','player'),v_person->>'whatsapp',coalesce((v_person->>'paid')::boolean,false),v_person->>'payment_ref')
    returning id into v_new_id;
    delete from public.participants where id = p_source_id and event_id = p_event_id;
  else
    insert into public.participants(event_id,name,role,paid,payment_ref)
    values (p_event_id,v_person->>'name',coalesce(v_person->>'role','player'),coalesce((v_person->>'paid')::boolean,false),v_person->>'payment_ref')
    returning id into v_new_id;
    delete from public.event_waiting_list where id = p_source_id and event_id = p_event_id;
  end if;

  select title,slug into v_title,v_slug from public.events where id = p_event_id;
  insert into public.participant_activity_history(event_id,event_title,event_slug,participant_name,role,source_list,target_list,action,before_data,after_data)
  values (p_event_id,coalesce(v_title,'Event dihapus / tidak tersedia'),v_slug,coalesce(v_person->>'name','(nama kosong)'),v_person->>'role',v_source,v_target,'moved',v_person,jsonb_build_object('id',v_new_id,'event_id',p_event_id,'name',v_person->>'name','role',v_person->>'role','paid',v_person->>'paid'));
  return jsonb_build_object('id',v_new_id,'event_id',p_event_id,'name',v_person->>'name','role',v_person->>'role','paid',v_person->>'paid');
end;
$$;

-- Track the actual moment a participant is marked as paid.
alter table public.participants add column if not exists paid_at timestamptz;
alter table public.event_waiting_list add column if not exists paid_at timestamptz;

-- Preserve paid_at when moving between lists.
create or replace function public.move_participant_between_lists(p_event_id uuid, p_source_id uuid, p_direction text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_source text;
  v_target text;
  v_person jsonb;
  v_new_id uuid;
  v_title text;
  v_slug text;
begin
  if p_direction = 'demote' then
    v_source := 'participants'; v_target := 'event_waiting_list';
  elsif p_direction = 'promote' then
    v_source := 'event_waiting_list'; v_target := 'participants';
  else
    raise exception 'Invalid move direction';
  end if;

  if v_source = 'participants' then
    select to_jsonb(p) into v_person from public.participants p where p.id = p_source_id and p.event_id = p_event_id for update;
  else
    select to_jsonb(w) into v_person from public.event_waiting_list w where w.id = p_source_id and w.event_id = p_event_id for update;
  end if;
  if v_person is null then raise exception 'Participant not found'; end if;

  perform set_config('app.participant_move', 'true', true);
  if v_target = 'event_waiting_list' then
    insert into public.event_waiting_list(event_id,name,role,whatsapp,paid,payment_ref,paid_at)
    values (p_event_id,v_person->>'name',coalesce(v_person->>'role','player'),v_person->>'whatsapp',coalesce((v_person->>'paid')::boolean,false),v_person->>'payment_ref',nullif(v_person->>'paid_at','')::timestamptz)
    returning id into v_new_id;
    delete from public.participants where id = p_source_id and event_id = p_event_id;
  else
    insert into public.participants(event_id,name,role,paid,payment_ref,paid_at)
    values (p_event_id,v_person->>'name',coalesce(v_person->>'role','player'),coalesce((v_person->>'paid')::boolean,false),v_person->>'payment_ref',nullif(v_person->>'paid_at','')::timestamptz)
    returning id into v_new_id;
    delete from public.event_waiting_list where id = p_source_id and event_id = p_event_id;
  end if;

  select title,slug into v_title,v_slug from public.events where id = p_event_id;
  insert into public.participant_activity_history(event_id,event_title,event_slug,participant_name,role,source_list,target_list,action,before_data,after_data)
  values (p_event_id,coalesce(v_title,'Event dihapus / tidak tersedia'),v_slug,coalesce(v_person->>'name','(nama kosong)'),v_person->>'role',v_source,v_target,'moved',v_person,jsonb_build_object('id',v_new_id,'event_id',p_event_id,'name',v_person->>'name','role',v_person->>'role','paid',v_person->>'paid','paid_at',v_person->>'paid_at'));
  return jsonb_build_object('id',v_new_id,'event_id',p_event_id,'name',v_person->>'name','role',v_person->>'role','paid',v_person->>'paid','paid_at',v_person->>'paid_at');
end;
$$;
grant execute on function public.move_participant_between_lists(uuid, uuid, text) to authenticated, service_role;
notify pgrst, 'reload schema';

-- Promote a paid waiting-list entry by swapping with the last unpaid active
-- participant of the exact same role. Entire operation is atomic.
create or replace function public.promote_waiting_list_with_swap(p_event_id uuid, p_waiting_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_waiting public.event_waiting_list%rowtype;
  v_active public.participants%rowtype;
  v_new_active_id uuid;
  v_new_waiting_id uuid;
  v_title text;
  v_slug text;
  v_paid_at timestamptz := now();
begin
  select * into v_waiting
  from public.event_waiting_list
  where id = p_waiting_id and event_id = p_event_id
  for update;
  if not found then raise exception 'Peserta waiting list tidak ditemukan.'; end if;

  select * into v_active
  from public.participants
  where event_id = p_event_id
    and coalesce(role, 'player') = coalesce(v_waiting.role, 'player')
    and coalesce(paid, false) = false
  order by created_at desc
  limit 1
  for update;

  if not found then
    if coalesce(v_waiting.role, 'player') = 'goalkeeper' then
      raise exception 'Tidak ada keeper aktif yang belum bayar. Pembayaran WL keeper belum bisa diterima.';
    else
      raise exception 'Tidak ada pemain aktif yang belum bayar. Pembayaran WL pemain belum bisa diterima.';
    end if;
  end if;

  perform set_config('app.participant_move', 'true', true);

  insert into public.participants(event_id, name, role, paid, payment_ref, paid_at)
  values (p_event_id, v_waiting.name, coalesce(v_waiting.role,'player'), true, v_waiting.payment_ref, v_paid_at)
  returning id into v_new_active_id;

  insert into public.event_waiting_list(event_id, name, role, whatsapp, paid, payment_ref, paid_at)
  values (p_event_id, v_active.name, coalesce(v_active.role,'player'), null, coalesce(v_active.paid,false), v_active.payment_ref, v_active.paid_at)
  returning id into v_new_waiting_id;

  delete from public.event_waiting_list where id = p_waiting_id and event_id = p_event_id;
  delete from public.participants where id = v_active.id and event_id = p_event_id;

  select title, slug into v_title, v_slug from public.events where id = p_event_id;

  insert into public.participant_activity_history(event_id,event_title,event_slug,participant_name,role,source_list,target_list,action,before_data,after_data)
  values
    (p_event_id,coalesce(v_title,'Event dihapus / tidak tersedia'),v_slug,v_waiting.name,v_waiting.role,'event_waiting_list','participants','moved',to_jsonb(v_waiting),jsonb_build_object('id',v_new_active_id,'paid',true,'paid_at',v_paid_at)),
    (p_event_id,coalesce(v_title,'Event dihapus / tidak tersedia'),v_slug,v_active.name,v_active.role,'participants','event_waiting_list','moved',to_jsonb(v_active),jsonb_build_object('id',v_new_waiting_id,'paid',v_active.paid,'paid_at',v_active.paid_at));

  return jsonb_build_object('ok',true,'promoted_id',v_new_active_id,'demoted_id',v_new_waiting_id,'role',v_waiting.role);
end;
$$;
grant execute on function public.promote_waiting_list_with_swap(uuid, uuid) to authenticated, service_role;
notify pgrst, 'reload schema';

-- Correct promotion rules:
-- If the role has an empty active slot, promote without demoting anyone.
-- Only swap when that role's active quota is already full.
create or replace function public.promote_waiting_list_with_swap(p_event_id uuid, p_waiting_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_waiting public.event_waiting_list%rowtype;
  v_active public.participants%rowtype;
  v_event public.events%rowtype;
  v_active_count integer;
  v_capacity integer;
  v_new_active_id uuid;
  v_new_waiting_id uuid;
  v_title text;
  v_slug text;
  v_paid_at timestamptz := now();
begin
  select * into v_event from public.events where id = p_event_id for update;
  if not found or v_event.status <> 'open' then raise exception 'Event tidak ditemukan atau pendaftaran sudah ditutup.'; end if;

  select * into v_waiting from public.event_waiting_list
  where id = p_waiting_id and event_id = p_event_id for update;
  if not found then raise exception 'Peserta waiting list tidak ditemukan.'; end if;

  v_capacity := case when coalesce(v_waiting.role,'player') = 'goalkeeper'
    then coalesce(v_event.goalkeeper_capacity,0) else coalesce(v_event.player_capacity,v_event.capacity,0) end;

  select count(*) into v_active_count from public.participants
  where event_id = p_event_id and coalesce(role,'player') = coalesce(v_waiting.role,'player');

  if v_active_count < v_capacity then
    -- A free slot exists: promote WL as-is, no one is demoted.
    perform set_config('app.participant_move','true',true);
    insert into public.participants(event_id,name,role,paid,payment_ref,paid_at)
    values(p_event_id,v_waiting.name,coalesce(v_waiting.role,'player'),false,v_waiting.payment_ref,null)
    returning id into v_new_active_id;
    delete from public.event_waiting_list where id = p_waiting_id and event_id = p_event_id;
    select title,slug into v_title,v_slug from public.events where id = p_event_id;
    insert into public.participant_activity_history(event_id,event_title,event_slug,participant_name,role,source_list,target_list,action,before_data,after_data)
    values(p_event_id,coalesce(v_title,'Event dihapus / tidak tersedia'),v_slug,v_waiting.name,v_waiting.role,'event_waiting_list','participants','moved',to_jsonb(v_waiting),jsonb_build_object('id',v_new_active_id,'paid',false));
    return jsonb_build_object('ok',true,'mode','open_slot','promoted_id',v_new_active_id,'demoted_id',null);
  end if;

  -- Full capacity: replace only the last unpaid active participant of same role.
  select * into v_active from public.participants
  where event_id = p_event_id
    and coalesce(role,'player') = coalesce(v_waiting.role,'player')
    and coalesce(paid,false) = false
  order by created_at desc,id desc limit 1 for update;
  if not found then
    if coalesce(v_waiting.role,'player') = 'goalkeeper' then
      raise exception 'Kuota keeper penuh dan seluruh keeper aktif sudah bayar.';
    else
      raise exception 'Kuota pemain penuh dan seluruh pemain aktif sudah bayar.';
    end if;
  end if;

  perform set_config('app.participant_move','true',true);
  insert into public.participants(event_id,name,role,paid,payment_ref,paid_at)
  values(p_event_id,v_waiting.name,coalesce(v_waiting.role,'player'),false,v_waiting.payment_ref,null)
  returning id into v_new_active_id;

  insert into public.event_waiting_list(event_id,name,role,whatsapp,paid,payment_ref,paid_at)
  values(p_event_id,v_active.name,coalesce(v_active.role,'player'),null,false,v_active.payment_ref,null)
  returning id into v_new_waiting_id;

  delete from public.event_waiting_list where id=p_waiting_id and event_id=p_event_id;
  delete from public.participants where id=v_active.id and event_id=p_event_id;

  select title,slug into v_title,v_slug from public.events where id=p_event_id;
  insert into public.participant_activity_history(event_id,event_title,event_slug,participant_name,role,source_list,target_list,action,before_data,after_data)
  values
   (p_event_id,coalesce(v_title,'Event dihapus / tidak tersedia'),v_slug,v_waiting.name,v_waiting.role,'event_waiting_list','participants','moved',to_jsonb(v_waiting),jsonb_build_object('id',v_new_active_id,'paid',false)),
   (p_event_id,coalesce(v_title,'Event dihapus / tidak tersedia'),v_slug,v_active.name,v_active.role,'participants','event_waiting_list','moved',to_jsonb(v_active),jsonb_build_object('id',v_new_waiting_id,'paid',false));
  return jsonb_build_object('ok',true,'mode','swap','promoted_id',v_new_active_id,'demoted_id',v_new_waiting_id);
end;
$$;
grant execute on function public.promote_waiting_list_with_swap(uuid,uuid) to authenticated,service_role;

-- Participant removal must also remove only its automatically generated HTM row.
create or replace function public.remove_participant_htm_income()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  delete from public.event_financial_transactions where source_ref = old.payment_ref;
  return old;
end;
$$;
drop trigger if exists participants_delete_htm_income on public.participants;
create trigger participants_delete_htm_income
after delete on public.participants
for each row execute function public.remove_participant_htm_income();

notify pgrst, 'reload schema';
