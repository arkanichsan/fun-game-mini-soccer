import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const required = ['title','slug','event_date','start_time','venue_name','venue_address'];
  if (required.some(k => typeof b[k] !== 'string' || !b[k].trim())) return NextResponse.json({ error: 'Please provide the event name, slug, date, start time, venue, and address.' }, { status: 400 });
  const player_capacity = Number(b.player_capacity ?? b.capacity ?? 32);
  const goalkeeper_capacity = Number(b.goalkeeper_capacity ?? 0);
  if (!Number.isInteger(player_capacity) || !Number.isInteger(goalkeeper_capacity) || player_capacity < 0 || goalkeeper_capacity < 0 || player_capacity + goalkeeper_capacity < 1) return NextResponse.json({ error: 'Invalid player or goalkeeper capacity.' }, { status: 400 });
  const facilities = Array.isArray(b.facilities) ? b.facilities.filter((x: unknown) => typeof x === 'string').slice(0,20) : [];
  const posterImageUrl = typeof b.poster_image_url === 'string' && b.poster_image_url.trim() ? b.poster_image_url.trim() : null;
  if (posterImageUrl && !/^https?:\/\//i.test(posterImageUrl)) return NextResponse.json({ error: 'The poster must be an HTTP/HTTPS URL.' }, { status: 400 });
  const { data, error } = await db().from('events').insert({
    title:b.title.trim(), slug:b.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g,'-'),
    event_date:b.event_date, start_time:b.start_time, end_time:b.end_time || null,
    venue_name:b.venue_name.trim(), venue_address:b.venue_address.trim(), maps_url:b.maps_url || null,
    facilities, event_images: Array.isArray(b.event_images) ? b.event_images.filter((x: unknown) => typeof x === 'string').slice(0, 3) : [], poster_image_url: posterImageUrl, photo_documentation_url: typeof b.photo_documentation_url === 'string' && b.photo_documentation_url.trim() ? b.photo_documentation_url.trim() : null, video_documentation_url: typeof b.video_documentation_url === 'string' && b.video_documentation_url.trim() ? b.video_documentation_url.trim() : null, player_capacity, goalkeeper_capacity, capacity:player_capacity+goalkeeper_capacity,
    fee:b.fee || null, description:b.description || null, status:'open', lifecycle_status:'scheduled'
  }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { data, error } = await db().from('events').select('*,participants(id,name,role,paid,paid_at,created_at),event_waiting_list(id,name,role,paid,paid_at,whatsapp,created_at)').order('created_at',{ascending:false});
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
