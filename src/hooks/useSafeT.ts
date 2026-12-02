import { useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { interpolate, translateKey, type Language, type TranslationVars } from '../i18n/translate';

/**
 * Canonical safe translation hook that works both with the real LanguageProvider
 * and with partial test mocks of LanguageContext that only mock `useLanguage`.
 */
export function useSafeT() {
  const ctx = useLanguage() as {
    language?: Language;
    t?: (keyPath: string, vars?: TranslationVars) => string;
  } | null;
  const lang: Language = ctx?.language === 'ja' || ctx?.language === 'en' ? ctx.language : 'uz';

  return useCallback(
    (keyPath: string, vars?: TranslationVars): string => {
      if (typeof ctx?.t === 'function') {
        const result = ctx.t(keyPath, vars);
        if (result !== keyPath) {
          return vars && result.includes('{') ? interpolate(result, vars) : result;
        }
      }
      return translateKey(keyPath, lang, vars);
    },
    [ctx, lang],
  );
}
