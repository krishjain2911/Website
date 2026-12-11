import { toShortDisplayName, type Winner, type WinnerRank } from './winners';
import { createTicketElement, type TicketWallHandle } from './ticketWall';

export const REVEAL_ORDER: readonly WinnerRank[] = [3, 2, 1];

export const RANK_LABEL: Record<WinnerRank, string> = {
  3: '3rd place',
  2: '2nd place',
  1: '1st place',
};

export interface BoxElements {
  stageArea: HTMLElement;
  wallEl: HTMLElement;
  boxStage: HTMLElement;
  boxWrap: HTMLElement;
  boxMouth: HTMLElement;
  boxDropClip: HTMLElement;
  pileEl: SVGElement | null;
  flyersLayer: HTMLElement;
}

export interface CollectOptions {
  totalEntries: number;
  onCountUpdate?: (text: string) => void;
  isCancelled?: () => boolean;
}

export interface RevealElements {
  stageArea: HTMLElement;
  boxWrap: HTMLElement;
  boxMouth: HTMLElement;
  boxDropClip: HTMLElement;
  flyersLayer: HTMLElement;
  flipStage: HTMLElement;
  flipCard: HTMLElement;
  flipFrontFace: HTMLElement;
  flipBackFace: HTMLElement;
  podiumStrip: HTMLElement;
  confettiHost: HTMLElement;
}

export interface RevealOptions {
  onStatusUpdate?: (text: string) => void;
  isCancelled?: () => boolean;
}

let confettiRafId = 0;
let activeConfettiCanvas: HTMLCanvasElement | null = null;
let confettiTimerId: number | null = null;

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function waitAnim(anim: Animation | undefined, maxMs: number): Promise<void> {
  if (!anim) return;
  await Promise.race([
    anim.finished.catch(() => {}),
    waitMs(maxMs + 150),
  ]);
}

export function stopConfetti(): void {
  if (confettiRafId) {
    window.cancelAnimationFrame(confettiRafId);
    confettiRafId = 0;
  }
  if (confettiTimerId !== null) {
    window.clearTimeout(confettiTimerId);
    confettiTimerId = null;
  }
  if (activeConfettiCanvas) {
    activeConfettiCanvas.remove();
    activeConfettiCanvas = null;
  }
}

function launchConfetti(host: HTMLElement): void {
  if (prefersReducedMotion()) return;
  stopConfetti();

  const canvas = document.createElement('canvas');
  canvas.id = 'result-confetti-canvas';
  canvas.className = 'result-confetti-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);
  activeConfettiCanvas = canvas;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    stopConfetti();
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = ['#1E4B8F', '#F7941D', '#FFFFFF', '#6FA3F5'];
  const particles = Array.from({ length: 120 }, (_, i) => {
    const left = i % 2 === 0;
    const angle = (left ? -Math.PI / 3 : (-2 * Math.PI) / 3) + (Math.random() - 0.5) * 0.65;
    const speed = 7 + Math.random() * 11;
    return {
      x: width * (left ? 0.16 + Math.random() * 0.2 : 0.64 + Math.random() * 0.2),
      y: height * (0.55 + Math.random() * 0.12),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 3,
      w: 8 + Math.random() * 8,
      h: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.24,
      color: colors[i % colors.length],
      alpha: 1,
    };
  });

  const start = performance.now();
  const duration = 4000;
  confettiTimerId = window.setTimeout(() => stopConfetti(), duration + 80);

  function frame(now: number) {
    if (activeConfettiCanvas !== canvas) return;
    const elapsed = now - start;
    ctx!.clearRect(0, 0, width, height);
    let alive = 0;

    for (const p of particles) {
      p.vx *= 0.988;
      p.vy = p.vy * 0.992 + 0.25;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vRot;
      if (elapsed > duration - 900) {
        p.alpha = Math.max(0, (duration - elapsed) / 900);
      }
      if (p.y < height + 40 && p.alpha > 0.01) {
        alive++;
        ctx!.save();
        ctx!.globalAlpha = p.alpha;
        ctx!.translate(p.x, p.y);
        ctx!.rotate(p.rot);
        ctx!.fillStyle = p.color;
        ctx!.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx!.restore();
      }
    }

    if (alive > 0 && elapsed < duration) {
      confettiRafId = window.requestAnimationFrame(frame);
    } else {
      stopConfetti();
    }
  }

  confettiRafId = window.requestAnimationFrame(frame);
}

