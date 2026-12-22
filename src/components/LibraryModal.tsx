import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Download, FileJson, Heart, Lock, Play, Plus, Trash2, Upload, X } from 'lucide-react';
import { useLibrary, type UserAlbum, type UserSong } from '../context/LibraryContext';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitch } from './LanguageSwitch';
import { UserAvatar, resizeImageToAvatarDataUrl } from './UserAvatar';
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

export function LibraryModal({
  nowPlayingId,
  onPlaySong,
  onOpenAlbumWall,
}: LibraryModalProps) {
  const {
    userEmail,
    userAvatar,
    savedProfiles,
    profileAvatars,
    albums,
    songs,
    records,
    likedCount,
    isLibraryOpen,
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
  } = useLibrary();
  const { t } = useLanguage();

  const [tab, setTab] = useState<DrawerTab>('add');
  const [emailInput, setEmailInput] = useState('');
  const [albumNameInput, setAlbumNameInput] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [selectedAlbumId, setSelectedAlbumId] = useState('');
  const [songFilter, setSongFilter] = useState<string>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (albums.length === 0) {
      setSelectedAlbumId('');
      return;
    }
    if (!albums.some((a) => a.id === selectedAlbumId)) {
      setSelectedAlbumId(albums[0].id);
    }
  }, [albums, selectedAlbumId]);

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
    return songs.find((s) => s.youtubeId === parsedYoutubeId) ?? null;
  }, [parsedYoutubeId, songs]);

  const visibleSongs = useMemo(() => {
    if (songFilter === 'ALL') return songs;
    if (songFilter === 'LIKED') return songs.filter((s) => s.liked);
    return songs.filter((s) => s.albumId === songFilter);
  }, [songs, songFilter]);

  if (!isLibraryOpen) return null;

  const handleEmailLogin = (e: FormEvent) => {
    e.preventDefault();
    const res = loginWithEmail(emailInput);
    if (res.ok) {
      setEmailInput('');
      setFeedback({ type: 'ok', text: res.message ?? 'Logged in!' });
    } else {
      setFeedback({ type: 'err', text: res.message ?? 'Invalid email.' });
    }
  };

  const handleQuickProfile = (email: string) => {
    const res = loginWithEmail(email);
    if (res.ok) {
      setFeedback({ type: 'ok', text: res.message ?? 'Loaded!' });
    }
  };

  const handleImportStarter = () => {
    const res = importStarterLibrary();
    setFeedback({
      type: res.ok ? 'ok' : 'err',
      text: res.message ?? (res.ok ? 'Loaded!' : 'Failed.'),
    });
  };

  const handleCreateAlbum = (e: FormEvent) => {
    e.preventDefault();
    const res = createAlbum(albumNameInput);
    if (res.ok) {
      setAlbumNameInput('');
      setFeedback({ type: 'ok', text: res.message ?? 'Album created.' });
    } else {
      setFeedback({ type: 'err', text: res.message ?? 'Could not create album.' });
    }
  };

  const handleConfirmDelete = () => {
    if (!pendingConfirm) return;
    const target = pendingConfirm;
    setPendingConfirm(null);

    if (target.kind === 'album') {
      const res = deleteAlbum(target.album.id);
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: res.message ?? (res.ok ? 'Album deleted.' : 'Could not delete album.'),
      });
      if (res.ok && songFilter === target.album.id) {
        setSongFilter('ALL');
      }
    } else {
      const res = removeSong(target.song);
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: res.message ?? (res.ok ? 'Song removed.' : 'Could not remove song.'),
      });
    }
  };

  const handleAddSong = (e: FormEvent) => {
    e.preventDefault();
    const res = addSong({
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
  };

  const handleToggleLike = (song: UserSong) => {
    const res = toggleLikeSong(song.id);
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

  const handleExport = () => {
    const res = exportJson();
    if (res.message) {
      setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importJson(text);
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: res.message ?? (res.ok ? 'Imported!' : 'Import failed.'),
      });
    } catch {
      setFeedback({ type: 'err', text: 'Could not read JSON file.' });
    }
  };

  const handleAvatarFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageToAvatarDataUrl(file);
      const res = updateUserAvatar(dataUrl);
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: res.ok ? t.photoUpdated : res.message ?? 'Could not save photo.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not read image file.',
      });
    }
  };

  const handleRemoveAvatar = () => {
    const res = updateUserAvatar(null);
    setFeedback({
      type: res.ok ? 'ok' : 'err',
      text: res.ok ? t.photoRemoved : res.message ?? 'Could not remove photo.',
    });
  };

  const displayName = userEmail ? userEmail.split('@')[0] : '';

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
        <div className="flex items-center justify-between gap-2 px-6 py-4 border-b border-[#17181c]/14 shrink-0">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#0b3fa8] flex items-center gap-1.5">
              <FileJson size={11} className="shrink-0" />
              <span className="truncate">{t.personalLibraryTag}</span>
            </p>
            <h2 className="font-hero-serif text-[23px] leading-tight mt-0.5 truncate">
              {t.albumsAndSongs}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitch compact />
            <button
              type="button"
              aria-label="Close library drawer"
              onClick={closeLibrary}
              className="w-8 h-8 flex items-center justify-center rounded-[4px] border border-[#17181c]/18 text-[#17181c] hover:bg-[#17181c] hover:text-white transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Simple Email Login (No Auth Popup / No Errors) */}
        {!userEmail ? (
          <div className="flex-1 flex flex-col justify-center px-7 py-10">
            <div className="border border-[#17181c]/16 bg-[#fbfaf7] p-6 rounded-[4px]">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.15em] text-[#0b3fa8] mb-2">
                {t.loginWithEmail}
              </p>
              <h3 className="font-hero-serif text-[26px] leading-[1.12] mb-2.5">
                {t.enterEmailHeading}
              </h3>
              <p className="text-[12.5px] leading-relaxed text-[#17181c]/70 mb-5">
                {t.emailHelperText}
              </p>

              <form onSubmit={handleEmailLogin} className="space-y-3">
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="yourname@gmail.com"
                  autoComplete="email"
                  className="w-full px-3 py-2.5 text-[13px] bg-white border border-[#17181c]/24 rounded-[3px] focus:outline-none focus:border-[#0b3fa8]"
                  required
                />
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-[3px] bg-[#17181c] text-white font-mono text-[10.5px] uppercase tracking-[0.12em] hover:bg-[#0b3fa8] transition-colors cursor-pointer"
                >
                  {t.continueBtn}
                </button>
              </form>

              {feedback && (
                <p
                  role="status"
                  className={`mt-3 text-[11.5px] font-medium ${
                    feedback.type === 'ok' ? 'text-[#2c6e6a]' : 'text-[#8f241f]'
                  }`}
                >
                  {feedback.text}
                </p>
              )}

              {savedProfiles.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[#17181c]/12">
                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#17181c]/50 mb-2">
                    {t.savedOnDevice}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {savedProfiles.map((email) => (
                      <button
                        key={email}
                        type="button"
                        onClick={() => handleQuickProfile(email)}
                        className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 bg-[#edebe6] border border-[#17181c]/16 rounded-full text-[11px] font-mono text-[#17181c] hover:bg-[#17181c] hover:text-white transition-colors cursor-pointer truncate max-w-full"
                      >
                        <UserAvatar
                          email={email}
                          customAvatar={profileAvatars[email]}
                          size={18}
                        />
                        <span className="truncate">{email}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Active Email Bar with Export / Import JSON */}
            <div className="flex items-center justify-between gap-2 px-6 py-3 bg-[#edebe6]/80 border-b border-[#17181c]/12 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  title={t.changePhoto}
                  aria-label={t.changePhoto}
                  className="relative group rounded-full shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0b3fa8]"
                >
                  <UserAvatar
                    email={userEmail}
                    customAvatar={userAvatar}
                    name={displayName}
                    size={34}
                  />
                  <span className="absolute inset-0 rounded-full bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                    <Camera size={13} />
                  </span>
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[12px] font-semibold truncate">{displayName}</span>
                    {userAvatar && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        title={t.removePhoto}
                        aria-label={t.removePhoto}
                        className="text-[9px] font-mono text-[#8f241f] hover:underline shrink-0 cursor-pointer"
                      >
                        {t.removePhoto}
                      </button>
                    )}
                  </div>
                  <div className="font-mono text-[9px] text-[#17181c]/55 truncate">
                    {userEmail} · {t.jsonActive}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  title="Import JSON backup"
                  aria-label="Import JSON backup"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-7 h-7 flex items-center justify-center border border-[#17181c]/20 rounded-[3px] hover:bg-[#17181c] hover:text-white transition-colors cursor-pointer"
                >
                  <Upload size={11} />
                </button>
                <button
                  type="button"
                  title="Download JSON backup"
                  aria-label="Download JSON backup"
                  onClick={handleExport}
                  className="w-7 h-7 flex items-center justify-center border border-[#17181c]/20 rounded-[3px] hover:bg-[#17181c] hover:text-white transition-colors cursor-pointer"
                >
                  <Download size={11} />
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="font-mono text-[9.5px] uppercase tracking-[0.1em] px-2.5 py-1 border border-[#17181c]/22 rounded-[3px] hover:bg-[#17181c] hover:text-white transition-colors cursor-pointer"
                >
                  {t.switchAccount}
                </button>
              </div>
            </div>

            {/* Tab Bar */}
            <div className="grid grid-cols-3 border-b border-[#17181c]/14 shrink-0 bg-[#f4f2ed]">
              {(
                [
                  { id: 'add', label: t.tabAddSong },
                  { id: 'albums', label: `${t.tabAlbums} (${albums.length})` },
                  { id: 'songs', label: `${t.tabSongs} (${songs.length})` },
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
              {/* Starter Import Banner if brand-new email JSON */}
              {albums.length === 0 && (
                <div className="border border-[#0b3fa8]/25 bg-[#edf1f9] p-4 rounded-[4px]">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0b3fa8] mb-1">
                    {t.quickStart}
                  </p>
                  <p className="text-[12px] text-[#17181c]/75 mb-3">
                    {t.starterBannerText}
                  </p>
                  <button
                    type="button"
                    onClick={handleImportStarter}
                    className="px-3 py-1.5 bg-[#0b3fa8] text-white font-mono text-[9.5px] uppercase tracking-[0.1em] rounded-[3px] hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    {t.loadStarterBtn}
                  </button>
                </div>
              )}

              {/* TAB 1: ADD SONG */}
              {tab === 'add' && (
                <form onSubmit={handleAddSong} className="space-y-4">
                  <div>
                    <label className="block font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#17181c]/65 mb-1.5">
                      {t.youtubeLinkLabel}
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
                        {t.invalidYoutubeUrl}
                      </p>
                    )}
                    {duplicateSong && (
                      <p className="mt-1.5 text-[11px] font-medium text-[#8f241f]">
                        {t.duplicateLinkMsg(duplicateSong.albumName, duplicateSong.title)}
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
                            {t.readyId(parsedYoutubeId)}
                          </div>
                          <div className="text-[11px] text-[#17181c]/65 truncate">
                            {t.uniqueLinkVerified}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#17181c]/65 mb-1.5">
                      {t.songTitleLabel}
                    </label>
                    <input
                      type="text"
                      value={songTitle}
                      maxLength={SONG_TITLE_MAX}
                      onChange={(e) => setSongTitle(e.target.value)}
                      placeholder={t.songTitlePlaceholder}
                      className="w-full px-3 py-2 text-[12.5px] bg-[#fbfaf7] border border-[#17181c]/22 rounded-[3px] focus:outline-none focus:border-[#0b3fa8]"
                      required
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#17181c]/65">
                        {t.albumLabel}
                      </label>
                      <button
                        type="button"
                        onClick={() => setTab('albums')}
                        className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#0b3fa8] hover:underline cursor-pointer"
                      >
                        {t.createAlbumInline}
                      </button>
                    </div>
                    {albums.length === 0 ? (
                      <p className="text-[11.5px] text-[#17181c]/60 py-2">
                        {t.createAlbumFirstHint}
                      </p>
                    ) : (
                      <select
                        value={selectedAlbumId}
                        onChange={(e) => setSelectedAlbumId(e.target.value)}
                        className="w-full px-3 py-2 text-[12.5px] bg-[#fbfaf7] border border-[#17181c]/22 rounded-[3px] focus:outline-none focus:border-[#0b3fa8]"
                      >
                        {albums.map((album) => (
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
                      !parsedYoutubeId ||
                      Boolean(duplicateSong) ||
                      !songTitle.trim() ||
                      !selectedAlbumId
                    }
                    className="w-full py-2.5 px-4 flex items-center justify-center gap-2 rounded-[3px] bg-[#17181c] text-white font-mono text-[10px] uppercase tracking-[0.12em] hover:bg-[#0b3fa8] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus size={13} />
                    {t.addSongToAlbumBtn}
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
                      placeholder={t.newAlbumPlaceholder}
                      className="flex-1 px-3 py-2 text-[12.5px] bg-[#fbfaf7] border border-[#17181c]/22 rounded-[3px] focus:outline-none focus:border-[#0b3fa8]"
                      required
                    />
                    <button
                      type="submit"
                      disabled={!albumNameInput.trim()}
                      className="px-4 py-2 bg-[#17181c] text-white font-mono text-[9.5px] uppercase tracking-[0.1em] rounded-[3px] hover:bg-[#0b3fa8] transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      {t.create}
                    </button>
                  </form>

                  <div className="space-y-2">
                    {albums.length === 0 ? (
                      <p className="text-[12px] text-[#17181c]/55 py-4 text-center">
                        {t.noAlbumsHint}
                      </p>
                    ) : (
                      albums.map((album) => {
                        const liveCount = songs.filter((s) => s.albumId === album.id).length;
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
                                  {liveCount} {liveCount === 1 ? t.songSingular : t.songPlural}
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
                                {t.open}
                              </button>
                              <button
                                type="button"
                                disabled={!canDelete}
                                title={
                                  canDelete
                                    ? `${t.delete} "${album.name}"`
                                    : t.emptyAlbumLockHint
                                }
                                aria-label={
                                  canDelete
                                    ? `${t.delete} ${album.name}`
                                    : `${album.name} (${liveCount})`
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
                  {albums.some((a) => a.songCount > 0) && (
                    <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#17181c]/50">
                      {t.emptyAlbumLockHint}
                    </p>
                  )}
                </div>
              )}

              {/* TAB 3: SONGS */}
              {tab === 'songs' && (
                <div className="space-y-4">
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
                      {t.all} ({songs.length})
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
                      {t.liked} ({likedCount})
                    </button>
                    {albums.map((a) => (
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

                  <div className="space-y-2">
                    {visibleSongs.length === 0 ? (
                      <p className="text-[12px] text-[#17181c]/55 py-6 text-center">
                        {t.noSongsInFilter}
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

        {/* Confirmation Dialog */}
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
                {t.confirmDeleteTag}
              </p>
              <h3 className="font-hero-serif text-[20px] leading-snug mb-2">
                {pendingConfirm.kind === 'album'
                  ? t.confirmDeleteAlbum(pendingConfirm.album.name)
                  : t.confirmDeleteSong(pendingConfirm.song.title)}
              </h3>
              <p className="text-[12px] leading-relaxed text-[#17181c]/70 mb-5">
                {pendingConfirm.kind === 'album'
                  ? t.confirmDeleteAlbumDesc
                  : t.confirmDeleteSongDesc(pendingConfirm.song.albumName)}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  className="px-3.5 py-1.5 border border-[#17181c]/22 rounded-[3px] font-mono text-[9.5px] uppercase tracking-[0.1em] hover:bg-[#17181c]/8 transition-colors cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="px-3.5 py-1.5 bg-[#8f241f] text-white rounded-[3px] font-mono text-[9.5px] uppercase tracking-[0.1em] hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {t.delete}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
