import { useEffect, useState } from 'react';
import { hashString } from '../utils/youtube';

const AVATAR_PALETTE = [
  '#0b3fa8',
  '#2c6e6a',
  '#8f241f',
  '#5e4b8b',
  '#b5651d',
  '#355c7d',
  '#6c5b7b',
  '#2d5a27',
];

const gravatarHashCache = new Map<string, string>();
const gravatarMissingCache = new Set<string>();

async function computeSha256Hex(input: string): Promise<string> {
  const normalized = input.trim().toLowerCase();
  const cached = gravatarHashCache.get(normalized);
  if (cached) return cached;

  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return '';
  }

  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  gravatarHashCache.set(normalized, hex);
  return hex;
}

export function getInitialBgColor(email: string): string {
  const h = hashString(email.trim().toLowerCase());
  return AVATAR_PALETTE[Math.abs(h) % AVATAR_PALETTE.length];
}

/**
 * Center-crops and compresses an uploaded image to a tiny 160x160 JPEG data URL
 * so it fits comfortably inside the user's localStorage JSON library & backups.
 */
export function resizeImageToAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is unavailable in this browser.'));
          return;
        }

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        try {
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch {
          reject(new Error('Could not process image.'));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface UserAvatarProps {
  email?: string | null;
  customAvatar?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
}

export function UserAvatar({
  email,
  customAvatar,
  name,
  size = 34,
  className = '',
}: UserAvatarProps) {
  const cleanEmail = email?.trim().toLowerCase() ?? '';
  const [gravatarUrl, setGravatarUrl] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    if (customAvatar || !cleanEmail || gravatarMissingCache.has(cleanEmail)) {
      setGravatarUrl(null);
      return;
    }

    let cancelled = false;
    computeSha256Hex(cleanEmail)
      .then((hex) => {
        if (cancelled || !hex) return;
        setGravatarUrl(`https://www.gravatar.com/avatar/${hex}?d=404&s=${Math.max(80, size * 2)}`);
      })
      .catch(() => {
        if (!cancelled) setGravatarUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [cleanEmail, customAvatar, size]);

  const activeSrc = customAvatar || (!imgFailed ? gravatarUrl : null);
  const label = (name || cleanEmail || 'U').trim();
  const initial = (label[0] || 'U').toUpperCase();
  const bg = cleanEmail ? getInitialBgColor(cleanEmail) : '#17181c';
  const fontSize = Math.max(9, Math.round(size * 0.4));

  return (
    <div
      className={`rounded-full overflow-hidden shrink-0 flex items-center justify-center select-none ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: bg,
      }}
      aria-hidden="true"
    >
      {activeSrc ? (
        <img
          src={activeSrc}
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => {
            if (!customAvatar && cleanEmail) {
              gravatarMissingCache.add(cleanEmail);
            }
            setImgFailed(true);
          }}
          className="w-full h-full object-cover"
        />
      ) : (
        <span
          className="font-semibold text-white leading-none"
          style={{ fontSize: `${fontSize}px` }}
        >
          {initial}
        </span>
      )}
    </div>
  );
}