export function setBoxPileOpacity(pileEl: SVGElement | null, opacity: string): void {
  if (!pileEl) return;
  pileEl.style.opacity = opacity;
}

async function bounceBox(boxWrap: HTMLElement): Promise<void> {
  if (prefersReducedMotion()) return;
  const anim = boxWrap.animate(
    [
      { transform: 'scale(1, 1)' },
      { transform: 'scale(1.07, 0.91)' },
      { transform: 'scale(0.97, 1.04)' },
      { transform: 'scale(1, 1)' },
    ],
    { duration: 300, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  );
  await waitAnim(anim, 300);
}

/**
 * Collect phase:
 * 1. Pause scrolling wall & capture up to 60 visible tickets (single FLIP read pass).
 * 2. Fade wall container out in 400 ms while tickets fly into a neat centre stack (stagger 12 ms, 700 ms).
 * 3. Slide glass box up from bottom to centre-low (500 ms).
 * 4. Tilt stack and drop into box mouth (clipped behind front glass), squash/bounce box, reveal mini-ticket pile.
 */
export async function collect(
  wall: TicketWallHandle,
  box: BoxElements,
  options: CollectOptions,
): Promise<void> {
  const { totalEntries, onCountUpdate, isCancelled } = options;
  wall.pause();

  if (prefersReducedMotion()) {
    box.wallEl.hidden = true;
    box.wallEl.textContent = '';
    box.wallEl.style.opacity = '0';
    box.boxStage.hidden = false;
    box.boxWrap.style.opacity = '1';
    box.boxWrap.style.transform = 'translateY(0)';
    setBoxPileOpacity(box.pileEl, '1');
    onCountUpdate?.(`In the box: ${totalEntries}`);
    return;
  }

  const picked = wall.visibleTickets().slice(0, 60);
  const stageRect = box.stageArea.getBoundingClientRect();
  const pickedRects = picked.map((el) => el.getBoundingClientRect());

  box.flyersLayer.textContent = '';
  box.boxDropClip.textContent = '';

  const stackCenterX = stageRect.width / 2;
  const stackCenterY = stageRect.height * 0.34;
  const flightWrappers: { el: HTMLElement; anim: Animation; dx: number; dy: number; rot: string }[] = [];

  const frag = document.createDocumentFragment();
  picked.forEach((orig, idx) => {
    const r = pickedRects[idx];
    const startX = r.left - stageRect.left;
    const startY = r.top - stageRect.top;

    const clone = orig.cloneNode(true) as HTMLElement;
    clone.classList.remove('is-popping');
    clone.classList.add('collect-flight-ticket');
    clone.style.position = 'absolute';
    clone.style.left = `${startX.toFixed(1)}px`;
    clone.style.top = `${startY.toFixed(1)}px`;
    clone.style.width = `${r.width.toFixed(1)}px`;
    clone.style.height = `${r.height.toFixed(1)}px`;
    clone.style.margin = '0';
    clone.style.willChange = 'transform, opacity';

    orig.style.opacity = '0';
    frag.appendChild(clone);

    const slot = idx % 18;
    const targetX = stackCenterX - r.width / 2 + (slot - 8.5) * 1.1;
    const targetY = stackCenterY - r.height / 2 - slot * 2.6;
    const dx = targetX - startX;
    const dy = targetY - startY;
    const endRot = `${(Math.random() * 10 - 5).toFixed(1)}deg`;

    flightWrappers.push({
      el: clone,
      dx,
      dy,
      rot: endRot,
      anim: null as unknown as Animation,
    });
  });

  box.flyersLayer.appendChild(frag);

  const wallFade = box.wallEl.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 400,
    easing: 'ease-out',
    fill: 'forwards',
  });

  const staggerMs = 12;
  const flightDur = 700;
  flightWrappers.forEach((item, idx) => {
    item.anim = item.el.animate(
      [
        { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', opacity: 1 },
        {
          transform: `translate(${item.dx.toFixed(1)}px, ${item.dy.toFixed(1)}px) rotate(${item.rot}) scale(0.7)`,
          opacity: 1,
        },
      ],
      {
        duration: flightDur,
        delay: idx * staggerMs,
        easing: 'cubic-bezier(0.5, 0, 0.2, 1)',
        fill: 'forwards',
      },
    );
  });

  const totalFlightMs = Math.max(400, picked.length * staggerMs + flightDur);
  const boxDelay = Math.max(420, totalFlightMs - 520);
  await waitMs(boxDelay);
  if (isCancelled?.()) return;

  box.wallEl.hidden = true;
  box.wallEl.textContent = '';
  wallFade.cancel();

  box.boxStage.hidden = false;
  box.boxWrap.style.opacity = '0';
  const boxSlide = box.boxWrap.animate(
    [
      { transform: 'translateY(115%)', opacity: 0 },
      { transform: 'translateY(0%)', opacity: 1 },
    ],
    {
      duration: 500,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    },
  );

  await Promise.all([
    waitAnim(boxSlide, 500),
    ...flightWrappers.map((w) => waitAnim(w.anim, flightDur + picked.length * staggerMs)),
  ]);
  if (isCancelled?.()) return;

  box.boxWrap.style.opacity = '1';
  box.boxWrap.style.transform = 'translateY(0%)';
  boxSlide.cancel();

  const mouthRect = box.boxMouth.getBoundingClientRect();
  const clipRect = box.boxDropClip.getBoundingClientRect();
  const stackOriginLeft = stageRect.left + stackCenterX - clipRect.left;
  const stackOriginTop = stageRect.top + stackCenterY - clipRect.top;
  const dropDistY = mouthRect.top + mouthRect.height * 1.4 - (stageRect.top + stackCenterY);

  const dropGroup = document.createElement('div');
  dropGroup.className = 'drop-stack-group';
  dropGroup.style.left = `${stackOriginLeft.toFixed(1)}px`;
  dropGroup.style.top = `${stackOriginTop.toFixed(1)}px`;

  const stackSample = picked.slice(0, Math.min(18, picked.length));
  const sampleW = pickedRects[0]?.width ?? 160;
  const sampleH = pickedRects[0]?.height ?? 64;
  stackSample.forEach((orig, idx) => {
    const c = orig.cloneNode(true) as HTMLElement;
    c.style.opacity = '1';
    c.style.position = 'absolute';
    c.style.width = `${sampleW.toFixed(1)}px`;
    c.style.height = `${sampleH.toFixed(1)}px`;
    c.style.left = `${(-sampleW / 2 + (idx - stackSample.length / 2) * 1.1).toFixed(1)}px`;
    c.style.top = `${(-sampleH / 2 - idx * 2.4).toFixed(1)}px`;
    c.style.transform = `scale(0.7) rotate(${((idx % 5) - 2) * 2.2}deg)`;
    dropGroup.appendChild(c);
  });

  box.flyersLayer.textContent = '';
  box.boxDropClip.appendChild(dropGroup);

  const dropAnim = dropGroup.animate(
    [
      { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', opacity: 1 },
      { transform: `translate(0px, ${(dropDistY * 0.45).toFixed(1)}px) rotate(-11deg) scale(0.85)`, opacity: 1, offset: 0.4 },
      { transform: `translate(0px, ${(dropDistY + 60).toFixed(1)}px) rotate(-16deg) scale(0.45)`, opacity: 0.15 },
    ],
    {
      duration: 520,
      easing: 'cubic-bezier(0.55, 0.05, 0.75, 0.35)',
      fill: 'forwards',
    },
  );

  await waitAnim(dropAnim, 520);
  if (isCancelled?.()) return;

  box.boxDropClip.textContent = '';
  setBoxPileOpacity(box.pileEl, '1');
  onCountUpdate?.(`In the box: ${totalEntries}`);
  await bounceBox(box.boxWrap);
}

function appendToPodiumStrip(podiumStrip: HTMLElement, rank: WinnerRank, winner: Winner): HTMLElement {
  const mini = document.createElement('div');
  mini.className = 'podium-mini-card';
  mini.setAttribute('data-rank', String(rank));

  const badge = document.createElement('span');
  badge.className = 'podium-mini-rank';
  badge.textContent = RANK_LABEL[rank];

  const name = document.createElement('span');
  name.className = 'podium-mini-name';
  name.textContent = winner.name;

  const mob = document.createElement('span');
  mob.className = 'podium-mini-mobile tabular-nums';
  mob.textContent = winner.mobile;

  mini.appendChild(badge);
  mini.appendChild(name);
  mini.appendChild(mob);
  podiumStrip.appendChild(mini);
  return mini;
}

function populateFlipFront(flipFrontFace: HTMLElement, shortName: string): void {
  flipFrontFace.textContent = '';
  const card = createTicketElement(shortName, 'ticket-card-lg', 'RHSP');
  flipFrontFace.appendChild(card);
}

function populateFlipBack(flipBackFace: HTMLElement, rank: WinnerRank, winner: Winner): void {
  flipBackFace.textContent = '';

  const badge = document.createElement('span');
  badge.className = 'flip-rank-badge';
  badge.textContent = RANK_LABEL[rank];

  const name = document.createElement('h2');
  name.id = 'result-winner-name';
  name.className = 'flip-winner-name';
  name.textContent = winner.name;

  const mobile = document.createElement('p');
  mobile.id = 'result-winner-mobile';
  mobile.className = 'flip-winner-mobile tabular-nums';
  mobile.textContent = winner.mobile;

  flipBackFace.appendChild(badge);
  flipBackFace.appendChild(name);
  flipBackFace.appendChild(mobile);
}

/**
 * Reveal phase for one winner:
 * 1. Juggle ~2.2 s: box hops/shakes, pile jiggles, pulse ring glows, 12 identical flyers arc out of
 *    the mouth inside `boxDropClip` (below front glass & rim when inside the box). Winner's element
 *    does NOT exist in the DOM during juggle.
 * 2. Pick: create winner ticket (`data-winner-ticket`) inside the box (behind front glass), rise
 *    out through the mouth in slow motion, spin once, fly to stage centre.
 * 3. Flip (rotateY 180, 500 ms): full name & masked mobile inserted into DOM ONLY now. 1st place: confetti (4 s, removed).
 * 4. Hold 2.5 s -> shrink into podium strip at bottom -> box re-settles.
 */
export async function reveal(
  winner: Winner,
  pool: string[],
  stage: RevealElements,
  options: RevealOptions = {},
): Promise<void> {
  const { onStatusUpdate, isCancelled } = options;
  const winnerShort = toShortDisplayName(winner.name) || 'RHSP LUCKY DRAW';

  if (prefersReducedMotion()) {
    populateFlipFront(stage.flipFrontFace, winnerShort);
    populateFlipBack(stage.flipBackFace, winner.rank, winner);
    stage.flipCard.classList.add('is-flipped');
    stage.flipStage.hidden = false;
    const fadeIn = stage.flipStage.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 300,
      fill: 'forwards',
    });
    onStatusUpdate?.(`${RANK_LABEL[winner.rank]}: ${winner.name}`);
    await waitAnim(fadeIn, 300);
    await waitMs(2500);
    if (isCancelled?.()) return;

    fadeIn.cancel();
    stage.flipStage.hidden = true;
    stage.flipCard.classList.remove('is-flipped');
    stage.flipFrontFace.textContent = '';
    stage.flipBackFace.textContent = '';
    appendToPodiumStrip(stage.podiumStrip, winner.rank, winner);
    return;
  }

  // 1. JUGGLE (~2.2 s) — no winner ticket in DOM yet
  onStatusUpdate?.(`Drawing ${RANK_LABEL[winner.rank]}...`);
  stage.boxWrap.classList.add('is-shaking');
  stage.boxDropClip.style.zIndex = '';
  stage.boxDropClip.textContent = '';
  stage.flyersLayer.textContent = '';
  stage.flipStage.hidden = true;
  stage.flipFrontFace.textContent = '';
  stage.flipBackFace.textContent = '';

  const hopAnim = stage.boxWrap.animate(
    [
      { transform: 'translateY(0px) rotate(0deg)' },
      { transform: 'translateY(-16px) rotate(-3deg)', offset: 0.16 },
      { transform: 'translateY(0px) rotate(2.5deg)', offset: 0.33 },
      { transform: 'translateY(-18px) rotate(3deg)', offset: 0.5 },
      { transform: 'translateY(0px) rotate(-2.5deg)', offset: 0.66 },
      { transform: 'translateY(-14px) rotate(-3deg)', offset: 0.83 },
      { transform: 'translateY(0px) rotate(0deg)' },
    ],
    { duration: 2200, easing: 'ease-in-out' },
  );

  const boxRect = stage.boxWrap.getBoundingClientRect();
  const areaRect = stage.stageArea.getBoundingClientRect();
  const sampleNames = pool.length > 0 ? pool : ['RHSP LUCKY DRAW'];
  const flyerCount = 12;

  for (let i = 0; i < flyerCount; i++) {
    const label = sampleNames[Math.floor(Math.random() * sampleNames.length)];
    const el = createTicketElement(label, 'flyer-ticket');
    el.style.left = '50%';
    el.style.top = '62%';
    el.style.opacity = '0';
    el.style.willChange = 'transform, opacity';
    stage.boxDropClip.appendChild(el);

    const arcX = (Math.random() * 2 - 1) * Math.min(areaRect.width * 0.24, boxRect.width * 0.45);
    const endX = (Math.random() * 2 - 1) * (boxRect.width * 0.22);
    const peakY = -(boxRect.height * 0.72 + Math.random() * Math.min(areaRect.height * 0.28, 150));
    const tilt = (Math.random() * 28 - 14).toFixed(1);

    el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.42) rotate(0deg)', opacity: 0 },
        { transform: 'translate(-50%, -115%) scale(0.82) rotate(0deg)', opacity: 1, offset: 0.14 },
        {
          transform: `translate(calc(-50% + ${(arcX * 0.55).toFixed(0)}px), calc(-50% + ${peakY.toFixed(0)}px)) scale(1) rotate(${tilt}deg)`,
          opacity: 1,
          offset: 0.48,
        },
        {
          transform: `translate(calc(-50% + ${arcX.toFixed(0)}px), calc(-50% + ${(peakY * 0.28).toFixed(0)}px)) scale(0.84) rotate(${(-Number(tilt)).toFixed(1)}deg)`,
          opacity: 0.95,
          offset: 0.80,
        },
        { transform: `translate(calc(-50% + ${endX.toFixed(0)}px), -50%) scale(0.42) rotate(0deg)`, opacity: 0 },
      ],
      {
        duration: 880 + Math.random() * 200,
        delay: i * 100,
        iterations: 2,
        easing: 'cubic-bezier(0.35, 0, 0.25, 1)',
        fill: 'both',
      },
    );
  }

  await waitAnim(hopAnim, 2200);
  if (isCancelled?.()) return;

  stage.boxWrap.classList.remove('is-shaking');
  stage.boxDropClip.textContent = '';

  // 2. PICK: create winner ticket ONLY now, starting INSIDE the box behind front glass
  stage.flipCard.classList.remove('is-flipped');

  const heroFlyer = createTicketElement(winnerShort, 'hero-flyer-ticket');
  heroFlyer.setAttribute('data-winner-ticket', '1');
  heroFlyer.style.left = '50%';
  heroFlyer.style.top = '64%';
  heroFlyer.style.transform = 'translate(-50%, -50%) scale(0.45)';
  heroFlyer.style.willChange = 'transform, opacity';
  stage.boxDropClip.appendChild(heroFlyer);

  // Measure initial rect (centre is inside boxRect) and stage centre target
  const heroRect = heroFlyer.getBoundingClientRect();
  const currentBoxRect = stage.boxWrap.getBoundingClientRect();
  const currentAreaRect = stage.stageArea.getBoundingClientRect();
  const heroCenterX = heroRect.left + heroRect.width / 2;
  const heroCenterY = heroRect.top + heroRect.height / 2;
  const targetX = currentAreaRect.left + currentAreaRect.width / 2;
  const targetY = currentAreaRect.top + currentAreaRect.height / 2;
  const dx = targetX - heroCenterX;
  const dy = targetY - heroCenterY;
  const mouthClearY = currentBoxRect.top + currentBoxRect.height * 0.14 - heroCenterY;

  stage.boxWrap.classList.add('is-dimmed');

  // Part 1: rise out of the box mouth (clipped behind front glass until above rim)
  const riseAnim = heroFlyer.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0.45) rotate(0deg)', opacity: 1 },
      {
        transform: `translate(calc(-50% + ${(dx * 0.32).toFixed(1)}px), calc(-50% + ${mouthClearY.toFixed(1)}px)) scale(0.92) rotate(165deg)`,
        opacity: 1,
      },
    ],
    { duration: 380, easing: 'ease-out', fill: 'forwards' },
  );

  await waitAnim(riseAnim, 380);
  if (isCancelled?.()) return;

  // Part 2: elevate above dimmed box & finish spin to stage centre
  stage.boxDropClip.style.zIndex = '20';
  const centerAnim = heroFlyer.animate(
    [
      {
        transform: `translate(calc(-50% + ${(dx * 0.32).toFixed(1)}px), calc(-50% + ${mouthClearY.toFixed(1)}px)) scale(0.92) rotate(165deg)`,
        opacity: 1,
      },
      {
        transform: `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px)) scale(1.32) rotate(360deg)`,
        opacity: 1,
      },
    ],
    { duration: 540, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
  );

  await waitAnim(centerAnim, 540);
  if (isCancelled?.()) return;

  heroFlyer.remove();
  stage.boxDropClip.style.zIndex = '';

  // 3. FLIP (rotateY 180, 500 ms) -> insert full name & masked mobile ONLY now
  populateFlipFront(stage.flipFrontFace, winnerShort);
  populateFlipBack(stage.flipBackFace, winner.rank, winner);
  stage.flipStage.hidden = false;
  void stage.flipCard.offsetWidth;
  stage.flipCard.classList.add('is-flipped');

  onStatusUpdate?.(`${RANK_LABEL[winner.rank]}: ${winner.name}`);

  if (winner.rank === 1) {
    launchConfetti(stage.confettiHost);
  }

  await waitMs(2500);
  if (isCancelled?.()) return;

  // 4. Shrink card into podium strip at the bottom
  const mini = appendToPodiumStrip(stage.podiumStrip, winner.rank, winner);
  mini.style.opacity = '0';

  const cardRect = stage.flipCard.getBoundingClientRect();
  const miniRect = mini.getBoundingClientRect();
  const shrinkDx = miniRect.left + miniRect.width / 2 - (cardRect.left + cardRect.width / 2);
  const shrinkDy = miniRect.top + miniRect.height / 2 - (cardRect.top + cardRect.height / 2);
  const sx = Math.max(0.18, miniRect.width / Math.max(1, cardRect.width));
  const sy = Math.max(0.18, miniRect.height / Math.max(1, cardRect.height));

  const shrinkAnim = stage.flipStage.animate(
    [
      { transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1 },
      {
        transform: `translate(${shrinkDx.toFixed(1)}px, ${shrinkDy.toFixed(1)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
        opacity: 0.15,
      },
    ],
    { duration: 360, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
  );

  await waitAnim(shrinkAnim, 360);
  if (isCancelled?.()) return;

  shrinkAnim.cancel();
  stage.flipStage.hidden = true;
  stage.flipCard.classList.remove('is-flipped');
  stage.flipFrontFace.textContent = '';
  stage.flipBackFace.textContent = '';

  const miniIn = mini.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: 'forwards' });
  await waitAnim(miniIn, 220);
  mini.style.opacity = '1';
  miniIn.cancel();

  stage.boxWrap.classList.remove('is-dimmed');
  await bounceBox(stage.boxWrap);
}
