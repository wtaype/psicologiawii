// src/core/widev/langwii.js
// langwii v2.0: Gestor genérico de idiomas (N-idiomas sin hardcodes binarios ES/EN)

const LOCALES_MAP = {
  es: 'es-PE',
  en: 'en-US',
  pt: 'pt-BR',
  fr: 'fr-FR',
  de: 'de-DE',
  it: 'it-IT',
  nl: 'nl-NL',
  ja: 'ja-JP',
  zh: 'zh-CN',
  ko: 'ko-KR'
};

const normCode = (raw = '') => String(raw || '').split('-')[0].trim().toLowerCase();

export const langwii = {
  get(l = '') {
    if (l && typeof l === 'object' && 'currentLocale' in l) l = l.currentLocale;
    if (l && typeof l === 'string') return normCode(l) || 'es';
    if (typeof window !== 'undefined' && window.__l) return normCode(window.__l) || 'es';
    if (typeof document !== 'undefined' && document.documentElement.lang) {
      return normCode(document.documentElement.lang) || 'es';
    }
    return 'es';
  },

  localeOf(l = '') {
    const code = this.get(l);
    return LOCALES_MAP[code] || code || 'es-PE';
  },

  nw(dict, params = {}, l = '') {
    if (!dict) return '';
    const activeLang = this.get(l);
    let str = dict[activeLang] || dict.es || dict.en || '';
    Object.entries(params).forEach(([k, v]) => {
      str = str.replace(new RegExp(`{${k}}`, 'g'), String(v));
    });
    return str;
  },

  set(l = 'es') {
    if (typeof document === 'undefined') return;
    const cleanLang = normCode(l) || 'es';
    document.documentElement.lang = cleanLang;
    return cleanLang;
  },

  n(esStr, enStr, params = {}, l = '') {
    if (typeof params === 'string' || (params && typeof params === 'object' && 'currentLocale' in params)) {
      l = params;
      params = {};
    }
    return this.nw({ es: esStr, en: enStr }, params, l);
  },

  line(esStr, enStr, params = {}, l = '') {
    return this.n(esStr, enStr, params, l);
  },

  dom(sel = '[data-es]') {
    if (typeof document === 'undefined') return;
    const code = this.get();
    document.querySelectorAll(sel).forEach((el) => {
      const txt = el.getAttribute(`data-${code}`) ?? el.getAttribute('data-es');
      if (txt !== null) el.textContent = txt;
    });
  }
};

export const getLang = () => langwii.get();
