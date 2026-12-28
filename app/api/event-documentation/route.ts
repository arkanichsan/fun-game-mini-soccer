import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const { data, error } = await db()
    .from('round_site_settings')
    .select('archive_url,background_image_url,is_active')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    if (error.code === '42P01') return NextResponse.json({ archive_url: null, background_image_url: null, is_active: false });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data || { archive_url: null, background_image_url: null, is_active: false }, {
    headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' },
  });
}
