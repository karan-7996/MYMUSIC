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

export interface DriveLibraryData {
  version: 1;
  updatedAt: string;
  albums: StoredAlbum[];
  songs: StoredSong[];
}

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive session expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

const LIBRARY_FILE_NAME = 'record-wall-library.json';
const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

export function emptyLibraryData(): DriveLibraryData {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    albums: [],
    songs: [],
  };
}

function normalizeLibraryData(raw: unknown): DriveLibraryData {
  if (!raw || typeof raw !== 'object') {
    return emptyLibraryData();
  }
  const obj = raw as Partial<DriveLibraryData>;
  const rawAlbums = Array.isArray(obj.albums) ? obj.albums : [];
  const rawSongs = Array.isArray(obj.songs) ? obj.songs : [];

  const albums: StoredAlbum[] = rawAlbums
    .filter((a): a is StoredAlbum => Boolean(a && typeof a.id === 'string' && typeof a.name === 'string'))
    .map((a) => ({
      id: a.id,
      name: a.name,
      slug: typeof a.slug === 'string' ? a.slug : a.id,
      songCount: 0,
      color: typeof a.color === 'string' ? a.color : '#2c6e6a',
      createdAt: typeof a.createdAt === 'string' ? a.createdAt : new Date().toISOString(),
      updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : new Date().toISOString(),
    }));

  const albumIds = new Set(albums.map((a) => a.id));
  const seenYoutubeIds = new Set<string>();
  const songs: StoredSong[] = [];

  for (const s of rawSongs) {
    if (!s || typeof s.youtubeId !== 'string' || typeof s.title !== 'string') continue;
    if (seenYoutubeIds.has(s.youtubeId)) continue;
    if (!albumIds.has(s.albumId)) continue;
    seenYoutubeIds.add(s.youtubeId);
    songs.push({
      id: s.youtubeId,
      youtubeId: s.youtubeId,
      title: s.title,
      albumId: s.albumId,
      albumName: typeof s.albumName === 'string' ? s.albumName : 'Album',
      liked: Boolean(s.liked),
      color: typeof s.color === 'string' ? s.color : '#c84b31',
      motif: s.motif ?? 'rings',
      createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
      updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
    });
  }

  // Recompute exact live songCount per album
  const counts = new Map<string, number>();
  for (const s of songs) {
    counts.set(s.albumId, (counts.get(s.albumId) ?? 0) + 1);
  }
  const syncedAlbums = albums.map((a) => ({
    ...a,
    songCount: counts.get(a.id) ?? 0,
  }));

  return {
    version: 1,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    albums: syncedAlbums,
    songs,
  };
}

async function handleResponseError(res: Response, fallback: string): Promise<never> {
  if (res.status === 401) {
    throw new DriveAuthError('Google Drive session expired. Please reconnect.');
  }
  if (res.status === 403) {
    throw new DriveAuthError('Google Drive access was denied. Please reconnect and allow permission.');
  }
  let detail = '';
  try {
    const json = (await res.json()) as { error?: { message?: string } };
    detail = json?.error?.message ?? '';
  } catch {
    // ignore parse failure
  }
  throw new Error(detail ? `${fallback}: ${detail}` : fallback);
}

export async function findLibraryFileId(accessToken: string): Promise<string | null> {
  const q = encodeURIComponent(`name = '${LIBRARY_FILE_NAME}' and trashed = false`);
  const url = `${DRIVE_FILES_API}?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)&pageSize=5`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    await handleResponseError(res, 'Failed to read Google Drive');
  }
  const body = (await res.json()) as { files?: Array<{ id?: string }> };
  return body.files?.[0]?.id ?? null;
}

export async function loadDriveLibrary(
  accessToken: string,
): Promise<{ fileId: string | null; data: DriveLibraryData }> {
  const fileId = await findLibraryFileId(accessToken);
  if (!fileId) {
    return { fileId: null, data: emptyLibraryData() };
  }

  const res = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    await handleResponseError(res, 'Failed to download library from Google Drive');
  }
  const text = await res.text();
  if (!text.trim()) {
    return { fileId, data: emptyLibraryData() };
  }
  try {
    return { fileId, data: normalizeLibraryData(JSON.parse(text)) };
  } catch {
    return { fileId, data: emptyLibraryData() };
  }
}

export async function saveDriveLibrary(
  accessToken: string,
  existingFileId: string | null,
  data: DriveLibraryData,
): Promise<{ fileId: string; data: DriveLibraryData }> {
  const normalized: DriveLibraryData = normalizeLibraryData({
    ...data,
    version: 1,
    updatedAt: new Date().toISOString(),
  });
  const payload = JSON.stringify(normalized, null, 2);

  if (existingFileId) {
    const res = await fetch(
      `${DRIVE_UPLOAD_API}/${encodeURIComponent(existingFileId)}?uploadType=media&fields=id`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: payload,
      },
    );
    if (!res.ok) {
      await handleResponseError(res, 'Failed to save library to Google Drive');
    }
    const json = (await res.json()) as { id?: string };
    return { fileId: json.id ?? existingFileId, data: normalized };
  }

  // Create new hidden config file inside the user's private appDataFolder
  const boundary = '-------RecordWallBoundary' + Date.now().toString(36);
  const metadata = JSON.stringify({
    name: LIBRARY_FILE_NAME,
    parents: ['appDataFolder'],
    mimeType: 'application/json',
  });

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    payload,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!res.ok) {
    await handleResponseError(res, 'Failed to create library file in Google Drive');
  }
  const json = (await res.json()) as { id?: string };
  if (!json.id) {
    throw new Error('Google Drive did not return a file ID.');
  }
  return { fileId: json.id, data: normalized };
}
