import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bookmark,
  Check,
  Heart,
  Layers,
  Loader2,
  MessageSquare,
  Monitor,
  Plus,
  Search,
  Smartphone,
} from 'lucide-react';
import { GAME_GENRES } from '../data/games';
import type { GameStage, IndieGame, PlatformType, UserProfile } from '../types';
import { GameImage } from './GameImage';
import { MascotGuide } from './onboarding/MascotGuide';

interface FeaturedGamesProps {
  games: IndieGame[];
  loading: boolean;
  profile: UserProfile | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  initialGenre?: string;
  savedIds: string[];
  likedGameIds: string[];
  onToggleSave: (id: string) => void;
  onToggleLikeGame: (game: IndieGame) => void;
  onSelectGame: (game: IndieGame) => void;
  onPublishGame: () => void;
  onSignIn: () => void;
}

type PlatformFilter = 'All' | PlatformType;
type StageFilter = 'All stages' | GameStage;
type SortOption = 'updated' | 'newest' | 'popular' | 'discussed';

const CATEGORY_OPTIONS = ['All genres', ...GAME_GENRES];
const PLATFORM_OPTIONS: PlatformFilter[] = ['All', 'PC', 'Mobile', 'Cross-Platform'];
const STAGE_OPTIONS: StageFilter[] = [
  'All stages',
  'Prototype',
  'Playable Demo',
  'Closed Beta',
  'Early Access',
  'Released',
];

