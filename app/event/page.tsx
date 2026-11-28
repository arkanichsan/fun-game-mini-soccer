'use client';

import { useEffect, useMemo, useState } from 'react';

type EventItem = {
  id: string;
  slug: string;
  title: string;
  event_date: string;
  start_time: string;
  end_time?: string | null;
  venue_name: string;
  venue_address: string;
  maps_url?: string | null;
  capacity: number;
  player_capacity?: number;
  goalkeeper_capacity?: number;
  fee?: string | null;
  status: string;
  participant_count: number;
  waiting_count: number;
  player_count: number;
  goalkeeper_count: number;
};

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function EventDirectoryPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'ongoing' | 'history'>('ongoing');

  useEffect(() => {
    let mounted = true;
    async function loadEvents() {
      try {
        const response = await fetch('/api/events', { cache: 'no-store' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Gagal memuat event.');
        if (mounted) setEvents(Array.isArray(result) ? result : []);
      } catch (err) {
        if (mounted) setError(err instanceof Error ? err.message : 'Terjadi kesalahan.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadEvents();
    return () => { mounted = false; };
  }, []);

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const { ongoing, history } = useMemo(() => {
    const active = events.filter((event) => event.status === 'open' && event.event_date >= todayKey)
      .sort((a, b) => a.event_date.localeCompare(b.event_date));
    const past = events.filter((event) => event.status !== 'open' || event.event_date < todayKey)
      .sort((a, b) => b.event_date.localeCompare(a.event_date));
    return { ongoing: active, history: past };
  }, [events, todayKey]);

  const visibleEvents = activeTab === 'ongoing' ? ongoing : history;

  return (
    <main className="directory-page">
      <div className="directory-shell">
        <header className="directory-topbar">
          <span className="directory-header-label">MATCHDAY / COMMUNITY</span>
          <nav className="directory-nav" aria-label="Navigasi utama">
            <a className="is-active" href="/event">EVENT</a>
          </nav>
          <a className="directory-admin-link" href="/admin">ADMIN <span>↗</span></a>
        </header>

        <section className="directory-hero">
          <div className="directory-hero-copy">
            <span className="directory-eyebrow">MATCHDAY / COMMUNITY</span>
            <h1>PILIH EVENT.<br /><em>GABUNG MAIN.</em></h1>
            <p>Lihat pertandingan yang sedang dibuka atau nostalgia lewat event yang sudah selesai.</p>
          </div>
          <div className="directory-hero-mark" aria-hidden="true">⚽</div>
          <div className="directory-hero-bottom">
            <span>BUILT FOR THE COMMUNITY</span>
            <span>PLAY TOGETHER · STAY CONNECTED</span>
          </div>
        </section>

        <section className="directory-content">
          <div className="directory-switcher" role="tablist" aria-label="Kategori event">
            <button className={activeTab === 'ongoing' ? 'active' : ''} onClick={() => setActiveTab('ongoing')} role="tab" aria-selected={activeTab === 'ongoing'}>
              <span className="switch-icon">◷</span> ONGOING EVENT <b>{ongoing.length}</b>
            </button>
            <button className={activeTab === 'history' ? 'active' : ''} onClick={() => setActiveTab('history')} role="tab" aria-selected={activeTab === 'history'}>
              <span className="switch-icon">↺</span> HISTORY EVENT <b>{history.length}</b>
            </button>
          </div>

          <div className="directory-section-heading">
            <div>
              <span className="directory-eyebrow">{activeTab === 'ongoing' ? 'UPCOMING MATCHES' : 'PAST MATCHES'}</span>
              <h2>{activeTab === 'ongoing' ? 'ONGOING EVENT' : 'HISTORY EVENT'}</h2>
              <p>{activeTab === 'ongoing' ? 'Event yang masih dibuka untuk pendaftaran.' : 'Rekap pertandingan yang sudah selesai diselenggarakan.'}</p>
            </div>
            <span className="directory-total">{String(visibleEvents.length).padStart(2, '0')} EVENT</span>
          </div>

          {loading ? (
            <div className="directory-empty"><span className="loading-dot" /> MEMUAT EVENT...</div>
          ) : error ? (
            <div className="directory-empty">{error}</div>
          ) : visibleEvents.length === 0 ? (
            <div className="directory-empty">
              <span className="empty-ball">⚽</span>
              <strong>{activeTab === 'ongoing' ? 'Belum ada event yang dibuka.' : 'Belum ada history event.'}</strong>
              <p>{activeTab === 'ongoing' ? 'Pantau terus, pertandingan berikutnya segera hadir.' : 'Event yang sudah selesai akan muncul di sini.'}</p>
            </div>
          ) : (
            <div className={activeTab === 'ongoing' ? 'directory-event-list' : 'directory-history-grid'}>
              {visibleEvents.map((event, index) => {
                const capacity = event.capacity || ((event.player_capacity || 0) + (event.goalkeeper_capacity || 0));
                const filled = event.participant_count || 0;
                const percentage = capacity > 0 ? Math.min(100, Math.round((filled / capacity) * 100)) : 0;
                const isOpen = event.status === 'open' && event.event_date >= todayKey;
                return activeTab === 'ongoing' ? (
                  <article className="directory-event-card" key={event.id}>
                    <div className="directory-event-visual">
                      <div className="visual-grid" />
                      <span className="visual-label">MATCHDAY / {String(index + 1).padStart(2, '0')}</span>
                      <span className="visual-ball">⚽</span>
                      <span className="visual-date">{new Date(`${event.event_date}T00:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }).toUpperCase()}</span>
                    </div>
                    <div className="directory-event-info">
                      <div className="directory-event-status"><i /> {isOpen ? 'PENDAFTARAN DIBUKA' : 'PENDAFTARAN DITUTUP'}</div>
                      <h3>{event.title}</h3>
                      <div className="directory-meta"><span>▦</span>{formatDate(event.event_date)}</div>
                      <div className="directory-meta"><span>◷</span>{event.start_time.slice(0, 5)}{event.end_time ? ` – ${event.end_time.slice(0, 5)}` : ''} WIB</div>
                      <div className="directory-meta"><span>⌖</span>{event.venue_name}</div>
                    </div>
                    <div className="directory-event-stats">
                      <div className="directory-stat-pair">
                        <div><strong>{filled}<small> / {capacity}</small></strong><span>SLOT TERISI</span></div>
                        <div><strong>{event.waiting_count}</strong><span>WAITING LIST</span></div>
                      </div>
                      <div className="directory-progress"><span style={{ width: `${percentage}%` }} /></div>
                      <div className="directory-progress-caption">{percentage}% TERISI</div>
                    </div>
                    <a className="directory-event-cta" href={`/event/${event.slug}`}>LIHAT & GABUNG <span>↗</span></a>
                  </article>
                ) : (
                  <a className="directory-history-card" href={`/event/${event.slug}`} key={event.id}>
                    <div className="history-visual"><span>FG / MATCHDAY</span><b>⚽</b><small>FULL TIME</small></div>
                    <div className="history-info">
                      <span className="history-badge">✓ SELESAI</span>
                      <h3>{event.title}</h3>
                      <p>▦ {formatDate(event.event_date)}</p>
                      <p>♙ {filled} PESERTA</p>
                      <span className="history-arrow">↗</span>
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </section>

        <footer className="directory-footer">
          <strong>FUN GAME <em>MINI SOCCER</em></strong>
          <span>BUILT FOR THE COMMUNITY · EST. 2026</span>
        </footer>
      </div>
    </main>
  );
}
