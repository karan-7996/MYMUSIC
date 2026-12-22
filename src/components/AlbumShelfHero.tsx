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
  BOOK_SPRITE_IDS,
  SHEETS,
  getCropStyle,
  type AlbumBook,
} from '../data/albums';
import { SHELF_RECORDS } from '../data/records';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitch } from './LanguageSwitch';

function smoothstep(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function B(r: number): number {
  if (r <= -1) return -0.5;
  if (r >= 1) return 0.5;
  return (r + Math.sin(Math.PI * r) / Math.PI) / 2;
}

function getReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface AlbumShelfHeroProps {
  albums?: AlbumBook[];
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
  albums = ALBUM_BOOKS,
  isDetailOpen,
  hasBottomPlayer = false,
  totalSongs = SHELF_RECORDS.length,
  totalAlbums = albums.length,
  isSignedIn = false,
  onOpenLibrary,
  onOpenAlbum,
  getActiveCoverRectRef,
}: AlbumShelfHeroProps) {
  const { t } = useLanguage();
  const count = albums.length;
  const [activeFilm, setActiveFilm] = useState(0);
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

  const albumsRef = useRef(albums);
  albumsRef.current = albums;

  // Motion engine refs (single rAF loop)
  const stateRef = useRef({
    s: 0,
    T: 0,
    hover: -1,
    active: 0,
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
    lifts: new Map<number, number>(),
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

  // Clamp active index cleanly when albums are added or deleted
  useEffect(() => {
    const maxIdx = Math.max(0, count - 1);
    const st = stateRef.current;
    if (st.T > maxIdx) st.T = maxIdx;
    if (st.s > maxIdx) st.s = maxIdx;
    if (st.active > maxIdx) {
      st.active = maxIdx;
      setActiveFilm(maxIdx);
    }
  }, [count]);

  // Preload all four sprite sheets once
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

  // Precompute background crop styles for the real albums only
  const cropStyles = useMemo(
    () =>
      albums.map((b, idx) => {
        const sprite = b.spriteId || BOOK_SPRITE_IDS[idx % BOOK_SPRITE_IDS.length];
        return {
          spine: getCropStyle(`spine-${sprite}`),
          cover: getCropStyle(`cover-${sprite}`),
        };
      }),
    [albums],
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
    const list = albumsRef.current;
    if (list.length === 0) return null;
    const st = stateRef.current;
    const bestV = Math.max(0, Math.min(list.length - 1, Math.round(st.s)));
    const face = coverFaceRefs.current[bestV];
    return face ? face.getBoundingClientRect() : null;
  }, []);

  useEffect(() => {
    if (getActiveCoverRectRef) {
      getActiveCoverRectRef.current = getActiveCoverRect;
    }
  }, [getActiveCoverRectRef, getActiveCoverRect]);

  // Masked caption swap via Web Animations API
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

  const safeActiveIdx = Math.max(0, Math.min(Math.max(0, count - 1), activeFilm));
  const activeBook = albums[safeActiveIdx] ?? null;

  // Keep caption text synced whenever the active album or its song counts change
  useLayoutEffect(() => {
    if (!activeBook) {
      swapMaskLine(titleMaskRef.current, t.noAlbumsYet, 1);
      swapMaskLine(subtitleMaskRef.current, t.emptyAlbumMeta, 1);
      swapMaskLine(metaMaskRef.current, '', 1);
      return;
    }
    swapMaskLine(titleMaskRef.current, activeBook.title, 1);
    swapMaskLine(subtitleMaskRef.current, activeBook.subtitle, 1);
    swapMaskLine(metaMaskRef.current, activeBook.meta, 1);
  }, [activeBook?.id, activeBook?.title, activeBook?.subtitle, activeBook?.meta, swapMaskLine, t]);

  // Slide cobalt indicator behind active album tab
  useLayoutEffect(() => {
    const sync = () => {
      const btn = tabBtnRefs.current[safeActiveIdx];
      const indicator = tabIndicatorRef.current;
      if (!btn || !indicator) {
        if (indicator) {
          indicator.style.width = '0px';
        }
        return;
      }
      indicator.style.width = `${btn.offsetWidth}px`;
      indicator.style.transform = `translateX(${btn.offsetLeft}px)`;
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [safeActiveIdx, albums]);

  // Trigger opening the active album into the Record Wall
  const triggerOpenActive = useCallback(() => {
    const st = stateRef.current;
    const list = albumsRef.current;
    if (st.isOpen || list.length === 0) return;
    const clamped = Math.max(0, Math.min(list.length - 1, Math.round(st.T)));
    st.T = clamped;
    const book = list[clamped];
    const rect = getActiveCoverRect();
    onOpenAlbumRef.current(book, rect);
  }, [getActiveCoverRect]);

  const handleOpenAllWall = useCallback(() => {
    onOpenAlbumRef.current(
      {
        id: '__all__',
        spriteId: BOOK_SPRITE_IDS[0],
        title: t.all,
        subtitle: `${totalSongs} ${totalSongs === 1 ? t.songSingular : t.songPlural}`,
        meta: '',
        wallCategory: 'All',
      },
      getActiveCoverRect(),
    );
  }, [getActiveCoverRect, totalSongs, t]);

  const handleTabClick = (idx: number) => {
    const list = albumsRef.current;
    if (list.length === 0) return;
    stateRef.current.T = Math.max(0, Math.min(list.length - 1, idx));
  };

  // Single 60fps requestAnimationFrame loop driving finite centered 3D shelf physics
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const reduced = getReducedMotion();
      const st = stateRef.current;
      const list = albumsRef.current;
      const n = list.length;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const shelfCenterY = vh / 2;

      // Clamp target within real albums range
      const maxIdx = Math.max(0, n - 1);
      if (!st.dragging) {
        st.T = Math.max(0, Math.min(maxIdx, st.T));
      } else {
        st.T = Math.max(-0.35, Math.min(maxIdx + 0.35, st.T));
      }

      // 1. Scroll spring
      const k = reduced ? 1 : 1 - Math.exp(-(st.dragging ? 18 : 5.6) * dt);
      const diff = st.T - st.s;
      if (Math.abs(diff) < 0.0001) {
        st.s = st.T;
      } else {
        st.s += diff * k;
      }

      // 2. Active film sync
      if (n > 0) {
        const newActive = Math.max(0, Math.min(maxIdx, Math.round(st.s)));
        if (newActive !== st.active) {
          st.active = newActive;
          setActiveFilm(newActive);
        }
      }

      // 3. Cover mouse-hover detection & tilt smoothing
      const onCoverNow =
        !st.isOpen &&
        n > 0 &&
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

      // 4. Update EXACTLY N real 3D albums (no ghost duplicates)
      const { H, ws, d, gap } = st;
      const spreadExtra = d - ws + 1.6 * gap;
      const liftEase = reduced ? 1 : 1 - Math.exp(-12 * dt);

      for (let v = 0; v < n; v++) {
        const el = tapeRefs.current[v];
        if (!el) continue;

        const r = v - st.s;
        const x = r * (ws + gap) + spreadExtra * B(r);
        if (Math.abs(x) > vw / 2 + 1.5 * d) {
          el.style.visibility = 'hidden';
          continue;
        }
        el.style.visibility = 'visible';

        const o = smoothstep(Math.max(0, 1 - Math.abs(r)));
        const wantLift = st.hover === v && Math.abs(r) > 0.5 ? 1 : 0;
        const prevLift = st.lifts.get(v) ?? 0;
        const lift = prevLift + (wantLift - prevLift) * liftEase;
        st.lifts.set(v, lift);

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
        const ringScale =
          st.isOpen || n === 0 ? 0 : smoothstep(Math.max(0, 1 - Math.abs(st.T - st.s) * 3));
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
  }, []);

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
      const maxIdx = Math.max(0, albumsRef.current.length - 1);
      if (st.isOpen || maxIdx === 0) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 1) return;
      e.preventDefault();
      st.T = Math.max(0, Math.min(maxIdx, st.T + (delta / (st.ws + st.gap)) * 0.5));
      if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = window.setTimeout(() => {
        st.T = Math.max(0, Math.min(maxIdx, Math.round(st.T)));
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
      const maxIdx = Math.max(0, albumsRef.current.length - 1);
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        st.T = Math.max(0, Math.round(st.T) - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        st.T = Math.min(maxIdx, Math.round(st.T) + 1);
      } else if (
        e.key === 'Enter' &&
        (document.activeElement === document.body || !document.activeElement)
      ) {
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
    if (st.isOpen || albumsRef.current.length <= 1) return;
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
      const maxIdx = Math.max(0, albumsRef.current.length - 1);
      st.T = Math.max(-0.35, Math.min(maxIdx + 0.35, st.dragT0 - dx / (st.ws + st.gap)));
    }
  };

  const handleShelfPointerUp = () => {
    const st = stateRef.current;
    if (!st.dragging) return;
    st.dragging = false;
    if (st.dragMoved) {
      const maxIdx = Math.max(0, albumsRef.current.length - 1);
      st.T = Math.max(0, Math.min(maxIdx, Math.round(st.T)));
    }
  };

  const handleTapeClick = (v: number) => {
    const st = stateRef.current;
    if (st.dragMoved) {
      st.dragMoved = false;
      return;
    }
    if (Math.abs(v - st.s) < 0.5) {
      triggerOpenActive();
    } else {
      st.T = v;
    }
  };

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
            onClick={handleOpenAllWall}
            className="lbl lbl-box bg-transparent text-[var(--shelf-ink)] hover:bg-[var(--shelf-ink)] hover:text-white transition-colors"
          >
            {t.wall}
          </button>
        </div>

        <div className="flex flex-col items-center gap-[5px] text-[var(--cobalt)]">
          <span className="font-hero-logo font-bold text-[22px] max-md:text-[17px] leading-none tracking-[0.04em] whitespace-nowrap">
            {t.brandTitle}
          </span>
          <span
            className="font-hero-sans font-semibold text-[9px] max-md:text-[7.5px] leading-none tracking-[0.34em] uppercase whitespace-nowrap"
            style={{ paddingLeft: '0.34em' }}
          >
            {t.brandSubtitle}
          </span>
        </div>

        <div className="flex items-center justify-end gap-[14px]">
          <span className="lbl text-[var(--shelf-ink)] whitespace-nowrap max-lg:hidden">
            {totalSongs} {totalSongs === 1 ? t.songSingular : t.songPlural} · {totalAlbums}{' '}
            {totalAlbums === 1 ? t.albumSingular : t.albumPlural}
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
              {isSignedIn ? t.library : t.login}
            </button>
          )}
        </div>
      </header>

      {/* 2. Real Album Tabs (only as many as actually exist) */}
      {count > 0 && (
        <nav
          aria-label="Albums"
          className="fixed left-1/2 -translate-x-1/2 z-30 flex items-center max-w-[92vw] overflow-x-auto"
          style={{ top: 'calc(50% - var(--H) / 2 - 86px)' }}
        >
          <div className="relative inline-flex items-center">
            <span
              ref={tabIndicatorRef}
              aria-hidden="true"
              className="absolute left-0 top-0 h-[23px] bg-[var(--cobalt)] pointer-events-none"
              style={{
                transition:
                  'width 0.6s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1)',
              }}
            />
            {albums.map((album, idx) => {
              const isActive = idx === safeActiveIdx;
              return (
                <button
                  key={album.id}
                  ref={(el) => {
                    tabBtnRefs.current[idx] = el;
                  }}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleTabClick(idx)}
                  className={`lbl relative z-10 h-[23px] px-[12px] max-md:px-[8px] border border-[var(--rule)] bg-transparent whitespace-nowrap ${
                    idx > 0 ? '-ml-px' : ''
                  } ${isActive ? 'text-white' : 'text-[var(--shelf-ink)]'}`}
                  style={{ transition: 'color 0.45s cubic-bezier(0.2, 0.8, 0.2, 1)' }}
                >
                  {album.title}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* 3. Finite 3D Album Shelf Stage (exact count of real albums) */}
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
        {count === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-center px-6">
            <p className="lbl text-[var(--shelf-ink)]/60">{t.noAlbumsYet}</p>
            {onOpenLibrary && (
              <button
                type="button"
                onClick={onOpenLibrary}
                className="lbl lbl-box bg-[var(--cobalt)] border-[var(--cobalt)] text-white hover:bg-[var(--shelf-ink)] hover:border-[var(--shelf-ink)] transition-colors"
              >
                {t.createAlbum}
              </button>
            )}
          </div>
        ) : (
          <div ref={stageRef} className="shelf-stage">
            {albums.map((book, v) => {
              const styles = cropStyles[v];
              return (
                <div
                  key={book.id}
                  ref={(el) => {
                    tapeRefs.current[v] = el;
                  }}
                  role="button"
                  tabIndex={-1}
                  aria-label={`${book.title} — ${book.subtitle}`}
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
        )}
      </section>

      {/* 4. Cobalt Play Ring */}
      {count > 0 && (
        <button
          ref={playRingRef}
          type="button"
          aria-label={`Open ${activeBook?.title ?? 'album'}`}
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
      )}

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

      {/* 6. Previous / Next Arrows (only when >1 album exists) */}
      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous album"
            disabled={safeActiveIdx <= 0}
            onClick={() => {
              stateRef.current.T = Math.max(0, Math.round(stateRef.current.T) - 1);
            }}
            className="fixed z-30 left-[20px] max-md:left-[6px] w-[44px] h-[44px] flex items-center justify-center bg-transparent border-0 text-[var(--shelf-ink)] disabled:opacity-25 transition-opacity"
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
            disabled={safeActiveIdx >= count - 1}
            onClick={() => {
              stateRef.current.T = Math.min(count - 1, Math.round(stateRef.current.T) + 1);
            }}
            className="fixed z-30 right-[20px] max-md:right-[6px] w-[44px] h-[44px] flex items-center justify-center bg-transparent border-0 text-[var(--shelf-ink)] disabled:opacity-25 transition-opacity"
            style={{ top: 'calc(50% + var(--H) / 2 + 40px)' }}
          >
            <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
              <path d="M13 1L17 5L13 9" />
              <line x1="17" y1="5" x2="1" y2="5" />
            </svg>
          </button>
        </>
      )}

      {/* 7. Clean Footer */}
      <footer
        className={`fixed inset-x-0 bottom-[26px] max-md:bottom-[18px] z-30 px-[32px] max-md:px-[16px] flex items-center justify-between pointer-events-none ${
          hasBottomPlayer ? 'max-lg:opacity-0' : ''
        }`}
      >
        <span className="lbl text-[var(--shelf-ink)]">{t.selectAlbumToOpen}</span>
        <div className="flex items-center gap-[12px] pointer-events-auto">
          <LanguageSwitch compact />
          {count > 0 && (
            <span className="lbl text-[var(--shelf-ink)]">
              {safeActiveIdx + 1} / {count}
            </span>
          )}
        </div>
      </footer>

      {/* Paper Grain Overlay */}
      <div className="paper-grain" aria-hidden="true" />

      {/* 8. Custom Ring Cursor */}
      {isFinePointer && !isDetailOpen && (
        <div ref={cursorRef} className="hero-cursor" aria-hidden="true">
          <span className="hero-cursor-ring" />
          <span className="hero-cursor-dot" />
          <span className="hero-cursor-label">
            <span>{t.open}</span>
          </span>
        </div>
      )}
    </div>
  );
}
