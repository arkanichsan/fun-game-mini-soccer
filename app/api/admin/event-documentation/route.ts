import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { data, error } = await db().from('round_site_settings').select('archive_url,background_image_url,is_active').eq('id', 1).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data || { archive_url: '', background_image_url: '', is_active: false });
}

export async function PUT(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid settings.' }, { status: 400 });

  const archiveUrl = typeof body.archive_url === 'string' ? body.archive_url.trim() : '';
  const backgroundUrl = typeof body.background_image_url === 'string' ? body.background_image_url.trim() : '';
  const isActive = body.is_active === true;
  for (const [label, value] of [['Archive URL', archiveUrl], ['Background image URL', backgroundUrl]] as const) {
    if (value && !/^https?:\/\//i.test(value)) return NextResponse.json({ error: `${label} must start with http:// or https://.` }, { status: 400 });
  }
  if (isActive && !archiveUrl) return NextResponse.json({ error: 'Add the archive URL before activating the homepage card.' }, { status: 400 });

  const { data, error } = await db().from('round_site_settings').upsert({ id: 1, archive_url: archiveUrl || null, background_image_url: backgroundUrl || null, is_active: isActive, updated_at: new Date().toISOString() }, { onConflict: 'id' }).select('archive_url,background_image_url,is_active').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, settings: data });
}
