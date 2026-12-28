'use client';

import { useEffect, useMemo, useState } from 'react';
import AppIcon from '@/lib/AppIcon';
import ImageCropper from './ImageCropper';

type EventOption = { id: string; title: string; event_date?: string; venue_name?: string };
type Match = { team_a: string; team_b: string; score_a: number; score_b: number };
type Award = { category: string; winner_name: string; photo_url: string; winner_stat: string };
type PlayerStat = { participant_id?: string; player_name: string; photo_url: string; goals: number; assists: number; saves: number; role?: string };
type Leader = { player_name: string; photo_url: string | null; goals: number; assists: number };
const TEAMS = ['Tim Merah', 'Tim Biru', 'Tim Hitam', 'Tim Putih'];
const TEAM_LABELS: Record<string, string> = { 'Tim Merah': 'Red Team', 'Tim Biru': 'Blue Team', 'Tim Hitam': 'Black Team', 'Tim Putih': 'White Team' };
const AWARDS = [
  { category: 'champion', label: 'Champion', hint: 'A team photo and the name of the winning team.' },
  { category: 'top_defender', label: 'Top Defender', hint: 'Enter the winner, upload their photo, and record total tackles.' },
  { category: 'top_goalkeeper', label: 'Top Goal Keeper', hint: 'Player photo and name. Winner is selected manually.' },
];
const emptyAward = (category: string): Award => ({ category, winner_name: '', photo_url: '', winner_stat: '' });
const keyName = (value: string) => value.trim().toLocaleLowerCase('id-ID').replace(/\s+/g, ' ');
const sortPlayerRows = (rows: PlayerStat[]) => [...rows].sort((a, b) => {
  const roleOrder = (a.role === 'goalkeeper' ? 0 : 1) - (b.role === 'goalkeeper' ? 0 : 1);
  return roleOrder || a.player_name.trim().localeCompare(b.player_name.trim(), 'id', { sensitivity: 'base' });
});

