import type { PlainMotif } from '../data/records';

export const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_\-]{11}$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const SLUG_REGEX = /^[a-z0-9_\-]+$/;

export const ALBUM_NAME_MAX = 40;
export const SONG_TITLE_MAX = 120;

const SLEEVE_COLORS = [
  '#c84b31',
  '#8f241f',
  '#2c6e6a',
  '#24325c',
  '#9a6d18',
  '#35524a',
  '#6b3a5b',
  '#465a78',
  '#a64d2b',
  '#3c4a3e',
];

const MOTIFS: PlainMotif[] = ['sun', 'rings', 'wave', 'dots', 'stripes'];

/**
 * Extracts and validates the canonical 11-character YouTube video ID from any
 * standard YouTube URL format (watch, youtu.be, shorts, embed, live, music) or raw ID.
 */
export function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const url = new URL(candidate);
    const host = url.hostname.replace(/^www\./i, '').replace(/^m\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0] ?? '';
      return YOUTUBE_ID_REGEX.test(seg) ? seg : null;
    }

    if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      const v = url.searchParams.get('v');
      if (v && YOUTUBE_ID_REGEX.test(v)) {
        return v;
      }

      const segments = url.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        ['embed', 'shorts', 'live', 'v'].includes(segments[0].toLowerCase()) &&
        YOUTUBE_ID_REGEX.test(segments[1])
      ) {
        return segments[1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function pickColorForKey(key: string): string {
  return SLEEVE_COLORS[hashString(key) % SLEEVE_COLORS.length];
}

export function pickMotifForKey(key: string): PlainMotif {
  return MOTIFS[hashString(`${key}-motif`) % MOTIFS.length];
}

export function slugifyAlbumName(name: string): string {
  const ascii = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  if (ascii && SLUG_REGEX.test(ascii)) {
    return ascii;
  }
  return `album-${hashString(name).toString(36).slice(0, 8)}`;
}

export function makeAlbumId(name: string): string {
  const base = slugifyAlbumName(name).slice(0, 24);
  const suffix = Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 5);
  return `${base}-${suffix}`;
}

export function hexToMotifTint(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 'rgba(255, 255, 255, 0.25)';
  const r = Math.min(255, parseInt(clean.slice(0, 2), 16) + 54);
  const g = Math.min(255, parseInt(clean.slice(2, 4), 16) + 54);
  const b = Math.min(255, parseInt(clean.slice(4, 6), 16) + 54);
  return `rgb(${r}, ${g}, ${b})`;
}
