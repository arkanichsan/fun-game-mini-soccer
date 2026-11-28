import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

const allowed = new Set(['directory', 'ongoing_tab', 'history_tab', 'event_detail']);

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const pageType = String(body.page_type || '');
  const visitorId = String(body.visitor_id || '');
  const slug = typeof body.slug === 'string' ? body.slug : '';
  if (!allowed.has(pageType) || !/^[a-zA-Z0-9-]{16,80}$/.test(visitorId)) {
    return NextResponse.json({ error: 'Invalid analytics payload.' }, { status: 400 });
  }
  const client = db();
  let eventId: string | null = null;
  if (pageType === 'event_detail') {
    if (!slug) return NextResponse.json({ error: 'Event slug is required.' }, { status: 400 });
    const { data: event } = await client.from('events').select('id').eq('slug', slug).maybeSingle();
    if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
    eventId = event.id;
  }
  const pagePath = pageType === 'event_detail' ? `/event/${slug}` : '/event';
  const { error } = await client.from('page_analytics').insert({ event_id: eventId, page_type: pageType, visitor_id: visitorId, page_path: pagePath });
  if (error) return NextResponse.json({ error: 'Unable to record page view.' }, { status: 500 });
  return NextResponse.json({ ok: true }, { status: 201 });
}
