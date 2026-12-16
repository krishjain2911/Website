import { getOrCreateDeviceId, getQuerySourceParam } from './luckyDraw';

export { getOrCreateDeviceId, getQuerySourceParam };

export interface BottleneckOption {
  id: string;
  text: string;
}

export const BOTTLENECK_OPTIONS: readonly BottleneckOption[] = [
  { id: 'inward-grn-delays', text: 'Inward GRN delays' },
  { id: 'planning-mrp', text: 'Planning & MRP' },
  { id: 'production-tracking', text: 'Production tracking' },
  { id: 'inventory-shortfalls', text: 'Inventory shortfalls' },
  { id: 'obsolete-substitute-parts', text: 'Obsolete / substitute parts' },
  { id: 'bom-spec-reviews', text: 'BOM & spec reviews' },
  { id: 'quality-capa', text: 'Quality & CAPA' },
  { id: 'machine-utilisation', text: 'Machine utilisation' },
  { id: 'dispatch-logistics', text: 'Dispatch & logistics' },
  { id: 'customer-complaints', text: 'Customer complaints' },
  { id: 'knowledge-management', text: 'Knowledge management' },
  { id: 'reporting-delays', text: 'Reporting delays' },
] as const;

export type BottleneckChoiceId = (typeof BOTTLENECK_OPTIONS)[number]['id'];

export const BOTTLENECK_MIN_CHARS = 3;
export const BOTTLENECK_MAX_CHARS = 120;

export interface BottleneckPayload {
  device: string;
  choices: string[];
  labels: string[];
  text: string;
  website: string;
  t: number;
  src: string;
}

const MIN_DWELL_MS = 2600;
const RETRY_DELAYS_MS = [1500, 4000] as const;

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function getPendingBottleneckStorageKey(eventSlug?: string): string {
  const slug =
    (eventSlug ??
      document.getElementById('bottleneck-root')?.getAttribute('data-slug') ??
      'event').trim() || 'event';
  return `bottleneck-pending-${slug}`;
}

export function findBottleneckOptionById(id: string): BottleneckOption | null {
  return BOTTLENECK_OPTIONS.find((opt) => opt.id === id) ?? null;
}

function savePendingBottleneck(payload: BottleneckPayload, eventSlug?: string): void {
  try {
    window.localStorage.setItem(getPendingBottleneckStorageKey(eventSlug), JSON.stringify(payload));
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

async function postBottleneckWithRetries(
  endpoint: string,
  payload: BottleneckPayload,
): Promise<boolean> {
  const body = JSON.stringify(payload);

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body,
        keepalive: true,
        redirect: 'follow',
      });
      const parsed = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      const serverErr = parsed && parsed.error === 'server';
      if (response.ok && !serverErr) {
        return true;
      }
    } catch {
      // Network error: fall through to retry or pending persistence
    }

    if (attempt < RETRY_DELAYS_MS.length) {
      await delayMs(RETRY_DELAYS_MS[attempt]);
    }
  }

  return false;
}

/** Send a bottleneck submission in the background without blocking UI; waits 2.6s dwell, retries twice, stores on failure. */
export function sendBottleneckInBackground(
  payload: BottleneckPayload,
  url: string,
  options?: { pageLoadedAt?: number; eventSlug?: string },
): void {
  const endpoint = (url ?? '').trim();
  const eventSlug = options?.eventSlug;
  if (!endpoint) {
    savePendingBottleneck(payload, eventSlug);
    return;
  }

  void (async () => {
    const loadedAt = options?.pageLoadedAt;
    const elapsed =
      typeof loadedAt === 'number' ? Math.max(0, Date.now() - loadedAt) : Math.max(0, payload.t);

    let readyPayload = payload;
    if (elapsed < MIN_DWELL_MS) {
      const waitMs = MIN_DWELL_MS - elapsed;
      await delayMs(waitMs);
      const nextT =
        typeof loadedAt === 'number'
          ? Math.max(MIN_DWELL_MS, Date.now() - loadedAt)
          : Math.max(MIN_DWELL_MS, payload.t + waitMs);
      readyPayload = { ...payload, t: nextT };
    }

    const delivered = await postBottleneckWithRetries(endpoint, readyPayload);
    if (!delivered) {
      savePendingBottleneck(readyPayload, eventSlug);
    }
  })();
}

/** Flush any pending bottleneck submission from localStorage on page load. */
export function flushPendingBottleneck(url: string, eventSlug?: string): void {
  const endpoint = (url ?? '').trim();
  if (!endpoint) return;

  const key = getPendingBottleneckStorageKey(eventSlug);
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return;
  }
  if (!raw) return;

  let pending: BottleneckPayload | null = null;
  try {
    const parsed = JSON.parse(raw) as Partial<BottleneckPayload> | null;
    if (parsed && typeof parsed === 'object') {
      const choices = Array.isArray(parsed.choices)
        ? parsed.choices.map((c) => String(c)).filter(Boolean)
        : [];
      const labels = Array.isArray(parsed.labels)
        ? parsed.labels.map((l) => String(l)).filter(Boolean)
        : [];
      const text = typeof parsed.text === 'string' ? parsed.text.trim() : '';
      if (choices.length > 0 || text.length >= BOTTLENECK_MIN_CHARS) {
        pending = {
          device: String(parsed.device ?? ''),
          choices,
          labels,
          text,
          website: String(parsed.website ?? ''),
          t: Math.max(MIN_DWELL_MS, Number(parsed.t) || MIN_DWELL_MS),
          src: String(parsed.src ?? ''),
        };
      }
    }
  } catch {
    try {
      window.localStorage.removeItem(key);
    } catch {}
    return;
  }

  if (!pending) return;

  void (async () => {
    const delivered = await postBottleneckWithRetries(endpoint, pending);
    if (delivered) {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    }
  })();
}

