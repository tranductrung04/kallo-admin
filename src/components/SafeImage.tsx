import React, { useState } from 'react';
import { AppIcon } from './AppIcon';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
  fallbackText?: string;
  fallbackClassName?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackIcon = 'restaurant',
  fallbackText,
  fallbackClassName = 'bg-primary-fixed text-primary dark:text-primary-fixed-dim',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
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

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
