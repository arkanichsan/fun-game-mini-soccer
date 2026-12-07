import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  // Return both upcoming and past events. The directory separates them by date on the client.
  const { data, error } = await db()
    .from('events')
    .select('id,slug,title,event_date,start_time,end_time,venue_name,venue_address,maps_url,facilities,event_images,photo_documentation_url,video_documentation_url,capacity,player_capacity,goalkeeper_capacity,fee,status,description,participants(id,role),event_waiting_list(id)')
    .order('event_date', { ascending: false })
    .limit(500);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const events = (data || []).map((event: any) => ({
    ...event,
    participant_count: event.participants?.length || 0,
    waiting_count: event.event_waiting_list?.length || 0,
    player_count: event.participants?.filter((p: any) => (p.role || 'player') === 'player').length || 0,
    goalkeeper_count: event.participants?.filter((p: any) => p.role === 'goalkeeper').length || 0,
  }));

  return NextResponse.json(events, { headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' } });
}
