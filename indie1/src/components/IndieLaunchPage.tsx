import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Gamepad2, Menu, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import { MascotGuide } from './onboarding/MascotGuide';

interface IndieLaunchPageProps {
  authLoading: boolean;
  hasSignedInAccount: boolean;
  onJoinIndie: () => void;
  onLogIn: () => void;
  onBrowseGames: () => void;
}

const NAV_ITEMS = [
  { href: '#whats-indie', label: "What's Indie?" },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#for-creators', label: 'For creators' },
];

export function IndieLaunchPage({
  authLoading,
  hasSignedInAccount,
  onJoinIndie,
  onLogIn,
  onBrowseGames,
}: IndieLaunchPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white text-[#172E4D]">
      {/* Slim Wordmark Header */}
      <header className="sticky inset-x-0 top-0 z-40 border-b border-[#E5ECF4] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
          <a
            href="#top"
            className="font-display text-2xl font-bold tracking-tight text-[#2878D0] transition-colors hover:text-[#F47B35] whitespace-nowrap shrink-0"
          >
            Indie
          </a>

          <nav aria-label="Primary navigation" className="hidden items-center gap-8 md:flex">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="group relative py-1 text-sm font-semibold text-[#3C5370] transition-colors hover:text-[#2878D0] whitespace-nowrap shrink-0"
              >
                {item.label}
                <span className="absolute inset-x-0 -bottom-0.5 h-[2px] origin-left scale-x-0 rounded-full bg-[#F47B35] transition-transform duration-150 group-hover:scale-x-100" />
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={authLoading}
              onClick={onLogIn}
              className="hidden min-h-[38px] items-center justify-center rounded-lg px-3 py-1.5 text-sm font-semibold text-[#3C5370] transition-colors hover:bg-[#F3F5F8] hover:text-[#172E4D] disabled:opacity-60 sm:inline-flex whitespace-nowrap cursor-pointer"
            >
              Log in
            </button>
            <button
              type="button"
              disabled={authLoading}
              onClick={onJoinIndie}
              className="hidden min-h-[40px] items-center justify-center gap-1.5 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#E06823] disabled:opacity-60 sm:inline-flex whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{hasSignedInAccount ? 'Finish setup' : 'Join Indie'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE4EE] bg-white text-[#172E4D] hover:border-[#2878D0] md:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="border-t border-[#E5ECF4] bg-white px-5 pb-5 pt-3 md:hidden"
            >
              <nav className="flex flex-col divide-y divide-[#EDF2F7]">
                {NAV_ITEMS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-3 text-base font-semibold text-[#172E4D] hover:text-[#2878D0]"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
              <div className="mt-3 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLogIn();
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center rounded-lg border border-[#DCE4EE] bg-[#F8FAFD] px-4 py-2 text-sm font-semibold text-[#172E4D] cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onJoinIndie();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border-b-[2px] border-[#C95C1E] bg-[#F47B35] px-4 py-2.5 text-sm font-bold text-white cursor-pointer"
                >
                  <span>{hasSignedInAccount ? 'Finish setup' : 'Join Indie'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="relative overflow-hidden bg-white pb-16 pt-12 sm:pb-24 sm:pt-16 lg:pt-20">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -left-24 top-12 h-72 w-72 rounded-full bg-[#EAF3FC] opacity-80 blur-3xl" />
            <div className="absolute -right-24 top-32 h-72 w-72 rounded-full bg-[#FFF2E8] opacity-80 blur-3xl" />

            <motion.svg
              animate={{ y: [0, -10, 0], rotate: [0, 8, 0] }}
              transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
              width="34"
              height="34"
              viewBox="0 0 32 32"
              fill="none"
              className="absolute left-[7%] top-16 hidden sm:block"
            >
              <path d="M16 2L19.2 12.8L30 16L19.2 19.2L16 30L12.8 19.2L2 16L12.8 12.8L16 2Z" fill="#F47B35" fillOpacity="0.82" />
            </motion.svg>

            <motion.svg
              animate={{ y: [0, 9, 0], rotate: [12, 20, 12] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              width="36"
              height="36"
              viewBox="0 0 36 36"
              fill="none"
              className="absolute right-[8%] top-20 hidden sm:block"
            >
              <rect x="13" y="3" width="10" height="30" rx="3" fill="#2878D0" fillOpacity="0.22" stroke="#2878D0" strokeWidth="2" />
              <rect x="3" y="13" width="30" height="10" rx="3" fill="#2878D0" fillOpacity="0.22" stroke="#2878D0" strokeWidth="2" />
            </motion.svg>

            <motion.div
              animate={{ y: [0, 8, 0], rotate: [-10, -4, -10] }}
              transition={{ duration: 5.6, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute left-[5%] top-[50%] hidden rounded-2xl border-2 border-[#D2E4F8] bg-[#EAF3FC]/70 p-3 text-[#2878D0] lg:block"
            >
              <Gamepad2 className="h-7 w-7" strokeWidth={1.75} />
            </motion.div>

            <motion.svg
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
              width="58"
              height="58"
              viewBox="0 0 58 58"
              fill="none"
              className="absolute right-[6%] top-[48%] hidden lg:block"
            >
              <rect x="6" y="12" width="14" height="14" rx="3" fill="#F47B35" fillOpacity="0.22" />
              <rect x="28" y="6" width="10" height="10" rx="2" fill="#2878D0" fillOpacity="0.7" />
              <rect x="24" y="28" width="16" height="16" rx="4" fill="#F47B35" fillOpacity="0.8" />
              <rect x="8" y="38" width="8" height="8" rx="2" fill="#2878D0" fillOpacity="0.3" />
            </motion.svg>
          </div>

          <div className="relative z-10 mx-auto flex max-w-5xl flex-col items-center px-5 text-center sm:px-8">
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="mb-5 text-xs font-bold tracking-[0.04em] text-[#2878D0] sm:text-sm"
            >
              Independent games · PC &amp; Mobile · Open now
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-[clamp(2.8rem,7.8vw,5.8rem)] font-bold leading-[0.95] tracking-[-0.04em] text-[#172E4D]"
            >
              <span className="block">A home for</span>
              <span className="block text-[#2878D0]">independent games</span>
              <span className="block text-[#F47B35]">and their makers.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 max-w-xl text-base leading-relaxed text-[#425A78] sm:text-lg"
            >
              Discover verified PC and mobile games, support small teams, and connect directly with developers and creators building original worlds.
            </motion.p>

            {/* Primary CTA */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="mt-8 flex flex-col items-center gap-3 sm:flex-row"
            >
              <button
                type="button"
                disabled={authLoading}
                onClick={onJoinIndie}
                className="group inline-flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-10 py-3.5 text-lg font-bold text-white transition-colors hover:bg-[#E06823] disabled:opacity-60 active:translate-y-px cursor-pointer"
              >
                <span>{hasSignedInAccount ? 'Complete onboarding' : 'Join Indie'}</span>
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
              </button>

              <button
                type="button"
                disabled={authLoading}
                onClick={onBrowseGames}
                className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-xl border-2 border-[#2878D0] bg-white px-7 py-3.5 text-base font-bold text-[#2878D0] transition-colors hover:bg-[#EAF3FC] disabled:opacity-60 cursor-pointer"
              >
                <span>Browse games</span>
              </button>
            </motion.div>

            {/* Original Mascot Focal Stage */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative mt-10 flex flex-col items-center sm:mt-12"
            >
              <motion.div
                initial={{ opacity: 0, y: 6, rotate: -2 }}
                animate={{ opacity: 1, y: 0, rotate: -2 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-20 mb-2 rounded-2xl border-2 border-[#2878D0] bg-white px-5 py-2.5 shadow-[0_10px_26px_rgba(23,46,77,0.09)] sm:absolute sm:-right-16 sm:top-4 sm:mb-0 md:-right-32 md:top-6 lg:-right-40 lg:top-8"
              >
                <p className="whitespace-nowrap font-display text-[15px] font-bold text-[#172E4D] sm:text-base">
                  Hey! Ready to discover indie games?
                </p>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-[8px] left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-[#2878D0] bg-white sm:left-6 sm:translate-x-0"
                />
              </motion.div>

              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-[230px] w-[230px] rounded-full bg-[#EAF3FC] ring-2 ring-[#D0E4F7] sm:h-[290px] sm:w-[290px] lg:h-[330px] lg:w-[330px]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-[260px] w-[260px] rounded-full border-2 border-dashed border-[#F47B35]/30 sm:h-[326px] sm:w-[326px] lg:h-[368px] lg:w-[368px]"
                />

                <MascotGuide
                  expression="welcome"
                  size="xl"
                  theme="light"
                  className="scale-105 py-6 sm:scale-[1.12] lg:scale-[1.2]"
                />
              </div>
            </motion.div>
          </div>
        </section>

        {/* What's Indie? */}
        <section
          id="whats-indie"
          className="scroll-mt-16 border-t border-[#E6ECF3] bg-[#F8FAFD] py-16 sm:py-20"
        >
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-10 px-5 sm:px-8 md:grid-cols-12 md:items-center">
            <div className="md:col-span-5">
              <p className="text-sm font-bold text-[#F47B35]">What&apos;s Indie?</p>
              <h2 className="mt-2 font-display text-3xl font-bold leading-tight tracking-[-0.025em] text-[#172E4D] sm:text-4xl">
                Real games, reviewed for players.
              </h2>
            </div>
            <div className="space-y-4 text-base leading-relaxed text-[#425A78] md:col-span-7">
              <p>
                Independent PC and mobile games deserve a welcoming space where craft stands out on its own. Indie brings curious players and developers / creators together without bloated store clutter or noisy algorithms.
              </p>
              <p>
                Every game listed publicly passes a human review before going live—so players discover trustworthy downloads and creators showcase their work with honest descriptions, screenshots, and direct play links.
              </p>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-16 bg-[#2878D0] py-16 text-white sm:py-22"
        >
          <div className="mx-auto max-w-5xl px-5 sm:px-8">
            <p className="text-sm font-bold text-white/85">How Indie works</p>
            <h2 className="mt-2 max-w-3xl font-display text-[clamp(1.9rem,4vw,3rem)] font-bold leading-[1.1] tracking-[-0.03em] text-white">
              From idea to verified public game page in three honest steps.
            </h2>

            <div className="mt-12 grid grid-cols-1 gap-8 border-t border-white/20 pt-8 sm:grid-cols-3">
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-white">
                  01. Pick your role
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/85">
                  Join as a Player, a Developer / Creator, or both using one unified profile.
                </p>
              </div>
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                  <Upload className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-white">
                  02. Submit your game
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/85">
                  Add custom artwork, screenshots, version notes, install instructions, and download links.
                </p>
              </div>
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-white">
                  03. Verified &amp; discovered
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/85">
                  Our review team verifies every submission before it appears in public Indie discovery.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* For Creators */}
        <section id="for-creators" className="scroll-mt-16 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-5xl px-5 text-center sm:px-8">
            <p className="text-sm font-bold text-[#2878D0]">For developers &amp; creators</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.025em] text-[#172E4D] sm:text-4xl">
              Built around your actual game—never templates.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-[#425A78]">
              Track review status from Draft to Approved, read administrator feedback directly in your Creator Dashboard, publish updates anytime, and engage players in comments and gameplay moments.
            </p>
            <button
              type="button"
              onClick={onJoinIndie}
              className="mt-8 inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-8 py-3 text-base font-bold text-white transition-colors hover:bg-[#E06823] cursor-pointer"
            >
              <span>Get started on Indie</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E6ECF3] bg-[#F3F5F8] py-9">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-center sm:flex-row sm:px-8 sm:text-left">
          <a href="#top" className="font-display text-xl font-bold tracking-tight text-[#2878D0]">
            Indie
          </a>
          <p className="text-sm text-[#4A5F7A]">
            Made for indie games and the people behind them.
          </p>
          <p className="text-xs text-[#64748B]">© {new Date().getFullYear()} Indie</p>
        </div>
      </footer>
    </div>
  );
}
