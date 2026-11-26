-- Jalankan SEKALI di Supabase SQL Editor untuk database yang sudah ada.
alter table public.events
  add column if not exists player_capacity integer not null default 32 check (player_capacity >= 0),
  add column if not exists goalkeeper_capacity integer not null default 0 check (goalkeeper_capacity >= 0);

-- Sinkronkan event lama: seluruh kuota lama tetap menjadi kuota pemain.
update public.events
set player_capacity = capacity,
    goalkeeper_capacity = 0
where player_capacity = 32 and goalkeeper_capacity = 0 and capacity <> 32;

alter table public.participants
  add column if not exists role text not null default 'player'
  check (role in ('player','goalkeeper'));

-- Pastikan total capacity mengikuti jumlah dua kategori untuk event berikutnya.
