export type DerivedEventStatus = 'upcoming' | 'today' | 'ended';
export type LuckyDrawWindowState = 'before-open' | 'open' | 'closed';

export interface EventItem {
  slug: string;
  title: string;
  shortTitle: string;
  date: string; // ISO YYYY-MM-DD
  venue: string;
  organizer: string;
  url: string;
  status?: 'coming-soon' | 'live' | 'past';
  time?: string;
  boothNo?: string;
  summitThemes?: string[];
  rhspShowcase?: string[];
  lumaOrRegisterUrl?: string;
  /** Optional ISO-8601 datetime (with timezone offset) when lucky draw entries open. */
  entryOpensAt?: string;
  /** Optional ISO-8601 datetime (with timezone offset) when lucky draw entries close. */
  entryClosesAt?: string;
  /** Live Apps Script / webhook endpoint URL for lucky draw submissions. */
  leadEndpoint?: string;
}

export function getLuckyDrawStorageKey(slug: string): string {
  return `rhsp_entered:${slug}`;
}

export function getLegacyLuckyDrawStorageKeys(slug: string): string[] {
  return ['rhsp_entered', `rhsp:ld:${slug}`];
}

export function formatEntryOpenDateTime(isoDateTime: string): string {
  const ms = Date.parse(isoDateTime);
  if (Number.isNaN(ms)) return isoDateTime;
  return new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

export function getLuckyDrawWindow(
  event: Pick<EventItem, 'entryOpensAt' | 'entryClosesAt'>,
  nowMs: number = Date.now(),
): { state: LuckyDrawWindowState; opensLabel?: string } {
  const opensMs = event.entryOpensAt ? Date.parse(event.entryOpensAt) : NaN;
  if (!Number.isNaN(opensMs) && nowMs < opensMs) {
    return {
      state: 'before-open',
      opensLabel: formatEntryOpenDateTime(event.entryOpensAt!),
    };
  }
  const closesMs = event.entryClosesAt ? Date.parse(event.entryClosesAt) : NaN;
  if (!Number.isNaN(closesMs) && nowMs > closesMs) {
    return { state: 'closed' };
  }
  return { state: 'open' };
}

export const events: EventItem[] = [
  {
    slug: 'manufacturing-summit-2026',
    title: "8th Annual Manufacturing Leaders' India Summit & Awards 2026",
    shortTitle: 'Manufacturing Leaders Summit 2026',
    date: '2026-12-18',
    venue: 'Ginger Mumbai Airport, Mumbai',
    organizer: 'Inventicon',
    url: 'https://manufacturingleadersummit.com/',
    leadEndpoint: '',
    summitThemes: [
      'Smart Manufacturing',
      'AI & Industry 4.0',
      'Digital Transformation',
      'Sustainability',
      'Operational Excellence',
      'Resilient Supply Chains',
    ],
  },
];

const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function getEventDateParts(isoDate: string): { day: string; month: string; year: string } {
  const [yearNum, monthNum, dayNum] = isoDate.split('-').map(Number);
  if (!yearNum || !monthNum || !dayNum) {
    return { day: '--', month: '---', year: '----' };
  }
  return {
    day: String(dayNum).padStart(2, '0'),
    month: MONTHS_SHORT[monthNum - 1] || '---',
    year: String(yearNum),
  };
}

export function getEventStatus(isoDate: string, referenceDate: Date = new Date()): DerivedEventStatus {
  const todayIst = referenceDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  if (isoDate > todayIst) return 'upcoming';
  if (isoDate === todayIst) return 'today';
  return 'ended';
}

/** True once the event date has passed (IST). Read at build time by the event pages. */
export function isEventOver(event: Pick<EventItem, 'date'>): boolean {
  return getEventStatus(event.date) === 'ended';
}

export function getEventStatusLabel(status: DerivedEventStatus): 'Upcoming' | 'Today' | 'Ended' {
  if (status === 'today') return 'Today';
  if (status === 'ended') return 'Ended';
  return 'Upcoming';
}

export function formatEventDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getEventMapsUrl(venue: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue)}`;
}

function addOneDayIso(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return next.toISOString().slice(0, 10);
}

export function getGoogleCalendarUrl(event: EventItem): string {
  const startCompact = event.date.replace(/-/g, '');
  const endCompact = addOneDayIso(event.date).replace(/-/g, '');
  const details = `RHSP is attending ${event.title}. Organized by ${event.organizer}. More info: ${event.url}`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${startCompact}/${endCompact}`,
    location: event.venue,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildEventIcsContent(event: EventItem): string {
  const startCompact = event.date.replace(/-/g, '');
  const endCompact = addOneDayIso(event.date).replace(/-/g, '');
  const escapeIcs = (str: string) =>
    str.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RHSP//Events//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.slug}@rhsp.solutions`,
    `DTSTART;VALUE=DATE:${startCompact}`,
    `DTEND;VALUE=DATE:${endCompact}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `LOCATION:${escapeIcs(event.venue)}`,
    `DESCRIPTION:${escapeIcs(`RHSP is attending. Organized by ${event.organizer}. ${event.url}`)}`,
    `URL:${event.url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
