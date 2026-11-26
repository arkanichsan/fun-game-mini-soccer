import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const allowed: Record<string, unknown> = {};
  for (const k of ['title','event_date','start_time','end_time','venue_name','venue_address','maps_url','facilities','fee','description','status']) if (k in b) allowed[k] = b[k];
  if ('player_capacity' in b || 'goalkeeper_capacity' in b) {
    const client = db();
    const { data: current } = await client.from('events').select('player_capacity,goalkeeper_capacity').eq('id', id).single();
    if (!current) return NextResponse.json({ error: 'Event tidak ditemukan.' }, { status: 404 });
    const player_capacity = Number(b.player_capacity ?? current.player_capacity);
    const goalkeeper_capacity = Number(b.goalkeeper_capacity ?? current.goalkeeper_capacity);
    if (!Number.isInteger(player_capacity) || !Number.isInteger(goalkeeper_capacity) || player_capacity < 0 || goalkeeper_capacity < 0 || player_capacity + goalkeeper_capacity < 1)
      return NextResponse.json({ error: 'Kuota tidak valid.' }, { status: 400 });
    const { data: people } = await client.from('participants').select('role').eq('event_id', id);
    const playerCount = (people || []).filter((p: any) => !p.role || p.role === 'player').length;
    const keeperCount = (people || []).filter((p: any) => p.role === 'goalkeeper').length;
    if (playerCount > player_capacity || keeperCount > goalkeeper_capacity) return NextResponse.json({ error: 'Kuota tidak boleh lebih kecil dari peserta yang sudah terdaftar pada kategori tersebut.' }, { status: 409 });
    allowed.player_capacity = player_capacity; allowed.goalkeeper_capacity = goalkeeper_capacity; allowed.capacity = player_capacity + goalkeeper_capacity;
  }
  const { error } = await db().from('events').update(allowed).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
