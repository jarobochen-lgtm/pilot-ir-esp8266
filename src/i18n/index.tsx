import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import plMessages from './locales/pl.json';

declare const __APP_VERSION__: string;

export const APP_VERSION =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__ ? __APP_VERSION__ : '0.2.2';

export interface LanguageOption {
  code: string;
  nativeName: string;
  shortLabel: string;
  intlLocale: string;
}

export type LangCode = string;
export type TranslationKey = keyof typeof plMessages;
type MessageDict = Partial<Record<TranslationKey, string>> & Record<string, string | undefined>;

const LANG_STORAGE_KEY = 'ir_studio_lang_v1';

// Built-in metadata keeps display order and exact formatting for core languages.
// Any other *.json file added to ./locales/ is discovered automatically at build time.
const KNOWN_LANG_META: Record<
  string,
  { nativeName: string; shortLabel: string; intlLocale: string; order: number }
> = {
  pl: { nativeName: 'Polski', shortLabel: 'PL', intlLocale: 'pl-PL', order: 0 },
  en: { nativeName: 'English', shortLabel: 'EN', intlLocale: 'en-US', order: 1 },
  de: { nativeName: 'Deutsch', shortLabel: 'DE', intlLocale: 'de-DE', order: 2 },
  fr: { nativeName: 'Français', shortLabel: 'FR', intlLocale: 'fr-FR', order: 3 },
  uk: { nativeName: 'Українська', shortLabel: 'UK', intlLocale: 'uk-UA', order: 4 },
};

// Automatically discover every locale JSON except pl.json (statically imported above as fallback).
// Each discovered file becomes its own lazy-loaded Vite chunk.
const GLOB_LOADERS = import.meta.glob<{ default: MessageDict }>([
  './locales/*.json',
  '!./locales/pl.json',
]);

function inferNativeName(code: string): string {
  try {
    const display = new Intl.DisplayNames([code], { type: 'language' }).of(code);
    if (display && display.toLowerCase() !== code.toLowerCase()) {
      return display.charAt(0).toLocaleUpperCase(code) + display.slice(1);
    }
  } catch {
    // ignore unsupported locale code
  }
  return code.toUpperCase();
}

function buildLangMeta(code: string): LanguageOption {
  const known = KNOWN_LANG_META[code];
  if (known) {
    return {
      code,
      nativeName: known.nativeName,
      shortLabel: known.shortLabel,
      intlLocale: known.intlLocale,
    };
  }
  const baseShort = code.length <= 3 ? code.toUpperCase() : code.split('-')[0].toUpperCase();
  return {
    code,
    nativeName: inferNativeName(code),
    shortLabel: baseShort,
    intlLocale: code,
  };
}

const LANG_LOADERS: Record<string, () => Promise<MessageDict>> = {
  pl: async () => plMessages,
};

const discoveredCodes = new Set<string>(['pl']);

for (const [path, loader] of Object.entries(GLOB_LOADERS)) {
  const match = path.match(/\/([^/]+)\.json$/i);
  if (!match) continue;
  const rawName = match[1].trim();
  if (!rawName || rawName.startsWith('_') || rawName.startsWith('.')) continue;
  const code = rawName.toLowerCase();
  if (code === 'pl') continue;
  discoveredCodes.add(code);
  LANG_LOADERS[code] = async () => (await loader()).default;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = Array.from(discoveredCodes)
  .sort((a, b) => {
    const orderA = KNOWN_LANG_META[a]?.order ?? 1000;
    const orderB = KNOWN_LANG_META[b]?.order ?? 1000;
    if (orderA !== orderB) return orderA - orderB;
    return a.localeCompare(b);
  })
  .map(buildLangMeta);

const INITIAL_META_MAP = new Map<string, LanguageOption>(
  SUPPORTED_LANGUAGES.map((opt) => [opt.code, opt])
);

function isValidLang(value: string | null | undefined): value is LangCode {
  return typeof value === 'string' && value in LANG_LOADERS;
}

export function getIntlLocale(code: LangCode): string {
  return INITIAL_META_MAP.get(code)?.intlLocale ?? code ?? 'pl-PL';
}

function detectInitialLang(): LangCode {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY)?.toLowerCase();
    if (isValidLang(saved)) return saved;

    const candidates =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];

    for (const raw of candidates) {
      const nav = (raw || '').toLowerCase();
      if (!nav) continue;
      if (isValidLang(nav)) return nav;
      const base = nav.split('-')[0];
      if (isValidLang(base)) return base;
      const prefixMatch = SUPPORTED_LANGUAGES.find(
        (item) => item.code.toLowerCase().startsWith(base + '-')
      );
      if (prefixMatch) return prefixMatch.code;
    }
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
  intlLocale: string;
  setLang: (next: LangCode) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  tPlural: (baseKey: string, count: number, vars?: Record<string, string | number>) => string;
  languages: readonly LanguageOption[];
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(() => detectInitialLang());
  const [languages, setLanguages] = useState<readonly LanguageOption[]>(SUPPORTED_LANGUAGES);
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

    const applyMetaOverrides = (dict: MessageDict) => {
      const customName = dict['_meta.name']?.trim();
      const customShort = dict['_meta.shortLabel']?.trim();
      const customIntl = dict['_meta.intlLocale']?.trim();
      if (!customName && !customShort && !customIntl) return;
      setLanguages((prev) =>
        prev.map((item) => {
          if (item.code !== lang) return item;
          const nextName = customName || item.nativeName;
          const nextShort = customShort || item.shortLabel;
          const nextIntl = customIntl || item.intlLocale;
          if (
            nextName === item.nativeName &&
            nextShort === item.shortLabel &&
            nextIntl === item.intlLocale
          ) {
            return item;
          }
          return { ...item, nativeName: nextName, shortLabel: nextShort, intlLocale: nextIntl };
        })
      );
    };

    const cached = loadedCache.get(lang);
    if (cached) {
      setMessages(cached);
      applyMetaOverrides(cached);
      return;
    }

    const loader = LANG_LOADERS[lang];
    if (!loader) {
      setMessages(plMessages);
      return;
    }

    let cancelled = false;
    loader()
      .then((dict) => {
        loadedCache.set(lang, dict);
        if (!cancelled) {
          setMessages(dict);
          applyMetaOverrides(dict);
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
    const normalized = next.toLowerCase();
    if (isValidLang(normalized)) {
      setLangState(normalized);
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      const template = messages[key] ?? plMessages[key] ?? key;
      return interpolate(template, vars);
    },
    [messages]
  );

  const intlLocale = useMemo(
    () => languages.find((item) => item.code === lang)?.intlLocale ?? getIntlLocale(lang),
    [languages, lang]
  );

  const pluralRules = useMemo(() => {
    try {
      return new Intl.PluralRules(intlLocale);
    } catch {
      return null;
    }
  }, [intlLocale]);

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
    () => ({ lang, intlLocale, setLang, t, tPlural, languages }),
    [lang, intlLocale, setLang, t, tPlural, languages]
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
