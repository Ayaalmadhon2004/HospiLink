import i18n, { type BackendModule, type ResourceKey } from 'i18next';
import { initReactI18next } from 'react-i18next';

export const SUPPORTED_LANGUAGES = ['en', 'ar'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = 'hospilink_lang';
/** Only a language the person picked themselves; LANGUAGE_STORAGE_KEY holds whatever was shown last. */
export const LANGUAGE_CHOICE_KEY = 'hospilink_lang_choice';
/** What an account says until somebody changes it (UserSettings.language), so it may not be a choice at all. */
const ACCOUNT_DEFAULT_LANGUAGE: Language = 'en';
const LANGUAGE_CODE_LENGTH = 2; // "ar-JO" -> "ar"
const RTL_LANGUAGES: readonly string[] = ['ar'];
const NAMESPACE = 'translation';

/** One chunk per language, so a visitor downloads only the one they read. The service worker precaches both. */
const LOCALES: Readonly<Record<Language, () => Promise<{ default: ResourceKey }>>> = {
  en: () => import('./locales/en.json'),
  ar: () => import('./locales/ar.json'),
};

export const isSupported = (lng: string | null | undefined): lng is Language =>
  !!lng && (SUPPORTED_LANGUAGES as readonly string[]).includes(lng);

export const isRtl = (lng: string): boolean => RTL_LANGUAGES.includes(lng);

const storedLanguage = (key: string): Language | undefined => {
  try {
    const value = localStorage.getItem(key);
    return isSupported(value) ? value : undefined;
  } catch {
    return undefined; // storage unavailable (private mode, blocked cookies)
  }
};

const browserLanguage = (): Language | undefined => {
  const browser = typeof navigator !== 'undefined' ? navigator.language?.slice(0, LANGUAGE_CODE_LENGTH) : undefined;
  return isSupported(browser) ? browser : undefined;
};

/** Last shown -> browser language -> English. */
export const detectLanguage = (): Language => storedLanguage(LANGUAGE_STORAGE_KEY) ?? browserLanguage() ?? 'en';

/** Records a language the person asked for on this device. */
export const rememberLanguageChoice = (lng: Language): void => {
  try {
    localStorage.setItem(LANGUAGE_CHOICE_KEY, lng);
  } catch {
    /* storage unavailable: the choice just will not persist */
  }
};

/** The language to show a signed-in user: an untouched account keeps what this device asked for (picked, else browser). */
export const accountLanguage = (stored: string): string =>
  stored === ACCOUNT_DEFAULT_LANGUAGE
    ? (storedLanguage(LANGUAGE_CHOICE_KEY) ?? browserLanguage() ?? ACCOUNT_DEFAULT_LANGUAGE)
    : stored;

const LANGUAGE_PICK_KEY = 'hospilink_lang_pick';

/** A choice made on a signed-out page. It must outlive sign-in, where the account's stored language is applied. */
export const rememberLanguagePick = (lng: Language): void => {
  rememberLanguageChoice(lng);
  try {
    sessionStorage.setItem(LANGUAGE_PICK_KEY, lng);
  } catch {
    /* storage unavailable: the account language wins */
  }
};

export const takeLanguagePick = (): Language | null => {
  try {
    const picked = sessionStorage.getItem(LANGUAGE_PICK_KEY);
    sessionStorage.removeItem(LANGUAGE_PICK_KEY);
    return isSupported(picked) ? picked : null;
  } catch {
    return null;
  }
};

const applyDocumentLanguage = (lng: string): void => {
  const root = document.documentElement;
  root.lang = lng;
  root.dir = isRtl(lng) ? 'rtl' : 'ltr';
};

const lazyLocales: BackendModule = {
  type: 'backend',
  init: () => undefined,
  read: (lng, _namespace, done) => {
    const load = async (): Promise<void> => {
      if (!isSupported(lng)) throw new Error(`Unsupported language: ${lng}`);
      done(null, (await LOCALES[lng]()).default);
    };
    load().catch((error: unknown) => done(error instanceof Error ? error : new Error(String(error)), false));
  },
};

/** Resolves once the first language is loaded: render after it, or the first paint shows raw keys. */
export const i18nReady = i18n
  .use(lazyLocales)
  .use(initReactI18next)
  .init({
    lng: detectLanguage(),
    // No fallback language: it would download English for every Arabic user. locales.test.ts keeps the files in step.
    fallbackLng: false,
    ns: [NAMESPACE],
    defaultNS: NAMESPACE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    interpolation: { escapeValue: false }, // React already escapes
  });

applyDocumentLanguage(detectLanguage());

let loadedLanguage: Language = detectLanguage();

i18n.on('languageChanged', (lng) => {
  // The other language's chunk can fail to load (offline, or replaced by a new deploy): stay on the readable one.
  if (!isSupported(lng) || !i18n.hasResourceBundle(lng, NAMESPACE)) {
    if (lng !== loadedLanguage) void i18n.changeLanguage(loadedLanguage);
    return;
  }
  loadedLanguage = lng;
  applyDocumentLanguage(lng);
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lng);
  } catch {
    /* ignore: the choice just will not persist */
  }
});

export default i18n;
