import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ExternalLink,
  Gamepad2,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquare,
  UserPlus,
  X,
} from 'lucide-react';
import type { IndieGame, UserProfile } from '../types';
import { ROLE_DETAILS } from '../data/games';
import { fetchUserProfile } from '../lib/indieStore';
import { GameImage } from './GameImage';
import { UserAvatar } from './UserAvatar';
import { MascotGuide } from './onboarding/MascotGuide';

interface CreatorsViewProps {
  games: IndieGame[];
  loading: boolean;
  currentUid?: string | null;
  followedStudios: string[];
  onToggleFollowStudio: (studio: string) => void;
  onSelectGame: (game: IndieGame) => void;
  onMessageUser?: (creator: { uid: string; username: string; displayName: string }) => void;
}

interface CreatorSummary {
  ownerId: string;
  ownerUsername: string;
  studio: string;
  studioLocation: string;
  games: IndieGame[];
  totalLikes: number;
  totalComments: number;
}

export function CreatorsView({
  games,
  loading,
  currentUid,
  followedStudios,
  onToggleFollowStudio,
  onSelectGame,
  onMessageUser,
}: CreatorsViewProps) {
  const [selectedCreator, setSelectedCreator] = useState<CreatorSummary | null>(null);
  const [creatorProfile, setCreatorProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const creators = useMemo<CreatorSummary[]>(() => {
    const map = new Map<string, CreatorSummary>();
    for (const game of games) {
      const existing = map.get(game.ownerId);
      if (existing) {
        existing.games.push(game);
        existing.totalLikes += game.likesCount;
        existing.totalComments += game.commentsCount;
        if (!existing.studioLocation && game.studioLocation) {
          existing.studioLocation = game.studioLocation;
        }
      } else {
        map.set(game.ownerId, {
          ownerId: game.ownerId,
          ownerUsername: game.ownerUsername,
          studio: game.studio,
          studioLocation: game.studioLocation,
          games: [game],
          totalLikes: game.likesCount,
          totalComments: game.commentsCount,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        b.games.length - a.games.length ||
        b.totalLikes + b.totalComments - (a.totalLikes + a.totalComments)
    );
  }, [games]);

  const openCreator = async (creator: CreatorSummary) => {
    setSelectedCreator(creator);
    setCreatorProfile(null);
    setProfileLoading(true);
    try {
      const profile = await fetchUserProfile(creator.ownerId);
      setCreatorProfile(profile);
    } catch {
      setCreatorProfile(null);
    } finally {
      setProfileLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div>
        <p className="text-sm font-semibold text-[#2878D0]">Creators &amp; studios</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.025em] text-[#172E4D]">
          People behind verified Indie games
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#4A5F7A]">
          Every creator listed here has at least one approved game live on Indie. Follow studios to keep up with their releases.
        </p>
      </div>

      {loading ? (
        <div className="mt-12 flex flex-col items-center justify-center py-12 text-[#64748B]">
          <Loader2 className="h-7 w-7 animate-spin text-[#2878D0]" />
          <p className="mt-3 text-sm font-medium">Loading creators...</p>
        </div>
      ) : creators.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-2xl border-2 border-dashed border-[#CBD7E5] bg-[#F8FAFD] px-6 py-14 text-center">
          <MascotGuide expression="curious" size="md" theme="light" />
          <h2 className="mt-4 font-display text-xl font-bold text-[#172E4D]">
            No verified creators yet
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[#4A5F7A]">
            Once a Developer / Creator&apos;s submitted game is approved by the Indie team, their studio profile appears automatically right here.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((creator) => {
            const followed = followedStudios.includes(creator.studio);
            const cover = creator.games[0]?.coverImage ?? '';
            return (
              <article
                key={creator.ownerId}
                className="flex flex-col overflow-hidden rounded-xl border border-[#DCE4EE] bg-white transition-all duration-150 hover:border-[#2878D0]/60 hover:shadow-[0_10px_28px_rgba(23,46,77,0.07)]"
              >
                <button
                  type="button"
                  onClick={() => void openCreator(creator)}
                  className="relative aspect-[16/7] w-full overflow-hidden bg-[#EAF3FC] cursor-pointer"
                >
                  <GameImage
                    src={cover}
                    alt={`${creator.studio} featured game`}
                    title={creator.studio}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#172E4D]/65 via-transparent to-transparent" />
                </button>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => void openCreator(creator)}
                      className="min-w-0 text-left cursor-pointer"
                    >
                      <h2 className="truncate font-display text-xl font-bold text-[#172E4D] hover:text-[#2878D0]">
                        {creator.studio}
                      </h2>
                      <p className="text-xs font-medium text-[#2878D0]">
                        @{creator.ownerUsername}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFollowStudio(creator.studio)}
                      className={`inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                        followed
                          ? 'border-[#2878D0] bg-[#EAF3FC] text-[#2878D0]'
                          : 'border-[#DCE4EE] bg-[#F8FAFD] text-[#172E4D] hover:border-[#2878D0]'
                      }`}
                    >
                      {followed ? <Check className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                      <span>{followed ? 'Following' : 'Follow'}</span>
                    </button>
                  </div>

                  {creator.studioLocation && (
                    <p className="mt-2 inline-flex items-center gap-1 text-xs text-[#64748B]">
                      <MapPin className="h-3.5 w-3.5 text-[#F47B35]" />
                      <span>{creator.studioLocation}</span>
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#EDF1F6] pt-3.5 font-mono text-xs text-[#4A5F7A] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Gamepad2 className="h-3.5 w-3.5 text-[#2878D0]" />
                      {creator.games.length} {creator.games.length === 1 ? 'game' : 'games'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5 text-[#F47B35]" />
                      {creator.totalLikes}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5 text-[#64748B]" />
                      {creator.totalComments}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openCreator(creator)}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#EAF3FC] px-3 text-xs font-bold text-[#2878D0] transition-colors hover:bg-[#2878D0] hover:text-white cursor-pointer"
                    >
                      <span>View profile</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                    {onMessageUser && creator.ownerId !== currentUid && (
                      <button
                        type="button"
                        onClick={() =>
                          onMessageUser({
                            uid: creator.ownerId,
                            username: creator.ownerUsername,
                            displayName: creator.studio,
                          })
                        }
                        className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#F47B35] px-3 text-xs font-bold text-white transition-colors hover:bg-[#E06823] cursor-pointer"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Message</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Creator Profile Modal */}
      <AnimatePresence>
        {selectedCreator && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedCreator.studio} creator profile`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedCreator(null)}
              className="absolute inset-0 bg-[#172E4D]/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              className="relative z-10 max-h-[90svh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE4EE] bg-white p-6 shadow-2xl sm:p-8"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <UserAvatar
                    avatarId={creatorProfile?.avatarId}
                    photoUrl={creatorProfile?.photoUrl}
                    name={creatorProfile?.displayName || selectedCreator.studio}
                    size="xl"
                  />
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-2xl font-bold text-[#172E4D]">
                      {creatorProfile?.displayName || selectedCreator.studio}
                    </h2>
                    <p className="text-sm font-medium text-[#2878D0]">
                      @{selectedCreator.ownerUsername}
                    </p>
                    {selectedCreator.studioLocation && (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#64748B]">
                        <MapPin className="h-3.5 w-3.5 text-[#F47B35]" />
                        {selectedCreator.studioLocation}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {onMessageUser && selectedCreator.ownerId !== currentUid && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = {
                          uid: selectedCreator.ownerId,
                          username: selectedCreator.ownerUsername,
                          displayName: creatorProfile?.displayName || selectedCreator.studio,
                        };
                        setSelectedCreator(null);
                        onMessageUser(target);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#F47B35] px-3.5 text-xs font-bold text-white hover:bg-[#E06823] cursor-pointer"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Message</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedCreator(null)}
                    aria-label="Close creator profile"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE4EE] text-[#4A5F7A] cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {profileLoading ? (
                <div className="mt-5 flex items-center gap-2 text-xs text-[#64748B]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#2878D0]" />
                  <span>Loading profile details...</span>
                </div>
              ) : (
                creatorProfile && (
                  <div className="mt-5 space-y-4">
                    {creatorProfile.bio && (
                      <p className="text-sm leading-relaxed text-[#38506D]">
                        {creatorProfile.bio}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-4 rounded-xl border border-[#E6ECF3] bg-[#F8FAFD] p-4 text-xs">
                      <div>
                        <p className="font-semibold text-[#64748B]">Roles</p>
                        <p className="mt-0.5 font-bold text-[#172E4D]">
                          {creatorProfile.roles
                            .map((r) => ROLE_DETAILS[r]?.title ?? 'Developer / Creator')
                            .join(' · ')}
                        </p>
                      </div>
                      {creatorProfile.interests.length > 0 && (
                        <div>
                          <p className="font-semibold text-[#64748B]">Interests</p>
                          <p className="mt-0.5 font-medium text-[#172E4D]">
                            {creatorProfile.interests.join(', ')}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}

              <div className="mt-6">
                <h3 className="font-display text-base font-bold text-[#172E4D]">
                  Published games ({selectedCreator.games.length})
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {selectedCreator.games.map((game) => (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => {
                        setSelectedCreator(null);
                        onSelectGame(game);
                      }}
                      className="flex flex-col overflow-hidden rounded-xl border border-[#DCE4EE] bg-white text-left transition-colors hover:border-[#2878D0] cursor-pointer"
                    >
                      <div className="aspect-[16/9] w-full overflow-hidden bg-[#EAF3FC]">
                        <GameImage
                          src={game.coverImage}
                          alt={game.coverAlt}
                          title={game.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-3">
                        <p className="truncate font-display text-sm font-bold text-[#172E4D]">
                          {game.title}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {game.genre} · {game.platform}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
