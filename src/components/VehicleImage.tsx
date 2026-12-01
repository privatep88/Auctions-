import React, { useEffect, useRef, useState } from 'react';
import { Car } from 'lucide-react';
import { resolvePublicAssetUrl } from '../shared/brand';

interface VehicleImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export const VehicleImage: React.FC<VehicleImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  loading = 'lazy',
}) => {
  const resolvedSrc = resolvePublicAssetUrl(src);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(loading === 'eager');

  useEffect(() => {
    setFailed(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(loading === 'eager');
    }
  }, [resolvedSrc, loading]);

  if (failed || !resolvedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EDF2F7] to-[#DCE4EC] text-[#163A70] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Car className="w-10 h-10 opacity-50 mb-1.5" />
        <span className="text-xs font-medium text-[#5A6B82] px-3 text-center truncate max-w-full">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      decoding={loading === 'eager' ? 'sync' : 'async'}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${className} ${
        loaded ? 'opacity-100' : 'saher-img-skeleton opacity-95'
      } transition-opacity duration-300`}
    />
  );
};
