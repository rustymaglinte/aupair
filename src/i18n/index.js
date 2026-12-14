import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Every src/i18n/<language>/<namespace>.json file is bundled automatically.
const files = import.meta.glob('./*/*.json', { eager: true, import: 'default' });
const resources = {};
for (const [path, strings] of Object.entries(files)) {
  const [, lng, ns] = path.match(/^\.\/([^/]+)\/([^/]+)\.json$/);
  resources[lng] ??= {};
  resources[lng][ns] = strings;
}

export const LANGUAGES = ['en', 'fil'];
const STORAGE_KEY = 'apc-language';

// Browser storage can be unavailable (private mode, blocked site data).
const readSaved = () => {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
};
const save = (lng) => {
  try { localStorage.setItem(STORAGE_KEY, lng); } catch { /* not critical */ }
};

const saved = readSaved();

i18n.use(initReactI18next).init({
  resources,
  lng: LANGUAGES.includes(saved) ? saved : 'en',
  fallbackLng: 'en', // Missing Filipino strings show in English.
  defaultNS: 'common',
  interpolation: { escapeValue: false }, // React already escapes output.
  initAsync: false,
});

const syncDocument = (lng) => { document.documentElement.lang = lng; };
syncDocument(i18n.language);
i18n.on('languageChanged', (lng) => {
  syncDocument(lng);
  save(lng);
});

export default i18n;
