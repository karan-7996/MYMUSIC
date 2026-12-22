import { useState } from 'react';
import type { AlbumRecord, PlainMotif } from '../data/records';

interface CoverArtProps {
  record: AlbumRecord;
  size?: 'thumb' | 'wall' | 'sleeve';
  className?: string;
}

function MotifArtwork({ motif, color }: { motif: PlainMotif; color: string }) {
  switch (motif) {
    case 'rings':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
          {[42, 34, 26, 18, 10].map((r) => (
            <circle
              key={r}
              cx="60"
              cy="52"
              r={r}
              fill="none"
              stroke={color}
              strokeWidth="2.2"
              opacity="0.88"
            />
          ))}
        </svg>
      );
    case 'stripes':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
          {[-20, -4, 12, 28, 44, 60, 76, 92].map((x) => (
            <line
              key={x}
              x1={x}
              y1="104"
              x2={x + 62}
              y2="-4"
              stroke={color}
              strokeWidth="6.5"
              opacity="0.8"
            />
          ))}
        </svg>
      );
    case 'sun':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
          <circle cx="50" cy="49" r="21" fill={color} opacity="0.92" />
          <rect x="0" y="55" width="100" height="5" fill={color} opacity="0.65" />
          <rect x="0" y="63" width="100" height="2.6" fill={color} opacity="0.45" />
          <rect x="0" y="69" width="100" height="1.5" fill={color} opacity="0.3" />
        </svg>
      );
    case 'dots': {
      const cols = [20, 35, 50, 65, 80];
      const rows = [32, 46, 60, 72];
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
          {rows.map((y, rIdx) =>
            cols.map((x, cIdx) => {
              const dist = Math.hypot(cIdx - 2, rIdx - 1.5);
              const radius = Math.max(1.4, 5.2 - dist * 1.15);
              return (
                <circle
                  key={`${rIdx}-${cIdx}`}
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={color}
                  opacity="0.85"
                />
              );
            }),
          )}
        </svg>
      );
    }
    case 'wave': {
      const bars = [14, 26, 40, 22, 48, 34, 56, 30, 44, 20, 36, 16];
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
          {bars.map((h, i) => (
            <rect
              key={i}
              x={11 + i * 6.8}
              y={52 - h / 2}
              width="4.2"
              height={h}
              rx="2.1"
              fill={color}
              opacity="0.88"
            />
          ))}
        </svg>
      );
    }
  }
}

export function CoverArt({ record, size = 'sleeve', className = '' }: CoverArtProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (record.illustrated && record.cover && !imgFailed) {
    return (
      <div
        className={`relative w-full h-full overflow-hidden ${className}`}
        style={{ backgroundColor: record.color }}
      >
        <img
          src={record.cover}
          alt={`${record.title} by ${record.artist}`}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover block ${
            record.isVideoThumb ? 'scale-[1.36]' : ''
          }`}
        />
      </div>
    );
  }

  // Plain album drawn sleeve (also clean fallback if an external cover fails)
  const isThumb = size === 'thumb';
  const isWall = size === 'wall';
  const pad = isThumb ? '4px' : isWall ? '9px' : '18px';
  const artistSize = isThumb ? '3.5px' : isWall ? '5.5px' : '8.5px';
  const yearSize = isThumb ? '3.5px' : isWall ? '5.5px' : '8.5px';
  const titleSize = isThumb ? '5px' : isWall ? '11px' : '22px';

  return (
    <div
      className={`relative w-full h-full overflow-hidden flex flex-col justify-between ${className}`}
      style={{
        backgroundColor: record.color,
        color: record.textColor,
        padding: pad,
      }}
    >
      {/* Background geometric motif */}
      <div className="absolute inset-0 pointer-events-none">
        <MotifArtwork motif={record.motif ?? 'rings'} color={record.motifColor} />
      </div>

      {/* Subtle paper grain / edge sheen */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(145deg, rgba(255,255,255,0.14) 0%, transparent 45%, rgba(0,0,0,0.12) 100%)',
        }}
      />

      {/* Top row: artist bold caps top-left, year mono top-right */}
      <div className="relative z-10 flex items-start justify-between gap-2 leading-none">
        <span
          className="font-extrabold uppercase tracking-[0.04em] truncate"
          style={{ fontSize: artistSize }}
        >
          {record.artist}
        </span>
        <span
          className="font-mono shrink-0 opacity-75 tabular-nums"
          style={{ fontSize: yearSize }}
        >
          {record.year}
        </span>
      </div>

      {/* Bottom-left: album title bold */}
      <div className="relative z-10 leading-[0.94] tracking-[-0.03em]">
        <span
          className="font-extrabold block break-words"
          style={{ fontSize: titleSize }}
        >
          {record.title}
        </span>
      </div>
    </div>
  );
}
