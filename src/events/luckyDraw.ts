import { getLegacyLuckyDrawStorageKeys, getLuckyDrawStorageKey } from './config';

export const LUCKY_DRAW_OPENS_AT = '';

export const POLL_1_OPTIONS = [
  { id: 'p1_exploring', label: 'Exploring & Evaluating Use Cases' },
  { id: 'p1_pilot', label: 'Running Isolated Pilot / PoC Projects' },
  { id: 'p1_production', label: 'Hands-On Production Implementation' },
  { id: 'p1_not_started', label: 'Yet to start' },
] as const;

export const POLL_2_OPTIONS = [
  { id: 'p2_supply', label: 'Supply Chain & Vendor Procurement' },
  { id: 'p2_shopfloor', label: 'Shop-Floor Operations & Shift Readiness' },
  { id: 'p2_backoffice', label: 'Back-Office, Quoting & Finance (RFQ / GRN)' },
  { id: 'p2_quality', label: 'Quality Control & Compliance Documentation' },
] as const;

export const POLL_3_OPTIONS = [
  { id: 'p3_leadership', label: 'Leadership (CXO / Founder / MD)' },
  { id: 'p3_plant_ops', label: 'Plant & operations head' },
  { id: 'p3_shop_floor', label: 'Shop floor & production' },
  { id: 'p3_maintenance', label: 'Maintenance' },
  { id: 'p3_quality', label: 'Quality' },
  { id: 'p3_supply_chain', label: 'Supply chain & procurement' },
  { id: 'p3_it', label: 'IT / Digital' },
  { id: 'p3_sales', label: 'Sales & business development' },
  { id: 'p3_marketing', label: 'Marketing' },
  { id: 'p3_finance', label: 'Finance' },
  { id: 'p3_other', label: 'Something else' },
] as const;

export type Poll1OptionId = (typeof POLL_1_OPTIONS)[number]['id'];
export type Poll2OptionId = (typeof POLL_2_OPTIONS)[number]['id'];
export type Poll3OptionId = (typeof POLL_3_OPTIONS)[number]['id'];

export type PollKey = 'poll1' | 'poll2' | 'poll3';
export const POLL_DISPLAY_ORDER = ['poll3', 'poll1', 'poll2'] as const;

export type LeadQuestionKey =
  | 'usage'
  | 'reason'
  | 'leadership'
  | 'autonomy'
  | 'blocker'
  | 'patience';

export interface LeadQuestionOption {
  id: string;
  emoji: string;
  label: string;
}

export interface LeadQuestion {
  key: LeadQuestionKey;
  emoji: string;
  question: string;
  options: readonly LeadQuestionOption[];
}

