'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { trackPageView } from '@/lib/analytics';
import { getEventLifecycle } from '@/lib/event-status';
import AppIcon from '@/lib/AppIcon';
import { LanguageSwitch, useLocale } from '@/lib/locale';
import HomeRecapSections from './HomeRecapSections';

type HomepageBackground = { image_url: string; overlay: 'none' | 'soft' | 'balanced' | 'strong' };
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
  paid_player_count?: number;
  paid_goalkeeper_count?: number;
};

function localDateKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function formatDate(value: string, locale: 'en' | 'id' = 'en') {
  return new Date(`${value}T00:00:00`).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-US', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

function EventArtwork({ event, className = '' }: { event: EventItem; className?: string }) {
  const image = event.poster_image_url || event.event_images?.[0];
  return (
    <div className={`home-event-artwork ${image ? 'has-image' : ''} ${className}`}>
      {image ? <img src={image} alt={event.poster_image_url ? `Poster ${event.title}` : `Photo venue ${event.venue_name}`} /> : (
        <div className="home-artwork-fallback"><span>FUN GAME</span><strong>MINI SOCCER</strong><b><AppIcon name="ball" size={42} /></b></div>
      )}
      <span className="home-artwork-shade" />
    </div>
  );
}

export default function Home() {
  const { t, locale } = useLocale();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [clock, setClock] = useState(Date.now());
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [homepageBackgrounds, setHomepageBackgrounds] = useState<Record<string, HomepageBackground>>({});

  useEffect(() => {
    const updateHeader = () => setHeaderScrolled(window.scrollY > 24);
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
    return () => window.removeEventListener('scroll', updateHeader);
  }, []);

  useEffect(() => {
    let active = true;
    const loadAppearance = () => fetch('/api/homepage-appearance', { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { if (active && result) setHomepageBackgrounds(result.backgrounds || {}); })
      .catch(() => undefined);
    loadAppearance();
    const timer = setInterval(loadAppearance, 60000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  useEffect(() => {
    let mounted = true;
    trackPageView('directory');
    fetch('/api/events', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Failed to load events.');
        if (mounted) setEvents(Array.isArray(result) ? result : []);
      })
      .catch((err) => { if (mounted) setError(err instanceof Error ? err.message : 'Something went wrong.'); })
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
  const sectionBackgroundStyle = (key: string): CSSProperties | undefined => {
    const item = homepageBackgrounds[key];
    if (!item?.image_url) return undefined;
    if (item.overlay === 'none') return { backgroundImage: `url("${item.image_url}")`, backgroundSize: 'cover', backgroundPosition: 'center' };
    const strength = item.overlay === 'soft' ? 0.48 : item.overlay === 'strong' ? 0.84 : 0.68;
    return {
      backgroundImage: `linear-gradient(135deg, rgba(8,48,35,${strength}) 0%, rgba(244,237,219,${Math.max(0.22, strength - 0.2)}) 100%), url("${item.image_url}")`,
      backgroundSize: 'cover', backgroundPosition: 'center',
    };
  };
  const featuredPlayerCapacity = featured?.player_capacity ?? Math.max(0, (featured?.capacity ?? 0) - (featured?.goalkeeper_capacity ?? 0));
  const featuredKeeperCapacity = featured?.goalkeeper_capacity ?? 0;
  const featuredPlayerCount = featured?.player_count ?? 0;
  const featuredKeeperCount = featured?.goalkeeper_count ?? 0;
  const featuredPaidPlayerCount = featured?.paid_player_count ?? 0;
  const featuredPaidKeeperCount = featured?.paid_goalkeeper_count ?? 0;
  const featuredRegisteredCount = featuredPlayerCount + featuredKeeperCount;
  const featuredPaidCount = Math.min(featuredRegisteredCount, featuredPaidPlayerCount + featuredPaidKeeperCount);
  const featuredUnpaidCount = Math.max(0, featuredRegisteredCount - featuredPaidCount);
  const featuredPaymentPercent = featuredRegisteredCount > 0
    ? Math.round((featuredPaidCount / featuredRegisteredCount) * 100)
    : 0;
  const featuredPaymentTone = featuredPaymentPercent > 66 ? 'is-high'
    : featuredPaymentPercent > 33 ? 'is-medium' : 'is-low';
  const featuredRemainingSlots = Math.max(0, featuredPlayerCapacity - featuredPlayerCount)
    + Math.max(0, featuredKeeperCapacity - featuredKeeperCount);
  const featuredAllSlotsPaid = featuredPaidPlayerCount >= featuredPlayerCapacity
    && featuredPaidKeeperCount >= featuredKeeperCapacity;
  const featuredPaymentQueue = featuredRemainingSlots === 0 && !featuredAllSlotsPaid;
  const featuredFullyBooked = featuredRemainingSlots === 0 && featuredAllSlotsPaid;

  return (
    <main className="home-page">
      <div className="home-shell">
        <header className={`home-header${headerScrolled ? " is-scrolled" : ""}`}>
          <a className="home-brand" href="/" aria-label="ROUND home">
            <img className="round-brand-logo" src="/round-logo.svg" alt="ROUND" />
          </a>
          <nav className="home-nav" aria-label="Navigasi utama">
            <a href="#upcoming">EVENT</a>
            <a href="#history">HISTORY</a>
          </nav>
          <div className="home-header-actions">
            <LanguageSwitch />
            <a className="home-admin-link" href="/admin"><AppIcon name="external-link" size={15} /> <span>Admin</span></a>
          </div>
        </header>

        <section className="home-hero" data-reveal="hero">
          <div className="home-hero-copy">
            <h1>{t('WHERE PEOPLE')}<br /><em>{t('COME TOGETHER')}</em></h1>
            <p>Discover activities, meet new people, and create meaningful experiences.</p>
          </div>
          <div className="home-hero-watermark" aria-hidden="true"><AppIcon name="ball" size={150} /></div>
        </section>

        <section className="home-section home-upcoming" id="upcoming" data-reveal="section">
          <div className="home-section-card" data-home-crop-target="upcoming" style={sectionBackgroundStyle("upcoming")}>
            <div className="home-section-heading">
              <div><h2>{t('Upcoming Matches')}</h2><p>{t('Find your next game and join the match.')}</p></div>
              <a href="/event">View All Events <span>→</span></a>
            </div>
            {loading ? <div className="home-state">{t('Loading event...')}</div> : error ? <div className="home-state">{error}</div> : featured ? (
              <article className="home-featured-event" data-reveal="card">
                <a href={`/event/${featured.slug}`} className="home-featured-image" aria-label={`Lihat ${featured.title}`}>
                  <EventArtwork event={featured} />
                </a>
                <div className="home-featured-details">
                  <span className={`home-open-pill ${featured.status !== 'open' || getEventLifecycle(featured) === 'ongoing' || featuredFullyBooked ? 'is-closed' : featuredPaymentQueue ? 'is-queue' : ''}`}><i /> {getEventLifecycle(featured) === 'ongoing' ? t('Match in Progress') : featuredFullyBooked ? t('Fully Booked') : featuredPaymentQueue ? t('Payment Queue') : featured.status === 'open' ? t('Registration Open') : t('Registration Closed')}</span>
                  <h3>{featured.title}</h3>
                  <div className="home-event-facts">
                    <span><AppIcon name="calendar" size={18} /><b>{formatDate(featured.event_date, locale)}</b></span>
                    <span><AppIcon name="clock" size={18} /><b>{featured.start_time.slice(0, 5)}{featured.end_time ? ` – ${featured.end_time.slice(0, 5)}` : ''} WIB</b></span>
                    <span><AppIcon name="map-pin" size={18} /><b>{featured.venue_name}</b></span>
                  </div>
                  <div className={`home-slot-summary ${featuredPaymentQueue ? 'is-payment-queue' : ''}`} aria-label="Participant slot availability">
                    <div className="home-slot-item">
                      <span className="home-slot-icon" aria-hidden="true"><AppIcon name="player" size={20} /></span>
                      <div><small>{t('Player Slots')}</small><strong><em>{featuredPlayerCount}</em> / {featuredPlayerCapacity}</strong></div>
                    </div>
                    <div className="home-slot-item">
                      <span className="home-slot-icon keeper" aria-hidden="true"><AppIcon name="goalkeeper" size={20} /></span>
                      <div><small>{t('Goalkeeper Slots')}</small><strong><em>{featuredKeeperCount}</em> / {featuredKeeperCapacity}</strong></div>
                    </div>
                    {!featuredPaymentQueue && (
                      <span className={`home-slot-remaining ${featuredFullyBooked ? 'is-full' : ''}`}>
                        {featuredFullyBooked ? t('Fully Booked') : `${t('Sisa')} ${featuredRemainingSlots} Slot`}
                      </span>
                    )}
                  </div>
                  <section className={`home-payment-progress ${featuredPaymentTone}`} aria-label={`Payment progress: ${featuredPaidCount} of ${featuredRegisteredCount} participants paid, ${featuredPaymentPercent} percent`}>
                    <div className="home-payment-progress-head">
                      <div className="home-payment-progress-title"><AppIcon name="wallet" size={17} /><strong>{t('Payment Progress')}</strong></div>
                      <span className="home-payment-percent">{featuredPaymentPercent}% {t('Paid')}</span>
                    </div>
                    <div className="home-payment-progress-stats">
                      <strong>{featuredPaidCount} / {featuredRegisteredCount} {t('Paid')}</strong>
                      <span>{featuredUnpaidCount} {t('Unpaid')}</span>
                    </div>
                    <div className="home-payment-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={featuredPaymentPercent} aria-label="Paid participants">
                      <span style={{ width: `${featuredPaymentPercent}%` }} />
                    </div>
                    {featuredPaymentQueue && (
                      <div className="home-payment-priority" role="note">
                        <strong><AppIcon name="info" size={14} /> WAITING LIST PRIORITY</strong>
                        <span className="home-payment-audience">{t('FOR PLAYERS ON THE WAITING LIST')}</span>
                        <p>{t('Once your payment is confirmed, you will receive priority to move to the active list.')}</p>
                      </div>
                    )}
                  </section>
                  <div className="home-featured-bottom">
                    <div className="home-fee-block"><small>{t('ENTRY FEE')}</small><strong>{featured.fee || 'Contact Admin'}</strong><small className="home-fee-unit">/ Player</small></div>
                    <a href={`/event/${featured.slug}`}>{featured.status === 'open' && getEventLifecycle(featured) === 'upcoming' ? (featuredPaymentQueue || featuredFullyBooked ? t('Join the Queue') : t('Join the Game')) : t('View Details')} <span>→</span></a>
                  </div>
                </div>
              </article>
            ) : (
              <div className="home-state"><strong>{t('No events are currently open.')}</strong><span>{t('Stay tuned for the next match.')}</span></div>
            )}
          </div>
        </section>

        <HomeRecapSections />

        <section className="home-section home-history" id="history" data-reveal="section">
          <div className="home-section-card" data-home-crop-target="history" style={sectionBackgroundStyle("event_history")}>
            <div className="home-section-heading round-home-heading">
              <div className="round-home-title"><span className="round-heading-icon"><AppIcon name="history" size={22}/></span><div><h2>{t('Event History')}</h2><p>{t('Highlights from previous matches.')}</p></div></div>
              <a href="/event?tab=history">View All <span>→</span></a>
            </div>
            {loading ? <div className="home-state">{t('Loading event history...')}</div> : history.length ? (
              <div className="home-history-grid">
                {history.slice(0, 3).map((event) => (
                  <a className="home-history-card" href={`/event/${event.slug}`} key={event.id} data-reveal="history-card">
                    <EventArtwork event={event} />
                    <div className="home-history-info">
                      {getEventLifecycle(event) === 'cancelled' && <span className="home-cancelled-pill">{t('Cancelled')}</span>}
                      <h3>{event.title}</h3>
                      <p><AppIcon name="calendar" size={14} /> {formatDate(event.event_date, locale)}</p>
                      <p><AppIcon name="map-pin" size={14} /> {event.venue_name}</p>
                      <span className="home-history-link">View Details →</span>
                    </div>
                  </a>
                ))}
              </div>
            ) : !loading && <div className="home-state">{t('Completed events will appear here.')}</div>}
          </div>
        </section>


        <footer className="home-footer" data-reveal="footer"><strong>FUN GAME <em>MINI SOCCER</em></strong><span>MINI SOCCER EVENTS · EST. 2026</span></footer>
      </div>
    </main>
  );
}
