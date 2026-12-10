import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';
import { getEventLifecycle } from '@/lib/event-status';

const TEAMS = ['Tim Merah', 'Tim Biru', 'Tim Hitam', 'Tim Putih'];
const CATEGORIES = ['champion', 'top_scorer', 'top_assist', 'top_goalkeeper'];
type Params = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Params) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { id } = await params;
  const supabase = db();
  const [{ data: event, error: eventError }, { data: matches, error: matchError }, { data: awards, error: awardError }, { data: playerStats, error: statsError }, { data: recap, error: recapError }] = await Promise.all([
    supabase.from('events').select('id,title,event_date,venue_name,lifecycle_status,status').eq('id', id).single(),
    supabase.from('event_matches').select('*').eq('event_id', id).order('match_order'),
    supabase.from('event_awards').select('*').eq('event_id', id),
    supabase.from('event_player_stats').select('*').eq('event_id', id).order('player_name'),
    supabase.from('event_recaps').select('*').eq('event_id', id).maybeSingle(),
  ]);
  const error = eventError || matchError || awardError || statsError || recapError;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!event) return NextResponse.json({ error: 'Event tidak ditemukan.' }, { status: 404 });
  return NextResponse.json({ event, matches: matches || [], awards: awards || [], playerStats: playerStats || [], recap: recap || { is_published: false } });
}

export async function PUT(req: Request, { params }: Params) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.matches) || !Array.isArray(body.awards) || !Array.isArray(body.playerStats)) return NextResponse.json({ error: 'Format data hasil event tidak valid.' }, { status: 400 });

  const matches = body.matches.map((item: any, index: number) => ({ event_id: id, team_a: String(item.team_a || ''), team_b: String(item.team_b || ''), score_a: Number(item.score_a), score_b: Number(item.score_b), match_order: index }));
  if (matches.some((m: any) => !TEAMS.includes(m.team_a) || !TEAMS.includes(m.team_b) || m.team_a === m.team_b || !Number.isInteger(m.score_a) || !Number.isInteger(m.score_b) || m.score_a < 0 || m.score_b < 0)) return NextResponse.json({ error: 'Periksa pilihan tim dan skor setiap pertandingan.' }, { status: 400 });

  const awards = body.awards.filter((item: any) => CATEGORIES.includes(item.category) && String(item.winner_name || '').trim()).map((item: any) => ({ event_id: id, category: item.category, winner_name: String(item.winner_name).trim(), photo_url: typeof item.photo_url === 'string' && item.photo_url.trim() ? item.photo_url.trim() : null, original_photo_url: typeof item.original_photo_url === 'string' && item.original_photo_url.trim() ? item.original_photo_url.trim() : null, winner_stat: typeof item.winner_stat === 'string' && item.winner_stat.trim() ? item.winner_stat.trim() : null, updated_at: new Date().toISOString() }));
  const playerStats = body.playerStats.filter((item: any) => String(item.player_name || '').trim()).map((item: any) => ({ event_id: id, player_name: String(item.player_name).trim(), photo_url: typeof item.photo_url === 'string' && item.photo_url.trim() ? item.photo_url.trim() : null, goals: Number(item.goals || 0), assists: Number(item.assists || 0), updated_at: new Date().toISOString() }));
  if (playerStats.some((s: any) => !Number.isInteger(s.goals) || !Number.isInteger(s.assists) || s.goals < 0 || s.assists < 0)) return NextResponse.json({ error: 'Jumlah gol dan assist harus berupa angka nol atau lebih.' }, { status: 400 });

  const supabase = db();
  const [{ data: currentRecap, error: recapReadError }, { data: event, error: eventReadError }] = await Promise.all([
    supabase.from('event_recaps').select('is_published').eq('event_id', id).maybeSingle(),
    supabase.from('events').select('id,event_date,start_time,end_time,lifecycle_status').eq('id', id).single(),
  ]);
  if (recapReadError || eventReadError) return NextResponse.json({ error: recapReadError?.message || eventReadError?.message }, { status: 500 });
  if (!event) return NextResponse.json({ error: 'Event tidak ditemukan.' }, { status: 404 });
  const isPublished = typeof body.isPublished === 'boolean' ? body.isPublished : !!currentRecap?.is_published;
  if (isPublished && !currentRecap?.is_published && getEventLifecycle(event) !== 'completed') return NextResponse.json({ error: 'Hasil hanya bisa dipublikasikan setelah event selesai.' }, { status: 400 });

  const { error: deleteMatchesError } = await supabase.from('event_matches').delete().eq('event_id', id);
  if (deleteMatchesError) return NextResponse.json({ error: deleteMatchesError.message }, { status: 500 });
  if (matches.length) { const { error } = await supabase.from('event_matches').insert(matches); if (error) return NextResponse.json({ error: error.message }, { status: 500 }); }

  const { error: deleteStatsError } = await supabase.from('event_player_stats').delete().eq('event_id', id);
  if (deleteStatsError) return NextResponse.json({ error: deleteStatsError.message }, { status: 500 });
  if (playerStats.length) { const { error } = await supabase.from('event_player_stats').insert(playerStats); if (error) return NextResponse.json({ error: error.message }, { status: 500 }); }

  const { error: deleteAwardsError } = await supabase.from('event_awards').delete().eq('event_id', id);
  if (deleteAwardsError) return NextResponse.json({ error: deleteAwardsError.message }, { status: 500 });
  if (awards.length) { const { error } = await supabase.from('event_awards').insert(awards); if (error) return NextResponse.json({ error: error.message }, { status: 500 }); }

  const { error: recapError } = await supabase.from('event_recaps').upsert({ event_id: id, is_published: isPublished, published_at: isPublished ? new Date().toISOString() : null, updated_at: new Date().toISOString() }, { onConflict: 'event_id' });
  if (recapError) return NextResponse.json({ error: recapError.message }, { status: 500 });
  return NextResponse.json({ ok: true, isPublished });
}
