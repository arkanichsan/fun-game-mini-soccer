
import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

type Params = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: Request, { params }: Params) {
  if (!(await isAdmin())) {
    return NextResponse.json(
      { error: 'Akses admin diperlukan.' },
      { status: 401 }
    );
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);

  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { error: 'Data perubahan tidak valid.' },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = {};

  if ('title' in body) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return NextResponse.json({ error: 'Nama event tidak valid.' }, { status: 400 });
    }
    updates.title = body.title.trim();
  }

  if ('slug' in body) {
    if (typeof body.slug !== 'string' || !body.slug.trim()) {
      return NextResponse.json({ error: 'Slug tidak valid.' }, { status: 400 });
    }
    updates.slug = body.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
  }

  if ('event_date' in body) updates.event_date = body.event_date;
  if ('start_time' in body) updates.start_time = body.start_time;
  if ('end_time' in body) updates.end_time = body.end_time || null;

  if ('venue_name' in body) {
    if (typeof body.venue_name !== 'string' || !body.venue_name.trim()) {
      return NextResponse.json({ error: 'Nama venue tidak valid.' }, { status: 400 });
    }
    updates.venue_name = body.venue_name.trim();
  }

  if ('venue_address' in body) {
    if (typeof body.venue_address !== 'string' || !body.venue_address.trim()) {
      return NextResponse.json({ error: 'Alamat venue tidak valid.' }, { status: 400 });
    }
    updates.venue_address = body.venue_address.trim();
  }

  if ('maps_url' in body) updates.maps_url = body.maps_url || null;
  if ('event_images' in body) {
    if (!Array.isArray(body.event_images) || body.event_images.length > 3 || body.event_images.some((url: unknown) => typeof url !== 'string')) return NextResponse.json({ error: 'Maksimal 3 foto event.' }, { status: 400 });
    updates.event_images = body.event_images;
  }
  if ('poster_image_url' in body) {
    const value = body.poster_image_url;
    if (value !== null && value !== '' && (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim()))) return NextResponse.json({ error: 'Poster harus berupa URL HTTP/HTTPS.' }, { status: 400 });
    updates.poster_image_url = typeof value === 'string' && value.trim() ? value.trim() : null;
  }
  if ('fee' in body) updates.fee = body.fee || null;
  for (const field of ['photo_documentation_url', 'video_documentation_url'] as const) {
    if (field in body) {
      const value = body[field];
      if (value !== null && value !== '' && (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim()))) {
        return NextResponse.json({ error: 'Link dokumentasi harus berupa URL HTTP/HTTPS.' }, { status: 400 });
      }
      updates[field] = typeof value === 'string' && value.trim() ? value.trim() : null;
    }
  }
  if ('description' in body) updates.description = body.description || null;

  if ('lifecycle_status' in body) {
    if (body.lifecycle_status !== 'scheduled' && body.lifecycle_status !== 'cancelled') return NextResponse.json({ error: 'Lifecycle status tidak valid.' }, { status: 400 });
    updates.lifecycle_status = body.lifecycle_status;
  }

  if ('status' in body) {
    if (body.status !== 'open' && body.status !== 'closed') {
      return NextResponse.json({ error: 'Status event tidak valid.' }, { status: 400 });
    }
    updates.status = body.status;
  }

  if ('facilities' in body) {
    if (!Array.isArray(body.facilities)) {
      return NextResponse.json({ error: 'Format fasilitas tidak valid.' }, { status: 400 });
    }
    updates.facilities = body.facilities
      .filter((item: unknown) => typeof item === 'string')
      .slice(0, 20);
  }

  if ('player_capacity' in body || 'goalkeeper_capacity' in body) {
    const { data: current, error: fetchError } = await db()
      .from('events')
      .select('player_capacity, goalkeeper_capacity')
      .eq('id', id)
      .single();

    if (fetchError || !current) {
      return NextResponse.json({ error: 'Event tidak ditemukan.' }, { status: 404 });
    }

    const playerCapacity = Number(
      body.player_capacity ?? current.player_capacity ?? 0
    );
    const goalkeeperCapacity = Number(
      body.goalkeeper_capacity ?? current.goalkeeper_capacity ?? 0
    );

    if (
      !Number.isInteger(playerCapacity) ||
      !Number.isInteger(goalkeeperCapacity) ||
      playerCapacity < 0 ||
      goalkeeperCapacity < 0 ||
      playerCapacity + goalkeeperCapacity < 1
    ) {
      return NextResponse.json({ error: 'Kuota pemain dan kiper tidak valid.' }, { status: 400 });
    }

    updates.player_capacity = playerCapacity;
    updates.goalkeeper_capacity = goalkeeperCapacity;
    updates.capacity = playerCapacity + goalkeeperCapacity;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: 'Tidak ada perubahan yang dikirim.' },
      { status: 400 }
    );
  }

  const { data, error } = await db()
    .from('events')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, event: data });
}


export async function DELETE(_: Request, { params }: Params) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  }

  const { id } = await params;
  const { error } = await db().from('events').delete().eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
