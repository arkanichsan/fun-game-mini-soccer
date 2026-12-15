import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const supabase = db();

  // Fetch event rows independently. Embedded one-to-many joins can behave
  // inconsistently when a newly-created event has no related rows yet.
  const { data: events, error } = await supabase
    .from('events')
    .select('*')
    .order('event_date', { ascending: false })
    .limit(500);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const ids = (events || []).map((event: any) => event.id);
  if (!ids.length) {
    return NextResponse.json([], {
      headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' },
    });
  }

  const [{ data: participants, error: participantsError }, { data: waiting, error: waitingError }] = await Promise.all([
    supabase.from('participants').select('id,event_id,role,paid').in('event_id', ids),
    supabase.from('event_waiting_list').select('id,event_id').in('event_id', ids),
  ]);

  if (participantsError) return NextResponse.json({ error: participantsError.message }, { status: 500 });
  if (waitingError) return NextResponse.json({ error: waitingError.message }, { status: 500 });

  const result = (events || []).map((event: any) => {
    const eventParticipants = (participants || []).filter((person: any) => person.event_id === event.id);
    const eventWaiting = (waiting || []).filter((person: any) => person.event_id === event.id);
    return {
      ...event,
      participant_count: eventParticipants.length,
      waiting_count: eventWaiting.length,
      player_count: eventParticipants.filter((person: any) => (person.role || 'player') === 'player').length,
      goalkeeper_count: eventParticipants.filter((person: any) => person.role === 'goalkeeper').length,
      paid_player_count: eventParticipants.filter((person: any) => (person.role || 'player') === 'player' && person.paid === true).length,
      paid_goalkeeper_count: eventParticipants.filter((person: any) => person.role === 'goalkeeper' && person.paid === true).length,
    };
  });

  return NextResponse.json(result, {
    headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' },
  });
}
