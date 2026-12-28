'use client';

import { useEffect, useRef, useState } from 'react';
import ImageCropper from './ImageCropper';
import AppIcon from '@/lib/AppIcon';

type Overlay = 'none' | 'soft' | 'balanced' | 'strong';
type BackgroundItem = { image_url: string; overlay: Overlay };
type Backgrounds = Record<string, BackgroundItem>;

const CARDS = [
  { key: 'previous_event', title: 'Previous Event & Awards', description: 'Main recap card including awards and match standings.', ratio: 1.35, group: 'PREVIOUS EVENT', dynamic: true },
  { key: 'champion_banner', title: 'Champion Banner', description: 'Winning team photo banner.', ratio: 3.2, group: 'PREVIOUS EVENT' },
  { key: 'award_top_scorer', title: 'Top Scorer', description: 'Award winner card.', ratio: 1.35, group: 'PREVIOUS EVENT' },
  { key: 'award_top_assist', title: 'Top Assist', description: 'Award winner card.', ratio: 1.35, group: 'PREVIOUS EVENT' },
  { key: 'award_top_defender', title: 'Top Defender', description: 'Award winner card.', ratio: 1.35, group: 'PREVIOUS EVENT' },
  { key: 'award_top_goalkeeper', title: 'Top Goal Keeper', description: 'Award winner card.', ratio: 1.35, group: 'PREVIOUS EVENT' },
  { key: 'standings', title: 'Standings', description: 'Team standings table card.', ratio: 2.2, group: 'PREVIOUS EVENT' },
  { key: 'all_time', title: 'All-Time Statistics', description: 'Main statistics section card.', ratio: 1.35, group: 'ALL-TIME STATISTICS' },
  { key: 'all_time_top_scorer', title: 'All-Time Top Scorer', description: 'Top scorer leaderboard card.', ratio: 0.78, group: 'ALL-TIME STATISTICS', dynamic: true },
  { key: 'all_time_top_assist', title: 'All-Time Top Assist', description: 'Top assist leaderboard card.', ratio: 0.78, group: 'ALL-TIME STATISTICS', dynamic: true },
  { key: 'upcoming', title: 'Upcoming Matches', description: 'Full upcoming matches section including heading and event content.', ratio: 1.35, group: 'HOMEPAGE SECTIONS', dynamic: true },
  { key: 'event_history', title: 'Event History', description: 'Full event history section including heading and event cards.', ratio: 1.35, group: 'HOMEPAGE SECTIONS', dynamic: true },
] as const;

const DEFAULT_ITEM: BackgroundItem = { image_url: '', overlay: 'balanced' };

