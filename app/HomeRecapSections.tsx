'use client';

import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import AppIcon from '@/lib/AppIcon';

type Award = { category: string; winner_name: string; photo_url?: string | null; winner_stat?: string | null };
type PlayerLeader = { player_name: string; photo_url?: string | null; goals: number; assists: number };
type RecapData = {
  recap: null | { event: { title: string; event_date: string; venue_name: string }; awards: Award[]; standings: { team: string; gf: number; ga: number; gd: number; points: number }[] };
  allTime: { topScorer: PlayerLeader | null; topAssist: PlayerLeader | null; topScorers: PlayerLeader[]; topAssists: PlayerLeader[] };
};
const awardMeta = [
  { category: 'top_scorer', title: 'Top Goal Scorer', unit: 'Goals', icon: 'ball' },
  { category: 'top_assist', title: 'Top Assists', unit: 'Assists', icon: 'boot' },
  { category: 'top_goalkeeper', title: 'Top Goal Keeper', unit: 'Saves', icon: 'goalkeeper' },
];
const teamLabel: Record<string, string> = { 'Tim Merah': 'Red Team', 'Tim Biru': 'Blue Team', 'Tim Hitam': 'Black Team', 'Tim Putih': 'White Team' };
const teamColors: Record<string, string> = { 'Tim Merah': '#dc4545', 'Tim Biru': '#3978d5', 'Tim Hitam': '#252525', 'Tim Putih': '#e4e7e3' };

