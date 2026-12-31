import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export const MASCOT_ASSET_PATH =
  '/assets/aistudio/WhatsApp_Image_2026-12-28_at_17.57.29__1__92565d45.jpeg';

export type MascotExpression =
  | 'welcome'
  | 'curious'
  | 'excited'
  | 'thinking'
  | 'proud'
  | 'celebrate'
  | 'encourage';

interface MascotGuideProps {
  expression: MascotExpression;
  reactionKey?: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  theme?: 'light' | 'dark';
  className?: string;
  showParticles?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<MascotGuideProps['size']>, string> = {
  sm: 'h-20 w-20 sm:h-24 sm:w-24',
  md: 'h-36 w-36 sm:h-44 sm:w-44',
  lg: 'h-48 w-48 sm:h-56 sm:w-56',
  xl: 'h-56 w-56 sm:h-68 sm:w-68 lg:h-72 lg:w-72',
};

const PARTICLES = [
  { id: 1, x: -115, y: -90, color: 'bg-[#F47B35]', shape: 'h-3 w-3 rounded-full', delay: 0 },
  { id: 2, x: 112, y: -98, color: 'bg-[#2878D0]', shape: 'h-3.5 w-3.5 rotate-45 rounded-[3px]', delay: 0.08 },
  { id: 3, x: -132, y: 12, color: 'bg-[#60A5FA]', shape: 'h-2.5 w-4 rotate-12 rounded-sm', delay: 0.14 },
  { id: 4, x: 128, y: 8, color: 'bg-[#F47B35]', shape: 'h-2.5 w-2.5 rounded-full', delay: 0.18 },
  { id: 5, x: -74, y: -124, color: 'bg-[#172E4D]', shape: 'h-2.5 w-2.5 rotate-45 rounded-[2px]', delay: 0.05 },
  { id: 6, x: 74, y: -120, color: 'bg-[#F69A4D]', shape: 'h-2 w-4 -rotate-12 rounded-sm', delay: 0.11 },
  { id: 7, x: -96, y: 76, color: 'bg-[#2878D0]', shape: 'h-2.5 w-2.5 rounded-full', delay: 0.22 },
  { id: 8, x: 100, y: 72, color: 'bg-[#F69A4D]', shape: 'h-3 w-2 rotate-45 rounded-[2px]', delay: 0.16 },
];

/**
 * Flood-fills only the pure-black outer backdrop connected to image edges
 * into transparency via an offscreen canvas. Every pixel inside the mascot's
 * dark navy outline remains 100% untouched.
 */
function useSeamlessMascotSrc(src: string) {
  const [processedSrc, setProcessedSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) return;

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        const isOuterBlack = (idx: number) => {
          const p = idx * 4;
          return data[p] < 22 && data[p + 1] < 22 && data[p + 2] < 22;
        };

        const enqueue = (x: number, y: number) => {
          if (x < 0 || x >= w || y < 0 || y >= h) return;
          const idx = y * w + x;
          if (visited[idx]) return;
          if (!isOuterBlack(idx)) return;
          visited[idx] = 1;
          queue[tail++] = idx;
        };

        for (let x = 0; x < w; x++) {
          enqueue(x, 0);
          enqueue(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          enqueue(0, y);
          enqueue(w - 1, y);
        }

        while (head < tail) {
          const idx = queue[head++];
          const p = idx * 4;
          data[p + 3] = 0;

          const x = idx % w;
          const y = (idx - x) / w;
          enqueue(x + 1, y);
          enqueue(x - 1, y);
          enqueue(x, y + 1);
          enqueue(x, y - 1);
        }

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            if (visited[idx]) continue;
            const hasRemovedNeighbor =
              visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w];
            if (hasRemovedNeighbor) {
              const p = idx * 4;
              if (data[p] + data[p + 1] + data[p + 2] < 60) {
                data[p + 3] = Math.round(data[p + 3] * 0.45);
              }
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        const url = canvas.toDataURL('image/png');
        if (!cancelled) {
          setProcessedSrc(url);
        }
      } catch {
        // Fallback smoothly to original file
      }
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  return processedSrc;
}

export function MascotGuide({
  expression,
  reactionKey = 0,
  size = 'lg',
  theme = 'light',
  className = '',
  showParticles = false,
}: MascotGuideProps) {
  const seamlessSrc = useSeamlessMascotSrc(MASCOT_ASSET_PATH);
  const [tapBurst, setTapBurst] = useState(0);

  const combinedKey = `${expression}-${reactionKey}-${tapBurst}`;

  const getIdleAnimate = () => {
    switch (expression) {
      case 'welcome':
        return { y: [0, -8, 0], rotate: [-2, 2.5, -2], scale: [1, 1.03, 1] };
      case 'curious':
        return { y: [0, -5, 0], rotate: [-3.5, 1.5, -3.5], scale: [1, 1.015, 1] };
      case 'excited':
        return { y: [0, -14, 0, -6, 0], rotate: [0, -4, 4, 0], scale: [1, 1.06, 0.96, 1.02, 1] };
      case 'thinking':
        return { y: [0, -4, 0], rotate: [2, -2.5, 2], scale: [1, 1.01, 1] };
      case 'proud':
        return { y: [0, -7, 0], rotate: [0, 1.5, 0, -1.5, 0], scale: [1.01, 1.04, 1.01] };
      case 'celebrate':
        return { y: [0, -20, 0, -12, 0], rotate: [-6, 6, -4, 4, 0], scale: [1, 1.08, 0.95, 1.05, 1] };
      case 'encourage':
        return { y: [0, -4, 0], rotate: [-4, 4, -4], scale: [0.98, 1, 0.98] };
    }
  };

  const getIdleTransition = () => {
    if (expression === 'celebrate') {
      return { duration: 1.45, repeat: Infinity, ease: 'easeInOut' as const };
    }
    if (expression === 'excited') {
      return { duration: 0.68, ease: [0.22, 1, 0.36, 1] as const };
    }
    if (expression === 'thinking') {
      return { duration: 3.2, repeat: Infinity, ease: 'easeInOut' as const };
    }
    return { duration: 2.7, repeat: Infinity, ease: 'easeInOut' as const };
  };

  const displaySrc = seamlessSrc ?? MASCOT_ASSET_PATH;
  const usingFallbackMask = !seamlessSrc;

  return (
    <div className={`relative flex flex-col items-center justify-center select-none ${className}`}>
      {/* Friendly soft sky-blue stage circle behind mascot */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-2 rounded-full transition-colors duration-300 ${
          theme === 'light'
            ? expression === 'celebrate'
              ? 'bg-[#FFEFE4] ring-2 ring-[#F47B35]/30'
              : expression === 'excited'
              ? 'bg-[#FFF3EB] ring-2 ring-[#F47B35]/25'
              : 'bg-[#EAF3FC] ring-1 ring-[#D0E2F5]'
            : 'bg-white/10 ring-1 ring-white/15'
        }`}
      />

      {/* Celebratory geometric confetti shapes */}
      <AnimatePresence>
        {(showParticles || expression === 'celebrate') && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {PARTICLES.map((particle) => (
              <motion.span
                key={particle.id}
                initial={{ opacity: 0, x: 0, y: 0, scale: 0 }}
                animate={{
                  opacity: [0, 1, 0.9, 0],
                  x: [0, particle.x * 0.72, particle.x],
                  y: [0, particle.y * 0.85, particle.y - 14],
                  scale: [0.3, 1.15, 0.75],
                }}
                transition={{
                  duration: 2.1,
                  delay: particle.delay,
                  repeat: Infinity,
                  repeatDelay: 0.35,
                  ease: 'easeOut',
                }}
                className={`absolute ${particle.color} ${particle.shape}`}
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Interactive tap-to-bounce mascot */}
      <motion.button
        type="button"
        onClick={() => setTapBurst((n) => n + 1)}
        aria-label="indie fox mascot guide"
        title="Tap to say hi"
        initial={{ scale: 0.78, opacity: 0, y: 18 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 280, damping: 20 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.93, rotate: -5 }}
        className={`relative z-10 cursor-pointer focus-visible:rounded-full focus-visible:outline-2 focus-visible:outline-[#2878D0] ${SIZE_CLASSES[size]}`}
      >
        <motion.div
          key={combinedKey}
          initial={tapBurst > 0 ? { y: -16, scale: 1.08, rotate: 6 } : false}
          animate={getIdleAnimate()}
          transition={
            tapBurst > 0
              ? { type: 'spring', stiffness: 320, damping: 14 }
              : getIdleTransition()
          }
          className="flex h-full w-full items-center justify-center"
        >
          <img
            src={displaySrc}
            alt="The indie orange fox mascot smiling with determined eyebrows"
            draggable={false}
            className={`h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(23,46,77,0.14)] ${
              usingFallbackMask
                ? '[mask-image:radial-gradient(closest-side,#000_74%,transparent_100%)]'
                : ''
            }`}
          />
        </motion.div>
      </motion.button>

      {/* Soft grounding shadow */}
      <motion.div
        aria-hidden="true"
        animate={{
          scaleX: expression === 'celebrate' ? [1, 0.74, 1, 0.82, 1] : [1, 0.88, 1],
          opacity: expression === 'celebrate' ? [0.24, 0.12, 0.24] : [0.2, 0.13, 0.2],
        }}
        transition={{
          duration: expression === 'celebrate' ? 1.45 : 2.7,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className={`pointer-events-none mt-1 rounded-full bg-[#172E4D] blur-sm ${
          size === 'sm' ? 'h-2 w-14 sm:w-16' : 'h-3 w-28 sm:w-36'
        }`}
      />
    </div>
  );
}
