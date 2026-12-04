import { getLuckyDrawStorageKey } from './config';

export interface LuckyDrawPayload {
  name: string;
  mobile: string;
  email: string;
  src: string;
  device: string;
  ua: string;
  t: number;
  website: string;
}

export type LuckyDrawFieldKey = 'name' | 'mobile' | 'email' | 'consent';

export interface LuckyDrawValidationResult {
  valid: boolean;
  normalized: {
    name: string;
    mobile: string;
    email: string;
  };
  errors: Partial<Record<LuckyDrawFieldKey, string>>;
}

export type LuckyDrawOutcome =
  | { outcome: 'entered' }
  | { outcome: 'duplicate' }
  | { outcome: 'closed' }
  | { outcome: 'invalid'; fields: Array<'name' | 'mobile' | 'email'>; message?: string }
  | { outcome: 'error' };

const DEVICE_STORAGE_KEY = 'rhsp:ld:device';

export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function validateLuckyDrawFields(input: {
  name: string;
  mobile: string;
  email: string;
  consent: boolean;
}): LuckyDrawValidationResult {
  const name = input.name.trim().replace(/\s+/g, ' ');
  const mobile = normalizeIndianMobile(input.mobile);
  const email = input.email.trim().toLowerCase();
  const errors: Partial<Record<LuckyDrawFieldKey, string>> = {};

  if (!name) {
    errors.name = 'Enter your full name';
  } else if (name.length < 2 || !/[a-zA-Z\u00C0-\u024F\u0900-\u097F]/.test(name)) {
    errors.name = 'Enter a valid full name (at least 2 characters)';
  }

  if (!input.mobile.trim()) {
    errors.mobile = 'Enter your 10-digit mobile number';
  } else if (!/^[6-9]\d{9}$/.test(mobile)) {
    errors.mobile = 'Enter a valid 10-digit Indian mobile number';
  }

  if (!email) {
    errors.email = 'Enter your email address';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Enter a valid email address';
  }

  if (!input.consent) {
    errors.consent = 'Please confirm so RHSP can contact you about your entry';
  }

  return {
    valid: Object.keys(errors).length === 0,
    normalized: { name, mobile, email },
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

export function isEventEnteredOnDevice(slug: string): boolean {
  try {
    return window.localStorage.getItem(getLuckyDrawStorageKey(slug)) === '1';
  } catch {
    return false;
  }
}

export function markEventEnteredOnDevice(slug: string): void {
  try {
    window.localStorage.setItem(getLuckyDrawStorageKey(slug), '1');
  } catch {
    // Ignore storage errors in restricted browsing contexts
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
    return { outcome: 'error' };
  }
  const data = rawData as Record<string, unknown>;

  if (data.status === 'duplicate') {
    return { outcome: 'duplicate' };
  }
  if (httpOk && data.ok === true && data.status === 'entered') {
    return { outcome: 'entered' };
  }
  if (data.error === 'closed') {
    return { outcome: 'closed' };
  }
  if (data.error === 'invalid') {
    const allowed: Array<'name' | 'mobile' | 'email'> = ['name', 'mobile', 'email'];
    const rawFields = Array.isArray(data.fields)
      ? data.fields
      : data.fields && typeof data.fields === 'object'
        ? Object.keys(data.fields)
        : [];
    const fields = rawFields.filter((f): f is 'name' | 'mobile' | 'email' =>
      typeof f === 'string' && allowed.includes(f as 'name' | 'mobile' | 'email'),
    );
    const message = typeof data.message === 'string' ? data.message : undefined;
    return { outcome: 'invalid', fields, message };
  }

  return { outcome: 'error' };
}

export async function submitLuckyDrawEntry(
  endpoint: string,
  payload: LuckyDrawPayload,
  timeoutMs: number = 20000,
): Promise<LuckyDrawOutcome> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timerId = controller
    ? window.setTimeout(() => controller.abort(), timeoutMs)
    : null;

  try {
    // Deliberately omit custom headers so fetch uses text/plain (avoids CORS preflight)
    const response = await fetch(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller?.signal,
    });
    const parsed = await response.json().catch(() => null);
    return classifyLuckyDrawResponse(response.ok, parsed);
  } catch {
    return { outcome: 'error' };
  } finally {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  }
}
