import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { translateKey, type Language, type TranslationVars } from '../i18n/translate';
import { safeLocalStorage } from '../utils/storage/safeLocalStorage';

export { translateKey, type Language, type TranslationVars };

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (keyPath: string, vars?: TranslationVars) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'uz',
  setLanguage: () => {},
  t: (keyPath: string, vars?: TranslationVars) => translateKey(keyPath, 'uz', vars),
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    // Explicit interface choices win over content-language links such as ?lang=ja.
    const saved =
      safeLocalStorage.getItem('kaiwa_lang') || safeLocalStorage.getItem('study_planner_lang');
    if (saved === 'ja' || saved === 'uz' || saved === 'en') return saved;
    if (typeof window !== 'undefined') {
      const initial = new URLSearchParams(window.location.search).get('lang');
      if (initial === 'ja' || initial === 'uz' || initial === 'en') return initial;
    }
    return 'uz';
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    safeLocalStorage.setItem('kaiwa_lang', lang);
    safeLocalStorage.setItem('study_planner_lang', lang);

    // Update URL query parameter without full reload
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', lang);
      window.history.replaceState({}, '', url.toString());
      document.documentElement.lang = lang;
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = language;
  }, [language]);

  const t = useCallback(
    (keyPath: string, vars?: TranslationVars): string => {
      return translateKey(keyPath, language, vars);
    },
    [language],
  );

  const contextValue = useMemo(
    () => ({
      language,
      setLanguage,
      t,
    }),
    [language, setLanguage, t],
  );

  return <LanguageContext.Provider value={contextValue}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextType => {
  return useContext(LanguageContext);
};
