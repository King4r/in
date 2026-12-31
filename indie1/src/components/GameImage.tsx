import { useEffect, useState } from 'react';
import { Gamepad2 } from 'lucide-react';

interface GameImageProps {
  src: string;
  alt: string;
  title?: string;
  className?: string;
  priority?: boolean;
}

export function GameImage({ src, alt, title, className = '', priority = false }: GameImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError || !src.trim()) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col items-center justify-center bg-[#EAF3FC] text-[#172E4D] ${className}`}
      >
        <Gamepad2 className="mb-2 h-8 w-8 text-[#2878D0]" strokeWidth={1.75} />
        {title && (
          <span className="px-4 text-center font-display text-sm font-semibold text-[#172E4D]">
            {title}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
