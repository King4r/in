import { ArrowRight, Code2, Gamepad2, Plus } from 'lucide-react';
import type { AccountRole, UserProfile } from '../types';

interface RolesSectionProps {
  profile: UserProfile | null;
  onStartWithRole: (role: AccountRole) => void;
  onPublishGame: () => void;
}

export function RolesSection({ profile, onStartWithRole, onPublishGame }: RolesSectionProps) {
  const isDev = Boolean(profile?.roles.includes('developer'));
  return (
    <section className="bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#F47B35]">Two ways to belong</p>
          <h2 className="mt-1 font-display text-[clamp(1.75rem,3vw,2.4rem)] font-bold tracking-[-0.025em] text-[#172E4D]">
            Players and Developer / Creators
          </h2>
          <p className="mt-2.5 text-base leading-relaxed text-[#4A5F7A]">
            Developers are creators on indie. Join to discover and play games, to publish and share your own games—or both.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Unified Developer / Creator Card */}
          <article
            id="developers"
            className="flex scroll-mt-20 flex-col justify-between rounded-2xl border border-[#D4E4F5] bg-[#EAF3FC] p-7 sm:p-9"
          >
            <div>
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#2878D0] text-white">
                <Code2 className="h-6 w-6" strokeWidth={1.85} />
              </span>
              <h3 className="mt-5 font-display text-2xl font-bold text-[#172E4D]">
                For Developers &amp; Creators
              </h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-[#38506D]">
                No pre-made game templates. Submit your actual game with your own artwork, description, screenshots, and download or play links—update your page anytime and engage directly with players.
              </p>

              <ul className="mt-6 space-y-2.5 border-t border-[#C9DCF2] pt-5 text-sm font-medium text-[#172E4D]">
                <li>Publish real PC &amp; mobile games with your own artwork</li>
                <li>Add screenshots, descriptions, and direct play or download links</li>
                <li>Update your game page and reply to player comments anytime</li>
              </ul>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              {isDev ? (
                <button
                  type="button"
                  onClick={onPublishGame}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E06823] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Publish a game</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStartWithRole('developer')}
                  className="group inline-flex min-h-[44px] items-center gap-2 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E06823] cursor-pointer whitespace-nowrap"
                >
                  <span>{profile ? 'Add developer role to upload' : 'Register as developer / creator'}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              )}
            </div>
          </article>

          {/* Players Card */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#DCE4EE] bg-[#F3F5F8] p-7 sm:p-9">
            <div>
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#F47B35] text-white">
                <Gamepad2 className="h-6 w-6" strokeWidth={1.85} />
              </span>
              <h3 className="mt-5 font-display text-2xl font-bold text-[#172E4D]">
                For Players
              </h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-[#38506D]">
                Explore authentic games uploaded straight by small studios and solo builders. Bookmark favorites, watch shared clips, and talk with the people making them.
              </p>

              <ul className="mt-6 space-y-2.5 border-t border-[#DCE4EE] pt-5 text-sm font-medium text-[#172E4D]">
                <li>Browse PC &amp; mobile games built around real artwork</li>
                <li>Save games to your personal shelf across visits</li>
                <li>Comment on game pages and follow developers directly</li>
              </ul>
            </div>

            <div className="mt-7">
              <button
                type="button"
                onClick={() => onStartWithRole('player')}
                className="group inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD7E5] bg-white px-5 py-2.5 text-sm font-semibold text-[#172E4D] transition-colors hover:border-[#2878D0] hover:text-[#2878D0] cursor-pointer whitespace-nowrap"
              >
                <span>Join as a player</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
