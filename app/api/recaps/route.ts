import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

function standings(matches: any[]) {
  const teams = ['Tim Merah', 'Tim Biru', 'Tim Hitam', 'Tim Putih'].map((name) => ({ team: name, gf: 0, ga: 0, gd: 0, points: 0, played: 0, wins: 0, draws: 0, losses: 0 }));
  for (const match of matches) {
    const a = teams.find((team) => team.team === match.team_a); const b = teams.find((team) => team.team === match.team_b);
    if (!a || !b) continue;
    const sa = Number(match.score_a) || 0; const sb = Number(match.score_b) || 0;
    a.played++; b.played++; a.gf += sa; a.ga += sb; b.gf += sb; b.ga += sa;
    if (sa > sb) { a.points += 3; a.wins++; b.losses++; } else if (sa < sb) { b.points += 3; b.wins++; a.losses++; } else { a.points++; b.points++; a.draws++; b.draws++; }
  }
  return teams.map((team) => ({ ...team, gd: team.gf - team.ga })).sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf || a.team.localeCompare(b.team));
}

export async function GET() {
  const supabase = db();
  const { data: publishedRows, error: recapError } = await supabase.from('event_recaps').select('event_id,published_at,events(id,title,event_date,venue_name,photo_documentation_url,video_documentation_url)').eq('is_published', true);
  if (recapError) return NextResponse.json({ error: recapError.message }, { status: 500 });
  const published = [...(publishedRows || [])].sort((a: any, b: any) => String(b.events?.event_date || '').localeCompare(String(a.events?.event_date || '')));
  const { data: allPublished, error: allError } = await supabase.from('event_recaps').select('event_id').eq('is_published', true);
  if (allError) return NextResponse.json({ error: allError.message }, { status: 500 });
  const eventIds = (allPublished || []).map((item: any) => item.event_id);
  let allStats: any[] = [];
  if (eventIds.length) { const { data, error } = await supabase.from('event_player_stats').select('player_name,photo_url,goals,assists,event_id').in('event_id', eventIds); if (error) return NextResponse.json({ error: error.message }, { status: 500 }); allStats = data || []; }
  const totals = new Map<string, any>();
  for (const stat of allStats) {
    const key = String(stat.player_name).trim().toLocaleLowerCase('id-ID').replace(/\s+/g, ' ');
    const existing = totals.get(key) || { player_name: stat.player_name, photo_url: stat.photo_url, goals: 0, assists: 0 };
    existing.goals += Number(stat.goals) || 0; existing.assists += Number(stat.assists) || 0; if (stat.photo_url) existing.photo_url = stat.photo_url; totals.set(key, existing);
  }
  const players = Array.from(totals.values());
  const topScorer = [...players].filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals || a.player_name.localeCompare(b.player_name, 'id', { sensitivity: 'base' }))[0] || null;
  const topAssist = [...players].filter((p) => p.assists > 0).sort((a, b) => b.assists - a.assists || a.player_name.localeCompare(b.player_name, 'id', { sensitivity: 'base' }))[0] || null;
  const { data: leaderPhotos, error: leaderPhotoError } = await supabase.from('all_time_leader_photos').select('leader_type,player_name,photo_url');
  if (leaderPhotoError && leaderPhotoError.code !== '42P01') return NextResponse.json({ error: leaderPhotoError.message }, { status: 500 });
  if (!leaderPhotoError) {
    for (const [leader, type] of [[topScorer, 'top_scorer'], [topAssist, 'top_assist']] as const) {
      if (!leader) continue;
      const saved = (leaderPhotos || []).find((photo: any) => photo.leader_type === type && String(photo.player_name).trim().toLocaleLowerCase('id-ID').replace(/\\s+/g, ' ') === leader.player_name.trim().toLocaleLowerCase('id-ID').replace(/\\s+/g, ' '));
      leader.photo_url = saved?.photo_url || null;
    }
  } else {
    // Keep the existing homepage functional until the one-time SQL migration is applied.
    const { data: oldAwards } = await supabase.from('event_awards').select('category,winner_name,photo_url').in('event_id', eventIds);
    for (const [leader, type] of [[topScorer, 'top_scorer'], [topAssist, 'top_assist']] as const) {
      if (!leader) continue;
      const oldPhoto = (oldAwards || []).find((award: any) => award.category === type && String(award.winner_name).trim().toLocaleLowerCase('id-ID') === leader.player_name.trim().toLocaleLowerCase('id-ID'))?.photo_url;
      leader.photo_url = oldPhoto || null;
    }
  }
  const topScorers = [...players].filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals || a.player_name.localeCompare(b.player_name, 'id', { sensitivity: 'base' })).slice(0, 5);
  const topAssists = [...players].filter((p) => p.assists > 0).sort((a, b) => b.assists - a.assists || a.player_name.localeCompare(b.player_name, 'id', { sensitivity: 'base' })).slice(0, 5);
  const allTime = { topScorer, topAssist, topScorers, topAssists };
  if (!published?.length) return NextResponse.json({ recap: null, allTime }, { headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' } });
  const eventId = published[0].event_id;
  const [{ data: matches, error: matchesError }, { data: awards, error: awardsError }, { data: eventStats, error: eventStatsError }] = await Promise.all([supabase.from('event_matches').select('*').eq('event_id', eventId).order('match_order'), supabase.from('event_awards').select('*').eq('event_id', eventId), supabase.from('event_player_stats').select('player_name,photo_url,goals,assists').eq('event_id', eventId)]);
  if (matchesError || awardsError || eventStatsError) return NextResponse.json({ error: matchesError?.message || awardsError?.message || eventStatsError?.message }, { status: 500 });
  const currentStats = eventStats || [];
  const tiedLeaders = (field: 'goals' | 'assists') => {
    const maximum = currentStats.reduce((value: number, player: any) => Math.max(value, Number(player[field]) || 0), 0);
    return maximum > 0 ? currentStats.filter((player: any) => (Number(player[field]) || 0) === maximum).sort((x: any, y: any) => String(x.player_name).localeCompare(String(y.player_name), 'id', { sensitivity: 'base' })).map((player: any) => ({ player_name: player.player_name, photo_url: player.photo_url || null, value: maximum })) : [];
  };
  const eventLeaders = { top_scorer: tiedLeaders('goals'), top_assist: tiedLeaders('assists') };
  return NextResponse.json({ recap: { event: published[0].events, matches: matches || [], awards: awards || [], eventLeaders, standings: standings(matches || []) }, allTime }, { headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' } });
}
