import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const url = new URL(req.url);
  const period = url.searchParams.get('period') || '7d';
  const eventId = url.searchParams.get('event_id') || 'all';
  const client = db();
  let query = client.from('page_analytics').select('event_id,page_type,visitor_id,created_at,page_path').order('created_at', { ascending: true }).limit(10000);
  if (period !== 'all') {
    const since = new Date();
    since.setDate(since.getDate() - (period === '30d' ? 30 : 7));
    query = query.gte('created_at', since.toISOString());
  }
  if (eventId !== 'all') query = query.eq('event_id', eventId);
  const [{ data, error }, { data: events }] = await Promise.all([
    query,
    client.from('events').select('id,title,slug,event_date').order('event_date', { ascending: false }),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = data || [];
  const visitors = new Set(rows.map((row: any) => row.visitor_id));
  const byPage: Record<string, number> = { directory: 0, ongoing_tab: 0, history_tab: 0, event_detail: 0 };
  const byEvent = new Map<string, { views: number; visitors: Set<string> }>();
  const byDay = new Map<string, number>();
  for (const row of rows as any[]) {
    byPage[row.page_type] = (byPage[row.page_type] || 0) + 1;
    const day = String(row.created_at).slice(0, 10);
    byDay.set(day, (byDay.get(day) || 0) + 1);
    if (row.event_id) {
      const item = byEvent.get(row.event_id) || { views: 0, visitors: new Set<string>() };
      item.views += 1;
      item.visitors.add(row.visitor_id);
      byEvent.set(row.event_id, item);
    }
  }
  return NextResponse.json({
    total_views: rows.length, unique_visitors: visitors.size, by_page: byPage,
    by_event: Object.fromEntries([...byEvent.entries()].map(([id, value]) => [id, { views: value.views, unique_visitors: value.visitors.size }])),
    daily: [...byDay.entries()].map(([date, views]) => ({ date, views })),
    events: events || [], truncated: rows.length === 10000,
  });
}
