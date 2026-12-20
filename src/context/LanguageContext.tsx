import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type AppLanguage = 'en' | 'bn';

const STORAGE_KEY = 'idsc_language';

interface LanguageContextValue {
  language: AppLanguage;
  isBn: boolean;
  isEn: boolean;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
  /** Returns English text when language is 'en', or Bangla text when 'bn'. */
  t: (en: string, bn: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function loadInitialLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'bn') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>(loadInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = language === 'bn' ? 'bn' : 'en';
    document.documentElement.dataset.language = language;
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Ignore storage quota errors
    }
  }, [language]);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState(prev => (prev === 'en' ? 'bn' : 'en'));
  }, []);

  const t = useCallback(
    (en: string, bn: string) => (language === 'bn' ? bn : en),
    [language]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      isBn: language === 'bn',
      isEn: language === 'en',
      setLanguage,
      toggleLanguage,
      t,
    }),
    [language, setLanguage, toggleLanguage, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
