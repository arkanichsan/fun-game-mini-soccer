import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const allowedKeys = new Set([
  'previous_event', 'champion_banner', 'award_top_scorer', 'award_top_assist',
  'award_top_defender', 'award_top_goalkeeper', 'standings', 'all_time',
  'all_time_top_scorer', 'all_time_top_assist', 'upcoming', 'event_history',
]);

function sanitize(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: Record<string, { image_url: string; overlay: 'none' | 'soft' | 'balanced' | 'strong' }> = {};
  for (const [key, raw] of Object.entries(value as Record<string, any>)) {
    if (!allowedKeys.has(key) || !raw || typeof raw !== 'object') continue;
    const image = typeof raw.image_url === 'string' ? raw.image_url.trim() : '';
    if (image && !/^https?:\/\//i.test(image)) continue;
    const overlay = raw.overlay === 'none' || raw.overlay === 'soft' || raw.overlay === 'strong' ? raw.overlay : 'balanced';
    result[key] = { image_url: image, overlay };
  }
  return result;
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Admin access required.' }, { status: 401 });
  const { data, error } = await db().from('round_site_settings').select('homepage_backgrounds').eq('id', 1).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ backgrounds: data?.homepage_backgrounds || {} });
}

export async function PUT(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Admin access required.' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid settings.' }, { status: 400 });
  const backgrounds = sanitize(body.backgrounds);
  const { data, error } = await db().from('round_site_settings')
    .upsert({ id: 1, homepage_backgrounds: backgrounds, updated_at: new Date().toISOString() }, { onConflict: 'id' })
    .select('homepage_backgrounds').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, backgrounds: data.homepage_backgrounds || {} });
}
