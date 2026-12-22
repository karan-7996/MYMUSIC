import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { HardDrive, Heart, Lock, Play, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useLibrary, type UserAlbum, type UserSong } from '../context/LibraryContext';
import { ALBUM_NAME_MAX, SONG_TITLE_MAX, extractYoutubeId } from '../utils/youtube';
import type { AlbumRecord } from '../data/records';

type DrawerTab = 'add' | 'albums' | 'songs';

type PendingConfirm =
  | { kind: 'song'; song: UserSong }
  | { kind: 'album'; album: UserAlbum };

interface LibraryModalProps {
  nowPlayingId: string | null;
  onPlaySong: (rec: AlbumRecord) => void;
  onOpenAlbumWall: (albumName: string) => void;
}

function GoogleLogoSvg() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
  );
}

function GoogleSignInButton({
  label,
  busy,
  onClick,
}: {
  label: string;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="w-full h-[42px] px-4 rounded-[4px] bg-white text-[#1f1f1f] border border-[#747775]/45 hover:bg-[#f7f8f8] hover:shadow-sm transition-all flex items-center justify-center gap-3 text-[13.5px] font-medium cursor-pointer disabled:opacity-55"
    >
      <GoogleLogoSvg />
      <span>{busy ? 'Connecting…' : label}</span>
    </button>
  );
}