export const LEAD_QUESTIONS: readonly LeadQuestion[] = [
  {
    key: 'usage',
    emoji: '🤖',
    question: 'How is AI used at your workplace right now?',
    options: [
      { id: 'usage_core_ops', emoji: '🚀', label: 'Running core daily operations' },
      { id: 'usage_few_teams', emoji: '👥', label: 'Used in a few teams' },
      { id: 'usage_trial', emoji: '🧪', label: 'Company trial underway' },
      { id: 'usage_chatgpt', emoji: '💬', label: 'People use ChatGPT on their own' },
      { id: 'usage_yet_to_begin', emoji: '🌱', label: 'Yet to begin' },
    ],
  },
  {
    key: 'reason',
    emoji: '🎯',
    question: 'What is the main reason your organisation uses AI (or plans to)?',
    options: [
      { id: 'reason_costs', emoji: '💸', label: 'Cutting operating costs' },
      { id: 'reason_output', emoji: '📈', label: 'Getting more output from the same team' },
      { id: 'reason_turnaround', emoji: '⚡', label: 'Faster turnaround on everyday work' },
      { id: 'reason_non_standard', emoji: '🧩', label: "Handling non-standard tasks that fixed rules can't manage" },
      { id: 'reason_redesign', emoji: '🔄', label: "Redesigning processes that weren't possible before" },
    ],
  },
  {
    key: 'leadership',
    emoji: '👔',
    question: "Where does AI stand on your leadership's agenda?",
    options: [
      { id: 'leadership_top_priority', emoji: '🔥', label: 'Top priority, fully backed' },
      { id: 'leadership_planning', emoji: '📝', label: 'Priority, planning underway' },
      { id: 'leadership_exploring', emoji: '🧭', label: 'Exploring at our pace' },
      { id: 'leadership_watching', emoji: '👀', label: 'Watching with interest' },
      { id: 'leadership_not_discussed', emoji: '💭', label: 'Yet to be discussed' },
    ],
  },
  {
    key: 'autonomy',
    emoji: '🎛️',
    question: 'A process starts slipping. How much would you let AI handle?',
    options: [
      { id: 'autonomy_auto', emoji: '⚡', label: 'Fix it on its own' },
      { id: 'autonomy_approve', emoji: '👍', label: 'Fix it after my approval' },
      { id: 'autonomy_suggest', emoji: '💡', label: 'Suggest a fix' },
      { id: 'autonomy_alert', emoji: '🔔', label: 'Only alert me' },
      { id: 'autonomy_ourselves', emoji: '🙋', label: "We'd handle it ourselves" },
    ],
  },
  {
    key: 'blocker',
    emoji: '🚧',
    question: "What's the one thing holding your company back on AI?",
    options: [
      { id: 'blocker_buyin', emoji: '🤝', label: 'Team buy-in' },
      { id: 'blocker_owner', emoji: '🧑‍✈️', label: 'No one to own it' },
      { id: 'blocker_returns', emoji: '📈', label: 'Proving the returns' },
      { id: 'blocker_cost_systems', emoji: '💰', label: 'Cost or old systems' },
      { id: 'blocker_data', emoji: '🗂️', label: 'Messy data' },
    ],
  },
  {
    key: 'patience',
    emoji: '⏱️',
    question: 'How long would you give a new AI tool to prove its value before pulling the plug?',
    options: [
      { id: 'patience_1y_plus', emoji: '🌳', label: 'More than a year' },
      { id: 'patience_6_12m', emoji: '📅', label: '6–12 months' },
      { id: 'patience_3_6m', emoji: '🌤️', label: '3–6 months' },
      { id: 'patience_1_3m', emoji: '🏃', label: '1–3 months' },
      { id: 'patience_1m', emoji: '⚡', label: 'Up to 1 month' },
    ],
  },
];

export type LeadAnswers = Record<LeadQuestionKey, string>;

export interface LuckyDrawEntryPayload {
  name: string;
  mobile: string;
  email: string;
  answers: LeadAnswers;
  website: string;
  t: number;
  src: string;
  device: string;
  ua: string;
}

export interface PollVotePayload {
  device: string;
  poll1: Poll1OptionId;
  poll2: Poll2OptionId;
  poll3: Poll3OptionId;
  poll3Other: string;
  website: string;
  t: number;
  src: string;
}

export type LuckyDrawFieldKey = 'name' | 'phone' | 'email' | LeadQuestionKey | 'consent';

export interface LuckyDrawValidationResult {
  valid: boolean;
  normalized: {
    name: string;
    mobile: string;
    email: string;
    answers: LeadAnswers;
  };
  errors: Partial<Record<LuckyDrawFieldKey, string>>;
}

export type LuckyDrawOutcome =
  | { outcome: 'entered' }
  | { outcome: 'duplicate' }
  | { outcome: 'too_fast' }
  | { outcome: 'closed' }
  | { outcome: 'invalid' }
  | { outcome: 'server' };

export const DEVICE_STORAGE_KEY = 'rhsp_device';
const SUBMIT_TIMEOUT_MS = 10000;

