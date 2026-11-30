import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

type Params = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Params) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { id } = await params;
  const { data, error } = await db().from('event_participant_movements').select('*').eq('event_id', id).order('created_at', { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data || []);
}
export async function POST(req: Request, { params }: Params) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  const role = body.role === 'goalkeeper' ? 'goalkeeper' : body.role === 'player' ? 'player' : '';
  const whatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim() : '';
  if (name.length < 2 || name.length > 50) return NextResponse.json({ error: 'Nama harus 2–50 karakter.' }, { status: 400 });
  if (!role) return NextResponse.json({ error: 'Posisi tidak valid.' }, { status: 400 });
  const client = db();
  const { data, error } = await client.from('event_waiting_list').insert({ event_id: id, name, role, whatsapp: whatsapp || null, paid: false }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ entry: data }, { status: 201 });
}

export async function PATCH(req: Request, { params }: Params) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const client = db();

  if (body.action === 'pay_and_promote') {
    const waitingId = typeof body.waiting_id === 'string' ? body.waiting_id : '';
    if (!waitingId) return NextResponse.json({ error: 'ID waiting list wajib diisi.' }, { status: 400 });
    const { data, error } = await client.rpc('promote_paid_waiting_list', { p_event_id: id, p_waiting_id: waitingId });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json(data);
  }
  if (body.action === 'demote') {
    const participantId = typeof body.participant_id === 'string' ? body.participant_id : '';
    if (!participantId) return NextResponse.json({ error: 'ID peserta wajib diisi.' }, { status: 400 });
    const { data: person, error: personError } = await client.from('participants').select('id,name,role,paid').eq('id', participantId).eq('event_id', id).single();
    if (personError || !person) return NextResponse.json({ error: 'Peserta tidak ditemukan.' }, { status: 404 });

    const { data: entry, error: insertError } = await client.from('event_waiting_list')
      .insert({ event_id: id, name: person.name, role: person.role || 'player', paid: !!person.paid })
      .select().single();
    if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });

    const { error: deleteError } = await client.from('participants').delete().eq('id', participantId).eq('event_id', id);
    if (deleteError) {
      await client.from('event_waiting_list').delete().eq('id', entry.id);
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }
    await client.from('event_participant_movements').insert({ event_id: id, movement_type: 'demoted', participant_name: person.name, role: person.role || 'player', paid: !!person.paid });
    return NextResponse.json({ ok: true, entry });
  }

  const waitingId = typeof body.waiting_id === 'string' ? body.waiting_id : '';
  if (!waitingId || body.action !== 'promote') return NextResponse.json({ error: 'Aksi tidak valid.' }, { status: 400 });
  const { data: entry, error: entryError } = await client.from('event_waiting_list').select('*').eq('id', waitingId).eq('event_id', id).single();
  if (entryError || !entry) return NextResponse.json({ error: 'Peserta waiting list tidak ditemukan.' }, { status: 404 });
  const { data: event, error: eventError } = await client.from('events').select('player_capacity,goalkeeper_capacity,status').eq('id', id).single();
  if (eventError || !event) return NextResponse.json({ error: 'Event tidak ditemukan.' }, { status: 404 });
  if (event.status !== 'open') return NextResponse.json({ error: 'Pendaftaran event sudah ditutup.' }, { status: 400 });
  const { data: participants, error: peopleError } = await client.from('participants').select('id,role').eq('event_id', id);
  if (peopleError) return NextResponse.json({ error: peopleError.message }, { status: 500 });
  const roleCount = (participants || []).filter((p: any) => (p.role || 'player') === entry.role).length;
  const limit = entry.role === 'goalkeeper' ? event.goalkeeper_capacity : event.player_capacity;
  if (roleCount >= limit) return NextResponse.json({ error: entry.role === 'goalkeeper' ? 'Slot kiper masih penuh.' : 'Slot pemain masih penuh.' }, { status: 409 });

  const { data: participant, error: promoteError } = await client.from('participants')
    .insert({ event_id: id, name: entry.name, role: entry.role, paid: !!entry.paid })
    .select().single();
  if (promoteError) return NextResponse.json({ error: promoteError.message }, { status: 500 });
  const { error: deleteError } = await client.from('event_waiting_list').delete().eq('id', waitingId).eq('event_id', id);
  if (deleteError) {
    await client.from('participants').delete().eq('id', participant.id);
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }
  await client.from('event_participant_movements').insert({ event_id: id, movement_type: 'promoted', participant_name: entry.name, role: entry.role, paid: !!entry.paid });
  return NextResponse.json({ ok: true, participant });
}

export async function DELETE(req: Request, { params }: Params) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const waitingId = searchParams.get('waiting_id');
  if (!waitingId) return NextResponse.json({ error: 'ID waiting list wajib diisi.' }, { status: 400 });
  const { error } = await db().from('event_waiting_list').delete().eq('id', waitingId).eq('event_id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
