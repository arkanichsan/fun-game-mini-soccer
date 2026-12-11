import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { getEventLifecycle } from '@/lib/event-status';

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  const role = body.role === 'goalkeeper' ? 'goalkeeper' : body.role === 'player' ? 'player' : '';
  if (name.length < 2 || name.length > 50) return NextResponse.json({ error: 'Nama harus 2–50 karakter.' }, { status: 400 });
  if (!role) return NextResponse.json({ error: 'Select the Player or Goalkeeper position.' }, { status: 400 });

  const client = db();
  const { data: event } = await client.from('events').select('id,player_capacity,goalkeeper_capacity,status,event_date,start_time,end_time,lifecycle_status').eq('slug', slug).single();
  if (!event || event.status !== 'open' || getEventLifecycle(event) !== 'upcoming') return NextResponse.json({ error: 'Registration for this event is closed.' }, { status: 400 });

  const [{ data: existing, error: readError }, { data: waiting, error: waitingError }] = await Promise.all([
    client.from('participants').select('id,name,role').eq('event_id', event.id),
    client.from('event_waiting_list').select('id,name').eq('event_id', event.id),
  ]);
  if (readError || waitingError) return NextResponse.json({ error: readError?.message || waitingError?.message }, { status: 500 });
  const normalized = name.toLocaleLowerCase('id-ID');
  if ((existing || []).some(p => p.name.toLocaleLowerCase('id-ID') === normalized) ||
      (waiting || []).some(p => p.name.toLocaleLowerCase('id-ID') === normalized)) {
    return NextResponse.json({ error: 'This name is already registered.' }, { status: 409 });
  }

  const roleCount = (existing || []).filter(p => (p.role || 'player') === role).length;
  const limit = role === 'goalkeeper' ? event.goalkeeper_capacity : event.player_capacity;

  if (roleCount >= limit) {
    const { data, error } = await client.from('event_waiting_list')
      .insert({ event_id: event.id, name, role, paid: false })
      .select('id,name,role,paid,created_at')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ...data, waiting_list: true, message: 'This position is full. You have been added to the waiting list.' }, { status: 201 });
  }

  const { data, error } = await client.from('participants')
    .insert({ event_id: event.id, name, role, paid: false })
    .select('id,name,role,paid,created_at')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ...data, waiting_list: false, message: 'You have been added to the participant list.' }, { status: 201 });
}
