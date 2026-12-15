/**
 * Build-time feature flags for summit event pages (read at Astro static build time).
 * Missing or invalid values default strictly to `false`.
 */

function parseBooleanFlag(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw !== 'string') return false;
  return raw.trim().toLowerCase() === 'true';
}

function readProcessEnv(name: string): string | undefined {
  if (typeof process !== 'undefined' && process.env && process.env[name] !== undefined) {
    return process.env[name];
  }
  return undefined;
}

/** True only when SUMMIT_PAGES_LIVE is explicitly `"true"` (case-insensitive). */
export function isSummitPagesLive(): boolean {
  const raw = readProcessEnv('SUMMIT_PAGES_LIVE') ?? import.meta.env.SUMMIT_PAGES_LIVE;
  return parseBooleanFlag(raw);
}

/** True only when POLL_LIVE_ENABLED is explicitly `"true"` (case-insensitive). */
export function isPollLiveEnabled(): boolean {
  const raw = readProcessEnv('POLL_LIVE_ENABLED') ?? import.meta.env.POLL_LIVE_ENABLED;
  return parseBooleanFlag(raw);
}
