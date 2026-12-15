'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { trackPageView } from '@/lib/analytics';
import { getEventLifecycle } from '@/lib/event-status';
import AppIcon from '@/lib/AppIcon';
import { LanguageSwitch, useLocale } from '@/lib/locale';

type EventData = {
  id: string;
  slug: string;
  title: string;
  event_date: string;
  start_time: string;
  end_time?: string;
  venue_name: string;
  venue_address: string;
  maps_url?: string;
  facilities: string[];
  event_images?: string[];
  capacity: number;
  player_capacity: number;
  goalkeeper_capacity: number;
  fee?: string;
  description?: string;
  status: string;
  lifecycle_status?: string | null;
  photo_documentation_url?: string | null;
  video_documentation_url?: string | null;
};

function getFacilityIcon(label: string) {
  const value = label.toLowerCase();
  if (value.includes('air mineral') || value.includes('water')) return 'droplets';
  if (value.includes('videografer') || value.includes('video')) return 'video';
  if (value.includes('fotografer') || value.includes('photographer') || value.includes('foto')) return 'camera';
  if (value.includes('wasit') || value.includes('referee')) return 'whistle';
  if (value.includes('pisang') || value.includes('banana')) return 'banana';
  if (value.includes('snack')) return 'sandwich';
  return 'image';
}

type Participant = {
  id: string;
  name: string;
  role: 'player' | 'goalkeeper';
  paid: boolean;
  created_at: string;
};

type WaitingEntry = Participant;