export function FeaturedGames({
  games,
  loading,
  profile,
  searchQuery,
  onSearchChange,
  initialGenre = 'All genres',
  savedIds,
  likedGameIds,
  onToggleSave,
  onToggleLikeGame,
  onSelectGame,
  onPublishGame,
  onSignIn,
}: FeaturedGamesProps) {
  const [selectedCategory, setSelectedCategory] = useState(initialGenre);
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformFilter>('All');
  const [selectedStage, setSelectedStage] = useState<StageFilter>('All stages');
  const [sortBy, setSortBy] = useState<SortOption>('updated');

  const isDeveloper = Boolean(profile?.roles.includes('developer'));

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = games.filter((game) => {
      const catMatch =
        selectedCategory === 'All genres' || game.genre === selectedCategory;
      const platMatch =
        selectedPlatform === 'All' || game.platform === selectedPlatform;
      const stageMatch =
        selectedStage === 'All stages' || game.stage === selectedStage;
      const queryMatch =
        !q ||
        game.title.toLowerCase().includes(q) ||
        game.studio.toLowerCase().includes(q) ||
        game.ownerUsername.toLowerCase().includes(q) ||
        game.genre.toLowerCase().includes(q) ||
        game.tagline.toLowerCase().includes(q);
      return catMatch && platMatch && stageMatch && queryMatch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'popular') {
        return (
          b.likesCount + b.commentsCount - (a.likesCount + a.commentsCount) ||
          b.updatedAt.localeCompare(a.updatedAt)
        );
      }
      if (sortBy === 'discussed') {
        return b.commentsCount - a.commentsCount || b.updatedAt.localeCompare(a.updatedAt);
      }
      if (sortBy === 'newest') {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [games, searchQuery, selectedCategory, selectedPlatform, selectedStage, sortBy]);

  const clearFilters = () => {
    setSelectedCategory('All genres');
    setSelectedPlatform('All');
    setSelectedStage('All stages');
    onSearchChange('');
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-[#2878D0]">Discover</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.025em] text-[#172E4D]">
            Verified indie games
          </h1>
          <p className="mt-1 text-sm text-[#4A5F7A]">
            Every game shown here has passed Indie verification and is published directly by its creator.
          </p>
        </div>

        {isDeveloper && (
          <button
            type="button"
            onClick={onPublishGame}
            className="inline-flex min-h-[42px] w-fit shrink-0 items-center gap-2 rounded-xl border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#E06823] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>Submit game</span>
          </button>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8EA6]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search title, studio, or @creator..."
              className="min-h-[40px] w-full rounded-lg border border-[#D5DFE9] bg-white pl-9 pr-3 text-sm text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="inline-flex w-fit flex-wrap items-center gap-1 rounded-lg border border-[#D5DFE9] bg-white p-1"
              role="group"
              aria-label="Platform filter"
            >
              {PLATFORM_OPTIONS.map((plat) => {
                const active = selectedPlatform === plat;
                return (
                  <button
                    key={plat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedPlatform(plat)}
                    className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#F47B35] text-white'
                        : 'text-[#4A5F7A] hover:text-[#172E4D]'
                    }`}
                  >
                    {plat}
                  </button>
                );
              })}
            </div>

            <select
              aria-label="Filter by genre"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="min-h-[38px] rounded-lg border border-[#D5DFE9] bg-white px-3 text-xs font-semibold text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
            >
              {CATEGORY_OPTIONS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>

            <select
              aria-label="Filter by stage"
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value as StageFilter)}
              className="min-h-[38px] rounded-lg border border-[#D5DFE9] bg-white px-3 text-xs font-semibold text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
            >
              {STAGE_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select
              aria-label="Sort games"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[38px] rounded-lg border border-[#D5DFE9] bg-white px-3 text-xs font-semibold text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
            >
              <option value="updated">Recently updated</option>
              <option value="newest">Recently published</option>
              <option value="popular">Popular</option>
              <option value="discussed">Most discussed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="mt-6 flex items-center justify-between gap-2 text-xs text-[#64748B]">
        <span>
          Showing{' '}
          <span className="font-mono font-bold text-[#172E4D] tabular-nums">
            {filteredGames.length}
          </span>{' '}
          {filteredGames.length === 1 ? 'verified game' : 'verified games'}
        </span>
        {(selectedCategory !== 'All genres' ||
          selectedPlatform !== 'All' ||
          selectedStage !== 'All stages' ||
          searchQuery.trim() !== '') && (
          <button
            type="button"
            onClick={clearFilters}
            className="font-semibold text-[#2878D0] hover:text-[#F47B35] cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      {loading ? (
        <div className="mt-12 flex flex-col items-center justify-center py-12 text-[#64748B]">
          <Loader2 className="h-7 w-7 animate-spin text-[#2878D0]" />
          <p className="mt-3 text-sm font-medium">Loading verified games...</p>
        </div>
      ) : games.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-2xl border-2 border-dashed border-[#CBD7E5] bg-[#F8FAFD] px-6 py-14 text-center">
          <MascotGuide expression="curious" size="md" theme="light" />
          <h2 className="mt-4 font-display text-2xl font-bold text-[#172E4D]">
            No approved games yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#4A5F7A]">
            Submitted games stay hidden until verified by an Indie administrator. Submit the first real PC or mobile game to kick off the catalog!
          </p>
          <button
            type="button"
            onClick={profile ? onPublishGame : onSignIn}
            className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#E06823] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>
              {isDeveloper
                ? 'Submit the first game'
                : profile
                ? 'Enable Developer / Creator role'
                : 'Join Indie to submit'}
            </span>
          </button>
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-[#CBD7E5] bg-[#F3F5F8] px-6 py-14 text-center">
          <p className="font-display text-lg font-bold text-[#172E4D]">
            No games match these filters.
          </p>
          <p className="mt-1 text-sm text-[#4A5F7A]">
            Try clearing your search or switching genres and platforms.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 inline-flex min-h-[40px] items-center rounded-lg bg-[#2878D0] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E61AC] cursor-pointer"
          >
            Show all games
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredGames.map((game) => {
            const saved = savedIds.includes(game.id);
            const liked = likedGameIds.includes(game.id);
            const PlatformIcon =
              game.platform === 'Mobile'
                ? Smartphone
                : game.platform === 'Cross-Platform'
                ? Layers
                : Monitor;

            return (
              <motion.article
                key={game.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#DCE4EE] bg-white transition-all duration-150 hover:border-[#2878D0]/60 hover:shadow-[0_10px_28px_rgba(23,46,77,0.08)]"
              >
                <button
                  type="button"
                  onClick={() => onSelectGame(game)}
                  className="relative block aspect-[4/3] w-full overflow-hidden bg-[#EAF3FC] text-left cursor-pointer"
                >
                  <GameImage
                    src={game.coverImage}
                    alt={game.coverAlt}
                    title={game.title}
                    className="h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                  />
                </button>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectGame(game)}
                        className="block truncate text-left font-display text-xl font-bold text-[#172E4D] transition-colors group-hover:text-[#2878D0] cursor-pointer"
                      >
                        {game.title}
                      </button>
                      <p className="mt-0.5 truncate text-xs font-medium text-[#64748B]">
                        by {game.studio} · @{game.ownerUsername}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleSave(game.id)}
                      aria-label={saved ? `Remove ${game.title} from shelf` : `Save ${game.title}`}
                      aria-pressed={saved}
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                        saved
                          ? 'border-[#F47B35] bg-[#F47B35] text-white'
                          : 'border-[#DCE4EE] bg-[#F3F5F8] text-[#4A5F7A] hover:border-[#F47B35] hover:text-[#F47B35]'
                      }`}
                    >
                      {saved ? <Check className="h-4 w-4" strokeWidth={2.5} /> : <Bookmark className="h-4 w-4" />}
                    </button>
                  </div>

                  <p className="mt-3 line-clamp-2 flex-1 text-sm leading-relaxed text-[#4A5F7A]">
                    {game.tagline}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF1F6] pt-3.5 text-xs text-[#64748B]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#172E4D]">
                      <PlatformIcon className="h-3.5 w-3.5 text-[#2878D0]" />
                      {game.platform}
                      {game.version && (
                        <span className="text-[#64748B]">· {game.version}</span>
                      )}
                    </span>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleLikeGame(game)}
                        aria-pressed={liked}
                        aria-label={liked ? `Unlike ${game.title}` : `Like ${game.title}`}
                        className={`inline-flex items-center gap-1 font-mono tabular-nums transition-colors cursor-pointer ${
                          liked ? 'text-[#F47B35] font-semibold' : 'text-[#64748B] hover:text-[#F47B35]'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                        <span>{game.likesCount}</span>
                      </button>

                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#64748B]">
                        <MessageSquare className="h-3 w-3" />
                        {game.commentsCount}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
