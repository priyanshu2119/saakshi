import hi from './hi.json';
import en from './en.json';

type TranslationKey = keyof typeof hi;

/**
 * Simple i18n helper that returns translations for a given key.
 * Falls back to English if Hindi translation is missing.
 * @param key - Translation key from hi.json
 * @param lang - Language code ('hi' or 'en'), defaults to 'hi'
 * @returns Translated string
 */
export function t(key: TranslationKey, lang: 'hi' | 'en' = 'hi'): string {
  if (lang === 'hi') {
    return hi[key] || en[key] || key;
  }
  return en[key] || hi[key] || key;
}

/**
 * Get all translations for a language
 * @param lang - Language code ('hi' or 'en')
 * @returns All translations for the language
 */
export function getTranslations(lang: 'hi' | 'en' = 'hi') {
  return lang === 'hi' ? hi : en;
}
