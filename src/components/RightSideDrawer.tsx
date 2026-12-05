import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../contexts/LanguageContext';

interface RightSideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: React.ReactNode;
  closeAriaLabel?: string;
  widthClass?: string;
  children: React.ReactNode;
}

export const RightSideDrawer: React.FC<RightSideDrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  closeAriaLabel,
  widthClass = 'max-w-[500px]',
  children,
}) => {
  const { t } = useI18n();
  const resolvedCloseAria = closeAriaLabel ?? t('common.closeDrawer');
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 dark:bg-black/75 backdrop-blur-xs"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${widthClass} h-full bg-surface-container-lowest border-l border-outline-variant/35 shadow-2xl flex flex-col`}
      >
        <div className="px-6 py-4 border-b border-outline-variant/35 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-extrabold text-on-surface">{title}</h2>
            {subtitle}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={resolvedCloseAria}
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
};
