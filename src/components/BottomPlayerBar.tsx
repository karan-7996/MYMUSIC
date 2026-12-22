import { Heart } from 'lucide-react';
import { CoverArt } from './CoverArt';
import type { AlbumRecord } from '../data/records';

interface BottomPlayerBarProps {
  record: AlbumRecord | null;
  isPlaying: boolean;
  ytError: boolean;
  isLiked?: boolean;
  onToggleLike?: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onOpenRecord?: () => void;
}

function PrevIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x="2.5" y="3" width="1.8" height="10" rx="0.6" />
      <path d="M13 3.2v9.6a.6.6 0 0 1-.92.5L5.4 8.5a.6.6 0 0 1 0-1l6.68-4.8a.6.6 0 0 1 .92.5Z" />
    </svg>
  );
}

function NextIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x="11.7" y="3" width="1.8" height="10" rx="0.6" />
      <path d="M3 3.2v9.6a.6.6 0 0 0 .92.5l6.68-4.8a.6.6 0 0 0 0-1L3.92 2.7a.6.6 0 0 0-.92.5Z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M4.2 2.6v10.8a.6.6 0 0 0 .92.5l8.1-5.4a.6.6 0 0 0 0-1L5.12 2.1a.6.6 0 0 0-.92.5Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x="3.5" y="2.6" width="3.2" height="10.8" rx="0.8" />
      <rect x="9.3" y="2.6" width="3.2" height="10.8" rx="0.8" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <line x1="2.5" y1="2.5" x2="9.5" y2="9.5" />
      <line x1="9.5" y1="2.5" x2="2.5" y2="9.5" />
    </svg>
  );
}

export function BottomPlayerBar({
  record,
  isPlaying,
  ytError,
  isLiked = false,
  onToggleLike,
  onTogglePlay,
  onPrev,
  onNext,
  onClose,
  onOpenRecord,
}: BottomPlayerBarProps) {
  if (!record) return null;

  return (
    <aside
      aria-label="Now playing bar"
      className="fixed bottom-[16px] max-md:bottom-[12px] left-1/2 -translate-x-1/2 z-[80] flex items-center gap-[12px] px-[12px] py-[8px] rounded-[11px] max-w-[calc(100vw-24px)]"
      style={{
        width: 'min(440px, calc(100vw - 24px))',
        background: 'rgba(244, 242, 237, 0.88)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        border: '1px solid rgba(20, 20, 20, 0.14)',
        boxShadow: '0 16px 36px -14px rgba(20, 20, 20, 0.28)',
      }}
    >
      {/* Thumbnail + Track Info (clickable to open its album wall if desired) */}
      <button
        type="button"
        onClick={onOpenRecord}
        disabled={!onOpenRecord}
        className={`flex items-center gap-[10px] min-w-0 flex-1 text-left bg-transparent border-0 p-0 ${
          onOpenRecord ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <div className="w-[38px] h-[38px] rounded-[5px] overflow-hidden shrink-0 shadow-sm">
          <CoverArt record={record} size="thumb" />
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-[11.5px] font-semibold text-ink truncate">
            {record.title}
          </div>
          <div className="text-[9.5px] font-mono uppercase tracking-[0.06em] text-soft truncate mt-[2px]">
            {record.category} · YouTube
          </div>
        </div>
      </button>

      {ytError ? (
        <a
          href={`https://www.youtube.com/watch?v=${record.youtubeId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[9.5px] font-mono uppercase tracking-[0.05em] text-ink underline underline-offset-2 shrink-0 hover:opacity-75"
        >
          Open ↗
        </a>
      ) : (
        <a
          href={`https://www.youtube.com/watch?v=${record.youtubeId}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${record.title} on YouTube`}
          className="text-[11px] text-soft hover:text-ink shrink-0 transition-colors max-sm:hidden"
        >
          ↗
        </a>
      )}

      {/* Animated Equaliser */}
      <div
        className={`flex items-end gap-[2px] h-[12px] shrink-0 ${isPlaying ? 'eq-playing' : ''}`}
        aria-hidden="true"
      >
        <span className="eq-bar eq-bar-1" />
        <span className="eq-bar eq-bar-2" />
        <span className="eq-bar eq-bar-3" />
        <span className="eq-bar eq-bar-4" />
      </div>

      {/* Controls */}
      <div className="flex items-center gap-[2px] shrink-0">
        {onToggleLike && (
          <button
            type="button"
            aria-label={isLiked ? 'Unlike song' : 'Like song'}
            onClick={onToggleLike}
            className={`w-[26px] h-[26px] flex items-center justify-center rounded-[6px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#17181c] ${
              isLiked
                ? 'text-[#c84b31] hover:bg-[#c84b31]/10'
                : 'text-soft hover:text-[#c84b31] hover:bg-[#17181c]/8'
            }`}
          >
            <Heart size={13} fill={isLiked ? 'currentColor' : 'none'} />
          </button>
        )}
        <button
          type="button"
          aria-label="Previous song"
          onClick={onPrev}
          className="w-[28px] h-[28px] flex items-center justify-center rounded-[6px] text-ink hover:bg-[#17181c]/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#17181c]"
        >
          <PrevIcon />
        </button>
        <button
          type="button"
          aria-label={isPlaying ? 'Pause song' : 'Play song'}
          onClick={onTogglePlay}
          className="w-[30px] h-[30px] flex items-center justify-center rounded-[6px] bg-[#17181c] text-white hover:bg-[#17181c]/88 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#17181c] focus-visible:outline-offset-2"
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </button>
        <button
          type="button"
          aria-label="Next song"
          onClick={onNext}
          className="w-[28px] h-[28px] flex items-center justify-center rounded-[6px] text-ink hover:bg-[#17181c]/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#17181c]"
        >
          <NextIcon />
        </button>
        <button
          type="button"
          aria-label="Stop and close player"
          onClick={onClose}
          className="w-[24px] h-[24px] ml-[2px] flex items-center justify-center rounded-[5px] text-soft hover:text-ink hover:bg-[#17181c]/8 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#17181c]"
        >
          <CloseIcon />
        </button>
      </div>
    </aside>
  );
}