export function LibraryModal({
  nowPlayingId,
  onPlaySong,
  onOpenAlbumWall,
}: LibraryModalProps) {
  const {
    user,
    authReady,
    needsDriveReconnect,
    libraryLoading,
    isSyncing,
    driveError,
    cloudAlbums,
    cloudSongs,
    records,
    likedCount,
    isLibraryOpen,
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
  } = useLibrary();

  const [tab, setTab] = useState<DrawerTab>('add');
  const [albumNameInput, setAlbumNameInput] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [selectedAlbumId, setSelectedAlbumId] = useState('');
  const [songFilter, setSongFilter] = useState<string>('ALL');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  useEffect(() => {
    if (cloudAlbums.length === 0) {
      setSelectedAlbumId('');
      return;
    }
    if (!cloudAlbums.some((a) => a.id === selectedAlbumId)) {
      setSelectedAlbumId(cloudAlbums[0].id);
    }
  }, [cloudAlbums, selectedAlbumId]);

  useEffect(() => {
    if (!isLibraryOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingConfirm) setPendingConfirm(null);
        else closeLibrary();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLibraryOpen, pendingConfirm, closeLibrary]);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 4000);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const parsedYoutubeId = useMemo(() => extractYoutubeId(youtubeUrl), [youtubeUrl]);

  const duplicateSong = useMemo(() => {
    if (!parsedYoutubeId) return null;
    return cloudSongs.find((s) => s.youtubeId === parsedYoutubeId) ?? null;
  }, [parsedYoutubeId, cloudSongs]);

  const visibleSongs = useMemo(() => {
    if (songFilter === 'ALL') return cloudSongs;
    if (songFilter === 'LIKED') return cloudSongs.filter((s) => s.liked);
    return cloudSongs.filter((s) => s.albumId === songFilter);
  }, [cloudSongs, songFilter]);

  if (!isLibraryOpen) return null;

  const isBusy = busy || isSyncing;

  const handleSignIn = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await signInWithGoogle();
    setBusy(false);
    if (!res.ok && res.message) {
      setFeedback({ type: 'err', text: res.message });
    }
  };

  const handleImportStarter = async () => {
    setBusy(true);
    setFeedback(null);
    const res = await importStarterLibrary();
    setBusy(false);
    setFeedback({
      type: res.ok ? 'ok' : 'err',
      text: res.message ?? (res.ok ? 'Imported!' : 'Import failed.'),
    });
  };

  const handleCreateAlbum = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await createAlbum(albumNameInput);
    setBusy(false);
    if (res.ok) {
      setAlbumNameInput('');
      setFeedback({ type: 'ok', text: res.message ?? 'Album created.' });
    } else {
      setFeedback({ type: 'err', text: res.message ?? 'Could not create album.' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingConfirm) return;
    const target = pendingConfirm;
    setPendingConfirm(null);
    setBusy(true);
    setFeedback(null);

    if (target.kind === 'album') {
      const res = await deleteAlbum(target.album.id);
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: res.message ?? (res.ok ? 'Album deleted.' : 'Could not delete album.'),
      });
      if (res.ok && songFilter === target.album.id) {
        setSongFilter('ALL');
      }
    } else {
      const res = await removeSong(target.song);
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: res.message ?? (res.ok ? 'Song removed.' : 'Could not remove song.'),
      });
    }
    setBusy(false);
  };

  const handleAddSong = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await addSong({
      youtubeUrl,
      title: songTitle,
      albumId: selectedAlbumId,
    });
    setBusy(false);
    if (res.ok) {
      setYoutubeUrl('');
      setSongTitle('');
      setFeedback({ type: 'ok', text: res.message ?? 'Song added!' });
    } else {
      setFeedback({ type: 'err', text: res.message ?? 'Could not add song.' });
    }
  };

  const handleToggleLike = async (song: UserSong) => {
    const res = await toggleLikeSong(song.id);
    if (!res.ok && res.message) {
      setFeedback({ type: 'err', text: res.message });
    }
  };

  const handlePlayFromList = (song: UserSong) => {
    const rec = records.find((r) => r.youtubeId === song.youtubeId);
    if (rec) {
      onPlaySong(rec);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-end bg-[#141414]/35 backdrop-blur-[3px]"
      onClick={closeLibrary}
      role="dialog"
      aria-modal="true"
      aria-label="Manage Library"
    >
      <div
        className="relative h-full w-full max-w-[460px] bg-[#f4f2ed] text-[#17181c] border-l border-[#17181c]/18 flex flex-col overflow-hidden"
        style={{ boxShadow: '-24px 0 60px -20px rgba(20, 20, 20, 0.25)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#17181c]/14 shrink-0">
          <div>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#0b3fa8] flex items-center gap-1.5">
              <HardDrive size={11} />
              <span>GOOGLE DRIVE LIBRARY</span>
            </p>
            <h2 className="font-hero-serif text-[23px] leading-tight mt-0.5">
              Albums &amp; Songs
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close library drawer"
            onClick={closeLibrary}
            className="w-8 h-8 flex items-center justify-center rounded-[4px] border border-[#17181c]/18 text-[#17181c] hover:bg-[#17181c] hover:text-white transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Auth Gate / Reconnect Gate */}
        {!authReady ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#17181c]/55">
              Loading account…
            </span>
          </div>
        ) : !user || needsDriveReconnect ? (
          <div className="flex-1 flex flex-col justify-center px-7 py-10">
            <div className="border border-[#17181c]/16 bg-[#fbfaf7] p-6 rounded-[4px]">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.15em] text-[#0b3fa8] mb-2">
                {user ? 'RECONNECT GOOGLE DRIVE' : 'PERSONAL DRIVE STORAGE'}
              </p>
              <h3 className="font-hero-serif text-[26px] leading-[1.12] mb-3">
                {user
                  ? `Welcome back, ${user.displayName?.split(' ')[0] ?? 'friend'}`
                  : 'Save songs in your own Google Drive'}
              </h3>
              <p className="text-[13px] leading-relaxed text-[#17181c]/70 mb-5">
                {user
                  ? 'Page reload ke baad fresh session permission chahiye taaki aapka private library file Google Drive se load ho sake.'
                  : 'No server database is used. Every user stores their own private albums, YouTube songs, and likes inside their own Google Drive app folder — personal Drive files are never accessed.'}
              </p>
              <GoogleSignInButton
                label={user ? 'Reconnect Google Drive' : 'Sign in with Google'}
                busy={busy}
                onClick={handleSignIn}
              />
              {user && (
                <button
                  type="button"
                  onClick={logout}
                  className="mt-3 w-full py-1.5 text-[11px] font-mono uppercase tracking-[0.1em] text-[#17181c]/55 hover:text-[#17181c] cursor-pointer bg-transparent border-0"
                >
                  Use a different account
                </button>
              )}
              {(feedback || driveError) && (
                <p role="status" className="mt-3 text-[11.5px] font-medium text-[#8f241f]">
                  {feedback?.text ?? driveError}
                </p>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Signed-in User Bar */}
            <div className="flex items-center justify-between gap-3 px-6 py-3 bg-[#edebe6]/80 border-b border-[#17181c]/12 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'User'}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover shrink-0 border border-[#17181c]/15"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#17181c] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold truncate">
                    {user.displayName ?? 'Signed in'}
                  </div>
                  <div className="font-mono text-[9px] text-[#17181c]/55 truncate">
                    {isSyncing
                      ? 'Saving to Google Drive…'
                      : libraryLoading
                      ? 'Loading from Google Drive…'
                      : 'Stored in your Google Drive'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="Refresh from Google Drive"
                  title="Refresh from Google Drive"
                  disabled={libraryLoading || isSyncing}
                  onClick={() => void retryLoadDrive()}
                  className="w-7 h-7 flex items-center justify-center border border-[#17181c]/20 rounded-[3px] hover:bg-[#17181c] hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                >
                  <RefreshCw size={11} className={libraryLoading ? 'animate-spin' : ''} />
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="font-mono text-[9.5px] uppercase tracking-[0.1em] px-2.5 py-1 border border-[#17181c]/22 rounded-[3px] hover:bg-[#17181c] hover:text-white transition-colors cursor-pointer"
                >
                  Logout
                </button>
              </div>
            </div>

            {/* Tab Bar */}
            <div className="grid grid-cols-3 border-b border-[#17181c]/14 shrink-0 bg-[#f4f2ed]">
              {(
                [
                  { id: 'add', label: 'Add Song' },
                  { id: 'albums', label: `Albums (${cloudAlbums.length})` },
                  { id: 'songs', label: `Songs (${cloudSongs.length})` },
                ] as Array<{ id: DrawerTab; label: string }>
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`py-2.5 font-mono text-[9.5px] uppercase tracking-[0.1em] border-b-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0b3fa8] text-[#0b3fa8] font-medium'
                        : 'border-transparent text-[#17181c]/55 hover:text-[#17181c]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Feedback Banner */}
            {(feedback || driveError) && (
              <div
                role="status"
                className={`mx-6 mt-3 px-3 py-2 rounded-[3px] text-[11.5px] border shrink-0 ${
                  feedback?.type === 'ok'
                    ? 'bg-[#e6f0eb] border-[#2c6e6a]/30 text-[#1d4e4b]'
                    : 'bg-[#f8e7e5] border-[#8f241f]/30 text-[#7c1d19]'
                }`}
              >
                {feedback?.text ?? driveError}
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Starter Import Banner if brand-new Google Drive library */}
              {!libraryLoading && cloudAlbums.length === 0 && (
                <div className="border border-[#0b3fa8]/25 bg-[#edf1f9] p-4 rounded-[4px]">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0b3fa8] mb-1">
                    Quick Start
                  </p>
                  <p className="text-[12px] text-[#17181c]/75 mb-3">
                    Save the 2 starter albums (<strong>Lover</strong> &amp; <strong>Second</strong>) and 5 YouTube songs to your Google Drive, or create your own album below.
                  </p>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleImportStarter}
                    className="px-3 py-1.5 bg-[#0b3fa8] text-white font-mono text-[9.5px] uppercase tracking-[0.1em] rounded-[3px] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                  >
                    {isBusy ? 'Saving…' : 'Save 5 Starter Songs to Drive'}
                  </button>
                </div>
              )}

              {/* TAB 1: ADD SONG */}
              {tab === 'add' && (
                <form onSubmit={handleAddSong} className="space-y-4">
                  <div>
                    <label className="block font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#17181c]/65 mb-1.5">
                      YouTube Link
                    </label>
                    <input
                      type="text"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3 py-2 text-[12.5px] bg-[#fbfaf7] border border-[#17181c]/22 rounded-[3px] focus:outline-none focus:border-[#0b3fa8]"
                      required
                    />
                    {youtubeUrl.trim() && !parsedYoutubeId && (
                      <p className="mt-1.5 text-[11px] text-[#8f241f]">
                        Valid YouTube URL daalo (watch, youtu.be, shorts, ya embed).
                      </p>
                    )}
                    {duplicateSong && (
                      <p className="mt-1.5 text-[11px] font-medium text-[#8f241f]">
                        Ye link pehle se &ldquo;{duplicateSong.albumName}&rdquo; ({duplicateSong.title}) me added hai — duplicate allowed nahi hai.
                      </p>
                    )}
                    {parsedYoutubeId && !duplicateSong && (
                      <div className="mt-2.5 flex items-center gap-3 p-2 border border-[#17181c]/12 bg-[#fbfaf7] rounded-[3px]">
                        <img
                          src={`https://i.ytimg.com/vi/${parsedYoutubeId}/hqdefault.jpg`}
                          alt="YouTube preview"
                          className="w-16 h-12 object-cover rounded-[2px] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#2c6e6a]">
                            Ready · ID {parsedYoutubeId}
                          </div>
                          <div className="text-[11px] text-[#17181c]/65 truncate">
                            Unique link verified
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#17181c]/65 mb-1.5">
                      Song Title
                    </label>
                    <input
                      type="text"
                      value={songTitle}
                      maxLength={SONG_TITLE_MAX}
                      onChange={(e) => setSongTitle(e.target.value)}
                      placeholder="e.g. कहते हैं हनुमान"
                      className="w-full px-3 py-2 text-[12.5px] bg-[#fbfaf7] border border-[#17181c]/22 rounded-[3px] focus:outline-none focus:border-[#0b3fa8]"
                      required
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#17181c]/65">
                        Album
                      </label>
                      <button
                        type="button"
                        onClick={() => setTab('albums')}
                        className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#0b3fa8] hover:underline cursor-pointer"
                      >
                        + Create Album
                      </button>
                    </div>
                    {cloudAlbums.length === 0 ? (
                      <p className="text-[11.5px] text-[#17181c]/60 py-2">
                        Pehle <strong>Albums</strong> tab me jaakar ek album banao.
                      </p>
                    ) : (
                      <select
                        value={selectedAlbumId}
                        onChange={(e) => setSelectedAlbumId(e.target.value)}
                        className="w-full px-3 py-2 text-[12.5px] bg-[#fbfaf7] border border-[#17181c]/22 rounded-[3px] focus:outline-none focus:border-[#0b3fa8]"
                      >
                        {cloudAlbums.map((album) => (
                          <option key={album.id} value={album.id}>
                            {album.name} ({album.songCount})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={
                      isBusy ||
                      !parsedYoutubeId ||
                      Boolean(duplicateSong) ||
                      !songTitle.trim() ||
                      !selectedAlbumId
                    }
                    className="w-full py-2.5 px-4 flex items-center justify-center gap-2 rounded-[3px] bg-[#17181c] text-white font-mono text-[10px] uppercase tracking-[0.12em] hover:bg-[#0b3fa8] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus size={13} />
                    {isBusy ? 'Saving to Drive…' : 'Add Song to Album'}
                  </button>
                </form>
              )}

              {/* TAB 2: ALBUMS */}
              {tab === 'albums' && (
                <div className="space-y-5">
                  <form onSubmit={handleCreateAlbum} className="flex gap-2">
                    <input
                      type="text"
                      value={albumNameInput}
                      maxLength={ALBUM_NAME_MAX}
                      onChange={(e) => setAlbumNameInput(e.target.value)}
                      placeholder="New album name (e.g. Bhajan, Pop)"
                      className="flex-1 px-3 py-2 text-[12.5px] bg-[#fbfaf7] border border-[#17181c]/22 rounded-[3px] focus:outline-none focus:border-[#0b3fa8]"
                      required
                    />
                    <button
                      type="submit"
                      disabled={isBusy || !albumNameInput.trim()}
                      className="px-4 py-2 bg-[#17181c] text-white font-mono text-[9.5px] uppercase tracking-[0.1em] rounded-[3px] hover:bg-[#0b3fa8] transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      Create
                    </button>
                  </form>

                  <div className="space-y-2">
                    {cloudAlbums.length === 0 ? (
                      <p className="text-[12px] text-[#17181c]/55 py-4 text-center">
                        Abhi koi album nahi hai. Upar naya album create karo.
                      </p>
                    ) : (
                      cloudAlbums.map((album) => {
                        const liveCount = cloudSongs.filter((s) => s.albumId === album.id).length;
                        const canDelete = liveCount === 0;
                        return (
                          <div
                            key={album.id}
                            className="flex items-center justify-between gap-3 px-3 py-2.5 bg-[#fbfaf7] border border-[#17181c]/14 rounded-[3px]"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className="w-3.5 h-7 rounded-[2px] shrink-0"
                                style={{ background: album.color }}
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <div className="text-[13px] font-semibold truncate">
                                  {album.name}
                                </div>
                                <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#17181c]/55">
                                  {liveCount} {liveCount === 1 ? 'song' : 'songs'}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenAlbumWall(album.name);
                                  closeLibrary();
                                }}
                                className="px-2.5 py-1 border border-[#17181c]/20 rounded-[3px] font-mono text-[9px] uppercase tracking-[0.08em] hover:bg-[#17181c] hover:text-white transition-colors cursor-pointer"
                              >
                                Open
                              </button>
                              <button
                                type="button"
                                disabled={!canDelete || isBusy}
                                title={
                                  canDelete
                                    ? `Delete "${album.name}"`
                                    : `Delete blocked: remove all ${liveCount} song(s) first`
                                }
                                aria-label={
                                  canDelete
                                    ? `Delete empty album ${album.name}`
                                    : `Cannot delete ${album.name} because it contains ${liveCount} songs`
                                }
                                onClick={() => setPendingConfirm({ kind: 'album', album })}
                                className={`w-7 h-7 flex items-center justify-center rounded-[3px] border transition-colors ${
                                  canDelete
                                    ? 'border-[#8f241f]/35 text-[#8f241f] hover:bg-[#8f241f] hover:text-white cursor-pointer'
                                    : 'border-[#17181c]/12 text-[#17181c]/30 cursor-not-allowed'
                                }`}
                              >
                                {canDelete ? <Trash2 size={12} /> : <Lock size={11} />}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  {cloudAlbums.some((a) => a.songCount > 0) && (
                    <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#17181c]/50">
                      Lock icon = album khali hone par hi delete hoga.
                    </p>
                  )}
                </div>
              )}

              {/* TAB 3: SONGS */}
              {tab === 'songs' && (
                <div className="space-y-4">
                  {/* Filter strip */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSongFilter('ALL')}
                      className={`px-2 py-1 font-mono text-[9px] uppercase tracking-[0.08em] border rounded-[2px] cursor-pointer ${
                        songFilter === 'ALL'
                          ? 'bg-[#17181c] text-white border-[#17181c]'
                          : 'bg-transparent text-[#17181c]/70 border-[#17181c]/20 hover:text-[#17181c]'
                      }`}
                    >
                      All ({cloudSongs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSongFilter('LIKED')}
                      className={`px-2 py-1 font-mono text-[9px] uppercase tracking-[0.08em] border rounded-[2px] cursor-pointer ${
                        songFilter === 'LIKED'
                          ? 'bg-[#0b3fa8] text-white border-[#0b3fa8]'
                          : 'bg-transparent text-[#17181c]/70 border-[#17181c]/20 hover:text-[#17181c]'
                      }`}
                    >
                      Liked ({likedCount})
                    </button>
                    {cloudAlbums.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setSongFilter(a.id)}
                        className={`px-2 py-1 font-mono text-[9px] uppercase tracking-[0.08em] border rounded-[2px] cursor-pointer ${
                          songFilter === a.id
                            ? 'bg-[#17181c] text-white border-[#17181c]'
                            : 'bg-transparent text-[#17181c]/70 border-[#17181c]/20 hover:text-[#17181c]'
                        }`}
                      >
                        {a.name}
                      </button>
                    ))}
                  </div>

                  {/* Song List */}
                  <div className="space-y-2">
                    {visibleSongs.length === 0 ? (
                      <p className="text-[12px] text-[#17181c]/55 py-6 text-center">
                        Is filter me koi song nahi hai.
                      </p>
                    ) : (
                      visibleSongs.map((song) => {
                        const isNow = nowPlayingId === song.youtubeId;
                        return (
                          <div
                            key={song.id}
                            className={`flex items-center gap-2.5 p-2 bg-[#fbfaf7] border rounded-[3px] ${
                              isNow ? 'border-[#0b3fa8]' : 'border-[#17181c]/14'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handlePlayFromList(song)}
                              aria-label={`Play ${song.title}`}
                              className="relative w-12 h-9 rounded-[2px] overflow-hidden shrink-0 cursor-pointer group"
                            >
                              <img
                                src={`https://i.ytimg.com/vi/${song.youtubeId}/hqdefault.jpg`}
                                alt=""
                                className="w-full h-full object-cover scale-[1.35]"
                              />
                              <span className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                <Play size={12} fill="currentColor" />
                              </span>
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="text-[12px] font-semibold truncate">
                                {song.title}
                              </div>
                              <div className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-[#17181c]/55 truncate">
                                {song.albumName}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={isBusy}
                              aria-label={song.liked ? `Unlike ${song.title}` : `Like ${song.title}`}
                              onClick={() => handleToggleLike(song)}
                              className={`w-7 h-7 flex items-center justify-center rounded-[3px] transition-colors cursor-pointer shrink-0 ${
                                song.liked
                                  ? 'text-[#c84b31]'
                                  : 'text-[#17181c]/40 hover:text-[#c84b31]'
                              }`}
                            >
                              <Heart size={13} fill={song.liked ? 'currentColor' : 'none'} />
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              aria-label={`Remove ${song.title}`}
                              onClick={() => setPendingConfirm({ kind: 'song', song })}
                              className="w-7 h-7 flex items-center justify-center rounded-[3px] text-[#17181c]/45 hover:text-[#8f241f] hover:bg-[#8f241f]/10 transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Explicit Confirmation Dialog for Destructive Google Drive Actions */}
        {pendingConfirm && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#141414]/45 p-6"
            role="alertdialog"
            aria-modal="true"
            aria-label="Confirm deletion"
            onClick={() => setPendingConfirm(null)}
          >
            <div
              className="w-full max-w-[340px] bg-[#fbfaf7] border border-[#17181c]/25 rounded-[4px] p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f241f] mb-1.5">
                Confirm Delete
              </p>
              <h3 className="font-hero-serif text-[20px] leading-snug mb-2">
                {pendingConfirm.kind === 'album'
                  ? `Delete album "${pendingConfirm.album.name}"?`
                  : `Remove "${pendingConfirm.song.title}"?`}
              </h3>
              <p className="text-[12px] leading-relaxed text-[#17181c]/70 mb-5">
                {pendingConfirm.kind === 'album'
                  ? 'This empty album will be removed from your Google Drive library file.'
                  : `This song will be removed from "${pendingConfirm.song.albumName}" in your Google Drive library file.`}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  className="px-3.5 py-1.5 border border-[#17181c]/22 rounded-[3px] font-mono text-[9.5px] uppercase tracking-[0.1em] hover:bg-[#17181c]/8 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDelete()}
                  className="px-3.5 py-1.5 bg-[#8f241f] text-white rounded-[3px] font-mono text-[9.5px] uppercase tracking-[0.1em] hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
