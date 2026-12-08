'use client';

import React, { useState } from 'react';
import { getProxyFallbackUrl } from '@/lib/currency';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
}

export function ProductImage({ src, alt, className, loading = 'lazy' }: ProductImageProps) {
  const [imgSrc, setImgSrc] = useState(src);
  const [triedFallback, setTriedFallback] = useState(false);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imgSrc || 'https://cdn.bettamax.com/prod/2026-08-04/yellowcroakingfrogkeychain-3.png'}
      alt={alt}
      className={className}
      loading={loading}
      onError={() => {
        if (!triedFallback && src) {
          setTriedFallback(true);
          setImgSrc(getProxyFallbackUrl(src, 1200));
        }
      }}
    />
  );
}
