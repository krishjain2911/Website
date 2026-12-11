export interface TicketWallHandle {
  setNames(names: string[], total: number): void;
  visibleTickets(): HTMLElement[];
  pause(): void;
  resume(): void;
  destroy(): void;
}

/** Compute column count (3 to 6) for a container width, targeting ~clamp(200px, 22vmin, 360px) tickets. */
export function columnCount(widthPx: number): number {
  const safeW = Number.isFinite(widthPx) && widthPx > 0 ? widthPx : 390;
  const approxVmin =
    typeof window !== 'undefined' && window.innerHeight > 0
      ? Math.min(safeW, window.innerHeight)
      : Math.round(safeW * 0.6);
  const minTicketW = Math.max(200, Math.min(360, approxVmin * 0.22));
  const gap = Math.max(8, Math.min(20, Math.round(safeW * 0.012)));
  const cols = Math.floor((safeW + gap) / (minTicketW + gap));
  return Math.max(3, Math.min(6, cols));
}

/** Multiset diff: returns names present in `next` that are not matched in `prev`. */
export function diffNames(prev: string[], next: string[]): string[] {
  const counts = new Map<string, number>();
  for (const name of prev) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const added: string[] = [];
  for (const name of next) {
    const remaining = counts.get(name) ?? 0;
    if (remaining > 0) {
      counts.set(name, remaining - 1);
    } else {
      added.push(name);
    }
  }
  return added;
}

/** Create a pure-CSS ticket card element with orange stub, perforation, and auto-fit name. */
export function createTicketElement(
  label: string,
  extraClass: string = '',
  stubLabel: string = '',
): HTMLDivElement {
  const card = document.createElement('div');
  card.className = extraClass ? `ticket-card ${extraClass}` : 'ticket-card';

  const stub = document.createElement('span');
  stub.className = 'ticket-stub';
  stub.setAttribute('aria-hidden', 'true');
  if (stubLabel) {
    const stubTxt = document.createElement('span');
    stubTxt.className = 'ticket-stub-txt';
    stubTxt.textContent = stubLabel;
    stub.appendChild(stubTxt);
  }

  const perf = document.createElement('span');
  perf.className = 'ticket-perf';
  perf.setAttribute('aria-hidden', 'true');

  const body = document.createElement('span');
  body.className = 'ticket-body';

  const nameSpan = document.createElement('span');
  nameSpan.className = 'ticket-name';
  nameSpan.textContent = label;

  if (label.length > 10) {
    nameSpan.style.setProperty('--name-scale', String(Math.max(0.54, 10 / label.length)));
  }

  body.appendChild(nameSpan);
  card.appendChild(stub);
  card.appendChild(perf);
  card.appendChild(body);
  return card;
}

function makeWallCard(label: string, rotDeg: string, isBlank: boolean, popIn: boolean): HTMLDivElement {
  const extra = isBlank ? 'ticket-card-blank' : '';
  const card = createTicketElement(label, extra);
  card.style.setProperty('--t-rot', rotDeg);
  if (popIn) {
    card.classList.add('is-popping');
  }
  return card;
}

