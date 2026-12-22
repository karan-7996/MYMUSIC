import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Heart, Lock, Play, Plus, Trash2, X } from 'lucide-react';
import { useLibrary, type UserSong } from '../context/LibraryContext';
import { ALBUM_NAME_MAX, SONG_TITLE_MAX, extractYoutubeId } from '../utils/youtube';
import type { AlbumRecord } from '../data/records';

type DrawerTab = 'add' | 'albums' | 'songs';

interface LibraryModalProps {
  nowPlayingId: string | null;
  onPlaySong: (rec: AlbumRecord) => void;
  onOpenAlbumWall: (albumName: string) => void;
}

export function LibraryModal({
  nowPlayingId,
  onPlaySong,
  onOpenAlbumWall,
}: LibraryModalProps) {
  const {
    user,
    authReady,
    libraryLoading,
    cloudAlbums,
    cloudSongs,
    records,
    likedCount,
    isLibraryOpen,
    closeLibrary,
    signInWithGoogle,
    logout,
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

  // Keep selectedAlbumId pointing to a valid album
  useEffect(() => {
    if (cloudAlbums.length === 0) {
      setSelectedAlbumId('');
      return;
    }
    if (!cloudAlbums.some((a) => a.id === selectedAlbumId)) {
      setSelectedAlbumId(cloudAlbums[0].id);
    }
  }, [cloudAlbums, selectedAlbumId]);

  // Escape closes modal
  useEffect(() => {
    if (!isLibraryOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLibrary();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLibraryOpen, closeLibrary]);

  // Auto-clear feedback after 3.8s
  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 3800);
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
    try {
      const res = await importStarterLibrary();
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: res.message ?? (res.ok ? 'Imported!' : 'Import failed.'),
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Import failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAlbum = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await createAlbum(albumNameInput);
      if (res.ok) {
        setAlbumNameInput('');
        setFeedback({ type: 'ok', text: res.message ?? 'Album created.' });
      } else {
        setFeedback({ type: 'err', text: res.message ?? 'Could not create album.' });
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Could not create album.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAlbum = async (albumId: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await deleteAlbum(albumId);
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: res.message ?? (res.ok ? 'Album deleted.' : 'Could not delete album.'),
      });
      if (res.ok && songFilter === albumId) {
        setSongFilter('ALL');
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAddSong = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await addSong({
        youtubeUrl,
        title: songTitle,
        albumId: selectedAlbumId,
      });
      if (res.ok) {
        setYoutubeUrl('');
        setSongTitle('');
        setFeedback({ type: 'ok', text: res.message ?? 'Song added!' });
      } else {
        setFeedback({ type: 'err', text: res.message ?? 'Could not add song.' });
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Could not add song.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveSong = async (song: UserSong) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await removeSong(song);
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: res.message ?? (res.ok ? 'Song removed.' : 'Could not remove song.'),
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Remove failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLike = async (song: UserSong) => {
    try {
      const res = await toggleLikeSong(song.id);
      if (!res.ok && res.message) {
        setFeedback({ type: 'err', text: res.message });
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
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
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#0b3fa8]">
              PERSONAL LIBRARY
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

        {/* Auth Gate */}
        {!authReady ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#17181c]/55">
              Loading account…
            </span>
          </div>
        ) : !user ? (
          <div className="flex-1 flex flex-col justify-center px-7 py-10">
            <div className="border border-[#17181c]/16 bg-[#fbfaf7] p-6 rounded-[4px]">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.15em] text-[#0b3fa8] mb-2">
                SIGN IN REQUIRED
              </p>
              <h3 className="font-hero-serif text-[26px] leading-[1.12] mb-3">
                Apna personal music shelf banao
              </h3>
              <p className="text-[13px] leading-relaxed text-[#17181c]/70 mb-6">
                Google account se login karke naye albums create karo, YouTube links + title add karo,
                songs like karo, aur empty albums delete karo. Duplicate links automatically block honge.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={handleSignIn}
                className="w-full py-2.5 px-4 rounded-[3px] bg-[#17181c] text-white font-mono text-[10.5px] uppercase tracking-[0.12em] hover:bg-[#0b3fa8] transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Opening Google…' : 'Continue with Google'}
              </button>
              {feedback && (
                <p
                  role="status"
                  className="mt-3 text-[11.5px] font-medium text-[#8f241f]"
                >
                  {feedback.text}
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
                    {user.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="font-mono text-[9.5px] uppercase tracking-[0.1em] px-2.5 py-1 border border-[#17181c]/22 rounded-[3px] hover:bg-[#17181c] hover:text-white transition-colors cursor-pointer shrink-0"
              >
                Logout
              </button>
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
            {feedback && (
              <div
                role="status"
                className={`mx-6 mt-3 px-3 py-2 rounded-[3px] text-[11.5px] border shrink-0 ${
                  feedback.type === 'ok'
                    ? 'bg-[#e6f0eb] border-[#2c6e6a]/30 text-[#1d4e4b]'
                    : 'bg-[#f8e7e5] border-[#8f241f]/30 text-[#7c1d19]'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Starter Import Banner if brand-new cloud library */}
              {!libraryLoading && cloudAlbums.length === 0 && (
                <div className="border border-[#0b3fa8]/25 bg-[#edf1f9] p-4 rounded-[4px]">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0b3fa8] mb-1">
                    Quick Start
                  </p>
                  <p className="text-[12px] text-[#17181c]/75 mb-3">
                    Apne 2 starter albums (<strong>Lover</strong> &amp; <strong>Second</strong>) aur 5 YouTube songs ek click me import kar lo, ya neeche naya album banao.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleImportStarter}
                    className="px-3 py-1.5 bg-[#0b3fa8] text-white font-mono text-[9.5px] uppercase tracking-[0.1em] rounded-[3px] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                  >
                    {busy ? 'Importing…' : 'Import 5 Starter Songs'}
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
                      busy ||
                      !parsedYoutubeId ||
                      Boolean(duplicateSong) ||
                      !songTitle.trim() ||
                      !selectedAlbumId
                    }
                    className="w-full py-2.5 px-4 flex items-center justify-center gap-2 rounded-[3px] bg-[#17181c] text-white font-mono text-[10px] uppercase tracking-[0.12em] hover:bg-[#0b3fa8] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus size={13} />
                    {busy ? 'Saving…' : 'Add Song to Album'}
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
                      disabled={busy || !albumNameInput.trim()}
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
                        const liveCount = Math.max(
                          album.songCount,
                          cloudSongs.filter((s) => s.albumId === album.id).length,
                        );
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
                                disabled={!canDelete || busy}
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
                                onClick={() => handleDeleteAlbum(album.id)}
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
                              disabled={busy}
                              aria-label={`Remove ${song.title}`}
                              onClick={() => handleRemoveSong(song)}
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
      </div>
    </div>
  );
}
