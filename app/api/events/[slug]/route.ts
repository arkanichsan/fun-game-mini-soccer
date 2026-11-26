
import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const client = db();

  const { data: event, error } = await client
    .from('events')
    .select('*,participants(id,name,role,paid,created_at)')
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
  });
}
