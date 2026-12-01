import React from 'react';
import { BRAND, resolveBrandLogoUrl } from '../shared/brand';

interface BrandLogoProps {
  src?: string;
  alt?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'light' | 'dark';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-9',
  md: 'h-11 sm:h-12',
  lg: 'h-14',
  xl: 'h-16',
};

/**
 * Official SAHER brand emblem component.
 * Preserves exact original aspect ratio, blue & crimson tones, and alpha transparency
 * with high legibility on both light and dark corporate surfaces.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  src,
  alt = BRAND.altText,
  size = 'md',
  variant = 'light',
  className = '',
}) => {
  const resolvedSrc = resolveBrandLogoUrl(src);

  if (variant === 'dark') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-xl bg-white/95 px-2.5 py-1 shadow-sm shrink-0 ${className}`}
      >
        <img
          src={resolvedSrc}
          alt={alt}
          className={`${SIZE_CLASSES[size]} w-auto object-contain select-none`}
          referrerPolicy="no-referrer"
        />
      </span>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={`${SIZE_CLASSES[size]} w-auto object-contain select-none shrink-0 ${className}`}
      referrerPolicy="no-referrer"
    />
  );
};