/* -------------------------------------------------------------------------- */
/* Projector Live Results Helpers                                             */
/* -------------------------------------------------------------------------- */

export interface BottleneckCustomEntry {
  text: string;
  ts: number;
}

export interface BottleneckResults {
  total: number;
  counts: Record<string, number>;
  custom: BottleneckCustomEntry[];
}

export interface CollapsedCustomEntry {
  key: string;
  text: string;
  ts: number;
  count: number;
}

const PROFANITY_REGEX =
  /\b(fuck\w*|shit\w*|bitch\w*|asshole\w*|bastard\w*|dick\w*|cunt\w*|crap\w*|bullshit|slut\w*|whore\w*|bloody\s+hell|madarchod|behenchod|bhosdike|chutiya|gandu|harami)\b/gi;

function toSafeCount(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function toTimestampMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val > 1e12 ? val : val * 1000;
  }
  if (typeof val === 'string' && val.trim()) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      return num > 1e12 ? num : num * 1000;
    }
    const parsed = Date.parse(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

export function createEmptyBottleneckResults(): BottleneckResults {
  const counts: Record<string, number> = {};
  for (const opt of BOTTLENECK_OPTIONS) {
    counts[opt.id] = 0;
  }
  return { total: 0, counts, custom: [] };
}

export function maskProfanity(input: string): string {
  return input.replace(PROFANITY_REGEX, '***');
}

/** Normalize raw API results into a safe BottleneckResults snapshot, or null on invalid/error responses. */
export function parseBottleneckResults(rawData: unknown): BottleneckResults | null {
  if (!rawData || typeof rawData !== 'object') return null;
  const data = rawData as Record<string, unknown>;
  if (data.ok === false) return null;

  const rawCounts =
    data.counts && typeof data.counts === 'object' ? (data.counts as Record<string, unknown>) : {};
  const counts: Record<string, number> = {};
  let defaultSum = 0;

  for (const opt of BOTTLENECK_OPTIONS) {
    const val = toSafeCount(rawCounts[opt.id]);
    counts[opt.id] = val;
    defaultSum += val;
  }

  const rawCustom = Array.isArray(data.custom) ? data.custom : [];
  const custom: BottleneckCustomEntry[] = [];
  for (const entry of rawCustom.slice(0, 200)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const text = String(item.text ?? '').trim();
    if (!text) continue;
    custom.push({
      text,
      ts: toTimestampMs(item.ts),
    });
  }

  const hasExplicitTotal =
    data.total !== undefined &&
    data.total !== null &&
    Number.isFinite(Number(data.total)) &&
    Number(data.total) >= 0;
  const parsedTotal = toSafeCount(data.total);
  const total =
    hasExplicitTotal && (parsedTotal > 0 || (defaultSum === 0 && custom.length === 0))
      ? parsedTotal
      : defaultSum + custom.length;

  return { total, counts, custom };
}

export function truncateCustomPhrase(text: string, maxLen = 40): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1).trimEnd()}…`;
}

/** Group trimmed custom entries case-insensitively, mask profanity, truncate at 40 chars, sort by count then recency. */
export function sanitizeAndCollapseCustom(
  entries: readonly BottleneckCustomEntry[],
  maxVisible = 25,
): CollapsedCustomEntry[] {
  const byKey = new Map<string, CollapsedCustomEntry>();

  for (const entry of entries) {
    const cleaned = maskProfanity(entry.text.trim().replace(/\s+/g, ' '));
    if (cleaned.length < BOTTLENECK_MIN_CHARS) continue;

    const dedupeKey = cleaned.toLowerCase();
    const existing = byKey.get(dedupeKey);
    if (existing) {
      existing.count += 1;
      if (entry.ts > existing.ts) {
        existing.ts = entry.ts;
      }
    } else {
      byKey.set(dedupeKey, {
        key: dedupeKey,
        text: truncateCustomPhrase(cleaned, 40),
        ts: entry.ts,
        count: 1,
      });
    }
  }

  return Array.from(byKey.values())
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : b.ts - a.ts))
    .slice(0, maxVisible);
}

/** Format a compact relative age like "just now", "2 min ago", "1 hr ago". */
export function formatRelativeTime(tsMs: number, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - tsMs) / 1000));
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

/** Fetch bottleneck room results cleanly from Apps Script (?action=results). */
export async function fetchBottleneckResults(
  endpointOverride?: string,
  timeoutMs = 8000,
): Promise<BottleneckResults | null> {
  const endpoint = (endpointOverride ?? import.meta.env.PUBLIC_BOTTLENECK_SHEET_URL ?? '').trim();
  if (!endpoint) return null;

  const sep = endpoint.includes('?') ? '&' : '?';
  const url = `${endpoint}${sep}action=results`;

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
    return parseBottleneckResults(parsed);
  } catch {
    return null;
  } finally {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  }
}
