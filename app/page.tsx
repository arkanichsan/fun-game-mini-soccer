'use client';

import { useEffect, useMemo, useState } from 'react';
import { trackPageView } from '@/lib/analytics';
import { getEventLifecycle } from '@/lib/event-status';
import AppIcon from '@/lib/AppIcon';
import HomeRecapSections from './HomeRecapSections';

type EventItem = {
  id: string;
  slug: string;
  title: string;
  event_date: string;
  start_time: string;
  end_time?: string | null;
  venue_name: string;
  venue_address?: string;
  event_images?: string[] | null;
  poster_image_url?: string | null;
  fee?: string | null;
  status: string;
  lifecycle_status?: string | null;
  participant_count?: number;
  player_capacity?: number;
  goalkeeper_capacity?: number;
  capacity?: number;
  player_count?: number;
  goalkeeper_count?: number;
};

function localDateKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

function EventArtwork({ event, className = '' }: { event: EventItem; className?: string }) {
  const image = event.poster_image_url || event.event_images?.[0];
  return (
    <div className={`home-event-artwork ${image ? 'has-image' : ''} ${className}`}>
      {image ? <img src={image} alt={event.poster_image_url ? `Poster ${event.title}` : `Foto venue ${event.venue_name}`} /> : (
        <div className="home-artwork-fallback"><span>FUN GAME</span><strong>MINI SOCCER</strong><b><AppIcon name="ball" size={42} /></b></div>
      )}
      <span className="home-artwork-shade" />
    </div>
  );
}