export default function HomepageAppearancePanel() {
  const [backgrounds, setBackgrounds] = useState<Backgrounds>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [crop, setCrop] = useState<{ key: string; file: File; ratio: number; title: string } | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const homepageFrame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/homepage-appearance', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Unable to load homepage appearance.');
        if (active) setBackgrounds(result.backgrounds || {});
      })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : 'Unable to load settings.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!['previous_event', 'all_time_top_scorer', 'all_time_top_assist', 'upcoming', 'event_history'].includes(crop?.key || '')) return;
    const iframe = homepageFrame.current;
    if (!iframe) return;
    let resizeObserver: ResizeObserver | null = null;
    let mutationObserver: MutationObserver | null = null;
    let observed: Element | null = null;
    const measure = () => {
      const selector = crop?.key === 'previous_event'
        ? '.round-home-awards .round-home-card'
        : crop?.key === 'all_time_top_scorer'
          ? '.round-home-alltime [data-alltime-category="top_scorer"]'
          : crop?.key === 'all_time_top_assist'
            ? '.round-home-alltime [data-alltime-category="top_assist"]'
            : crop?.key === 'upcoming'
              ? '.home-upcoming .home-section-card'
              : crop?.key === 'event_history'
                ? '.home-history .home-section-card'
                : '';
      if (!selector) return;
      const card = iframe.contentDocument?.querySelector(selector);
      if (!card || card === observed) return;
      observed = card;
      const updateRatio = () => {
        const rect = card.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const ratio = rect.width / rect.height;
          setCrop((current) => current && current.key === crop?.key && Math.abs(current.ratio - ratio) > 0.002 ? { ...current, ratio } : current);
        }
      };
      updateRatio();
      resizeObserver?.disconnect();
      resizeObserver = new ResizeObserver(updateRatio);
      resizeObserver.observe(card);
    };
    const attach = () => {
      measure();
      const doc = iframe.contentDocument;
      if (doc?.body) {
        mutationObserver = new MutationObserver(measure);
        mutationObserver.observe(doc.body, { childList: true, subtree: true });
      }
    };
    iframe.addEventListener('load', attach);
    if (iframe.contentDocument?.readyState === 'complete') attach();
    return () => {
      iframe.removeEventListener('load', attach);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [crop?.key]);

  function update(key: string, patch: Partial<BackgroundItem>) {
    setBackgrounds((current) => ({ ...current, [key]: { ...(current[key] || DEFAULT_ITEM), ...patch } }));
  }

  async function uploadCropped(file: File) {
    if (!crop) return;
    const key = crop.key;
    setUploadingKey(key);
    setMessage('');
    try {
      const body = new FormData();
      body.append('files', file);
      const response = await fetch('/api/admin/event-images', { method: 'POST', body });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.urls?.[0]) throw new Error(result.error || 'Image upload failed.');
      update(key, { image_url: result.urls[0] });
      setMessage(`${crop.title} background uploaded. Save changes to publish it.`);
      setCrop(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Image upload failed.');
    } finally {
      setUploadingKey(null);
    }
  }

  async function save() {
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/admin/homepage-appearance', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ backgrounds }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Unable to save homepage appearance.');
      setBackgrounds(result.backgrounds || {});
      setMessage('Homepage appearance saved successfully.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  }

  const groups = Array.from(new Set(CARDS.map((card) => card.group)));
  return <section className="admin-content-panel round-home-appearance-panel">
    <div className="round-appearance-intro">
      <span className="round-appearance-intro-icon"><AppIcon name="palette" size={23}/></span>
      <div><h2>Homepage Card Backgrounds</h2><p>Upload a different photo for each homepage card. Crop it to the card dimensions and choose how strong the ROUND gradient overlay should be.</p></div>
    </div>
    <div className="round-appearance-excluded"><AppIcon name="lock" size={15}/><span><b>Excluded from customization</b> — Header and Ongoing Event remain unchanged.</span></div>
    {loading ? <p className="muted">Loading homepage settings...</p> : groups.map((group) => <div className="round-appearance-group" key={group}>
      <h3>{group}</h3>
      <div className="round-appearance-grid">
        {CARDS.filter((card) => card.group === group).map((card) => {
          const item = backgrounds[card.key] || DEFAULT_ITEM;
          return <article className="round-appearance-item" key={card.key}>
            <div className="round-appearance-item-heading"><div><b>{card.title}</b><p>{card.description}</p></div><span className="round-appearance-ratio">{'dynamic' in card && card.dynamic ? 'Dynamic' : `${card.ratio.toFixed(2)}:1`}</span></div>
            <div className={`round-appearance-preview overlay-${item.overlay}`} style={item.image_url ? { backgroundImage: item.overlay === 'none' ? `url("${item.image_url}")` : `linear-gradient(135deg, rgba(8,48,35,${item.overlay === 'soft' ? .48 : item.overlay === 'strong' ? .82 : .66}), rgba(112,66,31,${item.overlay === 'soft' ? .2 : item.overlay === 'strong' ? .58 : .38})), url("${item.image_url}")` } : undefined}>
              {!item.image_url && <><AppIcon name="image" size={25}/><span>Default background</span></>}
              {item.image_url && <span>Custom background</span>}
            </div>
            <div className="round-appearance-controls">
              <label className="round-appearance-upload"><AppIcon name="upload" size={15}/>{uploadingKey === card.key ? 'Uploading...' : item.image_url ? 'Replace image' : 'Upload image'}
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={!!uploadingKey || saving} onChange={(event) => { const file = event.target.files?.[0]; event.currentTarget.value = ''; if (!file) return; if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) { setMessage('Choose JPG, PNG, or WebP up to 8 MB.'); return; } setCrop({ key: card.key, file, ratio: card.ratio, title: card.title }); }} />
              </label>
              <label className="round-appearance-overlay">GRADIENT
                <select value={item.overlay} onChange={(event) => update(card.key, { overlay: event.target.value as Overlay })}>
                  <option value="none">None</option><option value="soft">Soft</option><option value="balanced">Balanced</option><option value="strong">Strong</option>
                </select>
              </label>
              {item.image_url && <button type="button" className="round-appearance-remove" onClick={() => update(card.key, { image_url: '' })} aria-label={`Remove ${card.title} background`}><AppIcon name="trash-2" size={15}/></button>}
            </div>
          </article>;
        })}
      </div>
    </div>)}
    <div className="round-appearance-footer"><button type="button" className="admin-action-button" onClick={save} disabled={loading || saving || !!uploadingKey}>{saving ? 'Saving...' : 'Save Homepage Appearance'}</button>{message && <p className={message.includes('successfully') || message.includes('uploaded') ? 'notice success' : 'notice'}>{message}</p>}</div>
    {['previous_event', 'all_time_top_scorer', 'all_time_top_assist'].includes(crop?.key || '') && <iframe ref={homepageFrame} src="/" title="Live homepage card dimensions" aria-hidden="true" tabIndex={-1} style={{ position: 'fixed', left: '-10000px', top: 0, width: '100vw', height: '5000px', border: 0, visibility: 'hidden', pointerEvents: 'none' }} />}
    {crop && <ImageCropper key={crop.key} file={crop.file} ratio={crop.ratio} title={crop.title} onCancel={() => setCrop(null)} onSave={uploadCropped}/>}
  </section>;
}
