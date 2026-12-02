import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  applyLocaleToDocument,
  getNextLocale,
  getNumberLocale,
  LANG_STORAGE_KEY,
  Locale,
  resolveInitialLocale,
  translate,
  TranslationKey,
} from '../utils/i18n';

interface LanguageContextValue {
  lang: Locale;
  setLang: (next: Locale) => void;
  toggleLang: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  numberLocale: string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Locale>(() => {
    try {
      return resolveInitialLocale(window.localStorage.getItem(LANG_STORAGE_KEY));
    } catch {
      return 'vi';
    }
  });

  useEffect(() => {
    applyLocaleToDocument(lang, document);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const toggleLang = useCallback(() => {
    setLang((prev) => getNextLocale(prev));
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) => translate(lang, key, params),
    [lang]
  );

  const numberLocale = useMemo(() => getNumberLocale(lang), [lang]);

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t, numberLocale }),
    [lang, toggleLang, t, numberLocale]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useI18n(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useI18n must be used within a LanguageProvider');
  }
  return ctx;
}
