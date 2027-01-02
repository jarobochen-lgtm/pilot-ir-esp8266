import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import plMessages from './locales/pl.json';

export const APP_VERSION = '0.2.0';

export const SUPPORTED_LANGUAGES = [
  { code: 'pl', nativeName: 'Polski', shortLabel: 'PL' },
  { code: 'en', nativeName: 'English', shortLabel: 'EN' },
  { code: 'de', nativeName: 'Deutsch', shortLabel: 'DE' },
  { code: 'fr', nativeName: 'Français', shortLabel: 'FR' },
  { code: 'uk', nativeName: 'Українська', shortLabel: 'UK' },
] as const;

export type LangCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];
export type TranslationKey = keyof typeof plMessages;
type MessageDict = Partial<Record<TranslationKey, string>>;

const LANG_STORAGE_KEY = 'ir_studio_lang_v1';

// Additional languages are dynamically imported into separate Vite chunks
const LANG_LOADERS: Record<LangCode, () => Promise<MessageDict>> = {
  pl: async () => plMessages,
  en: async () => (await import('./locales/en.json')).default,
  de: async () => (await import('./locales/de.json')).default,
  fr: async () => (await import('./locales/fr.json')).default,
  uk: async () => (await import('./locales/uk.json')).default,
};

function isValidLang(value: string | null | undefined): value is LangCode {
  return SUPPORTED_LANGUAGES.some((item) => item.code === value);
}

function detectInitialLang(): LangCode {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (isValidLang(saved)) return saved;
    const navLang = (navigator.language || '').toLowerCase();
    if (navLang.startsWith('en')) return 'en';
    if (navLang.startsWith('de')) return 'de';
    if (navLang.startsWith('fr')) return 'fr';
    if (navLang.startsWith('uk')) return 'uk';
  } catch {
    // ignore storage / navigator errors
  }
  return 'pl';
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match
  );
}

const loadedCache = new Map<LangCode, MessageDict>([['pl', plMessages]]);

interface I18nContextValue {
  lang: LangCode;
  setLang: (next: LangCode) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  tPlural: (baseKey: string, count: number, vars?: Record<string, string | number>) => string;
  languages: typeof SUPPORTED_LANGUAGES;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(() => detectInitialLang());
  const [messages, setMessages] = useState<MessageDict>(
    () => loadedCache.get(detectInitialLang()) ?? plMessages
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }

    const cached = loadedCache.get(lang);
    if (cached) {
      setMessages(cached);
      return;
    }

    let cancelled = false;
    LANG_LOADERS[lang]()
      .then((dict) => {
        loadedCache.set(lang, dict);
        if (!cancelled) {
          setMessages(dict);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMessages(plMessages);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [lang]);

  const setLang = useCallback((next: LangCode) => {
    setLangState(next);
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      const template = messages[key] ?? plMessages[key] ?? key;
      return interpolate(template, vars);
    },
    [messages]
  );

  const pluralRules = useMemo(() => {
    try {
      return new Intl.PluralRules(lang);
    } catch {
      return null;
    }
  }, [lang]);

  const tPlural = useCallback(
    (baseKey: string, count: number, vars?: Record<string, string | number>) => {
      const category = pluralRules ? pluralRules.select(count) : count === 1 ? 'one' : 'other';
      const candidateKeys = [
        `${baseKey}_${category}`,
        `${baseKey}_other`,
        `${baseKey}_one`,
      ] as TranslationKey[];
      let template: string | undefined;
      for (const k of candidateKeys) {
        if (messages[k] !== undefined) {
          template = messages[k];
          break;
        }
        if (plMessages[k] !== undefined) {
          template = plMessages[k];
          break;
        }
      }
      return interpolate(template ?? String(count), { count, ...vars });
    },
    [messages, pluralRules]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, setLang, t, tPlural, languages: SUPPORTED_LANGUAGES }),
    [lang, setLang, t, tPlural]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