function formatDate(value: string) {
  if (!value) return '';
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function HomeRecapSections() {
  const [data, setData] = useState<RecapData | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);
  const [isPhotoClosing, setIsPhotoClosing] = useState(false);
  const [shareAward, setShareAward] = useState<{ title: string; name: string; stat: string; photo: string | null } | null>(null);
  const [shareEvent, setShareEvent] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [eventPreview, setEventPreview] = useState<string | null>(null);
  const awardPosterRef = useRef<HTMLDivElement>(null);
  const eventCardRef = useRef<HTMLDivElement>(null);
  const captureEventCard = async () => {
    if (!eventCardRef.current) return null;
    const source = eventCardRef.current;
    // Clone the whole section so scoped ROUND award styles remain active during capture.
    const section = source.closest('.round-home-awards') as HTMLElement | null;
    if (!section) throw new Error('Previous Event section is unavailable');
    const sectionClone = section.cloneNode(true) as HTMLElement;
    sectionClone.removeAttribute('data-reveal');
    sectionClone.classList.add('round-export-capture');
    sectionClone.querySelectorAll('.round-share-event-trigger, .round-share-award-trigger').forEach((button) => button.remove());
    sectionClone.style.position = 'fixed';
    sectionClone.style.left = '-12000px';
    sectionClone.style.top = '0';
    sectionClone.style.width = section.getBoundingClientRect().width.toString() + 'px';
    sectionClone.style.maxWidth = 'none';
    sectionClone.style.opacity = '1';
    sectionClone.style.transform = 'none';
    sectionClone.style.visibility = 'visible';
    sectionClone.style.zIndex = '99999';
    sectionClone.style.animation = 'none';
    const clone = sectionClone.querySelector('.round-home-card') as HTMLElement | null;
    if (!clone) throw new Error('Previous Event card clone is unavailable');
    document.body.appendChild(sectionClone);
    let cardImageUrl = '';
    try {
      cardImageUrl = await toPng(clone, { pixelRatio: 2, cacheBust: true });
    } finally {
      sectionClone.remove();
    }
    const image = new Image();
    image.src = cardImageUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Unable to load captured event card'));
    });

    // Instagram Stories uses a fixed 9:16 canvas. Fit the complete card inside it.
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable');

    const background = context.createLinearGradient(0, 0, 1080, 1920);
    background.addColorStop(0, '#80502b');
    background.addColorStop(0.52, '#70421f');
    background.addColorStop(1, '#583319');
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);

    // Keep the card inside Instagram Story's unobstructed area:
    // top profile/name overlay and bottom reply controls must not cover content.
    const sideSafe = 64;
    const topSafe = 250;
    const bottomSafe = 280;
    const usableHeight = canvas.height - topSafe - bottomSafe;
    const scale = Math.min((canvas.width - sideSafe * 2) / image.width, usableHeight / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    const x = (canvas.width - width) / 2;
    const y = topSafe + (usableHeight - height) / 2;
    context.save();
    context.shadowColor = 'rgba(0,0,0,.28)';
    context.shadowBlur = 30;
    context.shadowOffsetY = 12;
    context.drawImage(image, x, y, width, height);
    context.restore();
    return canvas.toDataURL('image/png');
  };
  const openEventShare = async () => {
    setShareEvent(true);
    setShareBusy(true);
    try { setEventPreview(await captureEventCard()); }
    catch { alert('Unable to capture the event card. Please try again.'); setShareEvent(false); }
    finally { setShareBusy(false); }
  };
  useEffect(() => {
    let active = true;
    const load = () => fetch('/api/recaps', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((result) => { if (active && result) setData(result); }).catch(() => undefined);
    load();
    const timer = setInterval(load, 30000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (activePhotoIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePhoto();
      if (event.key === 'ArrowRight') setActivePhotoIndex((current) => current === null ? null : (current + 1) % gallery.length);
      if (event.key === 'ArrowLeft') setActivePhotoIndex((current) => current === null ? null : (current - 1 + gallery.length) % gallery.length);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activePhotoIndex]);

  if (!data) return null;
  const champion = data.recap?.awards.find((award) => award.category === 'champion');
  const leaders = [
    { category: 'top_scorer', title: 'All-Time Top Scorer', icon: 'ball', stat: data.allTime.topScorer, standings: data.allTime.topScorers || [], count: data.allTime.topScorer?.goals || 0, unit: 'Goals', rankingUnit: 'Goals', field: 'goals' as const },
    { category: 'top_assist', title: 'All-Time Top Assist', icon: 'boot', stat: data.allTime.topAssist, standings: data.allTime.topAssists || [], count: data.allTime.topAssist?.assists || 0, unit: 'Assists', rankingUnit: 'Assists', field: 'assists' as const },
  ];
  const hasAllTime = !!(data.allTime.topScorer || data.allTime.topAssist);
  const gallery = [
    ...(champion?.photo_url ? [{ src: champion.photo_url, alt: `Winning team ${champion.winner_name}`, title: `Champion • ${teamLabel[champion.winner_name] || champion.winner_name}`, subtitle: data.recap?.event.title || '' }] : []),
    ...awardMeta.flatMap((meta) => {
      const award = data.recap?.awards.find((item) => item.category === meta.category);
      return award?.photo_url ? [{ src: award.photo_url, alt: award.winner_name, title: award.winner_name, subtitle: `${meta.title === 'Top Assists' ? 'Top Assist' : meta.title}${award.winner_stat ? ` • ${/^\d+$/.test(award.winner_stat.trim()) ? `${award.winner_stat} ${meta.unit}` : award.winner_stat}` : ''}` }] : [];
    }),
    ...leaders.flatMap((leader) => leader.stat?.photo_url ? [{ src: leader.stat.photo_url, alt: leader.stat.player_name, title: leader.stat.player_name, subtitle: `${leader.title} • ${leader.count} ${leader.unit}` }] : []),
  ];
  const openPhoto = (src: string, alt: string) => {
    const index = gallery.findIndex((photo) => photo.src === src && photo.alt === alt);
    if (index >= 0) setActivePhotoIndex(index);
  };
  const activePhoto = activePhotoIndex === null ? null : gallery[activePhotoIndex];
  const closePhoto = () => {
    if (isPhotoClosing) return;
    setIsPhotoClosing(true);
    window.setTimeout(() => { setActivePhotoIndex(null); setIsPhotoClosing(false); }, 280);
  };

  return <>
    {data.recap && <section className="home-section round-home-awards" data-reveal="section">
      <div className="home-section-card round-home-card" ref={eventCardRef}>
        <div className="home-section-heading round-home-heading">
          <div className="round-home-title"><span className="round-heading-icon"><AppIcon name="trophy" size={22}/></span><div><h2>Previous Event Awards</h2><p>Winners and full results from the latest event.</p></div></div>
          <div className="round-event-share-stack"><span className="round-event-badge"><AppIcon name="calendar" size={14}/>{data.recap.event.title}</span><button type="button" className="round-share-event-trigger" onClick={openEventShare}><AppIcon name="share-2" size={14}/> Share Event</button></div>
        </div>
        {champion && <div className="round-champion-banner">
          {champion.photo_url ? <button type="button" className="round-photo-trigger round-champion-photo-trigger" onClick={() => openPhoto(champion.photo_url!, `Winning team ${champion.winner_name}`)} aria-label={`View full photo of ${champion.winner_name}`}><img src={champion.photo_url} alt={`Winning team ${champion.winner_name}`}/><span className="round-photo-hint">View photo</span></button> : <div className="round-champion-placeholder"><AppIcon name="trophy" size={42}/><span>CHAMPION</span></div> }
          <div className="round-champion-fade"/><span className="round-champion-confetti" aria-hidden="true"/><span className="round-champion-badge"><AppIcon name="trophy" size={12}/> WINNERS</span>
          <div className="round-champion-caption"><small><AppIcon name="crown" size={15}/> THE CHAMPION <AppIcon name="crown" size={15}/></small><strong>{teamLabel[champion.winner_name] || champion.winner_name}</strong><button type="button" className="round-share-award-trigger" onClick={() => setShareAward({ title: 'Champion', name: teamLabel[champion.winner_name] || champion.winner_name, stat: data.recap?.event.title || '', photo: champion.photo_url || null })}><AppIcon name="share-2" size={13}/> Share</button></div>
        </div>}
        <div className="round-award-public-grid">
          {awardMeta.map((meta) => {
            const award = data.recap?.awards.find((item) => item.category === meta.category);
            return <article className="round-award-public" key={meta.category}>
              <div className="round-award-public-label"><AppIcon name={meta.icon} size={17}/><b>{meta.title}</b></div>
              {award?.photo_url ? <button type="button" className="round-award-public-photo round-photo-trigger" onClick={() => openPhoto(award.photo_url!, award.winner_name)} aria-label={`View full photo of ${award.winner_name}`}><img src={award.photo_url} alt={award.winner_name}/><span className="round-photo-hint">View photo</span></button> : <div className="round-award-public-placeholder"><AppIcon name="user-round" size={28}/></div>}
              <strong>{award?.winner_name || 'To be announced'}</strong>
              {award?.winner_stat && <span>{/^\d+$/.test(award.winner_stat.trim()) ? `${award.winner_stat} ${meta.unit}` : award.winner_stat}</span>}
              {award?.winner_name && <button type="button" className="round-share-award-trigger" onClick={() => setShareAward({ title: meta.title === 'Top Assists' ? 'Top Assist' : meta.title, name: award.winner_name, stat: award.winner_stat ? (/^\d+$/.test(award.winner_stat.trim()) ? `${award.winner_stat} ${meta.unit}` : award.winner_stat) : '', photo: award.photo_url || null })}><AppIcon name="share-2" size={13}/> Share</button>}
            </article>;
          })}
        </div>
        <div className="round-public-standings">
          <h3><AppIcon name="chart-no-axes-column-increasing" size={19}/> Standings</h3>
          <div className="round-public-table">
            <div className="round-public-table-head"><span>#</span><span>Team</span><span>GF</span><span>GA</span><span>GD</span><span>Points</span></div>
            {data.recap.standings.map((team, index) => <div className={`round-public-table-row ${index === 0 ? 'is-champion' : ''}`} key={team.team}>
              <b>{index + 1}</b><strong><i style={{ background: teamColors[team.team] }}/>{teamLabel[team.team] || team.team}</strong><span>{team.gf}</span><span>{team.ga}</span><span>{team.gd > 0 ? '+' : ''}{team.gd}</span><b>{team.points}</b>
            </div>)}
          </div>
        </div>
      </div>
    </section>}
    {hasAllTime && <section className="home-section round-home-alltime" data-reveal="section">
      <div className="home-section-card round-home-card">
        <div className="home-section-heading round-home-heading">
          <div className="round-home-title"><span className="round-heading-icon"><AppIcon name="chart-no-axes-column-increasing" size={22}/></span><div><h2>All-Time Statistics</h2><p>Player performance across all ROUND events.</p></div></div>
        </div>
        <div className="round-alltime-list">
          {leaders.map((leader) => leader.stat && <article className="round-alltime-row" key={leader.category}>
            <div className="round-alltime-card-head"><span className="round-alltime-icon"><AppIcon name={leader.icon} size={21}/></span><b>{leader.category === 'top_scorer' ? 'TOP SCORER' : 'TOP ASSIST'}</b></div>
            <div className="round-alltime-hero">
              {leader.stat.photo_url ? <button type="button" className="round-photo-trigger round-alltime-photo-trigger" onClick={() => openPhoto(leader.stat!.photo_url!, leader.stat!.player_name)} aria-label={`View full photo of ${leader.stat.player_name}`}><img className="round-alltime-photo" src={leader.stat.photo_url} alt={leader.stat.player_name}/><span className="round-photo-hint">View photo</span></button> : <span className="round-alltime-avatar"><AppIcon name="user-round" size={34}/></span>}
              <div className="round-alltime-hero-caption">
                <b className="round-alltime-name">{leader.stat.player_name}</b>
                <strong className="round-alltime-count">{leader.count} {leader.unit}</strong>
              </div>
            </div>
            <div className="round-home-alltime-standings">
              <h3>{leader.category === 'top_scorer' ? 'ALL-TIME TOP SCORER' : 'ALL-TIME TOP ASSIST'}</h3>
              {leader.standings.slice(0, 5).map((player, index) => <div className={`round-home-alltime-standing ${index === 0 ? 'is-leader' : ''}`} key={`${leader.category}-${player.player_name}`}>
                <b className="round-home-alltime-rank">{index + 1}</b>
                <span>{player.player_name}</span>
                <strong>{player[leader.field]} <small>{leader.rankingUnit}</small></strong>
              </div>)}
            </div>
          </article>)}
        </div>
      </div>
    </section>}
    {shareEvent && data.recap && <div className="round-share-award-backdrop" role="dialog" aria-modal="true" aria-label="Share event recap" onClick={() => !shareBusy && setShareEvent(false)}>
      <div className="round-share-award-dialog round-share-event-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="round-share-award-dialog-head"><strong>Share Event Card</strong><button type="button" onClick={() => setShareEvent(false)} aria-label="Close">×</button></div>
        {shareBusy ? <div className="round-event-card-preview-loading">Preparing PNG…</div> : eventPreview && <img className="round-event-card-preview" src={eventPreview} alt="Previous Event Awards card preview"/>}
        <div className="round-share-award-actions">
          <button type="button" disabled={shareBusy || !eventPreview} onClick={async () => { if (!eventPreview) return; setShareBusy(true); try { const blob = await (await fetch(eventPreview)).blob(); const file = new File([blob], 'ROUND-event-recap.png', { type: 'image/png' }); if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) await navigator.share({ files: [file], title: data.recap?.event.title || 'ROUND Event Recap', text: 'ROUND Community Event Recap' }); else { const link = document.createElement('a'); link.href = eventPreview; link.download = 'ROUND-event-recap.png'; link.click(); } } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) alert('Unable to share this card. Try downloading it instead.'); } finally { setShareBusy(false); } }}><AppIcon name="share-2" size={15}/> Share</button>
          <button type="button" disabled={shareBusy || !eventPreview} onClick={() => { if (!eventPreview) return; const link = document.createElement('a'); link.href = eventPreview; link.download = 'ROUND-event-recap.png'; link.click(); }}><AppIcon name="download" size={15}/> Download PNG</button>
        </div>
      </div>
    </div>}
    {shareAward && <div className="round-share-award-backdrop" role="dialog" aria-modal="true" aria-label="Share award poster" onClick={() => !shareBusy && setShareAward(null)}>
      <div className="round-share-award-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="round-share-award-dialog-head"><strong>Share</strong><button type="button" onClick={() => setShareAward(null)} aria-label="Close">×</button></div>
        <div className="round-award-story-poster" ref={awardPosterRef}>
          <div className="round-award-story-top"><img src="/round-logo.svg" alt="ROUND"/><span>{data.recap?.event.title || 'ROUND COMMUNITY'}</span></div>
          <div className="round-award-story-photo">{shareAward.photo ? <img src={shareAward.photo} alt={shareAward.name}/> : <div className="round-award-story-photo-empty">ROUND</div>}</div>
          <div className="round-award-story-content"><div className="round-award-story-kicker">OFFICIAL EVENT AWARD</div><h2>{shareAward.title}</h2><div className="round-award-story-divider">✦</div><strong className="round-award-story-name">{shareAward.name}</strong>{shareAward.stat && <div className="round-award-story-stat">{shareAward.stat}</div>}</div>
          <div className="round-award-story-footer"><span>PLAY WITH PRIDE</span><span>Respect, Openness, Unity, Network, Dedication</span></div>
        </div>
        <div className="round-share-award-actions">
          <button type="button" disabled={shareBusy} onClick={async () => { if (!awardPosterRef.current) return; setShareBusy(true); try { const dataUrl = await toPng(awardPosterRef.current, { pixelRatio: 3, cacheBust: true }); const blob = await (await fetch(dataUrl)).blob(); const file = new File([blob], 'ROUND-award.png', { type: 'image/png' }); if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) await navigator.share({ files: [file], title: shareAward.title, text: 'ROUND Community Award' }); else { const link = document.createElement('a'); link.href = dataUrl; link.download = 'ROUND-award.png'; link.click(); } } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) alert('Unable to share this poster. Try downloading it instead.'); } finally { setShareBusy(false); } }}><AppIcon name="share-2" size={15}/>{shareBusy ? 'Preparing…' : 'Share'}</button>
          <button type="button" disabled={shareBusy} onClick={async () => { if (!awardPosterRef.current) return; setShareBusy(true); try { const dataUrl = await toPng(awardPosterRef.current, { pixelRatio: 3, cacheBust: true }); const link = document.createElement('a'); link.href = dataUrl; link.download = 'ROUND-award.png'; link.click(); } catch { alert('Unable to generate the poster. Please try again.'); } finally { setShareBusy(false); } }}><AppIcon name="download" size={15}/> Download</button>
        </div>
      </div>
    </div>}
    {activePhoto && <div className={`round-photo-lightbox ${isPhotoClosing ? 'is-closing' : ''}`} role="dialog" aria-modal="true" aria-label="Award photo viewer" onClick={closePhoto}>
      <button type="button" className="round-photo-lightbox-close" onClick={closePhoto} aria-label="Close photo viewer">×</button>
      <span className="round-photo-lightbox-count">{activePhotoIndex! + 1} / {gallery.length}</span>
      {gallery.length > 1 && <button type="button" className="round-photo-lightbox-nav is-prev" onClick={(event) => { event.stopPropagation(); setActivePhotoIndex((activePhotoIndex! - 1 + gallery.length) % gallery.length); }} aria-label="Previous photo">‹</button>}
      <div className="round-photo-lightbox-content" onClick={(event) => event.stopPropagation()}>
        <img key={activePhoto.src} src={activePhoto.src} alt={activePhoto.alt}/>
        <div className="round-photo-lightbox-caption"><strong>{activePhoto.title}</strong><span>{activePhoto.subtitle}</span></div>
      </div>
      {gallery.length > 1 && <button type="button" className="round-photo-lightbox-nav is-next" onClick={(event) => { event.stopPropagation(); setActivePhotoIndex((activePhotoIndex! + 1) % gallery.length); }} aria-label="Next photo">›</button>}
    </div>}
  </>;
}
