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
  const [{ data: transactions, error }, { data: events, error: eventsError }, { data: generalTransactions, error: generalError }] = await Promise.all([
    query,
    client.from('events').select('id,title,slug,event_date,venue_name').order('event_date', { ascending: false }),
    eventId ? Promise.resolve({ data: [], error: null } as any) : client.from('general_financial_transactions').select('id,transaction_type,category,description,amount,transaction_date,created_at').order('transaction_date', { ascending: false }).order('created_at', { ascending: false }).limit(5000),
  ]);
  if (error || eventsError || generalError) return NextResponse.json({ error: error?.message || eventsError?.message || generalError?.message || 'Failed to load financial data.' }, { status: 500 });
  const eventRows = transactions || [];
  const generalRows = (generalTransactions || []).map((row: any) => ({ ...row, event_id: null, event_title: 'General / ROUND', source: 'general' }));
  const rows = [...eventRows, ...generalRows].sort((a: any, b: any) => new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime());
  const totals = rows.reduce((acc: any, row: any) => { const key = row.transaction_type === 'income' ? 'income' : 'expense'; acc[key] += Number(row.amount); return acc; }, { income: 0, expense: 0 });
  const byEvent = new Map<string, { income: number; expense: number; transactions: number }>();
  for (const row of rows as any[]) {
    if (!row.event_id) continue;
    const item = byEvent.get(row.event_id) || { income: 0, expense: 0, transactions: 0 };
    item[row.transaction_type as 'income' | 'expense'] += Number(row.amount);
    item.transactions += 1;
    byEvent.set(row.event_id, item);
  }
  return NextResponse.json({
    transactions: rows,
    totals: { ...totals, balance: totals.income - totals.expense },
    events: (events || []).map((event: any) => { const value = byEvent.get(event.id) || { income: 0, expense: 0, transactions: 0 }; return { ...event, ...value, balance: value.income - value.expense }; }),
    generalTransactions: generalRows,
    truncated: eventRows.length === 5000 || generalRows.length === 5000,
  });
}

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const amount = Number(body.amount);
  if ((body.event_id != null && (typeof body.event_id !== 'string' || !body.event_id)) || !['income', 'expense'].includes(body.transaction_type) || typeof body.category !== 'string' || body.category.trim().length < 2 || (body.description != null && typeof body.description !== 'string') || !Number.isSafeInteger(amount) || amount <= 0 || typeof body.transaction_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.transaction_date)) {
    return NextResponse.json({ error: 'Please provide a valid type, category, amount, and date.' }, { status: 400 });
  }
  const table = body.event_id ? 'event_financial_transactions' : 'general_financial_transactions';
  const payload = { ...(body.event_id ? { event_id: body.event_id } : { source_type: 'manual' }), transaction_type: body.transaction_type, category: body.category.trim().slice(0, 60), description: (body.description || '').trim().slice(0, 180), amount, transaction_date: body.transaction_date };
  const { data, error } = await (db() as any).from(table).insert(payload).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
