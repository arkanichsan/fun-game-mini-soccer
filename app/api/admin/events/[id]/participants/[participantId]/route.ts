
import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';

type RouteParams = {
  params: Promise<{
    id: string;
    participantId: string;
  }>;
};

// UPDATE PARTICIPANT
export async function PATCH(
  req: Request,
  { params }: RouteParams
) {
  try {
    const { id, participantId } = await params;

    // Check admin access
    if (!(await isAdmin())) {
      return NextResponse.json(
        { error: 'Akses admin diperlukan.' },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));

    const updates: {
      name?: string;
      paid?: boolean;
      paid_at?: string | null;
    } = {};

    // Validate name
    if ('name' in body) {
      if (
        typeof body.name !== 'string' ||
        body.name.trim().length < 2 ||
        body.name.trim().length > 50
      ) {
        return NextResponse.json(
          { error: 'Nama tidak valid.' },
          { status: 400 }
        );
      }

      updates.name = body.name.trim();
    }

    // Validate payment status
    if ('paid' in body) {
      if (typeof body.paid !== 'boolean') {
        return NextResponse.json(
          { error: 'Status pembayaran tidak valid.' },
          { status: 400 }
        );
      }

      updates.paid = body.paid;
      updates.paid_at = body.paid ? new Date().toISOString() : null;
    }

    // Check empty update
    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: 'Tidak ada perubahan yang dikirim.' },
        { status: 400 }
      );
    }

    // Update participant in Supabase
    const { data, error } = await db()
      .from('participants')
      .update(updates)
      .eq('id', participantId)
      .eq('event_id', id)
      .select('id, name, paid')
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      participant: data,
    });
  } catch (error) {
    console.error('PATCH participant error:', error);

    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memperbarui peserta.' },
      { status: 500 }
    );
  }
}

// DELETE PARTICIPANT
export async function DELETE(
  _: Request,
  { params }: RouteParams
) {
  try {
    const { id, participantId } = await params;

    // Check admin access
    if (!(await isAdmin())) {
      return NextResponse.json(
        { error: 'Akses admin diperlukan.' },
        { status: 401 }
      );
    }

    // Delete participant from Supabase
    const { error } = await db()
      .from('participants')
      .delete()
      .eq('id', participantId)
      .eq('event_id', id);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE participant error:', error);

    return NextResponse.json(
      { error: 'Terjadi kesalahan saat menghapus peserta.' },
      { status: 500 }
    );
  }
}
