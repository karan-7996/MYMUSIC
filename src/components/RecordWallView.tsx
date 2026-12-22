import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { Heart } from 'lucide-react';
import {
  AVATAR_URL,
  ROOM_PHOTO_URL,
  type AlbumRecord,
  type RecordCategory,
} from '../data/records';
import { CoverArt } from './CoverArt';
import { UserAvatar } from './UserAvatar';
import { useLanguage } from '../context/LanguageContext';

const CANVAS_W = 1600;
const CANVAS_H = 893;

const WALL_BASE_LEFT = 240;
const WALL_BASE_RIGHT = 1265;
const WALL_TOP = 62;
const WALL_BOTTOM = 640;

const LEDGE_BASE_LEFT = 420;
const LEDGE_BASE_RIGHT = 1226;
const SPINE_FOOT_Y = 669;
const SPINE_W = 24;
const SPINE_GAP = 4;
const SPINE_STEP = SPINE_W + SPINE_GAP;

const SLEEVE_SIZE = 260;
const SLEEVE_TOP = 143;
const SLEEVE_CENTER_OFFSET_X = -30;
const VINYL_SIZE = 236;
const VINYL_SLIDE_X = 128;

const COVER_SIZE = 120;
const COVER_GAP = 9;
const COVER_FOCUS_EXTRA = 22;
const COVER_STEP = COVER_SIZE + COVER_GAP;

type StagePhase = 'idle' | 'unfolding' | 'open' | 'returning';

interface SceneMetrics {
  scale: number;
  wallLeft: number;
  wallTop: number;
  wallWidth: number;
  wallHeight: number;
  visibleCount: number;
  isCompact: boolean;
  stageScale: number;
}

function computeMetrics(vw: number, vh: number): SceneMetrics {
  const scale = Math.max(vw / CANVAS_W, vh / CANVAS_H);
  const visW = vw / scale;
  const visLeft = (CANVAS_W - visW) / 2;
  const visRight = (CANVAS_W + visW) / 2;

  const wallLeft = Math.max(WALL_BASE_LEFT, visLeft + 8);
  const wallRight = Math.min(WALL_BASE_RIGHT, visRight - 8);
  const wallWidth = Math.max(200, wallRight - wallLeft);
  const wallHeight = WALL_BOTTOM - WALL_TOP;

  const ledgeLeft = Math.max(LEDGE_BASE_LEFT, visLeft + 8);
  const ledgeRight = Math.min(LEDGE_BASE_RIGHT, visRight - 8);
  const visLedgeW = Math.max(SPINE_W, ledgeRight - ledgeLeft);

  const visibleCount = Math.max(
    1,
    Math.min(44, Math.floor((visLedgeW + SPINE_GAP) / SPINE_STEP)),
  );

  const isCompact = wallWidth < 700;
  const stageScale = wallWidth < 560 ? Math.max(0.56, (wallWidth - 28) / 510) : 1;

  return {
    scale,
    wallLeft,
    wallTop: WALL_TOP,
    wallWidth,
    wallHeight,
    visibleCount,
    isCompact,
    stageScale,
  };
}

function formatClock(now: Date): { time: string; date: string } {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const weekday = now.toLocaleDateString('en-GB', { weekday: 'long' });
  const day = now.getDate();
  const month = now.toLocaleDateString('en-GB', { month: 'long' });
  return {
    time: `${hh}:${mm}`,
    date: `${weekday} ${day} ${month}`,
  };
}

function getReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function CloudSunIcon() {
  return (
    <svg width="24" height="20" viewBox="0 0 24 20" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="15.5" cy="7" r="3" />
      <line x1="15.5" y1="1.6" x2="15.5" y2="2.6" />
      <line x1="20.1" y1="4.2" x2="19.3" y2="4.9" />
      <line x1="21.1" y1="8.4" x2="20" y2="8.2" />
      <path d="M6.2 16.8h8.8a3.1 3.1 0 0 0 .5-6.15 4.4 4.4 0 0 0-8.4-1.05A3.4 3.4 0 0 0 6.2 16.8Z" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 7.5a5 5 0 0 0-10 0c0 5-2 6.5-2 6.5h14s-2-1.5-2-6.5Z" />
      <path d="M8.5 16.6a1.7 1.7 0 0 0 3 0" />
    </svg>
  );
}

interface RecordWallViewProps {
  records: AlbumRecord[];
  categories: string[];
  initialCategory: 'All' | RecordCategory;
  openKey: number;
  isActive: boolean;
  nowPlaying: AlbumRecord | null;
  isPlaying: boolean;
  isSignedIn: boolean;
  userName?: string | null;
  userEmail?: string | null;
  userPhoto?: string | null;
  onPlayRecord: (rec: AlbumRecord) => void;
  onTogglePlayRecord: (rec: AlbumRecord) => void;
  onToggleLike?: (songId: string) => void;
  onOpenLibrary: () => void;
  onBack: () => void;
}

