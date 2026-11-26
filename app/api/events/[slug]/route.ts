import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
export const dynamic = 'force-dynamic';
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const client = db();
  const { data: event, error } = await client.from('events').select('*').eq('slug', slug).single();
  if (error || !event) return NextResponse.json({ error: 'Event tidak ditemukan.' }, { status: 404 });
  const { data: participants, error: pError } = await client.from('participants').select('id,name,role,paid,created_at').eq('event_id', event.id).order('created_at', { ascending: true });
  if (pError) return NextResponse.json({ error: pError.message }, { status: 500 });
  return NextResponse.json({ event, participants });
}
