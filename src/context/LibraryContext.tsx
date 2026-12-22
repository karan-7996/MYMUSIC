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
import type { User } from 'firebase/auth';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logoutAuth,
} from '../firebase';
import {
  DriveAuthError,
  emptyLibraryData,
  loadDriveLibrary,
  saveDriveLibrary,
  type DriveLibraryData,
  type StoredAlbum,
  type StoredSong,
} from '../services/driveLibrary';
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
  user: User | null;
  authReady: boolean;
  needsDriveReconnect: boolean;
  libraryLoading: boolean;
  isSyncing: boolean;
  driveError: string | null;
  hasCloudLibrary: boolean;
  cloudAlbums: UserAlbum[];
  cloudSongs: UserSong[];
  /** Records currently displayed in the app (Drive if connected & has albums, else starter 5) */
  records: AlbumRecord[];
  /** Category filter tabs (['All', ...albumNames]) */
  categories: string[];
  likedCount: number;
  isLibraryOpen: boolean;
  openLibrary: () => void;
  closeLibrary: () => void;
  signInWithGoogle: () => Promise<ActionResult>;
  logout: () => Promise<void>;
  retryLoadDrive: () => Promise<void>;
  createAlbum: (name: string) => Promise<ActionResult>;
  deleteAlbum: (albumId: string) => Promise<ActionResult>;
  addSong: (input: AddSongInput) => Promise<ActionResult>;
  removeSong: (song: UserSong) => Promise<ActionResult>;
  toggleLikeSong: (songId: string) => Promise<ActionResult>;
  importStarterLibrary: () => Promise<ActionResult>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsDriveReconnect, setNeedsDriveReconnect] = useState(false);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [libraryData, setLibraryData] = useState<DriveLibraryData>(emptyLibraryData());
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);

  const fileIdRef = useRef<string | null>(null);
  const dataRef = useRef<DriveLibraryData>(libraryData);
  dataRef.current = libraryData;

  const fetchFromDrive = useCallback(async (token: string) => {
    setLibraryLoading(true);
    setDriveError(null);
    try {
      const { fileId, data } = await loadDriveLibrary(token);
      fileIdRef.current = fileId;
      setLibraryData(data);
      setNeedsDriveReconnect(false);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearAccessToken();
        setNeedsDriveReconnect(true);
        setDriveError(err.message);
      } else {
        setDriveError(err instanceof Error ? err.message : 'Could not load Google Drive library.');
      }
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  // Track Firebase Auth readiness & in-memory token state
  useEffect(() => {
    const unsub = initAuth((nextUser, token) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        fileIdRef.current = null;
        setLibraryData(emptyLibraryData());
        setNeedsDriveReconnect(false);
        setDriveError(null);
        setLibraryLoading(false);
      } else if (token) {
        setNeedsDriveReconnect(false);
        void fetchFromDrive(token);
      } else {
        // Reloaded session: Firebase user exists, in-memory Drive token needs fresh consent
        setNeedsDriveReconnect(true);
        setLibraryLoading(false);
      }
    });
    return unsub;
  }, [fetchFromDrive]);

  const commitToDrive = useCallback(
    async (nextData: DriveLibraryData): Promise<ActionResult> => {
      const token = getAccessToken();
      if (!token) {
        setNeedsDriveReconnect(true);
        return { ok: false, message: 'Google Drive reconnect karo (Sign in with Google).' };
      }

      setIsSyncing(true);
      setDriveError(null);
      try {
        const saved = await saveDriveLibrary(token, fileIdRef.current, nextData);
        fileIdRef.current = saved.fileId;
        setLibraryData(saved.data);
        return { ok: true };
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setNeedsDriveReconnect(true);
          setDriveError(err.message);
          return { ok: false, message: err.message };
        }
        const msg = err instanceof Error ? err.message : 'Failed to save to Google Drive.';
        setDriveError(msg);
        return { ok: false, message: msg };
      } finally {
        setIsSyncing(false);
      }
    },
    [],
  );

  const cloudAlbums = useMemo(
    () => [...libraryData.albums].sort((a, b) => a.name.localeCompare(b.name)),
    [libraryData.albums],
  );

  const cloudSongs = useMemo(
    () =>
      [...libraryData.songs].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      ),
    [libraryData.songs],
  );

  const hasCloudLibrary = Boolean(user && !needsDriveReconnect && cloudAlbums.length > 0);

  // Convert Drive songs into AlbumRecord[] for the Record Wall (or fallback to starter 5)
  const records = useMemo<AlbumRecord[]>(() => {
    if (!hasCloudLibrary) return SHELF_RECORDS;
    return cloudSongs.map((song, idx) => {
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
  }, [hasCloudLibrary, cloudSongs]);

  const categories = useMemo<string[]>(() => {
    if (!hasCloudLibrary) return ['All', 'Lover', 'Second'];
    return ['All', ...cloudAlbums.map((a) => a.name)];
  }, [hasCloudLibrary, cloudAlbums]);

  const likedCount = useMemo(
    () => cloudSongs.filter((s) => s.liked).length,
    [cloudSongs],
  );

  const openLibrary = useCallback(() => setIsLibraryOpen(true), []);
  const closeLibrary = useCallback(() => setIsLibraryOpen(false), []);

  const signInWithGoogle = useCallback(async (): Promise<ActionResult> => {
    try {
      const { user: signedUser, accessToken } = await googleSignIn();
      setUser(signedUser);
      setNeedsDriveReconnect(false);
      await fetchFromDrive(accessToken);
      return { ok: true };
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, message: 'Sign-in cancel ho gaya.' };
      }
      if (code === 'auth/popup-blocked') {
        return {
          ok: false,
          message: 'Browser ne login popup block kar diya. Pop-ups allow karke dobara try karo.',
        };
      }
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        return {
          ok: false,
          message: `Ye domain ("${host}") Firebase Authorized Domains me add nahi hai. Firebase Console → Authentication → Settings → Authorized domains me "${host}" add karo.`,
        };
      }
      const msg =
        err instanceof Error ? err.message : 'Google sign-in nahi ho paya. Please allow pop-ups and retry.';
      return { ok: false, message: msg };
    }
  }, [fetchFromDrive]);

  const retryLoadDrive = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      await signInWithGoogle();
      return;
    }
    await fetchFromDrive(token);
  }, [fetchFromDrive, signInWithGoogle]);

  const logout = useCallback(async () => {
    fileIdRef.current = null;
    setLibraryData(emptyLibraryData());
    setNeedsDriveReconnect(false);
    setDriveError(null);
    await logoutAuth();
  }, []);

  const createAlbum = useCallback(
    async (rawName: string): Promise<ActionResult> => {
      if (!user || needsDriveReconnect) {
        return { ok: false, message: 'Pehle Google Drive se sign in karo.' };
      }
      const name = rawName.trim();
      if (!name) return { ok: false, message: 'Album ka naam likho.' };
      if (name.length > ALBUM_NAME_MAX) {
        return { ok: false, message: `Album naam max ${ALBUM_NAME_MAX} characters ka ho.` };
      }
      const current = dataRef.current;
      if (current.albums.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
        return { ok: false, message: `"${name}" album pehle se bana hai.` };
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

      const res = await commitToDrive({
        ...current,
        albums: [...current.albums, newAlbum],
      });
      if (!res.ok) return res;
      return { ok: true, message: `"${name}" Google Drive me save ho gaya!` };
    },
    [user, needsDriveReconnect, commitToDrive],
  );

  const deleteAlbum = useCallback(
    async (albumId: string): Promise<ActionResult> => {
      if (!user || needsDriveReconnect) {
        return { ok: false, message: 'Pehle Google Drive se sign in karo.' };
      }
      const current = dataRef.current;
      const album = current.albums.find((a) => a.id === albumId);
      if (!album) return { ok: false, message: 'Album nahi mila.' };

      const liveCount = current.songs.filter((s) => s.albumId === albumId).length;
      if (album.songCount > 0 || liveCount > 0) {
        return {
          ok: false,
          message: `"${album.name}" delete nahi ho sakta — isme abhi ${liveCount} song(s) hain.`,
        };
      }

      const res = await commitToDrive({
        ...current,
        albums: current.albums.filter((a) => a.id !== albumId),
      });
      if (!res.ok) return res;
      return { ok: true, message: `"${album.name}" delete ho gaya.` };
    },
    [user, needsDriveReconnect, commitToDrive],
  );

  const addSong = useCallback(
    async (input: AddSongInput): Promise<ActionResult> => {
      if (!user || needsDriveReconnect) {
        return { ok: false, message: 'Pehle Google Drive se sign in karo.' };
      }

      const youtubeId = extractYoutubeId(input.youtubeUrl);
      if (!youtubeId) {
        return { ok: false, message: 'Valid YouTube link daalo (watch, youtu.be, ya shorts).' };
      }

      const title = input.title.trim();
      if (!title) return { ok: false, message: 'Song ka title likho.' };
      if (title.length > SONG_TITLE_MAX) {
        return { ok: false, message: `Title max ${SONG_TITLE_MAX} characters ka ho.` };
      }

      const current = dataRef.current;
      const album = current.albums.find((a) => a.id === input.albumId);
      if (!album) return { ok: false, message: 'Pehle ek album select ya create karo.' };

      // Strict duplicate YouTube link blocking across all albums
      const existingSong = current.songs.find((s) => s.youtubeId === youtubeId);
      if (existingSong) {
        return {
          ok: false,
          message: `Same YouTube link pehle se "${existingSong.albumName}" me added hai!`,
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

      const res = await commitToDrive({
        ...current,
        songs: [newSong, ...current.songs],
      });
      if (!res.ok) return res;
      return { ok: true, message: `"${title}" added to ${album.name}!` };
    },
    [user, needsDriveReconnect, commitToDrive],
  );

  const removeSong = useCallback(
    async (song: UserSong): Promise<ActionResult> => {
      if (!user || needsDriveReconnect) {
        return { ok: false, message: 'Pehle Google Drive se sign in karo.' };
      }
      const current = dataRef.current;
      const res = await commitToDrive({
        ...current,
        songs: current.songs.filter((s) => s.youtubeId !== song.youtubeId),
      });
      if (!res.ok) return res;
      return { ok: true, message: `"${song.title}" removed.` };
    },
    [user, needsDriveReconnect, commitToDrive],
  );

  const toggleLikeSong = useCallback(
    async (songId: string): Promise<ActionResult> => {
      if (!user || needsDriveReconnect) {
        return { ok: false, message: 'Like save karne ke liye Google Drive se sign in karo.' };
      }
      const current = dataRef.current;
      const target = current.songs.find((s) => s.id === songId || s.youtubeId === songId);
      if (!target) {
        return { ok: false, message: 'Pehle starter songs import karo ya naya song add karo.' };
      }

      const now = new Date().toISOString();
      const nextSongs = current.songs.map((s) =>
        s.youtubeId === target.youtubeId ? { ...s, liked: !s.liked, updatedAt: now } : s,
      );
      return commitToDrive({ ...current, songs: nextSongs });
    },
    [user, needsDriveReconnect, commitToDrive],
  );

  // One-click starter import saved directly into the user's Google Drive JSON
  const importStarterLibrary = useCallback(async (): Promise<ActionResult> => {
    if (!user || needsDriveReconnect) {
      return { ok: false, message: 'Pehle Google Drive se sign in karo.' };
    }
    const current = dataRef.current;
    if (current.albums.length > 0) {
      return { ok: false, message: 'Library already initialized.' };
    }

    const now = new Date().toISOString();
    const albumNames = ['Lover', 'Second'];
    const albums: StoredAlbum[] = albumNames.map((name) => ({
      id: makeAlbumId(name),
      name,
      slug: slugifyAlbumName(name),
      songCount: 0,
      color: pickColorForKey(name),
      createdAt: now,
      updatedAt: now,
    }));

    const albumIdByName = new Map(albums.map((a) => [a.name, a.id]));
    const songs: StoredSong[] = SHELF_RECORDS.map((rec, i) => ({
      id: rec.youtubeId,
      youtubeId: rec.youtubeId,
      title: rec.title,
      albumId: albumIdByName.get(rec.category) ?? albums[0].id,
      albumName: rec.category,
      liked: false,
      color: rec.color,
      motif: rec.motif ?? 'rings',
      createdAt: new Date(Date.now() - i * 1000).toISOString(),
      updatedAt: now,
    }));

    const res = await commitToDrive({
      version: 1,
      updatedAt: now,
      albums,
      songs,
    });
    if (!res.ok) return res;
    return { ok: true, message: 'Starter 2 albums aur 5 songs aapke Google Drive me save ho gaye!' };
  }, [user, needsDriveReconnect, commitToDrive]);

  const value = useMemo<LibraryContextValue>(
    () => ({
      user,
      authReady,
      needsDriveReconnect,
      libraryLoading,
      isSyncing,
      driveError,
      hasCloudLibrary,
      cloudAlbums,
      cloudSongs,
      records,
      categories,
      likedCount,
      isLibraryOpen,
      openLibrary,
      closeLibrary,
      signInWithGoogle,
      logout,
      retryLoadDrive,
      createAlbum,
      deleteAlbum,
      addSong,
      removeSong,
      toggleLikeSong,
      importStarterLibrary,
    }),
    [
      user,
      authReady,
      needsDriveReconnect,
      libraryLoading,
      isSyncing,
      driveError,
      hasCloudLibrary,
      cloudAlbums,
      cloudSongs,
      records,
      categories,
      likedCount,
      isLibraryOpen,
      openLibrary,
      closeLibrary,
      signInWithGoogle,
      logout,
      retryLoadDrive,
      createAlbum,
      deleteAlbum,
      addSong,
      removeSong,
      toggleLikeSong,
      importStarterLibrary,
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
