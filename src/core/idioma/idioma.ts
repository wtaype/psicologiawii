// src/core/idioma/idioma.ts
// 🌐 Motor único de internacionalización (@idioma) estilo tourswii-web — carga bajo demanda, escalable a N idiomas.

const coreLocalesGlob = import.meta.glob<Record<string, any>>('./*.json', {
  eager: true,
  import: 'default'
});

export interface IdiomaMeta {
  code: string;
  label: string;
  nombre: string;
  ogLocale: string;
  htmlLang: string;
  banderaSvg: string;
}

export const IDIOMAS = {
  es: {
    code: 'es',
    label: 'ES',
    nombre: 'Español',
    ogLocale: 'es_PE',
    htmlLang: 'es-PE',
    banderaSvg: '<svg width="18" height="13" viewBox="0 0 640 480" aria-hidden="true"><path fill="#c60b1e" d="M0 0h640v480H0z"/><path fill="#ffc400" d="M0 120h640v240H0z"/></svg>'
  },
  en: {
    code: 'en',
    label: 'EN',
    nombre: 'English',
    ogLocale: 'en_US',
    htmlLang: 'en-US',
    banderaSvg: '<svg width="18" height="13" viewBox="0 0 640 480" aria-hidden="true"><path fill="#bd3d44" d="M0 0h640v480H0z"/><path stroke="#fff" stroke-width="37" d="M0 55.4h640M0 129.2h640M0 203h640M0 277h640M0 350.8h640M0 424.6h640"/><path fill="#192f5d" d="M0 0h260v221.5H0z"/></svg>'
  }
} as const satisfies Record<string, IdiomaMeta>;

export type Idioma = keyof typeof IDIOMAS | (string & {});

export const DEFAULT_LANG = 'es';
export const langPrincipal = DEFAULT_LANG;
export const LISTA_IDIOMAS = Object.values(IDIOMAS) as IdiomaMeta[];

const LANG_CODES = Object.keys(IDIOMAS).filter((k) => k !== DEFAULT_LANG);
const PREFIX_RE = LANG_CODES.length
  ? new RegExp(`^\\/(${LANG_CODES.join('|')})(?=\\/|$)`, 'i')
  : null;

/**
 * Retorna la metadata completa de cualquier idioma registrado, con fallback al idioma principal.
 */
export function getIdiomaMeta(lang: string = DEFAULT_LANG): IdiomaMeta {
  const codigo = String(lang || DEFAULT_LANG).split('-')[0].toLowerCase();
  return (IDIOMAS as Record<string, IdiomaMeta>)[codigo] || IDIOMAS[DEFAULT_LANG];
}

function normalizarLocales(locales: Record<string, any> = {}): Record<string, any> {
  const mapa: Record<string, any> = {};
  for (const [clave, valor] of Object.entries(locales || {})) {
    const lang = clave.split('/').pop()?.replace(/\.json$/i, '').toLowerCase();
    if (lang && valor && typeof valor === 'object') {
      mapa[lang] = valor?.default || valor;
    }
  }
  return mapa;
}

const localesCore = normalizarLocales(coreLocalesGlob);

function esObjetoPlano(val: unknown): val is Record<string, any> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function fusionarDiccionarios(base: Record<string, any> = {}, override: Record<string, any> = {}): Record<string, any> {
  const resultado: Record<string, any> = { ...base };
  for (const [k, v] of Object.entries(override || {})) {
    if (v === undefined) continue;
    resultado[k] = esObjetoPlano(v) && esObjetoPlano(resultado[k])
      ? fusionarDiccionarios(resultado[k], v)
      : v;
  }
  return resultado;
}

/**
 * Resuelve cualquier valor multi-idioma `{ es, en, ... }` o string directo sin ternarios binarios.
 */
export function resolverTextoLang(val: any, lang: string = DEFAULT_LANG, fallback: string = ''): string {
  if (val === undefined || val === null) return fallback;
  if (typeof val !== 'object' || Array.isArray(val)) return String(val || fallback);
  const codigo = String(lang || DEFAULT_LANG).split('-')[0].toLowerCase();
  const resolved = val[codigo] ?? val[DEFAULT_LANG] ?? val.en ?? Object.values(val).find(Boolean);
  return resolved ? String(resolved) : fallback;
}