export function RecordWallView({
  records,
  categories,
  initialCategory,
  openKey,
  isActive,
  nowPlaying,
  isPlaying,
  isSignedIn,
  userName,
  userEmail,
  userPhoto,
  onPlayRecord,
  onTogglePlayRecord,
  onToggleLike,
  onOpenLibrary,
  onBack,
}: RecordWallViewProps) {
  const { t } = useLanguage();
  const [metrics, setMetrics] = useState<SceneMetrics>(() =>
    computeMetrics(
      typeof window !== 'undefined' ? window.innerWidth : CANVAS_W,
      typeof window !== 'undefined' ? window.innerHeight : CANVAS_H,
    ),
  );
  const [clock, setClock] = useState(() => formatClock(new Date()));
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [activeCategory, setActiveCategory] = useState<'All' | RecordCategory>(initialCategory);
  const [focusIndex, setFocusIndex] = useState(0);
  const [dragPx, setDragPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [pulledIdx, setPulledIdx] = useState<number | null>(null);
  const [stagePhase, setStagePhase] = useState<StagePhase>('idle');
  const [animNonce, setAnimNonce] = useState(0);

  const [bellOpen, setBellOpen] = useState(false);
  const [logoutNotice, setLogoutNotice] = useState(false);

  const sleeveRef = useRef<HTMLButtonElement | null>(null);
  const phaseTimerRef = useRef<number | null>(null);
  const returnTimerRef = useRef<number | null>(null);
  const wheelLockRef = useRef(0);
  const dragStartRef = useRef<{ x: number; moved: boolean } | null>(null);
  const justDraggedRef = useRef(false);
  const activeAnimRef = useRef<Animation | null>(null);
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;

  const clearTimers = () => {
    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }
    if (returnTimerRef.current !== null) {
      window.clearTimeout(returnTimerRef.current);
      returnTimerRef.current = null;
    }
  };

  // Sync category when a book opens the Record Wall — do NOT stop currently playing audio
  useEffect(() => {
    clearTimers();
    setPulledIdx(null);
    setStagePhase('idle');
    const resolvedCategory =
      initialCategory === 'All' || categories.includes(initialCategory)
        ? initialCategory
        : 'All';
    setActiveCategory(resolvedCategory);
    const list =
      resolvedCategory === 'All'
        ? records
        : records.filter((r) => r.category === resolvedCategory);
    setFocusIndex(Math.floor(list.length / 2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCategory, openKey]);

  // Keep activeCategory valid if an empty album gets deleted while viewing
  useEffect(() => {
    if (activeCategory !== 'All' && !categories.includes(activeCategory)) {
      setActiveCategory('All');
      setPulledIdx(null);
      setStagePhase('idle');
      setFocusIndex(0);
    }
  }, [categories, activeCategory]);

  // Clear pending sleeve timers when hidden (audio keeps playing continuously!)
  useEffect(() => {
    if (!isActive) {
      clearTimers();
    }
  }, [isActive]);

  const filteredRecords = useMemo(
    () =>
      activeCategory === 'All'
        ? records
        : records.filter((rec) => rec.category === activeCategory),
    [activeCategory, records],
  );
  const filteredRecordsRef = useRef(filteredRecords);
  filteredRecordsRef.current = filteredRecords;

  const activeLedgeStartX = useMemo(() => {
    const count = Math.min(metrics.visibleCount, filteredRecords.length);
    const totalW = count * SPINE_W + Math.max(0, count - 1) * SPINE_GAP;
    return LEDGE_BASE_LEFT + (LEDGE_BASE_RIGHT - LEDGE_BASE_LEFT - totalW) / 2;
  }, [metrics.visibleCount, filteredRecords.length]);
  const activeLedgeStartXRef = useRef(activeLedgeStartX);
  activeLedgeStartXRef.current = activeLedgeStartX;

  useEffect(() => {
    const update = () => setMetrics(computeMetrics(window.innerWidth, window.innerHeight));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatClock(new Date())), 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      activeAnimRef.current?.cancel();
    };
  }, []);

  const getSpineDelta = useCallback((idx: number) => {
    const m = metricsRef.current;
    const list = filteredRecordsRef.current;
    const rec = list[idx];
    if (!rec) return { dx: 0, dy: 200, sx: 0.1, sy: 0.4, tilt: 0 };

    const visCount = Math.min(m.visibleCount, list.length);
    const startIdx = Math.floor((list.length - visCount) / 2);
    const relIdx = idx - startIdx;

    const spineCenterCanvasX = activeLedgeStartXRef.current + relIdx * SPINE_STEP + SPINE_W / 2;
    const spineCenterCanvasY = SPINE_FOOT_Y - rec.spineHeight / 2;

    const stageOriginX = m.wallLeft + m.wallWidth / 2;
    const stageOriginY = m.wallTop + SLEEVE_TOP + SLEEVE_SIZE / 2;
    const sleeveOffsetX = m.stageScale === 1 ? SLEEVE_CENTER_OFFSET_X : -64;
    const sleeveCenterCanvasX = stageOriginX + sleeveOffsetX * m.stageScale;
    const sleeveCenterCanvasY = stageOriginY;

    const dx = (spineCenterCanvasX - sleeveCenterCanvasX) / m.stageScale;
    const dy = (spineCenterCanvasY - sleeveCenterCanvasY) / m.stageScale;
    const sx = SPINE_W / (SLEEVE_SIZE * m.stageScale);
    const sy = rec.spineHeight / (SLEEVE_SIZE * m.stageScale);

    return { dx, dy, sx, sy, tilt: rec.tilt };
  }, []);

  // Pull a record sleeve out — keep currently playing audio running unless nothing is loaded yet
  const pullRecord = useCallback((idx: number) => {
    const list = filteredRecordsRef.current;
    const clamped = Math.max(0, Math.min(list.length - 1, idx));
    clearTimers();
    setBellOpen(false);
    setLogoutNotice(false);
    setFocusIndex(clamped);
    setPulledIdx(clamped);
    setStagePhase('unfolding');
    setAnimNonce((n) => n + 1);
  }, []);

  // Put the sleeve back — keep audio playing continuously in the bottom bar!
  const putBack = useCallback(() => {
    if (pulledIdx === null || stagePhase === 'returning') return;
    clearTimers();
    setStagePhase('returning');
    setAnimNonce((n) => n + 1);
  }, [pulledIdx, stagePhase]);

  useLayoutEffect(() => {
    const el = sleeveRef.current;
    if (!el || pulledIdx === null) return;

    const reduced = getReducedMotion();

    if (stagePhase === 'open') {
      el.style.transform = 'translate(0px, 0px) scale(1, 1) rotate(0deg)';
      el.style.filter = 'brightness(1)';
      return;
    }

    if (stagePhase === 'unfolding') {
      activeAnimRef.current?.cancel();
      activeAnimRef.current = null;
      const { dx, dy, sx, sy, tilt } = getSpineDelta(pulledIdx);
      const midX = dx * 0.28;
      const midY = dy * 0.22;

      if (reduced) {
        el.style.transform = 'translate(0px, 0px) scale(1, 1) rotate(0deg)';
        el.style.filter = 'brightness(1)';
        setStagePhase('open');
        return;
      }

      const anim = el.animate(
        [
          {
            transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotate(${tilt}deg)`,
            filter: 'brightness(0.7)',
            offset: 0,
          },
          {
            transform: `translate(${midX}px, ${midY}px) scale(0.26, 0.86) rotate(0deg)`,
            filter: 'brightness(0.88)',
            offset: 0.45,
          },
          {
            transform: 'translate(0px, 0px) scale(1, 1) rotate(0deg)',
            filter: 'brightness(1)',
            offset: 1,
          },
        ],
        {
          duration: 820,
          easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)',
          fill: 'forwards',
        },
      );
      activeAnimRef.current = anim;

      phaseTimerRef.current = window.setTimeout(() => {
        setStagePhase('open');
      }, 820);
    } else if (stagePhase === 'returning') {
      activeAnimRef.current?.cancel();
      activeAnimRef.current = null;
      const { dx, dy, sx, sy, tilt } = getSpineDelta(pulledIdx);

      if (reduced) {
        setStagePhase('idle');
        setPulledIdx(null);
        return;
      }

      returnTimerRef.current = window.setTimeout(() => {
        const currentEl = sleeveRef.current;
        if (!currentEl) return;
        const anim = currentEl.animate(
          [
            {
              transform: 'translate(0px, 0px) scale(1, 1) rotate(0deg)',
              filter: 'brightness(1)',
              offset: 0,
            },
            {
              transform: `translate(${dx * 0.3}px, ${dy * 0.25}px) scale(0.26, 0.86) rotate(0deg)`,
              filter: 'brightness(0.86)',
              offset: 0.55,
            },
            {
              transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotate(${tilt}deg)`,
              filter: 'brightness(0.7)',
              offset: 1,
            },
          ],
          {
            duration: 520,
            easing: 'cubic-bezier(0.35, 0.05, 0.3, 1)',
            fill: 'forwards',
          },
        );
        activeAnimRef.current = anim;
      }, 220);

      phaseTimerRef.current = window.setTimeout(() => {
        setStagePhase('idle');
        setPulledIdx(null);
      }, 740);
    }
  }, [animNonce, pulledIdx, stagePhase, getSpineDelta]);

  const stepShelf = useCallback(
    (delta: number) => {
      if (pulledIdx === null) return;
      const list = filteredRecordsRef.current;
      const visCount = Math.min(metricsRef.current.visibleCount, list.length);
      const start = Math.floor((list.length - visCount) / 2);
      const end = start + visCount - 1;
      let next = pulledIdx + delta;
      if (next < start) next = end;
      if (next > end) next = start;
      pullRecord(next);
    },
    [pulledIdx, pullRecord],
  );

  // Switching category only changes what's shown — keeps current song playing!
  const handleSelectCategory = useCallback(
    (cat: 'All' | RecordCategory) => {
      if (cat === activeCategory) return;
      clearTimers();
      setPulledIdx(null);
      setStagePhase('idle');

      const nextList = cat === 'All' ? records : records.filter((r) => r.category === cat);
      setActiveCategory(cat);
      setFocusIndex(Math.floor(nextList.length / 2));
    },
    [activeCategory, records],
  );

  // Clicking the vinyl disc or Space explicitly plays/toggles THIS record
  const handleDiscClick = useCallback(() => {
    if (pulledIdx === null || stagePhase !== 'open') return;
    const rec = filteredRecordsRef.current[pulledIdx];
    if (!rec) return;
    if (nowPlaying?.id === rec.id) {
      onTogglePlayRecord(rec);
    } else {
      onPlayRecord(rec);
    }
  }, [pulledIdx, stagePhase, nowPlaying, onPlayRecord, onTogglePlayRecord]);

  // Keyboard shortcuts only when Record Wall is active
  useEffect(() => {
    if (!isActive) return;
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
      const isShelf = pulledIdx !== null && stagePhase !== 'returning';
      const maxWall = Math.max(0, filteredRecordsRef.current.length - 1);
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isShelf) putBack();
        else onBack();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isShelf) stepShelf(-1);
        else setFocusIndex((prev) => Math.max(0, prev - 1));
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isShelf) stepShelf(1);
        else setFocusIndex((prev) => Math.min(maxWall, prev + 1));
        return;
      }
      if (e.key === ' ' && isShelf && stagePhase === 'open') {
        e.preventDefault();
        handleDiscClick();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, pulledIdx, stagePhase, putBack, stepShelf, handleDiscClick, onBack]);

  const handleRowPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pulledIdx !== null) return;
    justDraggedRef.current = false;
    dragStartRef.current = { x: e.clientX, moved: false };
    setIsDragging(true);
  };

  const handleRowPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dxCanvas = (e.clientX - dragStartRef.current.x) / metrics.scale;
    if (Math.abs(dxCanvas) > 6) dragStartRef.current.moved = true;
    setDragPx(dxCanvas);
  };

  const handleRowPointerUp = () => {
    if (!dragStartRef.current) return;
    const moved = dragStartRef.current.moved;
    const finalDx = dragPx;
    dragStartRef.current = null;
    justDraggedRef.current = moved;
    setIsDragging(false);
    setDragPx(0);

    if (Math.abs(finalDx) >= 42) {
      const maxIdx = Math.max(0, filteredRecordsRef.current.length - 1);
      const steps = Math.round(finalDx / COVER_STEP) || (finalDx > 0 ? 1 : -1);
      setFocusIndex((prev) => Math.max(0, Math.min(maxIdx, prev - steps)));
    }
  };

  const handleRowWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (pulledIdx !== null) return;
    const now = Date.now();
    if (now < wheelLockRef.current) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 12) return;
    wheelLockRef.current = now + 320;
    const maxIdx = Math.max(0, filteredRecordsRef.current.length - 1);
    setFocusIndex((prev) => Math.max(0, Math.min(maxIdx, prev + (delta > 0 ? 1 : -1))));
  };

  const handleViewToggle = (target: 'wall' | 'shelf') => {
    if (target === 'wall') {
      putBack();
    } else if (pulledIdx === null || stagePhase === 'returning') {
      const safeFocus = Math.min(focusIndex, Math.max(0, filteredRecords.length - 1));
      pullRecord(safeFocus);
    }
  };

  const visibleCountForFiltered = Math.min(metrics.visibleCount, filteredRecords.length);
  const firstVisibleForFiltered = Math.floor(
    (filteredRecords.length - visibleCountForFiltered) / 2,
  );
  const visibleSpines = useMemo(
    () =>
      filteredRecords.slice(
        firstVisibleForFiltered,
        firstVisibleForFiltered + visibleCountForFiltered,
      ),
    [filteredRecords, firstVisibleForFiltered, visibleCountForFiltered],
  );

  const safeFocusIndex = Math.min(focusIndex, Math.max(0, filteredRecords.length - 1));
  const activeRecord: AlbumRecord | null =
    pulledIdx !== null ? filteredRecords[pulledIdx] ?? null : null;
  const focusedWallRecord = filteredRecords[safeFocusIndex] ?? filteredRecords[0];
  const isShelfActive = pulledIdx !== null && stagePhase !== 'returning';
  const showOpenDetails = activeRecord !== null && stagePhase === 'open';
  const hideWallRow = pulledIdx !== null && stagePhase !== 'idle';

  const getCoverOffsetX = (idx: number): number => {
    if (idx === safeFocusIndex) return 0;
    const dir = idx < safeFocusIndex ? -1 : 1;
    const steps = Math.abs(idx - safeFocusIndex);
    return dir * (COVER_STEP + COVER_FOCUS_EXTRA + (steps - 1) * COVER_STEP);
  };

  const sleeveOffsetX = metrics.stageScale === 1 ? SLEEVE_CENTER_OFFSET_X : -64;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#e9e9ec]">
      {/* Fixed BACK button returning to the 3D Album Shelf */}
      <button
        type="button"
        onClick={onBack}
        className="fixed left-[32px] max-md:left-[16px] top-[31px] max-md:top-[21px] z-50 lbl lbl-box bg-[#f4f2ed]/85 backdrop-blur-sm text-[var(--shelf-ink)] hover:bg-[var(--shelf-ink)] hover:text-white transition-colors cursor-pointer"
      >
        {t.back}
      </button>

      {/* Fixed 1600×893 design canvas scaled uniformly to cover and centered */}
      <div
        className="absolute left-1/2 top-1/2 overflow-hidden"
        style={{
          width: `${CANVAS_W}px`,
          height: `${CANVAS_H}px`,
          transform: `translate(-50%, -50%) scale(${metrics.scale})`,
          transformOrigin: 'center center',
        }}
      >
        <img
          src={ROOM_PHOTO_URL}
          alt="Minimalist white living room with a low ledge and turntable sideboard"
          referrerPolicy="no-referrer"
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
        />

        <section
          aria-label="Record Wall interface"
          className="absolute"
          style={{
            left: `${metrics.wallLeft}px`,
            top: `${metrics.wallTop}px`,
            width: `${metrics.wallWidth}px`,
            height: `${metrics.wallHeight}px`,
          }}
        >
          {/* Header */}
          <header
            className="absolute flex items-center justify-between z-30"
            style={{ left: '28px', right: '28px', top: '22px' }}
          >
            <div className="relative flex items-center gap-[10px]">
              {isSignedIn ? (
                <UserAvatar
                  email={userEmail}
                  customAvatar={userPhoto}
                  name={userName}
                  size={34}
                />
              ) : (
                <div className="w-[34px] h-[34px] rounded-full overflow-hidden bg-[#d8d9de] shrink-0">
                  {!avatarFailed ? (
                    <img
                      src={AVATAR_URL}
                      alt={t.guest}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[13px] font-semibold text-ink">
                      G
                    </div>
                  )}
                </div>
              )}
              <div className="flex flex-col leading-none">
                <span className="text-[16px] font-medium tracking-[-0.02em] text-ink max-w-[140px] truncate">
                  {isSignedIn ? userName || t.library : t.guest}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen(false);
                    setLogoutNotice(false);
                    onOpenLibrary();
                  }}
                  className="mt-[4px] text-[10px] text-[#0b3fa8] hover:text-ink transition-colors text-left cursor-pointer whitespace-nowrap font-medium"
                >
                  {isSignedIn ? t.manageLibrary : `⇥  ${t.loginAddSongs}`}
                </button>
              </div>
              {logoutNotice && (
                <div
                  role="status"
                  className="absolute left-0 top-[42px] px-2.5 py-1.5 rounded-[5px] bg-[#17181c] text-white text-[10px] font-mono whitespace-nowrap shadow-md"
                >
                  {isSignedIn ? t.manageLibrary : t.loginAddSongs}
                </div>
              )}
            </div>

            <div className="relative flex items-center" style={{ gap: '34px' }}>
              {!metrics.isCompact && (
                <div className="flex items-center gap-[9px] text-ink">
                  <span className="opacity-85">
                    <CloudSunIcon />
                  </span>
                  <div className="flex flex-col leading-none">
                    <span className="text-[13px] font-medium tabular-nums">18°C</span>
                    <span className="text-[9.5px] text-soft mt-[3px] whitespace-nowrap">
                      {t.weatherLabel}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-col items-center leading-none text-ink">
                <span className="text-[16px] font-medium tracking-[-0.02em] tabular-nums">
                  {clock.time}
                </span>
                <span className="text-[9.5px] text-soft mt-[3px] whitespace-nowrap">
                  {clock.date}
                </span>
              </div>

              {!metrics.isCompact && (
                <div className="flex items-center gap-[18px]">
                  <span className="w-px h-[24px] bg-[#17181c]/15" aria-hidden="true" />
                  <button
                    type="button"
                    aria-label="Notifications"
                    onClick={() => {
                      setLogoutNotice(false);
                      setBellOpen((v) => !v);
                    }}
                    className="p-1 text-ink/80 hover:text-ink transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-[#17181c]"
                  >
                    <BellIcon />
                  </button>
                </div>
              )}

              {bellOpen && !metrics.isCompact && (
                <div
                  role="status"
                  className="absolute right-0 top-[42px] px-3 py-2 rounded-[6px] bg-[#17181c] text-white text-[10px] font-mono whitespace-nowrap shadow-md"
                >
                  {t.noNotifications}
                </div>
              )}
            </div>
          </header>

          {/* View toggle */}
          <div
            role="group"
            aria-label="View mode"
            className="absolute left-1/2 -translate-x-1/2 z-30 flex items-center border border-[#17181c]/35 rounded-[3px] overflow-hidden"
            style={{ top: '26px' }}
          >
            <button
              type="button"
              aria-pressed={!isShelfActive}
              onClick={() => handleViewToggle('wall')}
              className={`font-mono text-[9px] uppercase tracking-[0.08em] px-[12px] py-[5px] cursor-pointer transition-colors whitespace-nowrap ${
                !isShelfActive
                  ? 'bg-[#17181c] text-white'
                  : 'bg-transparent text-ink hover:bg-[#17181c]/8'
              }`}
            >
              {t.wall}
            </button>
            <button
              type="button"
              aria-pressed={isShelfActive}
              onClick={() => handleViewToggle('shelf')}
              className={`font-mono text-[9px] uppercase tracking-[0.08em] px-[12px] py-[5px] cursor-pointer transition-colors whitespace-nowrap ${
                isShelfActive
                  ? 'bg-[#17181c] text-white'
                  : 'bg-transparent text-ink hover:bg-[#17181c]/8'
              }`}
            >
              {t.shelf}
            </button>
          </div>

          {/* Category filter row */}
          <nav
            aria-label="Album categories"
            className="absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-[14px] whitespace-nowrap max-w-[78%] overflow-x-auto"
            style={{ top: '64px' }}
          >
            {categories.map((cat) => {
              const isCatActive = cat === activeCategory;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={isCatActive}
                  onClick={() => handleSelectCategory(cat)}
                  className={`font-mono text-[9.5px] uppercase tracking-[0.09em] pb-[2px] border-0 border-b cursor-pointer transition-colors bg-transparent shrink-0 focus-visible:outline-2 focus-visible:outline-[#17181c] ${
                    isCatActive
                      ? 'text-ink border-[#17181c]'
                      : 'text-soft border-transparent hover:text-ink'
                  }`}
                >
                  {cat === 'All' ? t.all : cat}
                </button>
              );
            })}
          </nav>

          {/* Cover row */}
          <div
            className="absolute left-0 right-0 overflow-hidden z-10"
            style={{
              top: '158px',
              height: '250px',
              opacity: hideWallRow ? 0 : 1,
              transform: hideWallRow ? 'translateY(18px)' : 'translateY(0px)',
              pointerEvents: hideWallRow ? 'none' : 'auto',
              transition:
                'opacity 0.45s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.55s cubic-bezier(0.2, 0.8, 0.2, 1)',
              cursor: isDragging ? 'grabbing' : 'grab',
            }}
            onPointerDown={handleRowPointerDown}
            onPointerMove={handleRowPointerMove}
            onPointerUp={handleRowPointerUp}
            onPointerLeave={handleRowPointerUp}
            onPointerCancel={handleRowPointerUp}
            onWheel={handleRowWheel}
          >
            <div
              className="relative w-full h-full"
              style={{
                transform: `translateX(${dragPx}px)`,
                transition: isDragging
                  ? 'none'
                  : 'transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1)',
              }}
            >
              {filteredRecords.map((rec, idx) => {
                const isFocused = idx === safeFocusIndex;
                const offsetX = getCoverOffsetX(idx);
                return (
                  <button
                    key={rec.id}
                    type="button"
                    aria-label={
                      isFocused
                        ? `Pull ${rec.title} from ${rec.category}`
                        : `Focus ${rec.title}`
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (justDraggedRef.current) {
                        justDraggedRef.current = false;
                        return;
                      }
                      if (isFocused) pullRecord(idx);
                      else setFocusIndex(idx);
                    }}
                    className="absolute left-1/2 rounded-[4px] overflow-hidden cursor-pointer border-0 p-0 bg-transparent focus-visible:outline-2 focus-visible:outline-[#17181c] focus-visible:outline-offset-2"
                    style={{
                      top: '44px',
                      width: `${COVER_SIZE}px`,
                      height: `${COVER_SIZE}px`,
                      transform: `translateX(calc(-50% + ${offsetX}px)) scale(${isFocused ? 1.3 : 1})`,
                      transformOrigin: 'center center',
                      boxShadow: isFocused
                        ? '0 20px 34px -14px rgba(52, 38, 86, 0.42)'
                        : '0 14px 26px -14px rgba(52, 38, 86, 0.34)',
                      zIndex: isFocused ? 5 : 2,
                      transition:
                        'transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.6s cubic-bezier(0.2, 0.8, 0.2, 1)',
                    }}
                  >
                    <CoverArt record={rec} size="wall" />
                  </button>
                );
              })}
            </div>

            {filteredRecords.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-soft">
                  {t.noSongsInAlbum(activeCategory === 'All' ? t.all : activeCategory)}
                </p>
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="lbl lbl-box bg-[#17181c] text-white border-[#17181c] hover:bg-[#0b3fa8] hover:border-[#0b3fa8] transition-colors cursor-pointer"
                >
                  {t.addSongBtn}
                </button>
              </div>
            ) : (
              focusedWallRecord && (
                <div
                  className="absolute left-1/2 -translate-x-1/2 text-center pointer-events-none leading-tight"
                  style={{ top: '200px' }}
                >
                  <div className="text-[10px] whitespace-nowrap">
                    <span className="font-semibold text-ink">{focusedWallRecord.category}</span>
                    <span className="text-soft mx-[6px]">·</span>
                    <span className="text-ink">{focusedWallRecord.title}</span>
                    <span className="text-soft mx-[6px]">·</span>
                    <span className="text-soft tabular-nums">{focusedWallRecord.year}</span>
                  </div>
                </div>
              )
            )}
          </div>

          {/* Pulled Sleeve, Vinyl & Tonearm */}
          {activeRecord && (() => {
            const isThisPlaying = isPlaying && nowPlaying?.id === activeRecord.id;
            return (
              <div
                className="absolute pointer-events-none z-20"
                style={{
                  left: `${metrics.wallWidth / 2}px`,
                  top: `${SLEEVE_TOP + SLEEVE_SIZE / 2}px`,
                  transform: `scale(${metrics.stageScale})`,
                  transformOrigin: '0 0',
                }}
              >
                <button
                  type="button"
                  aria-label="Play record"
                  aria-pressed={isThisPlaying}
                  onClick={handleDiscClick}
                  className="absolute border-0 p-0 bg-transparent rounded-full cursor-pointer pointer-events-auto focus-visible:outline-2 focus-visible:outline-[#17181c] focus-visible:outline-offset-4"
                  style={{
                    width: `${VINYL_SIZE}px`,
                    height: `${VINYL_SIZE}px`,
                    left: `${sleeveOffsetX - VINYL_SIZE / 2}px`,
                    top: `${-VINYL_SIZE / 2}px`,
                    transform: showOpenDetails ? `translateX(${VINYL_SLIDE_X}px)` : 'translateX(0px)',
                    opacity: showOpenDetails ? 1 : 0,
                    transition: showOpenDetails
                      ? 'transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.28s ease'
                      : 'transform 0.38s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.22s ease',
                    zIndex: 1,
                  }}
                >
                  <div
                    className={`relative w-full h-full rounded-full vinyl-disc-surface overflow-hidden vinyl-spin ${
                      isThisPlaying ? '' : 'vinyl-spin-paused'
                    }`}
                  >
                    <div className="absolute inset-0 rounded-full vinyl-sheen pointer-events-none" />
                    <div
                      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full flex flex-col items-center justify-center text-center px-2"
                      style={{
                        width: '82px',
                        height: '82px',
                        backgroundColor: activeRecord.color,
                        color: activeRecord.textColor,
                        boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.12)',
                      }}
                    >
                      <span className="font-mono text-[4.8px] uppercase tracking-[0.12em] opacity-70 mb-[7px]">
                        Side A · 33⅓
                      </span>
                      <span className="text-[6.2px] font-extrabold uppercase tracking-[0.02em] leading-[1.05] max-w-[60px] truncate mt-[8px]">
                        {activeRecord.title}
                      </span>
                      <span className="font-mono text-[4.5px] opacity-75 max-w-[58px] truncate mt-[1px]">
                        {activeRecord.category}
                      </span>
                      <span
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full bg-[#e9e9ec]"
                        style={{ boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.4)' }}
                      />
                    </div>
                  </div>
                </button>

                {/* Tonearm */}
                <div
                  aria-hidden="true"
                  className="absolute pointer-events-none"
                  style={{
                    left: `${sleeveOffsetX + VINYL_SLIDE_X + 130}px`,
                    top: `${-95}px`,
                    opacity: showOpenDetails ? 1 : 0,
                    transition: showOpenDetails
                      ? 'opacity 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) 0.28s'
                      : 'opacity 0.2s ease',
                    zIndex: 3,
                  }}
                >
                  <div
                    className="relative"
                    style={{
                      width: 0,
                      height: 0,
                      transformOrigin: '0 0',
                      transform: isThisPlaying ? 'rotate(27deg)' : 'rotate(-8deg)',
                      transition: 'transform 0.9s cubic-bezier(0.2, 0.8, 0.2, 1)',
                    }}
                  >
                    <div
                      className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#17181c]"
                      style={{ width: '15px', height: '15px', boxShadow: '0 2px 6px rgba(23,24,28,0.28)' }}
                    >
                      <div className="w-[5px] h-[5px] rounded-full bg-[#e9e9ec]/80 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
                    </div>
                    <div
                      className="absolute bg-[#17181c]"
                      style={{ left: '-1px', top: '0px', width: '2px', height: '112px', borderRadius: '1px' }}
                    />
                    <div
                      className="absolute bg-[#17181c]"
                      style={{
                        left: '-3.5px',
                        top: '108px',
                        width: '6.5px',
                        height: '18px',
                        borderRadius: '1px',
                        transformOrigin: 'top center',
                        transform: 'rotate(22deg)',
                      }}
                    />
                  </div>
                </div>

                {/* Sleeve */}
                <button
                  ref={sleeveRef}
                  type="button"
                  aria-label="Put the record back"
                  onClick={putBack}
                  className="absolute rounded-[3px] overflow-hidden border-0 p-0 bg-transparent cursor-pointer pointer-events-auto focus-visible:outline-2 focus-visible:outline-[#17181c] focus-visible:outline-offset-4"
                  style={{
                    width: `${SLEEVE_SIZE}px`,
                    height: `${SLEEVE_SIZE}px`,
                    left: `${sleeveOffsetX - SLEEVE_SIZE / 2}px`,
                    top: `${-SLEEVE_SIZE / 2}px`,
                    transformOrigin: 'center center',
                    boxShadow:
                      '0 28px 48px -18px rgba(23, 24, 28, 0.42), 0 8px 18px -8px rgba(23, 24, 28, 0.2)',
                    zIndex: 2,
                  }}
                >
                  <CoverArt record={activeRecord} size="sleeve" />
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-[10px] pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(0,0,0,0.16) 0%, rgba(255,255,255,0.08) 45%, transparent 100%)',
                    }}
                  />
                </button>
              </div>
            );
          })()}

          {/* Title block (with quiet Play button right underneath since right-side player moved to bottom bar) */}
          {activeRecord && (() => {
            const isThisPlaying = isPlaying && nowPlaying?.id === activeRecord.id;
            return (
              <div
                className="absolute z-30"
                style={{
                  left: '28px',
                  bottom: '108px',
                  maxWidth: metrics.isCompact ? '68%' : '360px',
                  opacity: showOpenDetails ? 1 : 0,
                  transform: showOpenDetails ? 'translateY(0px)' : 'translateY(14px)',
                  pointerEvents: showOpenDetails ? 'auto' : 'none',
                  transition: showOpenDetails
                    ? 'opacity 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) 0.1s, transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.1s'
                    : 'opacity 0.2s ease, transform 0.2s ease',
                }}
              >
                <div className="font-mono text-[9px] uppercase tracking-[0.09em] text-ink/75 mb-[5px]">
                  {activeRecord.category}
                </div>
                <h1
                  className="font-bold text-ink tracking-normal m-0"
                  style={{
                    fontSize: metrics.isCompact
                      ? activeRecord.title.length > 28 ? '17px' : '22px'
                      : activeRecord.title.length > 28 ? '21px' : '30px',
                    lineHeight: 1.24,
                    textWrap: 'balance',
                  }}
                >
                  {activeRecord.title}
                </h1>
                <div className="mt-[10px] flex items-center gap-[10px]">
                  <button
                    type="button"
                    onClick={handleDiscClick}
                    className="lbl lbl-box bg-[#17181c] text-white border-[#17181c] hover:bg-[#17181c]/85 transition-colors cursor-pointer"
                  >
                    {isThisPlaying ? t.pause : t.play}
                  </button>
                  {onToggleLike && (
                    <button
                      type="button"
                      aria-label={activeRecord.liked ? 'Unlike song' : 'Like song'}
                      onClick={() => onToggleLike(activeRecord.youtubeId)}
                      className={`w-[28px] h-[28px] flex items-center justify-center rounded-[3px] border transition-colors cursor-pointer ${
                        activeRecord.liked
                          ? 'border-[#c84b31]/50 text-[#c84b31] bg-[#c84b31]/10'
                          : 'border-[#17181c]/25 text-ink/60 hover:text-[#c84b31]'
                      }`}
                    >
                      <Heart size={13} fill={activeRecord.liked ? 'currentColor' : 'none'} />
                    </button>
                  )}
                  <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-soft">
                    {activeRecord.grade} · {activeRecord.category}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Hint */}
          <div
            className="absolute left-1/2 -translate-x-1/2 font-mono text-[9px] uppercase tracking-[0.1em] text-soft pointer-events-none whitespace-nowrap z-10"
            style={{
              bottom: '108px',
              opacity: hideWallRow ? 0 : 1,
              transition: 'opacity 0.35s cubic-bezier(0.2, 0.8, 0.2, 1)',
            }}
          >
            {t.pullRecordHint}
          </div>
        </section>

        {/* Shelf of spines */}
        <div
          aria-label="Vinyl record shelf"
          className="absolute z-30"
          style={{ left: `${activeLedgeStartX}px`, top: `${SPINE_FOOT_Y}px` }}
        >
          <div
            aria-hidden="true"
            className="absolute pointer-events-none"
            style={{
              left: '-10px',
              top: '-4px',
              width: `${
                visibleSpines.length * SPINE_W +
                Math.max(0, visibleSpines.length - 1) * SPINE_GAP +
                20
              }px`,
              height: '12px',
              background:
                'radial-gradient(ellipse at center, rgba(23,24,28,0.42) 0%, rgba(23,24,28,0.16) 65%, transparent 100%)',
              filter: 'blur(4px)',
            }}
          />

          {visibleSpines.map((rec, i) => {
            const filteredIdx = firstVisibleForFiltered + i;
            const x = i * SPINE_STEP;
            const isPulled = pulledIdx === filteredIdx;
            const cssVars = { '--spine-tilt': `${rec.tilt}deg` } as CSSProperties;

            return (
              <button
                key={rec.id}
                type="button"
                aria-label={`${rec.title} in ${rec.category}`}
                aria-pressed={isPulled}
                onClick={() => {
                  if (isPulled && stagePhase !== 'returning') putBack();
                  else pullRecord(filteredIdx);
                }}
                className={`spine-btn absolute border-0 p-0 cursor-pointer flex flex-col items-center justify-end gap-[5px] ${
                  isPulled ? 'spine-pulled' : ''
                }`}
                style={{
                  ...cssVars,
                  left: `${x}px`,
                  bottom: '0px',
                  width: `${SPINE_W}px`,
                  height: `${rec.spineHeight}px`,
                  backgroundColor: rec.color,
                  color: rec.textColor,
                  borderRadius: '1.5px 1.5px 0 0',
                  boxShadow:
                    'inset 2px 0 0 rgba(255,255,255,0.22), inset -2px 0 0 rgba(0,0,0,0.24)',
                  paddingTop: '6px',
                  paddingBottom: '5px',
                }}
              >
                <span
                  aria-hidden="true"
                  className="spine-tooltip absolute left-1/2 bottom-[calc(100%+9px)] px-[8px] py-[5px] rounded-[4px] bg-[#17181c] text-white whitespace-nowrap shadow-lg text-left leading-[1.25] z-50"
                >
                  <span className="block text-[9.5px] font-semibold">{rec.title}</span>
                  <span className="block text-[8.5px] text-white/60">{rec.category}</span>
                </span>

                <span className="spine-writing flex items-center gap-[3px] overflow-hidden max-h-[78px] leading-none">
                  <span className="font-ui text-[6.6px] font-extrabold uppercase tracking-[0.02em] truncate">
                    {rec.title}
                  </span>
                  <span className="font-mono text-[5.2px] opacity-75 truncate">
                    {rec.category}
                  </span>
                </span>

                <span
                  aria-hidden="true"
                  className="w-[7px] h-[7px] rounded-full flex items-center justify-center shrink-0"
                  style={{ border: `1px solid ${rec.textColor}`, opacity: 0.72 }}
                >
                  <span
                    className="w-[1.8px] h-[1.8px] rounded-full"
                    style={{ backgroundColor: rec.textColor }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
