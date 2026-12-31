import { useMemo } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  Flame,
  Heart,
  Layers,
  Loader2,
  MessageSquare,
  Monitor,
  Plus,
  Smartphone,
} from 'lucide-react';
import type { GameplayClip, IndieGame, UserProfile } from '../types';
import { GAME_GENRES } from '../data/games';
import { GameImage } from './GameImage';
import { MascotGuide } from './onboarding/MascotGuide';

interface IndieFeedViewProps {
  games: IndieGame[];
  clips: GameplayClip[];
  loading: boolean;
  profile: UserProfile | null;
  savedIds: string[];
  likedGameIds: string[];
  onToggleSave: (id: string) => void;
  onToggleLikeGame: (game: IndieGame) => void;
  onSelectGame: (game: IndieGame) => void;
  onBrowseDiscover: (genre?: string) => void;
  onOpenMoments: () => void;
  onOpenStudio: () => void;
  onPublishGame: () => void;
  onSignIn: () => void;
}

export function IndieFeedView({
  games,
  clips,
  loading,
  profile,
  savedIds,
  likedGameIds,
  onToggleSave,
  onToggleLikeGame,
  onSelectGame,
  onBrowseDiscover,
  onOpenMoments,
  onOpenStudio,
  onPublishGame,
  onSignIn,
}: IndieFeedViewProps) {
  const isDeveloper = Boolean(profile?.roles.includes('developer'));

  const recentlyPublished = useMemo(
    () => [...games].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    [games]
  );

  const popularGames = useMemo(
    () =>
      [...games]
        .filter((g) => g.likesCount + g.commentsCount > 0)
        .sort(
          (a, b) =>
            b.likesCount + b.commentsCount - (a.likesCount + a.commentsCount) ||
            b.updatedAt.localeCompare(a.updatedAt)
        )
        .slice(0, 3),
    [games]
  );

  const recentlyUpdated = useMemo(
    () => [...games].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3),
    [games]
  );

  const renderGameCard = (game: IndieGame) => {
    const saved = savedIds.includes(game.id);
    const liked = likedGameIds.includes(game.id);
    const PlatformIcon =
      game.platform === 'Mobile'
        ? Smartphone
        : game.platform === 'Cross-Platform'
        ? Layers
        : Monitor;

    return (
      <article
        key={game.id}
        className="group flex flex-col overflow-hidden rounded-xl border border-[#DCE4EE] bg-white transition-all duration-150 hover:border-[#2878D0]/60 hover:shadow-[0_10px_28px_rgba(23,46,77,0.08)]"
      >
        <button
          type="button"
          onClick={() => onSelectGame(game)}
          className="relative block aspect-[16/10] w-full overflow-hidden bg-[#EAF3FC] cursor-pointer"
        >
          <GameImage
            src={game.coverImage}
            alt={game.coverAlt}
            title={game.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>
        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onSelectGame(game)}
                className="block truncate text-left font-display text-lg font-bold text-[#172E4D] group-hover:text-[#2878D0] cursor-pointer"
              >
                {game.title}
              </button>
              <p className="truncate text-xs text-[#64748B]">
                {game.studio} · @{game.ownerUsername}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleSave(game.id)}
              aria-label={saved ? `Remove ${game.title} from shelf` : `Save ${game.title}`}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                saved
                  ? 'border-[#F47B35] bg-[#F47B35] text-white'
                  : 'border-[#DCE4EE] bg-[#F3F5F8] text-[#4A5F7A] hover:border-[#F47B35] hover:text-[#F47B35]'
              }`}
            >
              {saved ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Bookmark className="h-3.5 w-3.5" />}
            </button>
          </div>
          <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-[#4A5F7A]">
            {game.tagline}
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-[#EDF1F6] pt-3 text-xs text-[#64748B]">
            <span className="inline-flex items-center gap-1 font-medium text-[#172E4D]">
              <PlatformIcon className="h-3.5 w-3.5 text-[#2878D0]" />
              {game.genre}
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onToggleLikeGame(game)}
                className={`inline-flex items-center gap-1 font-mono tabular-nums cursor-pointer ${
                  liked ? 'text-[#F47B35] font-semibold' : 'text-[#64748B] hover:text-[#F47B35]'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                {game.likesCount}
              </button>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <MessageSquare className="h-3 w-3" />
                {game.commentsCount}
              </span>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      {/* Mascot Feed Welcome Banner */}
      <section className="flex flex-col gap-5 rounded-2xl border border-[#D4E4F5] bg-[#EAF3FC] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="flex items-center gap-5">
          <div className="hidden shrink-0 sm:block">
            <MascotGuide
              expression={profile ? 'proud' : 'welcome'}
              size="sm"
              theme="light"
            />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-[#172E4D] sm:text-3xl">
              {profile
                ? `Welcome back, ${profile.displayName || `@${profile.username}`}`
                : 'Your Indie Feed'}
            </h1>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#38506D] sm:text-[15px]">
              Verified independent games, real creator updates, and gameplay moments—all reviewed before going live.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {isDeveloper ? (
            <>
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#2878D0] bg-white px-4 py-2 text-sm font-semibold text-[#2878D0] hover:bg-[#2878D0] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <span>Creator Dashboard</span>
              </button>
              <button
                type="button"
                onClick={onPublishGame}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-4 py-2 text-sm font-bold text-white hover:bg-[#E06823] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" strokeWidth={2.5} />
                <span>Submit game</span>
              </button>
            </>
          ) : !profile ? (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#E06823] cursor-pointer whitespace-nowrap"
            >
              <span>Join Indie</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onBrowseDiscover()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#2878D0] px-5 py-2 text-sm font-bold text-white hover:bg-[#1E61AC] cursor-pointer whitespace-nowrap"
            >
              <span>Explore catalog</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {/* Genre Quick Strip */}
      <section aria-label="Browse by genre" className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onBrowseDiscover('All genres')}
          className="min-h-[34px] rounded-lg bg-[#172E4D] px-3 py-1 text-xs font-semibold text-white hover:bg-[#2878D0] cursor-pointer"
        >
          All games
        </button>
        {GAME_GENRES.slice(0, 8).map((genre) => (
          <button
            key={genre}
            type="button"
            onClick={() => onBrowseDiscover(genre)}
            className="min-h-[34px] rounded-lg border border-[#DCE4EE] bg-white px-3 py-1 text-xs font-semibold text-[#38506D] transition-colors hover:border-[#2878D0] hover:text-[#2878D0] cursor-pointer"
          >
            {genre}
          </button>
        ))}
      </section>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-14 text-[#64748B]">
          <Loader2 className="h-7 w-7 animate-spin text-[#2878D0]" />
          <p className="mt-3 text-sm font-medium">Loading the Indie Feed...</p>
        </div>
      ) : games.length === 0 ? (
        <section className="flex flex-col items-center rounded-2xl border-2 border-dashed border-[#CBD7E5] bg-[#F8FAFD] px-6 py-16 text-center">
          <MascotGuide expression="welcome" size="md" theme="light" />
          <h2 className="mt-5 font-display text-2xl font-bold text-[#172E4D]">
            Indie is officially live!
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#4A5F7A]">
            No fabricated or template games here. Once creators submit games and admins approve them, they appear right in this feed.
          </p>
          <button
            type="button"
            onClick={profile ? onPublishGame : onSignIn}
            className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#E06823] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>
              {isDeveloper
                ? 'Submit the first game'
                : profile
                ? 'Become a Developer / Creator'
                : 'Join Indie'}
            </span>
          </button>
        </section>
      ) : (
        <>
          {/* Popular (only when real engagement exists) */}
          {popularGames.length > 0 && (
            <section>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="inline-flex items-center gap-2 font-display text-xl font-bold text-[#172E4D]">
                  <Flame className="h-5 w-5 text-[#F47B35]" />
                  <span>Popular right now</span>
                </h2>
                <button
                  type="button"
                  onClick={() => onBrowseDiscover()}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#2878D0] hover:text-[#F47B35] cursor-pointer"
                >
                  <span>See all</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {popularGames.map(renderGameCard)}
              </div>
            </section>
          )}

          {/* Recently Published */}
          <section>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[#172E4D]">
                Recently published
              </h2>
              <button
                type="button"
                onClick={() => onBrowseDiscover()}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#2878D0] hover:text-[#F47B35] cursor-pointer"
              >
                <span>Browse all</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {recentlyPublished.map(renderGameCard)}
            </div>
          </section>

          {/* Recently Updated */}
          {recentlyUpdated.length > 0 && (
            <section>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-[#172E4D]">
                  Recently updated
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {recentlyUpdated.map(renderGameCard)}
              </div>
            </section>
          )}
        </>
      )}

      {/* Moments Preview */}
      {clips.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-[#172E4D]">
              Community moments
            </h2>
            <button
              type="button"
              onClick={onOpenMoments}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#2878D0] hover:text-[#F47B35] cursor-pointer"
            >
              <span>View moments</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {clips.slice(0, 4).map((clip) => (
              <button
                key={clip.id}
                type="button"
                onClick={onOpenMoments}
                className="group overflow-hidden rounded-xl border border-[#DCE4EE] bg-white text-left cursor-pointer"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#172E4D]">
                  <GameImage
                    src={clip.image}
                    alt={clip.title}
                    title={clip.gameTitle}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-3">
                  <p className="truncate text-[11px] font-semibold text-[#2878D0]">
                    {clip.gameTitle}
                  </p>
                  <p className="truncate font-display text-sm font-bold text-[#172E4D]">
                    {clip.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
