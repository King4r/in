import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  HardDriveUpload,
  ImagePlus,
  Link as LinkIcon,
  Loader2,
  Plus,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { GAME_GENRES, isSafeHttpUrl, isSafeImageSrc, normalizeHttpUrl } from '../data/games';
import type {
  GameLink,
  GameStage,
  IndieGame,
  PlatformType,
  UserProfile,
} from '../types';
import { compressImageFile, getFriendlyError, makeDocId } from '../lib/imageUtils';
import type { SaveGameInput } from '../lib/indieStore';
import {
  BUILD_ACCEPT_ATTR,
  MAX_BUILD_SIZE_BYTES,
  deleteStoredFileByUrl,
  formatFileSize,
  isIndieHostedUrl,
  uploadGameBuild,
  type ActiveUploadHandle,
  type UploadProgressInfo,
} from '../lib/storage';

interface SubmitGameModalProps {
  open: boolean;
  ownerUid: string | null;
  editingGame: IndieGame | null;
  profile: UserProfile | null;
  onClose: () => void;
  onSaveGame: (input: SaveGameInput, isEdit: boolean) => Promise<void>;
  onDeleteGame?: (gameId: string) => Promise<void>;
}

const STAGES: GameStage[] = [
  'Prototype',
  'Playable Demo',
  'Closed Beta',
  'Early Access',
  'Released',
];

const PLATFORMS: PlatformType[] = ['PC', 'Mobile', 'Cross-Platform'];
const MAX_SCREENSHOTS = 4;

