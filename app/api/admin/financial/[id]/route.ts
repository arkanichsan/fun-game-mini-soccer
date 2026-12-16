import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';
export async function PATCH(req:Request,context:{params:Promise<{id:string}>}){
 if(!(await isAdmin()))return NextResponse.json({error:'Admin access required.'},{status:401});const {id}=await context.params;const b=await req.json().catch(()=>({}));const amount=Number(b.amount);
 if(!['income','expense'].includes(b.transaction_type)||typeof b.category!=='string'||b.category.trim().length<2||(b.description!=null&&typeof b.description!=='string')||!Number.isSafeInteger(amount)||amount<=0||typeof b.transaction_date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.transaction_date))return NextResponse.json({error:'Invalid transaction data.'},{status:400});
 const payload={transaction_type:b.transaction_type,category:b.category.trim().slice(0,60),description:(b.description||'').trim().slice(0,180),amount,transaction_date:b.transaction_date,updated_at:new Date().toISOString()};const client=db();
 const event=await client.from('event_financial_transactions').update(payload).eq('id',id).select().maybeSingle();if(event.error)return NextResponse.json({error:event.error.message},{status:500});if(event.data)return NextResponse.json(event.data);
 const general=await client.from('general_financial_transactions').update(payload).eq('id',id).select().maybeSingle();if(general.error)return NextResponse.json({error:general.error.message},{status:500});if(!general.data)return NextResponse.json({error:'Transaction not found.'},{status:404});return NextResponse.json(general.data);
}
export async function DELETE(_:Request,context:{params:Promise<{id:string}>}){
 if(!(await isAdmin()))return NextResponse.json({error:'Admin access required.'},{status:401});const {id}=await context.params;const client=db();const event=await client.from('event_financial_transactions').delete().eq('id',id).select('id');if(event.error)return NextResponse.json({error:event.error.message},{status:500});if(event.data?.length)return NextResponse.json({success:true});
 const general=await client.from('general_financial_transactions').delete().eq('id',id).select('id');if(general.error)return NextResponse.json({error:general.error.message},{status:500});if(!general.data?.length)return NextResponse.json({error:'Transaction not found.'},{status:404});return NextResponse.json({success:true});
}
