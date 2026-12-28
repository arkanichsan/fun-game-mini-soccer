import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/supabase';
import { getEventLifecycle } from '@/lib/event-status';

const TEAMS = ['Tim Merah', 'Tim Biru', 'Tim Hitam', 'Tim Putih'];
const CATEGORIES = ['champion', 'top_scorer', 'top_assist', 'top_defender', 'top_goalkeeper'];
const TEAM_ALIASES: Record<string, string> = {
  'tim merah': 'Tim Merah', 'red team': 'Tim Merah',
  'tim biru': 'Tim Biru', 'blue team': 'Tim Biru',
  'tim hitam': 'Tim Hitam', 'black team': 'Tim Hitam',
  'tim putih': 'Tim Putih', 'white team': 'Tim Putih',
};
const normalizeTeam = (value: unknown) => {
  const key = String(value ?? '').trim().toLocaleLowerCase('en-US').replace(/\s+/g, ' ');
  return TEAM_ALIASES[key] || String(value ?? '').trim();
};
type Params = { params: Promise<{ id: string }> };

function aggregate(rows: any[]) {
  const map = new Map<string, any>();
  for (const row of rows) {
    const key = String(row.player_name || '').trim().toLocaleLowerCase('id-ID').replace(/\s+/g, ' ');
    if (!key) continue;
    const current = map.get(key) || { player_name: String(row.player_name).trim(), photo_url: row.photo_url || null, goals: 0, assists: 0 };
    current.goals += Number(row.goals) || 0;
    current.assists += Number(row.assists) || 0;
    if (!current.photo_url && row.photo_url) current.photo_url = row.photo_url;
    map.set(key, current);
  }
  return [...map.values()];
}

export async function GET(_: Request, { params }: Params) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { id } = await params;
  const supabase = db();
  const [{ data: event, error: eventError }, { data: matches, error: matchError }, { data: awards, error: awardError }, { data: playerStats, error: statsError }, { data: recap, error: recapError }, { data: participants, error: participantsError }, { data: publishedEvents, error: publishedError }] = await Promise.all([
    supabase.from('events').select('id,title,event_date,venue_name,lifecycle_status,status').eq('id', id).single(),
    supabase.from('event_matches').select('*').eq('event_id', id).order('match_order'),
    supabase.from('event_awards').select('*').eq('event_id', id),
    supabase.from('event_player_stats').select('*').eq('event_id', id).order('player_name'),
    supabase.from('event_recaps').select('*').eq('event_id', id).maybeSingle(),
    supabase.from('participants').select('id,name,role,paid').eq('event_id', id).eq('paid', true).order('created_at'),
    supabase.from('event_recaps').select('event_id').eq('is_published', true),
  ]);
  const error = eventError || matchError || awardError || statsError || recapError || participantsError || publishedError;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
  const eventIds = (publishedEvents || []).map((item: any) => item.event_id);
  let allStats: any[] = [];
  if (eventIds.length) {
    const { data, error: allStatsError } = await supabase.from('event_player_stats').select('player_name,photo_url,goals,assists').in('event_id', eventIds);
    if (allStatsError) return NextResponse.json({ error: allStatsError.message }, { status: 500 });
    allStats = data || [];
  }
  const allTimePlayers = aggregate(allStats).sort((a, b) => b.goals - a.goals || a.player_name.localeCompare(b.player_name));
  const allTimeAssist = [...allTimePlayers].sort((a, b) => b.assists - a.assists || a.player_name.localeCompare(b.player_name));
  return NextResponse.json({
    event, matches: matches || [], awards: awards || [], playerStats: playerStats || [],
    participants: participants || [], recap: recap || { is_published: false },
    allTime: { topScorers: allTimePlayers.filter((p) => p.goals > 0), topAssists: allTimeAssist.filter((p) => p.assists > 0) },
  });
}

