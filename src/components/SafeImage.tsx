import React, { useState } from 'react';
import { AppIcon } from './AppIcon';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackSrc?: string;
  fallbackImgClassName?: string;
  fallbackIcon?: string;
  fallbackText?: string;
  fallbackClassName?: string;
}

/**
 * Normalizes an image source URL by trimming whitespace and treating empty
 * values or literal 'null'/'undefined' strings as missing.
 */
export function normalizeImageSrc(src?: string): string {
  const trimmed = src?.trim() ?? '';
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (lower === 'null' || lower === 'undefined') return '';
  return trimmed;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackSrc,
  fallbackImgClassName,
  fallbackIcon = 'restaurant',
  fallbackText,
  fallbackClassName = 'bg-primary-fixed text-primary dark:text-primary-fixed-dim',
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedFallbackSrc, setFailedFallbackSrc] = useState<string | null>(null);

  const normalizedSrc = normalizeImageSrc(src);
  const normalizedFallbackSrc = normalizeImageSrc(fallbackSrc);
  const primaryFailed = Boolean(normalizedSrc) && failedSrc === normalizedSrc;
  const canUseFallbackImage =
    Boolean(normalizedFallbackSrc) && failedFallbackSrc !== normalizedFallbackSrc;
  const isPrimaryLoaded = Boolean(normalizedSrc) && loadedSrc === normalizedSrc;

  if (!normalizedSrc || primaryFailed) {
    if (canUseFallbackImage) {
      return (
        <img
          src={normalizedFallbackSrc}
          alt={alt}
          onError={() => setFailedFallbackSrc(normalizedFallbackSrc)}
          className={fallbackImgClassName ?? className}
        />
      );
    }

    return (
      <div
        className={`flex items-center justify-center font-bold select-none ${fallbackClassName} ${className}`}
        aria-label={alt}
      >
        {fallbackText ? (
          <span className="text-xs tracking-tight">{fallbackText}</span>
        ) : (
          <AppIcon name={fallbackIcon} className="w-5 h-5" />
        )}
      </div>
    );
  }

  const resolvedFallbackClassName = fallbackImgClassName ?? className;
  const loadingPlaceholderStyle =
    !isPrimaryLoaded && canUseFallbackImage
      ? {
          backgroundImage: `url("${normalizedFallbackSrc}")`,
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          backgroundSize: resolvedFallbackClassName.includes('object-contain') ? 'contain' : 'cover',
        }
      : undefined;

  return (
    <img
      src={normalizedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      style={loadingPlaceholderStyle}
      onLoad={(e) => {
        if (e.currentTarget.naturalWidth === 0) {
          setFailedSrc(normalizedSrc);
        } else {
          setLoadedSrc(normalizedSrc);
        }
      }}
      onError={() => setFailedSrc(normalizedSrc)}
      className={className}
    />
  );
};
