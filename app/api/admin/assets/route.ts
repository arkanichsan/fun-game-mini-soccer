import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';
export const dynamic = 'force-dynamic';
export async function GET() {
 if (!(await isAdmin())) return NextResponse.json({error:'Admin access required.'},{status:401});
 const client=db();
 const [{data:assets,error:ae},{data:purchases,error:pe}]=await Promise.all([
  client.from('round_assets').select('id,name,description,created_at').order('name'),
  client.from('round_asset_purchases').select('id,asset_id,quantity,unit_price,total_price,purchase_date,notes,created_at').order('purchase_date',{ascending:false}).order('created_at',{ascending:false})
 ]);
 if(ae||pe)return NextResponse.json({error:ae?.message||pe?.message},{status:500});
 const rows=(assets||[]).map((asset:any)=>{const history=(purchases||[]).filter((p:any)=>p.asset_id===asset.id);const quantity=history.reduce((n:number,p:any)=>n+Number(p.quantity),0);const value=history.reduce((n:number,p:any)=>n+Number(p.total_price),0);return {...asset,quantity,total_value:value,average_unit_cost:quantity?Math.round(value/quantity):0,purchases:history};});
 return NextResponse.json({assets:rows,totals:{types:rows.length,quantity:rows.reduce((n:number,a:any)=>n+a.quantity,0),value:rows.reduce((n:number,a:any)=>n+a.total_value,0),purchases:(purchases||[]).length}});
}
export async function POST(req:Request){
 if(!(await isAdmin()))return NextResponse.json({error:'Admin access required.'},{status:401});
 const b=await req.json().catch(()=>({}));const name=typeof b.name==='string'?b.name.trim().slice(0,100):'';const description=typeof b.description==='string'?b.description.trim().slice(0,300):'';const quantity=Number(b.quantity),unitPrice=Number(b.unit_price);const date=typeof b.purchase_date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(b.purchase_date)?b.purchase_date:'';
 if(name.length<2||!Number.isSafeInteger(quantity)||quantity<=0||!Number.isSafeInteger(unitPrice)||unitPrice<=0||!date||quantity*unitPrice>Number.MAX_SAFE_INTEGER)return NextResponse.json({error:'Enter a product name, valid quantity, unit price, and purchase date.'},{status:400});
 const client=db();const found=await client.from('round_assets').select('id,name,description').eq('name',name).eq('description',description).maybeSingle();if(found.error)return NextResponse.json({error:found.error.message},{status:500});
 let asset=found.data;if(!asset){const created=await client.from('round_assets').insert({name,description}).select('id,name,description').single();if(created.error)return NextResponse.json({error:created.error.message},{status:500});asset=created.data;}
 const purchase=await client.from('round_asset_purchases').insert({asset_id:asset.id,quantity,unit_price:unitPrice,purchase_date:date,notes:typeof b.notes==='string'?b.notes.trim().slice(0,300):''}).select().single();if(purchase.error)return NextResponse.json({error:purchase.error.message},{status:500});
 const expense=await client.from('general_financial_transactions').insert({transaction_type:'expense',category:'Asset Purchase',description:`${name}${description?` — ${description}`:''} (${quantity} pcs)`,amount:quantity*unitPrice,transaction_date:date,source_type:'asset_purchase',source_id:purchase.data.id}).select().single();
 if(expense.error){await client.from('round_asset_purchases').delete().eq('id',purchase.data.id);return NextResponse.json({error:`Could not post purchase to General Financial: ${expense.error.message}`},{status:500});}
 return NextResponse.json({asset,purchase,financial_transaction:expense.data},{status:201});
}
