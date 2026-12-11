-- Simpan jumlah penyelamatan untuk statistik goalkeeper.
alter table public.event_player_stats
  add column if not exists saves integer not null default 0 check (saves >= 0);
