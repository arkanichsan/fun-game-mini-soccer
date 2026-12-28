
'use client';

import SlotUpdateGenerator from './SlotUpdateGenerator';
import FinancialPanel from './FinancialPanel';
import AssetManagementPanel from './AssetManagementPanel';
import ResultsAwardsPanel from './ResultsAwardsPanel';
import ImageCropper from './ImageCropper';
import HomepageAppearancePanel from './HomepageAppearancePanel';
import { getEventLifecycle } from '@/lib/event-status';
import { useEffect, useState, type FormEvent } from 'react';
import AppIcon from '@/lib/AppIcon';

function AdminActionIcon({ name }: { name: string }) {
  const aliases: Record<string, string> = { visitor: 'external-link', edit: 'edit', quota: 'quota', image: 'image', delete: 'delete', players: 'players', close: 'close', calendar: 'calendar', history: 'history', clock: 'clock', wallet: 'wallet', analytics: 'analytics', assets: 'package' };
  return <AppIcon name={aliases[name] || name} size={16} />;
}

const FACILITY_OPTIONS = [
  { label: 'Bottled Water', icon: 'droplets' },
  { label: 'Videographer', icon: 'video' },
  { label: 'Photographer', icon: 'camera' },
  { label: 'Referee', icon: 'whistle' },
  { label: 'Bananas', icon: 'banana' },
  { label: 'Snacks', icon: 'sandwich' },
];

function normalizeFacilities(value: unknown): string[] {
  const values = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const aliases: Record<string, string> = { 'drinking water': 'Bottled Water', water: 'Bottled Water', 'air mineral': 'Bottled Water', 'fotografer': 'Photographer', photographer: 'Photographer', 'videografer': 'Videographer', videographer: 'Videographer', 'wasit': 'Referee', referee: 'Referee', 'pisang': 'Bananas', banana: 'Bananas', 'snack': 'Snacks', snacks: 'Snacks' };
  return Array.from(new Set(values.map((item) => String(item).trim()).filter(Boolean).map((item) => aliases[item.toLowerCase()] || item)));
}

