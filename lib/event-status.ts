export type EventLifecycle = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

type EventSchedule = {
  event_date: string;
  start_time?: string | null;
  end_time?: string | null;
  lifecycle_status?: string | null;
};

function jakartaTimestamp(date: string, time: string) {
  return new Date(`${date}T${(time || '00:00').slice(0, 5)}:00+07:00`).getTime();
}

export function getEventLifecycle(event: EventSchedule, now = Date.now()): EventLifecycle {
  if (event.lifecycle_status === 'cancelled') return 'cancelled';
  if (!event.event_date || !event.start_time) return 'upcoming';
  const start = jakartaTimestamp(event.event_date, event.start_time);
  const end = event.end_time
    ? jakartaTimestamp(event.event_date, event.end_time)
    : start + 2 * 60 * 60 * 1000;
  if (now < start) return 'upcoming';
  if (now < end) return 'ongoing';
  return 'completed';
}

export function getEventEndTimestamp(event: EventSchedule) {
  const start = jakartaTimestamp(event.event_date, event.start_time || '00:00');
  return event.end_time
    ? jakartaTimestamp(event.event_date, event.end_time)
    : start + 2 * 60 * 60 * 1000;
}
