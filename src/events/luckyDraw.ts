import { getLuckyDrawStorageKey } from './config';

export const POLL_1_OPTIONS = [
  { id: 'p1_exploring', label: 'Exploring & Evaluating Use Cases' },
  { id: 'p1_pilot', label: 'Running Isolated Pilot / PoC Projects' },
  { id: 'p1_production', label: 'Hands-On Production Implementation' },
] as const;

export const POLL_2_OPTIONS = [
  { id: 'p2_supply', label: 'Supply Chain & Vendor Procurement' },
  { id: 'p2_shopfloor', label: 'Shop-Floor Operations & Shift Readiness' },
  { id: 'p2_backoffice', label: 'Back-Office, Quoting & Finance (RFQ / GRN)' },
  { id: 'p2_quality', label: 'Quality Control & Compliance Documentation' },
] as const;

export type Poll1OptionId = (typeof POLL_1_OPTIONS)[number]['id'];
export type Poll2OptionId = (typeof POLL_2_OPTIONS)[number]['id'];

export interface LuckyDrawEntryPayload {
  name: string;
  email: string;
  mobile: string;
  poll1: Poll1OptionId;
  poll2: Poll2OptionId;
  website: string;
  t: number;
  src: string;
  device: string;
  ua: string;
}

export type LuckyDrawFieldKey = 'name' | 'email' | 'phone' | 'poll1' | 'poll2' | 'consent';

export interface LuckyDrawValidationResult {
  valid: boolean;
  normalized: {
    name: string;
    email: string;
    mobile: string;
    poll1: Poll1OptionId | '';
    poll2: Poll2OptionId | '';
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
export const ENTERED_STORAGE_KEY = 'rhsp_entered';
const SUBMIT_TIMEOUT_MS = 10000;

const VALID_POLL1_IDS = new Set<string>(POLL_1_OPTIONS.map((o) => o.id));
const VALID_POLL2_IDS = new Set<string>(POLL_2_OPTIONS.map((o) => o.id));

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

/** Validate all required draw and live-poll fields in form order. */
export function validateLuckyDrawFields(input: {
  name: string;
  email: string;
  phone: string;
  poll1: string;
  poll2: string;
  consent: boolean;
}): LuckyDrawValidationResult {
  const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
  const email = String(input.email ?? '').trim().toLowerCase();
  const mobile = normalizeIndianPhone(input.phone);
  const poll1 = VALID_POLL1_IDS.has(input.poll1) ? (input.poll1 as Poll1OptionId) : '';
  const poll2 = VALID_POLL2_IDS.has(input.poll2) ? (input.poll2 as Poll2OptionId) : '';
  const errors: Partial<Record<LuckyDrawFieldKey, string>> = {};

  if (!name) {
    errors.name = 'Enter your full name';
  } else if (name.length < 2 || !/[a-zA-Z\u00C0-\u024F\u0900-\u097F]/.test(name)) {
    errors.name = 'Enter a valid full name (at least 2 characters)';
  }

  if (!email) {
    errors.email = 'Enter your email address';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Enter a valid email address';
  }

  if (!input.phone.trim()) {
    errors.phone = 'Enter your 10-digit Indian phone number';
  } else if (!/^[6-9]\d{9}$/.test(mobile)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number';
  }

  if (!poll1) {
    errors.poll1 = 'Select an option for Question 01';
  }

  if (!poll2) {
    errors.poll2 = 'Select an option for Question 02';
  }

  if (!input.consent) {
    errors.consent = 'Please agree to the Privacy Policy and contact consent to continue';
  }

  return {
    valid: Object.keys(errors).length === 0,
    normalized: { name, email, mobile, poll1, poll2 },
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

/** Submit the entry + poll payload to the Google Apps Script web app endpoint. */
export async function submitEntry(
  payload: LuckyDrawEntryPayload,
  endpointOverride?: string,
): Promise<LuckyDrawOutcome> {
  const endpoint = (endpointOverride ?? import.meta.env.NEXT_PUBLIC_SHEET_URL ?? '').trim();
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

export function isEventEnteredOnDevice(slug: string): boolean {
  try {
    return (
      window.localStorage.getItem(ENTERED_STORAGE_KEY) === '1' ||
      window.localStorage.getItem(getLuckyDrawStorageKey(slug)) === '1'
    );
  } catch {
    return false;
  }
}

export function markEventEnteredOnDevice(slug: string): void {
  try {
    window.localStorage.setItem(ENTERED_STORAGE_KEY, '1');
    if (slug) {
      window.localStorage.setItem(getLuckyDrawStorageKey(slug), '1');
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}
