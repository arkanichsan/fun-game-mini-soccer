'use client';

import { useEffect, useMemo, useState } from 'react';
import AppIcon from '@/lib/AppIcon';

type EventOption = { id: string; title: string; event_date?: string; venue_name?: string };
type Match = { team_a: string; team_b: string; score_a: number; score_b: number };
type Award = { category: string; winner_name: string; photo_url: string; original_photo_url?: string; winner_stat: string };
type PlayerStat = { player_name: string; photo_url: string; goals: number; assists: number };
const TEAMS = ['Tim Merah', 'Tim Biru', 'Tim Hitam', 'Tim Putih'];
const AWARDS = [
  { category: 'champion', label: 'Champion', hint: 'Foto tim bersama dan nama tim juara.' },
  { category: 'top_scorer', label: 'Top Goal Scorer', hint: 'Foto, nama pemain, dan jumlah gol.' },
  { category: 'top_assist', label: 'Top Assist', hint: 'Foto, nama pemain, dan jumlah assist.' },
  { category: 'top_goalkeeper', label: 'Top Goal Keeper', hint: 'Foto dan nama pemain. Pemenang ditentukan manual.' },
];
const emptyAward = (category: string): Award => ({ category, winner_name: '', photo_url: '', winner_stat: '' });

export default function ResultsAwardsPanel({ events }: { events: EventOption[] }) {
  const [eventId, setEventId] = useState('');
  const [matches, setMatches] = useState<Match[]>([]);
  const [awards, setAwards] = useState<Award[]>(AWARDS.map((item) => emptyAward(item.category)));
  const [playerStats, setPlayerStats] = useState<PlayerStat[]>([]);
  const [published, setPublished] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!eventId && events.length) setEventId(events[0].id);
  }, [events, eventId]);

  useEffect(() => {
    if (!eventId) return;
    let active = true;
    setLoading(true); setError(''); setMessage('');
    fetch(`/api/admin/events/${eventId}/results`, { cache: 'no-store' })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Gagal memuat hasil event.'); return data; })
      .then((data) => {
        if (!active) return;
        setMatches((data.matches || []).map((m: any) => ({ team_a: m.team_a, team_b: m.team_b, score_a: m.score_a, score_b: m.score_b })));
        setAwards(AWARDS.map((item) => data.awards?.find((award: Award) => award.category === item.category) || emptyAward(item.category)));
        setPlayerStats((data.playerStats || []).map((item: any) => ({ player_name: item.player_name, photo_url: item.photo_url || '', goals: item.goals || 0, assists: item.assists || 0 })));
        setPublished(!!data.recap?.is_published);
      })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : 'Terjadi kesalahan.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [eventId]);

  const selectedEvent = events.find((item) => item.id === eventId);
  const standings = useMemo(() => {
    const rows = TEAMS.map((team) => ({ team, gf: 0, ga: 0, gd: 0, points: 0 }));
    matches.forEach((match) => {
      const a = rows.find((row) => row.team === match.team_a); const b = rows.find((row) => row.team === match.team_b);
      if (!a || !b) return;
      a.gf += Number(match.score_a) || 0; a.ga += Number(match.score_b) || 0; b.gf += Number(match.score_b) || 0; b.ga += Number(match.score_a) || 0;
      if (match.score_a > match.score_b) a.points += 3; else if (match.score_a < match.score_b) b.points += 3; else { a.points++; b.points++; }
    });
    return rows.map((row) => ({ ...row, gd: row.gf - row.ga })).sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
  }, [matches]);

  function updateAward(category: string, patch: Partial<Award>) {
    setAwards((current) => current.map((item) => item.category === category ? { ...item, ...patch } : item));
  }

  async function uploadPhoto(category: string, file?: File) {
    if (!file) return;
    setUploading(category); setError(''); setMessage('');
    try {
      const form = new FormData(); form.append('file', file);
      const response = await fetch('/api/admin/award-images', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok || !data.url || !data.originalUrl) throw new Error(data.error || 'Background removal foto gagal.');
      updateAward(category, { photo_url: data.url, original_photo_url: data.originalUrl });
      const cost = data.cost?.amount ? ` Estimasi biaya: $${data.cost.amount} USD.` : '';
      setMessage(`Background berhasil dihapus. Foto asli tetap disimpan.${cost}`);
    } catch (err) { setError(err instanceof Error ? err.message : 'Background removal foto gagal.'); }
    finally { setUploading(''); }
  }

  async function uploadPlayerPhoto(index: number, file?: File) {
    if (!file) return;
    const key = `player-${index}`;
    setUploading(key); setError(''); setMessage('');
    try {
      const form = new FormData(); form.append('files', file);
      const response = await fetch('/api/admin/event-images', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok || !data.urls?.[0]) throw new Error(data.error || 'Upload foto pemain gagal.');
      setPlayerStats((current) => current.map((item, i) => i === index ? { ...item, photo_url: data.urls[0] } : item));
      setMessage('Foto pemain berhasil diunggah.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Upload foto pemain gagal.'); }
    finally { setUploading(''); }
  }

  async function save(nextPublished = published) {
    if (!eventId) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/admin/events/${eventId}/results`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matches, awards, playerStats, isPublished: nextPublished }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal menyimpan hasil.');
      setPublished(!!data.isPublished);
      setMessage(nextPublished ? 'Hasil tersimpan dan langsung tampil di homepage.' : 'Draft hasil berhasil disimpan.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Gagal menyimpan hasil.'); }
    finally { setSaving(false); }
  }

  if (!events.length) return <section className="round-admin-panel"><h2>Results & Awards</h2><p>Belum ada event untuk dikelola.</p></section>;

  return (
    <section className="round-admin-panel">
      <div className="round-admin-top">
        <div><span className="eyebrow">ROUND COMPETITION</span><h2>Results & Awards</h2><p>Kelola skor, standings, foto pemenang, dan statistik kumulatif.</p></div>
        <label className="round-event-select">PILIH EVENT<select value={eventId} onChange={(e) => setEventId(e.target.value)}>{events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}</select></label>
      </div>
      {selectedEvent && <div className="round-event-meta"><b>{selectedEvent.title}</b><span>{selectedEvent.event_date || ''}</span><span>{selectedEvent.venue_name || ''}</span><span className={published ? 'round-status published' : 'round-status'}>{published ? 'Published · perubahan langsung tampil' : 'Draft · belum dipublikasikan'}</span></div>}
      {error && <p className="round-message error">{error}</p>}
      {message && <p className="round-message success">{message}</p>}
      {loading ? <p className="muted">Memuat data event...</p> : <>
        <div className="round-admin-grid">
          <section className="round-admin-box">
            <div className="round-box-heading"><div><AppIcon name="trophy" size={19}/><h3>Hasil Pertandingan</h3></div><button type="button" onClick={() => setMatches((current) => [...current, { team_a: 'Tim Merah', team_b: 'Tim Biru', score_a: 0, score_b: 0 }])}>+ Tambah Pertandingan</button></div>
            <p className="muted">Pilih dua tim dan masukkan skor akhir pertandingan.</p>
            {matches.map((match, index) => <div className="round-match-row" key={index}>
              <span className="round-match-number">{index + 1}</span>
              <select value={match.team_a} onChange={(e) => setMatches((current) => current.map((item, i) => i === index ? { ...item, team_a: e.target.value } : item))}>{TEAMS.map((team) => <option key={team}>{team}</option>)}</select>
              <b>VS</b>
              <select value={match.team_b} onChange={(e) => setMatches((current) => current.map((item, i) => i === index ? { ...item, team_b: e.target.value } : item))}>{TEAMS.filter((team) => team !== match.team_a).map((team) => <option key={team}>{team}</option>)}</select>
              <input aria-label="Skor tim pertama" type="number" min="0" value={match.score_a} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setMatches((current) => current.map((item, i) => i === index ? { ...item, score_a: Number(e.target.value) } : item))}/>
              <span>–</span>
              <input aria-label="Skor tim kedua" type="number" min="0" value={match.score_b} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setMatches((current) => current.map((item, i) => i === index ? { ...item, score_b: Number(e.target.value) } : item))}/>
              <button type="button" className="round-remove" aria-label="Hapus pertandingan" onClick={() => setMatches((current) => current.filter((_, i) => i !== index))}><AppIcon name="trash" size={16}/></button>
            </div>)}
            {!matches.length && <p className="round-empty">Belum ada pertandingan. Tambahkan pertandingan untuk mulai menghitung standings.</p>}
          </section>
          <section className="round-admin-box">
            <div className="round-box-heading"><div><AppIcon name="chart-no-axes-column-increasing" size={19}/><h3>Standings <small>(Otomatis)</small></h3></div></div>
            <p className="muted">Menang 3 poin · Seri 1 poin · Kalah 0 poin</p>
            <div className="round-standing-table"><div className="round-standing-head"><span>#</span><span>Team</span><span>GF</span><span>GA</span><span>GD</span><span>Pts</span></div>{standings.map((row, index) => <div className="round-standing-line" key={row.team}><b>{index + 1}</b><strong>{row.team}</strong><span>{row.gf}</span><span>{row.ga}</span><span>{row.gd > 0 ? '+' : ''}{row.gd}</span><b>{row.points}</b></div>)}</div>
          </section>
        </div>

        <section className="round-admin-box round-player-stats">
          <div className="round-box-heading"><div><AppIcon name="users" size={19}/><h3>Statistik Pemain Event</h3></div><button type="button" onClick={() => setPlayerStats((current) => [...current, { player_name: '', photo_url: '', goals: 0, assists: 0 }])}>+ Tambah Pemain</button></div>
          <p className="muted">Masukkan statistik seluruh pemain untuk perhitungan All-Time Top Scorer dan Top Assist. Gunakan nama pemain yang konsisten antar-event.</p>
          {playerStats.map((player, index) => <div className="round-player-row" key={index}>
            <input placeholder="Nama pemain" value={player.player_name} onChange={(e) => setPlayerStats((current) => current.map((item, i) => i === index ? { ...item, player_name: e.target.value } : item))}/>
            <label className="round-player-photo">{player.photo_url ? <img src={player.photo_url} alt={player.player_name || 'Foto pemain'}/> : <AppIcon name="image-plus" size={17}/>}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => uploadPlayerPhoto(index, e.target.files?.[0])}/><span>{uploading === `player-${index}` ? 'Upload...' : 'Foto'}</span></label>
            <label>Gol<input type="number" min="0" value={player.goals} onChange={(e) => setPlayerStats((current) => current.map((item, i) => i === index ? { ...item, goals: Number(e.target.value) } : item))}/></label>
            <label>Assist<input type="number" min="0" value={player.assists} onChange={(e) => setPlayerStats((current) => current.map((item, i) => i === index ? { ...item, assists: Number(e.target.value) } : item))}/></label>
            <button type="button" className="round-remove" onClick={() => setPlayerStats((current) => current.filter((_, i) => i !== index))}><AppIcon name="trash" size={16}/></button>
          </div>)}
        </section>

        <section className="round-admin-box round-awards-box">
          <div className="round-box-heading"><div><AppIcon name="award" size={19}/><h3>Award / Pemenang</h3></div></div>
          <p className="muted">Nama dan foto pemenang ditentukan manual oleh admin.</p>
          <div className="round-award-grid">
            {AWARDS.map((definition) => {
              const award = awards.find((item) => item.category === definition.category) || emptyAward(definition.category);
              return <article className="round-award-edit" key={definition.category}>
                <div className="round-award-edit-head"><b>{definition.label}</b><small>{definition.hint}</small></div>
                <label className="round-upload">
                  {award.photo_url ? <img src={award.photo_url} alt={`Foto ${definition.label}`}/> : <span><AppIcon name="image-plus" size={23}/><small>Upload foto</small></span>}
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => uploadPhoto(definition.category, e.target.files?.[0])} disabled={uploading === definition.category}/>
                  <em>{uploading === definition.category ? 'Menghapus background...' : award.photo_url ? 'Ganti Foto' : 'Pilih Foto'}</em>
                </label>
                {award.original_photo_url && <a className="round-original-photo-link" href={award.original_photo_url} target="_blank" rel="noreferrer">Lihat foto asli</a>}
                {definition.category === 'champion' ? <select value={award.winner_name} onChange={(e) => updateAward(definition.category, { winner_name: e.target.value })}><option value="">Pilih tim juara</option>{TEAMS.map((team) => <option key={team}>{team}</option>)}</select> : <input placeholder="Nama pemenang" value={award.winner_name} onChange={(e) => updateAward(definition.category, { winner_name: e.target.value })}/>}
                {definition.category !== 'top_goalkeeper' && <input placeholder={definition.category === 'top_scorer' ? 'Jumlah gol (contoh: 8 Goals)' : definition.category === 'top_assist' ? 'Jumlah assist (contoh: 6 Assists)' : 'Keterangan tambahan (opsional)'} value={award.winner_stat} onChange={(e) => updateAward(definition.category, { winner_stat: e.target.value })}/>}
                {definition.category === 'top_goalkeeper' && <input placeholder="Statistik keeper (opsional)" value={award.winner_stat} onChange={(e) => updateAward(definition.category, { winner_stat: e.target.value })}/>}
              </article>;
            })}
          </div>
        </section>

        <div className="round-admin-actions"><span>{published ? 'Event sudah dipublikasikan. Simpan akan langsung memperbarui homepage.' : 'Simpan sebagai draft atau publikasikan ketika semua data siap.'}</span><button type="button" className="round-save" disabled={saving} onClick={() => save(published)}>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</button><button type="button" className="round-publish" disabled={saving} onClick={() => save(true)}>{saving ? 'Memproses...' : published ? 'Update Hasil Publik' : 'Publish Hasil'}</button></div>
      </>}
    </section>
  );
}