export default function EventPage() {
  const { t, locale } = useLocale();
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [event, setEvent] = useState<EventData | null>(null);
  const [people, setPeople] = useState<Participant[]>([]);
  const [waitingList, setWaitingList] = useState<WaitingEntry[]>([]);
  const [name, setName] = useState('');
  const [role, setRole] = useState<'player' | 'goalkeeper'>('player');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [activeGalleryImage, setActiveGalleryImage] = useState(0);

  useEffect(() => {
    if (loading) return;
    const header = document.querySelector('.site-page-header');
    if (!header) return;
    const update = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [loading]);

  async function refresh() {
    const r = await fetch(`/api/events/${slug}`, { cache: 'no-store' });
    const d = await r.json();

    if (r.ok) {
      setEvent(d.event);
      setPeople(d.participants || []);
      setWaitingList(d.waiting_list || []);
    } else {
      setNotice(d.error || 'Event not found.');
    }

    setLoading(false);
  }

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = document.querySelector('.event-shell');
    if (!root) return;
    root.classList.add('motion-ready');
    if (!('IntersectionObserver' in window)) {
      root.querySelectorAll('[data-reveal]').forEach((target) => target.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -18px 0px' });
    const observeTargets = (scope: ParentNode) => {
      scope.querySelectorAll('[data-reveal]:not(.is-visible)').forEach((target) => observer.observe(target));
    };
    observeTargets(root);
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement) {
          if (node.matches('[data-reveal]')) observer.observe(node);
          observeTargets(node);
        }
      }));
    });
    mutations.observe(root, { childList: true, subtree: true });
    return () => { mutations.disconnect(); observer.disconnect(); };
  }, [loading]);

  useEffect(() => {
    trackPageView('event_detail', slug);
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [slug]);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setNotice('');

    const r = await fetch(`/api/events/${slug}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, role }),
    });
    const d = await r.json();

    setSending(false);

    if (!r.ok) {
      setNotice(d.error || 'Registration failed.');
      return;
    }

    setName('');
    setNotice(d.waiting_list
      ? 'This position is full. You have been added to the waiting list!'
      : 'You have been added to the participant list!');
    refresh();
  }

  if (loading) {
    return (
      <main className="shell">
        <div className="loading">{t('Loading event...')}</div>
      </main>
    );
  }

  if (!event) {
    return (
      <main className="shell">
        <div className="loading">{notice || 'Event not found.'}</div>
      </main>
    );
  }

  // Paid participants appear first; within each payment group, preserve original signup order.
  const sortByPaymentThenSignup = (list: Participant[]) =>
    [...list].sort((a, b) => {
      if (a.paid !== b.paid) return a.paid ? -1 : 1;
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });

  const players = sortByPaymentThenSignup(people.filter((p) => (p.role || 'player') === 'player'));
  const keepers = sortByPaymentThenSignup(people.filter((p) => p.role === 'goalkeeper'));
  const playerLimit = event.player_capacity ?? event.capacity;
  const keeperLimit = event.goalkeeper_capacity ?? 0;
  const selectedFull =
    role === 'player'
      ? players.length >= playerLimit
      : keepers.length >= keeperLimit;
  const waitingPlayers = waitingList.filter((p) => p.role === 'player');
  const waitingKeepers = waitingList.filter((p) => p.role === 'goalkeeper');
  const lifecycle = getEventLifecycle(event);
  const registrationAvailable = lifecycle === 'upcoming' && event.status === 'open';

  const date = new Date(`${event.event_date}T00:00:00`).toLocaleDateString(
    locale === 'id' ? 'id-ID' : 'en-US',
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    },
  );

  // Event description contains the registration notes / terms.
  // Split separate dash-led instructions into readable list items.
  const registrationNotes = (event.description || '')
    .split(/\s+-\s+|\r?\n/)
    .map((item) => item.replace(/^\s*[-•]\s*/, '').trim())
    .filter(Boolean);

  return (
    <main className="event-shell">
      <header className="site-page-header">
        <a className="site-page-brand" href="/" aria-label="ROUND home"><img className="round-brand-logo" src="/round-logo.svg" alt="ROUND" /></a>
        <div className="site-page-header-actions">
          <LanguageSwitch />
          <a className="site-page-home-link" href="/"><AppIcon name="home" size={16} /> <span>{t('Home')}</span></a>
        </div>
      </header>
      <header className="event-hero" data-reveal="hero">
        <div className="topline">
          <span className="brand-mark">FG / MATCHDAY</span>
          <span className="status">
            ● {lifecycle === 'cancelled' ? t('EVENT CANCELLED') : lifecycle === 'completed' ? t('EVENT COMPLETED') : lifecycle === 'ongoing' ? t('MATCH IN PROGRESS') : event.status === 'open' ? t('REGISTRATION OPEN') : t('REGISTRATION CLOSED')}
          </span>
        </div>

        <div className="hero-copy">
          <span className="eyebrow">{t("LET'S PLAY TOGETHER")}</span>
          <h1>{event.title}</h1>
        </div>

          {!!event.event_images?.length && (
            <div className="event-photo-gallery" data-reveal="gallery" aria-label={t("Venue photo gallery")}>
              <div className="event-photo-main">
                <img src={event.event_images[Math.min(activeGalleryImage, event.event_images.length - 1)]} alt={`Venue photo ${activeGalleryImage + 1}`} />
                <span className="event-photo-counter">{activeGalleryImage + 1} / {event.event_images.length}</span>
                {event.event_images.length > 1 && <>
                  <button type="button" className="event-photo-nav prev" aria-label={t("Previous photo")} onClick={() => setActiveGalleryImage((activeGalleryImage - 1 + event.event_images!.length) % event.event_images!.length)}>‹</button>
                  <button type="button" className="event-photo-nav next" aria-label={t("Next photo")} onClick={() => setActiveGalleryImage((activeGalleryImage + 1) % event.event_images!.length)}>›</button>
                </>}
              </div>
              {event.event_images.length > 1 && <div className="event-photo-thumbs">{event.event_images.map((url, index) => <button type="button" key={url} className={activeGalleryImage === index ? 'active' : ''} onClick={() => setActiveGalleryImage(index)} aria-label={`View photo ${index + 1}`}><img src={url} alt={`Venue thumbnail ${index + 1}`} /></button>)}</div>}
            </div>
          )}

        {/* Match information follows the field photo gallery. */}
        <div className="hero-match-info" data-reveal="info">
          <div className="hero-match-row">
            <span className="hero-match-icon" aria-hidden="true"><AppIcon name="calendar" size={20} /></span>
            <div>
              <span className="hero-match-label">{t('MATCH DATE')}</span>
              <strong>{date}</strong>
            </div>
          </div>

          <div className="hero-match-row">
            <span className="hero-match-icon" aria-hidden="true"><AppIcon name="clock" size={20} /></span>
            <div>
              <span className="hero-match-label">{t('KICK-OFF TIME')}</span>
              <strong>
                {event.start_time.slice(0, 5)} WIB
                {event.end_time ? ` – ${event.end_time.slice(0, 5)} WIB` : ''}
              </strong>
            </div>
          </div>

          <div className="hero-match-row">
            <span className="hero-match-icon" aria-hidden="true"><AppIcon name="map-pin" size={20} /></span>
            <div className="hero-match-location">
              <span className="hero-match-label">{t('MATCH LOCATION')}</span>
              <strong>{event.venue_name}</strong>
              <span className="hero-match-address">{event.venue_address}</span>
              {event.maps_url && (
                <a
                  className="hero-match-link"
                  href={event.maps_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Get directions <AppIcon name="external-link" size={19} />
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="hero-stats" data-reveal="stats">
          <div>
            <b>
              {people.length}
              <small>/{event.capacity}</small>
            </b>
            <span>{t('REGISTERED PARTICIPANTS')}</span>
          </div>
          <div>
            <b>{event.fee || '—'}</b>
            <span>{t('ENTRY FEE / PLAYER')}</span>
          </div>
        </div>
      </header>

      <section className="facility-section" data-reveal="section">
        <article className="panel" data-reveal="panel">
          <div className="section-heading">

            <h2>{t('Facilities')}</h2>
          </div>
          {event.facilities?.length ? (
            <div className="facility-list">
              {event.facilities.map((f, i) => (
                <span className="facility" key={i}>
                  <i><AppIcon name={getFacilityIcon(f)} size={18} /></i>
                  {f}
                </span>
              ))}
            </div>
          ) : (
            <p className="muted">{t('No facilities have been added yet.')}</p>
          )}
        </article>
      </section>

      {(event.photo_documentation_url || event.video_documentation_url) && (
        <section className="event-documentation-public" data-reveal="section">
          <div className="event-documentation-heading"><div><h2>{t('Event Documentation')}</h2><p>{t('Relive the highlights from this match.')}</p></div></div>
          <div className="event-documentation-actions">
            {event.photo_documentation_url && <a className="event-documentation-button photo" href={event.photo_documentation_url} target="_blank" rel="noopener noreferrer"><span><AppIcon name="image" size={22} /></span><b>Photo</b><small>{t('Match photos')}</small><i><AppIcon name="external-link" size={17} /></i></a>}
            {event.video_documentation_url && <a className="event-documentation-button video" href={event.video_documentation_url} target="_blank" rel="noopener noreferrer"><span><AppIcon name="play" size={22} /></span><b>Video</b><small>{t('Match videos')}</small><i><AppIcon name="external-link" size={17} /></i></a>}
          </div>
        </section>
      )}

      <section className="content-grid" data-reveal="content">
        <div className="main-column">
          <article className="panel" data-reveal="panel">
            <div className="section-heading">

              <h2>{t('Participants')}</h2>
              <span className="count-pill">
                {people.length} / {event.capacity}
              </span>
            </div>

            <div className="role-summary">
              <b>Player {players.length}/{playerLimit}</b>
              <b>Goalkeeper {keepers.length}/{keeperLimit}</b>
            </div>

            <div className="progress">
              <span
                style={{
                  width: `${Math.min(
                    100,
                    event.capacity ? (people.length / event.capacity) * 100 : 0,
                  )}%`,
                }}
              />
            </div>

            <h3 className="list-subtitle">
              PLAYERS ({players.length}/{playerLimit})
            </h3>
            {players.length ? (
              <ol className="players">
                {players.map((p, i) => (
                  <li key={p.id} data-reveal="participant">
                    <span className="player-no">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <strong>{p.name}</strong>
                    <span
                      className={`payment-public ${
                        p.paid ? 'is-paid' : 'is-unpaid'
                      }`}
                    >
                      {p.paid ? 'PAID' : 'UNPAID'}
                    </span>
                    <span className="joined">PLAYER</span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="empty">{t('No players yet.')}</div>
            )}

            <h3 className="list-subtitle">
              GOALKEEPERS ({keepers.length}/{keeperLimit})
            </h3>
            {keepers.length ? (
              <ol className="players">
                {keepers.map((p, i) => (
                  <li key={p.id} data-reveal="participant">
                    <span className="player-no">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <strong>{p.name}</strong>
                    <span
                      className={`payment-public ${
                        p.paid ? 'is-paid' : 'is-unpaid'
                      }`}
                    >
                      {p.paid ? 'PAID' : 'UNPAID'}
                    </span>
                    <span className="joined">{t('KEEPER')}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="empty">{t('No goalkeepers yet.')}</div>
            )}

            <div className="public-waiting-list">
              <div className="public-waiting-head">
                <div>
                  <h3>{t('WAITING LIST')}</h3>
                  <span>{waitingList.length} people on the waiting list</span>
                </div>
                <span className="waiting-live">● LIVE</span>
              </div>
              {waitingList.length ? (
                <>
                  {waitingPlayers.length > 0 && (
                    <div className="public-waiting-group">
                      <b>PLAYERS ({waitingPlayers.length})</b>
                      <ol>
                        {waitingPlayers.map((p, i) => <li key={p.id} data-reveal="participant"><span>{String(i + 1).padStart(2, '0')}</span><strong>{p.name}</strong><small>{p.paid ? 'PAID' : 'WAITING FOR A SLOT'}</small></li>)}
                      </ol>
                    </div>
                  )}
                  {waitingKeepers.length > 0 && (
                    <div className="public-waiting-group">
                      <b>GOALKEEPERS ({waitingKeepers.length})</b>
                      <ol>
                        {waitingKeepers.map((p, i) => <li key={p.id} data-reveal="participant"><span>{String(i + 1).padStart(2, '0')}</span><strong>{p.name}</strong><small>{p.paid ? 'PAID' : 'WAITING FOR A SLOT'}</small></li>)}
                      </ol>
                    </div>
                  )}
                </>
              ) : <p className="empty">{t('The waiting list is empty.')}</p>}
            </div>
          </article>
        </div>

        <aside className="side-column">
          {registrationAvailable ? <article className="join-card" data-reveal="join">
            <span className="eyebrow">{t('SECURE YOUR SPOT')}</span>
            <h2>
              Join the
              <br />
              <em>{t('game.')}</em>
            </h2>
            <p>{t('Enter your name and select a role. If the quota is full, you will automatically be added to the waiting list.')}</p>

            <form onSubmit={join}>
              <label htmlFor="player-role">{t('POSITION')}</label>
              <select
                id="player-role"
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as 'player' | 'goalkeeper')
                }
                disabled={event.status !== 'open'}
              >
                <option value="player">
                  Player ({players.length}/{playerLimit})
                </option>
                <option value="goalkeeper">
                  Goalkeeper ({keepers.length}/{keeperLimit})
                </option>
              </select>

              <label htmlFor="player-name">{t('PARTICIPANT NAME')}</label>
              <input
                id="player-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex"
                minLength={2}
                maxLength={50}
                required
                disabled={event.status !== 'open'}
              />

              <button
                className="button dark"
                disabled={
                  sending || event.status !== 'open'
                }
              >
                {sending ? 'REGISTERING...' : selectedFull ? 'JOIN WAITING LIST  →' : 'JOIN NOW  →'}
              </button>
            </form>

            {notice && <p className="notice">{notice}</p>}

            {/* Registration notes are intentionally placed below the CTA. */}
            {registrationNotes.length > 0 && (
              <div className="registration-notes">
                <span className="registration-notes-title">
                  REGISTRATION NOTES
                </span>
                <ul>
                  {registrationNotes.map((note, index) => (
                    <li key={index}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="privacy">
              🔒 Participants cannot edit or remove a name after registering.
            </div>
          </article> : <article className="join-card event-status-card"><span className="eyebrow">{t('MATCHDAY STATUS')}</span><h2>{lifecycle === 'cancelled' ? 'Event cancelled.' : lifecycle === 'completed' ? 'Event completed.' : lifecycle === 'ongoing' ? 'The match is in progress.' : 'Registration is closed.'}</h2><p>{lifecycle === 'cancelled' ? 'This event will not take place.' : lifecycle === 'completed' ? 'Thank you to all participants. Match documentation is available above if it has been uploaded.' : lifecycle === 'ongoing' ? 'Registration is closed because the match is in progress.' : 'Registration for this event has been closed by the organizer.'}</p></article>}

        </aside>
      </section>

      <footer className="event-footer" data-reveal="footer">
        FUN GAME MINI SOCCER <span>{t('MINI SOCCER EVENTS')}</span>
      </footer>
    </main>
  );
}
