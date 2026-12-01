import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

type Params = { params: Promise<{ id: string }> };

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

  if (body.action === 'demote') {
    const participantId = typeof body.participant_id === 'string' ? body.participant_id : '';
    if (!participantId) return NextResponse.json({ error: 'ID peserta wajib diisi.' }, { status: 400 });
    const { data: person, error: personError } = await client.from('participants').select('id,name,role,paid,payment_ref').eq('id', participantId).eq('event_id', id).single();
    if (personError || !person) return NextResponse.json({ error: 'Peserta tidak ditemukan.' }, { status: 404 });

    const { data: entry, error: moveError } = await client.rpc('move_participant_between_lists', { p_event_id: id, p_source_id: participantId, p_direction: 'demote' });
    if (!moveError) return NextResponse.json({ ok: true, entry });

    // Fallback for projects where the optional RPC migration has not been applied yet.
    const { data: fallbackEntry, error: insertError } = await client.from('event_waiting_list')
      .insert({ event_id: id, name: person.name, role: person.role || 'player', whatsapp: null, paid: !!person.paid, payment_ref: person.payment_ref || null })
      .select().single();
    if (insertError) return NextResponse.json({ error: `RPC: ${moveError.message}. Fallback: ${insertError.message}` }, { status: 500 });
    const { error: deleteError } = await client.from('participants').delete().eq('id', participantId).eq('event_id', id);
    if (deleteError) {
      await client.from('event_waiting_list').delete().eq('id', fallbackEntry.id).eq('event_id', id);
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, entry: fallbackEntry });
  }

  const waitingId = typeof body.waiting_id === 'string' ? body.waiting_id : '';
  if (!waitingId || body.action !== 'promote') return NextResponse.json({ error: 'Aksi tidak valid.' }, { status: 400 });

  const { data: event, error: eventError } = await client.from('events').select('status').eq('id', id).single();
  if (eventError || !event) return NextResponse.json({ error: 'Event tidak ditemukan.' }, { status: 404 });
  if (event.status !== 'open') return NextResponse.json({ error: 'Pendaftaran event sudah ditutup.' }, { status: 400 });

  // Atomic paid promotion: the WL entry replaces the last unpaid active entry
  // with the same role. Never fall back to a cross-role or non-atomic move.
  const { data: result, error: promoteError } = await client.rpc('promote_waiting_list_with_swap', {
    p_event_id: id,
    p_waiting_id: waitingId,
  });
  if (promoteError) {
    const message = promoteError.message || 'Gagal mempromosikan peserta.';
    const status = /Tidak ada .*aktif yang belum bayar|tidak ditemukan/i.test(message) ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
  return NextResponse.json({ ok: true, result });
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
