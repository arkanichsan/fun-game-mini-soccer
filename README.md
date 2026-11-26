# Fun Game Mini Soccer

A Next.js app for one-link-per-event registration. Public users can register and view participants; admins can create events and manage participant records through protected server routes.

## Stack
- Next.js 14 App Router
- Supabase Postgres (server-side service role only)
- Vercel hosting

## Setup
1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase/schema.sql`.
3. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side secret; never use a `NEXT_PUBLIC_` prefix)
   - `ADMIN_PIN` (exactly 6 digits)
   - `ADMIN_SESSION_SECRET` (long random secret)
4. Run `npm install` then `npm run dev`.
5. Open `/admin`, sign in with the PIN, and create an event.
6. Deploy the repository to Vercel and add the same environment variables in Project Settings → Environment Variables.

## Routes
- `/` landing page
- `/admin` admin login and event creation
- `/event/[slug]` public event registration page

## Notes before public launch
- The admin PIN is checked server-side and the session is an HTTP-only, same-site cookie.
- The service-role key is used only in server routes. Do not expose it to the browser.
- Registration checks duplicate names and capacity on the server. For very high concurrency, replace the count-then-insert check with a Postgres RPC/transaction to make capacity enforcement atomic.
- Public registration currently has no CAPTCHA or phone verification. Consider adding rate limiting/CAPTCHA before sharing widely.
- Participant list refreshes every 5 seconds.


## Upgrade: kategori Pemain dan Kiper

Untuk database Supabase yang sudah pernah dibuat, jalankan `supabase/migration-player-goalkeeper.sql` satu kali di SQL Editor. Migration ini mempertahankan peserta lama dan menandai mereka sebagai `player` (Pemain).

Untuk database baru, gunakan `supabase/schema.sql`.

Setelah mengganti source code, jalankan `npm install` lalu `npm run dev`. Admin dapat mengubah kuota event aktif melalui tombol **Ubah kuota pemain / kiper**. Total kapasitas dihitung otomatis.


## Status pembayaran peserta
Jalankan `supabase/migration-participant-payment.sql` satu kali di Supabase SQL Editor untuk menambahkan kolom `paid` (default `false`). Admin dapat mengubah status bayar per peserta; statusnya tampil di halaman publik.
