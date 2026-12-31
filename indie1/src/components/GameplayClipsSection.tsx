import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ExternalLink,
  Film,
  Heart,
  Loader2,
  Play,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type { GameplayClip, IndieGame, PlatformType, UserProfile } from '../types';
import { isSafeHttpUrl, isSafeImageSrc, normalizeHttpUrl, parseVideoUrl } from '../data/games';
import { compressImageFile, getFriendlyError } from '../lib/imageUtils';
import {
  MAX_VIDEO_SIZE_BYTES,
  formatFileSize,
  uploadGameplayVideo,
  type ActiveUploadHandle,
  type UploadProgressInfo,
} from '../lib/storage';
import { GameImage } from './GameImage';
import { MascotGuide } from './onboarding/MascotGuide';

export interface CreateClipPayload {
  game: IndieGame | null;
  customGameTitle?: string;
  platform?: PlatformType;
  title: string;
  caption: string;
  image: string;
  videoUrl?: string;
}

interface GameplayClipsSectionProps {
  games: IndieGame[];
  clips: GameplayClip[];
  loading: boolean;
  currentUid: string | null;
  profile: UserProfile | null;
  likedIds: string[];
  onToggleLike: (clip: GameplayClip) => void;
  onCreateClip: (input: CreateClipPayload) => Promise<void>;
  onDeleteClip: (clipId: string) => Promise<void>;
  onSelectGame: (game: IndieGame) => void;
  onPublishGame?: () => void;
  onRequireSignIn: () => void;
}

const COMMUNITY_OPTION = '__community__';
const PLATFORMS: PlatformType[] = ['PC', 'Mobile', 'Cross-Platform'];

