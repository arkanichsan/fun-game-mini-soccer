import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
export const dynamic = 'force-dynamic';
export async function GET() {
  const { data, error } = await db().from('events').select('id,slug,title,event_date,start_time,end_time,venue_name,venue_address,maps_url,facilities,capacity,fee,status,description').eq('status','open').order('event_date',{ascending:true});
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
