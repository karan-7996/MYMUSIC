import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ALBUM_BOOKS,
  SHEETS,
  SHELF_TABS,
  getCropStyle,
  type AlbumBook,
  type ShelfTabId,
} from '../data/albums';
import { SHELF_RECORDS } from '../data/records';

const COUNT = ALBUM_BOOKS.length; // 12
const COPIES = 3;
const TOTAL = COUNT * COPIES; // 36
const START_INDEX = 5; // Centered on 'Lover'

function smoothstep(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function B(r: number): number {
  if (r <= -1) return -0.5;
  if (r >= 1) return 0.5;
  return (r + Math.sin(Math.PI * r) / Math.PI) / 2;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function getReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface AlbumShelfHeroProps {
  isDetailOpen: boolean;
  hasBottomPlayer?: boolean;
  totalSongs?: number;
  totalAlbums?: number;
  isSignedIn?: boolean;
  onOpenLibrary?: () => void;
  onOpenAlbum: (book: AlbumBook, coverRect: DOMRect | null) => void;
  getActiveCoverRectRef?: React.MutableRefObject<(() => DOMRect | null) | null>;
}

export function AlbumShelfHero({
  isDetailOpen,
  hasBottomPlayer = false,
  totalSongs = SHELF_RECORDS.length,
  totalAlbums = 2,
  isSignedIn = false,
  onOpenLibrary,
  onOpenAlbum,
  getActiveCoverRectRef,
}: AlbumShelfHeroProps) {
  const [activeFilm, setActiveFilm] = useState(START_INDEX);
  const [isFinePointer, setIsFinePointer] = useState(false);

  const stageWrapRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLDivElement | null>(null);
  const tapeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const spineFaceRefs = useRef<Array<HTMLDivElement | null>>([]);
  const coverFaceRefs = useRef<Array<HTMLDivElement | null>>([]);
  const playRingRef = useRef<HTMLButtonElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const tabIndicatorRef = useRef<HTMLSpanElement | null>(null);
  const tabBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Masked caption containers
  const titleMaskRef = useRef<HTMLDivElement | null>(null);
  const subtitleMaskRef = useRef<HTMLDivElement | null>(null);
  const metaMaskRef = useRef<HTMLDivElement | null>(null);

  // Motion engine refs (single rAF loop)
  const stateRef = useRef({
    s: START_INDEX + COUNT,
    T: START_INDEX + COUNT,
    hover: -1,
    active: START_INDEX,
    mx: typeof window !== 'undefined' ? window.innerWidth / 2 : 720,
    my: typeof window !== 'undefined' ? window.innerHeight / 2 : 450,
    cx: typeof window !== 'undefined' ? window.innerWidth / 2 : 720,
    cy: typeof window !== 'undefined' ? window.innerHeight / 2 : 450,
    tiltX: 0,
    tiltY: 0,
    onCover: false,
    overBtn: false,
    dragging: false,
    dragStartX: 0,
    dragT0: 0,
    dragMoved: false,
    H: 360,
    ws: 60,
    d: 190,
    gap: 11,
    lifts: new Float32Array(TOTAL),
    isOpen: isDetailOpen,
  });

  const wheelTimerRef = useRef<number | null>(null);
  const onOpenAlbumRef = useRef(onOpenAlbum);
  onOpenAlbumRef.current = onOpenAlbum;

  // Keep isOpen synced without restarting the rAF loop
  useEffect(() => {
    stateRef.current.isOpen = isDetailOpen;
    if (isDetailOpen && cursorRef.current) {
      cursorRef.current.classList.remove('open', 'spine', 'btn');
    }
  }, [isDetailOpen]);

  // Preload all four Higgsfield sprite sheets once
  useEffect(() => {
    Object.values(SHEETS).forEach(([url]) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = url;
    });
  }, []);

  // Detect fine pointer for custom ring cursor
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: fine)');
    const sync = () => setIsFinePointer(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Precompute background crop styles for all 12 books
  const cropStyles = useMemo(
    () =>
      ALBUM_BOOKS.map((b) => ({
        spine: getCropStyle(`spine-${b.id}`),
        cover: getCropStyle(`cover-${b.id}`),
      })),
    [],
  );

  // Measure --H and update CSS vars --ws and --d
  const measureBox = useCallback(() => {
    const probe = probeRef.current;
    const stage = stageRef.current;
    if (!probe || !stage) return;
    const H = probe.getBoundingClientRect().height || 360;
    const ws = (H * 142) / 840;
    const d = (H * 474) / 900;
    const gap = H * 0.03;

    stateRef.current.H = H;
    stateRef.current.ws = ws;
    stateRef.current.d = d;
    stateRef.current.gap = gap;

    stage.style.setProperty('--ws', `${ws}px`);
    stage.style.setProperty('--d', `${d}px`);
  }, []);

  useLayoutEffect(() => {
    measureBox();
    window.addEventListener('resize', measureBox);
    return () => window.removeEventListener('resize', measureBox);
  }, [measureBox]);

  // Helper to get active cover screen rect for the expanding paper sheet
  const getActiveCoverRect = useCallback((): DOMRect | null => {
    const st = stateRef.current;
    const centerV = mod(Math.round(st.s), TOTAL);
    let bestV = centerV;
    let bestR = Infinity;
    for (let v = 0; v < TOTAL; v++) {
      let r = mod(v - st.s, TOTAL);
      if (r > TOTAL / 2) r -= TOTAL;
      if (Math.abs(r) < Math.abs(bestR)) {
        bestR = r;
        bestV = v;
      }
    }
    const face = coverFaceRefs.current[bestV];
    return face ? face.getBoundingClientRect() : null;
  }, []);

  useEffect(() => {
    if (getActiveCoverRectRef) {
      getActiveCoverRectRef.current = getActiveCoverRect;
    }
  }, [getActiveCoverRectRef, getActiveCoverRect]);

  // Masked caption swap via Web Animations API (no opacity fades)
  const swapMaskLine = useCallback(
    (container: HTMLDivElement | null, text: string, dir: number) => {
      if (!container) return;
      const reduced = getReducedMotion();

      const nextSpan = document.createElement('span');
      nextSpan.className = 'block w-full';
      nextSpan.textContent = text;

      if (reduced || container.children.length === 0) {
        container.innerHTML = '';
        container.appendChild(nextSpan);
        return;
      }

      // Position leaving spans absolutely so both overlap inside the mask
      Array.from(container.children).forEach((child) => {
        const el = child as HTMLElement;
        if (el.dataset.leaving === '1') return;
        el.dataset.leaving = '1';
        el.style.position = 'absolute';
        el.style.left = '0';
        el.style.right = '0';
        el.style.top = '0';
        const currentTransform = getComputedStyle(el).transform || 'translateY(0%)';
        const leaveAnim = el.animate(
          [
            { transform: currentTransform === 'none' ? 'translateY(0%)' : currentTransform },
            { transform: `translateY(${-dir * 105}%)` },
          ],
          { duration: 650, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'both' },
        );
        leaveAnim.onfinish = () => el.remove();
      });

      container.appendChild(nextSpan);
      nextSpan.animate(
        [{ transform: `translateY(${dir * 105}%)` }, { transform: 'translateY(0%)' }],
        { duration: 650, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'both' },
      );
    },
    [],
  );

  // Initial caption fill on mount
  useLayoutEffect(() => {
    const book = ALBUM_BOOKS[START_INDEX];
    swapMaskLine(titleMaskRef.current, book.title, 1);
    swapMaskLine(subtitleMaskRef.current, book.subtitle, 1);
    swapMaskLine(metaMaskRef.current, book.meta, 1);
  }, [swapMaskLine]);

  // Slide cobalt indicator behind active category tab
  useLayoutEffect(() => {
    const sync = () => {
      const activeBook = ALBUM_BOOKS[activeFilm];
      const tabIdx = SHELF_TABS.findIndex((t) => t.id === activeBook.tab);
      const btn = tabBtnRefs.current[tabIdx >= 0 ? tabIdx : 1];
      const indicator = tabIndicatorRef.current;
      if (!btn || !indicator) return;
      indicator.style.width = `${btn.offsetWidth}px`;
      indicator.style.transform = `translateX(${btn.offsetLeft}px)`;
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [activeFilm]);

  // Trigger opening the active album into the Record Wall
  const triggerOpenActive = useCallback(() => {
    const st = stateRef.current;
    if (st.isOpen) return;
    st.T = Math.round(st.T);
    const idx = mod(Math.round(st.T), COUNT);
    const book = ALBUM_BOOKS[idx];
    const rect = getActiveCoverRect();
    onOpenAlbumRef.current(book, rect);
  }, [getActiveCoverRect]);

  // Jump to first film matching a tab by shortest path round the loop
  const handleTabClick = (tabId: ShelfTabId) => {
    const st = stateRef.current;
    const targetFilmIdx =
      tabId === 'ALL'
        ? 0
        : ALBUM_BOOKS.findIndex((b) => b.tab === tabId);
    if (targetFilmIdx < 0) return;

    const currentRounded = Math.round(st.T);
    const currentFilm = mod(currentRounded, COUNT);
    let delta = targetFilmIdx - currentFilm;
    if (delta > COUNT / 2) delta -= COUNT;
    if (delta < -COUNT / 2) delta += COUNT;
    st.T = currentRounded + delta;
  };

  // Single 60fps requestAnimationFrame loop driving shelf physics, 3D turn, tilt & cursor
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const reduced = getReducedMotion();
      const st = stateRef.current;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const shelfCenterY = vh / 2;

      // 1. Scroll spring
      const k = reduced ? 1 : 1 - Math.exp(-(st.dragging ? 18 : 5.2) * dt);
      const diff = st.T - st.s;
      if (Math.abs(diff) < 0.0001) {
        st.s = st.T;
      } else {
        st.s += diff * k;
      }

      // Normalize beyond ±4 full loops so numbers stay crisp
      if (Math.abs(st.s) > COUNT * 4) {
        const shift = Math.round(st.s / COUNT) * COUNT;
        st.s -= shift;
        st.T -= shift;
      }

      // 2. Active film & masked caption swap
      const newActive = mod(Math.round(st.s), COUNT);
      if (newActive !== st.active) {
        const dir = st.T - st.s >= 0 ? 1 : -1;
        st.active = newActive;
        setActiveFilm(newActive);
        const book = ALBUM_BOOKS[newActive];
        swapMaskLine(titleMaskRef.current, book.title, dir);
        swapMaskLine(subtitleMaskRef.current, book.subtitle, dir);
        swapMaskLine(metaMaskRef.current, book.meta, dir);
      }

      // 3. Cover mouse-hover detection & tilt smoothing
      const onCoverNow =
        !st.isOpen &&
        Math.abs(st.T - st.s) < 0.3 &&
        Math.abs(st.mx - vw / 2) <= 0.55 * st.d &&
        Math.abs(st.my - shelfCenterY) <= 0.55 * st.H;
      st.onCover = onCoverNow;

      const targetTiltY = onCoverNow
        ? ((st.mx - vw / 2) / (0.55 * st.d)) * 9
        : ((st.mx - vw / 2) / Math.max(1, vw)) * 5;
      const targetTiltX = onCoverNow
        ? -((st.my - shelfCenterY) / (st.H / 2)) * 6
        : 0;
      const tiltEase = reduced ? 1 : 1 - Math.exp(-7 * dt);
      st.tiltY += (targetTiltY - st.tiltY) * tiltEase;
      st.tiltX += (targetTiltX - st.tiltX) * tiltEase;

      // 4. Update all 36 virtual tapes
      const { H, ws, d, gap } = st;
      const spreadExtra = d - ws + 1.6 * gap;
      const liftEase = reduced ? 1 : 1 - Math.exp(-12 * dt);

      for (let v = 0; v < TOTAL; v++) {
        const el = tapeRefs.current[v];
        if (!el) continue;

        let r = mod(v - st.s, TOTAL);
        if (r > TOTAL / 2) r -= TOTAL;

        const x = r * (ws + gap) + spreadExtra * B(r);
        if (Math.abs(x) > vw / 2 + 1.5 * d) {
          el.style.visibility = 'hidden';
          continue;
        }
        el.style.visibility = 'visible';

        const o = smoothstep(Math.max(0, 1 - Math.abs(r)));
        const wantLift = st.hover === v && Math.abs(r) > 0.5 ? 1 : 0;
        st.lifts[v] += (wantLift - st.lifts[v]) * liftEase;
        const lift = st.lifts[v];

        const y = -o * 0.025 * H - lift * 0.045 * H;
        const z = o * 0.2 * H;
        const ry = -90 * o + st.tiltY * o;
        const rx = st.tiltX * o;
        const rz = -4.5 * o;

        el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg)`;
        el.style.zIndex = String(Math.round(100 - Math.abs(r) * 4));

        const sp = spineFaceRefs.current[v];
        const cv = coverFaceRefs.current[v];
        if (sp) sp.style.setProperty('--shade', (o * 0.55).toFixed(3));
        if (cv) cv.style.setProperty('--shade', ((1 - o) * 0.5).toFixed(3));
      }

      // 5. Play ring scale & position anchored to active cover's lower-left corner
      const ring = playRingRef.current;
      if (ring) {
        const ringScale = st.isOpen ? 0 : smoothstep(Math.max(0, 1 - Math.abs(st.T - st.s) * 3));
        ring.style.left = `${vw / 2 - 0.5 * d - 6}px`;
        ring.style.top = `${shelfCenterY + 0.36 * H}px`;
        ring.style.transform = `translate(-50%, -50%) scale(${ringScale})`;
        ring.style.pointerEvents = ringScale > 0.4 ? 'auto' : 'none';
      }

      // 6. Custom ring cursor
      const cur = cursorRef.current;
      if (cur) {
        const cEase = reduced ? 1 : 1 - Math.exp(-16 * dt);
        st.cx += (st.mx - st.cx) * cEase;
        st.cy += (st.my - st.cy) * cEase;
        cur.style.transform = `translate3d(${st.cx}px, ${st.cy}px, 0)`;

        if (st.isOpen) {
          cur.classList.remove('open', 'spine', 'btn');
        } else if (st.onCover) {
          cur.classList.add('open');
          cur.classList.remove('spine', 'btn');
        } else if (st.overBtn) {
          cur.classList.add('btn');
          cur.classList.remove('open', 'spine');
        } else if (st.hover !== -1) {
          cur.classList.add('spine');
          cur.classList.remove('open', 'btn');
        } else {
          cur.classList.remove('open', 'spine', 'btn');
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [swapMaskLine]);

  // Global pointer tracking, wheel & keyboard inputs while on the shelf
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      stateRef.current.mx = e.clientX;
      stateRef.current.my = e.clientY;
      const target = e.target as HTMLElement | null;
      const inShelf = Boolean(target?.closest('.shelf-stage-wrap'));
      const inLibrary = Boolean(target?.closest('[aria-label="Manage Library"]'));
      stateRef.current.overBtn =
        inLibrary || (!inShelf && Boolean(target?.closest('button, a')));
    };

    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[aria-label="Manage Library"]')) return;
      const st = stateRef.current;
      if (st.isOpen) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 1) return;
      e.preventDefault();
      st.T += (delta / (st.ws + st.gap)) * 0.5;
      if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = window.setTimeout(() => {
        st.T = Math.round(st.T);
      }, 160);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[aria-label="Manage Library"]'))
      ) {
        return;
      }
      const st = stateRef.current;
      if (st.isOpen) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        st.T = Math.round(st.T) - 1;
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        st.T = Math.round(st.T) + 1;
      } else if (e.key === 'Enter' && (document.activeElement === document.body || !document.activeElement)) {
        e.preventDefault();
        triggerOpenActive();
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current);
    };
  }, [triggerOpenActive]);

  // Shelf drag handlers
  const handleShelfPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const st = stateRef.current;
    if (st.isOpen) return;
    st.dragging = true;
    st.dragStartX = e.clientX;
    st.dragT0 = st.T;
    st.dragMoved = false;
  };

  const handleShelfPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const st = stateRef.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.dragStartX;
    if (Math.abs(dx) > 5) {
      st.dragMoved = true;
    }
    if (st.dragMoved) {
      st.T = st.dragT0 - dx / (st.ws + st.gap);
    }
  };

  const handleShelfPointerUp = () => {
    const st = stateRef.current;
    if (!st.dragging) return;
    st.dragging = false;
    if (st.dragMoved) {
      st.T = Math.round(st.T);
    }
  };

  const handleTapeClick = (v: number) => {
    const st = stateRef.current;
    if (st.dragMoved) {
      st.dragMoved = false;
      return;
    }
    let r = mod(v - st.s, TOTAL);
    if (r > TOTAL / 2) r -= TOTAL;
    if (Math.abs(r) < 0.5) {
      triggerOpenActive();
    } else {
      st.T = Math.round(st.T + r);
    }
  };

  const activeBook = ALBUM_BOOKS[activeFilm];

  return (
    <div
      className={`fixed inset-0 overflow-hidden bg-[var(--paper)] text-[var(--shelf-ink)] ${
        isFinePointer && !isDetailOpen ? 'hero-cursor-active' : ''
      }`}
    >
      {/* Hidden probe to resolve CSS --H into pixels */}
      <div
        ref={probeRef}
        aria-hidden="true"
        className="fixed left-[-9999px] top-0 w-px pointer-events-none"
        style={{ height: 'var(--H)' }}
      />

      {/* 1. Top bar */}
      <header className="fixed inset-x-0 top-0 z-30 h-[84px] max-md:h-[64px] px-[32px] max-md:px-[16px] grid grid-cols-[1fr_auto_1fr] items-center">
        <div className="flex justify-start">
          <button
            type="button"
            onClick={() =>
              onOpenAlbum(ALBUM_BOOKS[7], getActiveCoverRect())
            }
            className="lbl lbl-box bg-transparent text-[var(--shelf-ink)] hover:bg-[var(--shelf-ink)] hover:text-white transition-colors"
          >
            WALL / 壁
          </button>
        </div>

        <div className="flex flex-col items-center gap-[5px] text-[var(--cobalt)]">
          <span className="font-hero-logo font-bold text-[22px] max-md:text-[17px] leading-none tracking-[0.04em] whitespace-nowrap">
            संगीत·संग्रह
          </span>
          <span
            className="font-hero-sans font-semibold text-[9px] max-md:text-[7.5px] leading-none tracking-[0.34em] uppercase whitespace-nowrap"
            style={{ paddingLeft: '0.34em' }}
          >
            RECORD WALL
          </span>
        </div>

        <div className="flex items-center justify-end gap-[14px]">
          <span className="lbl text-[var(--shelf-ink)] whitespace-nowrap max-lg:hidden">
            {totalSongs} {totalSongs === 1 ? 'SONG' : 'SONGS'} · {totalAlbums} {totalAlbums === 1 ? 'ALBUM' : 'ALBUMS'}
          </span>
          {onOpenLibrary && (
            <button
              type="button"
              onClick={onOpenLibrary}
              className={`lbl lbl-box whitespace-nowrap transition-colors ${
                isSignedIn
                  ? 'bg-[var(--cobalt)] border-[var(--cobalt)] text-white hover:bg-[var(--shelf-ink)] hover:border-[var(--shelf-ink)]'
                  : 'bg-transparent text-[var(--shelf-ink)] hover:bg-[var(--shelf-ink)] hover:text-white'
              }`}
            >
              {isSignedIn ? 'LIBRARY' : 'LOGIN'}
            </button>
          )}
        </div>
      </header>

      {/* 2. Album Category Tabs */}
      <nav
        aria-label="Album categories"
        className="fixed left-1/2 -translate-x-1/2 z-30 flex items-center"
        style={{ top: 'calc(50% - var(--H) / 2 - 86px)' }}
      >
        <div className="relative inline-flex items-center">
          {/* Sliding cobalt indicator behind active tab */}
          <span
            ref={tabIndicatorRef}
            aria-hidden="true"
            className="absolute left-0 top-0 h-[23px] bg-[var(--cobalt)] pointer-events-none"
            style={{
              transition:
                'width 0.6s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1)',
            }}
          />
          {SHELF_TABS.map((tab, idx) => {
            const isActive = activeBook.tab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabBtnRefs.current[idx] = el;
                }}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleTabClick(tab.id)}
                className={`lbl relative z-10 h-[23px] px-[11px] max-md:px-[7px] border border-[var(--rule)] bg-transparent whitespace-nowrap ${
                  idx > 0 ? '-ml-px' : ''
                } ${isActive ? 'text-white' : 'text-[var(--shelf-ink)]'}`}
                style={{ transition: 'color 0.45s cubic-bezier(0.2, 0.8, 0.2, 1)' }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* 3. Endless 3D Album Shelf Stage */}
      <section
        ref={stageWrapRef}
        aria-label="Album shelf"
        className="shelf-stage-wrap fixed left-0 right-0 z-20"
        style={{
          top: 'calc(50% - var(--H) / 2 - 40px)',
          height: 'calc(var(--H) + 80px)',
        }}
        onPointerDown={handleShelfPointerDown}
        onPointerMove={handleShelfPointerMove}
        onPointerUp={handleShelfPointerUp}
        onPointerCancel={handleShelfPointerUp}
        onPointerLeave={handleShelfPointerUp}
      >
        <div ref={stageRef} className="shelf-stage">
          {Array.from({ length: TOTAL }).map((_, v) => {
            const bookIdx = v % COUNT;
            const book = ALBUM_BOOKS[bookIdx];
            const styles = cropStyles[bookIdx];
            return (
              <div
                key={v}
                ref={(el) => {
                  tapeRefs.current[v] = el;
                }}
                role="button"
                tabIndex={-1}
                aria-label={`${book.title} — ${book.meta}`}
                className="tape"
                onPointerEnter={() => {
                  stateRef.current.hover = v;
                }}
                onPointerLeave={() => {
                  if (stateRef.current.hover === v) {
                    stateRef.current.hover = -1;
                  }
                }}
                onClick={() => handleTapeClick(v)}
              >
                <div
                  ref={(el) => {
                    spineFaceRefs.current[v] = el;
                  }}
                  className="tape-face tape-sp"
                  style={styles.spine}
                />
                <div
                  ref={(el) => {
                    coverFaceRefs.current[v] = el;
                  }}
                  className="tape-face tape-cv"
                  style={styles.cover}
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Cobalt Play Ring */}
      <button
        ref={playRingRef}
        type="button"
        aria-label={`Open ${activeBook.title}`}
        onClick={triggerOpenActive}
        className="fixed z-30 w-[42px] h-[42px] rounded-full border border-[var(--cobalt)] text-[var(--cobalt)] flex items-center justify-center"
        style={{
          background: 'rgba(237, 235, 230, 0.75)',
        }}
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="currentColor"
          aria-hidden="true"
          style={{ marginLeft: '2px' }}
        >
          <path d="M2 1.2L10.4 6L2 10.8V1.2Z" />
        </svg>
      </button>

      {/* 5. Masked Caption */}
      <div
        aria-live="polite"
        className="fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-[9px] pointer-events-none text-center"
        style={{ top: 'calc(50% + var(--H) / 2 + 30px)' }}
      >
        <div
          ref={titleMaskRef}
          className="relative overflow-hidden font-hero-serif text-[31px] max-md:text-[24px] leading-[1.12] tracking-[-0.01em] text-[var(--shelf-ink)]"
          style={{ width: 'min(92vw, 760px)', minHeight: '1.15em' }}
        />
        <div
          ref={subtitleMaskRef}
          className="relative overflow-hidden lbl font-medium text-[var(--cobalt)]"
          style={{ width: 'min(92vw, 760px)', minHeight: '1.2em' }}
        />
        <div
          ref={metaMaskRef}
          className="relative overflow-hidden font-hero-sans font-medium text-[11px] leading-[1.2] tracking-[0.08em] text-[var(--shelf-ink)]"
          style={{ width: 'min(92vw, 760px)', minHeight: '1.25em' }}
        />
      </div>

      {/* 6. Previous / Next Arrows */}
      <button
        type="button"
        aria-label="Previous album"
        onClick={() => {
          stateRef.current.T = Math.round(stateRef.current.T) - 1;
        }}
        className="fixed z-30 left-[20px] max-md:left-[6px] w-[44px] h-[44px] flex items-center justify-center bg-transparent border-0 text-[var(--shelf-ink)]"
        style={{ top: 'calc(50% + var(--H) / 2 + 40px)' }}
      >
        <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
          <path d="M5 1L1 5L5 9" />
          <line x1="1" y1="5" x2="17" y2="5" />
        </svg>
      </button>

      <button
        type="button"
        aria-label="Next album"
        onClick={() => {
          stateRef.current.T = Math.round(stateRef.current.T) + 1;
        }}
        className="fixed z-30 right-[20px] max-md:right-[6px] w-[44px] h-[44px] flex items-center justify-center bg-transparent border-0 text-[var(--shelf-ink)]"
        style={{ top: 'calc(50% + var(--H) / 2 + 40px)' }}
      >
        <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
          <path d="M13 1L17 5L13 9" />
          <line x1="17" y1="5" x2="1" y2="5" />
        </svg>
      </button>

      {/* 7. Footer */}
      <footer
        className={`fixed inset-x-0 bottom-[26px] max-md:bottom-[18px] z-30 px-[32px] max-md:px-[16px] flex items-center justify-between pointer-events-none ${
          hasBottomPlayer ? 'max-lg:opacity-0' : ''
        }`}
      >
        <span className="lbl text-[var(--shelf-ink)]">SELECT ANY ALBUM TO OPEN RECORD WALL</span>
        <span className="lbl text-[var(--shelf-ink)] pointer-events-auto">
          <button
            type="button"
            onClick={() => handleTabClick('LOVER')}
            className="bg-transparent border-0 p-0 lbl text-[var(--shelf-ink)] hover:text-[var(--cobalt)] transition-colors"
          >
            LOVER
          </button>
          <span className="mx-[6px] opacity-50">/</span>
          <button
            type="button"
            onClick={() => handleTabClick('SECOND')}
            className="bg-transparent border-0 p-0 lbl text-[var(--shelf-ink)] hover:text-[var(--cobalt)] transition-colors"
          >
            SECOND
          </button>
        </span>
      </footer>

      {/* Paper Grain Overlay (above shelf & caption, below Record Wall dialog) */}
      <div className="paper-grain" aria-hidden="true" />

      {/* 8. Custom Ring Cursor (fine pointers only) */}
      {isFinePointer && !isDetailOpen && (
        <div ref={cursorRef} className="hero-cursor" aria-hidden="true">
          <span className="hero-cursor-ring" />
          <span className="hero-cursor-dot" />
          <span className="hero-cursor-label">
            <span>OPEN</span>
            <span>開く</span>
          </span>
        </div>
      )}
    </div>
  );
}
