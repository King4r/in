import { AnimatePresence, motion } from 'framer-motion';

interface SpeechBubbleProps {
  message: string;
  subMessage?: string;
  tail?: 'left' | 'bottom' | 'none';
  tone?: 'default' | 'orange' | 'blue' | 'amber' | 'celebrate';
  align?: 'left' | 'center';
  className?: string;
}

const TONE_STYLES: Record<NonNullable<SpeechBubbleProps['tone']>, string> = {
  default: 'border-[#DCE4EE] bg-white',
  orange: 'border-[#F47B35]/55 bg-[#FFF8F3]',
  blue: 'border-[#2878D0]/45 bg-[#F2F8FE]',
  amber: 'border-[#E68A00]/50 bg-[#FFF9ED]',
  celebrate: 'border-[#F47B35]/60 bg-[#FFF7F0]',
};

const TAIL_STYLES: Record<NonNullable<SpeechBubbleProps['tone']>, string> = {
  default: 'border-[#DCE4EE] bg-white',
  orange: 'border-[#F47B35]/55 bg-[#FFF8F3]',
  blue: 'border-[#2878D0]/45 bg-[#F2F8FE]',
  amber: 'border-[#E68A00]/50 bg-[#FFF9ED]',
  celebrate: 'border-[#F47B35]/60 bg-[#FFF7F0]',
};

export function SpeechBubble({
  message,
  subMessage,
  tail = 'left',
  tone = 'default',
  align = 'left',
  className = '',
}: SpeechBubbleProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.96, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={`relative rounded-2xl border-2 px-5 py-4 shadow-[0_8px_24px_rgba(23,46,77,0.07)] sm:px-6 sm:py-5 ${TONE_STYLES[tone]} ${
        align === 'center' ? 'text-center' : 'text-left'
      } ${className}`}
    >
      {tail === 'left' && (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -left-[10px] top-1/2 hidden h-4 w-4 -translate-y-1/2 rotate-45 border-b-2 border-l-2 lg:block ${TAIL_STYLES[tone]}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -top-[10px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-l-2 border-t-2 lg:hidden ${TAIL_STYLES[tone]}`}
          />
        </>
      )}

      {tail === 'bottom' && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -bottom-[10px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b-2 border-r-2 ${TAIL_STYLES[tone]}`}
        />
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={`${message}-${subMessage ?? ''}`}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          <p className="font-display text-lg font-bold leading-snug tracking-[-0.015em] text-[#172E4D] sm:text-xl lg:text-2xl">
            {message}
          </p>
          {subMessage && (
            <p className="mt-1.5 text-sm leading-relaxed text-[#4A5F7A]">
              {subMessage}
            </p>
          )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
