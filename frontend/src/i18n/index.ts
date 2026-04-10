import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './locales/en.json';
import ne from './locales/ne.json';

function applyLangClass(lng: string) {
  const root = document.documentElement;
  if (lng === 'ne') {
    root.classList.add('lang-ne');
  } else {
    root.classList.remove('lang-ne');
  }
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      ne: { translation: ne },
    },
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'i18nextLng',
    },
  })
  .then(() => applyLangClass(i18n.language));

i18n.on('languageChanged', applyLangClass);

export default i18n;