/** Normalize an Indian phone input by stripping formatting and leading +91/0 prefixes. */
export function normalizeIndianPhone(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

/** Validate all required draw contact and lead-question fields in form order. */
export function validateLuckyDrawFields(input: {
  name: string;
  phone: string;
  email?: string;
  answers: Partial<Record<LeadQuestionKey, string>>;
  consent: boolean;
}): LuckyDrawValidationResult {
  const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
  const rawPhone = String(input.phone ?? '');
  const mobile = normalizeIndianPhone(rawPhone);
  const email = String(input.email ?? '').trim().toLowerCase();
  const answers = {} as LeadAnswers;
  const errors: Partial<Record<LuckyDrawFieldKey, string>> = {};

  if (!name) {
    errors.name = 'Enter your full name';
  } else if (name.length < 2 || !/[a-zA-Z\u00C0-\u024F\u0900-\u097F]/.test(name)) {
    errors.name = 'Enter a valid full name (at least 2 characters)';
  }

  if (!rawPhone.trim()) {
    errors.phone = 'Enter your 10-digit Indian phone number';
  } else if (!/^[6-9]\d{9}$/.test(mobile)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number';
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Enter a valid email address';
  }

  for (const q of LEAD_QUESTIONS) {
    const rawAnswer = String(input.answers?.[q.key] ?? '').trim();
    const matched = q.options.find((opt) => opt.id === rawAnswer || opt.label === rawAnswer);
    if (matched) {
      answers[q.key] = matched.label;
    } else {
      answers[q.key] = '';
      errors[q.key] = 'Please choose one';
    }
  }

  if (!input.consent) {
    errors.consent = 'Please agree to the Privacy Policy and contact consent to continue';
  }

  return {
    valid: Object.keys(errors).length === 0,
    normalized: { name, mobile, email, answers },
    errors,
  };
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
  }
  return `ld-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_STORAGE_KEY);
    if (existing) return existing;
    const created = generateUuid();
    window.localStorage.setItem(DEVICE_STORAGE_KEY, created);
    return created;
  } catch {
    return generateUuid();
  }
}

export function getQuerySourceParam(search: string = window.location.search): string {
  try {
    return (new URLSearchParams(search).get('src') || '').trim();
  } catch {
    return '';
  }
}

export function classifyLuckyDrawResponse(httpOk: boolean, rawData: unknown): LuckyDrawOutcome {
  if (!rawData || typeof rawData !== 'object') {
    return { outcome: 'server' };
  }
  const data = rawData as Record<string, unknown>;

  if (data.ok === true && data.status === 'entered') {
    return { outcome: 'entered' };
  }
  if (data.ok === true && data.status === 'duplicate') {
    return { outcome: 'duplicate' };
  }
  if (data.error === 'too_fast') {
    return { outcome: 'too_fast' };
  }
  if (data.error === 'closed') {
    return { outcome: 'closed' };
  }
  if (data.error === 'invalid') {
    return { outcome: 'invalid' };
  }
  if (data.error === 'server' || !httpOk) {
    return { outcome: 'server' };
  }

  return { outcome: 'server' };
}

/** Submit the lucky draw entry or poll vote payload to the Google Apps Script web app endpoint. */
export async function submitEntry(
  payload: LuckyDrawEntryPayload | PollVotePayload,
  endpointOverride?: string,
): Promise<LuckyDrawOutcome> {
  const endpoint = (endpointOverride ?? import.meta.env.PUBLIC_LUCKY_DRAW_SHEET_URL ?? '').trim();
  if (!endpoint) {
    return { outcome: 'server' };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timerId = controller
    ? window.setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS)
    : null;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller?.signal,
    });
    const parsed = await response.json().catch(() => null);
    return classifyLuckyDrawResponse(response.ok, parsed);
  } catch {
    return { outcome: 'server' };
  } finally {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  }
}

const MIN_POLL_DWELL_MS = 2600;
const POLL_RETRY_DELAYS_MS = [1500, 4000] as const;

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function getPendingPollStorageKey(eventSlug?: string): string {
  const slug =
    (eventSlug ??
      document.getElementById('poll-root')?.getAttribute('data-slug') ??
      'event').trim() || 'event';
  return `poll-pending-${slug}`;
}

function savePendingPollVote(payload: PollVotePayload, eventSlug?: string): void {
  try {
    window.localStorage.setItem(getPendingPollStorageKey(eventSlug), JSON.stringify(payload));
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

async function postPollPayloadWithRetries(
  endpoint: string,
  payload: PollVotePayload,
): Promise<boolean> {
  const body = JSON.stringify(payload);

  for (let attempt = 0; attempt <= POLL_RETRY_DELAYS_MS.length; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body,
        keepalive: true,
        redirect: 'follow',
      });
      const parsed = await response.json().catch(() => null);
      const result = classifyLuckyDrawResponse(response.ok, parsed);
      if (response.ok && result.outcome !== 'server') {
        return true;
      }
    } catch {
      // Network error: fall through to retry or pending persistence
    }

    if (attempt < POLL_RETRY_DELAYS_MS.length) {
      await delayMs(POLL_RETRY_DELAYS_MS[attempt]);
    }
  }

  return false;
}

/** Send a poll vote in the background without blocking UI; waits for 2.6s dwell, retries twice, and stores on failure. */
export function sendVoteInBackground(
  payload: PollVotePayload,
  url: string,
  options?: { pageLoadedAt?: number; eventSlug?: string },
): void {
  const endpoint = (url ?? '').trim();
  const eventSlug = options?.eventSlug;
  if (!endpoint) {
    savePendingPollVote(payload, eventSlug);
    return;
  }

  void (async () => {
    const loadedAt = options?.pageLoadedAt;
    const elapsed =
      typeof loadedAt === 'number' ? Math.max(0, Date.now() - loadedAt) : Math.max(0, payload.t);

    let readyPayload = payload;
    if (elapsed < MIN_POLL_DWELL_MS) {
      const waitMs = MIN_POLL_DWELL_MS - elapsed;
      await delayMs(waitMs);
      const nextT =
        typeof loadedAt === 'number'
          ? Math.max(MIN_POLL_DWELL_MS, Date.now() - loadedAt)
          : Math.max(MIN_POLL_DWELL_MS, payload.t + waitMs);
      readyPayload = { ...payload, t: nextT };
    }

    const delivered = await postPollPayloadWithRetries(endpoint, readyPayload);
    if (!delivered) {
      savePendingPollVote(readyPayload, eventSlug);
    }
  })();
}

/** Flush any previously failed poll vote stored in localStorage on page load. */
export function flushPendingPollVote(url: string, eventSlug?: string): void {
  const endpoint = (url ?? '').trim();
  if (!endpoint) return;

  const key = getPendingPollStorageKey(eventSlug);
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return;
  }
  if (!raw) return;

  let pending: PollVotePayload | null = null;
  try {
    const parsed = JSON.parse(raw) as Partial<PollVotePayload> | null;
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.poll1 === 'string' &&
      typeof parsed.poll2 === 'string' &&
      typeof parsed.poll3 === 'string'
    ) {
      const poll3 = parsed.poll3 as Poll3OptionId;
      const poll3Other =
        poll3 === 'p3_other'
          ? String(parsed.poll3Other ?? '').trim().slice(0, 60)
          : '';
      pending = {
        device: String(parsed.device ?? ''),
        poll1: parsed.poll1 as Poll1OptionId,
        poll2: parsed.poll2 as Poll2OptionId,
        poll3,
        poll3Other,
        website: String(parsed.website ?? ''),
        t: Math.max(MIN_POLL_DWELL_MS, Number(parsed.t) || MIN_POLL_DWELL_MS),
        src: String(parsed.src ?? ''),
      };
    }
  } catch {
    try {
      window.localStorage.removeItem(key);
    } catch {}
    return;
  }

  if (!pending) return;

  void (async () => {
    const delivered = await postPollPayloadWithRetries(endpoint, pending);
    if (delivered) {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    }
  })();
}

export function isEventEnteredOnDevice(slug: string): boolean {
  try {
    const primaryKey = getLuckyDrawStorageKey(slug);
    if (window.localStorage.getItem(primaryKey) === '1') {
      return true;
    }
    // Fallback read for legacy keys once; migrate to the per-event key if present
    for (const legacyKey of getLegacyLuckyDrawStorageKeys(slug)) {
      if (window.localStorage.getItem(legacyKey) === '1') {
        try {
          window.localStorage.setItem(primaryKey, '1');
        } catch { }
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function markEventEnteredOnDevice(slug: string): void {
  try {
    if (slug) {
      window.localStorage.setItem(getLuckyDrawStorageKey(slug), '1');
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function clearEventEnteredOnDevice(slug: string): void {
  try {
    if (slug) {
      window.localStorage.removeItem(getLuckyDrawStorageKey(slug));
    }
    for (const legacyKey of getLegacyLuckyDrawStorageKeys(slug)) {
      window.localStorage.removeItem(legacyKey);
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export interface LivePollQuestion {
  index: 1 | 2 | 3;
  key: PollKey;
  tabLabel: string;
  shortCode: string;
  question: string;
  accent: 'cyan' | 'orange' | 'blue';
  options: ReadonlyArray<{ id: string; label: string }>;
}

const LIVE_POLL_DEFINITIONS: Record<
  PollKey,
  Omit<LivePollQuestion, 'index' | 'key' | 'tabLabel' | 'shortCode'> & { tabTitle: string }
> = {
  poll3: {
    tabTitle: "Who's in the room",
    question: 'Which best describes your role?',
    accent: 'blue',
    options: POLL_3_OPTIONS,
  },
  poll1: {
    tabTitle: 'AI Journey',
    question: 'Where are you currently in your AI journey?',
    accent: 'cyan',
    options: POLL_1_OPTIONS,
  },
  poll2: {
    tabTitle: 'Agentic Impact',
    question: 'Where do you expect Agentic AI to drive highest impact?',
    accent: 'orange',
    options: POLL_2_OPTIONS,
  },
};

/** Shared question titles, option IDs, and labels consumed by the form and live room display. */
export const LIVE_POLLS = POLL_DISPLAY_ORDER.map((key, idx) => {
  const num = (idx + 1) as 1 | 2 | 3;
  const def = LIVE_POLL_DEFINITIONS[key];
  return {
    index: num,
    key,
    tabLabel: `0${num} · ${def.tabTitle}`,
    shortCode: `QUESTION 0${num}`,
    question: def.question,
    accent: def.accent,
    options: def.options,
  };
}) as unknown as readonly [LivePollQuestion, LivePollQuestion, LivePollQuestion];

export interface Poll3OtherItem {
  text: string;
  count: number;
  ts: number;
}

export interface LivePollResults {
  ok: true;
  total: number;
  poll1: Record<Poll1OptionId, number>;
  poll2: Record<Poll2OptionId, number>;
  poll3: Record<Poll3OptionId, number>;
  poll3Other: Poll3OtherItem[];
}

function toSafeCount(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

/** Return an empty zeroed LivePollResults snapshot. */
export function createEmptyLiveResults(): LivePollResults {
  return {
    ok: true,
    total: 0,
    poll1: {
      p1_exploring: 0,
      p1_pilot: 0,
      p1_production: 0,
      p1_not_started: 0,
    },
    poll2: {
      p2_supply: 0,
      p2_shopfloor: 0,
      p2_backoffice: 0,
      p2_quality: 0,
    },
    poll3: {
      p3_leadership: 0,
      p3_plant_ops: 0,
      p3_shop_floor: 0,
      p3_maintenance: 0,
      p3_quality: 0,
      p3_supply_chain: 0,
      p3_it: 0,
      p3_sales: 0,
      p3_marketing: 0,
      p3_finance: 0,
      p3_other: 0,
    },
    poll3Other: [],
  };
}

/** Validate and normalize a GET ?action=results response, or return null on failure. */
export function parseLivePollResults(rawData: unknown): LivePollResults | null {
  if (!rawData || typeof rawData !== 'object') return null;
  const data = rawData as Record<string, unknown>;
  if (data.ok !== true) return null;

  const rawPoll1 = (data.poll1 && typeof data.poll1 === 'object' ? data.poll1 : {}) as Record<
    string,
    unknown
  >;
  const rawPoll2 = (data.poll2 && typeof data.poll2 === 'object' ? data.poll2 : {}) as Record<
    string,
    unknown
  >;
  const rawPoll3 = (data.poll3 && typeof data.poll3 === 'object' ? data.poll3 : {}) as Record<
    string,
    unknown
  >;
  const rawPoll3Other = Array.isArray(data.poll3Other) ? data.poll3Other : [];
  const poll3Other: Poll3OtherItem[] = [];
  for (const item of rawPoll3Other) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const text = String(rec.text ?? '').trim().slice(0, 60);
    if (!text) continue;
    const tsNum = Number(rec.ts);
    poll3Other.push({
      text,
      count: Math.max(1, toSafeCount(rec.count)),
      ts: Number.isFinite(tsNum) && tsNum >= 0 ? tsNum : 0,
    });
  }

  return {
    ok: true,
    total: toSafeCount(data.total),
    poll1: {
      p1_exploring: toSafeCount(rawPoll1.p1_exploring),
      p1_pilot: toSafeCount(rawPoll1.p1_pilot),
      p1_production: toSafeCount(rawPoll1.p1_production),
      p1_not_started: toSafeCount(rawPoll1.p1_not_started),
    },
    poll2: {
      p2_supply: toSafeCount(rawPoll2.p2_supply),
      p2_shopfloor: toSafeCount(rawPoll2.p2_shopfloor),
      p2_backoffice: toSafeCount(rawPoll2.p2_backoffice),
      p2_quality: toSafeCount(rawPoll2.p2_quality),
    },
    poll3: {
      p3_leadership: toSafeCount(rawPoll3.p3_leadership),
      p3_plant_ops: toSafeCount(rawPoll3.p3_plant_ops),
      p3_shop_floor: toSafeCount(rawPoll3.p3_shop_floor),
      p3_maintenance: toSafeCount(rawPoll3.p3_maintenance),
      p3_quality: toSafeCount(rawPoll3.p3_quality),
      p3_supply_chain: toSafeCount(rawPoll3.p3_supply_chain),
      p3_it: toSafeCount(rawPoll3.p3_it),
      p3_sales: toSafeCount(rawPoll3.p3_sales),
      p3_marketing: toSafeCount(rawPoll3.p3_marketing),
      p3_finance: toSafeCount(rawPoll3.p3_finance),
      p3_other: toSafeCount(rawPoll3.p3_other),
    },
    poll3Other,
  };
}

/** Compute rounded percentages in option order; returns 0% for every option when total is 0. */
export function computePollPercentages(counts: readonly number[]): {
  total: number;
  percentages: number[];
} {
  const total = counts.reduce((sum, n) => sum + toSafeCount(n), 0);
  if (total <= 0) {
    return { total: 0, percentages: counts.map(() => 0) };
  }
  return {
    total,
    percentages: counts.map((n) => Math.round((toSafeCount(n) / total) * 100)),
  };
}

/** Fetch live poll counts directly from Apps Script (?action=results) with no custom headers. */
export async function fetchLivePollResults(
  endpointOverride?: string,
  timeoutMs: number = 8000,
): Promise<LivePollResults | null> {
  const endpoint = (endpointOverride ?? import.meta.env.PUBLIC_POLL_SHEET_URL ?? '').trim();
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
    return parseLivePollResults(parsed);
  } catch {
    return null;
  } finally {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  }
}
