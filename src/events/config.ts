export type EventStatus = 'coming-soon';

export interface EventItem {
  slug: string;
  title: string;
  date: string;
  status: EventStatus;
}

export const events: EventItem[] = [
  {
    slug: 'manufacturing-summit-2026',
    title: 'Manufacturing Summit 2026',
    date: '2026-12-18',
    status: 'coming-soon',
  },
];

/** Formats an ISO YYYY-MM-DD event date without timezone drift (e.g. "18 December 2026"). */
export function formatEventDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);
}