export default function Home() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [clock, setClock] = useState(Date.now());
  const [headerScrolled, setHeaderScrolled] = useState(false);

  useEffect(() => {
    const updateHeader = () => setHeaderScrolled(window.scrollY > 24);
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
    return () => window.removeEventListener('scroll', updateHeader);
  }, []);

  useEffect(() => {
    let mounted = true;
    trackPageView('directory');
    fetch('/api/events', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Gagal memuat event.');
        if (mounted) setEvents(Array.isArray(result) ? result : []);
      })
      .catch((err) => { if (mounted) setError(err instanceof Error ? err.message : 'Terjadi kesalahan.'); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => { const timer = setInterval(() => setClock(Date.now()), 30000); return () => clearInterval(timer); }, []);

  // Switch the sticky homepage header to its light state after the page starts scrolling.
  useEffect(() => {
    const header = document.querySelector('.home-header');
    if (!header) return;
    const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
    return () => window.removeEventListener('scroll', updateHeader);
  }, []);

  // Reveal homepage sections and event cards, including cards rendered after the API response.
  useEffect(() => {
    const page = document.querySelector('.home-page');
    if (!page) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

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

    return () => {
      mutations.disconnect();
      observer.disconnect();
    };
  }, []);

  // Refresh public participant counts periodically so slot availability stays current.
  useEffect(() => {
    const timer = setInterval(() => {
      fetch('/api/events', { cache: 'no-store' })
        .then(async (response) => {
          if (!response.ok) return;
          const result = await response.json();
          if (Array.isArray(result)) setEvents(result);
        })
        .catch(() => undefined);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const { upcoming, history } = useMemo(() => {
    const next = events
      .filter((event) => getEventLifecycle(event) === 'upcoming')
      .sort((a, b) => a.event_date.localeCompare(b.event_date));
    const past = events
      .filter((event) => ['completed', 'cancelled'].includes(getEventLifecycle(event)))
      .sort((a, b) => b.event_date.localeCompare(a.event_date));
    return { upcoming: next, history: past };
  }, [events, clock]);

  const featured = upcoming[0];
  const featuredPlayerCapacity = featured?.player_capacity ?? Math.max(0, (featured?.capacity ?? 0) - (featured?.goalkeeper_capacity ?? 0));
  const featuredKeeperCapacity = featured?.goalkeeper_capacity ?? 0;
  const featuredPlayerCount = featured?.player_count ?? 0;
  const featuredKeeperCount = featured?.goalkeeper_count ?? 0;
  const featuredRemainingSlots = Math.max(0, featuredPlayerCapacity - featuredPlayerCount)
    + Math.max(0, featuredKeeperCapacity - featuredKeeperCount);

  return (
    <main className="home-page">
      <div className="home-shell">
        <header className={`home-header${headerScrolled ? " is-scrolled" : ""}`}>
          <a className="home-brand" href="/" aria-label="Fun Game Mini Soccer home">
            <span className="home-brand-mark" />
            <strong>FUN GAME<br />MINI SOCCER</strong>
          </a>
          <nav className="home-nav" aria-label="Navigasi utama">
            <a href="#upcoming">EVENT</a>
            <a href="#history">HISTORY</a>
          </nav>
          <a className="home-admin-link" href="/admin"><AppIcon name="external-link" size={15} /> <span>Admin</span></a>
        </header>

        <section className="home-hero" data-reveal="hero">
          <div className="home-hero-copy">
            <span className="home-eyebrow">MATCHDAY • EVENT</span>
            <h1>FUN GAME<br /><em>MINI SOCCER</em></h1>
            <p>Temukan pertandingan berikutnya, lihat keseruan event sebelumnya, dan daftarkan diri untuk bermain.</p>
          </div>
          <div className="home-hero-watermark" aria-hidden="true"><AppIcon name="ball" size={150} /></div>
        </section>

        <section className="home-section home-upcoming" id="upcoming" data-reveal="section">
          <div className="home-section-card">
            <div className="home-section-heading">
              <div><span className="home-eyebrow">UPCOMING MATCHES</span><h2>Event Berikutnya</h2><p>Jadwal pertandingan mendatang.</p></div>
              <a href="/event">Lihat Semua Event <span>→</span></a>
            </div>
            {loading ? <div className="home-state">Memuat event...</div> : error ? <div className="home-state">{error}</div> : featured ? (
              <article className="home-featured-event" data-reveal="card">
                <a href={`/event/${featured.slug}`} className="home-featured-image" aria-label={`Lihat ${featured.title}`}>
                  <EventArtwork event={featured} />
                </a>
                <div className="home-featured-details">
                  <span className={`home-open-pill ${featured.status !== 'open' || getEventLifecycle(featured) === 'ongoing' ? 'is-closed' : ''}`}><i /> {getEventLifecycle(featured) === 'ongoing' ? 'Pertandingan Berlangsung' : featured.status === 'open' ? 'Pendaftaran Dibuka' : 'Pendaftaran Ditutup'}</span>
                  <h3>{featured.title}</h3>
                  <div className="home-event-facts">
                    <span><AppIcon name="calendar" size={18} /><b>{formatDate(featured.event_date)}</b></span>
                    <span><AppIcon name="clock" size={18} /><b>{featured.start_time.slice(0, 5)}{featured.end_time ? ` – ${featured.end_time.slice(0, 5)}` : ''} WIB</b></span>
                    <span><AppIcon name="map-pin" size={18} /><b>{featured.venue_name}</b></span>
                  </div>
                  <div className="home-slot-summary" aria-label="Ketersediaan slot peserta">
                    <div className="home-slot-item">
                      <span className="home-slot-icon" aria-hidden="true"><AppIcon name="player" size={20} /></span>
                      <div><small>Slot Pemain</small><strong><em>{featuredPlayerCount}</em> / {featuredPlayerCapacity}</strong></div>
                    </div>
                    <div className="home-slot-item">
                      <span className="home-slot-icon keeper" aria-hidden="true"><AppIcon name="goalkeeper" size={20} /></span>
                      <div><small>Slot Kiper</small><strong><em>{featuredKeeperCount}</em> / {featuredKeeperCapacity}</strong></div>
                    </div>
                    <span className={`home-slot-remaining ${featuredRemainingSlots === 0 ? 'is-full' : ''}`}>
                      {featuredRemainingSlots === 0 ? 'Kuota Penuh' : `Sisa ${featuredRemainingSlots} Slot`}
                    </span>
                  </div>
                  <div className="home-featured-bottom">
                    <div className="home-fee-block"><small>HTM</small><strong>{featured.fee || 'Hubungi admin'}</strong><small className="home-fee-unit">/ Pemain</small></div>
                    <a href={`/event/${featured.slug}`}>{featured.status === 'open' && getEventLifecycle(featured) === 'upcoming' ? (featuredRemainingSlots === 0 ? 'Daftar Waiting List' : 'Daftar Sekarang') : 'Lihat Detail'} <span>→</span></a>
                  </div>
                </div>
              </article>
            ) : (
              <div className="home-state"><strong>Belum ada event yang dibuka.</strong><span>Pantau terus, pertandingan berikutnya segera hadir.</span></div>
            )}
          </div>
        </section>

        <HomeRecapSections />

        <section className="home-section home-history" id="history" data-reveal="section">
          <div className="home-section-card">
            <div className="home-section-heading">
              <div><span className="home-eyebrow">PAST MATCHES</span><h2>Riwayat Event</h2><p>Dokumentasi pertandingan sebelumnya.</p></div>
              <a href="/event?tab=history">Lihat Semua <span>→</span></a>
            </div>
            {loading ? <div className="home-state">Memuat riwayat event...</div> : history.length ? (
              <div className="home-history-grid">
                {history.slice(0, 3).map((event) => (
                  <a className="home-history-card" href={`/event/${event.slug}`} key={event.id} data-reveal="history-card">
                    <EventArtwork event={event} />
                    <div className="home-history-info">
                      {getEventLifecycle(event) === 'cancelled' && <span className="home-cancelled-pill">Cancelled</span>}
                      <h3>{event.title}</h3>
                      <p><AppIcon name="calendar" size={14} /> {formatDate(event.event_date)}</p>
                      <p><AppIcon name="map-pin" size={14} /> {event.venue_name}</p>
                      <span className="home-history-link">Lihat detail →</span>
                    </div>
                  </a>
                ))}
              </div>
            ) : !loading && <div className="home-state">Event yang sudah selesai akan muncul di sini.</div>}
          </div>
        </section>


        <footer className="home-footer" data-reveal="footer"><strong>FUN GAME <em>MINI SOCCER</em></strong><span>MINI SOCCER EVENTS · EST. 2026</span></footer>
      </div>
    </main>
  );
}
