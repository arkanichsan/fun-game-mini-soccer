
'use client';

import SlotUpdateGenerator from './SlotUpdateGenerator';
import { useState, type FormEvent } from 'react';

export default function AdminPage() {
  const [pin, setPin] = useState('');
  const [logged, setLogged] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: 'FUN GAME MINI SOCCER',
    slug: 'fun-game-001',
    event_date: '',
    start_time: '18:00',
    end_time: '20:00',
    venue_name: '',
    venue_address: '',
    maps_url: '',
    facilities: 'Air mineral, Fotografer',
    player_capacity: '28',
    goalkeeper_capacity: '4',
    fee: 'Rp60.000',
    description: '',
  });

  const [created, setCreated] = useState('');
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState<any[]>([]);
  const [busyParticipantId, setBusyParticipantId] = useState<string | null>(null);

  // LOAD EVENTS
  async function loadEvents() {
    try {
      const r = await fetch('/api/admin/events', {
        cache: 'no-store',
      });

      if (!r.ok) {
        setError('Gagal memuat daftar event.');
        return;
      }

      const data = await r.json();
      setEvents(data);
    } catch {
      setError('Gagal menghubungi server.');
    }
  }

  // DELETE PARTICIPANT
  async function removePerson(eventId: string, personId: string) {
    if (!confirm('Hapus peserta ini?')) return;

    const r = await fetch(
      `/api/admin/events/${eventId}/participants/${personId}`,
      { method: 'DELETE' }
    );

    if (r.ok) {
      await loadEvents();
    } else {
      setError('Gagal menghapus peserta.');
    }
  }

  // EDIT PARTICIPANT NAME
  async function editPerson(
    eventId: string,
    personId: string,
    oldName: string
  ) {
    const next = prompt('Edit nama peserta:', oldName);

    if (!next || next.trim() === oldName) return;

    const r = await fetch(
      `/api/admin/events/${eventId}/participants/${personId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: next.trim() }),
      }
    );

    if (r.ok) {
      await loadEvents();
    } else {
      setError('Gagal mengubah nama peserta.');
    }
  }

  // TOGGLE PAYMENT STATUS
  async function togglePaid(
    eventId: string,
    personId: string,
    current: boolean
  ) {
    if (busyParticipantId === personId) return;

    setBusyParticipantId(personId);
    setError('');

    try {
      const r = await fetch(
        `/api/admin/events/${eventId}/participants/${personId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paid: !current }),
        }
      );

      const d = await r.json().catch(() => ({}));

      if (!r.ok) {
        setError(d.error || 'Gagal mengubah status pembayaran.');
        return;
      }

      const updatedPaid = d.participant?.paid;

      if (typeof updatedPaid !== 'boolean') {
        await loadEvents();
        return;
      }

      // Update state Admin langsung berdasarkan respons API
      setEvents((prevEvents) =>
        prevEvents.map((ev) =>
          ev.id !== eventId
            ? ev
            : {
                ...ev,
                participants: (ev.participants || []).map((p: any) =>
                  p.id === personId
                    ? { ...p, paid: updatedPaid }
                    : p
                ),
              }
        )
      );
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setBusyParticipantId(null);
    }
  }

  // EDIT EVENT QUOTA
  async function editQuota(ev: any) {
    const player = prompt(
      'Kuota pemain:',
      String(ev.player_capacity ?? ev.capacity)
    );

    if (player === null) return;

    const keeper = prompt(
      'Kuota kiper:',
      String(ev.goalkeeper_capacity ?? 0)
    );

    if (keeper === null) return;

    const r = await fetch(`/api/admin/events/${ev.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        player_capacity: Number(player),
        goalkeeper_capacity: Number(keeper),
      }),
    });

    const d = await r.json();

    if (r.ok) {
      await loadEvents();
    } else {
      setError(d.error || 'Gagal mengubah kuota.');
    }
  }

  // CLOSE EVENT
  async function closeEvent(eventId: string) {
    if (!confirm('Tutup pendaftaran event ini?')) return;

    const r = await fetch(`/api/admin/events/${eventId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'closed' }),
    });

    if (r.ok) {
      await loadEvents();
    } else {
      setError('Gagal menutup event.');
    }
  }

  // ADMIN LOGIN
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');

    const r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });

    const d = await r.json().catch(() => ({
      error: 'Server gagal mengirim respons JSON. Cek terminal VS Code.',
    }));

    if (!r.ok) {
      setError(d.error || 'Login gagal.');
      return;
    }

    setLogged(true);
    await loadEvents();
  }

  // CREATE EVENT
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');

    const playerCapacity = Number(form.player_capacity);
    const goalkeeperCapacity = Number(form.goalkeeper_capacity);

    const payload = {
      ...form,
      facilities: form.facilities
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      player_capacity: playerCapacity,
      goalkeeper_capacity: goalkeeperCapacity,
      capacity: playerCapacity + goalkeeperCapacity,
    };

    try {
      const r = await fetch('/api/admin/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const d = await r.json();

      if (!r.ok) {
        setError(d.error || 'Gagal membuat event.');
        return;
      }

      setCreated(`${location.origin}/event/${d.slug}`);
      await loadEvents();
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setBusy(false);
    }
  }

  const update = (k: string, v: string) => {
    setForm((s) => ({ ...s, [k]: v }));
  };

  const totalCapacity =
    Number(form.player_capacity || 0) +
    Number(form.goalkeeper_capacity || 0);

  return (
    <main className="admin-shell">
      <header className="admin-head">
        <a href="/" className="brand-mark">
          FG / MATCHDAY
        </a>
        <span>ADMIN CONTROL</span>
      </header>

      {!logged ? (
        <section className="admin-login">
          <span className="eyebrow">RESTRICTED ACCESS</span>
          <h1>
            Admin
            <br />
            <em>area.</em>
          </h1>

          <p>
            Masukkan PIN 6 digit untuk mengelola pertandingan.
          </p>

          <form onSubmit={login}>
            <label htmlFor="pin">ADMIN PIN</label>

            <input
              id="pin"
              inputMode="numeric"
              type="password"
              maxLength={6}
              minLength={6}
              value={pin}
              onChange={(e) =>
                setPin(e.target.value.replace(/\D/g, '').slice(0, 6))
              }
              placeholder="••••••"
              required
            />

            <button className="button dark">
              MASUK →
            </button>
          </form>

          {error && <p className="notice">{error}</p>}
        </section>
      ) : (
        <section className="admin-form-wrap">
          <span className="eyebrow">EVENT MANAGEMENT</span>

          <h1>
            Create a
            <br />
            <em>matchday.</em>
          </h1>

          <p className="muted">
            Isi detail pertandingan. Link event akan dibuat otomatis setelah disimpan.
          </p>

          <form className="admin-form" onSubmit={create}>
            <div className="form-section-title">
              01 / INFORMASI EVENT
            </div>

            <label>
              Nama event
              <input
                required
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
              />
            </label>

            <label>
              Slug / kode link
              <input
                required
                value={form.slug}
                onChange={(e) =>
                  update(
                    'slug',
                    e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                  )
                }
              />
              <small>Contoh: fun-game-001</small>
            </label>

            <label>
              Tanggal
              <input
                type="date"
                required
                value={form.event_date}
                onChange={(e) => update('event_date', e.target.value)}
              />
            </label>

            <div className="two-fields">
              <label>
                Kuota pemain
                <input
                  type="number"
                  min="0"
                  required
                  value={form.player_capacity}
                  onChange={(e) => update('player_capacity', e.target.value)}
                />
              </label>

              <label>
                Kuota kiper
                <input
                  type="number"
                  min="0"
                  required
                  value={form.goalkeeper_capacity}
                  onChange={(e) => update('goalkeeper_capacity', e.target.value)}
                />
              </label>
            </div>

            <p className="muted">
              Total kapasitas otomatis: <b>{totalCapacity} peserta</b>
            </p>

            <div className="two-fields">
              <label>
                Jam mulai
                <input
                  type="time"
                  required
                  value={form.start_time}
                  onChange={(e) => update('start_time', e.target.value)}
                />
              </label>

              <label>
                Jam selesai
                <input
                  type="time"
                  value={form.end_time}
                  onChange={(e) => update('end_time', e.target.value)}
                />
              </label>
            </div>

            <label>
              HTM
              <input
                value={form.fee}
                onChange={(e) => update('fee', e.target.value)}
                placeholder="Rp60.000 / pemain"
              />
            </label>

            <div className="form-section-title">
              02 / LOKASI
            </div>

            <label>
              Nama venue
              <input
                required
                value={form.venue_name}
                onChange={(e) => update('venue_name', e.target.value)}
                placeholder="Nama lapangan"
              />
            </label>

            <label>
              Alamat lengkap
              <textarea
                required
                value={form.venue_address}
                onChange={(e) => update('venue_address', e.target.value)}
                placeholder="Alamat venue"
                rows={3}
              />
            </label>

            <label>
              Link Google Maps
              <input
                type="url"
                value={form.maps_url}
                onChange={(e) => update('maps_url', e.target.value)}
                placeholder="https://maps.app.goo.gl/..."
              />
            </label>

            <div className="form-section-title">
              03 / FASILITAS & CATATAN
            </div>

            <label>
              Fasilitas
              <input
                value={form.facilities}
                onChange={(e) => update('facilities', e.target.value)}
                placeholder="Air mineral, Fotografer, Toilet"
              />
              <small>Pisahkan setiap fasilitas dengan koma.</small>
            </label>

            <label>
              Deskripsi tambahan
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
                placeholder="Info tambahan untuk peserta (opsional)"
              />
            </label>

            <button className="button dark" disabled={busy}>
              {busy ? 'MENYIMPAN...' : 'BUAT EVENT →'}
            </button>
          </form>

          {error && <p className="notice">{error}</p>}

          {created && (
            <div className="created">
              <b>Event berhasil dibuat!</b>
              <a href={created}>{created}</a>
              <button
                type="button"
                className="copy"
                onClick={() => navigator.clipboard.writeText(created)}
              >
                Salin link
              </button>
            </div>
          )}

          <div
            className="form-section-title"
            style={{ marginTop: 42 }}
          >
            04 / EVENT AKTIF & DAFTAR PESERTA
          </div>

          <button
            type="button"
            className="copy"
            onClick={loadEvents}
          >
            Refresh daftar event
          </button>
    <SlotUpdateGenerator events={events} />
    
          {events.map((ev) => (
            <div className="event-admin-card" key={ev.id}>
              <div className="event-admin-top">
                <div>
                  <b>{ev.title}</b>
                  <small>
                    {ev.event_date} · {ev.venue_name} ·{' '}
                    {ev.participants?.length || 0}/{ev.capacity} peserta ·
                    Pemain {ev.player_capacity ?? ev.capacity} ·
                    Kiper {ev.goalkeeper_capacity ?? 0}
                  </small>
                </div>

                <span className="admin-status">
                  {ev.status}
                </span>
              </div>

              <div className="event-admin-actions">
                <a
                  className="admin-action-link"
                  href={`/event/${ev.slug}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Buka halaman peserta ↗
                </a>

                <button
                  type="button"
                  className="admin-action-button"
                  onClick={() => editQuota(ev)}
                >
                  Ubah kuota pemain / kiper
                </button>
              </div>

              <div className="admin-people">
                {(ev.participants || []).map((p: any, i: number) => (
                  <div className="admin-person" key={p.id}>
                    <div className="admin-person-info">
                      <span>
                        {i + 1}. {p.name}{' '}
                        <small>
                          ({p.role === 'goalkeeper' ? 'Kiper' : 'Pemain'})
                        </small>
                      </span>

                      <span
                        className={`payment-state ${
                          p.paid ? 'is-paid' : 'is-unpaid'
                        }`}
                      >
                        {p.paid ? 'Sudah bayar' : 'Belum bayar'}
                      </span>
                    </div>

                    <div className="admin-person-actions">
                      <button
                        type="button"
                        className={`payment-toggle ${
                          p.paid ? 'active' : ''
                        }`}
                        aria-pressed={!!p.paid}
                        disabled={busyParticipantId === p.id}
                        onClick={() =>
                          togglePaid(ev.id, p.id, !!p.paid)
                        }
                      >
                        {busyParticipantId === p.id
                          ? 'Memproses...'
                          : p.paid
                            ? 'Bayar: ON'
                            : 'Bayar: OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => editPerson(ev.id, p.id, p.name)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => removePerson(ev.id, p.id)}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {ev.status === 'open' && (
                <button
                  type="button"
                  className="close-event"
                  onClick={() => closeEvent(ev.id)}
                >
                  Tutup pendaftaran
                </button>
              )}
            </div>
          ))}

          <SlotUpdateGenerator events={events} />
        </section>
      )}

      <footer className="event-footer">
        FUN GAME MINI SOCCER
        <span>ADMIN CONSOLE</span>
      </footer>
    </main>
  );
}