import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlbumShelfHero } from './components/AlbumShelfHero';
import { RecordWallView } from './components/RecordWallView';
import { BottomPlayerBar } from './components/BottomPlayerBar';
import { LibraryModal } from './components/LibraryModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { youtubeAudio } from './audio/youtubePlayer';
import type { AlbumRecord, RecordCategory } from './data/records';
import { BOOK_SPRITE_IDS, type AlbumBook } from './data/albums';

function getReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function rectToInset(rect: DOMRect | null): { clipPath: string; origin: string } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!rect) {
    return {
      clipPath: `inset(${vh * 0.3}px ${vw * 0.38}px ${vh * 0.3}px ${vw * 0.38}px round 3px)`,
      origin: `${vw / 2}px ${vh / 2}px`,
    };
  }
  const top = Math.max(0, rect.top);
  const left = Math.max(0, rect.left);
  const right = Math.max(0, vw - rect.right);
  const bottom = Math.max(0, vh - rect.bottom);
  return {
    clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round 3px)`,
    origin: `${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px`,
  };
}

function AppShell() {
  const {
    userEmail,
    userAvatar,
    hasCustomLibrary,
    records,
    categories,
    openLibrary,
    toggleLikeSong,
  } = useLibrary();
  const { t } = useLanguage();

  const isSignedIn = Boolean(userEmail);
  const displayName = userEmail ? userEmail.split('@')[0] : null;

  const [isWallOpen, setIsWallOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'All' | RecordCategory>('Lover');
  const [openKey, setOpenKey] = useState(0);

  // Global persistent playback state (survives BACK, album changes, and browsing)
  const [nowPlaying, setNowPlaying] = useState<AlbumRecord | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [ytError, setYtError] = useState(false);

  const wallDialogRef = useRef<HTMLDivElement | null>(null);
  const sheetAnimRef = useRef<Animation | null>(null);
  const getActiveCoverRectRef = useRef<(() => DOMRect | null) | null>(null);

  useEffect(() => {
    return () => {
      youtubeAudio.destroy();
    };
  }, []);

  // Keep nowPlaying metadata (such as liked state) synced with live records list
  const syncedNowPlaying = useMemo(() => {
    if (!nowPlaying) return null;
    return records.find((r) => r.youtubeId === nowPlaying.youtubeId) ?? nowPlaying;
  }, [nowPlaying, records]);

  const recordsRef = useRef(records);
  recordsRef.current = records;

  // Explicitly start playing a record (only called when user clicks Play / disc / Space / prev / next / auto-next)
  const handlePlayRecord = useCallback((rec: AlbumRecord) => {
    setNowPlaying(rec);
    setYtError(false);
    setIsPlaying(true);
    youtubeAudio.play(rec.youtubeId, {
      onPlaying: () => setIsPlaying(true),
      onPaused: () => setIsPlaying(false),
      onEnded: () => {
        const list = recordsRef.current;
        if (list.length > 1) {
          const idx = list.findIndex((r) => r.youtubeId === rec.youtubeId);
          const next = list[(idx + 1 + list.length) % list.length];
          if (next) {
            handlePlayRecord(next);
            return;
          }
        }
        setIsPlaying(false);
      },
      onError: () => {
        setYtError(true);
        setIsPlaying(false);
      },
    });
  }, []);

  const handleTogglePlayRecord = useCallback(
    (rec: AlbumRecord) => {
      if (nowPlaying?.youtubeId !== rec.youtubeId) {
        handlePlayRecord(rec);
        return;
      }
      if (isPlaying) {
        setIsPlaying(false);
        youtubeAudio.pause();
      } else {
        setIsPlaying(true);
        setYtError(false);
        youtubeAudio.play(rec.youtubeId, {
          onPlaying: () => setIsPlaying(true),
          onPaused: () => setIsPlaying(false),
          onEnded: () => {
            const list = recordsRef.current;
            if (list.length > 1) {
              const idx = list.findIndex((r) => r.youtubeId === rec.youtubeId);
              const next = list[(idx + 1 + list.length) % list.length];
              if (next) {
                handlePlayRecord(next);
                return;
              }
            }
            setIsPlaying(false);
          },
          onError: () => {
            setYtError(true);
            setIsPlaying(false);
          },
        });
      }
    },
    [nowPlaying, isPlaying, handlePlayRecord],
  );

  const handleToggleCurrent = useCallback(() => {
    if (!nowPlaying) return;
    handleTogglePlayRecord(nowPlaying);
  }, [nowPlaying, handleTogglePlayRecord]);

  const handleStepTrack = useCallback(
    (delta: number) => {
      if (!nowPlaying || records.length === 0) return;
      const idx = records.findIndex((r) => r.youtubeId === nowPlaying.youtubeId);
      const baseIdx = idx >= 0 ? idx : 0;
      const nextIdx = (baseIdx + delta + records.length) % records.length;
      handlePlayRecord(records[nextIdx]);
    },
    [nowPlaying, records, handlePlayRecord],
  );

  const handleStopAndClosePlayer = useCallback(() => {
    youtubeAudio.stop();
    setIsPlaying(false);
    setYtError(false);
    setNowPlaying(null);
  }, []);

  // Sync Media Session API so mobile lock-screen / notification bar shows title & controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;

    if (!syncedNowPlaying) {
      ms.metadata = null;
      ms.playbackState = 'none';
      return;
    }

    try {
      ms.metadata = new MediaMetadata({
        title: syncedNowPlaying.title,
        artist: syncedNowPlaying.category,
        album: 'Record Wall',
        artwork: [
          {
            src: `https://i.ytimg.com/vi/${syncedNowPlaying.youtubeId}/hqdefault.jpg`,
            sizes: '480x360',
            type: 'image/jpeg',
          },
        ],
      });
    } catch {
      // ignore on browsers without MediaMetadata constructor
    }

    ms.playbackState = isPlaying ? 'playing' : 'paused';

    const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // unsupported action
      }
    };

    safeSet('play', () => handlePlayRecord(syncedNowPlaying));
    safeSet('pause', () => {
      setIsPlaying(false);
      youtubeAudio.pause();
    });
    safeSet('previoustrack', () => handleStepTrack(-1));
    safeSet('nexttrack', () => handleStepTrack(1));
    safeSet('stop', handleStopAndClosePlayer);

    return () => {
      safeSet('play', null);
      safeSet('pause', null);
      safeSet('previoustrack', null);
      safeSet('nexttrack', null);
      safeSet('stop', null);
    };
  }, [syncedNowPlaying, isPlaying, handlePlayRecord, handleStepTrack, handleStopAndClosePlayer]);

  const handleOpenAlbum = useCallback((book: AlbumBook, coverRect: DOMRect | null) => {
    setSelectedCategory(book.wallCategory);
    setOpenKey((k) => k + 1);
    setIsWallOpen(true);

    const dialog = wallDialogRef.current;
    if (!dialog) return;

    sheetAnimRef.current?.cancel();
    dialog.style.visibility = 'visible';

    const { clipPath, origin } = rectToInset(coverRect);
    dialog.style.transformOrigin = origin;

    if (getReducedMotion()) {
      dialog.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
      dialog.style.transform = 'rotate(0deg)';
      return;
    }

    const anim = dialog.animate(
      [
        {
          clipPath,
          transform: 'rotate(-4.5deg)',
        },
        {
          clipPath: 'inset(0px 0px 0px 0px round 0px)',
          transform: 'rotate(0deg)',
        },
      ],
      {
        duration: 1050,
        easing: 'cubic-bezier(0.76, 0, 0.18, 1)',
        fill: 'both',
      },
    );
    sheetAnimRef.current = anim;
  }, []);

  const handleOpenAlbumByName = useCallback(
    (albumName: string) => {
      handleOpenAlbum(
        {
          id: albumName,
          spriteId: BOOK_SPRITE_IDS[0],
          title: albumName,
          subtitle: albumName,
          meta: '',
          wallCategory: albumName,
        },
        getActiveCoverRectRef.current?.() ?? null,
      );
    },
    [handleOpenAlbum],
  );

  const handleOpenPlayingAlbum = useCallback(() => {
    if (!syncedNowPlaying || isWallOpen) return;
    handleOpenAlbumByName(syncedNowPlaying.category);
  }, [syncedNowPlaying, isWallOpen, handleOpenAlbumByName]);

  // Going back does NOT stop or interrupt the playing song!
  const handleCloseWall = useCallback(() => {
    const dialog = wallDialogRef.current;
    if (!dialog) {
      setIsWallOpen(false);
      return;
    }

    sheetAnimRef.current?.cancel();
    const coverRect = getActiveCoverRectRef.current?.() ?? null;
    const { clipPath, origin } = rectToInset(coverRect);
    dialog.style.transformOrigin = origin;

    setIsWallOpen(false);

    if (getReducedMotion()) {
      dialog.style.visibility = 'hidden';
      return;
    }

    const anim = dialog.animate(
      [
        {
          clipPath: 'inset(0px 0px 0px 0px round 0px)',
          transform: 'rotate(0deg)',
        },
        {
          clipPath,
          transform: 'rotate(-4.5deg)',
        },
      ],
      {
        duration: 850,
        easing: 'cubic-bezier(0.76, 0, 0.18, 1)',
        fill: 'both',
      },
    );
    sheetAnimRef.current = anim;
    anim.onfinish = () => {
      dialog.style.visibility = 'hidden';
      dialog.getAnimations().forEach((a) => a.cancel());
      sheetAnimRef.current = null;
    };
  }, []);

  const handleLikeSong = useCallback(
    (songId: string) => {
      void toggleLikeSong(songId);
    },
    [toggleLikeSong],
  );

  // Build shelf books strictly from the real albums (no fake extra books)
  const shelfAlbums = useMemo<AlbumBook[]>(() => {
    const albumNames = categories.filter((c) => c !== 'All');
    return albumNames.map((name, idx) => {
      const albumSongs = records.filter((r) => r.category === name);
      const count = albumSongs.length;
      const preview = albumSongs
        .slice(0, 3)
        .map((r) => r.title)
        .join(' · ');
      return {
        id: name,
        spriteId: BOOK_SPRITE_IDS[idx % BOOK_SPRITE_IDS.length],
        title: name,
        subtitle: `${count} ${count === 1 ? t.songSingular : t.songPlural}`,
        meta: preview || t.emptyAlbumMeta,
        wallCategory: name,
      };
    });
  }, [categories, records, t]);

  const totalAlbums = shelfAlbums.length;

  return (
    <main className="relative w-full h-full overflow-hidden">
      {/* Screen 1: Real Albums 3D Shelf */}
      <AlbumShelfHero
        albums={shelfAlbums}
        isDetailOpen={isWallOpen}
        hasBottomPlayer={Boolean(syncedNowPlaying)}
        totalSongs={records.length}
        totalAlbums={totalAlbums}
        isSignedIn={isSignedIn}
        onOpenLibrary={openLibrary}
        onOpenAlbum={handleOpenAlbum}
        getActiveCoverRectRef={getActiveCoverRectRef}
      />

      {/* Screen 2: Expanding Sheet → Living-room Record Wall */}
      <div
        ref={wallDialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Record Wall Player"
        className="fixed inset-0 z-[60] bg-[var(--sheet)] overflow-hidden"
        style={{ visibility: 'hidden' }}
      >
        <RecordWallView
          records={records}
          categories={categories}
          initialCategory={selectedCategory}
          openKey={openKey}
          isActive={isWallOpen}
          nowPlaying={syncedNowPlaying}
          isPlaying={isPlaying}
          isSignedIn={isSignedIn}
          userName={displayName}
          userEmail={userEmail}
          userPhoto={userAvatar}
          onPlayRecord={handlePlayRecord}
          onTogglePlayRecord={handleTogglePlayRecord}
          onToggleLike={hasCustomLibrary ? handleLikeSong : undefined}
          onOpenLibrary={openLibrary}
          onBack={handleCloseWall}
        />
      </div>

      {/* Persistent bottom-centered mini-player bar visible on BOTH screens */}
      <BottomPlayerBar
        record={syncedNowPlaying}
        isPlaying={isPlaying}
        ytError={ytError}
        isLiked={Boolean(syncedNowPlaying?.liked)}
        onToggleLike={
          hasCustomLibrary && syncedNowPlaying
            ? () => handleLikeSong(syncedNowPlaying.youtubeId)
            : undefined
        }
        onTogglePlay={handleToggleCurrent}
        onPrev={() => handleStepTrack(-1)}
        onNext={() => handleStepTrack(1)}
        onClose={handleStopAndClosePlayer}
        onOpenRecord={!isWallOpen ? handleOpenPlayingAlbum : undefined}
      />

      {/* Slide-over Login & Personal Library Manager */}
      <LibraryModal
        nowPlayingId={syncedNowPlaying?.youtubeId ?? null}
        onPlaySong={handlePlayRecord}
        onOpenAlbumWall={handleOpenAlbumByName}
      />
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <LibraryProvider>
          <AppShell />
        </LibraryProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
