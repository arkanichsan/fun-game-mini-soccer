import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'crypto';

const COOKIE = 'fg_admin';
const ADMIN_SESSION_TTL_SECONDS = 60 * 60;
function signature() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error('ADMIN_SESSION_SECRET is missing.');
  return createHmac('sha256', secret).update('fun-game-admin-session').digest('hex');
}
export function validPin(pin: string) {
  const expected = process.env.ADMIN_PIN || '';
  if (!/^\d{6}$/.test(expected) || !/^\d{6}$/.test(pin)) return false;
  const a = Buffer.from(pin); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function setAdminCookie() {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE, signature(), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: ADMIN_SESSION_TTL_SECONDS });
}
export async function isAdmin() {
  const cookieStore = await cookies();
  const value = cookieStore.get(COOKIE)?.value || '';
  const expected = signature();
  const a = Buffer.from(value); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function clearAdminCookie() { const cookieStore = await cookies(); cookieStore.delete(COOKIE); }
