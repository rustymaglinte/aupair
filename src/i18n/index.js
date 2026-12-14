import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enCommon from './en/common.json';
import filCommon from './fil/common.json';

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
  resources: {
    en: { common: enCommon },
    fil: { common: filCommon },
  },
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
