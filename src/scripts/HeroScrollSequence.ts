// HeroScrollSequence.ts: Apple-style scroll-scrubbed image sequence with WebGL fallback

export interface HeroScrollOptions {
  track: HTMLElement;
  heroSection: HTMLElement;
  container: HTMLElement;
  wrapper?: HTMLElement | null;
  imgLight: HTMLImageElement;
  imgDark: HTMLImageElement;
  canvas: HTMLCanvasElement;
  webglFallback: HTMLElement;
  scrollCue?: HTMLElement | null;
}

export function initHeroScrollSequence(opts: HeroScrollOptions) {
  const {
    track,
    heroSection,
    wrapper,
    imgLight,
    imgDark,
    canvas,
    webglFallback,
    scrollCue
  } = opts;

  const TOTAL_FRAMES = 90;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Check motion and network constraints
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const conn = (navigator as any).connection;
  const isSaveData = Boolean(conn?.saveData);
  const effType = String(conn?.effectiveType ?? '').toLowerCase();
  const isSlowConnection = effType === 'slow-2g' || effType === '2g' || effType === '3g';

  const getTheme = (): 'light' | 'dark' => {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  };

  const getThemeBgColor = (): string => {
    const computed = getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim();
    if (computed) return computed;
    return currentTheme === 'dark' ? '#0F1012' : '#FFFFFF';
  };

  const getIsMobileAsset = (): boolean => window.innerWidth < 768;
  const getIsDesktopViewport = (): boolean => window.matchMedia('(min-width: 1024px)').matches;

  let currentTheme = getTheme();
  let isMobileAsset = getIsMobileAsset();

  const getInitialImg = (): HTMLImageElement => {
    return currentTheme === 'dark' ? imgDark : imgLight;
  };

  const getFrameUrl = (theme: 'light' | 'dark', mobile: boolean, index: number): string => {
    const padded = String(Math.max(1, Math.min(TOTAL_FRAMES, index))).padStart(4, '0');
    const device = mobile ? 'mobile' : 'desktop';
    return `/media/hero-seq/${theme}/${device}/${padded}.webp`;
  };

  // Sample corner pixel and blend hero background
  const sampledColors = new Map<string, string>();
  function sampleAndBlendBackground(source: CanvasImageSource) {
    if (sampledColors.has(currentTheme)) {
      heroSection.style.backgroundColor = sampledColors.get(currentTheme)!;
      return;
    }
    try {
      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = 1;
      sampleCanvas.height = 1;
      const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
      if (!sCtx) return;
      sCtx.drawImage(source, 0, 0, 1, 1, 0, 0, 1, 1);
      const [r, g, b] = sCtx.getImageData(0, 0, 1, 1).data;
      const rgbColor = `rgb(${r}, ${g}, ${b})`;
      sampledColors.set(currentTheme, rgbColor);
      heroSection.style.backgroundColor = rgbColor;
    } catch {
      const fallbackColor = getThemeBgColor();
      sampledColors.set(currentTheme, fallbackColor);
      heroSection.style.backgroundColor = fallbackColor;
    }
  }

  heroSection.style.backgroundColor = getThemeBgColor();

  // Fallback A/B: Reduced motion, Save-Data, or 2g/3g connections stay on static Frame 1
  if (prefersReducedMotion || isSaveData || isSlowConnection) {
    const initialImg = getInitialImg();
    if (initialImg.complete && initialImg.naturalWidth > 0) {
      sampleAndBlendBackground(initialImg);
    } else {
      initialImg.onload = () => sampleAndBlendBackground(initialImg);
    }
    return;
  }

  // Image Cache: key = `${theme}-${device}-${frameIndex}`
  const imageCache = new Map<string, HTMLImageElement>();
  let hasSwappedToCanvas = false;
  let targetProgress = 0;
  let smoothedIndex = 1;
  let lastDrawnIndex = -1;
  let isDestroyed = false;
  let isRafRunning = false;
  let rafId: number | null = null;
  let isHeroInView = true;
  let isTabVisible = !document.hidden;
  let preloadGeneration = 0;
  let mobileScrollPreloadStarted = false;
  let bgPreloadScheduled = false;

  function getCacheKey(theme: 'light' | 'dark', mobile: boolean, index: number) {
    return `${theme}-${mobile ? 'm' : 'd'}-${index}`;
  }

  function getTargetFrameIndices(desktop: boolean): number[] {
    if (desktop) {
      return Array.from({ length: TOTAL_FRAMES }, (_, i) => i + 1);
    }
    // Mobile (<1024px): Frame 1 plus every 3rd frame (1, 4, 7, ..., 88) = 30 frames total
    const indices: number[] = [];
    for (let i = 1; i <= TOTAL_FRAMES; i += 3) {
      indices.push(i);
    }
    return indices;
  }

  // Nearest loaded frame finder: interpolates smoothly by picking closest cached frame
  function getNearestLoadedFrame(targetIdx: number, theme: 'light' | 'dark', mobile: boolean): HTMLImageElement | null {
    const directKey = getCacheKey(theme, mobile, targetIdx);
    const direct = imageCache.get(directKey);
    if (direct && direct.complete && direct.naturalWidth > 0) return direct;

    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const lower = targetIdx - offset;
      if (lower >= 1) {
        const lowerImg = imageCache.get(getCacheKey(theme, mobile, lower));
        if (lowerImg && lowerImg.complete && lowerImg.naturalWidth > 0) return lowerImg;
      }
      const upper = targetIdx + offset;
      if (upper <= TOTAL_FRAMES) {
        const upperImg = imageCache.get(getCacheKey(theme, mobile, upper));
        if (upperImg && upperImg.complete && upperImg.naturalWidth > 0) return upperImg;
      }
    }

    const initialImg = getInitialImg();
    return initialImg.complete && initialImg.naturalWidth > 0 ? initialImg : null;
  }

  function renderFrame(frameIdx: number) {
    if (!ctx) return;
    const nearestImg = getNearestLoadedFrame(frameIdx, currentTheme, isMobileAsset);
    if (!nearestImg) return;

    if (canvas.width !== nearestImg.naturalWidth || canvas.height !== nearestImg.naturalHeight) {
      canvas.width = nearestImg.naturalWidth;
      canvas.height = nearestImg.naturalHeight;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(nearestImg, 0, 0, canvas.width, canvas.height);
    lastDrawnIndex = frameIdx;

    if (!hasSwappedToCanvas) {
      canvas.style.display = 'block';
      canvas.style.opacity = '1';
      imgLight.style.display = 'none';
      imgDark.style.display = 'none';
      if (wrapper) wrapper.classList.add('has-canvas');
      hasSwappedToCanvas = true;
      sampleAndBlendBackground(canvas);
    }
  }

  async function activateWebGLFallback() {
    console.warn('[Hero] Frame sequences missing or failed to load. Falling back to WebGL cube.');
    canvas.style.display = 'none';
    imgLight.style.display = 'none';
    imgDark.style.display = 'none';
    if (wrapper) wrapper.classList.add('has-canvas');
    webglFallback.style.display = 'block';
    try {
      const { initHero3D } = await import('./Hero3D');
      initHero3D(webglFallback);
    } catch (err) {
      console.error('Failed to initialize WebGL fallback', err);
    }
  }

  function scheduleIdle(cb: (deadline?: any) => void) {
    if ('requestIdleCallback' in window) {
      (window as any).requestIdleCallback(cb);
    } else {
      window.setTimeout(() => cb(), 100);
    }
  }

  // Preload sequence strictly for the active theme only
  function startPreloading(desktop: boolean) {
    const theme = currentTheme;
    const mobile = isMobileAsset;
    const gen = ++preloadGeneration;
    const indices = getTargetFrameIndices(desktop);

    const frame1Url = getFrameUrl(theme, mobile, 1);
    const frame1Key = getCacheKey(theme, mobile, 1);

    const beginChunkedRest = () => {
      let ptr = 1; // index 0 is frame 1
      function preloadChunk(deadline?: any) {
        if (isDestroyed || gen !== preloadGeneration || theme !== currentTheme) return;

        let count = 0;
        while (ptr < indices.length && count < 4 && (!deadline || deadline.timeRemaining() > 4)) {
          const idx = indices[ptr++];
          count++;
          const key = getCacheKey(theme, mobile, idx);
          if (imageCache.has(key)) continue;

          const img = new Image();
          img.src = getFrameUrl(theme, mobile, idx);
          img.onload = () => {
            if (isDestroyed || gen !== preloadGeneration) return;
            imageCache.set(key, img);
            const currentTargetIdx = Math.round(smoothedIndex);
            if (Math.abs(currentTargetIdx - idx) <= 2 && lastDrawnIndex !== currentTargetIdx) {
              renderFrame(currentTargetIdx);
            }
          };
        }

        if (ptr < indices.length && !isDestroyed && gen === preloadGeneration && theme === currentTheme) {
          scheduleIdle(preloadChunk);
        }
      }

      scheduleIdle(preloadChunk);
    };

    const cachedFrame1 = imageCache.get(frame1Key);
    if (cachedFrame1 && cachedFrame1.complete && cachedFrame1.naturalWidth > 0) {
      renderFrame(1);
      sampleAndBlendBackground(cachedFrame1);
      beginChunkedRest();
      return;
    }

    const testImg = new Image();
    testImg.src = frame1Url;
    testImg.onload = () => {
      if (isDestroyed || gen !== preloadGeneration || theme !== currentTheme) return;
      imageCache.set(frame1Key, testImg);
      renderFrame(1);
      sampleAndBlendBackground(testImg);
      beginChunkedRest();
    };
    testImg.onerror = () => {
      if (isDestroyed || gen !== preloadGeneration) return;
      activateWebGLFallback();
    };
  }

  // Background preloading runs ONLY on desktop (>=1024px) after window load + requestIdleCallback
  function scheduleDesktopBackgroundPreload() {
    if (bgPreloadScheduled || isDestroyed) return;
    if (!getIsDesktopViewport()) return;
    bgPreloadScheduled = true;

    const triggerIdle = () => {
      if (isDestroyed || !getIsDesktopViewport()) return;
      scheduleIdle(() => {
        if (!isDestroyed && getIsDesktopViewport()) {
          startPreloading(true);
        }
      });
    };

    if (document.readyState === 'complete') {
      triggerIdle();
    } else {
      window.addEventListener('load', triggerIdle, { once: true });
    }
  }

  scheduleDesktopBackgroundPreload();

  function pauseRaf() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    isRafRunning = false;
  }

  function updateScrollProgress() {
    const rect = track.getBoundingClientRect();
    const totalScroll = track.offsetHeight - window.innerHeight;
    if (totalScroll > 0) {
      const currentScroll = -rect.top;
      targetProgress = Math.min(Math.max(currentScroll / totalScroll, 0), 1);
    } else {
      targetProgress = 0;
    }

    if (scrollCue) {
      scrollCue.style.opacity = targetProgress > 0.08 ? '0' : '0.75';
    }

    // Mobile (<1024px): load Frame 1 + every 3rd frame once the user actually scrolls the hero
    if (!getIsDesktopViewport() && !mobileScrollPreloadStarted && targetProgress > 0.005) {
      mobileScrollPreloadStarted = true;
      startPreloading(false);
    }

    triggerTick();
  }

  function animationTick() {
    if (isDestroyed || !isHeroInView || !isTabVisible) {
      rafId = null;
      isRafRunning = false;
      return;
    }

    const targetIndex = 1 + targetProgress * (TOTAL_FRAMES - 1);
    const diff = targetIndex - smoothedIndex;

    if (Math.abs(diff) < 0.005) {
      smoothedIndex = targetIndex;
      const frameIndex = Math.round(smoothedIndex);
      if (hasSwappedToCanvas && frameIndex !== lastDrawnIndex) {
        renderFrame(frameIndex);
      }
      rafId = null;
      isRafRunning = false;
      return;
    }

    smoothedIndex += diff * 0.15;
    const frameIndex = Math.round(smoothedIndex);

    if (hasSwappedToCanvas && frameIndex !== lastDrawnIndex) {
      renderFrame(frameIndex);
    }

    rafId = requestAnimationFrame(animationTick);
  }

  function triggerTick() {
    if (isDestroyed || !isHeroInView || !isTabVisible) {
      pauseRaf();
      return;
    }
    if (!isRafRunning) {
      isRafRunning = true;
      rafId = requestAnimationFrame(animationTick);
    }
  }

  // Pause rAF loop whenever hero leaves viewport or tab becomes hidden
  let heroViewportObserver: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    heroViewportObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isHeroInView = entry.isIntersecting;
        if (!isHeroInView) {
          pauseRaf();
        } else {
          updateScrollProgress();
        }
      },
      { threshold: 0 }
    );
    heroViewportObserver.observe(track);
  }

  function handleVisibilityChange() {
    isTabVisible = !document.hidden;
    if (!isTabVisible) {
      pauseRaf();
    } else if (isHeroInView) {
      updateScrollProgress();
    }
  }
  document.addEventListener('visibilitychange', handleVisibilityChange);

  // Scroll listener
  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  updateScrollProgress();

  // Resize listener
  function handleResize() {
    const newIsMobileAsset = getIsMobileAsset();
    if (newIsMobileAsset !== isMobileAsset) {
      isMobileAsset = newIsMobileAsset;
      lastDrawnIndex = -1;
    }
    if (getIsDesktopViewport()) {
      scheduleDesktopBackgroundPreload();
    } else if (mobileScrollPreloadStarted) {
      startPreloading(false);
    }
    updateScrollProgress();
  }

  window.addEventListener('resize', handleResize, { passive: true });

  // Theme change listener: only switches/loads active theme frames when user changes theme
  function handleThemeChange(newTheme: 'light' | 'dark') {
    if (newTheme === currentTheme) return;
    currentTheme = newTheme;
    lastDrawnIndex = -1;
    heroSection.style.backgroundColor = getThemeBgColor();

    if (!hasSwappedToCanvas) {
      const initialImg = getInitialImg();
      if (initialImg.complete && initialImg.naturalWidth > 0) {
        sampleAndBlendBackground(initialImg);
      } else {
        initialImg.onload = () => sampleAndBlendBackground(initialImg);
      }
      if (getIsDesktopViewport()) {
        bgPreloadScheduled = false;
        scheduleDesktopBackgroundPreload();
      }
      return;
    }

    const currIdx = Math.round(smoothedIndex);
    const themeTest = new Image();
    themeTest.src = getFrameUrl(currentTheme, isMobileAsset, currIdx);
    themeTest.onload = () => {
      imageCache.set(getCacheKey(currentTheme, isMobileAsset, currIdx), themeTest);
      renderFrame(currIdx);
      sampleAndBlendBackground(themeTest);
      startPreloading(getIsDesktopViewport());
    };
  }

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.attributeName === 'data-theme') {
        handleThemeChange(getTheme());
      }
    }
  });

  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const customThemeHandler = (e: any) => {
    if (e.detail?.theme) {
      handleThemeChange(e.detail.theme);
    }
  };
  window.addEventListener('rhsp-theme-change', customThemeHandler);

  return function destroy() {
    isDestroyed = true;
    pauseRaf();
    window.removeEventListener('scroll', updateScrollProgress);
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('rhsp-theme-change', customThemeHandler);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    heroViewportObserver?.disconnect();
    observer.disconnect();
  };
}
