
'use client';

import SlotUpdateGenerator from './SlotUpdateGenerator';
import FinancialPanel from './FinancialPanel';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';

function AdminActionIcon({ name }: { name: string }) {
  const common = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  const paths: Record<string, ReactNode> = {
    visitor: <><path d="M14 3h7v7"/><path d="M10 14 21 3"/><path d="M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6"/></>,
    edit: <><path d="m16 4 4 4"/><path d="M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z"/></>,
    quota: <><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="11" cy="18" r="2" fill="currentColor"/></>,
    image: <><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></>,
    delete: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6"/><path d="M10 11v5m4-5v5"/></>,
    players: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    close: <><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 9h18M9 14h6"/></>,
  };
  return <svg {...common}>{paths[name] || <circle cx="12" cy="12" r="8"/>}</svg>;
}

export default function AdminPage() {
  const [pin, setPin] = useState('');
  const [logged, setLogged] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState('');
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [showArchivedEvents, setShowArchivedEvents] = useState(false);

  const [form, setForm] = useState({
    title: 'FUN GAME MINI SOCCER',
    slug: 'fun-game-001',
    event_date: '',
    start_time: '18:00',
    end_time: '20:00',
    venue_name: '',
    venue_address: '',
    maps_url: '',
    facilities: 'Air mineral, Fotografer',
    player_capacity: '28',
    goalkeeper_capacity: '4',
    fee: 'Rp60.000',
    description: '',
  });

  const [created, setCreated] = useState('');
  const [createEventImages, setCreateEventImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [expandedParticipants, setExpandedParticipants] = useState<string[]>([]);
  const [expandedGenerator, setExpandedGenerator] = useState<string[]>([]);
  const [expandedArchivedEvents, setExpandedArchivedEvents] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState<any[]>([]);
  const [busyParticipantId, setBusyParticipantId] = useState<string | null>(null);
  const [busyDemoteId, setBusyDemoteId] = useState<string | null>(null);
  const [busyWaitingId, setBusyWaitingId] = useState<string | null>(null);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [financialOverviewOpen, setFinancialOverviewOpen] = useState(false);
  const [expandedFinancial, setExpandedFinancial] = useState<string[]>([]);
  const [expandedDocumentation, setExpandedDocumentation] = useState<string[]>([]);
  const [documentationDrafts, setDocumentationDrafts] = useState<Record<string, { photo: string; video: string }>>({});
  const [savingDocumentationId, setSavingDocumentationId] = useState<string | null>(null);
  const [documentationSaveMessage, setDocumentationSaveMessage] = useState<Record<string, string>>({});
  const [documentationPublicCheck, setDocumentationPublicCheck] = useState<Record<string, string>>({});
  const [analyticsPeriod, setAnalyticsPeriod] = useState('7d');
  const [analyticsEventId, setAnalyticsEventId] = useState('all');
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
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
        setError('Gagal memuat daftar event.');
        return;
      }

      const data = await r.json();
      setEvents(data);
    } catch {
      setError('Gagal menghubungi server.');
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

  function toggleDocumentationEditor(ev: any) {
    const isOpen = expandedDocumentation.includes(ev.id);
    setExpandedDocumentation((current) => isOpen ? current.filter((id) => id !== ev.id) : [...current, ev.id]);
    if (!isOpen) setDocumentationDrafts((current) => ({ ...current, [ev.id]: { photo: ev.photo_documentation_url || '', video: ev.video_documentation_url || '' } }));
  }

  async function checkPublicDocumentation(eventId: string) {
    setDocumentationPublicCheck((current) => ({ ...current, [eventId]: 'Memeriksa data yang dibaca halaman publik...' }));
    try {
      const [publicResponse, adminResponse] = await Promise.all([
        fetch(`/api/events?verify=${Date.now()}`, { cache: 'no-store' }),
        fetch(`/api/admin/events?verify=${Date.now()}`, { cache: 'no-store' }),
      ]);
      const [publicEvents, adminEvents] = await Promise.all([publicResponse.json(), adminResponse.json()]);
      if (!publicResponse.ok || !Array.isArray(publicEvents)) throw new Error('Gagal membaca API publik.');
      if (!adminResponse.ok || !Array.isArray(adminEvents)) throw new Error(adminEvents.error || 'Gagal membaca API Admin.');
      const publicEvent = publicEvents.find((item: any) => item.id === eventId);
      const adminEvent = adminEvents.find((item: any) => item.id === eventId);
      if (!publicEvent || !adminEvent) throw new Error('ID event tidak ditemukan pada salah satu API.');
      const [photo, video] = [publicEvent.photo_documentation_url, publicEvent.video_documentation_url];
      const [adminPhoto, adminVideo] = [adminEvent.photo_documentation_url, adminEvent.video_documentation_url];
      setDocumentationPublicCheck((current) => ({
        ...current,
        [eventId]: `ID cocok · Admin: Foto ${adminPhoto ? 'ADA' : 'KOSONG'}, Video ${adminVideo ? 'ADA' : 'KOSONG'} · Publik: Foto ${photo ? 'ADA' : 'KOSONG'}, Video ${video ? 'ADA' : 'KOSONG'} · Slug: ${publicEvent.slug}`,
      }));
    } catch (err) {
      setDocumentationPublicCheck((current) => ({ ...current, [eventId]: err instanceof Error ? err.message : 'Pemeriksaan gagal.' }));
    }
  }

  async function saveEventDocumentation(eventId: string) {
    const draft = documentationDrafts[eventId] || { photo: '', video: '' };
    const photo = draft.photo.trim();
    const video = draft.video.trim();
    if (photo && !/^https?:\/\//i.test(photo)) { setDocumentationSaveMessage((current) => ({ ...current, [eventId]: 'Link foto harus diawali http:// atau https://.' })); return; }
    if (video && !/^https?:\/\//i.test(video)) { setDocumentationSaveMessage((current) => ({ ...current, [eventId]: 'Link video harus diawali http:// atau https://.' })); return; }
    setSavingDocumentationId(eventId);
    setDocumentationSaveMessage((current) => ({ ...current, [eventId]: '' }));
    setError('');
    try {
      const response = await fetch(`/api/admin/events/${eventId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photo_documentation_url: photo || null, video_documentation_url: video || null }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Gagal menyimpan link dokumentasi.');
      const saved = result.event;
      if ((saved?.photo_documentation_url || '') !== (photo || '') || (saved?.video_documentation_url || '') !== (video || '')) {
        throw new Error('Server belum mengonfirmasi kedua link tersimpan. Coba simpan ulang.');
      }
      await loadEvents();
      setDocumentationDrafts((current) => ({ ...current, [eventId]: { photo, video } }));
      setDocumentationSaveMessage((current) => ({ ...current, [eventId]: 'Link dokumentasi berhasil disimpan.' }));
    } catch (err) {
      setDocumentationSaveMessage((current) => ({ ...current, [eventId]: err instanceof Error ? err.message : 'Gagal menyimpan link dokumentasi.' }));
    } finally { setSavingDocumentationId(null); }
  }

  async function loadAnalytics(eventId = analyticsEventId, period = analyticsPeriod) {
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try {
      const params = new URLSearchParams({ event_id: eventId, period });
      const response = await fetch(`/api/admin/analytics?${params.toString()}`, { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Gagal memuat analytics.');
      setAnalyticsData(data);
    } catch (err) {
      setAnalyticsError(err instanceof Error ? err.message : 'Gagal memuat analytics.');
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
      if (!response.ok) throw new Error(data.error || 'Gagal memuat history peserta.');
      setHistoryItems(data.items || []);
      setHistoryTotal(data.total || 0);
      setHistoryPage(page);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Gagal memuat history.');
    } finally {
      setHistoryLoading(false);
    }
  }

  function openEventHistory(eventId: string) {
    const next = historyInlineEventId === eventId ? null : eventId;
    setHistoryOpen(false);
    setHistoryInlineEventId(next);
    setHistoryEvent(eventId);
    setHistoryAction('all');
    setHistorySearch('');
    setHistoryPage(1);
    if (next) loadParticipantHistory(1, eventId);
  }

  // DELETE PARTICIPANT
  async function removePerson(eventId: string, personId: string) {
    if (!confirm('Hapus peserta ini?')) return;

    const r = await fetch(
      `/api/admin/events/${eventId}/participants/${personId}`,
      { method: 'DELETE' }
    );

    if (r.ok) {
      await loadEvents();
    } else {
      setError('Gagal menghapus peserta.');
    }
  }

  async function demotePerson(eventId: string, personId: string, name: string) {
    if (!confirm(`Turunkan ${name} ke Waiting List? Status pembayaran akan tetap disimpan.`)) return;
    setBusyDemoteId(personId);
    setError('');
    try {
      const r = await fetch(`/api/admin/events/${eventId}/waiting-list`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'demote', participant_id: personId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Gagal memindahkan peserta ke Waiting List.');
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server saat memindahkan peserta.');
    } finally {
      setBusyDemoteId(null);
    }
  }

  // WAITING LIST: add, promote, or remove entries.
  async function addWaitingEntry(eventId: string) {
    const name = prompt('Nama peserta waiting list:');
    if (!name?.trim()) return;
    const roleAnswer = prompt('Posisi: ketik P untuk Pemain atau K untuk Kiper', 'P');
    if (!roleAnswer) return;
    const role = roleAnswer.trim().toLowerCase().startsWith('k') ? 'goalkeeper' : 'player';
    const whatsapp = prompt('Nomor WhatsApp (opsional):', '') || '';
    const r = await fetch(`/api/admin/events/${eventId}/waiting-list`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), role, whatsapp }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setError(d.error || 'Gagal menambahkan waiting list.');
    else await loadEvents();
  }

  async function promoteWaitingEntry(eventId: string, waitingId: string, name: string) {
    if (!confirm(`Promosikan ${name} ke daftar peserta aktif? Jika slot posisinya masih tersedia, peserta langsung masuk tanpa menurunkan siapa pun. Jika kuota penuh, peserta aktif terakhir yang belum bayar pada posisi sama akan dipindahkan ke Waiting List.`)) return;
    setBusyWaitingId(waitingId);
    setError('');
    try {
      const r = await fetch(`/api/admin/events/${eventId}/waiting-list`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'promote', waiting_id: waitingId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Gagal mempromosikan peserta.');
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server saat mempromosikan peserta.');
    } finally {
      setBusyWaitingId(null);
    }
  }

  async function removeWaitingEntry(eventId: string, waitingId: string, name: string) {
    if (!confirm(`Hapus ${name} dari waiting list?`)) return;
    const r = await fetch(`/api/admin/events/${eventId}/waiting-list?waiting_id=${waitingId}`, { method: 'DELETE' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setError(d.error || 'Gagal menghapus waiting list.');
    else await loadEvents();
  }

  // EDIT PARTICIPANT NAME
  async function editPerson(
    eventId: string,
    personId: string,
    oldName: string
  ) {
    const next = prompt('Edit nama peserta:', oldName);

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
      setError('Gagal mengubah nama peserta.');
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
        setError(d.error || 'Gagal mengubah status pembayaran.');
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
      setError('Gagal menghubungi server.');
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
      facilities: Array.isArray(ev.facilities)
        ? ev.facilities.join(', ')
        : ev.facilities || '',
      player_capacity: String(ev.player_capacity ?? ev.capacity ?? 0),
      goalkeeper_capacity: String(ev.goalkeeper_capacity ?? 0),
      fee: ev.fee || '',
      description: ev.description || '',
      event_images: Array.isArray(ev.event_images) ? ev.event_images.slice(0, 3) : [],
    });
  }

  function updateEditForm(key: string, value: string) {
    setEditForm((current: any) => ({ ...current, [key]: value }));
  }

  async function uploadEventPhotos(files: FileList | null, current: string[], onChange: (urls: string[]) => void) {
    if (!files?.length) return;
    const selected = Array.from(files);
    if (current.length + selected.length > 3) { setError('Maksimal 3 foto untuk satu event.'); return; }
    const body = new FormData();
    selected.forEach((file) => body.append('files', file));
    setUploadingImages(true); setError('');
    try {
      const response = await fetch('/api/admin/event-images', { method: 'POST', body });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Gagal mengunggah foto.');
      onChange([...current, ...(result.urls || [])].slice(0, 3));
    } catch (err) { setError(err instanceof Error ? err.message : 'Gagal mengunggah foto.'); }
    finally { setUploadingImages(false); }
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
      setError('Kuota pemain dan kiper tidak valid.');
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
          facilities: editForm.facilities
            .split(',')
            .map((item: string) => item.trim())
            .filter(Boolean),
          player_capacity: playerCapacity,
          goalkeeper_capacity: goalkeeperCapacity,
          fee: editForm.fee,
          description: editForm.description,
          event_images: editForm.event_images || [],
        }),
      });

      const data = await r.json().catch(() => ({}));

      if (!r.ok) {
        setError(data.error || 'Gagal menyimpan perubahan event.');
        return;
      }

      setEditingEventId(null);
      setEditForm(null);
      await loadEvents();
    } catch {
      setError('Gagal menghubungi server saat menyimpan event.');
    } finally {
      setSavingEdit(false);
    }
  }

  // EDIT EVENT QUOTA
  async function editQuota(ev: any) {
    const player = prompt(
      'Kuota pemain:',
      String(ev.player_capacity ?? ev.capacity)
    );

    if (player === null) return;

    const keeper = prompt(
      'Kuota kiper:',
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
      setError(d.error || 'Gagal mengubah kuota.');
    }
  }

  // CLOSE EVENT
  async function closeEvent(eventId: string) {
    if (!confirm('Tutup pendaftaran event ini?')) return;

    const r = await fetch(`/api/admin/events/${eventId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'closed' }),
    });

    if (r.ok) {
      await loadEvents();
    } else {
      setError('Gagal menutup event.');
    }
  }

  async function deleteEvent(eventId: string, title: string) {
    if (!confirm(`Hapus event "${title}" beserta seluruh data pesertanya? Tindakan ini tidak bisa dibatalkan.`)) return;

    const r = await fetch(`/api/admin/events/${eventId}`, { method: 'DELETE' });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      setEvents((current) => current.filter((event) => event.id !== eventId));
      setExpandedParticipants((current) => current.filter((id) => id !== eventId));
      setExpandedGenerator((current) => current.filter((id) => id !== eventId));
    } else {
      setError(d.error || 'Gagal menghapus event.');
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
      error: 'Server gagal mengirim respons JSON. Cek terminal VS Code.',
    }));

    if (!r.ok) {
      setError(d.error || 'Login gagal.');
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
      facilities: form.facilities
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      player_capacity: playerCapacity,
      goalkeeper_capacity: goalkeeperCapacity,
      capacity: playerCapacity + goalkeeperCapacity,
      event_images: createEventImages,
    };

    try {
      const r = await fetch('/api/admin/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const d = await r.json();

      if (!r.ok) {
        setError(d.error || 'Gagal membuat event.');
        return;
      }

      setCreated(`${location.origin}/event/${d.slug}`);
      setShowCreateForm(false);
      await loadEvents();
    } catch {
      setError('Gagal menghubungi server.');
    } finally {
      setBusy(false);
    }
  }

  const update = (k: string, v: string) => {
    setForm((s) => ({ ...s, [k]: v }));
  };

  const totalCapacity =
    Number(form.player_capacity || 0) +
    Number(form.goalkeeper_capacity || 0);
  const todayDate = new Date().toLocaleDateString('en-CA');
  const visibleEvents = events.filter((ev) => showArchivedEvents
    ? String(ev.event_date || '') < todayDate
    : String(ev.event_date || '') >= todayDate);

  return (
    <main className="admin-shell">
      <header className="admin-head">
        <button type="button" className="admin-menu-trigger" aria-label="Buka menu admin" aria-expanded={adminMenuOpen} onClick={() => setAdminMenuOpen((value) => !value)}>
          <span></span><span></span><span></span>
        </button>
        <a href="/" className="brand-mark"><strong>Fun Game</strong><span>Mini Soccer</span></a>
        <span className="admin-head-label">ADMIN</span>
      </header>
      {logged && adminMenuOpen && (
        <div className="admin-menu-backdrop" onClick={() => setAdminMenuOpen(false)}>
          <nav className="admin-side-menu" aria-label="Menu admin" onClick={(event) => event.stopPropagation()}>
            <div className="admin-side-brand"><strong>Fun Game</strong><span>Mini Soccer</span></div>
            <button type="button" className="admin-side-create" onClick={() => { setShowCreateForm(true); setCreated(''); setShowArchivedEvents(false); setAnalyticsOpen(false); setFinancialOverviewOpen(false); setHistoryOpen(false); setAdminMenuOpen(false); }}>＋ <span>Buat Event</span></button>
            <div className="admin-side-caption">MENU ADMIN</div>
            <button type="button" className={!showArchivedEvents && !analyticsOpen && !financialOverviewOpen && !historyOpen ? "active" : ""} onClick={() => { setShowArchivedEvents(false); setAnalyticsOpen(false); setFinancialOverviewOpen(false); setHistoryOpen(false); setAdminMenuOpen(false); }}> <span className="admin-nav-icon">▣</span> Event Aktif</button>
            <button type="button" className={showArchivedEvents ? "active" : ""} onClick={() => { setShowArchivedEvents(true); setShowCreateForm(false); setAnalyticsOpen(false); setFinancialOverviewOpen(false); setHistoryOpen(false); setAdminMenuOpen(false); }}><span className="admin-nav-icon">◷</span> History Event</button>
            <button type="button" onClick={() => { setShowArchivedEvents(false); setAnalyticsOpen(false); setFinancialOverviewOpen(true); setHistoryOpen(false); setAdminMenuOpen(false); }}><span className="admin-nav-icon">▥</span> Financial Overview</button>
            <button type="button" onClick={() => { setShowArchivedEvents(false); setAnalyticsOpen(false); setFinancialOverviewOpen(false); setHistoryOpen(true); setHistoryEvent('all'); loadParticipantHistory(1, 'all'); setAdminMenuOpen(false); }}><span className="admin-nav-icon">♧</span> History Peserta</button>
            <button type="button" onClick={() => { setShowArchivedEvents(false); setAnalyticsOpen(true); setFinancialOverviewOpen(false); setHistoryOpen(false); loadAnalytics(); setAdminMenuOpen(false); }}><span className="admin-nav-icon">⌁</span> Analytics</button>
            <div className="admin-side-spacer"></div>
            <div className="admin-side-footnote">ADMIN CONTROL</div>
          </nav>
        </div>
      )}

      {checkingSession ? (
        <section className="admin-login"><p>Memeriksa sesi admin...</p></section>
      ) : !logged ? (
        <section className="admin-login">
          <span className="eyebrow">RESTRICTED ACCESS</span>
          <h1>
            Admin
            <br />
            <em>area.</em>
          </h1>

          <p>
            Masukkan PIN 6 digit untuk mengelola pertandingan.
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
              placeholder="••••••"
              required
            />

            <button className="button dark">
              MASUK →
            </button>
          </form>

          {error && <p className="notice">{error}</p>}
        </section>
      ) : (
        <section className="admin-form-wrap">
          <div className="admin-dashboard-toolbar">
            <div className="admin-dashboard-heading">
              <span className="eyebrow">EVENT MANAGEMENT</span>
              <h1>{showArchivedEvents ? 'History Event' : 'Event Aktif'}</h1>
              <p className="muted">{showArchivedEvents ? 'Arsip event yang sudah selesai.' : 'Kelola event yang sedang berlangsung dan akan datang.'}</p>
            </div>
          </div>
          {analyticsOpen && (
            <section className="analytics-panel">
              <div className="analytics-panel-head"><div><span className="eyebrow">TRAFFIC OVERVIEW</span><h2>Website Analytics</h2><p>Data kunjungan mulai dihitung setelah fitur ini aktif.</p></div><button type="button" className="section-close-button" onClick={() => setAnalyticsOpen(false)}>Tutup ×</button></div>
              <div className="analytics-filters">
                <label>EVENT<select value={analyticsEventId} onChange={(e) => { setAnalyticsEventId(e.target.value); loadAnalytics(e.target.value, analyticsPeriod); }}><option value="all">Semua Event & Halaman</option>{events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}</select></label>
                <label>PERIODE<select value={analyticsPeriod} onChange={(e) => { setAnalyticsPeriod(e.target.value); loadAnalytics(analyticsEventId, e.target.value); }}><option value="7d">7 Hari Terakhir</option><option value="30d">30 Hari Terakhir</option><option value="all">Semua Waktu</option></select></label>
              </div>
              {analyticsError ? <p className="notice">{analyticsError}</p> : analyticsLoading && !analyticsData ? <p className="muted">Memuat data analytics...</p> : analyticsData && <>
                <div className="analytics-kpis"><div><small>PAGE VIEWS</small><strong>{analyticsData.total_views.toLocaleString('id-ID')}</strong></div><div><small>UNIQUE VISITORS</small><strong>{analyticsData.unique_visitors.toLocaleString('id-ID')}</strong></div></div>
                <div className="analytics-breakdown"><h3>TRAFFIC HALAMAN</h3><div><span>Landing page /event</span><b>{analyticsData.by_page.directory || 0}</b></div><div><span>Tab Ongoing Event</span><b>{analyticsData.by_page.ongoing_tab || 0}</b></div><div><span>Tab History Event</span><b>{analyticsData.by_page.history_tab || 0}</b></div><div><span>Detail halaman event</span><b>{analyticsData.by_page.event_detail || 0}</b></div></div>
                <div className="analytics-breakdown"><h3>PERFORMA PER EVENT</h3>{(analyticsData.events || []).filter((ev: any) => analyticsEventId === 'all' || ev.id === analyticsEventId).map((ev: any) => { const stat = analyticsData.by_event?.[ev.id] || { views: 0, unique_visitors: 0 }; return <div key={ev.id}><span>{ev.title}</span><b>{stat.views} views · {stat.unique_visitors} visitors</b></div>; })}</div>
                {analyticsData.truncated && <p className="muted">Data dibatasi 10.000 kunjungan terbaru untuk satu permintaan.</p>}
                {analyticsData.total_views === 0 && <p className="muted">Belum ada data kunjungan pada periode ini. Traffic mulai tercatat setelah migration dijalankan dan versi terbaru ter-deploy.</p>}
              </>}
            </section>
          )}
          {financialOverviewOpen && <FinancialPanel onClose={() => setFinancialOverviewOpen(false)} />}

          
          {historyOpen && (
            <section className="analytics-panel participant-history-panel">
              <div className="analytics-panel-head"><div><span className="eyebrow">PARTICIPANT ARCHIVE</span><h2>History Peserta</h2><p>{historyTotal.toLocaleString('id-ID')} aktivitas tercatat</p></div><button type="button" className="section-close-button" onClick={() => setHistoryOpen(false)}>Tutup ×</button></div>
              <div className="analytics-filters history-filters">
                <label>CARI NAMA<input value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} placeholder="Ketik nama peserta..." /></label>
                <label>EVENT<select value={historyEvent} onChange={(e) => setHistoryEvent(e.target.value)}><option value="all">Semua Event</option>{events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}</select></label>
                <label>AKTIVITAS<select value={historyAction} onChange={(e) => setHistoryAction(e.target.value)}><option value="all">Semua Aktivitas</option><option value="added">Ditambahkan</option><option value="deleted">Dihapus</option><option value="updated">Diubah</option><option value="moved">Dipindahkan</option></select></label>
                <button type="button" className="admin-action-button" onClick={() => loadParticipantHistory(1)} disabled={historyLoading}>Terapkan Filter</button>
              </div>
              {historyError && <p className="notice">{historyError}</p>}
              {historyLoading ? <p className="muted">Memuat history...</p> : historyItems.length ? <div className="participant-history-list">{historyItems.map((item) => <article className="participant-history-item" key={item.id}>
                <div className="participant-history-main"><b>{item.participant_name}</b><small>{item.event_title} · {item.role === 'goalkeeper' ? 'Kiper' : 'Pemain'} · {item.source_list === 'event_waiting_list' ? 'Waiting List' : 'Peserta'}{item.target_list ? ` → ${item.target_list === 'event_waiting_list' ? 'Waiting List' : 'Peserta'}` : ''}</small></div>
                <div className="participant-history-meta"><span className={`history-action history-${item.action}`}>{item.action === 'added' ? 'DITAMBAHKAN' : item.action === 'deleted' ? 'DIHAPUS' : item.action === 'moved' ? 'DIPINDAHKAN' : 'DIUBAH'}</span><time>{new Date(item.occurred_at).toLocaleString('id-ID')}</time></div>
              </article>)}</div> : <p className="muted">Belum ada aktivitas. Pastikan migration history sudah dijalankan di Supabase.</p>}
              <div className="history-pagination"><button type="button" disabled={historyPage <= 1 || historyLoading} onClick={() => loadParticipantHistory(historyPage - 1)}>← Sebelumnya</button><span>Halaman {historyPage} · {historyTotal} aktivitas</span><button type="button" disabled={historyPage * 50 >= historyTotal || historyLoading} onClick={() => loadParticipantHistory(historyPage + 1)}>Berikutnya →</button></div>
            </section>
          )}

          {showCreateForm && (
          <form className="admin-form" onSubmit={create}>
            <div className="form-section-title">
              01 / INFORMASI EVENT
            </div>

            <label>
              Nama event
              <input
                required
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
              />
            </label>

            <label>
              Slug / kode link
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
              <small>Contoh: fun-game-001</small>
            </label>

            <label>
              Tanggal
              <input
                type="date"
                required
                value={form.event_date}
                onChange={(e) => update('event_date', e.target.value)}
              />
            </label>

            <div className="two-fields">
              <label>
                Kuota pemain
                <input
                  type="number"
                  min="0"
                  required
                  value={form.player_capacity}
                  onChange={(e) => update('player_capacity', e.target.value)}
                />
              </label>

              <label>
                Kuota kiper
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
              Total kapasitas otomatis: <b>{totalCapacity} peserta</b>
            </p>

            <div className="two-fields">
              <label>
                Jam mulai
                <input
                  type="time"
                  required
                  value={form.start_time}
                  onChange={(e) => update('start_time', e.target.value)}
                />
              </label>

              <label>
                Jam selesai
                <input
                  type="time"
                  value={form.end_time}
                  onChange={(e) => update('end_time', e.target.value)}
                />
              </label>
            </div>

            <label>
              HTM
              <input
                value={form.fee}
                onChange={(e) => update('fee', e.target.value)}
                placeholder="Rp60.000 / pemain"
              />
            </label>

            <div className="form-section-title">
              02 / LOKASI
            </div>

            <label>
              Nama venue
              <input
                required
                value={form.venue_name}
                onChange={(e) => update('venue_name', e.target.value)}
                placeholder="Nama lapangan"
              />
            </label>

            <label>
              Alamat lengkap
              <textarea
                required
                value={form.venue_address}
                onChange={(e) => update('venue_address', e.target.value)}
                placeholder="Alamat venue"
                rows={3}
              />
            </label>

            <label>
              Link Google Maps
              <input
                type="url"
                value={form.maps_url}
                onChange={(e) => update('maps_url', e.target.value)}
                placeholder="https://maps.app.goo.gl/..."
              />
            </label>

            <div className="form-section-title">
              03 / FASILITAS & CATATAN
            </div>

            <label>
              Fasilitas
              <input
                value={form.facilities}
                onChange={(e) => update('facilities', e.target.value)}
                placeholder="Air mineral, Fotografer, Toilet"
              />
              <small>Pisahkan setiap fasilitas dengan koma.</small>
            </label>

            <label>
              Deskripsi tambahan
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
                placeholder="Info tambahan untuk peserta (opsional)"
              />
            </label>

            <div className="form-section-title">04 / FOTO LAPANGAN</div>
            <label>Foto lapangan (maksimal 3, JPG/PNG/WebP)
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploadingImages || createEventImages.length >= 3} onChange={(e) => { uploadEventPhotos(e.target.files, createEventImages, setCreateEventImages); e.currentTarget.value = ''; }} />
              <small>{uploadingImages ? 'Mengunggah foto...' : `${createEventImages.length}/3 foto terpilih · Maksimal 8 MB per foto.`}</small>
            </label>
            {!!createEventImages.length && <div className="admin-gallery-preview">{createEventImages.map((url, i) => <div key={url}><img src={url} alt={`Foto lapangan ${i + 1}`} /><button type="button" onClick={() => setCreateEventImages(createEventImages.filter((_, index) => index !== i))}>Hapus</button>{i === 0 && <small>Foto utama</small>}</div>)}</div>}
            <button className="button dark" disabled={busy || uploadingImages}>
              {busy ? 'MENYIMPAN...' : 'BUAT EVENT →'}
            </button>
          </form>
          )}

          {error && <p className="notice">{error}</p>}

          {created && (
            <div className="created">
              <b>Event berhasil dibuat!</b>
              <a href={created}>{created}</a>
              <button
                type="button"
                className="copy"
                onClick={() => navigator.clipboard.writeText(created)}
              >
                Salin link
              </button>
            </div>
          )}

          <div
            className="form-section-title"
            style={{ marginTop: 42 }}
          >
            {showArchivedEvents ? '05 / ARSIP EVENT SELESAI' : '04 / EVENT AKTIF & DAFTAR PESERTA'}
          </div>

          <button
            type="button"
            className="copy admin-refresh"
            onClick={loadEvents}
          >
            Refresh daftar event
          </button>
          {visibleEvents.length === 0 ? (
            <div className="admin-empty-events">{showArchivedEvents ? 'Belum ada event yang selesai.' : 'Belum ada event aktif atau event mendatang.'}</div>
          ) : visibleEvents.map((ev) => {
            const isOngoing = String(ev.event_date || '') >= todayDate;
            const isArchivedExpanded = expandedArchivedEvents.includes(ev.id);
            const showEventControls = isOngoing || isArchivedExpanded;
            return (
            <div className={`event-admin-card ${!isOngoing ? 'event-admin-card-archived' : ''}`} key={ev.id}>
              <div className="event-admin-top">
                <div>
                  <b>{ev.title}</b>
                  <small>
                    {ev.event_date} · {ev.venue_name} ·{' '}
                    {ev.participants?.length || 0}/{ev.capacity} peserta ·
                    Pemain {ev.player_capacity ?? ev.capacity} ·
                    Kiper {ev.goalkeeper_capacity ?? 0}
                  </small>
                </div>

                <span className={`admin-status ${!isOngoing ? 'is-closed' : 'is-open'}`}>
                  {!isOngoing ? 'CLOSED' : 'OPEN'}
                </span>
              </div>

              <button type="button" className="event-financial-toggle" onClick={() => toggleExpanded(expandedFinancial, setExpandedFinancial, ev.id)}>
                <span>Financial Event</span><b>{expandedFinancial.includes(ev.id) ? "Tutup" : "Kelola transaksi"}</b>
              </button>
              {expandedFinancial.includes(ev.id) && <FinancialPanel eventId={ev.id} eventTitle={ev.title} />}

              <button type="button" className="event-financial-toggle event-documentation-admin-toggle" onClick={() => toggleDocumentationEditor(ev)}>
                <span>Dokumentasi Event</span><b>{expandedDocumentation.includes(ev.id) ? 'Tutup' : 'Atur link foto & video'}</b>
              </button>
              {expandedDocumentation.includes(ev.id) && (
                <div className="event-documentation-admin">
                  <label>Link Dokumentasi Foto<input type="url" value={documentationDrafts[ev.id]?.photo ?? ''} onChange={(e) => setDocumentationDrafts((current) => ({ ...current, [ev.id]: { ...(current[ev.id] || { photo: '', video: '' }), photo: e.target.value } }))} placeholder="https://drive.google.com/..." /></label>
                  <label>Link Dokumentasi Video<input type="url" value={documentationDrafts[ev.id]?.video ?? ''} onChange={(e) => setDocumentationDrafts((current) => ({ ...current, [ev.id]: { ...(current[ev.id] || { photo: '', video: '' }), video: e.target.value } }))} placeholder="https://drive.google.com/..." /></label>
                  <div className="event-admin-actions"><button type="button" className="admin-action-button" onClick={() => saveEventDocumentation(ev.id)} disabled={savingDocumentationId === ev.id}>{savingDocumentationId === ev.id ? 'MENYIMPAN...' : 'SIMPAN LINK DOKUMENTASI'}</button></div>
                  {documentationSaveMessage[ev.id] && <p className="documentation-save-message" role="status">{documentationSaveMessage[ev.id]}</p>}
                  <div className="event-admin-actions"><button type="button" className="admin-action-button" onClick={() => checkPublicDocumentation(ev.id)}>CEK LINK DI HALAMAN PUBLIK</button></div>
                  {documentationPublicCheck[ev.id] && <p className="documentation-save-message" role="status">{documentationPublicCheck[ev.id]}</p>}
                  <small>Pemeriksaan ini mencocokkan ID event yang sama antara Admin dan halaman publik.</small>
                </div>
              )}

              {!showEventControls ? (
                <button type="button" className="archived-event-expand" onClick={() => toggleExpanded(expandedArchivedEvents, setExpandedArchivedEvents, ev.id)}>
                  <span>Event selesai · Preview arsip</span><b>Lihat detail event <span aria-hidden="true">↓</span></b>
                </button>
              ) : (
                <>
              {isOngoing && editingEventId === ev.id && editForm && (
                <form className="admin-form" onSubmit={saveEditEvent} style={{ marginTop: 20 }}>
                  <div className="form-section-title">EDIT INFORMASI EVENT</div>

                  <label>
                    Nama event
                    <input
                      required
                      value={editForm.title}
                      onChange={(e) => updateEditForm('title', e.target.value)}
                    />
                  </label>

                  <label>
                    Tanggal
                    <input
                      type="date"
                      required
                      value={editForm.event_date}
                      onChange={(e) => updateEditForm('event_date', e.target.value)}
                    />
                  </label>

                  <div className="two-fields">
                    <label>
                      Jam mulai
                      <input
                        type="time"
                        required
                        value={editForm.start_time}
                        onChange={(e) => updateEditForm('start_time', e.target.value)}
                      />
                    </label>
                    <label>
                      Jam selesai
                      <input
                        type="time"
                        value={editForm.end_time}
                        onChange={(e) => updateEditForm('end_time', e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="two-fields">
                    <label>
                      Kuota pemain
                      <input
                        type="number"
                        min="0"
                        required
                        value={editForm.player_capacity}
                        onChange={(e) => updateEditForm('player_capacity', e.target.value)}
                      />
                    </label>
                    <label>
                      Kuota kiper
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
                    HTM
                    <input
                      value={editForm.fee}
                      onChange={(e) => updateEditForm('fee', e.target.value)}
                    />
                  </label>

                  <div className="form-section-title">LOKASI</div>

                  <label>
                    Nama venue
                    <input
                      required
                      value={editForm.venue_name}
                      onChange={(e) => updateEditForm('venue_name', e.target.value)}
                    />
                  </label>

                  <label>
                    Alamat lengkap
                    <textarea
                      rows={3}
                      required
                      value={editForm.venue_address}
                      onChange={(e) => updateEditForm('venue_address', e.target.value)}
                    />
                  </label>

                  <label>
                    Link Google Maps
                    <input
                      type="url"
                      value={editForm.maps_url}
                      onChange={(e) => updateEditForm('maps_url', e.target.value)}
                      placeholder="https://maps.app.goo.gl/..."
                    />
                  </label>

                  <div className="form-section-title">FASILITAS & CATATAN</div>

                  <label>
                    Fasilitas
                    <input
                      value={editForm.facilities}
                      onChange={(e) => updateEditForm('facilities', e.target.value)}
                      placeholder="Air mineral, Fotografer, Videografer"
                    />
                    <small>Pisahkan setiap fasilitas dengan koma.</small>
                  </label>

                  <label>
                    Deskripsi tambahan
                    <textarea
                      rows={3}
                      value={editForm.description}
                      onChange={(e) => updateEditForm('description', e.target.value)}
                    />
                  </label>

                  <div className="form-section-title">FOTO LAPANGAN</div>
                  <label>Tambah foto (maksimal 3 total, JPG/PNG/WebP)
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploadingImages || (editForm.event_images || []).length >= 3} onChange={(e) => { uploadEventPhotos(e.target.files, editForm.event_images || [], (urls) => updateEditForm('event_images', urls as any)); e.currentTarget.value = ''; }} />
                    <small>{uploadingImages ? 'Mengunggah foto...' : `${(editForm.event_images || []).length}/3 foto tersimpan · Maksimal 8 MB per foto.`}</small>
                  </label>
                  {!!(editForm.event_images || []).length && <div className="admin-gallery-preview">{editForm.event_images.map((url: string, i: number) => <div key={url}><img src={url} alt={`Foto lapangan ${i + 1}`} /><button type="button" onClick={() => updateEditForm('event_images', editForm.event_images.filter((_: string, index: number) => index !== i) as any)}>Hapus</button>{i === 0 && <small>Foto utama</small>}</div>)}</div>}

                  <div className="event-admin-actions">
                    <button className="admin-action-button" type="submit" disabled={savingEdit}>
                      {savingEdit ? 'MENYIMPAN...' : 'SIMPAN PERUBAHAN'}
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
                      BATAL
                    </button>
                  </div>
                  <small>Link event tidak diubah. Data peserta dan status pembayaran tetap.</small>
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
                  <span>Buka halaman peserta</span>
                </a>

                <button
                  type="button"
                  className="admin-action-button admin-card-action action-edit"
                  onClick={() => startEditEvent(ev)}
                >
                  <AdminActionIcon name="edit" />
                  <span>Edit detail event</span>
                </button>

                <button
                  type="button"
                  className="admin-action-button admin-card-action action-quota"
                  onClick={() => editQuota(ev)}
                >
                  <AdminActionIcon name="quota" />
                  <span>Ubah kuota pemain / kiper</span>
                </button>

                <button
                  type="button"
                  className="admin-action-button admin-card-action action-generator"
                  onClick={() => toggleExpanded(expandedGenerator, setExpandedGenerator, ev.id)}
                >
                  <AdminActionIcon name="image" />
                  <span>{expandedGenerator.includes(ev.id) ? 'Tutup Image Generator' : 'Image Generator'}</span>
                </button>
                </>
                )}

                <button
                  type="button"
                  className="admin-action-button admin-card-action action-delete danger-action"
                  onClick={() => deleteEvent(ev.id, ev.title)}
                >
                  <AdminActionIcon name="delete" />
                  <span>Hapus Event</span>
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
                  <span>{expandedParticipants.includes(ev.id) ? 'Sembunyikan Peserta' : `Lihat Peserta (${ev.participants?.length || 0})`}</span>
                  <span className="action-chevron">{expandedParticipants.includes(ev.id) ? '↑' : '↓'}</span>
                </button>
              </div>
              {expandedParticipants.includes(ev.id) && (
              <div className="admin-people">
                {[
                  { role: 'player', title: 'PEMAIN AKTIF', subtitle: 'Peserta dengan posisi pemain' },
                  { role: 'goalkeeper', title: 'KEEPER AKTIF', subtitle: 'Peserta dengan posisi kiper' },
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
                        <span>{groupPeople.length} orang</span>
                      </div>
                      {groupPeople.length ? groupPeople.map((p: any, i: number) => (
                        <div className="admin-person" key={p.id}>
                          <div className="admin-person-info">
                            <span>{i + 1}. {p.name}</span>
                            <span className={`payment-state ${p.paid ? 'is-paid' : 'is-unpaid'}`}>
                              {p.paid ? 'Sudah bayar' : 'Belum bayar'}
                            </span>
                          </div>
                          <div className="admin-person-actions">
                            <button type="button" className={`payment-toggle ${p.paid ? 'active' : ''}`} aria-pressed={!!p.paid} disabled={busyParticipantId === p.id} onClick={() => togglePaid(ev.id, p.id, !!p.paid)}>
                              {busyParticipantId === p.id ? 'Memproses...' : p.paid ? 'Bayar: ON' : 'Bayar: OFF'}
                            </button>
                            <button type="button" onClick={() => editPerson(ev.id, p.id, p.name)}>Edit</button>
                            <button type="button" disabled={busyDemoteId === p.id} onClick={() => demotePerson(ev.id, p.id, p.name)}>
                              {busyDemoteId === p.id ? 'Memindahkan...' : 'Turunkan ke WL'}
                            </button>
                            <button type="button" onClick={() => removePerson(ev.id, p.id)}>Hapus</button>
                          </div>
                        </div>
                      )) : <p className="muted admin-empty-group">Belum ada {group.role === 'player' ? 'pemain' : 'keeper'} aktif.</p>}
                    </section>
                  );
                })}
              </div>
              )}

              {expandedParticipants.includes(ev.id) && (
              <section className="admin-waiting-list">
                <div className="admin-waiting-head">
                  <div><b>Waiting List</b><small>{ev.event_waiting_list?.length || 0} orang dalam antrean</small></div>
                  <button type="button" className="admin-action-button" onClick={() => addWaitingEntry(ev.id)}>+ Tambah WL</button>
                </div>
                {(ev.event_waiting_list || []).length > 0 ? (
                  <ol className="admin-waiting-items">
                    {[...(ev.event_waiting_list || [])].sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()).map((entry: any, index: number) => (
                      <li key={entry.id}>
                        <div className="admin-waiting-person">
                          <b>{index + 1}. {entry.name}</b>
                          <small>{entry.role === 'goalkeeper' ? 'Kiper' : 'Pemain'}{entry.whatsapp ? ` · WA: ${entry.whatsapp}` : ''}</small>
                        </div>
                        <div className="admin-waiting-actions">
                          <button type="button" disabled={busyWaitingId === entry.id} onClick={() => promoteWaitingEntry(ev.id, entry.id, entry.name)}>{busyWaitingId === entry.id ? 'Memproses...' : 'Promosikan'}</button>
                          <button type="button" onClick={() => removeWaitingEntry(ev.id, entry.id, entry.name)}>Hapus</button>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : <p className="muted">Belum ada peserta waiting list.</p>}
              </section>
              )}

              <div className="event-admin-secondary-actions event-admin-bottom-actions">
                {isOngoing && ev.status === 'open' && (
                  <button type="button" className="admin-action-button admin-card-action close-event action-close" onClick={() => closeEvent(ev.id)}>
                    <AdminActionIcon name="close" /><span>Tutup pendaftaran</span>
                  </button>
                )}
                <button type="button" className="admin-action-button admin-card-action event-history-trigger" onClick={() => openEventHistory(ev.id)}>
                  <svg className="event-history-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>History Event</span>
                </button>
              </div>

              {historyInlineEventId === ev.id && (
                <section className="event-inline-history">
                  <div className="event-inline-history-head"><b>HISTORY EVENT</b><button type="button" onClick={() => loadParticipantHistory(1, ev.id)}>↻ Refresh</button></div>
                  {historyError && <p className="notice">{historyError}</p>}
                  {historyLoading ? <p className="muted">Memuat history...</p> : historyItems.length ? historyItems.map((item) => (
                    <article className="participant-history-item" key={item.id}>
                      <div className="participant-history-main"><b>{item.participant_name}</b><small>{item.role === 'goalkeeper' ? 'Kiper' : 'Pemain'} · {item.source_list === 'event_waiting_list' ? 'Waiting List' : 'Peserta'}{item.target_list ? ` → ${item.target_list === 'event_waiting_list' ? 'Waiting List' : 'Peserta'}` : ''}</small></div>
                      <div className="participant-history-meta"><span className={`history-action history-${item.action}`}>{item.action === 'added' ? 'DITAMBAHKAN' : item.action === 'deleted' ? 'DIHAPUS' : item.action === 'moved' ? 'DIPINDAHKAN' : 'DIUBAH'}</span><time>{new Date(item.occurred_at).toLocaleString('id-ID')}</time></div>
                    </article>
                  )) : <p className="muted">Belum ada aktivitas untuk event ini.</p>}
                  <div className="history-pagination"><button type="button" disabled={historyPage <= 1 || historyLoading} onClick={() => loadParticipantHistory(historyPage - 1, ev.id)}>← Sebelumnya</button><span>{historyTotal} aktivitas · Halaman {historyPage}</span><button type="button" disabled={historyPage * 50 >= historyTotal || historyLoading} onClick={() => loadParticipantHistory(historyPage + 1, ev.id)}>Berikutnya →</button></div>
                </section>
              )}
                </>
              )}

            </div>
            );
          })}

        </section>
      )}

      <footer className="event-footer">
        FUN GAME MINI SOCCER
        <span>ADMIN CONSOLE</span>
      </footer>
    </main>
  );
}