export function GameplayClipsSection({
  games,
  clips,
  loading,
  currentUid,
  profile,
  likedIds,
  onToggleLike,
  onCreateClip,
  onDeleteClip,
  onSelectGame,
  onRequireSignIn,
}: GameplayClipsSectionProps) {
  const [activeClip, setActiveClip] = useState<GameplayClip | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const modalBodyRef = useRef<HTMLDivElement>(null);

  const [selectedGameId, setSelectedGameId] = useState<string>(COMMUNITY_OPTION);
  const [customGameTitle, setCustomGameTitle] = useState('');
  const [platform, setPlatform] = useState<PlatformType>('PC');
  const [clipTitle, setClipTitle] = useState('');
  const [clipCaption, setClipCaption] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [clipImage, setClipImage] = useState('');
  const [clipUrlInput, setClipUrlInput] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState<{
    fileName: string;
    progress: UploadProgressInfo;
  } | null>(null);
  const videoUploadRef = useRef<ActiveUploadHandle | null>(null);

  useEffect(() => {
    if (!shareOpen) {
      videoUploadRef.current?.cancel();
      videoUploadRef.current = null;
      setUploadingVideo(null);
      return;
    }
    setFormError('');
    if (games.length > 0 && selectedGameId !== COMMUNITY_OPTION && !games.some((g) => g.id === selectedGameId)) {
      setSelectedGameId(games[0].id);
    } else if (games.length === 0) {
      setSelectedGameId(COMMUNITY_OPTION);
    }
  }, [shareOpen, games, selectedGameId]);

  useEffect(() => {
    if (!activeClip && !shareOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveClip(null);
        setShareOpen(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [activeClip, shareOpen]);

  const showFormError = (msg: string) => {
    setFormError(msg);
    requestAnimationFrame(() => {
      modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleClipImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 840);
      setClipImage(compressed);
      setFormError('');
    } catch (err) {
      showFormError(err instanceof Error ? err.message : 'Could not process that image.');
    }
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!currentUid) {
      showFormError('Sign in to upload a gameplay video.');
      return;
    }
    setFormError('');
    const handle = uploadGameplayVideo(currentUid, file, (progress) => {
      setUploadingVideo({ fileName: file.name, progress });
    });
    videoUploadRef.current = handle;
    setUploadingVideo({
      fileName: file.name,
      progress: { percent: 0, bytesTransferred: 0, totalBytes: file.size || 1 },
    });
    try {
      const result = await handle.promise;
      setVideoUrlInput(result.downloadUrl);
      setFormError('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not upload video.';
      if (msg !== 'Upload cancelled.') {
        showFormError(msg);
      }
    } finally {
      videoUploadRef.current = null;
      setUploadingVideo(null);
    }
  };

  const applyClipUrl = () => {
    const normalized = normalizeHttpUrl(clipUrlInput);
    if (!isSafeHttpUrl(normalized)) {
      showFormError('Enter a valid https:// or http:// image URL.');
      return;
    }
    setClipImage(normalized);
    setClipUrlInput('');
    setFormError('');
  };

  const openShareModal = () => {
    if (!profile || !currentUid) {
      onRequireSignIn();
      return;
    }
    setFormError('');
    setSelectedGameId(games.length > 0 ? games[0].id : COMMUNITY_OPTION);
    setShareOpen(true);
  };

  const handleShareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !currentUid) {
      setShareOpen(false);
      onRequireSignIn();
      return;
    }

    const cleanTitle = clipTitle.trim();
    if (!cleanTitle) {
      showFormError('Add a title for your gameplay moment.');
      return;
    }

    // Validate video URL if provided
    let finalVideoUrl = '';
    if (videoUrlInput.trim()) {
      const normalizedVideo = normalizeHttpUrl(videoUrlInput);
      if (!isSafeHttpUrl(normalizedVideo)) {
        showFormError('Enter a valid video link starting with https:// (YouTube, Vimeo, or .mp4/.webm).');
        return;
      }
      finalVideoUrl = normalizedVideo;
    }

    // Auto-apply image URL if user typed one without pressing Use
    let finalImage = clipImage;
    if (!finalImage && clipUrlInput.trim()) {
      const normalizedImg = normalizeHttpUrl(clipUrlInput);
      if (!isSafeHttpUrl(normalizedImg)) {
        showFormError('Enter a valid snapshot image URL starting with https://.');
        return;
      }
      finalImage = normalizedImg;
    }

    // If user pasted a YouTube video link and didn't upload a thumbnail, use YouTube thumbnail automatically
    if (!finalImage && finalVideoUrl) {
      const parsed = parseVideoUrl(finalVideoUrl);
      if (parsed?.kind === 'youtube') {
        finalImage = parsed.thumbnailUrl;
      }
    }

    const linkedGame =
      selectedGameId !== COMMUNITY_OPTION
        ? games.find((g) => g.id === selectedGameId) ?? null
        : null;

    if (!finalImage && linkedGame?.coverImage) {
      finalImage = linkedGame.coverImage;
    }

    if (!finalImage && !finalVideoUrl) {
      showFormError('Add a gameplay video link or upload a snapshot image to share your moment.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      await onCreateClip({
        game: linkedGame,
        customGameTitle: linkedGame ? undefined : customGameTitle.trim() || 'Community moment',
        platform: linkedGame ? linkedGame.platform : platform,
        title: cleanTitle,
        caption: clipCaption.trim() || `A gameplay moment shared by @${profile.username}.`,
        image: finalImage && isSafeImageSrc(finalImage) ? finalImage : '',
        videoUrl: finalVideoUrl,
      });
      setClipTitle('');
      setClipCaption('');
      setCustomGameTitle('');
      setVideoUrlInput('');
      setClipImage('');
      setClipUrlInput('');
      setShareOpen(false);
    } catch (err) {
      showFormError(getFriendlyError(err, 'Could not post moment. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (clipId: string) => {
    setDeletingId(clipId);
    try {
      await onDeleteClip(clipId);
      if (activeClip?.id === clipId) setActiveClip(null);
    } finally {
      setDeletingId(null);
    }
  };

  const openClipGame = (clip: GameplayClip) => {
    const game = games.find((g) => g.id === clip.gameId);
    if (game) {
      setActiveClip(null);
      onSelectGame(game);
    }
  };

  const liveActiveClip = activeClip
    ? clips.find((c) => c.id === activeClip.id) ?? activeClip
    : null;
  const activeVideo = liveActiveClip ? parseVideoUrl(liveActiveClip.videoUrl) : null;
  const activeLinkedGame = liveActiveClip
    ? games.find((g) => g.id === liveActiveClip.gameId) ?? null
    : null;
  const draftVideoPreview = parseVideoUrl(videoUrlInput);

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-[#2878D0]">Gameplay moments</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.025em] text-[#172E4D]">
            Videos &amp; snapshots from the community
          </h1>
          <p className="mt-1 text-sm text-[#4A5F7A]">
            Share gameplay clips, dev logs, lighting tests, speedrun highlights, and favorite scenes.
          </p>
        </div>

        <button
          type="button"
          onClick={openShareModal}
          className="inline-flex min-h-[42px] w-fit shrink-0 items-center gap-2 rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#E06823] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{profile ? 'Share a moment' : 'Sign in to post'}</span>
        </button>
      </div>

      {loading ? (
        <div className="mt-12 flex flex-col items-center justify-center py-12 text-[#64748B]">
          <Loader2 className="h-7 w-7 animate-spin text-[#2878D0]" />
          <p className="mt-3 text-sm font-medium">Loading gameplay moments...</p>
        </div>
      ) : clips.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-2xl border-2 border-dashed border-[#CBD7E5] bg-[#F8FAFD] px-6 py-14 text-center">
          <MascotGuide expression="excited" size="sm" theme="light" />
          <h2 className="mt-3 font-display text-xl font-bold text-[#172E4D]">
            No gameplay moments shared yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4A5F7A]">
            Share a gameplay video link (YouTube, Vimeo, or direct MP4/WebM) or upload a snapshot—even for works in progress!
          </p>
          <button
            type="button"
            onClick={openShareModal}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#E06823] cursor-pointer"
          >
            <Film className="h-4 w-4" />
            <span>{profile ? 'Share the first moment' : 'Sign in to post'}</span>
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {clips.map((clip) => {
            const liked = likedIds.includes(clip.id);
            const isAuthor = Boolean(currentUid && clip.authorId === currentUid);
            const hasVideo = Boolean(clip.videoUrl && parseVideoUrl(clip.videoUrl));

            return (
              <article
                key={clip.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#DCE4EE] bg-white transition-all duration-150 hover:border-[#2878D0]/60 hover:shadow-[0_8px_22px_rgba(23,46,77,0.07)]"
              >
                <button
                  type="button"
                  onClick={() => setActiveClip(clip)}
                  className="relative aspect-[16/10] w-full overflow-hidden bg-[#172E4D] cursor-pointer"
                  aria-label={`View moment: ${clip.title}`}
                >
                  <GameImage
                    src={clip.image}
                    alt={clip.title}
                    title={clip.gameTitle}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-[#172E4D]/20 transition-colors group-hover:bg-[#172E4D]/10" />
                  <span className="absolute inset-0 m-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-[#2878D0] shadow-md transition-transform duration-150 group-hover:scale-110 group-hover:bg-[#F47B35] group-hover:text-white">
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </span>
                  {hasVideo && (
                    <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-[#172E4D]/85 px-2 py-0.5 text-[11px] font-bold text-white">
                      <Video className="h-3 w-3 text-[#F47B35]" />
                      <span>Video</span>
                    </span>
                  )}
                </button>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-[#2878D0]">{clip.gameTitle}</p>
                    {isAuthor && (
                      <button
                        type="button"
                        disabled={deletingId === clip.id}
                        onClick={() => handleDelete(clip.id)}
                        aria-label={`Delete ${clip.title}`}
                        className="text-[#94A3B8] hover:text-rose-600 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveClip(clip)}
                    className="mt-1 line-clamp-2 text-left font-display text-[15px] font-bold leading-snug text-[#172E4D] hover:text-[#2878D0] cursor-pointer"
                  >
                    {clip.title}
                  </button>

                  <div className="mt-auto flex items-center justify-between pt-4 text-xs text-[#64748B]">
                    <span className="truncate">{clip.creatorHandle}</span>

                    <button
                      type="button"
                      onClick={() => onToggleLike(clip)}
                      aria-pressed={liked}
                      aria-label={liked ? `Unlike ${clip.title}` : `Like ${clip.title}`}
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                        liked ? 'text-[#F47B35]' : 'text-[#64748B] hover:text-[#F47B35]'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                      <span>{clip.likesCount}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Share Moment / Video Modal */}
      <AnimatePresence>
        {shareOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label="Share gameplay moment"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (!submitting) setShareOpen(false);
              }}
              className="absolute inset-0 bg-[#172E4D]/60 backdrop-blur-xs"
            />
            <motion.form
              noValidate
              onSubmit={(e) => void handleShareSubmit(e)}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 flex max-h-[90svh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[#E6ECF3] bg-[#F8FAFD] px-5 py-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#172E4D]">
                    Share a gameplay moment
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Post a video link or snapshot directly to Gameplay Moments.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShareOpen(false)}
                  aria-label="Close modal"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] bg-white text-[#4A5F7A] hover:text-[#172E4D] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div ref={modalBodyRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
                {formError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-[#F47B35]/50 bg-[#FFF4EC] px-3.5 py-2.5 text-xs font-semibold text-[#B84A0C]"
                  >
                    {formError}
                  </p>
                )}

                <div>
                  <label htmlFor="clip-game" className="block text-sm font-semibold text-[#172E4D]">
                    Game
                  </label>
                  <select
                    id="clip-game"
                    value={selectedGameId}
                    onChange={(e) => setSelectedGameId(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  >
                    {games.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                    <option value={COMMUNITY_OPTION}>General / WIP / Other game</option>
                  </select>
                </div>

                {selectedGameId === COMMUNITY_OPTION && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="clip-custom-game" className="block text-xs font-bold text-[#172E4D]">
                        Game name (optional)
                      </label>
                      <input
                        id="clip-custom-game"
                        type="text"
                        maxLength={80}
                        value={customGameTitle}
                        onChange={(e) => setCustomGameTitle(e.target.value)}
                        placeholder="e.g., My WIP Platformer"
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD7E5] px-3 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="clip-platform" className="block text-xs font-bold text-[#172E4D]">
                        Platform
                      </label>
                      <select
                        id="clip-platform"
                        value={platform}
                        onChange={(e) => setPlatform(e.target.value as PlatformType)}
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                      >
                        {PLATFORMS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="clip-title" className="block text-sm font-semibold text-[#172E4D]">
                    Moment title *
                  </label>
                  <input
                    id="clip-title"
                    type="text"
                    maxLength={100}
                    value={clipTitle}
                    onChange={(e) => setClipTitle(e.target.value)}
                    placeholder="First boss clear, lighting test, favorite scene..."
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-[#CBD7E5] px-3.5 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>

                <div className="space-y-2 rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="clip-video-url" className="text-xs font-bold text-[#172E4D]">
                      Gameplay video <span className="font-normal text-[#64748B]">(upload or paste link)</span>
                    </label>
                    <label
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#2878D0] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E61AC] ${
                        uploadingVideo ? 'pointer-events-none opacity-60' : 'cursor-pointer'
                      }`}
                    >
                      <Video className="h-3.5 w-3.5" />
                      <span>Upload video</span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.webm,.mov,.ogg"
                        disabled={Boolean(uploadingVideo)}
                        onChange={(e) => void handleVideoFileUpload(e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <input
                    id="clip-video-url"
                    type="url"
                    value={videoUrlInput}
                    onChange={(e) => setVideoUrlInput(e.target.value)}
                    placeholder="Or paste YouTube, Vimeo, or direct .mp4/.webm URL"
                    className="min-h-[40px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                  <p className="text-[11px] text-[#64748B]">
                    Direct video uploads stored on Indie (max {formatFileSize(MAX_VIDEO_SIZE_BYTES)}).
                  </p>
                  {uploadingVideo && (
                    <div className="rounded-lg border border-[#D4E4F5] bg-[#EAF3FC] p-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-[#172E4D]">
                          Uploading {uploadingVideo.fileName}…
                        </span>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono font-bold text-[#2878D0]">
                            {uploadingVideo.progress.percent}%
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              videoUploadRef.current?.cancel();
                              videoUploadRef.current = null;
                              setUploadingVideo(null);
                            }}
                            className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white">
                        <div
                          className="h-full rounded-full bg-[#2878D0] transition-all duration-150"
                          style={{ width: `${uploadingVideo.progress.percent}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {draftVideoPreview?.kind === 'youtube' && !clipImage && (
                    <p className="text-xs font-medium text-[#2878D0]">
                      YouTube video detected — we&apos;ll automatically use its thumbnail if you don&apos;t upload a custom snapshot.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="clip-caption" className="block text-sm font-semibold text-[#172E4D]">
                    Caption
                  </label>
                  <textarea
                    id="clip-caption"
                    rows={2}
                    maxLength={400}
                    value={clipCaption}
                    onChange={(e) => setClipCaption(e.target.value)}
                    placeholder="Tell players what happened in this moment."
                    className="mt-1 w-full rounded-lg border border-[#CBD7E5] px-3.5 py-2 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>

                <div className="space-y-2 rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-3.5">
                  <p className="text-xs font-bold text-[#172E4D]">
                    Snapshot / thumbnail image {videoUrlInput.trim() ? '(optional)' : '*'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-[#CBD7E5] bg-white px-3.5 py-2 text-xs font-semibold text-[#172E4D] hover:border-[#2878D0]">
                      <Upload className="h-3.5 w-3.5 text-[#2878D0]" />
                      <span>{clipImage ? 'Replace image' : 'Upload snapshot'}</span>
                      <input type="file" accept="image/*" onChange={handleClipImageUpload} className="sr-only" />
                    </label>
                    <div className="flex min-w-[180px] flex-1 gap-1.5">
                      <input
                        type="url"
                        value={clipUrlInput}
                        onChange={(e) => setClipUrlInput(e.target.value)}
                        placeholder="Or paste image URL"
                        className="min-h-[38px] flex-1 rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs text-[#172E4D]"
                      />
                      <button
                        type="button"
                        onClick={applyClipUrl}
                        className="min-h-[38px] rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs font-semibold text-[#172E4D] hover:border-[#2878D0] cursor-pointer"
                      >
                        Use
                      </button>
                    </div>
                  </div>
                  {clipImage && (
                    <div className="relative overflow-hidden rounded-lg border border-[#DCE4EE] bg-white">
                      <img src={clipImage} alt="Clip preview" className="max-h-36 w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setClipImage('')}
                        className="absolute right-2 top-2 rounded bg-white/95 px-2 py-0.5 text-xs font-semibold text-[#172E4D] shadow cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 justify-end gap-3 border-t border-[#E6ECF3] bg-white px-5 py-4">
                <button
                  type="button"
                  onClick={() => setShareOpen(false)}
                  disabled={submitting}
                  className="min-h-[40px] rounded-lg border border-[#CBD7E5] px-4 text-sm font-semibold text-[#172E4D] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 text-sm font-semibold text-white hover:bg-[#E06823] disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{submitting ? 'Posting...' : 'Post moment'}</span>
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Preview Modal */}
      <AnimatePresence>
        {liveActiveClip && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={liveActiveClip.title}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveClip(null)}
              className="absolute inset-0 bg-[#172E4D]/65 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              className="relative z-10 max-h-[92svh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE4EE] bg-white shadow-2xl"
            >
              <div className="relative aspect-[16/9] overflow-hidden bg-[#172E4D]">
                {activeVideo?.kind === 'youtube' || activeVideo?.kind === 'vimeo' ? (
                  <iframe
                    src={activeVideo.embedUrl}
                    title={liveActiveClip.title}
                    className="h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : activeVideo?.kind === 'direct' ? (
                  <video
                    src={activeVideo.src}
                    poster={liveActiveClip.image || undefined}
                    controls
                    playsInline
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <>
                    <GameImage
                      src={liveActiveClip.image}
                      alt={liveActiveClip.title}
                      title={liveActiveClip.gameTitle}
                      className="h-full w-full object-cover"
                      priority
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#172E4D]/85 via-[#172E4D]/35 to-transparent p-5 pt-12">
                      <p className="text-xs font-medium text-white/85">
                        {liveActiveClip.gameTitle} · {liveActiveClip.platform}
                      </p>
                      <h3 className="mt-1 font-display text-xl font-bold text-white sm:text-2xl">
                        {liveActiveClip.title}
                      </h3>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setActiveClip(null)}
                  aria-label="Close moment preview"
                  className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/95 text-[#172E4D] shadow cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-6">
                {activeVideo && activeVideo.kind !== 'external' && (
                  <div className="mb-3">
                    <p className="text-xs font-semibold text-[#2878D0]">
                      {liveActiveClip.gameTitle} · {liveActiveClip.platform}
                    </p>
                    <h3 className="mt-0.5 font-display text-xl font-bold text-[#172E4D]">
                      {liveActiveClip.title}
                    </h3>
                  </div>
                )}

                <p className="text-base font-medium leading-relaxed text-[#172E4D]">
                  {liveActiveClip.caption}
                </p>
                <p className="mt-2 text-sm text-[#64748B]">
                  Shared by{' '}
                  <span className="font-semibold text-[#2878D0]">
                    {liveActiveClip.creatorHandle}
                  </span>{' '}
                  ({liveActiveClip.creatorRole})
                </p>

                {activeVideo?.kind === 'external' && (
                  <a
                    href={activeVideo.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#EAF3FC] px-4 py-2 text-sm font-semibold text-[#2878D0] hover:bg-[#dcebfb]"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Open video link</span>
                  </a>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF1F6] pt-5">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleLike(liveActiveClip)}
                      className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold cursor-pointer ${
                        likedIds.includes(liveActiveClip.id)
                          ? 'border-[#F47B35] bg-[#FFF4EC] text-[#D9641F]'
                          : 'border-[#DCE4EE] bg-white text-[#172E4D] hover:border-[#F47B35]'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${
                          likedIds.includes(liveActiveClip.id) ? 'fill-current' : ''
                        }`}
                      />
                      <span>{liveActiveClip.likesCount} likes</span>
                    </button>

                    {currentUid && liveActiveClip.authorId === currentUid && (
                      <button
                        type="button"
                        onClick={() => handleDelete(liveActiveClip.id)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>

                  {activeLinkedGame && (
                    <button
                      type="button"
                      onClick={() => openClipGame(liveActiveClip)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#2878D0] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1E61AC] cursor-pointer"
                    >
                      <span>Open {liveActiveClip.gameTitle}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