/**
 * Detecta el código de idioma desde el pathname (`/en/...` -> `'en'`, `/` -> `'es'`).
 */
export function getIdioma(pathname: string = '/'): Idioma {
  if (!PREFIX_RE) return DEFAULT_LANG;
  const match = String(pathname || '/').match(PREFIX_RE);
  const code = match?.[1]?.toLowerCase() || '';
  return code && code in IDIOMAS ? code : DEFAULT_LANG;
}

/**
 * Elimina el prefijo de idioma activo de un pathname (`/en/blog` -> `/blog`).
 */
export function limpiarPrefijoIdioma(pathname: string = '/'): string {
  const clean = String(pathname || '/').startsWith('/') ? String(pathname || '/') : `/${pathname}`;
  const stripped = PREFIX_RE ? clean.replace(PREFIX_RE, '') : clean;
  return stripped.replace(/\/+$/, '') || '/';
}

/**
 * Genera la ruta canónica según idioma (`buildRuta('/blog', 'en') -> '/en/blog'`).
 */
export function buildRuta(ruta: string = '/', lang: string = DEFAULT_LANG): string {
  const base = limpiarPrefijoIdioma(ruta.startsWith('/') ? ruta : `/${ruta}`);
  const codigo = String(lang || DEFAULT_LANG).split('-')[0].toLowerCase();
  if (!codigo || codigo === DEFAULT_LANG || !(codigo in IDIOMAS)) {
    return base;
  }
  return base === '/' ? `/${codigo}` : `/${codigo}${base}`;
}

/**
 * Convierte cualquier URL actual al idioma destino manteniendo la misma página.
 */
export function resolverRutaIdioma(pathname: string = '/', targetLang: string = DEFAULT_LANG): string {
  return buildRuta(limpiarPrefijoIdioma(pathname), targetLang);
}

/**
 * Detecta el idioma activo en cliente (URL -> `<html lang>` -> DEFAULT_LANG).
 */
export function getIdiomaActivo(): Idioma {
  if (typeof window === 'undefined') return DEFAULT_LANG;
  const desdeUrl = getIdioma(window.location?.pathname || '/');
  if (desdeUrl !== DEFAULT_LANG) return desdeUrl;
  const htmlLang = document?.documentElement?.lang?.split('-')[0]?.toLowerCase() || '';
  return htmlLang && htmlLang in IDIOMAS ? htmlLang : DEFAULT_LANG;
}

/**
 * Retorna los textos transversales del Core (`topbar`, `nav`, `footer`, `whatsapp`, `breadcrumbs`, `sistema`).
 */
export function getCoreLang(lang: string = DEFAULT_LANG) {
  const base = localesCore[DEFAULT_LANG] || {};
  const codigo = String(lang || DEFAULT_LANG).split('-')[0]?.toLowerCase() || DEFAULT_LANG;
  if (codigo === DEFAULT_LANG || !localesCore[codigo]) return base;
  return fusionarDiccionarios(base, localesCore[codigo]);
}

/**
 * Resuelve el diccionario local de cualquier feature o sección (`import.meta.glob` o `{ es, en }`).
 */
export function getFeatureLang<T = any>(
  locales: Record<string, any> = {},
  lang: string = DEFAULT_LANG,
  parentLocales: Record<string, any> = {}
): T {
  const padre = normalizarLocales(parentLocales);
  const hijo = normalizarLocales(locales);
  const codigo = String(lang || DEFAULT_LANG).split('-')[0]?.toLowerCase() || DEFAULT_LANG;

  const base = fusionarDiccionarios(padre[DEFAULT_LANG] || {}, hijo[DEFAULT_LANG] || {});
  if (codigo === DEFAULT_LANG) return base as T;

  const objetivo = fusionarDiccionarios(padre[codigo] || {}, hijo[codigo] || {});
  return fusionarDiccionarios(base, objetivo) as T;
}

export const getI18n = getCoreLang;
export const useTraduccion = getCoreLang;
