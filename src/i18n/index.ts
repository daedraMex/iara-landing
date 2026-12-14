import es from './es.json';
import esES from './es-ES.json';
import en from './en.json';
import pt from './pt.json';

export const LANGS = ['es', 'es-ES', 'en', 'pt'] as const;
export type Lang = (typeof LANGS)[number];
export type Dict = typeof es;

const I18N: Record<Lang, Dict> = {
  es,
  'es-ES': esES,
  en,
  pt,
};

export function t(lang: Lang): Dict {
  return I18N[lang];
}

export const ROUTES: Record<Lang, string> = {
  es: '/',
  'es-ES': '/es-es/',
  en: '/en/',
  pt: '/pt/',
};

export const HTML_LANG: Record<Lang, string> = {
  es: 'es-MX',
  'es-ES': 'es-ES',
  en: 'en',
  pt: 'pt',
};

export const HREFLANG: Record<Lang, string> = {
  es: 'es-MX',
  'es-ES': 'es-ES',
  en: 'en',
  pt: 'pt',
};

export const OG_LOCALE: Record<Lang, string> = {
  es: 'es_MX',
  'es-ES': 'es_ES',
  en: 'en_US',
  pt: 'pt_BR',
};

export const LANG_LABEL: Record<Lang, string> = {
  es: 'ES',
  'es-ES': 'ES-ES',
  en: 'EN',
  pt: 'PT',
};
