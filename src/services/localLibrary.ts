import type { PlainMotif } from '../data/records';

export interface StoredAlbum {
  id: string;
  name: string;
  slug: string;
  songCount: number;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSong {
  id: string; // Equals youtubeId to guarantee uniqueness
  youtubeId: string;
  title: string;
  albumId: string;
  albumName: string;
  liked: boolean;
  color: string;
  motif: PlainMotif;
  createdAt: string;
  updatedAt: string;
}

export interface LocalLibraryData {
  email: string;
  avatar?: string;
  version: 1;
  updatedAt: string;
  albums: StoredAlbum[];
  songs: StoredSong[];
}

const ACTIVE_EMAIL_KEY = 'record_wall_active_email_v1';
const PROFILES_KEY = 'record_wall_profiles_v1';
const LIBRARY_PREFIX = 'record_wall_library_v1:';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function getLibraryStorageKey(email: string): string {
  return `${LIBRARY_PREFIX}${normalizeEmail(email)}`;
}

export function emptyLibraryData(email: string): LocalLibraryData {
  return {
    email: normalizeEmail(email),
    version: 1,
    updatedAt: new Date().toISOString(),
    albums: [],
    songs: [],
  };
}

export function normalizeLibraryData(raw: unknown, email: string): LocalLibraryData {
  const cleanEmail = normalizeEmail(email);
  if (!raw || typeof raw !== 'object') {
    return emptyLibraryData(cleanEmail);
  }
  const obj = raw as Partial<LocalLibraryData>;
  const rawAlbums = Array.isArray(obj.albums) ? obj.albums : [];
  const rawSongs = Array.isArray(obj.songs) ? obj.songs : [];

  const seenAlbumIds = new Set<string>();
  const albums: StoredAlbum[] = [];
  for (const a of rawAlbums) {
    if (!a || typeof a.id !== 'string' || typeof a.name !== 'string') continue;
    if (seenAlbumIds.has(a.id)) continue;
    seenAlbumIds.add(a.id);
    albums.push({
      id: a.id,
      name: a.name.trim(),
      slug: typeof a.slug === 'string' ? a.slug : a.id,
      songCount: 0,
      color: typeof a.color === 'string' ? a.color : '#2c6e6a',
      createdAt: typeof a.createdAt === 'string' ? a.createdAt : new Date().toISOString(),
      updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : new Date().toISOString(),
    });
  }

  const albumById = new Map(albums.map((a) => [a.id, a]));
  const seenYoutubeIds = new Set<string>();
  const songs: StoredSong[] = [];

  for (const s of rawSongs) {
    if (!s || typeof s.youtubeId !== 'string' || typeof s.title !== 'string') continue;
    if (seenYoutubeIds.has(s.youtubeId)) continue;
    const parent = albumById.get(s.albumId);
    if (!parent) continue;
    seenYoutubeIds.add(s.youtubeId);
    songs.push({
      id: s.youtubeId,
      youtubeId: s.youtubeId,
      title: s.title.trim(),
      albumId: s.albumId,
      albumName: parent.name,
      liked: Boolean(s.liked),
      color: typeof s.color === 'string' ? s.color : '#c84b31',
      motif: s.motif ?? 'rings',
      createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
      updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
    });
  }

  const counts = new Map<string, number>();
  for (const s of songs) {
    counts.set(s.albumId, (counts.get(s.albumId) ?? 0) + 1);
  }

  const rawAvatar =
    typeof obj.avatar === 'string' &&
    (obj.avatar.startsWith('data:image/') || obj.avatar.startsWith('https://')) &&
    obj.avatar.length <= 200_000
      ? obj.avatar
      : undefined;

  return {
    email: cleanEmail,
    ...(rawAvatar ? { avatar: rawAvatar } : {}),
    version: 1,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    albums: albums.map((a) => ({ ...a, songCount: counts.get(a.id) ?? 0 })),
    songs,
  };
}

export function getSavedActiveEmail(): string | null {
  try {
    const val = localStorage.getItem(ACTIVE_EMAIL_KEY);
    return val && isValidEmail(val) ? normalizeEmail(val) : null;
  } catch {
    return null;
  }
}

export function setSavedActiveEmail(email: string | null): void {
  try {
    if (!email) {
      localStorage.removeItem(ACTIVE_EMAIL_KEY);
    } else {
      localStorage.setItem(ACTIVE_EMAIL_KEY, normalizeEmail(email));
    }
  } catch {
    // ignore storage errors
  }
}

export function getSavedProfiles(): string[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string' && isValidEmail(x));
  } catch {
    return [];
  }
}

function rememberProfile(email: string): string[] {
  const clean = normalizeEmail(email);
  const next = [clean, ...getSavedProfiles().filter((p) => p !== clean)].slice(0, 10);
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

/**
 * Loads an email's JSON file from localStorage.
 * If no JSON file exists yet for this email, automatically creates one.
 */
export function loadOrCreateLocalLibrary(email: string): {
  data: LocalLibraryData;
  isNew: boolean;
  profiles: string[];
} {
  const clean = normalizeEmail(email);
  const key = getLibraryStorageKey(clean);
  const profiles = rememberProfile(clean);
  setSavedActiveEmail(clean);

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const normalized = normalizeLibraryData(JSON.parse(raw), clean);
      return { data: normalized, isNew: false, profiles };
    }
  } catch {
    // fallback to creating a fresh JSON file
  }

  const fresh = emptyLibraryData(clean);
  saveLocalLibrary(fresh);
  return { data: fresh, isNew: true, profiles };
}

export function saveLocalLibrary(data: LocalLibraryData): LocalLibraryData {
  const normalized = normalizeLibraryData(
    {
      ...data,
      updatedAt: new Date().toISOString(),
    },
    data.email,
  );
  try {
    localStorage.setItem(getLibraryStorageKey(normalized.email), JSON.stringify(normalized, null, 2));
  } catch {
    throw new Error('Could not save JSON in browser storage (storage might be full).');
  }
  return normalized;
}

export function getExportFileName(email: string): string {
  const safe = normalizeEmail(email).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${safe || 'my'}-record-wall.json`;
}

export function downloadLibraryJson(data: LocalLibraryData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = getExportFileName(data.email);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
