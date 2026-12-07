import { NextResponse } from 'next/server';
import { setAdminCookie, validPin, clearAdminCookie, isAdmin } from '@/lib/admin';

export async function GET() {
  const authenticated = await isAdmin();
  return NextResponse.json({ authenticated });
}
export async function POST(req: Request) {
  const { pin } = await req.json().catch(() => ({}));
  if (typeof pin !== 'string' || !validPin(pin)) return NextResponse.json({ error: 'PIN tidak sesuai.' }, { status: 401 });
  await setAdminCookie();
  return NextResponse.json({ ok: true });
}
export async function DELETE() { await clearAdminCookie(); return NextResponse.json({ ok: true }); }
