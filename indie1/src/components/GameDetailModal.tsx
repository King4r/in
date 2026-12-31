import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Bookmark,
  Check,
  Cpu,
  Download,
  Edit3,
  ExternalLink,
  Heart,
  Layers,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquare,
  Monitor,
  Send,
  Smartphone,
  Terminal,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  VERIFICATION_STATUS_META,
  type GameComment,
  type IndieGame,
  type UserProfile,
} from '../types';
import { isSafeHttpUrl } from '../data/games';
import { isIndieHostedUrl } from '../lib/storage';
import {
  addGameComment,
  deleteGameComment,
  fetchGameComments,
} from '../lib/indieStore';
import { getFriendlyError } from '../lib/imageUtils';
import { GameImage } from './GameImage';

interface GameDetailModalProps {
  game: IndieGame | null;
  currentUid: string | null;
  profile: UserProfile | null;
  saved: boolean;
  liked: boolean;
  followedStudio: boolean;
  onClose: () => void;
  onToggleSave: (id: string) => void;
  onToggleLikeGame: (game: IndieGame) => void;
  onToggleFollowStudio: (studio: string) => void;
  onEditGame: (game: IndieGame) => void;
  onCommentCountChanged: (gameId: string, delta: number) => void;
  onMessageCreator?: (owner: { uid: string; username: string; displayName: string }) => void;
  onRequireSignIn: () => void;
  onToast: (msg: string) => void;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function GameDetailModal({
  game,
  currentUid,
  profile,
  saved,
  liked,
  followedStudio,
  onClose,
  onToggleSave,
  onToggleLikeGame,
  onToggleFollowStudio,
  onEditGame,
  onCommentCountChanged,
  onMessageCreator,
  onRequireSignIn,
  onToast,
}: GameDetailModalProps) {
  const [comments, setComments] = useState<GameComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [lightboxShot, setLightboxShot] = useState<string | null>(null);

  useEffect(() => {
    setCommentText('');
    setCommentError('');
    setLightboxShot(null);
    if (!game || game.verificationStatus !== 'approved') {
      setComments([]);
      return;
    }

    let active = true;
    setCommentsLoading(true);
    fetchGameComments(game.id)
      .then((list) => {
        if (active) setComments(list);
      })
      .catch((err) => {
        if (active) setCommentError(getFriendlyError(err, 'Could not load comments.'));
      })
      .finally(() => {
        if (active) setCommentsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [game?.id, game?.verificationStatus]);

  useEffect(() => {
    if (!game) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxShot) {
          setLightboxShot(null);
        } else {
          onClose();
        }
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [game, lightboxShot, onClose]);

  const PlatformIcon =
    game?.platform === 'Mobile'
      ? Smartphone
      : game?.platform === 'Cross-Platform'
      ? Layers
      : Monitor;

  const isGameOwner = Boolean(game && currentUid && game.ownerId === currentUid);
  const isApproved = game?.verificationStatus === 'approved';
  const statusMeta = game ? VERIFICATION_STATUS_META[game.verificationStatus] : null;

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!game || !isApproved) return;
    if (!currentUid || !profile) {
      onRequireSignIn();
      return;
    }
    const trimmed = commentText.trim();
    if (!trimmed) return;

    setPostingComment(true);
    setCommentError('');
    try {
      const role: 'Player' | 'Developer' =
        profile.roles.includes('developer') && isGameOwner ? 'Developer' : 'Player';
      const created = await addGameComment(
        game.id,
        currentUid,
        `@${profile.username}`,
        role,
        trimmed
      );
      setComments((prev) => [created, ...prev]);
      setCommentText('');
      onCommentCountChanged(game.id, 1);
      onToast('Comment posted');
    } catch (err) {
      setCommentError(getFriendlyError(err, 'Could not post comment.'));
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (cmt: GameComment) => {
    if (!game) return;
    try {
      await deleteGameComment(game.id, cmt.id);
      setComments((prev) => prev.filter((c) => c.id !== cmt.id));
      onCommentCountChanged(game.id, -1);
      onToast('Comment removed');
    } catch (err) {
      setCommentError(getFriendlyError(err, 'Could not remove comment.'));
    }
  };

  return (
    <AnimatePresence>
      {game && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="game-page-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#172E4D]/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[92svh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#DCE4EE] bg-white shadow-2xl"
          >
            {/* Cover Artwork */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#EAF3FC]">
              <GameImage
                src={game.coverImage}
                alt={game.coverAlt}
                title={game.title}
                className="h-full w-full object-cover"
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#172E4D]/82 via-[#172E4D]/20 to-transparent" />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close game page"
                className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/95 text-[#172E4D] shadow hover:bg-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="absolute inset-x-0 bottom-0 px-6 pb-5 sm:px-8">
                <p className="text-xs font-medium text-white/90">
                  {game.genre}
                  <span className="mx-2 text-white/50" aria-hidden="true">·</span>
                  {game.stage}
                  {game.version && (
                    <>
                      <span className="mx-2 text-white/50" aria-hidden="true">·</span>
                      v{game.version.replace(/^v/i, '')}
                    </>
                  )}
                  <span className="mx-2 text-white/50" aria-hidden="true">·</span>
                  {game.releaseWindow}
                </p>
                <h2
                  id="game-page-title"
                  className="mt-1 font-display text-3xl font-bold tracking-[-0.02em] text-white sm:text-4xl"
                >
                  {game.title}
                </h2>
              </div>
            </div>

            {/* Body */}
            <div className="space-y-7 px-6 pb-8 pt-6 sm:px-8">
              {/* Verification Banner for unapproved games */}
              {!isApproved && statusMeta && (
                <div className={`rounded-xl border px-4 py-3 text-xs ${statusMeta.className}`}>
                  <div className="flex items-center gap-2 font-bold">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>Status: {statusMeta.label} — Not publicly listed</span>
                  </div>
                  <p className="mt-1">{statusMeta.description}</p>
                  {game.reviewNotes && (
                    <p className="mt-2 border-t border-current/20 pt-2 whitespace-pre-line">
                      <strong>Admin notes:</strong> {game.reviewNotes}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6ECF3] pb-5">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#38506D]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#172E4D]">
                    <PlatformIcon className="h-4 w-4 text-[#2878D0]" />
                    {game.platformDetail}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#F47B35]" />
                    {game.studio} (@{game.ownerUsername})
                    {game.studioLocation ? ` · ${game.studioLocation}` : ''}
                  </span>
                </div>

                {isGameOwner && (
                  <button
                    type="button"
                    onClick={() => onEditGame(game)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#CBD7E5] bg-[#F3F5F8] px-3.5 py-1.5 text-xs font-semibold text-[#172E4D] transition-colors hover:border-[#2878D0] hover:text-[#2878D0] cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit listing</span>
                  </button>
                )}
              </div>

              <div>
                <p className="font-display text-lg font-semibold text-[#172E4D]">
                  {game.tagline}
                </p>
                <p className="mt-2.5 whitespace-pre-line text-[15px] leading-relaxed text-[#38506D]">
                  {game.description}
                </p>
              </div>

              {/* Download & Installation Section */}
              {(game.links.length > 0 ||
                game.installInstructions ||
                game.systemRequirements ||
                game.importantNotes) && (
                <div className="space-y-4 rounded-xl border border-[#D4E4F5] bg-[#EAF3FC] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-[#172E4D]">
                      <Download className="h-4 w-4 text-[#2878D0]" />
                      <span>Download &amp; play</span>
                    </h3>
                    {game.version && (
                      <span className="font-mono text-xs font-bold text-[#2878D0]">
                        {game.version}
                      </span>
                    )}
                  </div>

                  {game.links.length > 0 && (
                    <div className="flex flex-wrap gap-2.5">
                      {game.links
                        .filter((link) => isSafeHttpUrl(link.url))
                        .map((link) => {
                          const hosted = isIndieHostedUrl(link.url);
                          return (
                            <a
                              key={link.id}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={hosted ? '' : undefined}
                              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E06823]"
                            >
                              {hosted ? (
                                <Download className="h-4 w-4 shrink-0" />
                              ) : null}
                              <span>{link.label}</span>
                              {hosted ? (
                                <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                                  Indie
                                </span>
                              ) : (
                                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                              )}
                            </a>
                          );
                        })}
                    </div>
                  )}

                  {game.installInstructions && (
                    <div className="rounded-lg border border-[#C9DCF2] bg-white p-4">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172E4D]">
                        <Terminal className="h-3.5 w-3.5 text-[#2878D0]" />
                        <span>Installation instructions</span>
                      </p>
                      <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#38506D]">
                        {game.installInstructions}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {game.systemRequirements && (
                      <div className="rounded-lg border border-[#C9DCF2] bg-white p-4">
                        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172E4D]">
                          <Cpu className="h-3.5 w-3.5 text-[#2878D0]" />
                          <span>System requirements</span>
                        </p>
                        <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#38506D]">
                          {game.systemRequirements}
                        </p>
                      </div>
                    )}
                    {game.importantNotes && (
                      <div className="rounded-lg border border-[#C9DCF2] bg-white p-4">
                        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172E4D]">
                          <AlertCircle className="h-3.5 w-3.5 text-[#F47B35]" />
                          <span>Important notes</span>
                        </p>
                        <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#38506D]">
                          {game.importantNotes}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {game.screenshots.length > 0 && (
                <div>
                  <h3 className="font-display text-base font-bold text-[#172E4D]">
                    Screenshots
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {game.screenshots.map((shot, idx) => (
                      <button
                        key={`${shot.slice(0, 24)}-${idx}`}
                        type="button"
                        onClick={() => setLightboxShot(shot)}
                        className="group overflow-hidden rounded-xl border border-[#DCE4EE] bg-[#F3F5F8] cursor-pointer"
                      >
                        <GameImage
                          src={shot}
                          alt={`${game.title} screenshot ${idx + 1}`}
                          title={`Screenshot ${idx + 1}`}
                          className="aspect-[16/10] w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions (approved games only) */}
              {isApproved && (
                <div className="flex flex-wrap items-center gap-3 border-y border-[#E6ECF3] py-5">
                  <button
                    type="button"
                    onClick={() => onToggleLikeGame(game)}
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                      liked
                        ? 'border-[#F47B35] bg-[#FFF4EC] text-[#C95C1E]'
                        : 'border-[#CBD7E5] bg-white text-[#172E4D] hover:border-[#F47B35] hover:text-[#F47B35]'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
                    <span>{game.likesCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleSave(game.id)}
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                      saved
                        ? 'bg-[#F47B35] text-white hover:bg-[#E06823]'
                        : 'bg-[#2878D0] text-white hover:bg-[#1E61AC]'
                    }`}
                  >
                    {saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    <span>{saved ? 'Saved to shelf' : 'Save to shelf'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFollowStudio(game.studio)}
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                      followedStudio
                        ? 'border-[#2878D0] bg-[#EAF3FC] text-[#2878D0]'
                        : 'border-[#CBD7E5] bg-white text-[#172E4D] hover:border-[#2878D0] hover:text-[#2878D0]'
                    }`}
                  >
                    {followedStudio ? <Check className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                    <span>{followedStudio ? `Following ${game.studio}` : `Follow ${game.studio}`}</span>
                  </button>

                  {onMessageCreator && !isGameOwner && (
                    <button
                      type="button"
                      onClick={() =>
                        onMessageCreator({
                          uid: game.ownerId,
                          username: game.ownerUsername,
                          displayName: game.studio,
                        })
                      }
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#F47B35]/60 bg-[#FFF4EC] px-4 py-2 text-sm font-semibold text-[#C95C1E] transition-colors hover:bg-[#F47B35] hover:text-white cursor-pointer"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Message creator</span>
                    </button>
                  )}
                </div>
              )}

              {/* Comments (only on approved listings) */}
              {isApproved && (
                <div>
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-[#2878D0]" />
                    <h3 className="font-display text-base font-bold text-[#172E4D]">
                      Comments ({commentsLoading ? game.commentsCount : comments.length})
                    </h3>
                  </div>

                  {commentError && (
                    <p role="alert" className="mt-3 rounded-lg bg-[#FFF4EC] px-3 py-2 text-xs font-medium text-[#B84A0C]">
                      {commentError}
                    </p>
                  )}

                  <form onSubmit={handleSubmitComment} className="mt-3 flex gap-2">
                    <input
                      type="text"
                      maxLength={600}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={
                        profile
                          ? `Share feedback or ask ${game.studio} a question...`
                          : 'Sign in to post a comment...'
                      }
                      className="min-h-[44px] flex-1 rounded-lg border border-[#CBD7E5] bg-[#F8FAFD] px-3.5 text-sm text-[#172E4D] focus:border-[#2878D0] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={postingComment || (Boolean(profile) && !commentText.trim())}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#2878D0] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E61AC] disabled:opacity-45 cursor-pointer"
                    >
                      {postingComment ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span className="hidden sm:inline">{profile ? 'Post' : 'Sign in'}</span>
                    </button>
                  </form>

                  {commentsLoading ? (
                    <p className="mt-4 text-sm text-[#64748B]">Loading comments...</p>
                  ) : comments.length === 0 ? (
                    <p className="mt-4 text-sm text-[#64748B]">
                      No comments yet. Start the conversation with {game.studio}.
                    </p>
                  ) : (
                    <ul className="mt-4 divide-y divide-[#EDF1F6]">
                      {comments.map((cmt) => {
                        const canDelete =
                          Boolean(currentUid) &&
                          (cmt.authorId === currentUid || isGameOwner);
                        return (
                          <li key={cmt.id} className="flex items-start justify-between gap-3 py-3.5">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-bold text-[#172E4D]">{cmt.authorHandle}</span>
                                <span aria-hidden="true" className="text-[#C3CFE0]">·</span>
                                <span
                                  className={
                                    cmt.authorRole === 'Developer'
                                      ? 'font-semibold text-[#F47B35]'
                                      : 'text-[#2878D0]'
                                  }
                                >
                                  {cmt.authorRole}
                                </span>
                                <span aria-hidden="true" className="text-[#C3CFE0]">·</span>
                                <span className="text-[#64748B]">{formatDate(cmt.createdAt)}</span>
                              </div>
                              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#38506D]">
                                {cmt.text}
                              </p>
                            </div>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(cmt)}
                                aria-label="Delete comment"
                                className="shrink-0 p-1 text-[#94A3B8] hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </motion.div>

          <AnimatePresence>
            {lightboxShot && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setLightboxShot(null)}
                className="fixed inset-0 z-[60] flex items-center justify-center bg-[#172E4D]/90 p-4"
              >
                <button
                  type="button"
                  onClick={() => setLightboxShot(null)}
                  aria-label="Close screenshot viewer"
                  className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#172E4D] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
                <img
                  src={lightboxShot}
                  alt={`${game.title} screenshot`}
                  referrerPolicy="no-referrer"
                  className="max-h-[86svh] max-w-full rounded-xl object-contain shadow-2xl"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </AnimatePresence>
  );
}
