import { ArrowRight } from 'lucide-react';
import { MascotGuide } from './onboarding/MascotGuide';
import type { UserProfile } from '../types';

interface CtaFooterProps {
  profile: UserProfile | null;
  onStartOnboarding: () => void;
}

export function CtaFooter({ profile, onStartOnboarding }: CtaFooterProps) {
  return (
    <>
      <section className="border-t border-[#DCE4EE] bg-[#EAF3FC] py-16 sm:py-20">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-10 px-5 text-center sm:px-8 lg:flex-row lg:text-left">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-[#2878D0]">Ready to jump in?</p>
            <h2 className="mt-1.5 font-display text-[clamp(1.85rem,3.4vw,2.6rem)] font-bold leading-tight tracking-[-0.025em] text-[#172E4D]">
              Make your indie profile in under a minute.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#4A5F7A]">
              Our mascot guide will walk you through picking your favorite genres, choosing your roles, and grabbing a handle.
            </p>
            <div className="mt-7 flex justify-center lg:justify-start">
              <button
                type="button"
                onClick={onStartOnboarding}
                className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border-b-[3px] border-[#C95C1E] bg-[#F47B35] px-7 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#E06823] cursor-pointer whitespace-nowrap"
              >
                <span>{profile ? 'Edit your profile' : 'Start onboarding'}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>

          <MascotGuide
            expression="proud"
            size="md"
            theme="light"
            className="shrink-0"
          />
        </div>
      </section>

      <footer className="border-t border-[#DCE4EE] bg-[#F3F5F8] py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <div>
            <a href="#top" className="font-display text-xl font-bold tracking-tight text-[#2878D0]">
              indie
            </a>
            <p className="mt-0.5 text-xs text-[#64748B]">
              A creative home for independent PC and mobile games.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 text-sm font-medium text-[#4A5F7A]">
            <a href="#featured" className="transition-colors hover:text-[#2878D0]">Games</a>
            <a href="#clips" className="transition-colors hover:text-[#2878D0]">Clips</a>
            <a href="#categories" className="transition-colors hover:text-[#2878D0]">Categories</a>
            <a href="#developers" className="transition-colors hover:text-[#2878D0]">Developers</a>
          </nav>

          <p className="text-xs text-[#64748B]">
            © {new Date().getFullYear()} indie
          </p>
        </div>
      </footer>
    </>
  );
}
