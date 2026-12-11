import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

const TYPES = ['top_scorer', 'top_assist'];
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { data, error } = await db().from('all_time_leader_photos').select('leader_type,player_name,photo_url');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ photos: data || [] });
}
export async function PUT(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const leaderType = String(body?.leader_type || '');
  const playerName = String(body?.player_name || '').trim().replace(/\s+/g, ' ');
  const photoUrl = String(body?.photo_url || '').trim();
  if (!TYPES.includes(leaderType) || !playerName || !(photoUrl.startsWith('https://') || photoUrl.startsWith('http://'))) return NextResponse.json({ error: 'Data foto All-Time tidak valid.' }, { status: 400 });
  const { error } = await db().from('all_time_leader_photos').upsert({ leader_type: leaderType, player_name: playerName, photo_url: photoUrl, updated_at: new Date().toISOString() }, { onConflict: 'leader_type' });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
