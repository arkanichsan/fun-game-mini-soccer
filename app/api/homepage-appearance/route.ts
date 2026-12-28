import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const { data, error } = await db().from('round_site_settings').select('homepage_backgrounds').eq('id', 1).maybeSingle();
  if (error) {
    if (error.code === '42P01' || error.code === '42703') return NextResponse.json({ backgrounds: {} });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ backgrounds: data?.homepage_backgrounds || {} }, {
    headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' },
  });
}
