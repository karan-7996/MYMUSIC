import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  downloadLibraryJson,
  emptyLibraryData,
  getLibraryStorageKey,
  getSavedActiveEmail,
  getSavedProfiles,
  isValidEmail,
  loadOrCreateLocalLibrary,
  normalizeEmail,
  normalizeLibraryData,
  saveLocalLibrary,
  setSavedActiveEmail,
  type LocalLibraryData,
  type StoredAlbum,
  type StoredSong,
} from '../services/localLibrary';
import { SHELF_RECORDS, type AlbumRecord } from '../data/records';
import {
  ALBUM_NAME_MAX,
  SONG_TITLE_MAX,
  extractYoutubeId,
  hashString,
  hexToMotifTint,
  makeAlbumId,
  pickColorForKey,
  pickMotifForKey,
  slugifyAlbumName,
} from '../utils/youtube';

export type UserAlbum = StoredAlbum;
export type UserSong = StoredSong;

interface AddSongInput {
  youtubeUrl: string;
  title: string;
  albumId: string;
}

interface ActionResult {
  ok: boolean;
  message?: string;
}

interface LibraryContextValue {
  userEmail: string | null;
  userAvatar: string | null;
  savedProfiles: string[];
  profileAvatars: Record<string, string>;
  hasCustomLibrary: boolean;
  albums: UserAlbum[];
  songs: UserSong[];
  /** Records currently displayed in the app (user's JSON if it has albums, else starter 5) */
  records: AlbumRecord[];
  /** Category filter tabs (['All', ...albumNames]) */
  categories: string[];
  likedCount: number;
  isLibraryOpen: boolean;
  openLibrary: () => void;
  closeLibrary: () => void;
  loginWithEmail: (email: string) => ActionResult;
  logout: () => void;
  updateUserAvatar: (avatar: string | null) => ActionResult;
  createAlbum: (name: string) => ActionResult;
  deleteAlbum: (albumId: string) => ActionResult;
  addSong: (input: AddSongInput) => ActionResult;
  removeSong: (song: UserSong) => ActionResult;
  toggleLikeSong: (songId: string) => ActionResult;
  importStarterLibrary: () => ActionResult;
  exportJson: () => ActionResult;
  importJson: (jsonText: string) => ActionResult;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [savedProfiles, setSavedProfiles] = useState<string[]>([]);
  const [libraryData, setLibraryData] = useState<LocalLibraryData>(emptyLibraryData(''));
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);

  const dataRef = useRef<LocalLibraryData>(libraryData);
  dataRef.current = libraryData;

  // Restore last logged-in email automatically on load
  useEffect(() => {
    setSavedProfiles(getSavedProfiles());
    const lastEmail = getSavedActiveEmail();
    if (lastEmail) {
      const { data, profiles } = loadOrCreateLocalLibrary(lastEmail);
      setUserEmail(lastEmail);
      setSavedProfiles(profiles);
      setLibraryData(data);
    }
  }, []);

  const commit = useCallback((nextData: LocalLibraryData): ActionResult => {
    try {
      const saved = saveLocalLibrary(nextData);
      dataRef.current = saved;
      setLibraryData(saved);
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Save failed.' };
    }
  }, []);

  const albums = useMemo(
    () => [...libraryData.albums].sort((a, b) => a.name.localeCompare(b.name)),
    [libraryData.albums],
  );

  const songs = useMemo(
    () => [...libraryData.songs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [libraryData.songs],
  );

  const hasCustomLibrary = Boolean(userEmail && albums.length > 0);
  const userAvatar = userEmail ? libraryData.avatar ?? null : null;

  const profileAvatars = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const email of savedProfiles) {
      if (email === userEmail && userAvatar) {
        map[email] = userAvatar;
        continue;
      }
      try {
        const raw = localStorage.getItem(getLibraryStorageKey(email));
        if (!raw) continue;
        const parsed = JSON.parse(raw) as { avatar?: unknown };
        if (
          typeof parsed.avatar === 'string' &&
          (parsed.avatar.startsWith('data:image/') || parsed.avatar.startsWith('https://'))
        ) {
          map[email] = parsed.avatar;
        }
      } catch {
        // ignore unreadable entries
      }
    }
    return map;
  }, [savedProfiles, userEmail, userAvatar]);

  // Convert email's JSON songs into AlbumRecord[] (or starter 5 before user creates albums)
  const records = useMemo<AlbumRecord[]>(() => {
    if (!hasCustomLibrary) return SHELF_RECORDS;
    return songs.map((song, idx) => {
      const h = hashString(song.youtubeId);
      const spineHeight = 104 + (h % 14);
      const tilt = ((h % 11) - 5) * 0.12;
      return {
        id: song.youtubeId,
        title: song.title,
        artist: song.albumName,
        category: song.albumName,
        albumId: song.albumId,
        liked: Boolean(song.liked),
        isCustom: true,
        year: new Date(song.createdAt).getFullYear() || new Date().getFullYear(),
        color: song.color,
        grade: 'YouTube',
        firstTrack: song.title,
        youtubeId: song.youtubeId,
        cover: `https://i.ytimg.com/vi/${song.youtubeId}/hqdefault.jpg`,
        isVideoThumb: true,
        motif: song.motif,
        illustrated: true,
        wallIndex: idx,
        shelfIndex: idx,
        spineHeight,
        tilt,
        textColor: '#f6f3ec',
        motifColor: hexToMotifTint(song.color),
      };
    });
  }, [hasCustomLibrary, songs]);

  const categories = useMemo<string[]>(() => {
    if (!hasCustomLibrary) return ['All', 'Lover', 'Second'];
    return ['All', ...albums.map((a) => a.name)];
  }, [hasCustomLibrary, albums]);

  const likedCount = useMemo(() => songs.filter((s) => s.liked).length, [songs]);

  const openLibrary = useCallback(() => setIsLibraryOpen(true), []);
  const closeLibrary = useCallback(() => setIsLibraryOpen(false), []);

  const loginWithEmail = useCallback((rawEmail: string): ActionResult => {
    const clean = normalizeEmail(rawEmail);
    if (!clean) {
      return { ok: false, message: 'Please enter your email address.' };
    }
    if (!isValidEmail(clean)) {
      return { ok: false, message: 'Please enter a valid email (e.g. name@gmail.com).' };
    }

    const { data, isNew, profiles } = loadOrCreateLocalLibrary(clean);
    setUserEmail(clean);
    setSavedProfiles(profiles);
    dataRef.current = data;
    setLibraryData(data);

    return {
      ok: true,
      message: isNew
        ? `Personal JSON library created for ${clean}.`
        : `Welcome back! Loaded library for ${clean}.`,
    };
  }, []);

  const logout = useCallback(() => {
    setSavedActiveEmail(null);
    setUserEmail(null);
    const empty = emptyLibraryData('');
    dataRef.current = empty;
    setLibraryData(empty);
  }, []);

  const updateUserAvatar = useCallback(
    (avatar: string | null): ActionResult => {
      if (!userEmail) return { ok: false, message: 'Please sign in with your email first.' };
      const current = dataRef.current;
      const next: LocalLibraryData = {
        ...current,
        avatar: avatar || undefined,
      };
      return commit(next);
    },
    [userEmail, commit],
  );

  const createAlbum = useCallback(
    (rawName: string): ActionResult => {
      if (!userEmail) return { ok: false, message: 'Please sign in with your email first.' };
      const name = rawName.trim();
      if (!name) return { ok: false, message: 'Please enter an album name.' };
      if (name.length > ALBUM_NAME_MAX) {
        return { ok: false, message: `Album name can be at most ${ALBUM_NAME_MAX} characters.` };
      }

      const current = dataRef.current;
      if (current.albums.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
        return { ok: false, message: `"${name}" already exists.` };
      }

      const now = new Date().toISOString();
      const newAlbum: StoredAlbum = {
        id: makeAlbumId(name),
        name,
        slug: slugifyAlbumName(name),
        songCount: 0,
        color: pickColorForKey(name),
        createdAt: now,
        updatedAt: now,
      };

      const res = commit({
        ...current,
        albums: [...current.albums, newAlbum],
      });
      if (!res.ok) return res;
      return { ok: true, message: `"${name}" album created.` };
    },
    [userEmail, commit],
  );

  const deleteAlbum = useCallback(
    (albumId: string): ActionResult => {
      if (!userEmail) return { ok: false, message: 'Please sign in with your email first.' };
      const current = dataRef.current;
      const album = current.albums.find((a) => a.id === albumId);
      if (!album) return { ok: false, message: 'Album not found.' };

      const liveCount = current.songs.filter((s) => s.albumId === albumId).length;
      if (liveCount > 0) {
        return {
          ok: false,
          message: `Cannot delete "${album.name}" while it has ${liveCount} song(s). Remove all songs first.`,
        };
      }

      const res = commit({
        ...current,
        albums: current.albums.filter((a) => a.id !== albumId),
      });
      if (!res.ok) return res;
      return { ok: true, message: `"${album.name}" deleted.` };
    },
    [userEmail, commit],
  );

  const addSong = useCallback(
    (input: AddSongInput): ActionResult => {
      if (!userEmail) return { ok: false, message: 'Please sign in with your email first.' };

      const youtubeId = extractYoutubeId(input.youtubeUrl);
      if (!youtubeId) {
        return { ok: false, message: 'Please enter a valid YouTube link (watch, youtu.be, or shorts).' };
      }

      const title = input.title.trim();
      if (!title) return { ok: false, message: 'Please enter a song title.' };
      if (title.length > SONG_TITLE_MAX) {
        return { ok: false, message: `Title can be at most ${SONG_TITLE_MAX} characters.` };
      }

      const current = dataRef.current;
      const album = current.albums.find((a) => a.id === input.albumId);
      if (!album) return { ok: false, message: 'Please select or create an album first.' };

      // Strict duplicate YouTube link blocking across all albums
      const existingSong = current.songs.find((s) => s.youtubeId === youtubeId);
      if (existingSong) {
        return {
          ok: false,
          message: `Duplicate link blocked — already saved in "${existingSong.albumName}".`,
        };
      }

      const now = new Date().toISOString();
      const newSong: StoredSong = {
        id: youtubeId,
        youtubeId,
        title,
        albumId: album.id,
        albumName: album.name,
        liked: false,
        color: pickColorForKey(youtubeId),
        motif: pickMotifForKey(youtubeId),
        createdAt: now,
        updatedAt: now,
      };

      const res = commit({
        ...current,
        songs: [newSong, ...current.songs],
      });
      if (!res.ok) return res;
      return { ok: true, message: `"${title}" added to ${album.name}!` };
    },
    [userEmail, commit],
  );

  const removeSong = useCallback(
    (song: UserSong): ActionResult => {
      if (!userEmail) return { ok: false, message: 'Please sign in with your email first.' };
      const current = dataRef.current;
      const res = commit({
        ...current,
        songs: current.songs.filter((s) => s.youtubeId !== song.youtubeId),
      });
      if (!res.ok) return res;
      return { ok: true, message: `"${song.title}" removed.` };
    },
    [userEmail, commit],
  );

  const toggleLikeSong = useCallback(
    (songId: string): ActionResult => {
      if (!userEmail) return { ok: false, message: 'Sign in with your email to save likes.' };
      const current = dataRef.current;
      const target = current.songs.find((s) => s.id === songId || s.youtubeId === songId);
      if (!target) {
        return { ok: false, message: 'Load the starter songs or add a song first.' };
      }
      const now = new Date().toISOString();
      const nextSongs = current.songs.map((s) =>
        s.youtubeId === target.youtubeId ? { ...s, liked: !s.liked, updatedAt: now } : s,
      );
      return commit({ ...current, songs: nextSongs });
    },
    [userEmail, commit],
  );

  const importStarterLibrary = useCallback((): ActionResult => {
    if (!userEmail) return { ok: false, message: 'Please sign in with your email first.' };
    const current = dataRef.current;
    if (current.albums.length > 0) {
      return { ok: false, message: 'Library already has albums.' };
    }

    const now = new Date().toISOString();
    const starterAlbums: StoredAlbum[] = ['Lover', 'Second'].map((name) => ({
      id: makeAlbumId(name),
      name,
      slug: slugifyAlbumName(name),
      songCount: 0,
      color: pickColorForKey(name),
      createdAt: now,
      updatedAt: now,
    }));
    const idByName = new Map(starterAlbums.map((a) => [a.name, a.id]));
    const starterSongs: StoredSong[] = SHELF_RECORDS.map((rec, i) => ({
      id: rec.youtubeId,
      youtubeId: rec.youtubeId,
      title: rec.title,
      albumId: idByName.get(rec.category) ?? starterAlbums[0].id,
      albumName: rec.category,
      liked: false,
      color: rec.color,
      motif: rec.motif ?? 'rings',
      createdAt: new Date(Date.now() - i * 1000).toISOString(),
      updatedAt: now,
    }));

    const res = commit({
      email: userEmail,
      ...(current.avatar ? { avatar: current.avatar } : {}),
      version: 1,
      updatedAt: now,
      albums: starterAlbums,
      songs: starterSongs,
    });
    if (!res.ok) return res;
    return { ok: true, message: 'Loaded 2 starter albums and 5 songs into your library.' };
  }, [userEmail, commit]);

  const exportJson = useCallback((): ActionResult => {
    if (!userEmail) return { ok: false, message: 'Please sign in with your email first.' };
    try {
      downloadLibraryJson(dataRef.current);
      return { ok: true, message: 'JSON backup downloaded.' };
    } catch {
      return { ok: false, message: 'Export failed.' };
    }
  }, [userEmail]);

  const importJson = useCallback(
    (jsonText: string): ActionResult => {
      if (!userEmail) return { ok: false, message: 'Please sign in with your email first.' };
      try {
        const parsed = JSON.parse(jsonText);
        const normalized = normalizeLibraryData(parsed, userEmail);
        const res = commit(normalized);
        if (!res.ok) return res;
        return {
          ok: true,
          message: `Imported ${normalized.albums.length} album(s) & ${normalized.songs.length} song(s)!`,
        };
      } catch {
        return { ok: false, message: 'Invalid JSON file.' };
      }
    },
    [userEmail, commit],
  );

  const value = useMemo<LibraryContextValue>(
    () => ({
      userEmail,
      userAvatar,
      savedProfiles,
      profileAvatars,
      hasCustomLibrary,
      albums,
      songs,
      records,
      categories,
      likedCount,
      isLibraryOpen,
      openLibrary,
      closeLibrary,
      loginWithEmail,
      logout,
      updateUserAvatar,
      createAlbum,
      deleteAlbum,
      addSong,
      removeSong,
      toggleLikeSong,
      importStarterLibrary,
      exportJson,
      importJson,
    }),
    [
      userEmail,
      userAvatar,
      savedProfiles,
      profileAvatars,
      hasCustomLibrary,
      albums,
      songs,
      records,
      categories,
      likedCount,
      isLibraryOpen,
      openLibrary,
      closeLibrary,
      loginWithEmail,
      logout,
      updateUserAvatar,
      createAlbum,
      deleteAlbum,
      addSong,
      removeSong,
      toggleLikeSong,
      importStarterLibrary,
      exportJson,
      importJson,
    ],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used inside LibraryProvider');
  }
  return ctx;
}
