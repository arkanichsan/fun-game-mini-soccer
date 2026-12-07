import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
 if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
 const { id } = await context.params; const body = await req.json().catch(() => ({})); const amount = Number(body.amount);
 if (!['income','expense'].includes(body.transaction_type) || typeof body.category !== 'string' || body.category.trim().length < 2 || (body.description != null && typeof body.description !== 'string') || !Number.isSafeInteger(amount) || amount <= 0 || typeof body.transaction_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.transaction_date)) return NextResponse.json({ error: 'Data transaksi tidak valid.' }, { status: 400 });
 const { data, error } = await db().from('event_financial_transactions').update({ transaction_type: body.transaction_type, category: body.category.trim().slice(0,60), description: (body.description || '').trim().slice(0,180), amount, transaction_date: body.transaction_date, updated_at: new Date().toISOString() }).eq('id', id).select().single();
 if (error) return NextResponse.json({ error: error.message }, { status: 500 }); return NextResponse.json(data);
}
export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
 if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 }); const { id } = await context.params;
 const { error } = await db().from('event_financial_transactions').delete().eq('id', id); if (error) return NextResponse.json({ error: error.message }, { status: 500 }); return NextResponse.json({ success: true });
}