'use client';

import { useEffect, useMemo, useState } from 'react';
import { trackPageView } from '@/lib/analytics';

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
  participant_count?: number;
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
        <div className="home-artwork-fallback"><span>FUN GAME</span><strong>MINI SOCCER</strong><b>⚽</b></div>
      )}
      <span className="home-artwork-shade" />
      <span className="home-artwork-title">{event.title}</span>
    </div>
  );
}

export default function Home() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  const today = localDateKey();
  const { upcoming, history } = useMemo(() => {
    const next = events
      .filter((event) => event.status === 'open' && event.event_date >= today)
      .sort((a, b) => a.event_date.localeCompare(b.event_date));
    const past = events
      .filter((event) => event.status !== 'open' || event.event_date < today)
      .sort((a, b) => b.event_date.localeCompare(a.event_date));
    return { upcoming: next, history: past };
  }, [events, today]);

  const featured = upcoming[0];

  return (
    <main className="home-page">
      <div className="home-shell">
        <header className="home-header">
          <a className="home-brand" href="/" aria-label="Fun Game Mini Soccer home">
            <span className="home-brand-mark" />
            <strong>FUN GAME<br />MINI SOCCER</strong>
          </a>
          <nav className="home-nav" aria-label="Navigasi utama">
            <a href="#upcoming">EVENT</a>
            <a href="#history">HISTORY</a>
          </nav>
          <a className="home-admin-link" href="/admin">↗ <span>Admin</span></a>
        </header>

        <section className="home-hero">
          <div className="home-hero-copy">
            <span className="home-eyebrow">MATCHDAY • EVENT</span>
            <h1>FUN GAME<br /><em>MINI SOCCER</em></h1>
            <p>Temukan pertandingan berikutnya, lihat keseruan event sebelumnya, dan daftarkan diri untuk bermain.</p>
            <div className="home-hero-actions">
              <a className="home-button primary" href="#upcoming">Lihat Event Aktif <span>↗</span></a>
              <a className="home-button secondary" href="#history">Riwayat Event <span>↘</span></a>
            </div>
          </div>
          <div className="home-hero-watermark" aria-hidden="true">⚽</div>
        </section>

        <section className="home-section home-upcoming" id="upcoming">
          <div className="home-section-heading">
            <div><span className="home-eyebrow">UPCOMING MATCHES</span><h2>Event Berikutnya</h2><p>Pertandingan yang sedang dibuka untuk pendaftaran.</p></div>
            <a href="/event">Lihat Semua Event <span>→</span></a>
          </div>
          {loading ? <div className="home-state">Memuat event...</div> : error ? <div className="home-state">{error}</div> : featured ? (
            <article className="home-featured-event">
              <a href={`/event/${featured.slug}`} className="home-featured-image" aria-label={`Lihat ${featured.title}`}>
                <EventArtwork event={featured} />
              </a>
              <div className="home-featured-details">
                <span className="home-open-pill"><i /> Pendaftaran Dibuka</span>
                <h3>{featured.title}</h3>
                <div className="home-event-facts">
                  <span>▦ <b>{formatDate(featured.event_date)}</b></span>
                  <span>◷ <b>{featured.start_time.slice(0, 5)}{featured.end_time ? ` – ${featured.end_time.slice(0, 5)}` : ''} WIB</b></span>
                  <span>⌖ <b>{featured.venue_name}</b></span>
                </div>
                <div className="home-featured-bottom">
                  <div><small>HTM</small><strong>{featured.fee || 'Hubungi admin'}</strong><small>/ Pemain</small></div>
                  <a href={`/event/${featured.slug}`}>Daftar Sekarang <span>→</span></a>
                </div>
              </div>
            </article>
          ) : (
            <div className="home-state"><strong>Belum ada event yang dibuka.</strong><span>Pantau terus, pertandingan berikutnya segera hadir.</span></div>
          )}
        </section>

        <section className="home-section home-history" id="history">
          <div className="home-section-heading">
            <div><span className="home-eyebrow">PAST MATCHES</span><h2>Riwayat Event</h2><p>Dokumentasi pertandingan sebelumnya.</p></div>
            <a href="/event">Lihat Semua <span>→</span></a>
          </div>
          {loading ? <div className="home-state">Memuat riwayat event...</div> : history.length ? (
            <div className="home-history-grid">
              {history.slice(0, 3).map((event) => (
                <a className="home-history-card" href={`/event/${event.slug}`} key={event.id}>
                  <EventArtwork event={event} />
                  <div className="home-history-info">
                    <span className="home-completed-pill">Completed</span>
                    <h3>{event.title}</h3>
                    <p>▦ {formatDate(event.event_date)}</p>
                    <p>⌖ {event.venue_name}</p>
                    <span className="home-history-link">Lihat detail →</span>
                  </div>
                </a>
              ))}
            </div>
          ) : !loading && <div className="home-state">Event yang sudah selesai akan muncul di sini.</div>}
        </section>

        <section className="home-contact">
          <div className="home-contact-icon">◉</div>
          <div><strong>Punya Pertanyaan?</strong><p>Hubungi kami via WhatsApp untuk informasi seputar event dan pendaftaran.</p></div>
          <a href="https://wa.me/6282242242667?text=Halo%20Fun%20Game%20Mini%20Soccer%2C%20saya%20ingin%20bertanya%20tentang%20event." target="_blank" rel="noopener noreferrer">Chat WhatsApp ↗</a>
        </section>

        <footer className="home-footer"><strong>FUN GAME <em>MINI SOCCER</em></strong><span>MINI SOCCER EVENTS · EST. 2026</span></footer>
      </div>
      <a className="home-whatsapp-float" href="https://wa.me/6282242242667?text=Halo%20Fun%20Game%20Mini%20Soccer%2C%20saya%20ingin%20bertanya%20tentang%20event." target="_blank" rel="noopener noreferrer" aria-label="Chat via WhatsApp">
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.2A12.4 12.4 0 0 0 5.4 22l-1.6 6 6.2-1.6A12.5 12.5 0 1 0 16 3.2Zm0 22.5c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A10.1 10.1 0 1 1 16 25.7Zm5.5-7.6c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-.9 1.1-.3.2-.6.1a8.3 8.3 0 0 1-2.5-1.5 9.3 9.3 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.3.3-.5s0-.4 0-.5-.7-1.7-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.4 1 2.8 1.1 3 .2.4 1.9 2.9a11.3 11.3 0 0 0 4.5 3.9c.6.3 1.1.5 1.5.6.6.2 1.2.2 1.6.1.5-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4s-.2-.3-.5-.5Z" /></svg>
      </a>
    </main>
  );
}