/** Build and manage the multi-column scrolling ticket wall inside `host`. */
export function createWall(host: HTMLElement, names: string[], total?: number): TicketWallHandle {
  let currentNames = [...names];
  let currentTotal = total ?? names.length;
  let colsCount = 0;
  let tracks: HTMLElement[] = [];
  let isBlankMode = false;
  let isEmptyState = false;
  let nextInsertCol = 0;
  let destroyed = false;

  function renderEmptyState() {
    isEmptyState = true;
    isBlankMode = false;
    tracks = [];
    colsCount = 0;
    host.textContent = '';

    const box = document.createElement('div');
    box.className = 'wall-empty-state';
    box.setAttribute('role', 'status');

    const title = document.createElement('p');
    title.className = 'wall-empty-title';
    title.textContent = 'No entries yet';

    const sub = document.createElement('p');
    sub.className = 'wall-empty-sub';
    sub.textContent = 'Tickets will appear here as participants enter the lucky draw.';

    box.appendChild(title);
    box.appendChild(sub);
    host.appendChild(box);
  }

  function build() {
    if (destroyed) return;
    host.textContent = '';
    tracks = [];

    if (currentNames.length === 0 && currentTotal === 0) {
      renderEmptyState();
      return;
    }

    isEmptyState = false;
    let sourceNames: string[];
    if (currentNames.length > 0) {
      isBlankMode = false;
      sourceNames = currentNames;
    } else {
      isBlankMode = true;
      const blankCount = Math.max(8, Math.min(24, currentTotal));
      sourceNames = Array.from({ length: blankCount }, () => 'RHSP LUCKY DRAW');
    }

    const hostW = host.clientWidth || window.innerWidth || 1024;
    const hostH = Math.max(240, host.clientHeight || window.innerHeight * 0.62 || 560);
    const cols = columnCount(hostW);
    colsCount = cols;
    host.style.setProperty('--wall-cols', String(cols));

    const vmin = Math.min(window.innerWidth || 1024, window.innerHeight || 768);
    const estTicketH = Math.max(56, Math.min(140, vmin * 0.09));
    const estGap = Math.max(8, Math.min(18, vmin * 0.012));
    const minRowsPerHalf = Math.max(4, Math.ceil((hostH * 2) / (estTicketH + estGap)));

    const baseBuckets: string[][] = Array.from({ length: cols }, () => []);
    if (sourceNames.length >= cols) {
      sourceNames.forEach((n, idx) => {
        baseBuckets[idx % cols].push(n);
      });
    } else {
      for (let c = 0; c < cols; c++) {
        for (let i = 0; i < sourceNames.length; i++) {
          baseBuckets[c].push(sourceNames[(i + c) % sourceNames.length]);
        }
      }
    }

    const frag = document.createDocumentFragment();
    const usedDurations: number[] = [];

    for (let c = 0; c < cols; c++) {
      const colEl = document.createElement('div');
      colEl.className = 'wall-col';

      const track = document.createElement('div');
      track.className = 'wall-track';

      // Spread durations distinctly across 45..80 s
      let dur = 45 + ((c * 7.3 + Math.random() * 4.5) % 35);
      while (usedDurations.some((d) => Math.abs(d - dur) < 2.2)) {
        dur = 45 + ((dur - 45 + 5.7) % 35);
      }
      usedDurations.push(dur);
      const delay = -(dur * (0.08 + Math.random() * 0.82));

      track.style.setProperty('--col-dur', `${dur.toFixed(2)}s`);
      track.style.setProperty('--col-delay', `${delay.toFixed(2)}s`);

      const seed = baseBuckets[c];
      const halfLabels: string[] = [];
      while (halfLabels.length < minRowsPerHalf) {
        halfLabels.push(...seed);
      }
      const rots = halfLabels.map(() => `${(Math.random() * 4 - 2).toFixed(2)}deg`);

      const trackFrag = document.createDocumentFragment();
      halfLabels.forEach((label, idx) => {
        trackFrag.appendChild(makeWallCard(label, rots[idx], isBlankMode, false));
      });
      halfLabels.forEach((label, idx) => {
        const clone = makeWallCard(label, rots[idx], isBlankMode, false);
        clone.setAttribute('data-wall-clone', '1');
        clone.setAttribute('aria-hidden', 'true');
        trackFrag.appendChild(clone);
      });

      track.appendChild(trackFrag);
      colEl.appendChild(track);
      frag.appendChild(colEl);
      tracks.push(track);
    }

    host.appendChild(frag);
  }

  let ro: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => {
      if (destroyed || isEmptyState) return;
      const nextCols = columnCount(host.clientWidth || window.innerWidth || 1024);
      if (nextCols !== colsCount) {
        build();
      }
    });
    ro.observe(host);
  }

  build();

  return {
    setNames(nextNames: string[], nextTotal: number) {
      if (destroyed) return;

      // Transition out of empty state or blank fallback when real names arrive
      if (isEmptyState || (isBlankMode && nextNames.length > 0)) {
        currentNames = [...nextNames];
        currentTotal = nextTotal;
        build();
        return;
      }

      if (nextNames.length === 0 && nextTotal === 0) {
        if (!isEmptyState) {
          currentNames = [];
          currentTotal = 0;
          build();
        }
        return;
      }

      // Keep existing wall if tickets fetch returned empty while entries > 0
      if (nextNames.length === 0 && nextTotal > 0) {
        currentTotal = nextTotal;
        return;
      }

      currentTotal = nextTotal;

      // Over cap: keep existing wall intact, counter updates in caller
      if (nextTotal > nextNames.length) {
        currentNames = [...nextNames];
        return;
      }

      // Everything returned (nextTotal <= nextNames.length): insert only new tickets
      const added = diffNames(currentNames, nextNames);
      const removed = diffNames(nextNames, currentNames);

      if (removed.length === 0 && added.length === 0) {
        return;
      }

      if (removed.length === 0 && added.length > 0 && tracks.length > 0) {
        for (const label of added) {
          const colIdx = nextInsertCol % tracks.length;
          nextInsertCol++;
          const track = tracks[colIdx];
          const rot = `${(Math.random() * 4 - 2).toFixed(2)}deg`;

          const primary = makeWallCard(label, rot, false, true);
          const firstClone = track.querySelector('[data-wall-clone="1"]');
          if (firstClone) {
            track.insertBefore(primary, firstClone);
          } else {
            track.appendChild(primary);
          }

          const clone = makeWallCard(label, rot, false, true);
          clone.setAttribute('data-wall-clone', '1');
          clone.setAttribute('aria-hidden', 'true');
          track.appendChild(clone);
        }
        currentNames = [...nextNames];
        return;
      }

      currentNames = [...nextNames];
      build();
    },

    visibleTickets(): HTMLElement[] {
      const hostRect = host.getBoundingClientRect();
      const cards = Array.from(host.querySelectorAll<HTMLElement>('.ticket-card'));
      if (hostRect.height <= 0) return cards.slice(0, 60);

      const visible = cards.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > hostRect.top + 4 && r.top < hostRect.bottom - 4;
      });
      return visible.length > 0 ? visible : cards.slice(0, 60);
    },

    pause() {
      host.classList.add('is-paused');
    },

    resume() {
      host.classList.remove('is-paused');
    },

    destroy() {
      destroyed = true;
      ro?.disconnect();
      ro = null;
      tracks = [];
      host.textContent = '';
      host.classList.remove('is-paused');
    },
  };
}
