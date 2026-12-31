import { motion } from 'framer-motion';
import { ArrowRight, Layers, Loader2, Monitor, Smartphone } from 'lucide-react';
import type { PrimaryDevice, UserProfile } from '../types';
import { ROLE_DETAILS } from '../data/games';
import { MascotGuide } from './onboarding/MascotGuide';
import { SpeechBubble } from './onboarding/SpeechBubble';
import { UserAvatar } from './UserAvatar';

interface MascotWelcomePageProps {
  profile: UserProfile;
  continuing?: boolean;
  onContinue: () => void;
  onOpenProfile: () => void;
}

const DEVICE_ICONS: Record<PrimaryDevice, typeof Monitor> = {
  PC: Monitor,
  Mobile: Smartphone,
  Both: Layers,
};

export function MascotWelcomePage({
  profile,
  continuing = false,
  onContinue,
  onOpenProfile,
}: MascotWelcomePageProps) {
  const DeviceIcon = DEVICE_ICONS[profile.primaryDevice] ?? Layers;
  const displayName = profile.displayName || profile.username;

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#172E4D]">
      {/* Slim Wordmark Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5ECF4] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <span className="font-display text-2xl font-bold tracking-tight text-[#2878D0] whitespace-nowrap">
            Indie
          </span>

          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] px-2.5 py-1.5 text-sm font-semibold text-[#172E4D] transition-colors hover:border-[#2878D0] cursor-pointer whitespace-nowrap"
          >
            <UserAvatar
              avatarId={profile.avatarId}
              photoUrl={profile.photoUrl}
              name={displayName}
              size="xs"
            />
            <span className="max-w-[120px] truncate">@{profile.username}</span>
          </button>
        </div>
      </header>

      {/* Dedicated Mascot-Led Welcome Content */}
      <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-5 py-12 sm:px-8 sm:py-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-24 top-16 h-64 w-64 rounded-full bg-[#EAF3FC] opacity-80 blur-3xl" />
          <div className="absolute -right-24 bottom-16 h-64 w-64 rounded-full bg-[#FFF2E8] opacity-80 blur-3xl" />
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-center text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center"
          >
            <SpeechBubble
              message={`So glad you're here, ${displayName}!`}
              subMessage="Your profile is saved and your Indie journey starts now."
              tail="bottom"
              tone="celebrate"
              align="center"
              className="mb-6 max-w-md"
            />

            <div className="relative flex items-center justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute h-[220px] w-[220px] rounded-full bg-[#EAF3FC] ring-2 ring-[#D0E4F7] sm:h-[270px] sm:w-[270px]"
              />
              <MascotGuide
                expression="celebrate"
                size="xl"
                theme="light"
                showParticles
              />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8"
          >
            <h1 className="font-display text-[clamp(2.2rem,5vw,3.4rem)] font-bold leading-[1.06] tracking-[-0.03em] text-[#172E4D]">
              You&apos;re officially part of Indie!
            </h1>
            <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-[#425A78] sm:text-lg">
              Welcome to a place where independent games and creative ideas come together.
            </p>
          </motion.div>

          {/* Saved Profile Summary */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Your saved Indie profile"
            className="mt-8 w-full max-w-lg rounded-2xl border-2 border-[#D4E4F5] bg-[#EAF3FC] p-6 text-left shadow-[0_12px_32px_rgba(23,46,77,0.06)]"
          >
            <div className="flex items-center gap-4">
              <UserAvatar
                avatarId={profile.avatarId}
                photoUrl={profile.photoUrl}
                name={displayName}
                size="lg"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-xl font-bold text-[#172E4D]">
                  {displayName}
                </p>
                <p className="flex items-center gap-1.5 text-sm text-[#425A78]">
                  <span>@{profile.username}</span>
                  <span aria-hidden="true" className="text-[#9AB4D2]">·</span>
                  <span className="inline-flex items-center gap-1">
                    <DeviceIcon className="h-3.5 w-3.5 text-[#2878D0]" />
                    <span>{profile.primaryDevice}</span>
                  </span>
                </p>
              </div>
            </div>

            {profile.bio && (
              <p className="mt-4 text-sm leading-relaxed text-[#38506D]">{profile.bio}</p>
            )}

            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#C9DCF2] pt-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#2878D0]">
                  Roles
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#172E4D]">
                  {profile.roles
                    .map((r) => ROLE_DETAILS[r]?.title ?? 'Developer / Creator')
                    .join(' · ')}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#2878D0]">
                  Interests
                </p>
                <p className="mt-0.5 text-sm font-medium text-[#172E4D]">
                  {profile.interests.join(', ')}
                </p>
              </div>
            </div>
          </motion.section>

          {/* Primary Continue Button → Indie Feed */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8 w-full max-w-xs"
          >
            <button
              type="button"
              disabled={continuing}
              onClick={onContinue}
              className="group flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-8 py-3.5 text-base font-bold text-white transition-colors hover:bg-[#E06823] disabled:opacity-60 active:translate-y-px cursor-pointer"
            >
              {continuing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Entering Indie...</span>
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </motion.div>
        </div>
      </main>

      <footer className="border-t border-[#E6ECF3] bg-[#F3F5F8] py-7">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-5 text-center sm:flex-row sm:px-8 sm:text-left">
          <span className="font-display text-lg font-bold tracking-tight text-[#2878D0]">
            Indie
          </span>
          <p className="text-sm text-[#4A5F7A]">
            Made for indie games and the people behind them.
          </p>
        </div>
      </footer>
    </div>
  );
}
