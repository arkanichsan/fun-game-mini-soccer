'use client';

import { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import AppIcon from '@/lib/AppIcon';

type Participant = {
  id: string;
  name: string;
  role?: string;
  paid?: boolean;
  paid_at?: string | null;
  created_at?: string | null;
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
  const sortByPayment = (a: Participant, b: Participant) => {
    if (!!a.paid !== !!b.paid) return a.paid ? -1 : 1;
    const aPaidAt = new Date(a.paid_at || a.created_at || 0).getTime();
    const bPaidAt = new Date(b.paid_at || b.created_at || 0).getTime();
    return aPaidAt - bPaidAt;
  };
  const players = participants
    .filter((person) => person.role !== 'goalkeeper')
    .sort(sortByPayment);
  const keepers = participants
    .filter((person) => person.role === 'goalkeeper')
    .sort(sortByPayment);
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

  function formatTime(time?: string) {
    if (!time) return '';
    return time.slice(0, 5);
  }
  function getSlotColor(remaining: number) {
    if (remaining === 0) return '#8b948e';
    if (remaining <= 10) return '#e44d43';
    if (remaining <= 20) return '#d5a928';
    return '#8bc900';
  }

  function getFacilityIcon(value: string) {
    const item = value.toLowerCase();
    if (item.includes('air') || item.includes('mineral') || item.includes('water')) return 'droplets';
    if (item.includes('video')) return 'video';
    if (item.includes('photo') || item.includes('foto')) return 'camera';
    if (item.includes('wasit') || item.includes('referee')) return 'whistle';
    if (item.includes('pisang') || item.includes('banana')) return 'banana';
    if (item.includes('snack') || item.includes('food') || item.includes('makan')) return 'sandwich';
    return 'check';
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
      `Time: ${formatTime(selectedEvent.start_time) || '18:00'} – ${formatTime(selectedEvent.end_time) || '20:00'} WIB`,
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
            {downloading ? 'GENERATING PNG...' : posterDataUrl ? <>OPEN / SAVE POSTER <AppIcon name="external-link" size={15} /></> : <>DOWNLOAD POSTER <AppIcon name="download" size={15} /></>}
          </button>
        </div>
      </div>

      <div style={styles.previewArea}>
        <div ref={posterRef} style={styles.poster}>
          <header style={styles.posterTop}>
            <img src="/round-logo-master.png" alt="ROUND" style={{ display: "block", width: 230, height: 112, objectFit: "contain", margin: "0 auto 12px" }} />
            <div style={styles.kicker}>{selectedEvent.title}</div>
            <h1 style={styles.posterTitle}>SLOT UPDATE</h1>
            <div style={styles.dateText}>
              MATCHDAY · {formatDate(selectedEvent.event_date)}
            </div>
          </header>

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

              <section style={styles.waitingSection}>
                <div style={styles.waitingHeader}>
                  <strong>WAITING LIST</strong>
                  <span>{waitingEntries.length} PARTICIPANTS</span>
                </div>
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
              </section>
            </div>
          </section>

          <div style={styles.paymentLegend}>
            <span style={styles.paymentCheck}><AppIcon name="check" size={11} /></span>
            <span>Payment completed</span>
          </div>

          {facilities.length > 0 ? (
            <section style={styles.facilitiesSection}>
              <div style={styles.facilitiesTitleRow}>
                <span style={styles.facilitiesRule} />
                <strong>FACILITIES</strong>
                <span style={styles.facilitiesRule} />
              </div>
              <div style={styles.facilitiesGrid}>
                {facilities.map((facility, index) => (
                  <div style={styles.facilityItem} key={`${facility}-${index}`}>
                    <span style={styles.facilityIcon}>
                      <AppIcon name={getFacilityIcon(facility)} size={32} />
                    </span>
                    <b>{facility}</b>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section style={styles.eventInfo}>
            <div style={styles.infoItem}>
              <span style={styles.infoIcon}><AppIcon name="clock" size={17} /></span>
              <div style={styles.infoText}>
                <b>TIME</b>
                <span>
                  {formatTime(selectedEvent.start_time) || '18:00'} –{' '}
                  {formatTime(selectedEvent.end_time) || '20:00'} WIB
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
    fontSize: 14,
    fontWeight: 800,
    letterSpacing: 2,
    color: '#829087',
  },
  sectionTitle: { fontSize: 25, margin: '8px 0', fontWeight: 800 },
  description: { fontSize: 16, color: '#7c8780', margin: 0 },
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
    fontSize: 14,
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
    fontSize: 16,
  },
  buttonRow: { display: 'flex', flexWrap: 'wrap', gap: 8 },
  primaryButton: {
    border: 0,
    borderRadius: 8,
    background: '#153b30',
    color: '#fff',
    padding: '12px 16px',
    fontWeight: 800,
    fontSize: 16,
  },
  secondaryButton: {
    border: '1px solid #dce3dc',
    borderRadius: 8,
    background: '#fff',
    color: '#153b30',
    padding: '12px 16px',
    fontWeight: 800,
    fontSize: 16,
    cursor: 'pointer',
  },
  previewArea: {
    background: '#f1f3ef',
    padding: 20,
    borderRadius: 12,
    overflowX: 'auto',
  },
  poster: {
    width: 900,
    height: 'auto',
    minHeight: 1200,
    minWidth: 900,
    maxWidth: 'none',
    flexShrink: 0,
    margin: '0 auto',
    padding: '34px 40px 30px',
    backgroundColor: '#eee4d2',
    backgroundImage: 'url(/round-vintage-background.webp)',
    backgroundSize: '100% 100%',
    backgroundPosition: 'center center',
    backgroundRepeat: 'no-repeat',
    color: '#123b2e',
    fontFamily: 'Arial, Helvetica, sans-serif',
    boxSizing: 'border-box',
    border: '1px solid #d2c09b',
    boxShadow: '0 8px 24px rgba(42,35,22,.14)',
  },
  posterTop: {
    textAlign: 'center',
    borderBottom: '1px solid #8d9a87',
    paddingBottom: 26,
  },
  brandMark: {
    display: 'inline-block',
    marginBottom: 12,
    color: '#123b2e',
    fontFamily: 'Georgia, serif',
    fontSize: 28,
    fontWeight: 900,
    letterSpacing: 3,
  },
  kicker: {
    fontSize: 16,
    fontWeight: 800,
    letterSpacing: 3,
    textTransform: 'uppercase',
  },
  posterTitle: {
    margin: '18px 0 9px',
    fontSize: 82,
    lineHeight: 0.98,
    fontWeight: 900,
    letterSpacing: -2.8,
    fontFamily: 'Impact, Haettenschweiler, Arial Narrow, sans-serif',
    textTransform: 'uppercase',
    whiteSpace: 'nowrap',
  },
  dateText: { fontSize: 16, fontWeight: 800, letterSpacing: 2.2, marginTop: 10 },
  totalSection: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 22,
    padding: '28px 0',
    borderBottom: '1px solid #b7c5bd',
  },
  totalNumber: { fontSize: 82, lineHeight: 1, fontWeight: 900, letterSpacing: -2.5 },
  totalLabel: {
    borderLeft: '1px solid #b7c5bd',
    paddingLeft: 20,
    fontSize: 16,
    fontWeight: 900,
    letterSpacing: 3,
    lineHeight: 1.5,
  },
  rosterSection: {
    display: 'grid',
    gridTemplateColumns: '1.65fr 1fr',
    gap: 18,
    padding: '18px 0',
    borderBottom: '1px solid #b7c5bd',
  },
  playerColumn: { paddingRight: 16, borderRight: '1px solid #b7c5bd', minWidth: 0 },
  keeperColumn: { minWidth: 0 },
  waitingSection: {
    padding: '22px 0',
    borderBottom: '1px solid #b7c5bd',
  },
  waitingHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: '12px 14px',
    marginBottom: 10,
    background: '#123b2e',
    color: '#f4ead3',
    borderBottom: '2px solid #8ca34b',
    fontSize: 16,
    letterSpacing: 1,
  },
  waitingColumns: {
    display: 'grid',
    gridTemplateColumns: '1fr',
    gap: 14,
  },
  waitingColumn: { display: 'grid', alignContent: 'start', gap: 7, minWidth: 0, fontSize: 14 },
  waitingRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
    minHeight: 36,
    borderBottom: '1px solid #edf0ec',
    fontSize: 14,
  },
  paymentCheck: {
    width: 19,
    height: 19,
    flexShrink: 0,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '50%',
    background: '#b8df55',
    color: '#24451f',
    fontSize: 14,
    fontWeight: 900,
    lineHeight: 1,
  },
  paymentLegend: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    padding: '9px 0 14px',
    color: '#536253',
    fontSize: 14,
    fontWeight: 700,
  },
  emptyWaiting: { color: '#89948d', fontSize: 14, padding: '5px 0' },
  rosterHeading: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 7,
    background: '#123b2e',
    color: '#f4ead3',
    borderBottom: '2px solid #8ca34b',
    padding: '11px 13px',
    marginBottom: 9,
    fontSize: 16,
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
    minHeight: 36,
    borderBottom: '1px solid #edf0ec',
    fontSize: 16,
  },
  rosterNumber: { width: 26, flexShrink: 0, color: '#53665c', fontSize: 13 },
  rosterName: {
    minWidth: 0,
    fontWeight: 700,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  facilitiesSection: {
    padding: '22px 0 26px',
    borderBottom: '1px solid #b7c5bd',
  },
  facilitiesTitleRow: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    gap: 22,
    marginBottom: 18,
    color: '#70421F',
    fontSize: 22,
    fontWeight: 900,
    letterSpacing: 2,
    textAlign: 'center',
  },
  facilitiesRule: { height: 1, background: '#8d9a87' },
  facilitiesGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'start',
    gap: '16px 22px',
  },
  facilityItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'start',
    gap: 7,
    minWidth: 92,
    maxWidth: 120,
    color: '#70421F',
    fontSize: 14,
    fontWeight: 800,
    textAlign: 'center',
  },
  facilityIcon: {
    width: 76,
    height: 68,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 18,
    background: '#A77B50',
    color: '#FFFFFF',
  },
  eventInfo: {
    display: 'grid',
    gridTemplateColumns: '0.95fr 1.25fr 0.8fr',
    alignItems: 'start',
    padding: '28px 0',
    gap: 18,
  },
  infoItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 9,
    minWidth: 0,
    borderRight: '1px solid #b7c5bd',
    paddingRight: 10,
  },
  infoIcon: {
    width: 36,
    height: 36,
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
    fontSize: 16,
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
    fontSize: 11,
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
