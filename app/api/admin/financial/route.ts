import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const url = new URL(req.url);
  const eventId = url.searchParams.get('event_id');
  const client = db();
  let query = client.from('event_financial_transactions').select('id,event_id,transaction_type,category,description,amount,transaction_date,created_at').order('transaction_date', { ascending: false }).order('created_at', { ascending: false }).limit(5000);
  if (eventId) query = query.eq('event_id', eventId);
  const [{ data: transactions, error }, { data: events, error: eventsError }] = await Promise.all([
    query,
    client.from('events').select('id,title,slug,event_date,venue_name').order('event_date', { ascending: false }),
  ]);
  if (error || eventsError) return NextResponse.json({ error: error?.message || eventsError?.message || 'Gagal memuat financial.' }, { status: 500 });
  const rows = transactions || [];
  const totals = rows.reduce((acc: any, row: any) => { const key = row.transaction_type === 'income' ? 'income' : 'expense'; acc[key] += Number(row.amount); return acc; }, { income: 0, expense: 0 });
  const byEvent = new Map<string, { income: number; expense: number; transactions: number }>();
  for (const row of rows as any[]) {
    const item = byEvent.get(row.event_id) || { income: 0, expense: 0, transactions: 0 };
    item[row.transaction_type as 'income' | 'expense'] += Number(row.amount);
    item.transactions += 1;
    byEvent.set(row.event_id, item);
  }
  return NextResponse.json({
    transactions: rows,
    totals: { ...totals, balance: totals.income - totals.expense },
    events: (events || []).map((event: any) => { const value = byEvent.get(event.id) || { income: 0, expense: 0, transactions: 0 }; return { ...event, ...value, balance: value.income - value.expense }; }),
    truncated: rows.length === 5000,
  });
}

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const amount = Number(body.amount);
  if (typeof body.event_id !== 'string' || !body.event_id || !['income', 'expense'].includes(body.transaction_type) || typeof body.category !== 'string' || body.category.trim().length < 2 || typeof body.description !== 'string' || body.description.trim().length < 2 || !Number.isSafeInteger(amount) || amount <= 0 || typeof body.transaction_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.transaction_date)) {
    return NextResponse.json({ error: 'Lengkapi tipe, kategori, keterangan, nominal, dan tanggal dengan benar.' }, { status: 400 });
  }
  const { data, error } = await db().from('event_financial_transactions').insert({ event_id: body.event_id, transaction_type: body.transaction_type, category: body.category.trim().slice(0, 60), description: body.description.trim().slice(0, 180), amount, transaction_date: body.transaction_date }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