export async function PUT(req: Request, { params }: Params) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Akses admin diperlukan.' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.matches) || !Array.isArray(body.awards) || !Array.isArray(body.playerStats)) return NextResponse.json({ error: 'Invalid event results data.' }, { status: 400 });

  const matches = body.matches.map((item: any, index: number) => ({ event_id: id, team_a: normalizeTeam(item.team_a), team_b: normalizeTeam(item.team_b), score_a: Number(item.score_a), score_b: Number(item.score_b), match_order: index }));
  const invalidIndex = matches.findIndex((m: any) => !TEAMS.includes(m.team_a) || !TEAMS.includes(m.team_b) || m.team_a === m.team_b || !Number.isInteger(m.score_a) || !Number.isInteger(m.score_b) || m.score_a < 0 || m.score_b < 0);
  if (invalidIndex >= 0) {
    const invalidMatch = matches[invalidIndex];
    const rawMatch = body.matches[invalidIndex] || {};
    return NextResponse.json({
      error: `Match ${invalidIndex + 1} is invalid. Diagnostic details are included below.`,
      details: {
        raw_team_a: rawMatch.team_a, raw_team_b: rawMatch.team_b,
        normalized_team_a: invalidMatch.team_a, normalized_team_b: invalidMatch.team_b,
        raw_score_a: rawMatch.score_a, raw_score_b: rawMatch.score_b,
        parsed_score_a: invalidMatch.score_a, parsed_score_b: invalidMatch.score_b,
        failed_checks: {
          team_a_not_allowed: !TEAMS.includes(invalidMatch.team_a),
          team_b_not_allowed: !TEAMS.includes(invalidMatch.team_b),
          duplicate_teams: invalidMatch.team_a === invalidMatch.team_b,
          score_a_not_integer: !Number.isInteger(invalidMatch.score_a),
          score_b_not_integer: !Number.isInteger(invalidMatch.score_b),
          score_a_negative: invalidMatch.score_a < 0,
          score_b_negative: invalidMatch.score_b < 0
        },
        allowed_teams: TEAMS
      }
    }, { status: 400 });
  }

  const playerStats = body.playerStats.filter((item: any) => String(item.player_name || '').trim()).map((item: any) => ({ event_id: id, player_name: String(item.player_name).trim().replace(/\s+/g, ' '), photo_url: typeof item.photo_url === 'string' && item.photo_url.trim() ? item.photo_url.trim() : null, goals: Number(item.goals || 0), assists: Number(item.assists || 0), saves: Number(item.saves || 0), updated_at: new Date().toISOString() }));
  if (playerStats.some((s: any) => !Number.isInteger(s.goals) || !Number.isInteger(s.assists) || !Number.isInteger(s.saves) || s.goals < 0 || s.assists < 0 || s.saves < 0)) return NextResponse.json({ error: 'Goals, assists, and saves must be zero or greater.' }, { status: 400 });
  const duplicateNames = new Set<string>();
  for (const stat of playerStats) {
    const key = stat.player_name.toLocaleLowerCase('id-ID');
    if (duplicateNames.has(key)) return NextResponse.json({ error: `Duplicate player name: ${stat.player_name}. Please check the names before saving.` }, { status: 400 });
    duplicateNames.add(key);
  }

  const supabase = db();
  const [{ data: currentRecap, error: recapReadError }, { data: event, error: eventReadError }] = await Promise.all([
    supabase.from('event_recaps').select('is_published').eq('event_id', id).maybeSingle(),
    supabase.from('events').select('id,event_date,start_time,end_time,lifecycle_status').eq('id', id).single(),
  ]);
  if (recapReadError || eventReadError) return NextResponse.json({ error: recapReadError?.message || eventReadError?.message }, { status: 500 });
  if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
  const isPublished = typeof body.isPublished === 'boolean' ? body.isPublished : !!currentRecap?.is_published;
  if (isPublished && !currentRecap?.is_published && getEventLifecycle(event) !== 'completed') return NextResponse.json({ error: 'Results can only be published after the event has ended.' }, { status: 400 });

  const defenderAward = body.awards.find((item: any) => item.category === 'top_defender' && String(item.winner_name || '').trim());
  if (defenderAward && (!/^[0-9]+$/.test(String(defenderAward.winner_stat ?? '').trim()))) return NextResponse.json({ error: 'Top Defender requires a valid total tackles value (zero or greater).' }, { status: 400 });
  const awards = body.awards.filter((item: any) => CATEGORIES.includes(item.category) && String(item.winner_name || '').trim()).map((item: any) => ({ event_id: id, category: item.category, winner_name: String(item.winner_name).trim(), photo_url: typeof item.photo_url === 'string' && item.photo_url.trim() ? item.photo_url.trim() : null, winner_stat: typeof item.winner_stat === 'string' && item.winner_stat.trim() ? item.winner_stat.trim() : null, updated_at: new Date().toISOString() }));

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
