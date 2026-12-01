import React, { useState } from 'react';

interface LuxuryImageProps {
  src?: string;
  alt: string;
  className?: string;
  priority?: boolean;
}

export const LuxuryImage: React.FC<LuxuryImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  priority = false,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#171511] text-[#C6A15B] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="wordmark-en text-lg tracking-[0.25em] font-medium">ALMANDALI</span>
        <span className="mt-1 text-[10px] tracking-[0.28em] text-[#F5F0E7]/60">
          PERFUME &amp; INCENSE
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
