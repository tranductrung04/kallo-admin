import React from 'react';
import { useI18n } from '../contexts/LanguageContext';

interface LanguageToggleProps {
  size?: 'sm' | 'md';
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ size = 'sm' }) => {
  const { lang, setLang, t } = useI18n();
  const heightCls = size === 'md' ? 'h-10' : 'h-9';

  return (
    <div
      data-testid="lang-toggle"
      role="group"
      aria-label="Language"
      className={`inline-flex items-center p-0.5 rounded-xl border border-outline-variant/50 bg-surface-container-low shrink-0 ${heightCls}`}
    >
      <button
        type="button"
        data-testid="lang-toggle-vi"
        aria-pressed={lang === 'vi'}
        aria-label={t('lang.switchToVi')}
        title={t('lang.switchToVi')}
        onClick={() => setLang('vi')}
        className={`h-full px-2.5 rounded-[10px] text-[11px] font-extrabold tracking-wide transition-all cursor-pointer ${
          lang === 'vi'
            ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
            : 'text-on-surface-variant hover:text-on-surface'
        }`}
      >
        VN
      </button>
      <button
        type="button"
        data-testid="lang-toggle-en"
        aria-pressed={lang === 'en'}
        aria-label={t('lang.switchToEn')}
        title={t('lang.switchToEn')}
        onClick={() => setLang('en')}
        className={`h-full px-2.5 rounded-[10px] text-[11px] font-extrabold tracking-wide transition-all cursor-pointer ${
          lang === 'en'
            ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
            : 'text-on-surface-variant hover:text-on-surface'
        }`}
      >
        EN
      </button>
    </div>
  );
};
