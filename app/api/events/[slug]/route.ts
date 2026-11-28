export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';
import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const client = db();

  const { data: event, error } = await client
    .from('events')
    .select('*,participants(id,name,role,paid,created_at),event_waiting_list(id,name,role,paid,created_at)')
    .eq('slug', slug)
    .single();

  if (error || !event) {
    return NextResponse.json(
      { error: 'Event tidak ditemukan.' },
      { status: 404 }
    );
  }

  return NextResponse.json({
    event,
    participants: event.participants ?? [],
    waiting_list: event.event_waiting_list ?? [],
  });
}
