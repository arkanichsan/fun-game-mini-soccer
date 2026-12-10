'use client';

import { useEffect, useMemo, useState } from 'react';
import { trackPageView } from '@/lib/analytics';
import { getEventLifecycle } from '@/lib/event-status';
import AppIcon from '@/lib/AppIcon';

type EventItem = {
  id: string; slug: string; title: string; event_date: string; start_time: string;
  end_time?: string | null; venue_name: string; venue_address: string;
  event_images?: string[] | null; poster_image_url?: string | null; photo_documentation_url?: string | null;
  video_documentation_url?: string | null; maps_url?: string | null;
  capacity: number; player_capacity?: number; goalkeeper_capacity?: number;
  fee?: string | null; status: string; lifecycle_status?: string | null; participant_count: number;
  waiting_count: number; player_count: number; goalkeeper_count: number;
};

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

export default function EventDirectoryPage() {
  useEffect(() => {
    const header = document.querySelector('.site-page-header');
    if (!header) return;
    const update = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'ongoing' | 'history'>('ongoing');
  const [expandedDocs, setExpandedDocs] = useState<string[]>([]);

  useEffect(() => {
    const page = document.querySelector('.directory-page');
    if (!page || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    page.classList.add('motion-ready');
    if (!('IntersectionObserver' in window)) {
      page.querySelectorAll('[data-reveal]').forEach((target) => target.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -20px 0px' });
    const observeTargets = (root: ParentNode) => {
      root.querySelectorAll('[data-reveal]:not(.is-visible)').forEach((target) => observer.observe(target));
    };
    observeTargets(page);
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement) {
          if (node.matches('[data-reveal]')) observer.observe(node);
          observeTargets(node);
        }
      }));
    });
    mutations.observe(page, { childList: true, subtree: true });
    return () => { mutations.disconnect(); observer.disconnect(); };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'history') setActiveTab('history');
  }, []);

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
    trackPageView('directory');
    return () => { mounted = false; };
  }, []);

  const [clock, setClock] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setClock(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const { ongoing, history } = useMemo(() => {
    const active = events.filter((event) => ['upcoming', 'ongoing'].includes(getEventLifecycle(event)))
      .sort((a, b) => a.event_date.localeCompare(b.event_date));
    const past = events.filter((event) => ['completed', 'cancelled'].includes(getEventLifecycle(event)))
      .sort((a, b) => b.event_date.localeCompare(a.event_date));
    return { ongoing: active, history: past };
  }, [events, clock]);

  const visibleEvents = activeTab === 'ongoing' ? ongoing : history;

  return (
    <main className="directory-page">
      <div className="directory-shell">
        <header className="site-page-header">
          <a className="site-page-brand" href="/" aria-label="Fun Game Mini Soccer home"><span className="site-page-brand-mark" /><strong>FUN GAME<br />MINI SOCCER</strong></a>
          <a className="site-page-home-link" href="/"> <AppIcon name="home" size={16} /> <span>Home</span></a>
        </header>
        <section className="directory-hero" data-reveal="hero">
          <div className="directory-hero-copy">
            <span className="directory-eyebrow">MINI SOCCER EVENTS</span>
            <h1>PILIH EVENT.<br /><em>GABUNG MAIN.</em></h1>
            <p>Lihat pertandingan yang sedang dibuka atau nostalgia lewat event yang sudah selesai.</p>
          </div>
          <div className="directory-hero-mark" aria-hidden="true"><AppIcon name="ball" size={120} /></div>
          <div className="directory-hero-bottom">
            <span>MINI SOCCER EVENTS</span>
            <span>PLAY TOGETHER · STAY CONNECTED</span>
          </div>
        </section>

        <section className="directory-content">
          <div className="directory-switcher" data-reveal="switcher" role="tablist" aria-label="Kategori event">
            <button className={activeTab === 'ongoing' ? 'active' : ''} onClick={() => { trackPageView('ongoing_tab'); setActiveTab('ongoing'); }} role="tab" aria-selected={activeTab === 'ongoing'}>
              <span className="switch-icon"><AppIcon name="clock" size={17} /></span> ONGOING EVENT <b>{ongoing.length}</b>
            </button>
            <button className={activeTab === 'history' ? 'active' : ''} onClick={() => { trackPageView('history_tab'); setActiveTab('history'); }} role="tab" aria-selected={activeTab === 'history'}>
              <span className="switch-icon"><AppIcon name="history" size={17} /></span> HISTORY EVENT <b>{history.length}</b>
            </button>
          </div>

          <div className="directory-section-heading" data-reveal="heading">
            <div>
              <span className="directory-eyebrow">{activeTab === 'ongoing' ? 'UPCOMING MATCHES' : 'PAST MATCHES'}</span>
              <h2>{activeTab === 'ongoing' ? 'ONGOING EVENT' : 'HISTORY EVENT'}</h2>
              <p>{activeTab === 'ongoing' ? 'Event yang masih dibuka untuk pendaftaran.' : 'Rekap pertandingan yang sudah selesai diselenggarakan.'}</p>
            </div>
          </div>

          {loading ? (
            <div className="directory-empty"><span className="loading-dot" /> MEMUAT EVENT...</div>
          ) : error ? (
            <div className="directory-empty">{error}</div>
          ) : visibleEvents.length === 0 ? (
            <div className="directory-empty">
              <span className="empty-ball"><AppIcon name="ball" size={36} /></span>
              <strong>{activeTab === 'ongoing' ? 'Belum ada event yang dibuka.' : 'Belum ada history event.'}</strong>
              <p>{activeTab === 'ongoing' ? 'Pantau terus, pertandingan berikutnya segera hadir.' : 'Event yang sudah selesai akan muncul di sini.'}</p>
            </div>
          ) : (
            <div className={activeTab === 'ongoing' ? 'directory-event-list' : 'directory-history-grid'}>
              {visibleEvents.map((event, index) => {
                const capacity = event.capacity || ((event.player_capacity || 0) + (event.goalkeeper_capacity || 0));
                const filled = event.participant_count || 0;
                const percentage = capacity > 0 ? Math.min(100, Math.round((filled / capacity) * 100)) : 0;
                const lifecycle = getEventLifecycle(event);
                const isOpen = event.status === 'open' && lifecycle === 'upcoming';
                const eventLabel = lifecycle === 'cancelled' ? 'EVENT DIBATALKAN' : lifecycle === 'completed' ? 'EVENT COMPLETED' : lifecycle === 'ongoing' ? 'MATCH IN PROGRESS' : isOpen ? 'PENDAFTARAN DIBUKA' : 'PENDAFTARAN DITUTUP';
                const hasPhotoDoc = Boolean(event.photo_documentation_url?.trim());
                const hasVideoDoc = Boolean(event.video_documentation_url?.trim());
                const hasDocs = hasPhotoDoc || hasVideoDoc;
                const docsAreOpen = expandedDocs.includes(event.id);
                const coverImage = event.poster_image_url || event.event_images?.[0];
                return activeTab === 'ongoing' ? (
                  <article className="directory-event-card" key={event.id} data-reveal="event-card">
                    <div className={`directory-event-visual ${coverImage ? 'has-event-photo' : ''}`}>
                      {coverImage ? <img className="directory-event-photo" src={coverImage} alt={`Foto lapangan ${event.venue_name}`} /> : <><div className="visual-grid" /><span className="visual-ball"><AppIcon name="ball" size={48} /></span></>}
                      <span className="history-venue-overlay"><b><AppIcon name="map-pin" size={15} /> {event.venue_name}</b><small><AppIcon name="calendar" size={14} /> {formatDate(event.event_date)} · <AppIcon name="clock" size={14} /> {event.start_time.slice(0, 5)} WIB</small></span>
                    </div>
                    <div className="directory-event-info">
                      <div className="directory-event-status"><i /> {eventLabel}</div>
                      <h3>{event.title}</h3>
                      <div className="directory-meta"><AppIcon name="calendar" size={17} />{formatDate(event.event_date)}</div>
                      <div className="directory-meta"><AppIcon name="clock" size={17} />{event.start_time.slice(0, 5)}{event.end_time ? ` – ${event.end_time.slice(0, 5)}` : ''} WIB</div>
                      <div className="directory-meta"><AppIcon name="map-pin" size={17} />{event.venue_name}</div>
                    </div>
                    <div className="directory-event-stats">
                      <div className="directory-stat-pair">
                        <div><strong>{filled}<small> / {capacity}</small></strong><span>SLOT TERISI</span></div>
                        <div><strong>{event.waiting_count}</strong><span>WAITING LIST</span></div>
                      </div>
                      <div className="directory-progress"><span style={{ width: `${percentage}%` }} /></div>
                      <div className="directory-progress-caption">{percentage}% TERISI</div>
                    </div>
                    <a className="directory-event-cta" href={`/event/${event.slug}`}>{isOpen ? 'LIHAT & GABUNG' : 'LIHAT DETAIL'} <span>→</span></a>
                  </article>
                ) : (
                  <article className="directory-history-card" key={event.id} data-reveal="history-card">
                    <a className={`history-visual ${coverImage ? 'has-event-photo' : ''}`} href={`/event/${event.slug}`} aria-label={`Detail ${event.title}`}>
                      {coverImage ? <img src={coverImage} alt={`Foto lapangan ${event.venue_name}`} /> : <span className="history-visual-fallback"><AppIcon name="ball" size={36} /></span>}
                      <span className="history-venue-overlay"><b><AppIcon name="map-pin" size={15} /> {event.venue_name}</b><small><AppIcon name="calendar" size={14} /> {formatDate(event.event_date)} · <AppIcon name="clock" size={14} /> {event.start_time.slice(0, 5)} WIB</small></span>
                    </a>
                    <div className="history-info">
                      <a className="history-card-detail" href={`/event/${event.slug}`}>
                        <span className="history-badge">{lifecycle === 'cancelled' ? 'CANCELLED' : '✓ SELESAI'}</span>
                        <h3>{event.title}</h3>
                        <p><AppIcon name="calendar" size={15} /> {formatDate(event.event_date)}</p>
                        <p><AppIcon name="players" size={15} /> {filled} PESERTA</p>
                      </a>
                      <div className="history-documentation">
                        <button type="button" className="history-doc-toggle" aria-expanded={docsAreOpen} onClick={() => setExpandedDocs((current) => docsAreOpen ? current.filter((id) => id !== event.id) : [...current, event.id])}>
                          <span className="history-doc-label"><span className="history-doc-folder" aria-hidden="true"><AppIcon name="folder" size={16} /></span> Dokumentasi</span>
                          <AppIcon className="history-doc-chevron" name="chevron-down" size={18} />
                        </button>
                        {docsAreOpen && (
                          hasDocs ? (
                            <div className="history-doc-links">
                              {hasPhotoDoc && <a className="history-doc-photo" href={event.photo_documentation_url!} target="_blank" rel="noopener noreferrer"><AppIcon name="image" size={16} /> Foto</a>}
                              {hasVideoDoc && <a className="history-doc-video" href={event.video_documentation_url!} target="_blank" rel="noopener noreferrer"><AppIcon name="play" size={16} /> Video</a>}
                            </div>
                          ) : <p className="history-doc-empty">Dokumentasi belum tersedia.</p>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="directory-footer" data-reveal="footer">
          <strong>FUN GAME <em>MINI SOCCER</em></strong>
          <span>BUILT FOR THE COMMUNITY · EST. 2026</span>
        </footer>
      </div>
    </main>
  );
}
