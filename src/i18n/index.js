import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

/*
 * Translations load per language and per namespace (src/i18n/<lng>/<ns>.json),
 * so the main bundle carries no strings: the startup namespaces are fetched
 * before the first render, and every other page's strings load with that page.
 */
const loaders = import.meta.glob('./*/*.json', { import: 'default' });

export const LANGUAGES = ['en', 'fil'];
/** Every namespace that exists (from the file names). */
export const NAMESPACES = [...new Set(Object.keys(loaders).map((path) => path.match(/\/([^/]+)\.json$/)[1]))];
/** Needed by the layout and the landing page, loaded before the first render. */
const STARTUP_NAMESPACES = ['common', 'home', 'howItWorks', 'faq', 'browse', 'profile'];
const STORAGE_KEY = 'apc-language';

const lazyBackend = {
  type: 'backend',
  init() {},
  read(lng, ns, callback) {
    const load = loaders[`./${lng}/${ns}.json`];
    if (!load) {
      callback(null, {});
      return;
    }
    load().then((strings) => callback(null, strings), (error) => callback(error, null));
  },
};

// Browser storage can be unavailable (private mode, blocked site data).
const readSaved = () => {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
};
const save = (lng) => {
  try { localStorage.setItem(STORAGE_KEY, lng); } catch { /* not critical */ }
};

const saved = readSaved();

/** Resolves once the startup translations are loaded. */
export const i18nReady = i18n.use(lazyBackend).use(initReactI18next).init({
  lng: LANGUAGES.includes(saved) ? saved : 'en',
  fallbackLng: 'en', // Missing Filipino strings show in English.
  supportedLngs: LANGUAGES,
  ns: STARTUP_NAMESPACES,
  defaultNS: 'common',
  interpolation: { escapeValue: false }, // React already escapes output.
});

const syncDocument = (lng) => { document.documentElement.lang = lng; };
syncDocument(i18n.language);
i18n.on('languageChanged', (lng) => {
  syncDocument(lng);
  save(lng);
});

export default i18n;
