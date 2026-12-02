import { en } from './en';
import { ja } from './ja';
import { uz } from './uz';

export type Language = 'uz' | 'ja' | 'en';
export type TranslationVars = Record<string, string | number>;

const translations: Record<Language, Record<string, unknown>> = { uz, ja, en };

/**
 * Replaces `{token}` placeholders in a translated string with provided runtime values.
 */
export const interpolate = (template: string, vars?: TranslationVars): string => {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    vars[key] !== undefined ? String(vars[key]) : match,
  );
};

const getNestedValue = (obj: unknown, keys: string[]): string | null => {
  let current: unknown = obj;
  for (const k of keys) {
    if (current && typeof current === 'object' && k in current) {
      current = (current as Record<string, unknown>)[k];
    } else {
      return null;
    }
  }
  return typeof current === 'string' ? current : null;
};

/**
 * Canonical translation lookup with English -> Uzbek fallback and placeholder interpolation.
 */
export const translateKey = (
  keyPath: string,
  lang: Language = 'uz',
  vars?: TranslationVars,
): string => {
  const keys = keyPath.split('.');

  const primary = getNestedValue(translations[lang], keys);
  if (primary !== null) return interpolate(primary, vars);

  if (lang !== 'en') {
    const enFallback = getNestedValue(translations.en, keys);
    if (enFallback !== null) return interpolate(enFallback, vars);
  }
  if (lang !== 'uz') {
    const uzFallback = getNestedValue(translations.uz, keys);
    if (uzFallback !== null) return interpolate(uzFallback, vars);
  }

  return keyPath;
};
