import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { SHELF_RECORDS, type AlbumRecord, type PlainMotif } from '../data/records';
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

export interface UserAlbum {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  songCount: number;
  color: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserSong {
  id: string; // Equals youtubeId
  ownerId: string;
  youtubeId: string;
  title: string;
  albumId: string;
  albumName: string;
  liked: boolean;
  color: string;
  motif: PlainMotif;
  createdAt?: unknown;
  updatedAt?: unknown;
}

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
  libraryLoading: boolean;
  hasCloudLibrary: boolean;
  cloudAlbums: UserAlbum[];
  cloudSongs: UserSong[];
  /** Records currently displayed in the app (cloud if user has saved albums, else starter 5) */
  records: AlbumRecord[];
  /** Category filter tabs (['All', ...albumNames]) */
  categories: string[];
  likedCount: number;
  isLibraryOpen: boolean;
  openLibrary: () => void;
  closeLibrary: () => void;
  signInWithGoogle: () => Promise<ActionResult>;
  logout: () => Promise<void>;
  createAlbum: (name: string) => Promise<ActionResult>;
  deleteAlbum: (albumId: string) => Promise<ActionResult>;
  addSong: (input: AddSongInput) => Promise<ActionResult>;
  removeSong: (song: UserSong) => Promise<ActionResult>;
  toggleLikeSong: (songId: string) => Promise<ActionResult>;
  importStarterLibrary: () => Promise<ActionResult>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

class DuplicateSongError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DuplicateSongError';
  }
}

class UserValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserValidationError';
  }
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [cloudAlbums, setCloudAlbums] = useState<UserAlbum[]>([]);
  const [cloudSongs, setCloudSongs] = useState<UserSong[]>([]);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);

  // Track Firebase Auth readiness
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudAlbums([]);
        setCloudSongs([]);
        setLibraryLoading(false);
      }
    });
    return unsub;
  }, []);

  // Subscribe to signed-in user's private albums & songs
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;

    setLibraryLoading(true);
    let albumsLoaded = false;
    let songsLoaded = false;
    const markDone = () => {
      if (albumsLoaded && songsLoaded) {
        setLibraryLoading(false);
      }
    };

    const albumsPath = `users/${uid}/albums`;
    const albumsQuery = query(
      collection(db, albumsPath),
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubAlbums = onSnapshot(
      albumsQuery,
      (snap) => {
        const list: UserAlbum[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<UserAlbum, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setCloudAlbums(list);
        albumsLoaded = true;
        markDone();
      },
      (err) => {
        setLibraryLoading(false);
        handleFirestoreError(err, OperationType.LIST, albumsPath);
      },
    );

    const songsPath = `users/${uid}/songs`;
    const songsQuery = query(
      collection(db, songsPath),
      where('ownerId', '==', uid),
      limit(500),
    );
    const unsubSongs = onSnapshot(
      songsQuery,
      (snap) => {
        const list: UserSong[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<UserSong, 'id'>),
        }));
        list.sort((a, b) => {
          const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setCloudSongs(list);
        songsLoaded = true;
        markDone();
      },
      (err) => {
        setLibraryLoading(false);
        handleFirestoreError(err, OperationType.LIST, songsPath);
      },
    );

    return () => {
      unsubAlbums();
      unsubSongs();
    };
  }, [authReady, uid]);

  const hasCloudLibrary = Boolean(user && cloudAlbums.length > 0);

  // Build dynamic AlbumRecord[] from Firestore (or fallback to starter 5)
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
        year: new Date().getFullYear(),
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
      await signInWithPopup(auth, googleProvider);
      return { ok: true };
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, message: 'Login cancel ho gaya.' };
      }
      return { ok: false, message: 'Google login nahi ho paya. Please retry.' };
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const createAlbum = useCallback(
    async (rawName: string): Promise<ActionResult> => {
      if (!user) return { ok: false, message: 'Pehle Google se login karo.' };
      const name = rawName.trim();
      if (!name) return { ok: false, message: 'Album ka naam likho.' };
      if (name.length > ALBUM_NAME_MAX) {
        return { ok: false, message: `Album naam max ${ALBUM_NAME_MAX} characters ka ho.` };
      }
      if (cloudAlbums.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
        return { ok: false, message: `"${name}" album pehle se bana hai.` };
      }

      const albumId = makeAlbumId(name);
      const path = `users/${user.uid}/albums/${albumId}`;
      try {
        await setDoc(doc(db, path), {
          ownerId: user.uid,
          name,
          slug: slugifyAlbumName(name),
          songCount: 0,
          color: pickColorForKey(name),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return { ok: true, message: `"${name}" album ban gaya!` };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, cloudAlbums],
  );

  const deleteAlbum = useCallback(
    async (albumId: string): Promise<ActionResult> => {
      if (!user) return { ok: false, message: 'Pehle login karo.' };
      const album = cloudAlbums.find((a) => a.id === albumId);
      if (!album) return { ok: false, message: 'Album nahi mila.' };

      const liveCount = cloudSongs.filter((s) => s.albumId === albumId).length;
      if (album.songCount > 0 || liveCount > 0) {
        return {
          ok: false,
          message: `"${album.name}" delete nahi ho sakta — isme abhi ${Math.max(album.songCount, liveCount)} song(s) hain.`,
        };
      }

      const path = `users/${user.uid}/albums/${albumId}`;
      try {
        await deleteDoc(doc(db, path));
        return { ok: true, message: `"${album.name}" delete ho gaya.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user, cloudAlbums, cloudSongs],
  );

  const addSong = useCallback(
    async (input: AddSongInput): Promise<ActionResult> => {
      if (!user) return { ok: false, message: 'Pehle Google se login karo.' };

      const youtubeId = extractYoutubeId(input.youtubeUrl);
      if (!youtubeId) {
        return { ok: false, message: 'Valid YouTube link daalo (watch, youtu.be, ya shorts).' };
      }

      const title = input.title.trim();
      if (!title) return { ok: false, message: 'Song ka title likho.' };
      if (title.length > SONG_TITLE_MAX) {
        return { ok: false, message: `Title max ${SONG_TITLE_MAX} characters ka ho.` };
      }

      const album = cloudAlbums.find((a) => a.id === input.albumId);
      if (!album) return { ok: false, message: 'Pehle ek album select ya create karo.' };

      // Instant client-side duplicate check for snappy UX
      const existingSong = cloudSongs.find((s) => s.youtubeId === youtubeId);
      if (existingSong) {
        return {
          ok: false,
          message: `Same YouTube link pehle se "${existingSong.albumName}" me added hai!`,
        };
      }

      const songPath = `users/${user.uid}/songs/${youtubeId}`;
      const albumPath = `users/${user.uid}/albums/${album.id}`;

      try {
        await runTransaction(db, async (tx) => {
          const songRef = doc(db, songPath);
          const albumRef = doc(db, albumPath);

          const [songSnap, albumSnap] = await Promise.all([
            tx.get(songRef),
            tx.get(albumRef),
          ]);

          if (songSnap.exists()) {
            const data = songSnap.data() as { albumName?: string };
            throw new DuplicateSongError(
              `Same YouTube link pehle se "${data.albumName ?? 'your library'}" me added hai!`,
            );
          }

          if (!albumSnap.exists()) {
            throw new UserValidationError('Selected album nahi mila.');
          }

          const freshAlbumName = String((albumSnap.data() as { name?: string }).name ?? album.name);

          tx.set(songRef, {
            ownerId: user.uid,
            youtubeId,
            title,
            albumId: album.id,
            albumName: freshAlbumName,
            liked: false,
            color: pickColorForKey(youtubeId),
            motif: pickMotifForKey(youtubeId),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tx.update(albumRef, {
            songCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        });

        return { ok: true, message: `"${title}" added to ${album.name}!` };
      } catch (err) {
        if (err instanceof DuplicateSongError || err instanceof UserValidationError) {
          return { ok: false, message: err.message };
        }
        handleFirestoreError(err, OperationType.WRITE, songPath);
      }
    },
    [user, cloudAlbums, cloudSongs],
  );

  const removeSong = useCallback(
    async (song: UserSong): Promise<ActionResult> => {
      if (!user) return { ok: false, message: 'Pehle login karo.' };

      const songPath = `users/${user.uid}/songs/${song.id}`;
      const albumPath = `users/${user.uid}/albums/${song.albumId}`;

      try {
        await runTransaction(db, async (tx) => {
          const songRef = doc(db, songPath);
          const albumRef = doc(db, albumPath);

          const [songSnap, albumSnap] = await Promise.all([
            tx.get(songRef),
            tx.get(albumRef),
          ]);

          if (!songSnap.exists()) return;
          tx.delete(songRef);
          if (albumSnap.exists()) {
            tx.update(albumRef, {
              songCount: increment(-1),
              updatedAt: serverTimestamp(),
            });
          }
        });
        return { ok: true, message: `"${song.title}" removed.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, songPath);
      }
    },
    [user],
  );

  const toggleLikeSong = useCallback(
    async (songId: string): Promise<ActionResult> => {
      if (!user) return { ok: false, message: 'Like save karne ke liye login karo.' };
      const existing = cloudSongs.find((s) => s.id === songId || s.youtubeId === songId);
      if (!existing) {
        return { ok: false, message: 'Pehle starter songs import karo ya naya song add karo.' };
      }
      const songPath = `users/${user.uid}/songs/${existing.id}`;
      try {
        await updateDoc(doc(db, songPath), {
          liked: !existing.liked,
          updatedAt: serverTimestamp(),
        });
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, songPath);
      }
    },
    [user, cloudSongs],
  );

  // Explicit one-click starter import (creates albums first, then adds each song atomically)
  const importStarterLibrary = useCallback(async (): Promise<ActionResult> => {
    if (!user) return { ok: false, message: 'Pehle login karo.' };
    if (cloudAlbums.length > 0) {
      return { ok: false, message: 'Library already initialized.' };
    }

    try {
      const starterAlbumNames = ['Lover', 'Second'];
      const albumMap = new Map<string, string>();

      for (const name of starterAlbumNames) {
        const albumId = makeAlbumId(name);
        albumMap.set(name, albumId);
        const path = `users/${user.uid}/albums/${albumId}`;
        await setDoc(doc(db, path), {
          ownerId: user.uid,
          name,
          slug: slugifyAlbumName(name),
          songCount: 0,
          color: pickColorForKey(name),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const rec of SHELF_RECORDS) {
        const albumId = albumMap.get(rec.category);
        if (!albumId) continue;
        const songPath = `users/${user.uid}/songs/${rec.youtubeId}`;
        const albumPath = `users/${user.uid}/albums/${albumId}`;

        await runTransaction(db, async (tx) => {
          const songRef = doc(db, songPath);
          const albumRef = doc(db, albumPath);
          const songSnap = await tx.get(songRef);
          if (songSnap.exists()) return;
          tx.set(songRef, {
            ownerId: user.uid,
            youtubeId: rec.youtubeId,
            title: rec.title,
            albumId,
            albumName: rec.category,
            liked: false,
            color: rec.color,
            motif: rec.motif ?? 'rings',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          tx.update(albumRef, {
            songCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        });
      }

      return { ok: true, message: 'Starter 2 albums aur 5 songs import ho gaye!' };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/albums`);
    }
  }, [user, cloudAlbums.length]);

  const value = useMemo<LibraryContextValue>(
    () => ({
      user,
      authReady,
      libraryLoading,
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
      libraryLoading,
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
