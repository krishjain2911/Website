export interface EventItem {
  slug: string;
  title: string;
  shortTitle: string;
  date: string;
  venue: string;
  organizer: string;
  url: string;
  status: 'coming-soon' | 'live' | 'past';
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
    status: 'coming-soon',
  },
];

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