export default function ResultsAwardsPanel({ events }: { events: EventOption[] }) {
  const [eventId, setEventId] = useState('');
  const [matches, setMatches] = useState<Match[]>([]);
  const [awards, setAwards] = useState<Award[]>([...AWARDS.map((item) => emptyAward(item.category)), emptyAward('top_scorer'), emptyAward('top_assist')]);
  const [playerStats, setPlayerStats] = useState<PlayerStat[]>([]);
  const [published, setPublished] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [allTime, setAllTime] = useState<{ topScorers: Leader[]; topAssists: Leader[] }>({ topScorers: [], topAssists: [] });
  const [allTimePhotos, setAllTimePhotos] = useState<Record<string, { player_name: string; photo_url: string }>>({});
  const [crop, setCrop] = useState<{ file: File; ratio: number; title: string; target: string } | null>(null);

  useEffect(() => { if (!eventId && events.length) setEventId(events[0].id); }, [events, eventId]);
  useEffect(() => {
    fetch('/api/admin/all-time-leaders', { cache: 'no-store' }).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Failed to load foto All-Time.'); return d; }).then((d) => setAllTimePhotos(Object.fromEntries((d.photos || []).map((p: any) => [p.leader_type, { player_name: p.player_name, photo_url: p.photo_url }])))).catch((e) => setError(e instanceof Error ? e.message : 'Failed to load foto All-Time.'));
  }, []);
  useEffect(() => {
    if (!eventId) return;
    let active = true;
    setLoading(true); setError(''); setMessage(''); setSaveState('idle');
    fetch(`/api/admin/events/${eventId}/results`, { cache: 'no-store' })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Failed to load hasil event.'); return data; })
      .then((data) => {
        if (!active) return;
        setMatches((data.matches || []).map((m: any) => ({ team_a: m.team_a, team_b: m.team_b, score_a: m.score_a, score_b: m.score_b })));
        const savedStats: PlayerStat[] = data.playerStats || [];
        const byName = new Map(savedStats.map((item) => [keyName(item.player_name), item]));
        const roster: PlayerStat[] = (data.participants || []).map((person: any) => {
          const saved = byName.get(keyName(person.name));
          return { participant_id: person.id, player_name: person.name, role: person.role || 'player', photo_url: saved?.photo_url || '', goals: saved?.goals || 0, assists: saved?.assists || 0, saves: saved?.saves || 0 };
        });
        // Preserve existing historical rows if a participant was removed from the active roster.
        const rosterNames = new Set(roster.map((item) => keyName(item.player_name)));
        const legacy = savedStats.filter((item) => !rosterNames.has(keyName(item.player_name)));
        setPlayerStats(sortPlayerRows([...roster, ...legacy.map((item) => ({ ...item, saves: item.saves || 0, role: 'player' }))]));
        setAwards([...AWARDS.map((definition) => {
          const award = data.awards?.find((entry: Award) => entry.category === definition.category);
          return award ? { ...award, winner_stat: award.winner_stat || '' } : emptyAward(definition.category);
        }), ...['top_scorer', 'top_assist'].map((category) => {
          const award = data.awards?.find((entry: Award) => entry.category === category);
          return award ? { ...award, winner_stat: award.winner_stat || '' } : emptyAward(category);
        })]);
        setPublished(!!data.recap?.is_published);
        setAllTime(data.allTime || { topScorers: [], topAssists: [] });
      })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : 'Something went wrong.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [eventId]);

  const selectedEvent = events.find((item) => item.id === eventId);
  const leaders = useMemo(() => {
    const rows = TEAMS.map((team) => ({ team, gf: 0, ga: 0, gd: 0, points: 0 }));
    matches.forEach((match) => {
      const a = rows.find((row) => row.team === match.team_a); const b = rows.find((row) => row.team === match.team_b);
      if (!a || !b) return;
      a.gf += Number(match.score_a) || 0; a.ga += Number(match.score_b) || 0; b.gf += Number(match.score_b) || 0; b.ga += Number(match.score_a) || 0;
      if (match.score_a > match.score_b) a.points += 3; else if (match.score_a < match.score_b) b.points += 3; else { a.points++; b.points++; }
    });
    return rows.map((row) => ({ ...row, gd: row.gf - row.ga })).sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
  }, [matches]);
  const topScorers = useMemo(() => [...playerStats].filter((p) => p.player_name.trim() && p.goals > 0).sort((a, b) => b.goals - a.goals), [playerStats]);
  const topAssists = useMemo(() => [...playerStats].filter((p) => p.player_name.trim() && p.assists > 0).sort((a, b) => b.assists - a.assists), [playerStats]);

  function updateAward(category: string, patch: Partial<Award>) { setAwards((current) => current.map((item) => item.category === category ? { ...item, ...patch } : item)); }
  function queueCrop(file: File | undefined, ratio: number, title: string, target: string) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Format foto harus JPG, PNG, atau WebP.'); return; }
    setCrop({ file, ratio, title, target });
  }
  async function uploadCropped(target: string, file: File) {
    const form = new FormData(); form.append('files', file);
    const response = await fetch('/api/admin/event-images', { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok || !data.urls?.[0]) throw new Error(data.error || 'Photo upload failed.');
    if (target.startsWith('award:')) updateAward(target.slice(6), { photo_url: data.urls[0] });
    if (target.startsWith('player:')) {
      const playerKey = target.slice(7);
      setPlayerStats((current) => current.map((player) => keyName(player.player_name) === playerKey ? { ...player, photo_url: data.urls[0] } : player));
    }
    if (target.startsWith('alltime:')) {
      const leaderType = target.slice(8);
      const leader = leaderType === 'top_scorer' ? allTime.topScorers[0] : allTime.topAssists[0];
      if (!leader) throw new Error('No player is currently leading this category.');
      const response = await fetch('/api/admin/all-time-leaders', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ leader_type: leaderType, player_name: leader.player_name, photo_url: data.urls[0] }) });
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.error || 'Failed to save foto All-Time.');
      setAllTimePhotos((current) => ({ ...current, [leaderType]: { player_name: leader.player_name, photo_url: data.urls[0] } }));
    }
    setMessage('Photo processed and uploaded as WebP.');
  }
  async function handleCropSave(file: File) {
    if (!crop) return;
    const target = crop.target; setUploading(target); setError(''); setMessage('');
    try { await uploadCropped(target, file); setCrop(null); }
    catch (err) { setError(err instanceof Error ? err.message : 'Photo upload failed.'); }
    finally { setUploading(''); }
  }
  async function save(nextPublished = published) {
    if (!eventId) return;
    setSaving(true); setSaveState('saving'); setError(''); setMessage('');
    try {
      const autoAwards = [
        ...awards.filter((item) => item.category === 'champion' || item.category === 'top_goalkeeper' || item.category === 'top_defender'),
        ...[
          { category: 'top_scorer', rows: topScorers, stat: 'goals' as const },
          { category: 'top_assist', rows: topAssists, stat: 'assists' as const },
        ].map(({ category, rows, stat }) => {
          const existing = awards.find((item) => item.category === category) || emptyAward(category);
          const winner = rows[0];
          return { ...existing, winner_name: winner?.player_name || '', winner_stat: winner ? String(winner[stat]) : '' };
        }),
      ];
      const response = await fetch(`/api/admin/events/${eventId}/results`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matches, awards: autoAwards, playerStats, isPublished: nextPublished }),
      });
      const data = await response.json();
      if (!response.ok) {
        const diagnostic = data.details ? `\\n\\nDiagnostic: ${JSON.stringify(data.details)}` : '';
        throw new Error((data.error || 'Failed to save hasil.') + diagnostic);
      }
      setPublished(!!data.isPublished); setSaveState('success');
      setMessage(nextPublished ? 'Success. Public page data has been updated.' : 'Success. Draft saved.');
      // Refresh accumulated rankings after server confirmation.
      const refreshed = await fetch(`/api/admin/events/${eventId}/results`, { cache: 'no-store' }).then((r) => r.json());
      if (refreshed.allTime) setAllTime(refreshed.allTime);
    } catch (err) { setSaveState('error'); setError(err instanceof Error ? err.message : 'Failed to save hasil.'); }
    finally { setSaving(false); }
  }

  if (!events.length) return <section className="round-admin-panel"><h2>Results & Awards</h2><p>No events available to manage.</p></section>;
  return <section className="round-admin-panel">
    <div className="round-admin-top"><div><span className="eyebrow">ROUND COMPETITION</span><h2>Results & Awards</h2><p>Manage match scores, player statistics, and event awards.</p></div><label className="round-event-select">CHOOSE AN EVENT<select value={eventId} onChange={(e) => setEventId(e.target.value)}>{events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}</select></label></div>
    {selectedEvent && <div className="round-event-meta"><b>{selectedEvent.title}</b><span>{selectedEvent.event_date || ''}</span><span>{selectedEvent.venue_name || ''}</span><span className={published ? 'round-status published' : 'round-status'}>{published ? 'Published · changes are live' : 'Draft · not published'}</span></div>}
    {error && <p className="round-message error">{error}</p>}
    {loading ? <p className="muted">Loading event data...</p> : <>
      <div className="round-admin-grid">
        <section className="round-admin-box">
          <div className="round-box-heading"><div><AppIcon name="trophy" size={19}/><h3>Match Results</h3></div><button type="button" onClick={() => setMatches((current) => [...current, { team_a: 'Tim Merah', team_b: 'Tim Biru', score_a: 0, score_b: 0 }])}>+ Add Match</button></div>
          <p className="muted">Select two teams and enter the final score.</p>
          {matches.map((match, index) => <div className="round-match-row" key={index}><span className="round-match-number">{index + 1}</span><select value={match.team_a} onChange={(e) => setMatches((current) => current.map((item, i) => i === index ? { ...item, team_a: e.target.value } : item))}>{TEAMS.map((team) => <option key={team} value={team}>{TEAM_LABELS[team] || team}</option>)}</select><b>VS</b><select value={match.team_b} onChange={(e) => setMatches((current) => current.map((item, i) => i === index ? { ...item, team_b: e.target.value } : item))}>{TEAMS.filter((team) => team !== match.team_a).map((team) => <option key={team} value={team}>{TEAM_LABELS[team] || team}</option>)}</select><input aria-label="Skor tim pertama" type="number" min="0" value={match.score_a} onChange={(e) => setMatches((current) => current.map((item, i) => i === index ? { ...item, score_a: Number(e.target.value) } : item))}/><span>–</span><input aria-label="Skor tim kedua" type="number" min="0" value={match.score_b} onChange={(e) => setMatches((current) => current.map((item, i) => i === index ? { ...item, score_b: Number(e.target.value) } : item))}/><button type="button" className="round-remove" onClick={() => setMatches((current) => current.filter((_, i) => i !== index))}><AppIcon name="trash" size={16}/></button></div>)}
          {!matches.length && <p className="round-empty">No matches added yet.</p>}
        </section>
        <section className="round-admin-box"><div className="round-box-heading"><div><AppIcon name="chart-no-axes-column-increasing" size={19}/><h3>Standings <small>(Automatic)</small></h3></div></div><p className="muted">Win: 3 points · Draw: 1 point · Loss: 0 points</p><div className="round-standing-table"><div className="round-standing-head"><span>#</span><span>Team</span><span>GF</span><span>GA</span><span>GD</span><span>Pts</span></div>{leaders.map((row, index) => <div className="round-standing-line" key={row.team}><b>{index + 1}</b><strong>{TEAM_LABELS[row.team] || row.team}</strong><span>{row.gf}</span><span>{row.ga}</span><span>{row.gd > 0 ? '+' : ''}{row.gd}</span><b>{row.points}</b></div>)}</div></section>
      </div>

      <section className="round-admin-box round-player-stats">
        <div className="round-box-heading"><div><AppIcon name="users" size={19}/><h3>Player Statistics</h3></div><span className="round-status">{playerStats.length} players</span></div>
        <p className="muted">Automatically populated from active participants who have paid. Check attendance, edit names if needed, then enter goals and assists. Waiting list entries are excluded.</p>
        {playerStats.length ? playerStats.map((player, index) => <div className={`round-player-row ${player.role === 'goalkeeper' ? 'is-goalkeeper' : 'is-player'}`} key={player.participant_id || `legacy-${index}`}>
          <div className="round-player-identity"><input aria-label="Player name" placeholder="Player name" value={player.player_name} onChange={(e) => setPlayerStats((current) => current.map((item, i) => i === index ? { ...item, player_name: e.target.value } : item))}/><small>{player.role === 'goalkeeper' ? 'Goalkeeper' : 'Player'}</small></div>
          {player.role === 'goalkeeper' ? <label>Saves<input aria-label={`Saves ${player.player_name}`} type="number" min="0" step="1" value={player.saves || 0} onChange={(e) => setPlayerStats((current) => current.map((item, i) => i === index ? { ...item, saves: Math.max(0, Number(e.target.value)) } : item))}/></label> : <>
            <label>Goals<input aria-label={`Goals ${player.player_name}`} type="number" min="0" step="1" value={player.goals} onChange={(e) => setPlayerStats((current) => current.map((item, i) => i === index ? { ...item, goals: Math.max(0, Number(e.target.value)) } : item))}/></label>
            <label>Assists<input aria-label={`Assists ${player.player_name}`} type="number" min="0" step="1" value={player.assists} onChange={(e) => setPlayerStats((current) => current.map((item, i) => i === index ? { ...item, assists: Math.max(0, Number(e.target.value)) } : item))}/></label>
          </>}
          <label className="round-player-active"><input type="checkbox" defaultChecked aria-label={`Player attendance: ${player.player_name}`} onChange={(e) => { if (!e.target.checked) setPlayerStats((current) => current.filter((_, i) => i !== index)); }}/> Present</label>
        </div>) : <p className="round-empty">No active paid participants for this event yet.</p>}
      </section>

      <section className="round-admin-box round-awards-box">
        <div className="round-box-heading"><div><AppIcon name="award" size={19}/><h3>Event Awards</h3></div></div>
        <p className="muted">Champion and Top Goal Keeper are managed manually. Top Defender is entered manually with total tackles. Top Scorer and Top Assists are calculated from player statistics.</p>
        <div className="round-award-grid">{AWARDS.map((definition) => {
          const award = awards.find((item) => item.category === definition.category) || emptyAward(definition.category);
          return <article className="round-award-edit" key={definition.category}>
            <div className="round-award-edit-head"><b>{definition.label}</b><small>{definition.hint}</small></div>
            <label className="round-upload">{award.photo_url ? <img src={award.photo_url} alt={`Photo ${definition.label}`}/> : <span><AppIcon name="image-plus" size={23}/><small>Upload photo</small></span>}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => queueCrop(e.target.files?.[0], definition.category === 'champion' ? 2 : (definition.category === 'top_defender' || definition.category === 'top_goalkeeper' ? 4/3 : 7/4), definition.label, `award:${definition.category}`)}/><em>{award.photo_url ? 'Change Photo' : 'Choose Photo'}</em></label>
            {definition.category === 'champion' ? <select value={award.winner_name} onChange={(e) => updateAward(definition.category, { winner_name: e.target.value })}><option value="">Select the winning team</option>{TEAMS.map((team) => <option key={team} value={team}>{TEAM_LABELS[team] || team}</option>)}</select> : <input placeholder="Winner name" value={award.winner_name} onChange={(e) => updateAward(definition.category, { winner_name: e.target.value })}/>}
            {definition.category === 'champion' && <input placeholder="Additional notes (optional)" value={award.winner_stat} onChange={(e) => updateAward(definition.category, { winner_stat: e.target.value })}/>}{definition.category === 'top_defender' && <input aria-label="Top Defender total tackles" type="number" min="0" step="1" required value={award.winner_stat} placeholder="Total Tackles" onChange={(e) => updateAward(definition.category, { winner_stat: e.target.value })}/>}
          </article>;
        })}</div>
        <div className="round-event-award-summary"><div className="round-box-heading"><div><AppIcon name="medal" size={19}/><h3>Event Award Summary</h3></div><small>Automatically calculated from Player Statistics</small></div>
          <div className="round-award-grid">{[
            { category: 'top_scorer', label: 'Top Goal Scorer', rows: topScorers, field: 'goals' as const, unit: 'Goals' },
            { category: 'top_assist', label: 'Top Assist', rows: topAssists, field: 'assists' as const, unit: 'Assists' },
          ].map((item) => {
            const winner = item.rows[0];
            const winningValue = winner ? winner[item.field] : 0;
            const tiedWinners = winningValue > 0 ? item.rows.filter((player) => player[item.field] === winningValue) : [];
            return <article className="round-award-edit" key={item.category}>
              <div className="round-award-edit-head"><b>{item.label}</b><small>{tiedWinners.length ? tiedWinners.length + ' winner' + (tiedWinners.length === 1 ? '' : 's') + ' ? ' + winningValue + ' ' + item.unit + (tiedWinners.length > 1 ? ' each' : '') : 'No statistics available'}</small></div>
              {tiedWinners.length ? <div className="round-event-tied-upload-list">{tiedWinners.map((player) => <div className="round-event-tied-upload" key={keyName(player.player_name)}>
                <div className="round-event-tied-upload-photo">{player.photo_url ? <img src={player.photo_url} alt={player.player_name}/> : <AppIcon name="user-round" size={22}/>}</div>
                <div className="round-event-tied-upload-info"><b>{player.player_name}</b><small>{player[item.field]} {item.unit}</small></div>
                <label className="round-event-player-photo-upload">{player.photo_url ? 'Change Photo' : 'Upload Photo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => queueCrop(e.target.files?.[0], 4/3, item.label + ' ? ' + player.player_name, 'player:' + keyName(player.player_name))}/></label>
              </div>)}</div> : <p className="muted">Enter goals or assists in Player Statistics to calculate the winner.</p>}
              {tiedWinners.length > 1 && <small className="round-tie-note">Tie: all {tiedWinners.length} players share the highest {item.unit.toLowerCase()} and receive this award.</small>}
            </article>;
          })}</div>
        </div>
      </section>

      <section className="round-admin-box round-alltime-admin"><div className="round-box-heading"><div><AppIcon name="chart-no-axes-column-increasing" size={19}/><h3>All-Time Statistics</h3></div><small>Combined stats from all published events</small></div>
        <p className="muted">Player standings based on total goals and assists across all published events. The leader photo for each category is managed separately from event awards.</p>
        <div className="round-alltime-admin-grid">
          {[{ type: 'top_scorer', title: 'ALL-TIME TOP SCORER', rows: allTime.topScorers, field: 'goals' as const, unit: 'Goals' }, { type: 'top_assist', title: 'ALL-TIME TOP ASSIST', rows: allTime.topAssists, field: 'assists' as const, unit: 'Assists' }].map((group) => {
            const leader = group.rows[0];
            const savedPhoto = allTimePhotos[group.type];
            const photoMatches = !!leader && !!savedPhoto && keyName(savedPhoto.player_name) === keyName(leader.player_name);
            return <div className="round-alltime-ranking" key={group.type}>
              <h4>{group.title}</h4>
              {leader ? <div className="round-alltime-leader-edit">
                {photoMatches ? <img src={savedPhoto.photo_url} alt={leader.player_name}/> : <span className="round-alltime-photo-placeholder"><AppIcon name="user-round" size={25}/></span>}
                <div><b>{leader.player_name}</b><small>RANK #1 · {leader[group.field]} {group.unit}</small></div>
                <label className="round-alltime-upload">{photoMatches ? 'Change Photo' : 'Upload Photo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => queueCrop(e.target.files?.[0], 0.78, `All-Time ${group.title} · ${leader.player_name}`, `alltime:${group.type}`)}/></label>
              </div> : <p className="muted">No leader data yet.</p>}
              <div className="round-alltime-admin-standings"><div className="round-alltime-admin-row round-alltime-admin-head"><b>#</b><span>Player</span><strong>{group.unit}</strong></div>
                {group.rows.map((player, index) => <div className="round-alltime-admin-row" key={keyName(player.player_name)}><b>{index + 1}</b><span>{player.player_name}</span><strong>{player[group.field]}</strong></div>)}
              </div>
            </div>;
          })}
        </div>
      </section>

      <div className="round-admin-actions"><div className={`round-save-status ${saveState}`}>{saveState === 'saving' ? 'Saving...' : saveState === 'success' ? message : saveState === 'error' ? error : published ? 'This event has been published. Saving will update the public page.' : 'This draft has not been published.'}</div><button type="button" className="round-save" disabled={saving} onClick={() => save(published)}>{saving ? 'Saving...' : 'Save Changes'}</button><button type="button" className="round-publish" disabled={saving} onClick={() => save(true)}>{saving ? 'Processing...' : published ? 'Save & Update Public Page' : 'Publish Results'}</button></div>
    </>}
    {crop && <ImageCropper file={crop.file} ratio={crop.ratio} title={crop.title} onCancel={() => setCrop(null)} onSave={handleCropSave}/>}
  </section>;
}
