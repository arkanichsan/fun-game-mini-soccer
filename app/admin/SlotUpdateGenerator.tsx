'use client';

import { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import AppIcon from '@/lib/AppIcon';

type Participant = {
  id: string;
  name: string;
  role?: string;
  paid?: boolean;
};

type WaitingEntry = {
  id: string;
  name: string;
  role?: string;
  paid?: boolean;
};

type EventData = {
  id: string;
  title: string;
  event_date?: string;
  start_time?: string;
  end_time?: string;
  venue_name?: string;
  venue_address?: string;
  fee?: string | number;
  facilities?: string[] | string;
  player_capacity?: number;
  goalkeeper_capacity?: number;
  capacity?: number;
  participants?: Participant[];
  event_waiting_list?: WaitingEntry[];
};

type Props = {
  event: EventData;
};

export default function SlotUpdateGenerator({ event: selectedEvent }: Props) {
  const [downloading, setDownloading] = useState(false);
  const [posterDataUrl, setPosterDataUrl] = useState<string | null>(null);
  const posterRef = useRef<HTMLDivElement>(null);



  if (!selectedEvent) {
    return (
      <section style={styles.wrapper}>
        <span style={styles.eyebrow}>05 / EVENT MANAGEMENT</span>
        <h2 style={styles.sectionTitle}>Slot Update Generator</h2>
        <p style={styles.description}>No events available for poster generation.</p>
      </section>
    );
  }

  const participants = selectedEvent.participants ?? [];
  const players = participants.filter((person) => person.role !== 'goalkeeper');
  const keepers = participants.filter((person) => person.role === 'goalkeeper');
  const waitingEntries = selectedEvent.event_waiting_list ?? [];
  const waitingPlayers = waitingEntries.filter((person) => person.role !== 'goalkeeper');
  const waitingKeepers = waitingEntries.filter((person) => person.role === 'goalkeeper');

  const playerCapacity = selectedEvent.player_capacity ?? 28;
  const keeperCapacity = selectedEvent.goalkeeper_capacity ?? 4;
  const totalCapacity = playerCapacity + keeperCapacity;
  const totalRegistered = players.length + keepers.length;
  const playerRemaining = Math.max(0, playerCapacity - players.length);
  const keeperRemaining = Math.max(0, keeperCapacity - keepers.length);

  const facilities = Array.isArray(selectedEvent.facilities)
    ? selectedEvent.facilities
    : (selectedEvent.facilities ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

  function formatDate(date?: string) {
    if (!date) return 'DATE TO BE ANNOUNCED';

    const parsed = new Date(`${date}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return date.toUpperCase();

    return parsed
      .toLocaleDateString('en-US', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
      .toUpperCase();
  }

  function getSlotColor(remaining: number) {
    if (remaining === 0) return '#8b948e';
    if (remaining <= 10) return '#e44d43';
    if (remaining <= 20) return '#d5a928';
    return '#8bc900';
  }

  async function downloadPoster() {
    if (downloading) return;

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    // iOS Safari may ignore synthetic downloads after async canvas rendering.
    // Use a second, direct tap to open the generated image; users can then
    // long-press it or use Share > Save Image.
    if (isIOS && posterDataUrl) {
      const imageWindow = window.open('', '_blank');
      if (imageWindow) {
        imageWindow.document.write(`<html><head><title>Slot Update</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:#111;display:flex;align-items:center;justify-content:center;min-height:100vh"><img src="${posterDataUrl}" alt="Slot Update Poster" style="display:block;max-width:100%;height:auto;object-fit:contain"></body></html>`);
        imageWindow.document.close();
      } else {
        alert('The pop-up was blocked. Allow pop-ups to open the poster, then save it via Share > Save Image.');
      }
      return;
    }

    if (!posterRef.current) return;

    try {
      setDownloading(true);
      const poster = posterRef.current;
      const posterWidth = poster.scrollWidth;
      const posterHeight = poster.scrollHeight;
      const dataUrl = await toPng(poster, {
        // Keep the exported bitmap at the poster's actual CSS dimensions.
        // A 2x bitmap is unnecessarily wide and often opens zoomed/cropped
        // in mobile image viewers.
        width: posterWidth,
        height: posterHeight,
        canvasWidth: posterWidth,
        canvasHeight: posterHeight,
        pixelRatio: 1,
        backgroundColor: '#ffffff',
        cacheBust: true,
      });
      setPosterDataUrl(dataUrl);

      if (isIOS) return;

      const link = document.createElement('a');
      link.download = `slot-update-${selectedEvent.id}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Failed to create poster:', error);
      alert('Failed to create the poster. Please try again.');
    } finally {
      setDownloading(false);
    }
  }

  async function copyWhatsApp() {
    const message = [
      `⚽ SLOT UPDATE — ${selectedEvent.title}`,
      '',
      `PLAYERS: ${players.length}/${playerCapacity}`,
      playerRemaining === 0 ? 'Status: FULL' : `Sisa ${playerRemaining} slot`,
      '',
      `GOALKEEPERS: ${keepers.length}/${keeperCapacity}`,
      keeperRemaining === 0 ? 'Status: FULL' : `Sisa ${keeperRemaining} slot`,
      '',
      `Date: ${formatDate(selectedEvent.event_date)}`,
      `Time: ${selectedEvent.start_time || '18:00'} – ${selectedEvent.end_time || '20:00'} WIB`,
      `Location: ${selectedEvent.venue_name || '-'}`,
      `ENTRY FEE: ${selectedEvent.fee ?? '-'}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(message);
      alert('Update text copied successfully!');
    } catch {
      alert('Failed menyalin teks. Pastikan browser mengizinkan akses clipboard.');
    }
  }

  function renderRoster(
    list: Participant[],
    capacity: number,
    role: 'player' | 'keeper'
  ) {
    const visiblePeople = list.slice(0, capacity);
    const emptySlots = Math.max(0, capacity - visiblePeople.length);

    return (
      <div style={styles.rosterGrid}>
        {visiblePeople.map((person, index) => (
          <div style={styles.rosterRow} key={person.id || `${role}-${index}`}>
            <span style={styles.rosterNumber}>
              {String(index + 1).padStart(2, '0')}
            </span>
            <span style={styles.rosterName}>{person.name}</span>
            {person.paid ? (
              <span
                title="Payment completed"
                aria-label="Payment completed"
                style={styles.paymentCheck}
              >
                <AppIcon name="check" size={11} />
              </span>
            ) : null}
          </div>
        ))}

        {Array.from({ length: emptySlots }, (_, index) => (
          <div style={styles.rosterRow} key={`empty-${role}-${index}`}>
            <span style={{ ...styles.rosterNumber, color: '#aab2ad' }}>
              {String(visiblePeople.length + index + 1).padStart(2, '0')}
            </span>
            <span style={{ ...styles.rosterName, color: '#aab2ad' }}>—</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <section style={styles.wrapper}>
      <div style={styles.sectionHeader}>
        <div>
          <span style={styles.eyebrow}>05 / EVENT MANAGEMENT</span>
          <h2 style={styles.sectionTitle}>Slot Update Generator</h2>
          <p style={styles.description}>
            Create a slot update poster directly from registration data.
          </p>
        </div>
      </div>

      <div style={styles.controls}>
        <div style={styles.buttonRow}>
          <button type="button" onClick={copyWhatsApp} style={styles.secondaryButton}>
            COPY WHATSAPP
          </button>
          <button
            type="button"
            onClick={downloadPoster}
            disabled={downloading}
            style={{
              ...styles.primaryButton,
              opacity: downloading ? 0.65 : 1,
              cursor: downloading ? 'wait' : 'pointer',
            }}
          >
            {downloading ? 'GENERATING PNG...' : posterDataUrl ? 'OPEN / SAVE POSTER ↗' : 'DOWNLOAD POSTER ↓'}
          </button>
        </div>
      </div>

      <div style={styles.previewArea}>
        <div ref={posterRef} style={styles.poster}>
          <header style={styles.posterTop}>
            <div style={styles.brandMark}>ROUND</div>
            <div style={styles.kicker}>{selectedEvent.title}</div>
            <h1 style={styles.posterTitle}>SLOT UPDATE</h1>
            <div style={styles.dateText}>
              MATCHDAY · {formatDate(selectedEvent.event_date)}
            </div>
          </header>

          <section style={styles.totalSection}>
            <div style={styles.totalNumber}>
              {totalRegistered}/{totalCapacity}
            </div>
            <div style={styles.totalLabel}>
              TOTAL
              <br />
              REGISTERED
            </div>
          </section>

          <section style={styles.rosterSection}>
            <div style={styles.playerColumn}>
              <div style={styles.rosterHeading}>
                <strong>PLAYERS ({players.length}/{playerCapacity})</strong>
                <span
                  style={{
                    ...styles.remainingBadge,
                    background: getSlotColor(playerRemaining),
                  }}
                >
                  {playerRemaining === 0 ? 'FULL' : `SISA ${playerRemaining} SLOT`}
                </span>
              </div>
              {renderRoster(players, playerCapacity, 'player')}
            </div>

            <div style={styles.keeperColumn}>
              <div style={styles.rosterHeading}>
                <strong>GOALKEEPERS ({keepers.length}/{keeperCapacity})</strong>
                <span
                  style={{
                    ...styles.remainingBadge,
                    background: getSlotColor(keeperRemaining),
                  }}
                >
                  {keeperRemaining === 0 ? 'FULL' : `SISA ${keeperRemaining} SLOT`}
                </span>
              </div>
              {renderRoster(keepers, keeperCapacity, 'keeper')}
            </div>
          </section>

          <div style={styles.paymentLegend}>
            <span style={styles.paymentCheck}><AppIcon name="check" size={11} /></span>
            <span>Payment completed</span>
          </div>

          <section style={styles.waitingSection}>
            <div style={styles.waitingHeader}>
              <strong>WAITING LIST</strong>
              <span>{waitingEntries.length} PARTICIPANTS</span>
            </div>
            {waitingEntries.length > 0 ? (
              <div style={styles.waitingColumns}>
                <div style={styles.waitingColumn}>
                  <b>PLAYERS ({waitingPlayers.length})</b>
                  {waitingPlayers.length > 0 ? waitingPlayers.map((person, index) => (
                    <div style={styles.waitingRow} key={person.id}>
                      <span style={styles.rosterNumber}>{String(index + 1).padStart(2, '0')}</span>
                      <span style={styles.rosterName}>{person.name}</span>
                    </div>
                  )) : <span style={styles.emptyWaiting}>None yet</span>}
                </div>
                <div style={styles.waitingColumn}>
                  <b>GOALKEEPERS ({waitingKeepers.length})</b>
                  {waitingKeepers.length > 0 ? waitingKeepers.map((person, index) => (
                    <div style={styles.waitingRow} key={person.id}>
                      <span style={styles.rosterNumber}>{String(index + 1).padStart(2, '0')}</span>
                      <span style={styles.rosterName}>{person.name}</span>
                    </div>
                  )) : <span style={styles.emptyWaiting}>None yet</span>}
                </div>
              </div>
            ) : <span style={styles.emptyWaiting}>No participants on the waiting list</span>}
          </section>

          <section style={styles.eventInfo}>
            <div style={styles.infoItem}>
              <span style={styles.infoIcon}><AppIcon name="clock" size={17} /></span>
              <div style={styles.infoText}>
                <b>TIME</b>
                <span>
                  {selectedEvent.start_time || '18:00'} –{' '}
                  {selectedEvent.end_time || '20:00'} WIB
                </span>
              </div>
            </div>

            <div style={styles.infoItem}>
              <span style={styles.infoIcon}><AppIcon name="map-pin" size={17} /></span>
              <div style={styles.infoText}>
                <b>LOCATION</b>
                <span>{selectedEvent.venue_name || '-'}</span>
                {selectedEvent.venue_address ? (
                  <small>{selectedEvent.venue_address}</small>
                ) : null}
              </div>
            </div>

            <div style={{ ...styles.infoItem, borderRight: 'none', paddingRight: 0 }}>
              <span style={styles.infoIcon}><AppIcon name="wallet" size={17} /></span>
              <div style={styles.infoText}>
                <b>ENTRY FEE</b>
                <span>{selectedEvent.fee ?? '-'}</span>
              </div>
            </div>
          </section>

        </div>
      </div>
    </section>
  );
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    marginTop: 48,
    padding: 24,
    background: '#fff',
    border: '1px solid #e8ebe6',
    borderRadius: 16,
    color: '#153b30',
  },
  sectionHeader: { marginBottom: 20 },
  eyebrow: {
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: 2,
    color: '#829087',
  },
  sectionTitle: { fontSize: 25, margin: '8px 0', fontWeight: 800 },
  description: { fontSize: 13, color: '#7c8780', margin: 0 },
  controls: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'end',
    gap: 16,
    marginBottom: 24,
  },
  label: {
    display: 'grid',
    gap: 8,
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: 1,
    flex: '1 1 220px',
  },
  select: {
    width: '100%',
    padding: 12,
    border: '1px solid #dce3dc',
    borderRadius: 8,
    background: '#fff',
    color: '#153b30',
    fontSize: 13,
  },
  buttonRow: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  primaryButton: {
    border: 0,
    borderRadius: 8,
    background: '#153b30',
    color: '#fff',
    padding: '12px 16px',
    fontWeight: 800,
    fontSize: 11,
  },
  secondaryButton: {
    border: '1px solid #dce3dc',
    borderRadius: 8,
    background: '#fff',
    color: '#153b30',
    padding: '12px 16px',
    fontWeight: 800,
    fontSize: 11,
    cursor: 'pointer',
  },
  previewArea: {
    background: '#f1f3ef',
    padding: 20,
    borderRadius: 12,
    overflowX: 'auto',
  },
  poster: {
    width: '100%',
    maxWidth: 760,
    minWidth: 560,
    margin: '0 auto',
    padding: '30px 40px 26px',
    backgroundColor: '#efe2c4',
    backgroundImage: 'radial-gradient(rgba(78,61,35,.10) .65px, transparent .65px), repeating-linear-gradient(0deg, rgba(94,72,42,.025) 0px, rgba(94,72,42,.025) 1px, transparent 1px, transparent 4px)',
    backgroundSize: '5px 5px, 100% 4px',
    color: '#123b2e',
    fontFamily: 'Arial, Helvetica, sans-serif',
    boxSizing: 'border-box',
    border: '1px solid #d2c09b',
    boxShadow: '0 8px 24px rgba(42,35,22,.14)',
  },
  posterTop: {
    textAlign: 'center',
    borderBottom: '1px solid #8d9a87',
    paddingBottom: 20,
  },
  brandMark: {
    display: 'inline-block',
    marginBottom: 12,
    color: '#123b2e',
    fontFamily: 'Georgia, serif',
    fontSize: 23,
    fontWeight: 900,
    letterSpacing: 3,
  },
  kicker: {
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 3,
    textTransform: 'uppercase',
  },
  posterTitle: {
    margin: '14px 0 7px',
    fontSize: 62,
    lineHeight: 0.98,
    fontWeight: 900,
    letterSpacing: -2.8,
    fontFamily: 'Impact, Haettenschweiler, Arial Narrow, sans-serif',
    textTransform: 'uppercase',
    whiteSpace: 'nowrap',
  },
  dateText: { fontSize: 11, fontWeight: 800, letterSpacing: 2.2, marginTop: 10 },
  totalSection: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 22,
    padding: '18px 0',
    borderBottom: '1px solid #b7c5bd',
  },
  totalNumber: { fontSize: 62, lineHeight: 1, fontWeight: 900, letterSpacing: -2.5 },
  totalLabel: {
    borderLeft: '1px solid #b7c5bd',
    paddingLeft: 20,
    fontSize: 12,
    fontWeight: 900,
    letterSpacing: 3,
    lineHeight: 1.5,
  },
  rosterSection: {
    display: 'grid',
    gridTemplateColumns: '1.65fr 1fr',
    gap: 18,
    padding: '20px 0',
    borderBottom: '1px solid #b7c5bd',
  },
  playerColumn: { paddingRight: 16, borderRight: '1px solid #b7c5bd', minWidth: 0 },
  keeperColumn: { minWidth: 0 },
  waitingSection: {
    padding: '16px 0',
    borderBottom: '1px solid #b7c5bd',
  },
  waitingHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: '9px 11px',
    marginBottom: 10,
    background: '#123b2e',
    color: '#f4ead3',
    borderBottom: '2px solid #8ca34b',
    fontSize: 12,
    letterSpacing: 1,
  },
  waitingColumns: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 18,
  },
  waitingColumn: { display: 'grid', alignContent: 'start', gap: 5, minWidth: 0, fontSize: 10 },
  waitingRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
    minHeight: 23,
    borderBottom: '1px solid #edf0ec',
    fontSize: 10,
  },
  paymentCheck: {
    width: 14,
    height: 14,
    flexShrink: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '50%',
    background: '#d8f58a',
    color: '#24451f',
    fontSize: 10,
    fontWeight: 900,
    lineHeight: 1,
  },
  paymentLegend: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    padding: '9px 0 14px',
    color: '#536253',
    fontSize: 10,
    fontWeight: 700,
  },
  emptyWaiting: { color: '#89948d', fontSize: 10, padding: '5px 0' },
  rosterHeading: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 7,
    background: '#123b2e',
    color: '#f4ead3',
    borderBottom: '2px solid #8ca34b',
    padding: '8px 10px',
    marginBottom: 9,
    fontSize: 12,
  },
  remainingBadge: {
    borderRadius: 20,
    padding: '4px 8px',
    color: '#173126',
    fontSize: 8,
    fontWeight: 900,
    whiteSpace: 'nowrap',
  },
  rosterGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 12 },
  rosterRow: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
    minWidth: 0,
    minHeight: 23,
    borderBottom: '1px solid #edf0ec',
    fontSize: 11,
  },
  rosterNumber: { width: 20, flexShrink: 0, color: '#53665c', fontSize: 10 },
  rosterName: {
    minWidth: 0,
    fontWeight: 700,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  eventInfo: {
    display: 'grid',
    gridTemplateColumns: '0.95fr 1.25fr 0.8fr',
    alignItems: 'stretch',
    padding: '18px 0',
    borderBottom: '1px solid #b7c5bd',
    gap: 14,
  },
  infoItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    minWidth: 0,
    borderRight: '1px solid #b7c5bd',
    paddingRight: 10,
  },
  infoIcon: {
    width: 30,
    height: 30,
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    borderRadius: 8,
    background: '#123b2e',
    color: '#f4ead3',
    fontSize: 18,
  },
  infoText: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    minWidth: 0,
    fontSize: 11,
    lineHeight: 1.35,
    overflowWrap: 'anywhere',
  },
  facilityBar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '8px 12px',
    marginTop: 14,
    padding: '11px 14px',
    borderRadius: 24,
    background: '#f0f7df',
    fontSize: 9,
    fontWeight: 700,
  },
  posterFooter: {
    textAlign: 'center',
    marginTop: 15,
    fontSize: 8,
    fontWeight: 800,
    letterSpacing: 3,
    color: '#849087',
  },
};
