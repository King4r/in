import { motion } from 'framer-motion';
import { ArrowLeft, X } from 'lucide-react';

interface OnboardingProgressProps {
  step: number;
  totalSteps: number;
  stepTitle: string;
  onBack: () => void;
  onClose: () => void;
}

export function OnboardingProgress({
  step,
  totalSteps,
  stepTitle,
  onBack,
  onClose,
}: OnboardingProgressProps) {
  const pct = (step / totalSteps) * 100;

  return (
    <header className="relative z-20 shrink-0 border-b border-[#E6ECF3] bg-white px-4 py-3.5 sm:px-8 sm:py-4">
      <div className="mx-auto flex max-w-4xl items-center gap-3 sm:gap-5">
        {step > 1 ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back to previous step"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] bg-[#F3F5F8] text-[#172E4D] transition-colors hover:border-[#2878D0] hover:text-[#2878D0] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        ) : (
          <span className="shrink-0 pl-1 font-display text-xl font-bold tracking-tight text-[#2878D0]">
            Indie
          </span>
        )}

        <div className="flex flex-1 flex-col gap-1.5">
          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#EAF3FC]">
            <motion.div
              className="h-full rounded-full bg-[#F47B35]"
              initial={false}
              animate={{ width: `${pct}%` }}
              transition={{ type: 'spring', stiffness: 240, damping: 28 }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B]">
            <span className="truncate">{stepTitle}</span>
            <span className="font-mono tabular-nums text-[#2878D0]">
              {step} / {totalSteps}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Exit onboarding"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] bg-[#F3F5F8] text-[#4A5F7A] transition-colors hover:border-[#172E4D] hover:text-[#172E4D] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
