export interface CountdownParts {
  remainingMs: number;
  days: string;
  hours: string;
  mins: string;
  isZero: boolean;
}

export interface CountdownOptions {
  root: HTMLElement | null;
  daysEl: HTMLElement | null;
  hoursEl: HTMLElement | null;
  minsEl: HTMLElement | null;
  captionEl?: HTMLElement | null;
  activeCaption: string;
  zeroCaption: string;
}

/** Compute non-negative padded countdown parts from a target timestamp in ms. */
export function computeCountdownParts(
  targetMs: number,
  nowMs: number = Date.now(),
): CountdownParts {
  if (!Number.isFinite(targetMs)) {
    return { remainingMs: 0, days: '00', hours: '00', mins: '00', isZero: true };
  }
  const remainingMs = Math.max(0, targetMs - nowMs);
  if (remainingMs <= 0) {
    return { remainingMs: 0, days: '00', hours: '00', mins: '00', isZero: true };
  }
  const totalMins = Math.floor(remainingMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  return {
    remainingMs,
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    isZero: false,
  };
}

/**
 * Bind a countdown strip that never goes negative, pauses when backgrounded,
 * recomputes from Date.now() on visibilitychange, and clears its interval at 0.
 */
export function initCountdown(opts: CountdownOptions): () => void {
  const { root, daysEl, hoursEl, minsEl, captionEl, activeCaption, zeroCaption } = opts;
  if (!root || !daysEl || !hoursEl || !minsEl) return () => {};

  const targetIso = root.getAttribute('data-target-date') || '';
  const targetMs = targetIso ? Date.parse(targetIso) : NaN;

  let timerId: number | null = null;
  let reachedZero = false;

  const stop = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  const render = (): boolean => {
    const parts = computeCountdownParts(targetMs, Date.now());
    if (daysEl.textContent !== parts.days) daysEl.textContent = parts.days;
    if (hoursEl.textContent !== parts.hours) hoursEl.textContent = parts.hours;
    if (minsEl.textContent !== parts.mins) minsEl.textContent = parts.mins;

    if (parts.isZero) {
      reachedZero = true;
      root.setAttribute('data-countdown-state', 'zero');
      if (captionEl && captionEl.textContent !== zeroCaption) {
        captionEl.textContent = zeroCaption;
      }
      stop();
      return true;
    }

    root.setAttribute('data-countdown-state', 'active');
    if (captionEl && captionEl.textContent !== activeCaption) {
      captionEl.textContent = activeCaption;
    }
    return false;
  };

  const start = () => {
    if (reachedZero || timerId !== null) return;
    if (!render() && !document.hidden) {
      timerId = window.setInterval(render, 1000);
    }
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      stop();
    } else if (!reachedZero) {
      if (!render()) start();
    }
  };

  const cleanup = () => {
    stop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', cleanup);
  };

  // Immediate synchronous render before paint (no flash of stale numbers)
  if (!render()) {
    start();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', cleanup);
  }

  return cleanup;
}