export function SubmitGameModal({
  open,
  ownerUid,
  editingGame,
  profile,
  onClose,
  onSaveGame,
  onDeleteGame,
}: SubmitGameModalProps) {
  const [title, setTitle] = useState('');
  const [studio, setStudio] = useState('');
  const [studioLocation, setStudioLocation] = useState('');
  const [genre, setGenre] = useState(GAME_GENRES[0]);
  const [platform, setPlatform] = useState<PlatformType>('PC');
  const [platformDetail, setPlatformDetail] = useState('');
  const [stage, setStage] = useState<GameStage>('Playable Demo');
  const [version, setVersion] = useState('');
  const [releaseWindow, setReleaseWindow] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [installInstructions, setInstallInstructions] = useState('');
  const [systemRequirements, setSystemRequirements] = useState('');
  const [importantNotes, setImportantNotes] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [coverUrlInput, setCoverUrlInput] = useState('');
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [screenshotUrlInput, setScreenshotUrlInput] = useState('');
  const [links, setLinks] = useState<GameLink[]>([]);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [error, setError] = useState('');
  const [savingTarget, setSavingTarget] = useState<'draft' | 'pending' | 'delete' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadLabel, setUploadLabel] = useState('');
  const [uploadingBuild, setUploadingBuild] = useState<{
    fileName: string;
    progress: UploadProgressInfo;
  } | null>(null);
  const activeUploadRef = useRef<ActiveUploadHandle | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  const showError = (msg: string) => {
    setError(msg);
    requestAnimationFrame(() => {
      scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  useEffect(() => {
    if (!open) {
      activeUploadRef.current?.cancel();
      activeUploadRef.current = null;
      setUploadingBuild(null);
      return;
    }
    setError('');
    setConfirmDelete(false);
    setSavingTarget(null);
    setUploadLabel('');
    setUploadingBuild(null);
    setCoverUrlInput('');
    setScreenshotUrlInput('');
    setLinkLabel('');
    setLinkUrl('');

    if (editingGame) {
      setTitle(editingGame.title);
      setStudio(editingGame.studio);
      setStudioLocation(editingGame.studioLocation);
      setGenre(editingGame.genre);
      setPlatform(editingGame.platform);
      setPlatformDetail(editingGame.platformDetail);
      setStage(editingGame.stage);
      setVersion(editingGame.version);
      setReleaseWindow(editingGame.releaseWindow);
      setTagline(editingGame.tagline);
      setDescription(editingGame.description);
      setInstallInstructions(editingGame.installInstructions);
      setSystemRequirements(editingGame.systemRequirements);
      setImportantNotes(editingGame.importantNotes);
      setCoverImage(editingGame.coverImage);
      setScreenshots(editingGame.screenshots.slice(0, MAX_SCREENSHOTS));
      setLinks(editingGame.links.slice(0, 6));
    } else {
      setTitle('');
      setStudio(profile?.displayName || profile?.username || '');
      setStudioLocation('');
      setGenre(GAME_GENRES[0]);
      setPlatform('PC');
      setPlatformDetail('');
      setStage('Playable Demo');
      setVersion('0.1.0');
      setReleaseWindow('');
      setTagline('');
      setDescription('');
      setInstallInstructions('');
      setSystemRequirements('');
      setImportantNotes('');
      setCoverImage('');
      setScreenshots([]);
      setLinks([]);
    }
  }, [open, editingGame, profile]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 840);
      setCoverImage(dataUrl);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load cover artwork.');
    }
  };

  const handleApplyCoverUrl = () => {
    const normalized = normalizeHttpUrl(coverUrlInput);
    if (!isSafeHttpUrl(normalized)) {
      showError('Enter a valid https:// or http:// image URL for cover artwork.');
      return;
    }
    setCoverImage(normalized);
    setCoverUrlInput('');
    setError('');
  };

  const handleScreenshotsUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    try {
      const loaded: string[] = [];
      for (const file of files.slice(0, MAX_SCREENSHOTS - screenshots.length)) {
        loaded.push(await compressImageFile(file, 720));
      }
      setScreenshots((prev) => [...prev, ...loaded].slice(0, MAX_SCREENSHOTS));
      setError('');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not load screenshot.');
    }
  };

  const handleAddScreenshotUrl = () => {
    const normalized = normalizeHttpUrl(screenshotUrlInput);
    if (!isSafeHttpUrl(normalized)) {
      showError('Enter a valid https:// or http:// URL for the screenshot.');
      return;
    }
    if (screenshots.length >= MAX_SCREENSHOTS) {
      showError(`You can add up to ${MAX_SCREENSHOTS} screenshots per game page.`);
      return;
    }
    setScreenshots((prev) => [...prev, normalized]);
    setScreenshotUrlInput('');
    setError('');
  };

  const handleAddLink = () => {
    const cleanLabel = linkLabel.trim();
    const cleanUrl = normalizeHttpUrl(linkUrl);
    if (!cleanLabel) {
      showError('Add a label for your download or play link (e.g., Windows Demo).');
      return;
    }
    if (!isSafeHttpUrl(cleanUrl)) {
      showError('Download or play links must start with https:// or http://.');
      return;
    }
    if (links.length >= 6) {
      showError('You can add up to 6 links per game page.');
      return;
    }
    setLinks((prev) => [...prev, { id: makeDocId('link'), label: cleanLabel, url: cleanUrl }]);
    setLinkLabel('');
    setLinkUrl('');
    setError('');
  };

  const handleUploadBuildFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ownerUid) {
      showError('Sign in to upload a game or app build.');
      return;
    }
    if (links.length >= 6) {
      showError('You can add up to 6 builds/links per game page. Remove one first.');
      return;
    }

    setError('');
    const handle = uploadGameBuild(ownerUid, file, (progress) => {
      setUploadingBuild({ fileName: file.name, progress });
    });
    activeUploadRef.current = handle;
    setUploadingBuild({
      fileName: file.name,
      progress: { percent: 0, bytesTransferred: 0, totalBytes: file.size || 1 },
    });

    try {
      const result = await handle.promise;
      const sizeText = formatFileSize(result.fileSize);
      const defaultLabel = `${result.fileName.replace(/\.[^.]+$/, '').slice(0, 26)} (${sizeText})`;
      const finalLabel = (uploadLabel.trim() || defaultLabel).slice(0, 40);
      setLinks((prev) =>
        [
          ...prev,
          { id: makeDocId('link'), label: finalLabel, url: result.downloadUrl },
        ].slice(0, 6)
      );
      setUploadLabel('');
      setError('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not upload build.';
      if (msg !== 'Upload cancelled.') {
        showError(msg);
      }
    } finally {
      activeUploadRef.current = null;
      setUploadingBuild(null);
    }
  };

  const handleCancelBuildUpload = () => {
    activeUploadRef.current?.cancel();
    activeUploadRef.current = null;
    setUploadingBuild(null);
  };

  const handleRemoveLink = (item: GameLink) => {
    setLinks((prev) => prev.filter((l) => l.id !== item.id));
    if (isIndieHostedUrl(item.url)) {
      void deleteStoredFileByUrl(item.url);
    }
  };

  const canUpload = Boolean(profile?.roles.includes('developer'));

  const submitWithStatus = async (targetStatus: 'draft' | 'pending') => {
    if (!canUpload) {
      showError('Only registered Developer / Creator accounts can submit games.');
      return;
    }
    const cleanTitle = title.trim();
    const cleanStudio = studio.trim();
    const cleanTagline = tagline.trim();
    const cleanDesc = description.trim();

    if (cleanTitle.length < 2) {
      showError('Please enter your game title (at least 2 characters).');
      return;
    }
    if (!cleanStudio) {
      showError('Please enter your studio or creator name.');
      return;
    }
    if (!cleanTagline) {
      showError('Please add a short one-line tagline for your game.');
      return;
    }
    if (cleanDesc.length < 15) {
      showError(
        `Please write a description of your game (${cleanDesc.length}/15 characters minimum).`
      );
      return;
    }

    // Auto-include any pending cover URL typed without clicking "Use URL"
    let finalCover = coverImage;
    if (!finalCover && coverUrlInput.trim()) {
      const normalizedCover = normalizeHttpUrl(coverUrlInput);
      if (!isSafeHttpUrl(normalizedCover)) {
        showError('Your cover image URL must start with https:// or http://.');
        return;
      }
      finalCover = normalizedCover;
      setCoverImage(normalizedCover);
      setCoverUrlInput('');
    }

    // Auto-include any pending screenshot URL typed without clicking "Add"
    let finalScreenshots = [...screenshots];
    if (screenshotUrlInput.trim()) {
      const normalizedShot = normalizeHttpUrl(screenshotUrlInput);
      if (!isSafeHttpUrl(normalizedShot)) {
        showError('Your screenshot URL must start with https:// or http://.');
        return;
      }
      if (finalScreenshots.length < MAX_SCREENSHOTS) {
        finalScreenshots.push(normalizedShot);
        setScreenshots(finalScreenshots);
        setScreenshotUrlInput('');
      }
    }

    // Auto-include any pending download link typed without clicking "Add link"
    let finalLinks = [...links];
    if (linkUrl.trim()) {
      const normalizedLink = normalizeHttpUrl(linkUrl);
      if (!isSafeHttpUrl(normalizedLink)) {
        showError('Download or play links must start with https:// or http://.');
        return;
      }
      if (finalLinks.length < 6) {
        finalLinks.push({
          id: makeDocId('link'),
          label: (linkLabel.trim() || 'Download / Play').slice(0, 40),
          url: normalizedLink,
        });
        setLinks(finalLinks);
        setLinkLabel('');
        setLinkUrl('');
      }
    }

    if (targetStatus === 'pending' && finalLinks.length === 0) {
      showError('Add at least one download or play link before submitting for review (or save as Draft).');
      return;
    }

    setSavingTarget(targetStatus);
    setError('');
    try {
      await onSaveGame(
        {
          id: editingGame?.id,
          title: cleanTitle,
          studio: cleanStudio,
          studioLocation: studioLocation.trim(),
          genre,
          platform,
          platformDetail: platformDetail.trim() || platform,
          stage,
          version: version.trim(),
          releaseWindow: releaseWindow.trim() || 'TBA',
          coverImage: finalCover && isSafeImageSrc(finalCover) ? finalCover : '',
          tagline: cleanTagline,
          description: cleanDesc,
          installInstructions: installInstructions.trim(),
          systemRequirements: systemRequirements.trim(),
          importantNotes: importantNotes.trim(),
          screenshots: finalScreenshots.filter(isSafeImageSrc).slice(0, MAX_SCREENSHOTS),
          links: finalLinks.filter((l) => isSafeHttpUrl(l.url)).slice(0, 6),
          targetStatus,
        },
        Boolean(editingGame)
      );
      onClose();
    } catch (err) {
      showError(getFriendlyError(err, 'Could not save your game listing.'));
    } finally {
      setSavingTarget(null);
    }
  };

  if (!canUpload) return null;

  const isBusy = savingTarget !== null;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-game-heading"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#172E4D]/60 backdrop-blur-xs"
          />

          <motion.form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void submitWithStatus('pending');
            }}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[92svh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#E6ECF3] bg-[#F3F5F8] px-5 py-4 sm:px-7">
              <div>
                <h2 id="submit-game-heading" className="font-display text-xl font-bold text-[#172E4D] sm:text-2xl">
                  {editingGame ? `Edit ${editingGame.title}` : 'Create game submission'}
                </h2>
                <p className="text-xs text-[#4A5F7A]">
                  Submissions stay private until reviewed and approved by Indie administrators.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close form"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] bg-white text-[#4A5F7A] hover:text-[#172E4D] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div ref={scrollBodyRef} className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-6 sm:px-7">
              {/* Verification Notice */}
              {editingGame?.verificationStatus === 'approved' ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-4 py-3 text-xs text-[#9A3412]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Saving changes to an approved listing moves it back to <strong>Pending</strong> (or <strong>Draft</strong>) so our team can re-verify your updated build and links.
                  </span>
                </div>
              ) : editingGame?.reviewNotes ? (
                <div className="rounded-xl border border-[#FDE047] bg-[#FEF9C3] px-4 py-3 text-xs text-[#854D0E]">
                  <p className="font-bold">Latest admin feedback:</p>
                  <p className="mt-1 whitespace-pre-line">{editingGame.reviewNotes}</p>
                </div>
              ) : null}

              {error && (
                <div role="alert" className="rounded-lg border border-[#F47B35]/50 bg-[#FFF4EC] px-4 py-3 text-sm font-medium text-[#B84A0C]">
                  {error}
                </div>
              )}

              {/* Basic Info */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="game-title" className="block text-sm font-semibold text-[#172E4D]">
                    Game title *
                  </label>
                  <input
                    id="game-title"
                    type="text"
                    required
                    maxLength={80}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter your game's title"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3.5 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="game-studio" className="block text-sm font-semibold text-[#172E4D]">
                    Developer / studio name *
                  </label>
                  <input
                    id="game-studio"
                    type="text"
                    required
                    maxLength={60}
                    value={studio}
                    onChange={(e) => setStudio(e.target.value)}
                    placeholder="Your name or studio"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3.5 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="game-genre" className="block text-sm font-semibold text-[#172E4D]">
                    Genre
                  </label>
                  <select
                    id="game-genre"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  >
                    {GAME_GENRES.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="game-platform" className="block text-sm font-semibold text-[#172E4D]">
                    Platform
                  </label>
                  <select
                    id="game-platform"
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as PlatformType)}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="game-stage" className="block text-sm font-semibold text-[#172E4D]">
                    Build stage
                  </label>
                  <select
                    id="game-stage"
                    value={stage}
                    onChange={(e) => setStage(e.target.value as GameStage)}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="game-version" className="block text-sm font-semibold text-[#172E4D]">
                    Version <span className="font-normal text-[#64748B]">(e.g., 1.0.0)</span>
                  </label>
                  <input
                    id="game-version"
                    type="text"
                    maxLength={30}
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="v1.0.0 or Demo 0.4"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3.5 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="game-platform-detail" className="block text-sm font-semibold text-[#172E4D]">
                    Supported devices
                  </label>
                  <input
                    id="game-platform-detail"
                    type="text"
                    maxLength={80}
                    value={platformDetail}
                    onChange={(e) => setPlatformDetail(e.target.value)}
                    placeholder="Windows, macOS, Android"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3.5 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="game-release" className="block text-sm font-semibold text-[#172E4D]">
                    Release window
                  </label>
                  <input
                    id="game-release"
                    type="text"
                    maxLength={40}
                    value={releaseWindow}
                    onChange={(e) => setReleaseWindow(e.target.value)}
                    placeholder="Out now / Q3 2027"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3.5 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="game-location" className="block text-sm font-semibold text-[#172E4D]">
                    Location
                  </label>
                  <input
                    id="game-location"
                    type="text"
                    maxLength={60}
                    value={studioLocation}
                    onChange={(e) => setStudioLocation(e.target.value)}
                    placeholder="Bristol, UK"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3.5 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="game-tagline" className="block text-sm font-semibold text-[#172E4D]">
                    Short tagline *
                  </label>
                  <input
                    id="game-tagline"
                    type="text"
                    required
                    maxLength={140}
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="A concise one-line pitch for your game card"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#CBD7E5] bg-white px-3.5 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="game-description" className="block text-sm font-semibold text-[#172E4D]">
                      Description *
                    </label>
                    <span
                      className={`text-xs font-medium tabular-nums ${
                        description.trim().length >= 15 ? 'text-emerald-700' : 'text-[#64748B]'
                      }`}
                    >
                      {description.trim().length}/15 min
                    </span>
                  </div>
                  <textarea
                    id="game-description"
                    rows={4}
                    maxLength={4000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your game, core gameplay loop, controls, and what makes it special."
                    className="mt-1.5 w-full rounded-lg border border-[#CBD7E5] bg-white px-3.5 py-2.5 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>
              </div>

              {/* Cover Artwork */}
              <div className="rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-4 sm:p-5">
                <p className="text-sm font-bold text-[#172E4D]">Cover artwork</p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Upload an image (automatically optimized) or paste a direct https:// URL.
                </p>

                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <label className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#2878D0] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E61AC]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload image</span>
                    <input type="file" accept="image/*" onChange={handleCoverUpload} className="sr-only" />
                  </label>

                  <div className="flex flex-1 gap-2">
                    <input
                      type="url"
                      value={coverUrlInput}
                      onChange={(e) => setCoverUrlInput(e.target.value)}
                      placeholder="https://example.com/cover.png"
                      className="min-h-[40px] flex-1 rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoverUrl}
                      className="min-h-[40px] rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs font-semibold text-[#172E4D] hover:border-[#2878D0] cursor-pointer"
                    >
                      Use URL
                    </button>
                  </div>
                </div>

                {coverImage && (
                  <div className="relative mt-4 overflow-hidden rounded-lg border border-[#DCE4EE] bg-white">
                    <img
                      src={coverImage}
                      alt="Cover preview"
                      referrerPolicy="no-referrer"
                      className="aspect-[16/9] max-h-52 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setCoverImage('')}
                      className="absolute right-2 top-2 rounded-md bg-white/95 px-2 py-1 text-xs font-semibold text-[#172E4D] shadow hover:bg-white cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {/* Screenshots */}
              <div className="rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#172E4D]">
                      Screenshots ({screenshots.length}/{MAX_SCREENSHOTS})
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Showcase real moments from your game.
                    </p>
                  </div>
                  {screenshots.length < MAX_SCREENSHOTS && (
                    <label className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#2878D0] bg-white px-3 py-1.5 text-xs font-semibold text-[#2878D0] hover:bg-[#EAF3FC]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Add files</span>
                      <input type="file" accept="image/*" multiple onChange={handleScreenshotsUpload} className="sr-only" />
                    </label>
                  )}
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    type="url"
                    value={screenshotUrlInput}
                    onChange={(e) => setScreenshotUrlInput(e.target.value)}
                    placeholder="Or paste screenshot URL (https://...)"
                    className="min-h-[38px] flex-1 rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddScreenshotUrl}
                    className="min-h-[38px] rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs font-semibold text-[#172E4D] hover:border-[#2878D0] cursor-pointer"
                  >
                    Add
                  </button>
                </div>

                {screenshots.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {screenshots.map((shot, idx) => (
                      <div key={`${shot.slice(0, 24)}-${idx}`} className="relative overflow-hidden rounded-lg border border-[#DCE4EE] bg-white">
                        <img
                          src={shot}
                          alt={`Screenshot ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="aspect-[16/10] w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setScreenshots((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove screenshot ${idx + 1}`}
                          className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/95 text-[#172E4D] shadow hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Download & Installation Info */}
              <div className="rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-4 sm:p-5 space-y-4">
                <div>
                  <p className="text-sm font-bold text-[#172E4D]">
                    App / game build &amp; play links ({links.length}/6) *
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Upload your game/app directly to Indie (up to {formatFileSize(MAX_BUILD_SIZE_BYTES)}) or add an external download/play link.
                  </p>

                  {/* Direct File Upload to Indie Storage */}
                  <div className="mt-3 rounded-xl border-2 border-dashed border-[#2878D0]/35 bg-white p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        maxLength={40}
                        value={uploadLabel}
                        disabled={Boolean(uploadingBuild)}
                        onChange={(e) => setUploadLabel(e.target.value)}
                        placeholder="Optional label (e.g., Android APK v1.0)"
                        className="min-h-[40px] flex-1 rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none disabled:opacity-60"
                      />
                      <label
                        className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#E06823] ${
                          uploadingBuild || links.length >= 6
                            ? 'pointer-events-none opacity-60'
                            : 'cursor-pointer'
                        }`}
                      >
                        <HardDriveUpload className="h-4 w-4" />
                        <span>Upload game / app file</span>
                        <input
                          type="file"
                          accept={BUILD_ACCEPT_ATTR}
                          disabled={Boolean(uploadingBuild) || links.length >= 6}
                          onChange={(e) => void handleUploadBuildFile(e)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <p className="mt-2 text-[11px] text-[#64748B]">
                      Accepted: .zip, .apk, .aab, .exe, .msi, .dmg, .pkg, .AppImage, .deb, .7z, .rar, .tar, .gz, .ipa, .html
                    </p>

                    {uploadingBuild && (
                      <div className="mt-3 rounded-lg border border-[#D4E4F5] bg-[#EAF3FC] p-3">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[#172E4D]">
                            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#2878D0]" />
                            <span className="truncate">Uploading {uploadingBuild.fileName}…</span>
                          </span>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-mono font-bold text-[#2878D0]">
                              {uploadingBuild.progress.percent}%
                            </span>
                            <button
                              type="button"
                              onClick={handleCancelBuildUpload}
                              className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
                          <div
                            className="h-full rounded-full bg-[#2878D0] transition-all duration-150"
                            style={{ width: `${uploadingBuild.progress.percent}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-[#4A5F7A]">
                          {formatFileSize(uploadingBuild.progress.bytesTransferred)} /{' '}
                          {formatFileSize(uploadingBuild.progress.totalBytes)}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* External Link Option */}
                  <div className="mt-3">
                    <p className="mb-1.5 text-[11px] font-semibold text-[#64748B]">
                      Or add an external download / play link:
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.5fr_auto]">
                      <input
                        type="text"
                        maxLength={40}
                        value={linkLabel}
                        onChange={(e) => setLinkLabel(e.target.value)}
                        placeholder="Label (e.g., Windows Build)"
                        className="min-h-[40px] rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                      />
                      <input
                        type="url"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        placeholder="https://yourgame.example/download"
                        className="min-h-[40px] rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddLink}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg bg-[#2878D0] px-3.5 text-xs font-semibold text-white hover:bg-[#1E61AC] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add link</span>
                      </button>
                    </div>
                  </div>

                  {links.length > 0 && (
                    <ul className="mt-3 divide-y divide-[#E6ECF3] rounded-lg border border-[#DCE4EE] bg-white">
                      {links.map((item) => {
                        const hosted = isIndieHostedUrl(item.url);
                        return (
                          <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
                            <div className="flex min-w-0 items-center gap-2">
                              {hosted ? (
                                <HardDriveUpload className="h-3.5 w-3.5 shrink-0 text-[#F47B35]" />
                              ) : (
                                <LinkIcon className="h-3.5 w-3.5 shrink-0 text-[#2878D0]" />
                              )}
                              <span className="font-semibold text-[#172E4D]">{item.label}</span>
                              {hosted && (
                                <span className="shrink-0 rounded bg-[#EAF3FC] px-1.5 py-0.5 text-[10px] font-bold text-[#2878D0]">
                                  Stored on Indie
                                </span>
                              )}
                              <span className="truncate text-[#64748B]">{hosted ? 'Cloud build' : item.url}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveLink(item)}
                              aria-label={`Remove ${item.label}`}
                              className="text-[#64748B] hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div>
                  <label htmlFor="game-install" className="block text-xs font-bold text-[#172E4D]">
                    Installation instructions
                  </label>
                  <textarea
                    id="game-install"
                    rows={3}
                    maxLength={2000}
                    value={installInstructions}
                    onChange={(e) => setInstallInstructions(e.target.value)}
                    placeholder="1. Download the ZIP archive.&#10;2. Extract and run the launcher..."
                    className="mt-1.5 w-full rounded-lg border border-[#CBD7E5] bg-white px-3 py-2 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="game-sysreq" className="block text-xs font-bold text-[#172E4D]">
                      System requirements
                    </label>
                    <textarea
                      id="game-sysreq"
                      rows={3}
                      maxLength={1500}
                      value={systemRequirements}
                      onChange={(e) => setSystemRequirements(e.target.value)}
                      placeholder="OS, RAM, storage, controller support..."
                      className="mt-1.5 w-full rounded-lg border border-[#CBD7E5] bg-white px-3 py-2 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="game-notes" className="block text-xs font-bold text-[#172E4D]">
                      Important notes
                    </label>
                    <textarea
                      id="game-notes"
                      rows={3}
                      maxLength={1500}
                      value={importantNotes}
                      onChange={(e) => setImportantNotes(e.target.value)}
                      placeholder="Known bugs, save transfer notes, content warnings..."
                      className="mt-1.5 w-full rounded-lg border border-[#CBD7E5] bg-white px-3 py-2 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

              <div className="flex shrink-0 flex-col gap-2 border-t border-[#E6ECF3] bg-white px-5 py-4 sm:px-7">
              {error && (
                <p className="text-xs font-semibold text-[#B84A0C]">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                {editingGame && onDeleteGame && (
                  confirmDelete ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-rose-700">Delete listing?</span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setSavingTarget('delete');
                          try {
                            await onDeleteGame(editingGame.id);
                            onClose();
                          } catch (err) {
                            showError(getFriendlyError(err, 'Could not delete game.'));
                          } finally {
                            setSavingTarget(null);
                          }
                        }}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-lg border border-[#DCE4EE] px-2.5 py-1.5 text-xs font-medium text-[#4A5F7A] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  )
                )}
              </div>

              <div className="ml-auto flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void submitWithStatus('draft')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#CBD7E5] bg-white px-4 py-2 text-sm font-semibold text-[#172E4D] hover:border-[#2878D0] disabled:opacity-60 cursor-pointer"
                >
                  {savingTarget === 'draft' && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save draft</span>
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#E06823] disabled:opacity-60 cursor-pointer"
                >
                  {savingTarget === 'pending' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>
                    {savingTarget === 'pending'
                      ? 'Submitting...'
                      : editingGame &&
                        (editingGame.verificationStatus === 'changes_requested' ||
                          editingGame.verificationStatus === 'rejected')
                      ? 'Resubmit for review'
                      : 'Submit for review'}
                  </span>
                </button>
              </div>
              </div>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