function FacilityPicker({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  return <div className="facility-picker" role="group" aria-label="Select event facilities">
    {FACILITY_OPTIONS.map((option) => {
      const selected = value.includes(option.label);
      return <button key={option.label} type="button" className={'facility-option' + (selected ? ' selected' : '')} aria-pressed={selected} onClick={() => onChange(selected ? value.filter((item) => item !== option.label) : [...value, option.label])}>
        <AppIcon name={option.icon} size={19} /><span>{option.label}</span><i>{selected ? <AppIcon name="check" size={14} /> : <AppIcon name="plus" size={14} />}</i>
      </button>;
    })}
  </div>;
}

export default function AdminPage() {
  const [pin, setPin] = useState('');
  const [logged, setLogged] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState('');
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'events' | 'history' | 'create' | 'financial' | 'assets' | 'participants' | 'analytics' | 'results' | 'documentation' | 'appearance'>('events');
  const showArchivedEvents = activeSection === 'history';

  useEffect(() => {
    const header = document.querySelector('.admin-head');
    if (!header) return;
    const update = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  const [form, setForm] = useState({
    title: 'FUN GAME MINI SOCCER',
    slug: 'fun-game-001',
    event_date: '',
    start_time: '18:00',
    end_time: '20:00',
    venue_name: '',
    venue_address: '',
    maps_url: '',
    facilities: ['Bottled Water', 'Photographer'],
    player_capacity: '28',
    goalkeeper_capacity: '4',
    fee: 'Rp60.000',
    description: '',
  });

  const [created, setCreated] = useState('');
  const [createEventImages, setCreateEventImages] = useState<string[]>([]);
  const [createPosterImage, setCreatePosterImage] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [venueCropQueue, setVenueCropQueue] = useState<{ files: File[]; index: number; current: string[]; urls: string[]; ratio: number; onChange: (urls: string[]) => void } | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [expandedParticipants, setExpandedParticipants] = useState<string[]>([]);
  const [expandedGenerator, setExpandedGenerator] = useState<string[]>([]);
  const [expandedArchivedEvents, setExpandedArchivedEvents] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState<any[]>([]);
  const [busyParticipantId, setBusyParticipantId] = useState<string | null>(null);
  const [busyDemoteId, setBusyDemoteId] = useState<string | null>(null);
  const [busyWaitingId, setBusyWaitingId] = useState<string | null>(null);
  const [expandedFinancial, setExpandedFinancial] = useState<string[]>([]);
  const [expandedDocumentation, setExpandedDocumentation] = useState<string[]>([]);
  const [documentationDrafts, setDocumentationDrafts] = useState<Record<string, { photo: string; video: string }>>({});
  const [savingDocumentationId, setSavingDocumentationId] = useState<string | null>(null);
  const [documentationSaveMessage, setDocumentationSaveMessage] = useState<Record<string, string>>({});
  const [documentationPublicCheck, setDocumentationPublicCheck] = useState<Record<string, string>>({});
  const [archiveDraft, setArchiveDraft] = useState({ archive_url: '', background_image_url: '', is_active: false });
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveSaving, setArchiveSaving] = useState(false);
  const [archiveImageUploading, setArchiveImageUploading] = useState(false);
  const [archiveMessage, setArchiveMessage] = useState('');
  const [analyticsPeriod, setAnalyticsPeriod] = useState('7d');
  const [analyticsEventId, setAnalyticsEventId] = useState('all');
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  const [historyInlineEventId, setHistoryInlineEventId] = useState<string | null>(null);
  const [historyItems, setHistoryItems] = useState<any[]>([]);
  const [historySearch, setHistorySearch] = useState('');
  const [historyAction, setHistoryAction] = useState('all');
  const [historyEvent, setHistoryEvent] = useState('all');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<any>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // LOAD EVENTS
  async function loadEvents() {
    try {
      const r = await fetch('/api/admin/events', {
        cache: 'no-store',
      });

      if (!r.ok) {
        setError('Failed to load events.');
        return;
      }

      const data = await r.json();
      setEvents(data);
    } catch {
      setError('Unable to reach the server.');
    }
  }

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const response = await fetch('/api/admin/login', { method: 'GET', cache: 'no-store' });
        const result = await response.json().catch(() => ({}));
        if (active && result.authenticated === true) {
          setLogged(true);
          await loadEvents();
        }
      } catch {
        // A missing or expired session simply shows the PIN form.
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    restoreSession();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!logged || activeSection !== 'documentation') return;
    let active = true;
    setArchiveLoading(true);
    setArchiveMessage('');
    fetch('/api/admin/event-documentation', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Unable to load archive settings.');
        if (active) setArchiveDraft({ archive_url: result.archive_url || '', background_image_url: result.background_image_url || '', is_active: result.is_active === true });
      })
      .catch((err) => { if (active) setArchiveMessage(err instanceof Error ? err.message : 'Unable to load archive settings.'); })
      .finally(() => { if (active) setArchiveLoading(false); });
    return () => { active = false; };
  }, [logged, activeSection]);

  async function uploadArchiveBackground(file: File | undefined) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setArchiveMessage('Choose a JPG, PNG, or WebP image up to 8 MB.');
      return;
    }
    setArchiveMessage('');
    setVenueCropQueue({
      files: [file], index: 0, current: [], urls: [], ratio: 1.85,
      onChange: (urls) => {
        if (urls[0]) {
          setArchiveDraft((current) => ({ ...current, background_image_url: urls[0] }));
          setArchiveMessage('Fitted background uploaded. Save settings to publish it.');
        }
        setArchiveImageUploading(false);
      },
    });
    setArchiveImageUploading(true);
  }

  async function saveArchiveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setArchiveSaving(true);
    setArchiveMessage('');
    try {
      const response = await fetch('/api/admin/event-documentation', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(archiveDraft),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Failed to save archive settings.');
      setArchiveDraft({ archive_url: result.settings.archive_url || '', background_image_url: result.settings.background_image_url || '', is_active: result.settings.is_active === true });
      setArchiveMessage('Event Documentation settings saved.');
    } catch (err) {
      setArchiveMessage(err instanceof Error ? err.message : 'Failed to save archive settings.');
    } finally { setArchiveSaving(false); }
  }

  function toggleDocumentationEditor(ev: any) {
    const isOpen = expandedDocumentation.includes(ev.id);
    setExpandedDocumentation((current) => isOpen ? current.filter((id) => id !== ev.id) : [...current, ev.id]);
    if (!isOpen) setDocumentationDrafts((current) => ({ ...current, [ev.id]: { photo: ev.photo_documentation_url || '', video: ev.video_documentation_url || '' } }));
  }

  async function checkPublicDocumentation(eventId: string) {
    setDocumentationPublicCheck((current) => ({ ...current, [eventId]: 'Checking data displayed on the public page...' }));
    try {
      const [publicResponse, adminResponse] = await Promise.all([
        fetch(`/api/events?verify=${Date.now()}`, { cache: 'no-store' }),
        fetch(`/api/admin/events?verify=${Date.now()}`, { cache: 'no-store' }),
      ]);
      const [publicEvents, adminEvents] = await Promise.all([publicResponse.json(), adminResponse.json()]);
      if (!publicResponse.ok || !Array.isArray(publicEvents)) throw new Error('Failed to read the public API.');
      if (!adminResponse.ok || !Array.isArray(adminEvents)) throw new Error(adminEvents.error || 'Failed to read the Admin API.');
      const publicEvent = publicEvents.find((item: any) => item.id === eventId);
      const adminEvent = adminEvents.find((item: any) => item.id === eventId);
      if (!publicEvent || !adminEvent) throw new Error('The event ID could not be found in one of the APIs.');
      const [photo, video] = [publicEvent.photo_documentation_url, publicEvent.video_documentation_url];
      const [adminPhoto, adminVideo] = [adminEvent.photo_documentation_url, adminEvent.video_documentation_url];
      setDocumentationPublicCheck((current) => ({
        ...current,
        [eventId]: `Event ID match  | Admin: Photo ${adminPhoto ? 'SET' : 'EMPTY'}, Video ${adminVideo ? 'SET' : 'EMPTY'}  | Public: Photo ${photo ? 'SET' : 'EMPTY'}, Video ${video ? 'SET' : 'EMPTY'}  | Slug: ${publicEvent.slug}`,
      }));
    } catch (err) {
      setDocumentationPublicCheck((current) => ({ ...current, [eventId]: err instanceof Error ? err.message : 'Verification failed.' }));
    }
  }

  async function saveEventDocumentation(eventId: string) {
    const draft = documentationDrafts[eventId] || { photo: '', video: '' };
    const photo = draft.photo.trim();
    const video = draft.video.trim();
    if (photo && !/^https?:\/\//i.test(photo)) { setDocumentationSaveMessage((current) => ({ ...current, [eventId]: 'Photo URL must start with http:// or https://.' })); return; }
    if (video && !/^https?:\/\//i.test(video)) { setDocumentationSaveMessage((current) => ({ ...current, [eventId]: 'Video URL must start with http:// or https://.' })); return; }
    setSavingDocumentationId(eventId);
    setDocumentationSaveMessage((current) => ({ ...current, [eventId]: '' }));
    setError('');
    try {
      const response = await fetch(`/api/admin/events/${eventId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photo_documentation_url: photo || null, video_documentation_url: video || null }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Failed to save documentation links.');
      const saved = result.event;
      if ((saved?.photo_documentation_url || '') !== (photo || '') || (saved?.video_documentation_url || '') !== (video || '')) {
        throw new Error('The server has not confirmed that both links were saved. Please try again.');
      }
      await loadEvents();
      setDocumentationDrafts((current) => ({ ...current, [eventId]: { photo, video } }));
      setDocumentationSaveMessage((current) => ({ ...current, [eventId]: 'Documentation links saved successfully.' }));
    } catch (err) {
      setDocumentationSaveMessage((current) => ({ ...current, [eventId]: err instanceof Error ? err.message : 'Failed to save documentation links.' }));
    } finally { setSavingDocumentationId(null); }
  }

  async function loadAnalytics(eventId = analyticsEventId, period = analyticsPeriod) {
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try {
      const params = new URLSearchParams({ event_id: eventId, period });
      const response = await fetch(`/api/admin/analytics?${params.toString()}`, { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to load analytics.');
      setAnalyticsData(data);
    } catch (err) {
      setAnalyticsError(err instanceof Error ? err.message : 'Failed to load analytics.');
    } finally {
      setAnalyticsLoading(false);
    }
  }
  async function loadParticipantHistory(page = historyPage, eventId = historyEvent) {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const params = new URLSearchParams({ page: String(page), search: historySearch, action: historyAction, event_id: eventId });
      const response = await fetch(`/api/admin/participant-history?${params.toString()}`, { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to load participant history.');
      setHistoryItems(data.items || []);
      setHistoryTotal(data.total || 0);
      setHistoryPage(page);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Failed to load history.');
    } finally {
      setHistoryLoading(false);
    }
  }

  function openEventHistory(eventId: string) {
    const next = historyInlineEventId === eventId ? null : eventId;
    setHistoryInlineEventId(next);
    setHistoryEvent(eventId);
    setHistoryAction('all');
    setHistorySearch('');
    setHistoryPage(1);
    if (next) loadParticipantHistory(1, eventId);
  }

  // DELETE PARTICIPANT
  async function removePerson(eventId: string, personId: string) {
    if (!confirm('Remove this participant?')) return;

    const r = await fetch(
      `/api/admin/events/${eventId}/participants/${personId}`,
      { method: 'DELETE' }
    );

    if (r.ok) {
      await loadEvents();
    } else {
      setError('Failed to remove participant.');
    }
  }

  async function demotePerson(eventId: string, personId: string, name: string) {
    if (!confirm(`Move ${name} to the waiting list? Payment status will be preserved.`)) return;
    setBusyDemoteId(personId);
    setError('');
    try {
      const r = await fetch(`/api/admin/events/${eventId}/waiting-list`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'demote', participant_id: personId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Failed to move participant to the waiting list.');
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach the server while moving the participant.');
    } finally {
      setBusyDemoteId(null);
    }
  }

  // WAITING LIST: add, promote, or remove entries.
  async function addWaitingEntry(eventId: string) {
    const name = prompt('Waiting list participant name:');
    if (!name?.trim()) return;
    const roleAnswer = prompt('Position: enter P for Player or K for Goalkeeper', 'P');
    if (!roleAnswer) return;
    const role = roleAnswer.trim().toLowerCase().startsWith('k') ? 'goalkeeper' : 'player';
    const whatsapp = prompt('WhatsApp number (optional):', '') || '';
    const r = await fetch(`/api/admin/events/${eventId}/waiting-list`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), role, whatsapp }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setError(d.error || 'Failed to add waiting list entry.');
    else await loadEvents();
  }

  async function promoteWaitingEntry(eventId: string, waitingId: string, name: string) {
    if (!confirm(`Promote ${name} to the active participant list? If a position slot is available, they will be added without moving anyone. If capacity is full, the last unpaid active participant in the same position will be moved to the waiting list.`)) return;
    setBusyWaitingId(waitingId);
    setError('');
    try {
      const r = await fetch(`/api/admin/events/${eventId}/waiting-list`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'promote', waiting_id: waitingId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Failed to promote participant.');
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach the server while promoting the participant.');
    } finally {
      setBusyWaitingId(null);
    }
  }

  async function removeWaitingEntry(eventId: string, waitingId: string, name: string) {
    if (!confirm(`Remove ${name} from the waiting list?`)) return;
    const r = await fetch(`/api/admin/events/${eventId}/waiting-list?waiting_id=${waitingId}`, { method: 'DELETE' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setError(d.error || 'Failed to remove waiting list entry.');
    else await loadEvents();
  }

  // EDIT PARTICIPANT NAME
  async function editPerson(
    eventId: string,
    personId: string,
    oldName: string
  ) {
    const next = prompt('Edit participant name:', oldName);

    if (!next || next.trim() === oldName) return;

    const r = await fetch(
      `/api/admin/events/${eventId}/participants/${personId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: next.trim() }),
      }
    );

    if (r.ok) {
      await loadEvents();
    } else {
      setError('Failed to update participant name.');
    }
  }

  // TOGGLE PAYMENT STATUS
  async function togglePaid(
    eventId: string,
    personId: string,
    current: boolean
  ) {
    if (busyParticipantId === personId) return;

    setBusyParticipantId(personId);
    setError('');

    try {
      const r = await fetch(
        `/api/admin/events/${eventId}/participants/${personId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paid: !current }),
        }
      );

      const d = await r.json().catch(() => ({}));

      if (!r.ok) {
        setError(d.error || 'Failed to update payment status.');
        return;
      }

      const updatedPaid = d.participant?.paid;

      if (typeof updatedPaid !== 'boolean') {
        await loadEvents();
        return;
      }

      // Update state Admin langsung berdasarkan respons API
      setEvents((prevEvents) =>
        prevEvents.map((ev) =>
          ev.id !== eventId
            ? ev
            : {
                ...ev,
                participants: (ev.participants || []).map((p: any) =>
                  p.id === personId
                    ? { ...p, paid: updatedPaid, paid_at: updatedPaid ? new Date().toISOString() : null }
                    : p
                ),
              }
        )
      );
    } catch {
      setError('Unable to reach the server.');
    } finally {
      setBusyParticipantId(null);
    }
  }

  // EDIT EVENT
  function startEditEvent(ev: any) {
    setError('');
    setEditingEventId(ev.id);
    setEditForm({
      title: ev.title || '',
      event_date: ev.event_date || '',
      start_time: ev.start_time || '18:00',
      end_time: ev.end_time || '20:00',
      venue_name: ev.venue_name || '',
      venue_address: ev.venue_address || '',
      maps_url: ev.maps_url || '',
      facilities: normalizeFacilities(ev.facilities),
      player_capacity: String(ev.player_capacity ?? ev.capacity ?? 0),
      goalkeeper_capacity: String(ev.goalkeeper_capacity ?? 0),
      fee: ev.fee || '',
      description: ev.description || '',
      event_images: Array.isArray(ev.event_images) ? ev.event_images.slice(0, 3) : [],
      poster_image_url: ev.poster_image_url || '',
    });
  }

  function updateEditForm(key: string, value: any) {
    setEditForm((current: any) => ({ ...current, [key]: value }));
  }

  async function uploadEventPhotos(files: FileList | null, current: string[], onChange: (urls: string[]) => void, ratio = 1.5) {
    if (!files?.length) return;
    const selected = Array.from(files);
    if (current.length + selected.length > 3) { setError('Maximum 3 photos per event.'); return; }
    if (selected.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)) { setError('Photos must be JPG, PNG, or WebP and no larger than 8 MB.'); return; }
    setError('');
    setVenueCropQueue({ files: selected, index: 0, current, urls: [], ratio, onChange });
  }

  async function saveVenueCrop(file: File) {
    if (!venueCropQueue) return;
    setUploadingImages(true); setError('');
    try {
      const body = new FormData(); body.append('files', file);
      const response = await fetch('/api/admin/event-images', { method: 'POST', body });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.urls?.[0]) throw new Error(result.error || 'Failed to upload photo.');
      const urls = [...venueCropQueue.urls, result.urls[0]];
      if (venueCropQueue.index + 1 >= venueCropQueue.files.length) {
        venueCropQueue.onChange([...venueCropQueue.current, ...urls].slice(0, 3));
        setVenueCropQueue(null);
      } else setVenueCropQueue({ ...venueCropQueue, urls, index: venueCropQueue.index + 1 });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to upload photo.';
      if (venueCropQueue.ratio === 1.85) { setArchiveMessage(message); setArchiveImageUploading(false); }
      else setError(message);
      setVenueCropQueue(null);
    } finally { setUploadingImages(false); }
  }

  async function saveEditEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingEventId || !editForm || savingEdit) return;

    const playerCapacity = Number(editForm.player_capacity);
    const goalkeeperCapacity = Number(editForm.goalkeeper_capacity);

    if (
      !Number.isInteger(playerCapacity) ||
      !Number.isInteger(goalkeeperCapacity) ||
      playerCapacity < 0 ||
      goalkeeperCapacity < 0 ||
      playerCapacity + goalkeeperCapacity < 1
    ) {
      setError('Player and goalkeeper capacity values are invalid.');
      return;
    }

    setSavingEdit(true);
    setError('');

    try {
      const r = await fetch(`/api/admin/events/${editingEventId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editForm.title,
          event_date: editForm.event_date,
          start_time: editForm.start_time,
          end_time: editForm.end_time,
          venue_name: editForm.venue_name,
          venue_address: editForm.venue_address,
          maps_url: editForm.maps_url,
          facilities: editForm.facilities || [],
          player_capacity: playerCapacity,
          goalkeeper_capacity: goalkeeperCapacity,
          fee: editForm.fee,
          description: editForm.description,
          event_images: editForm.event_images || [],
          poster_image_url: editForm.poster_image_url || null,
        }),
      });

      const data = await r.json().catch(() => ({}));

      if (!r.ok) {
        setError(data.error || 'Failed to save event changes.');
        return;
      }

      setEditingEventId(null);
      setEditForm(null);
      await loadEvents();
    } catch {
      setError('Unable to reach the server while saving the event.');
    } finally {
      setSavingEdit(false);
    }
  }

  // EDIT EVENT QUOTA
  async function editQuota(ev: any) {
    const player = prompt(
      'Player capacity:',
      String(ev.player_capacity ?? ev.capacity)
    );

    if (player === null) return;

    const keeper = prompt(
      'Goalkeeper capacity:',
      String(ev.goalkeeper_capacity ?? 0)
    );

    if (keeper === null) return;

    const r = await fetch(`/api/admin/events/${ev.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        player_capacity: Number(player),
        goalkeeper_capacity: Number(keeper),
      }),
    });

    const d = await r.json();

    if (r.ok) {
      await loadEvents();
    } else {
      setError(d.error || 'Failed to update capacity.');
    }
  }

  // CLOSE EVENT
  async function closeEvent(eventId: string) {
    if (!confirm('Close registration for this event?')) return;

    const r = await fetch(`/api/admin/events/${eventId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'closed' }),
    });

    if (r.ok) {
      await loadEvents();
    } else {
      setError('Failed to close event.');
    }
  }

  async function setEventCancelled(eventId: string, cancelled: boolean) {
    const action = cancelled ? 'restore this event schedule' : 'cancel this event';
    if (!confirm(`Are you sure you want to ${action}?`)) return;
    const response = await fetch(`/api/admin/events/${eventId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lifecycle_status: cancelled ? 'scheduled' : 'cancelled' }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setError(result.error || 'Failed to update event status.'); return; }
    await loadEvents();
  }

  async function deleteEvent(eventId: string, title: string) {
    if (!confirm(`Delete event "${title}" and all of its participant data? This action cannot be undone.`)) return;

    const r = await fetch(`/api/admin/events/${eventId}`, { method: 'DELETE' });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      setEvents((current) => current.filter((event) => event.id !== eventId));
      setExpandedParticipants((current) => current.filter((id) => id !== eventId));
      setExpandedGenerator((current) => current.filter((id) => id !== eventId));
    } else {
      setError(d.error || 'Failed to delete event.');
    }
  }

  function toggleExpanded(list: string[], setter: (value: string[]) => void, id: string) {
    setter(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  // ADMIN LOGIN
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');

    const r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });

    const d = await r.json().catch(() => ({
      error: 'The server returned an invalid JSON response. Check the VS Code terminal.',
    }));

    if (!r.ok) {
      setError(d.error || 'Login failed.');
      return;
    }

    setLogged(true);
    await loadEvents();
  }

  // CREATE EVENT
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');

    const playerCapacity = Number(form.player_capacity);
    const goalkeeperCapacity = Number(form.goalkeeper_capacity);

    const payload = {
      ...form,
      facilities: form.facilities,
      player_capacity: playerCapacity,
      goalkeeper_capacity: goalkeeperCapacity,
      capacity: playerCapacity + goalkeeperCapacity,
      event_images: createEventImages,
      poster_image_url: createPosterImage || null,
    };

    try {
      const r = await fetch('/api/admin/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const d = await r.json();

      if (!r.ok) {
        setError(d.error || 'Failed to create event.');
        return;
      }

      setCreated(`${location.origin}/event/${d.slug}`);
      setShowCreateForm(false);
      setCreatePosterImage('');
      await loadEvents();
    } catch {
      setError('Unable to reach the server.');
    } finally {
      setBusy(false);
    }
  }

  const update = (k: string, v: any) => {
    setForm((s) => ({ ...s, [k]: v }));
  };

  const totalCapacity =
    Number(form.player_capacity || 0) +
    Number(form.goalkeeper_capacity || 0);
  const visibleEvents = events.filter((ev) => {
    const lifecycle = getEventLifecycle(ev);
    return showArchivedEvents ? lifecycle === 'completed' || lifecycle === 'cancelled' : lifecycle === 'upcoming' || lifecycle === 'ongoing';
  });

  return (
    <main className="admin-shell">
      <header className="admin-head">
        {logged ? (
          <button type="button" className="admin-menu-trigger" aria-label="Open admin menu" aria-expanded={adminMenuOpen} onClick={() => setAdminMenuOpen((value) => !value)}>
            <span></span><span></span><span></span>
          </button>
        ) : (
          <a className="admin-head-brand" href="/" aria-label="ROUND home"><img className="round-brand-logo" src="/round-logo.svg" alt="ROUND" /></a>
        )}
        <a className="admin-head-home" href="/"><AppIcon name="home" size={16} /> <span>Home</span></a>
      </header>
      {logged && adminMenuOpen && (
        <div className="admin-menu-backdrop" onClick={() => setAdminMenuOpen(false)}>
          <nav className="admin-side-menu" aria-label="Admin menu" onClick={(event) => event.stopPropagation()}>
            <div className="admin-side-brand"><img src="/round-logo.svg" alt="ROUND" /></div>
            <button type="button" className="admin-side-create" onClick={() => { setActiveSection('create'); setShowCreateForm(true); setCreated(''); setAdminMenuOpen(false); }}>+ <span>Create Event</span></button>
            <div className="admin-side-caption">ADMIN MENU</div>
            <button type="button" className={activeSection === 'events' ? "active" : ""} onClick={() => { setActiveSection('events'); setShowCreateForm(false); setAdminMenuOpen(false); }}> <span className="admin-nav-icon"><AdminActionIcon name="calendar" /></span> Active Events</button>
            <button type="button" className={activeSection === 'history' ? "active" : ""} onClick={() => { setActiveSection('history'); setShowCreateForm(false); setAdminMenuOpen(false); }}><span className="admin-nav-icon"><AdminActionIcon name="history" /></span> Event History</button>
            <button type="button" className={activeSection === 'financial' ? "active" : ""} onClick={() => { setActiveSection('financial'); setAdminMenuOpen(false); }}><span className="admin-nav-icon"><AdminActionIcon name="wallet" /></span> Financial Overview</button>
            <button type="button" className={activeSection === 'assets' ? "active" : ""} onClick={() => { setActiveSection('assets'); setAdminMenuOpen(false); }}><span className="admin-nav-icon"><AdminActionIcon name="assets" /></span> Asset Management</button>
            <button type="button" className={activeSection === 'participants' ? "active" : ""} onClick={() => { setActiveSection('participants'); setHistoryEvent('all'); loadParticipantHistory(1, 'all'); setAdminMenuOpen(false); }}><span className="admin-nav-icon"><AdminActionIcon name="players" /></span> Participant History</button>
            <button type="button" className={activeSection === 'results' ? "active" : ""} onClick={() => { setActiveSection('results'); setAdminMenuOpen(false); }}><span className="admin-nav-icon"><AdminActionIcon name="trophy" /></span> Results & Awards</button>
            <button type="button" className={activeSection === 'analytics' ? "active" : ""} onClick={() => { setActiveSection('analytics'); loadAnalytics(); setAdminMenuOpen(false); }}><span className="admin-nav-icon"><AdminActionIcon name="analytics" /></span> Website Analytics</button>
            <button type="button" className={activeSection === 'documentation' ? "active" : ""} onClick={() => { setActiveSection('documentation'); setAdminMenuOpen(false); }}><span className="admin-nav-icon"><AdminActionIcon name="image" /></span> Event Documentation</button>
            <button type="button" className={activeSection === 'appearance' ? "active" : ""} onClick={() => { setActiveSection('appearance'); setAdminMenuOpen(false); }}><span className="admin-nav-icon"><AdminActionIcon name="palette" /></span> Homepage Customization</button>
            <div className="admin-side-spacer"></div>
            <div className="admin-side-footnote">ADMIN CONTROL</div>
          </nav>
        </div>
      )}

      {checkingSession ? (
        <section className="admin-login"><p>Checking admin session...</p></section>
      ) : !logged ? (
        <section className="admin-login">
          <span className="eyebrow">RESTRICTED ACCESS</span>
          <h1>
            Admin
            <br />
            <em>area.</em>
          </h1>

          <p>
            Enter your 6-digit PIN to manage events.
          </p>

          <form onSubmit={login}>
            <label htmlFor="pin">ADMIN PIN</label>

            <input
              id="pin"
              inputMode="numeric"
              type="password"
              maxLength={6}
              minLength={6}
              value={pin}
              onChange={(e) =>
                setPin(e.target.value.replace(/\D/g, '').slice(0, 6))
              }
              placeholder="******"
              required
            />

            <button className="button dark">
              SIGN IN
            </button>
          </form>

          {error && <p className="notice">{error}</p>}
        </section>
      ) : (
        <section className="admin-form-wrap">
          <div className="admin-dashboard-toolbar">
            <div className="admin-dashboard-heading">
              <span className="eyebrow">{activeSection === 'history' ? 'EVENT ARCHIVE' : activeSection === 'appearance' ? 'HOMEPAGE DESIGN' : activeSection === 'documentation' ? 'ROUND COMMUNITY ARCHIVE' : activeSection === 'create' ? 'NEW MATCHDAY' : activeSection === 'financial' ? 'FINANCE & REPORTING' : activeSection === 'assets' ? 'ASSET & INVENTORY CONTROL' : activeSection === 'participants' ? 'PARTICIPANT RECORDS' : activeSection === 'analytics' ? 'TRAFFIC & PERFORMANCE' : activeSection === 'results' ? 'MATCH RESULTS & AWARDS' : 'EVENT MANAGEMENT'}</span>
              <h1>{activeSection === 'history' ? 'Event History' : activeSection === 'appearance' ? 'Homepage Customization' : activeSection === 'documentation' ? 'Event Documentation' : activeSection === 'create' ? 'Create Event' : activeSection === 'financial' ? 'Financial Overview' : activeSection === 'assets' ? 'Asset Management' : activeSection === 'participants' ? 'Participant History' : activeSection === 'analytics' ? 'Website Analytics' : activeSection === 'results' ? 'Results & Awards' : 'Active Events'}</h1>
              <p className="muted">{activeSection === 'history' ? 'Browse completed events and revisit their records.' : activeSection === 'appearance' ? 'Customize backgrounds and gradient treatments for homepage cards.' : activeSection === 'documentation' ? 'Set the single archive link shown on the homepage for every ROUND event.' : activeSection === 'create' ? 'Set up a new event and prepare your matchday.' : activeSection === 'financial' ? 'Track income, expenses, and balances across all events.' : activeSection === 'assets' ? 'Manage ROUND-owned assets, inventory quantities, and purchase history.' : activeSection === 'participants' ? 'Review participant activity across every event.' : activeSection === 'analytics' ? 'Monitor website visits and event engagement.' : activeSection === 'results' ? 'Enter match scores, manage award winners, and publish event recaps.' : 'Manage your upcoming events, participants, and matchday operations.'}</p>
            </div>
          </div>
          {activeSection === 'analytics' && (
            <section className="admin-content-panel analytics-panel">
              <div className="analytics-filters">
                <label>EVENT<select value={analyticsEventId} onChange={(e) => { setAnalyticsEventId(e.target.value); loadAnalytics(e.target.value, analyticsPeriod); }}><option value="all">All Events & Pages</option>{events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}</select></label>
                <label>PERIOD<select value={analyticsPeriod} onChange={(e) => { setAnalyticsPeriod(e.target.value); loadAnalytics(analyticsEventId, e.target.value); }}><option value="7d">Last 7 Days</option><option value="30d">Last 30 Days</option><option value="all">All Time</option></select></label>
              </div>
              {analyticsError ? <p className="notice">{analyticsError}</p> : analyticsLoading && !analyticsData ? <p className="muted">Loading analytics data...</p> : analyticsData && <>
                <div className="analytics-kpis"><div><small>PAGE VIEWS</small><strong>{analyticsData.total_views.toLocaleString('en-US')}</strong></div><div><small>UNIQUE VISITORS</small><strong>{analyticsData.unique_visitors.toLocaleString('en-US')}</strong></div></div>
                <div className="analytics-breakdown"><h3>PAGE TRAFFIC</h3><div><span>Landing page /event</span><b>{analyticsData.by_page.directory || 0}</b></div><div><span>Active Events tab</span><b>{analyticsData.by_page.ongoing_tab || 0}</b></div><div><span>Event History tab</span><b>{analyticsData.by_page.history_tab || 0}</b></div><div><span>Event detail page</span><b>{analyticsData.by_page.event_detail || 0}</b></div></div>
                <div className="analytics-breakdown"><h3>EVENT PERFORMANCE</h3>{(analyticsData.events || []).filter((ev: any) => analyticsEventId === 'all' || ev.id === analyticsEventId).map((ev: any) => { const stat = analyticsData.by_event?.[ev.id] || { views: 0, unique_visitors: 0 }; return <div key={ev.id}><span>{ev.title}</span><b>{stat.views} views | {stat.unique_visitors} visitors</b></div>; })}</div>
                {analyticsData.truncated && <p className="muted">Data is limited to the 10,000 most recent visits per request.</p>}
                {analyticsData.total_views === 0 && <p className="muted">No visits recorded for this period. Traffic tracking starts after the migration is applied and the latest version is deployed.</p>}
              </>}
            </section>
          )}
          {activeSection === 'appearance' && <HomepageAppearancePanel />}
          {activeSection === 'documentation' && (
            <section className="admin-content-panel round-archive-admin-panel">
              <div className="round-archive-admin-intro"><AppIcon name="archive" size={24}/><div><h2>Homepage archive card</h2><p>One central URL for photos and videos from all ROUND events. Update it here without editing event records.</p></div></div>
              {archiveLoading ? <p className="muted">Loading archive settings...</p> : <form onSubmit={saveArchiveSettings} className="round-archive-admin-form">
                <label>ARCHIVE URL<input type="url" value={archiveDraft.archive_url} onChange={(event) => setArchiveDraft((current) => ({ ...current, archive_url: event.target.value }))} placeholder="https://drive.google.com/..." required={archiveDraft.is_active} /></label>
                <small>Paste the main Google Drive folder or website link containing all event documentation.</small>
                <label className="round-archive-upload-label">BACKGROUND IMAGE <span>(OPTIONAL)</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" disabled={archiveImageUploading || archiveSaving} onChange={(event) => { uploadArchiveBackground(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                </label>
                <small>{archiveImageUploading ? 'Uploading image...' : 'Upload JPG, PNG, or WebP. Maximum 8 MB. Leave empty to use the built-in dark green background.'}</small>
                {archiveDraft.background_image_url && <div className="round-archive-image-preview" style={{ backgroundImage: `url("${archiveDraft.background_image_url}")` }} aria-label="Archive card background preview"><button type="button" onClick={() => setArchiveDraft((current) => ({ ...current, background_image_url: '' }))} aria-label="Remove background image">Remove image</button></div>}
                <label className="round-archive-active-toggle"><input type="checkbox" checked={archiveDraft.is_active} onChange={(event) => setArchiveDraft((current) => ({ ...current, is_active: event.target.checked }))} /><span><b>Show Event Documentation card on homepage</b><small>Turn off to hide the card without deleting its saved links.</small></span></label>
                <button type="submit" className="admin-action-button" disabled={archiveSaving || archiveLoading}>{archiveSaving ? 'Saving...' : 'Save Documentation Settings'}</button>
                {archiveMessage && <p className={archiveMessage.includes('saved') ? 'notice success' : 'notice'}>{archiveMessage}</p>}
              </form>}
            </section>
          )}
          {activeSection === 'financial' && <FinancialPanel />}
          {activeSection === 'assets' && <AssetManagementPanel />}
          {activeSection === 'results' && <ResultsAwardsPanel events={events} />}

          
          {activeSection === 'participants' && (
            <section className="admin-content-panel participant-history-panel">
              <p className="muted">{historyTotal.toLocaleString('en-US')} recorded activities</p>
              <div className="analytics-filters history-filters">
                <label>SEARCH NAME<input value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} placeholder="Enter a participant name..." /></label>
                <label>EVENT<select value={historyEvent} onChange={(e) => setHistoryEvent(e.target.value)}><option value="all">All Events</option>{events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}</select></label>
                <label>ACTIVITY<select value={historyAction} onChange={(e) => setHistoryAction(e.target.value)}><option value="all">All Activities</option><option value="added">Added</option><option value="deleted">Deleted</option><option value="updated">Updated</option><option value="moved">Moved</option></select></label>
                <button type="button" className="admin-action-button" onClick={() => loadParticipantHistory(1)} disabled={historyLoading}>Apply Filters</button>
              </div>
              {historyError && <p className="notice">{historyError}</p>}
              {historyLoading ? <p className="muted">Loading history...</p> : historyItems.length ? <div className="participant-history-list">{historyItems.map((item) => <article className="participant-history-item" key={item.id}>
                <div className="participant-history-main"><b>{item.participant_name}</b><small>{item.event_title} | {item.role === 'goalkeeper' ? 'Goalkeeper' : 'Player'} | {item.source_list === 'event_waiting_list' ? 'Waiting List' : 'Participants'}{item.target_list ? ` -> ${item.target_list === 'event_waiting_list' ? 'Waiting List' : 'Participants'}` : ''}</small></div>
                <div className="participant-history-meta"><span className={`history-action history-${item.action}`}>{item.action === 'added' ? 'ADDED' : item.action === 'deleted' ? 'DELETED' : item.action === 'moved' ? 'MOVED' : 'UPDATED'}</span><time>{new Date(item.occurred_at).toLocaleString('en-US')}</time></div>
              </article>)}</div> : <p className="muted">No activity recorded yet. Make sure the participant history migration has been applied in Supabase.</p>}
              <div className="history-pagination"><button type="button" disabled={historyPage <= 1 || historyLoading} onClick={() => loadParticipantHistory(historyPage - 1)}>Previous</button><span>Page {historyPage} | {historyTotal} activities</span><button type="button" disabled={historyPage * 50 >= historyTotal || historyLoading} onClick={() => loadParticipantHistory(historyPage + 1)}>Next</button></div>
            </section>
          )}

          {activeSection === 'create' && showCreateForm && (
          <form className="admin-form" onSubmit={create}>
            <div className="form-section-title">
              EVENT DETAILS
            </div>

            <label>
              Event name
              <input
                required
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
              />
            </label>

            <label>
              Slug / URL code
              <input
                required
                value={form.slug}
                onChange={(e) =>
                  update(
                    'slug',
                    e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                  )
                }
              />
              <small>Example: fun-game-001</small>
            </label>

            <label>
              Date
              <input
                type="date"
                required
                value={form.event_date}
                onChange={(e) => update('event_date', e.target.value)}
              />
            </label>

            <div className="two-fields">
              <label>
                Player capacity
                <input
                  type="number"
                  min="0"
                  required
                  value={form.player_capacity}
                  onChange={(e) => update('player_capacity', e.target.value)}
                />
              </label>

              <label>
                Goalkeeper capacity
                <input
                  type="number"
                  min="0"
                  required
                  value={form.goalkeeper_capacity}
                  onChange={(e) => update('goalkeeper_capacity', e.target.value)}
                />
              </label>
            </div>

            <p className="muted">
              Total capacity: <b>{totalCapacity} participants</b>
            </p>

            <div className="two-fields">
              <label>
                Start time
                <input
                  type="time"
                  required
                  value={form.start_time}
                  onChange={(e) => update('start_time', e.target.value)}
                />
              </label>

              <label>
                End time
                <input
                  type="time"
                  value={form.end_time}
                  onChange={(e) => update('end_time', e.target.value)}
                />
              </label>
            </div>

            <label>
              Entry fee
              <input
                value={form.fee}
                onChange={(e) => update('fee', e.target.value)}
                placeholder="IDR 60,000 / player"
              />
            </label>

            <div className="form-section-title">
              LOCATION
            </div>

            <label>
              Venue name
              <input
                required
                value={form.venue_name}
                onChange={(e) => update('venue_name', e.target.value)}
                placeholder="Field name"
              />
            </label>

            <label>
              Full address
              <textarea
                required
                value={form.venue_address}
                onChange={(e) => update('venue_address', e.target.value)}
                placeholder="Venue address"
                rows={3}
              />
            </label>

            <label>
              Google Maps link
              <input
                type="url"
                value={form.maps_url}
                onChange={(e) => update('maps_url', e.target.value)}
                placeholder="https://maps.app.goo.gl/..."
              />
            </label>

            <div className="form-section-title">
              FACILITIES & NOTES
            </div>

            <div className="admin-field-group">
              <span className="admin-field-label">Facilities</span>
              <FacilityPicker value={form.facilities} onChange={(value) => update('facilities', value)} />
              <small>Select all facilities included in this event.</small>
            </div>

            <label>
              Additional description
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
                placeholder="Additional information for participants (optional)"
              />
            </label>

            <div className="form-section-title">EVENT POSTER</div>
            <label>Poster image (optional, JPG/PNG/WebP)
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImages || !!createPosterImage} onChange={(e) => { uploadEventPhotos(e.target.files, [], (urls) => setCreatePosterImage(urls[0] || ''), 2); e.currentTarget.value = ''; }} />
              <small>{uploadingImages ? 'Uploading poster...' : createPosterImage ? 'Poster uploaded. You can replace it by removing this image first.' : 'One image, maximum 8 MB. If empty, the venue photo will be used.'}</small>
            </label>
            {!!createPosterImage && <div className="admin-poster-preview"><img src={createPosterImage} alt="Event poster preview" /><button type="button" onClick={() => setCreatePosterImage('')}>Remove poster</button></div>}
            <div className="form-section-title">VENUE PHOTOS</div>
            <label>Venue photos (up to 3, JPG/PNG/WebP)
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploadingImages || createEventImages.length >= 3} onChange={(e) => { uploadEventPhotos(e.target.files, createEventImages, setCreateEventImages, 1.5); e.currentTarget.value = ''; }} />
              <small>{uploadingImages ? 'Uploading photos...' : `${createEventImages.length}/3 photos selected  |  Maximum 8 MB per photo.`}</small>
            </label>
            {!!createEventImages.length && <div className="admin-gallery-preview">{createEventImages.map((url, i) => <div key={url}><img src={url} alt={`Field photos ${i + 1}`} /><button type="button" onClick={() => setCreateEventImages(createEventImages.filter((_, index) => index !== i))}>Remove</button>{i === 0 && <small>Cover photo</small>}</div>)}</div>}
            <button className="button dark" disabled={busy || uploadingImages}>
              {busy ? 'SAVING...' : 'CREATE EVENT '}
            </button>
          </form>
          )}

          {error && <p className="notice">{error}</p>}

          {created && (
            <div className="created">
              <b>Event created successfully!</b>
              <a href={created}>{created}</a>
              <button
                type="button"
                className="copy"
                onClick={() => navigator.clipboard.writeText(created)}
              >
                Copy link
              </button>
            </div>
          )}

          {(activeSection === 'events' || activeSection === 'history') && <>
          {showArchivedEvents && <div className="admin-list-heading">Completed Events</div>}

          <button
            type="button"
            className="copy admin-refresh"
            onClick={loadEvents}
          >
            Refresh event list
          </button>
          {visibleEvents.length === 0 ? (
            <div className="admin-empty-events">{showArchivedEvents ? 'No completed events yet.' : 'No upcoming or active events yet.'}</div>
          ) : visibleEvents.map((ev) => {
            const lifecycle = getEventLifecycle(ev);
            const isOngoing = lifecycle === 'upcoming' || lifecycle === 'ongoing';
            const isCancelled = lifecycle === 'cancelled';
            const isArchivedExpanded = expandedArchivedEvents.includes(ev.id);
            const showEventControls = isOngoing || isArchivedExpanded || isCancelled;
            return (
            <div className={`event-admin-card event-admin-card-premium ${!isOngoing ? 'event-admin-card-archived' : ''}`} key={ev.id}>
              <div className="event-card-hero">
                {!!(ev.poster_image_url || ev.event_images?.[0]) && <img className="event-card-cover" src={ev.poster_image_url || ev.event_images?.[0]} alt="" />}
                <div className="event-card-hero-shade" />
                <div className="event-card-hero-content">
                  <span className="event-card-kicker">FUN GAME</span>
                  <div className="event-card-hero-title">{ev.title}</div>
                  <span className={`event-card-status ${!isOngoing ? 'is-closed' : 'is-open'}`}>
                    <i />{isCancelled ? 'CANCELLED' : lifecycle === 'completed' ? 'COMPLETED' : lifecycle === 'ongoing' ? 'ONGOING' : ev.status === 'open' ? 'UPCOMING · OPEN' : 'UPCOMING · CLOSED'}
                  </span>
                </div>
                <span className="event-card-stripes" aria-hidden="true"><i /><i /><i /></span>
              </div>

              <div className="event-card-meta">
                <span><AdminActionIcon name="calendar" />{ev.event_date || 'Date not set'}</span>
                <span><AdminActionIcon name="map-pin" />{ev.venue_name || 'Venue not set'}</span>
                {(ev.start_time || ev.end_time) && <span><AdminActionIcon name="clock" />{[ev.start_time, ev.end_time].filter(Boolean).join(' – ')}</span>}
              </div>

              <div className="event-card-stats">
                <div><AdminActionIcon name="players" /><strong>{ev.participants?.length || 0}<small> / {ev.capacity || 0}</small></strong><span>Participants</span></div>
                <div><AdminActionIcon name="player" /><strong>{ev.player_capacity ?? ev.capacity ?? 0}</strong><span>Players</span></div>
                <div><AdminActionIcon name="goalkeeper" /><strong>{ev.goalkeeper_capacity ?? 0}</strong><span>Goalkeepers</span></div>
              </div>

              <div className={`event-admin-management-grid ${expandedFinancial.includes(ev.id) || expandedDocumentation.includes(ev.id) ? "is-expanded" : ""}`}>
                <div>
                  <button type="button" className="event-financial-toggle" onClick={() => toggleExpanded(expandedFinancial, setExpandedFinancial, ev.id)}>
                    <AdminActionIcon name="wallet" /><span><strong>Event Finance</strong><small>{expandedFinancial.includes(ev.id) ? "Close panel" : "Manage transactions"}</small></span><b>›</b>
                  </button>
                  {expandedFinancial.includes(ev.id) && <FinancialPanel eventId={ev.id} eventTitle={ev.title} />}
                </div>
                <div>
                  <button type="button" className="event-financial-toggle event-documentation-admin-toggle" onClick={() => toggleDocumentationEditor(ev)}>
                    <AdminActionIcon name="image" /><span><strong>Event Media</strong><small>{expandedDocumentation.includes(ev.id) ? 'Close panel' : 'Set photo & video links'}</small></span><b>›</b>
                  </button>
                </div>
              </div>
              {expandedDocumentation.includes(ev.id) && (
                <div className="event-documentation-admin">
                  <label>Photo documentation URL<input type="url" value={documentationDrafts[ev.id]?.photo ?? ''} onChange={(e) => setDocumentationDrafts((current) => ({ ...current, [ev.id]: { ...(current[ev.id] || { photo: '', video: '' }), photo: e.target.value } }))} placeholder="https://drive.google.com/..." /></label>
                  <label>Video documentation URL<input type="url" value={documentationDrafts[ev.id]?.video ?? ''} onChange={(e) => setDocumentationDrafts((current) => ({ ...current, [ev.id]: { ...(current[ev.id] || { photo: '', video: '' }), video: e.target.value } }))} placeholder="https://drive.google.com/..." /></label>
                  <div className="event-admin-actions"><button type="button" className="admin-action-button" onClick={() => saveEventDocumentation(ev.id)} disabled={savingDocumentationId === ev.id}>{savingDocumentationId === ev.id ? 'SAVING...' : 'SAVE DOCUMENTATION LINKS'}</button></div>
                  {documentationSaveMessage[ev.id] && <p className="documentation-save-message" role="status">{documentationSaveMessage[ev.id]}</p>}
                  <div className="event-admin-actions"><button type="button" className="admin-action-button" onClick={() => checkPublicDocumentation(ev.id)}>CHECK PUBLIC PAGE LINKS</button></div>
                  {documentationPublicCheck[ev.id] && <p className="documentation-save-message" role="status">{documentationPublicCheck[ev.id]}</p>}
                  <small>This check matches the event ID between the Admin and public pages.</small>
                </div>
              )}

              {!showEventControls ? (
                <button type="button" className="archived-event-expand" onClick={() => toggleExpanded(expandedArchivedEvents, setExpandedArchivedEvents, ev.id)}>
                  <span>Completed event | Archive preview</span><b>View event details <AppIcon name="chevron-down" size={16} /></b>
                </button>
              ) : (
                <>
              {isOngoing && editingEventId === ev.id && editForm && (
                <form className="admin-form" onSubmit={saveEditEvent} style={{ marginTop: 20 }}>
                  <div className="form-section-title">EDIT EVENT DETAILS</div>

                  <label>
                    Event name
                    <input
                      required
                      value={editForm.title}
                      onChange={(e) => updateEditForm('title', e.target.value)}
                    />
                  </label>

                  <label>
                    Date
                    <input
                      type="date"
                      required
                      value={editForm.event_date}
                      onChange={(e) => updateEditForm('event_date', e.target.value)}
                    />
                  </label>

                  <div className="two-fields">
                    <label>
                      Start time
                      <input
                        type="time"
                        required
                        value={editForm.start_time}
                        onChange={(e) => updateEditForm('start_time', e.target.value)}
                      />
                    </label>
                    <label>
                      End time
                      <input
                        type="time"
                        value={editForm.end_time}
                        onChange={(e) => updateEditForm('end_time', e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="two-fields">
                    <label>
                      Player capacity
                      <input
                        type="number"
                        min="0"
                        required
                        value={editForm.player_capacity}
                        onChange={(e) => updateEditForm('player_capacity', e.target.value)}
                      />
                    </label>
                    <label>
                      Goalkeeper capacity
                      <input
                        type="number"
                        min="0"
                        required
                        value={editForm.goalkeeper_capacity}
                        onChange={(e) => updateEditForm('goalkeeper_capacity', e.target.value)}
                      />
                    </label>
                  </div>

                  <label>
                    Entry fee
                    <input
                      value={editForm.fee}
                      onChange={(e) => updateEditForm('fee', e.target.value)}
                    />
                  </label>

                  <div className="form-section-title">LOCATION</div>

                  <label>
                    Venue name
                    <input
                      required
                      value={editForm.venue_name}
                      onChange={(e) => updateEditForm('venue_name', e.target.value)}
                    />
                  </label>

                  <label>
                    Full address
                    <textarea
                      rows={3}
                      required
                      value={editForm.venue_address}
                      onChange={(e) => updateEditForm('venue_address', e.target.value)}
                    />
                  </label>

                  <label>
                    Google Maps link
                    <input
                      type="url"
                      value={editForm.maps_url}
                      onChange={(e) => updateEditForm('maps_url', e.target.value)}
                      placeholder="https://maps.app.goo.gl/..."
                    />
                  </label>

                  <div className="form-section-title">FACILITIES & NOTES</div>

                  <div className="admin-field-group">
                    <span className="admin-field-label">Facilities</span>
                    <FacilityPicker value={editForm.facilities || []} onChange={(value) => updateEditForm('facilities', value)} />
                    <small>Select all facilities included in this event.</small>
                  </div>

                  <label>
                    Additional description
                    <textarea
                      rows={3}
                      value={editForm.description}
                      onChange={(e) => updateEditForm('description', e.target.value)}
                    />
                  </label>

                  <div className="form-section-title">EVENT POSTER</div>
                  <label>Poster image (optional, JPG/PNG/WebP)
                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImages || !!editForm.poster_image_url} onChange={(e) => { uploadEventPhotos(e.target.files, [], (urls) => updateEditForm('poster_image_url', urls[0] || ''), 2); e.currentTarget.value = ''; }} />
                    <small>{uploadingImages ? 'Uploading poster...' : editForm.poster_image_url ? 'Poster uploaded. Remove it below to choose another.' : 'One image, maximum 8 MB. If empty, the venue photo will be used.'}</small>
                  </label>
                  {!!editForm.poster_image_url && <div className="admin-poster-preview"><img src={editForm.poster_image_url} alt="Event poster preview" /><button type="button" onClick={() => updateEditForm('poster_image_url', '')}>Remove poster</button></div>}
                  <div className="form-section-title">VENUE PHOTOS</div>
                  <label>Add venue photos (up to 3 total, JPG/PNG/WebP)
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploadingImages || (editForm.event_images || []).length >= 3} onChange={(e) => { uploadEventPhotos(e.target.files, editForm.event_images || [], (urls) => updateEditForm('event_images', urls as any), 1.5); e.currentTarget.value = ''; }} />
                    <small>{uploadingImages ? 'Uploading photos...' : `${(editForm.event_images || []).length}/3 photos saved | Maximum 8 MB per photo.`}</small>
                  </label>
                  {!!(editForm.event_images || []).length && <div className="admin-gallery-preview">{editForm.event_images.map((url: string, i: number) => <div key={url}><img src={url} alt={`Field photos ${i + 1}`} /><button type="button" onClick={() => updateEditForm('event_images', editForm.event_images.filter((_: string, index: number) => index !== i) as any)}>Remove</button>{i === 0 && <small>Cover photo</small>}</div>)}</div>}

                  <div className="event-admin-actions">
                    <button className="admin-action-button" type="submit" disabled={savingEdit}>
                      {savingEdit ? 'SAVING...' : 'SAVE CHANGES'}
                    </button>
                    <button
                      className="admin-action-button"
                      type="button"
                      onClick={() => {
                        setEditingEventId(null);
                        setEditForm(null);
                      }}
                      disabled={savingEdit}
                    >
                      CANCEL
                    </button>
                  </div>
                  <small>The event URL is unchanged. Participant data and payment statuses are preserved.</small>
                </form>
              )}

              <div className="event-admin-actions">
                {isOngoing && (
                <>
                <a
                  className="admin-action-link admin-card-action action-visitor"
                  href={`/event/${ev.slug}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <AdminActionIcon name="visitor" />
                  <span>Open registration page</span>
                </a>

                <button
                  type="button"
                  className="admin-action-button admin-card-action action-edit"
                  onClick={() => startEditEvent(ev)}
                >
                  <AdminActionIcon name="edit" />
                  <span>Edit event details</span>
                </button>

                <button
                  type="button"
                  className="admin-action-button admin-card-action action-quota"
                  onClick={() => editQuota(ev)}
                >
                  <AdminActionIcon name="quota" />
                  <span>Edit player / goalkeeper capacity</span>
                </button>

                <button
                  type="button"
                  className="admin-action-button admin-card-action action-generator"
                  onClick={() => toggleExpanded(expandedGenerator, setExpandedGenerator, ev.id)}
                >
                  <AdminActionIcon name="image" />
                  <span>{expandedGenerator.includes(ev.id) ? 'Close Image Generator' : 'Image Generator'}</span>
                </button>
                </>
                )}

                {(isOngoing || isCancelled) && <button type="button" className={`admin-action-button admin-card-action ${isCancelled ? 'action-edit' : 'danger-action'}`} onClick={() => setEventCancelled(ev.id, !isCancelled)}>
                  <AdminActionIcon name="close" />
                  <span>{isCancelled ? 'Restore Event' : 'Cancel Event'}</span>
                </button>}
                <button
                  type="button"
                  className="admin-action-button admin-card-action action-delete danger-action"
                  onClick={() => deleteEvent(ev.id, ev.title)}
                >
                  <AdminActionIcon name="delete" />
                  <span>Delete Event</span>
                </button>
              </div>

              {isOngoing && expandedGenerator.includes(ev.id) && (
                <SlotUpdateGenerator event={ev} />
              )}

              <div className="event-admin-secondary-actions event-admin-participant-toggle-row">
                <button
                  type="button"
                  className="admin-action-button admin-card-action participant-toggle action-participants"
                  onClick={() => toggleExpanded(expandedParticipants, setExpandedParticipants, ev.id)}
                  aria-expanded={expandedParticipants.includes(ev.id)}
                >
                  <AdminActionIcon name="players" />
                  <span>{expandedParticipants.includes(ev.id) ? 'Hide Participants' : `View Participants (${ev.participants?.length || 0})`}</span>
                  <span className="action-chevron">{expandedParticipants.includes(ev.id) ? '' : ''}</span>
                </button>
              </div>
              {expandedParticipants.includes(ev.id) && (
              <div className="admin-people">
                {[
                  { role: 'player', title: 'ACTIVE PLAYERS', subtitle: 'Participants registered as players' },
                  { role: 'goalkeeper', title: 'ACTIVE GOALKEEPERS', subtitle: 'Participants registered as goalkeepers' },
                ].map((group) => {
                  const groupPeople = [...(ev.participants || [])]
                    .filter((person: any) => (person.role || 'player') === group.role)
                    .sort((a: any, b: any) => {
                      if (!!a.paid !== !!b.paid) return a.paid ? -1 : 1;
                      const aPaidAt = new Date(a.paid_at || a.created_at || 0).getTime();
                      const bPaidAt = new Date(b.paid_at || b.created_at || 0).getTime();
                      return aPaidAt - bPaidAt;
                    });
                  return (
                    <section className="admin-active-group" key={group.role}>
                      <div className="admin-active-group-head">
                        <div><b>{group.title}</b><small>{group.subtitle}</small></div>
                        <span>{groupPeople.length} people</span>
                      </div>
                      {groupPeople.length ? groupPeople.map((p: any, i: number) => (
                        <div className="admin-person" key={p.id}>
                          <div className="admin-person-info">
                            <span>{i + 1}. {p.name}</span>
                            <span className={`payment-state ${p.paid ? 'is-paid' : 'is-unpaid'}`}>
                              {p.paid ? 'Paid' : 'Unpaid'}
                            </span>
                          </div>
                          <div className="admin-person-actions">
                            <button type="button" className={`payment-toggle ${p.paid ? 'active' : ''}`} aria-pressed={!!p.paid} disabled={busyParticipantId === p.id} onClick={() => togglePaid(ev.id, p.id, !!p.paid)}>
                              {busyParticipantId === p.id ? 'Processing...' : p.paid ? 'Paid: ON' : 'Paid: OFF'}
                            </button>
                            <button type="button" onClick={() => editPerson(ev.id, p.id, p.name)}>Edit</button>
                            <button type="button" disabled={busyDemoteId === p.id} onClick={() => demotePerson(ev.id, p.id, p.name)}>
                              {busyDemoteId === p.id ? 'Moving...' : 'Move to waiting list'}
                            </button>
                            <button type="button" onClick={() => removePerson(ev.id, p.id)}>Remove</button>
                          </div>
                        </div>
                      )) : <p className="muted admin-empty-group">No active {group.role === 'player' ? 'players' : 'goalkeepers'} yet.</p>}
                    </section>
                  );
                })}
              </div>
              )}

              {expandedParticipants.includes(ev.id) && (
              <section className="admin-waiting-list">
                <div className="admin-waiting-head">
                  <div><b>Waiting List</b><small>{ev.event_waiting_list?.length || 0} people in queue</small></div>
                  <button type="button" className="admin-action-button" onClick={() => addWaitingEntry(ev.id)}>+ Add to waiting list</button>
                </div>
                {(ev.event_waiting_list || []).length > 0 ? (
                  <ol className="admin-waiting-items">
                    {[...(ev.event_waiting_list || [])].sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()).map((entry: any, index: number) => (
                      <li key={entry.id}>
                        <div className="admin-waiting-person">
                          <b>{index + 1}. {entry.name}</b>
                          <small>{entry.role === 'goalkeeper' ? 'Goalkeeper' : 'Player'}{entry.whatsapp ? ` | WhatsApp: ${entry.whatsapp}` : ''}</small>
                        </div>
                        <div className="admin-waiting-actions">
                          <button type="button" disabled={busyWaitingId === entry.id} onClick={() => promoteWaitingEntry(ev.id, entry.id, entry.name)}>{busyWaitingId === entry.id ? 'Processing...' : 'Promote'}</button>
                          <button type="button" onClick={() => removeWaitingEntry(ev.id, entry.id, entry.name)}>Remove</button>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : <p className="muted">No participants on the waiting list yet.</p>}
              </section>
              )}

              <div className="event-admin-secondary-actions event-admin-bottom-actions">
                {isOngoing && ev.status === 'open' && (
                  <button type="button" className="admin-action-button admin-card-action close-event action-close" onClick={() => closeEvent(ev.id)}>
                    <AdminActionIcon name="close" /><span>Close registration</span>
                  </button>
                )}
                <button type="button" className="admin-action-button admin-card-action event-history-trigger" onClick={() => openEventHistory(ev.id)}>
                  <svg className="event-history-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>Participant Activity</span>
                </button>
              </div>

              {historyInlineEventId === ev.id && (
                <section className="event-inline-history">
                  <div className="event-inline-history-head"><b>EVENT HISTORY</b><button type="button" onClick={() => loadParticipantHistory(1, ev.id)}> Refresh</button></div>
                  {historyError && <p className="notice">{historyError}</p>}
                  {historyLoading ? <p className="muted">Loading history...</p> : historyItems.length ? historyItems.map((item) => (
                    <article className="participant-history-item" key={item.id}>
                      <div className="participant-history-main"><b>{item.participant_name}</b><small>{item.role === 'goalkeeper' ? 'Goalkeeper' : 'Player'}  |  {item.source_list === 'event_waiting_list' ? 'Waiting List' : 'Participants'}{item.target_list ? ` -> ${item.target_list === 'event_waiting_list' ? 'Waiting List' : 'Participants'}` : ''}</small></div>
                      <div className="participant-history-meta"><span className={`history-action history-${item.action}`}>{item.action === 'added' ? 'ADDED' : item.action === 'deleted' ? 'DELETED' : item.action === 'moved' ? 'MOVED' : 'UPDATED'}</span><time>{new Date(item.occurred_at).toLocaleString('en-US')}</time></div>
                    </article>
                  )) : <p className="muted">No activity recorded for this event.</p>}
                  <div className="history-pagination"><button type="button" disabled={historyPage <= 1 || historyLoading} onClick={() => loadParticipantHistory(historyPage - 1, ev.id)}>Previous</button><span>{historyTotal} activities | Page {historyPage}</span><button type="button" disabled={historyPage * 50 >= historyTotal || historyLoading} onClick={() => loadParticipantHistory(historyPage + 1, ev.id)}>Next</button></div>
                </section>
              )}
                </>
              )}

            </div>
            );
          })}
          </>}

        </section>
      )}

      {venueCropQueue && <ImageCropper key={venueCropQueue.index} file={venueCropQueue.files[venueCropQueue.index]} ratio={venueCropQueue.ratio} title={venueCropQueue.ratio === 1.85 ? 'Archive card background' : venueCropQueue.ratio === 2 ? 'Event poster' : 'Venue photo'} onCancel={() => { if (venueCropQueue.ratio === 1.85) setArchiveImageUploading(false); setVenueCropQueue(null); }} onSave={saveVenueCrop} />}

      <footer className="event-footer">
        FUN GAME MINI SOCCER
        <span>ADMIN CONSOLE</span>
      </footer>
    </main>
  );
}
