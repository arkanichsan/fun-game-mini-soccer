-- Jalankan SEKALI di Supabase SQL Editor untuk menambahkan status pembayaran.
alter table public.participants
  add column if not exists paid boolean not null default false;

-- Peserta yang sudah terdaftar sebelumnya otomatis berstatus Belum bayar.
