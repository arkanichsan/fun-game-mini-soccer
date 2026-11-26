import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  const role = body.role === 'goalkeeper' ? 'goalkeeper' : body.role === 'player' ? 'player' : '';
  if (name.length < 2 || name.length > 50) return NextResponse.json({ error: 'Nama harus 2–50 karakter.' }, { status: 400 });
  if (!role) return NextResponse.json({ error: 'Pilih posisi Pemain atau Kiper.' }, { status: 400 });
  const client = db();
  const { data: event } = await client.from('events').select('id,player_capacity,goalkeeper_capacity,status').eq('slug', slug).single();
  if (!event || event.status !== 'open') return NextResponse.json({ error: 'Pendaftaran event ini sudah ditutup.' }, { status: 400 });
  const { data: existing, error: readError } = await client.from('participants').select('id,name,role').eq('event_id', event.id);
  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });
  if ((existing || []).some(p => p.name.toLocaleLowerCase('id-ID') === name.toLocaleLowerCase('id-ID'))) return NextResponse.json({ error: 'Nama tersebut sudah terdaftar.' }, { status: 409 });
  const roleCount = (existing || []).filter(p => (p.role || 'player') === role).length;
  const limit = role === 'goalkeeper' ? event.goalkeeper_capacity : event.player_capacity;
  if (roleCount >= limit) return NextResponse.json({ error: role === 'goalkeeper' ? 'Kuota kiper sudah penuh.' : 'Kuota pemain sudah penuh.' }, { status: 409 });
  const { data, error } = await client.from('participants').insert({ event_id: event.id, name, role }).select('id,name,role,created_at').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
