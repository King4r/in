import {
  Bookmark,
  Clock,
  Edit3,
  ExternalLink,
  Heart,
  Layers,
  MessageSquare,
  Monitor,
  Plus,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import {
  VERIFICATION_STATUS_META,
  type IndieGame,
  type ReviewHistoryEntry,
  type UserProfile,
} from '../types';
import { GameImage } from './GameImage';
import { MascotGuide } from './onboarding/MascotGuide';

interface ShelfViewProps {
  profile: UserProfile | null;
  savedGames: IndieGame[];
  followedStudios: string[];
  onSignIn: () => void;
  onBrowseGames: () => void;
  onSelectGame: (game: IndieGame) => void;
  onToggleSave: (gameId: string) => void;
  onToggleFollowStudio: (studio: string) => void;
}

export function ShelfView({
  profile,
  savedGames,
  followedStudios,
  onSignIn,
  onBrowseGames,
  onSelectGame,
  onToggleSave,
  onToggleFollowStudio,
}: ShelfViewProps) {
  if (!profile) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <div className="flex flex-col items-center rounded-2xl border border-[#DCE4EE] bg-[#F8FAFD] px-6 py-14">
          <MascotGuide expression="curious" size="md" theme="light" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#172E4D]">
            Sign in to build your shelf
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4A5F7A]">
            Bookmark games you want to try across PC and mobile, and follow your favorite independent studios so they stay synced everywhere.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 inline-flex min-h-[44px] items-center rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#E06823] cursor-pointer"
          >
            Join Indie
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div>
        <p className="text-sm font-semibold text-[#F47B35]">Your library</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.025em] text-[#172E4D]">
          Saved shelf &amp; followed studios
        </h1>
      </div>

      <div>
        <h2 className="font-display text-lg font-bold text-[#172E4D]">
          Saved games ({savedGames.length})
        </h2>
        {savedGames.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-[#CBD7E5] bg-[#F8FAFD] p-8 text-center">
            <p className="text-sm text-[#4A5F7A]">
              No games saved yet. Bookmark any verified game while browsing to keep it right here.
            </p>
            <button
              type="button"
              onClick={onBrowseGames}
              className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-[#2878D0] px-4 text-sm font-semibold text-white hover:bg-[#1E61AC] cursor-pointer"
            >
              Browse games
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {savedGames.map((game) => {
              const PlatformIcon =
                game.platform === 'Mobile'
                  ? Smartphone
                  : game.platform === 'Cross-Platform'
                  ? Layers
                  : Monitor;
              return (
                <article
                  key={game.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#DCE4EE] bg-white"
                >
                  <button
                    type="button"
                    onClick={() => onSelectGame(game)}
                    className="aspect-[16/10] w-full overflow-hidden bg-[#EAF3FC] cursor-pointer"
                  >
                    <GameImage
                      src={game.coverImage}
                      alt={game.coverAlt}
                      title={game.title}
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <div className="flex flex-1 flex-col p-4">
                    <button
                      type="button"
                      onClick={() => onSelectGame(game)}
                      className="truncate text-left font-display text-lg font-bold text-[#172E4D] hover:text-[#2878D0] cursor-pointer"
                    >
                      {game.title}
                    </button>
                    <p className="text-xs text-[#64748B]">by {game.studio}</p>
                    <div className="mt-auto flex items-center justify-between pt-4 text-xs">
                      <span className="inline-flex items-center gap-1 text-[#172E4D]">
                        <PlatformIcon className="h-3.5 w-3.5 text-[#2878D0]" />
                        {game.platform}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleSave(game.id)}
                        className="font-semibold text-[#F47B35] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <h2 className="font-display text-lg font-bold text-[#172E4D]">
          Followed studios ({followedStudios.length})
        </h2>
        {followedStudios.length === 0 ? (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#64748B]">
            <Bookmark className="h-4 w-4 text-[#2878D0]" />
            <span>Follow a developer or studio from any game page to track their work here.</span>
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {followedStudios.map((studio) => (
              <div
                key={studio}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE4EE] bg-white px-4 py-3.5"
              >
                <span className="inline-flex min-w-0 items-center gap-2 text-sm font-bold text-[#172E4D]">
                  <UserCheck className="h-4 w-4 shrink-0 text-[#2878D0]" />
                  <span className="truncate">{studio}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onToggleFollowStudio(studio)}
                  className="shrink-0 text-xs font-semibold text-[#64748B] hover:text-rose-600 cursor-pointer"
                >
                  Unfollow
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

interface StudioViewProps {
  myGames: IndieGame[];
  reviewHistory: ReviewHistoryEntry[];
  onPublishGame: () => void;
  onEditGame: (game: IndieGame) => void;
  onSelectGame: (game: IndieGame) => void;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function StudioView({
  myGames,
  reviewHistory,
  onPublishGame,
  onEditGame,
  onSelectGame,
}: StudioViewProps) {
  const counts = {
    total: myGames.length,
    draft: myGames.filter((g) => g.verificationStatus === 'draft').length,
    inReview: myGames.filter(
      (g) => g.verificationStatus === 'pending' || g.verificationStatus === 'under_review'
    ).length,
    changes: myGames.filter((g) => g.verificationStatus === 'changes_requested').length,
    approved: myGames.filter((g) => g.verificationStatus === 'approved').length,
    rejected: myGames.filter((g) => g.verificationStatus === 'rejected').length,
  };

  return (
    <section className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-[#2878D0]">Creator dashboard</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.025em] text-[#172E4D]">
            Your games &amp; verification status
          </h1>
          <p className="mt-1 text-sm text-[#4A5F7A]">
            Submit real PC and mobile builds for Indie review. Approved games automatically appear in public discovery.
          </p>
        </div>

        <button
          type="button"
          onClick={onPublishGame}
          className="inline-flex min-h-[44px] w-fit shrink-0 items-center gap-2 rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#E06823] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>Create game submission</span>
        </button>
      </div>

      {/* Real Submission Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Total', value: counts.total, color: 'text-[#172E4D]' },
          { label: 'Drafts', value: counts.draft, color: 'text-[#475569]' },
          { label: 'In review', value: counts.inReview, color: 'text-[#2878D0]' },
          { label: 'Changes req.', value: counts.changes, color: 'text-[#CA8A04]' },
          { label: 'Approved', value: counts.approved, color: 'text-[#047857]' },
          { label: 'Rejected', value: counts.rejected, color: 'text-[#B91C1C]' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-[#DCE4EE] bg-white p-4"
          >
            <p className="text-xs font-medium text-[#64748B]">{stat.label}</p>
            <p className={`mt-1 font-mono text-2xl font-bold tabular-nums ${stat.color}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {myGames.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-[#CBD7E5] bg-[#F8FAFD] px-6 py-14 text-center">
          <MascotGuide expression="proud" size="md" theme="light" />
          <h2 className="mt-4 font-display text-xl font-bold text-[#172E4D]">
            Ready to submit your first game?
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4A5F7A]">
            Add your own artwork, screenshots, version notes, install instructions, and download links. Once approved, it goes live to everyone on Indie.
          </p>
          <button
            type="button"
            onClick={onPublishGame}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#E06823] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create game listing</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E6ECF3] overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
          {myGames.map((game) => {
            const meta = VERIFICATION_STATUS_META[game.verificationStatus];
            return (
              <div
                key={game.id}
                className="flex flex-col gap-4 p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-4">
                    <button
                      type="button"
                      onClick={() => onSelectGame(game)}
                      className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-[#EAF3FC] cursor-pointer"
                    >
                      <GameImage
                        src={game.coverImage}
                        alt={game.coverAlt}
                        title={game.title}
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectGame(game)}
                          className="truncate font-display text-lg font-bold text-[#172E4D] hover:text-[#2878D0] cursor-pointer"
                        >
                          {game.title}
                        </button>
                        <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.className}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dotColor}`} />
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {game.platform} · {game.genre} · {game.stage}
                        {game.version ? ` · v${game.version.replace(/^v/i, '')}` : ''}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-xs text-[#4A5F7A] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3 w-3 text-[#F47B35]" />
                          {game.likesCount}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="h-3 w-3 text-[#2878D0]" />
                          {game.commentsCount}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectGame(game)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] px-3.5 text-xs font-semibold text-[#172E4D] hover:border-[#2878D0] cursor-pointer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditGame(game)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2878D0] px-3.5 text-xs font-semibold text-white hover:bg-[#1E61AC] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>
                        {game.verificationStatus === 'draft'
                          ? 'Edit & submit'
                          : game.verificationStatus === 'changes_requested' ||
                            game.verificationStatus === 'rejected'
                          ? 'Revise & resubmit'
                          : 'Edit page'}
                      </span>
                    </button>
                  </div>
                </div>

                {game.reviewNotes && (
                  <div className="rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] px-4 py-2.5 text-xs text-[#38506D]">
                    <span className="font-bold text-[#172E4D]">
                      Reviewer feedback ({game.reviewedByName || 'Indie Admin'}):
                    </span>{' '}
                    <span className="whitespace-pre-line">{game.reviewNotes}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Submission Review History */}
      {reviewHistory.length > 0 && (
        <div>
          <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-[#172E4D]">
            <Clock className="h-4 w-4 text-[#2878D0]" />
            <span>Submission review history</span>
          </h2>
          <ul className="mt-3 divide-y divide-[#E6ECF3] overflow-hidden rounded-xl border border-[#DCE4EE] bg-white">
            {reviewHistory.slice(0, 12).map((entry) => {
              const newMeta = VERIFICATION_STATUS_META[entry.newStatus];
              return (
                <li key={entry.id} className="flex flex-col gap-1 px-5 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <span className="font-bold text-[#172E4D]">{entry.gameTitle}</span>
                    <span className="mx-1.5 text-[#C3CFE0]">·</span>
                    <span className={`inline-flex rounded border px-1.5 py-0.5 font-semibold ${newMeta.className}`}>
                      {newMeta.label}
                    </span>
                    {entry.notes && (
                      <p className="mt-1 text-[#4A5F7A]">{entry.notes}</p>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[#64748B]">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
