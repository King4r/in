import { motion } from 'framer-motion';
import { ArrowRight, Upload } from 'lucide-react';
import { MascotGuide } from './onboarding/MascotGuide';
import type { UserProfile } from '../types';

interface HeroProps {
  profile: UserProfile | null;
  canPublish: boolean;
  gamesCount: number;
  savedCount: number;
  onStartOnboarding: () => void;
  onPublishGame: () => void;
}

export function Hero({
  profile,
  canPublish,
  gamesCount,
  savedCount,
  onStartOnboarding,
  onPublishGame,
}: HeroProps) {
  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-[#DCE4EE] bg-white py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-10">
        <div className="lg:col-span-7">
          <p className="text-sm font-semibold text-[#2878D0]">
            Independent games for PC &amp; mobile
          </p>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="mt-3 max-w-2xl font-display text-[clamp(2.4rem,4.8vw,3.9rem)] font-bold leading-[1.06] tracking-[-0.03em] text-[#172E4D]"
          >
            Discover small games before everyone else.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="mt-5 max-w-xl text-base leading-relaxed text-[#4A5F7A] sm:text-lg"
          >
            indie is an open home for real PC and mobile games. Developers publish their own builds with custom artwork, screenshots, and play links—and engage directly with players.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8 flex flex-wrap items-center gap-4"
          >
            <button
              type="button"
              onClick={onStartOnboarding}
              className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-6 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#E06823] active:translate-y-px cursor-pointer whitespace-nowrap"
            >
              <span>{profile ? 'Update your profile' : 'Meet our mascot & join'}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={onPublishGame}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#C7D7EA] bg-white px-5 py-3 text-[15px] font-semibold text-[#172E4D] transition-colors hover:border-[#2878D0] hover:bg-[#EAF3FC] hover:text-[#2878D0] cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-4 w-4 text-[#2878D0]" />
              <span>
                {canPublish
                  ? 'Publish a game'
                  : profile
                  ? 'Switch to Dev to upload'
                  : 'Publish as a developer'}
              </span>
            </button>
          </motion.div>

          <dl className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-[#E6ECF3] pt-6 text-sm">
            <div>
              <dt className="text-xs text-[#64748B]">Platforms</dt>
              <dd className="mt-0.5 font-semibold text-[#172E4D]">PC, iOS &amp; Android</dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Published games</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#172E4D]">
                {gamesCount} {gamesCount === 1 ? 'game' : 'games'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Your saved shelf</dt>
              <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#172E4D]">
                {savedCount} {savedCount === 1 ? 'game' : 'games'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-5">
          <div className="relative flex flex-col items-center rounded-2xl border border-[#D4E4F5] bg-[#EAF3FC] px-6 pb-7 pt-8 text-center sm:px-8">
            <div className="relative mb-4 max-w-xs rounded-xl border border-[#C9DCF2] bg-white px-4 py-3 shadow-[0_6px_18px_rgba(23,46,77,0.06)]">
              <p className="font-display text-[15px] font-semibold leading-snug text-[#172E4D]">
                &ldquo;Hey! Ready to play or publish your own indie game?&rdquo;
              </p>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-[7px] left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b border-r border-[#C9DCF2] bg-white"
              />
            </div>

            <MascotGuide expression="welcome" size="lg" theme="light" />

            <p className="mt-3 text-xs font-medium text-[#4A5F7A]">
              Tap the fox to say hi · No template filler
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
