import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; participantId: string }> }) {
  const { id, participantId } = await params;
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const updates: { name?: string; paid?: boolean } = {};
  if ('name' in body) {
    if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 50)
      return NextResponse.json({ error: 'Nama tidak valid.' }, { status: 400 });
    updates.name = body.name.trim();
  }
  if ('paid' in body) {
    if (typeof body.paid !== 'boolean') return NextResponse.json({ error: 'Status pembayaran tidak valid.' }, { status: 400 });
    updates.paid = body.paid;
  }
  if (Object.keys(updates).length === 0) return NextResponse.json({ error: 'Tidak ada perubahan yang dikirim.' }, { status: 400 });
  const { error } = await db().from('participants').update(updates).eq('id', participantId).eq('event_id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string; participantId: string }> }) {
  const { id, participantId } = await params;
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { error } = await db().from('participants').delete().eq('id', participantId).eq('event_id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
