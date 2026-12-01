import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

export async function GET(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const url = new URL(req.url);
  const search = (url.searchParams.get('search') || '').trim();
  const eventId = url.searchParams.get('event_id') || 'all';
  const action = url.searchParams.get('action') || 'all';
  const page = Math.max(1, Number(url.searchParams.get('page') || 1));
  const pageSize = 50;
  let query = db().from('participant_activity_history').select('*', { count: 'exact' }).order('occurred_at', { ascending: false });
  if (search) query = query.ilike('participant_name', `%${search}%`);
  if (eventId !== 'all') query = query.eq('event_id', eventId);
  if (action !== 'all') query = query.eq('action', action);
  const { data, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ items: data || [], total: count || 0, page, pageSize });
}
