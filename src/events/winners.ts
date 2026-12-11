export type WinnerRank = 1 | 2 | 3;

export const MIN_VISIBLE_TICKETS = 28;

export interface Winner {
  rank: WinnerRank;
  name: string;
  mobile: string;
}

export type WinnersWarning = '' | 'duplicate_rank';

export interface WinnersResult {
  entries: number;
  winners: Winner[];
  warning: WinnersWarning;
}

export interface TicketsResult {
  entries: number;
  names: string[];
}

function toSafeCount(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

/** Convert a full name into short display format ("First L."). */
export function toShortDisplayName(fullName: string): string {
  const parts = String(fullName ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  const last = parts[parts.length - 1];
  return `${parts[0]} ${last.charAt(0).toUpperCase()}.`;
}

/** Validate and normalize a GET ?action=winners response, or return null on failure. */
export function parseWinnersResponse(rawData: unknown): WinnersResult | null {
  if (!rawData || typeof rawData !== 'object') return null;
  const data = rawData as Record<string, unknown>;
  if (data.ok !== true) return null;

  const rawWinners = Array.isArray(data.winners) ? data.winners : [];
  const winners: Winner[] = [];

  for (const item of rawWinners) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const rankNum = Number(record.rank);
    if (rankNum !== 1 && rankNum !== 2 && rankNum !== 3) continue;
    const name = String(record.name ?? '').trim();
    if (!name) continue;
    // Keep server-masked mobile exactly as returned.
    const mobile = String(record.mobile ?? '').trim();
    winners.push({
      rank: rankNum,
      name,
      mobile,
    });
  }

  const warning: WinnersWarning = data.warning === 'duplicate_rank' ? 'duplicate_rank' : '';

  return {
    entries: toSafeCount(data.entries),
    winners,
    warning,
  };
}

/** Validate and normalize a GET ?action=tickets response, or return null on failure. */
export function parseTicketsResponse(rawData: unknown): TicketsResult | null {
  if (!rawData || typeof rawData !== 'object') return null;
  const data = rawData as Record<string, unknown>;
  if (data.ok !== true) return null;

  const rawNames = Array.isArray(data.names) ? data.names : [];
  const names: string[] = [];
  for (const item of rawNames) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim();
    if (cleaned) names.push(cleaned);
  }

  return {
    entries: toSafeCount(data.entries),
    names,
  };
}

async function fetchSheetAction<T>(
  action: string,
  parseFn: (raw: unknown) => T | null,
  endpointOverride?: string,
  timeoutMs: number = 8000,
): Promise<T | null> {
  const endpoint = (endpointOverride ?? import.meta.env.PUBLIC_LUCKY_DRAW_SHEET_URL ?? '').trim();
  if (!endpoint) return null;

  const sep = endpoint.includes('?') ? '&' : '?';
  const url = `${endpoint}${sep}action=${encodeURIComponent(action)}`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timerId = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (!response.ok) return null;
    const parsed = await response.json().catch(() => null);
    return parseFn(parsed);
  } catch {
    return null;
  } finally {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  }
}

/** Fetch marked lucky-draw winners from Apps Script (?action=winners) with no custom headers. */
export async function fetchWinners(
  endpointOverride?: string,
  timeoutMs: number = 8000,
): Promise<WinnersResult | null> {
  return fetchSheetAction('winners', parseWinnersResponse, endpointOverride, timeoutMs);
}

/** Fetch shuffled short entrant display names (?action=tickets) with no custom headers. */
export async function fetchTickets(
  endpointOverride?: string,
  timeoutMs: number = 8000,
): Promise<TicketsResult | null> {
  return fetchSheetAction('tickets', parseTicketsResponse, endpointOverride, timeoutMs);
}

export interface DemoSnapshot {
  winners: WinnersResult;
  tickets: TicketsResult;
}

/**
 * Local preview helper for `?demo=N` ONLY in dev builds (`import.meta.env.DEV`).
 * Completely stripped by Vite from production builds.
 */
export function getDevDemoSnapshot(): DemoSnapshot | null {
  if (!import.meta.env.DEV) return null;
  if (typeof window === 'undefined') return null;

  const raw = new URLSearchParams(window.location.search).get('demo');
  if (raw === null) return null;

  const count = Math.max(0, Math.min(500, Math.floor(Number(raw) || 0)));
  const first = [
    'Rahul', 'Priya', 'Kiran', 'Sneha', 'Amit', 'Neha', 'Suresh', 'Deepa',
    'Arjun', 'Meera', 'Karan', 'Pooja', 'Nikhil', 'Kavita', 'Siddharth', 'Divya',
    'Rajesh', 'Nisha', 'Manish', 'Swati', 'Varun', 'Anjali', 'Gaurav', 'Shruti',
  ];
  const last = ['S.', 'M.', 'P.', 'V.', 'K.', 'D.', 'N.', 'R.', 'B.', 'T.', 'G.', 'L.'];
  const names: string[] = [];
  for (let i = 0; i < count; i++) {
    names.push(`${first[i % first.length]} ${last[Math.floor(i / first.length) % last.length]}`);
  }

  const demoWinners: Winner[] =
    count >= 3
      ? [
          { rank: 1, name: 'Ananya Deshmukh', mobile: '98XXXXX210' },
          { rank: 2, name: 'Vikramaditya Kulkarni', mobile: '97XXXXX654' },
          { rank: 3, name: 'Rohan Subramanian', mobile: '99XXXXX876' },
        ]
      : [];

  return {
    winners: { entries: count, winners: demoWinners, warning: '' },
    tickets: { entries: count, names },
  };
}
