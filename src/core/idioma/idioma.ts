// src/core/idioma/idioma.ts
// Motor único de internacionalización (@idioma) — carga 100% bajo demanda estilo tourswii-web.
// Escalable a N idiomas sin tocar código: solo agrega {lang}.json en core/idioma y en cada sección.

const coreLocalesGlob = import.meta.glob<Record<string, any>>('./*.json', {
  eager: true,
  import: 'default'
});

export type Idioma = string;

export const IDIOMAS: Record<string, { nombre: string; code: string }> = {
  es: { nombre: 'Español', code: 'es' },
  en: { nombre: 'English', code: 'en' }
};

export const DEFAULT_LANG = 'es';
export const langPrincipal = DEFAULT_LANG;
export const LISTA_IDIOMAS = Object.keys(IDIOMAS);

/**
 * Normaliza un mapa de locales proveniente de `import.meta.glob('./idioma/*.json')`
 * o de un objeto directo `{ es, en }`.
 */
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

/**
 * Combina dos diccionarios recursivamente sin mutar los originales.
 */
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
 * Detecta el código de idioma desde el pathname de la URL (`/en/...` -> `'en'`, `/` -> `'es'`).
 */
export function getIdioma(pathname: string = '/'): Idioma {
  const seg = (pathname || '/').split('/').filter(Boolean)[0]?.toLowerCase() || '';
  return IDIOMAS[seg] ? seg : DEFAULT_LANG;
}

/**
 * Elimina el prefijo de idioma activo de un pathname (`/en/blog` -> `/blog`).
 */
export function limpiarPrefijoIdioma(pathname: string = '/'): string {
  const limpia = (pathname || '/').replace(/\/+$/, '') || '/';
  const partes = limpia.split('/').filter(Boolean);
  if (partes.length > 0 && IDIOMAS[partes[0].toLowerCase()]) {
    const resto = partes.slice(1).join('/');
    return resto ? `/${resto}` : '/';
  }
  return limpia;
}

/**
 * Genera la ruta canónica según el idioma actual.
 * Admite N idiomas con fallback al idioma por defecto ('es').
 * Ejemplos: buildRuta('/', 'en') -> '/en', buildRuta('/blog', 'en') -> '/en/blog'
 */
export function buildRuta(ruta: string = '/', lang: string = DEFAULT_LANG): string {
  const base = limpiarPrefijoIdioma(ruta.startsWith('/') ? ruta : `/${ruta}`);
  const codigo = lang?.toLowerCase();
  if (!codigo || codigo === DEFAULT_LANG || !IDIOMAS[codigo]) {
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
 * En SSR devuelve DEFAULT_LANG.
 */
export function getIdiomaActivo(): Idioma {
  if (typeof window === 'undefined') return DEFAULT_LANG;
  const desdeUrl = getIdioma(window.location?.pathname || '/');
  if (desdeUrl !== DEFAULT_LANG) return desdeUrl;
  const htmlLang = document?.documentElement?.lang?.split('-')[0]?.toLowerCase() || '';
  return IDIOMAS[htmlLang] ? htmlLang : DEFAULT_LANG;
}

/**
 * Retorna exclusivamente los textos transversales del Core (`topbar`, `nav`, `footer`, `sistema`).
 * Cero acoplamiento con features: cada sección carga su propio diccionario bajo demanda.
 */
export function getCoreLang(lang: string = DEFAULT_LANG) {
  const base = localesCore[DEFAULT_LANG] || {};
  const codigo = lang?.split('-')[0]?.toLowerCase() || DEFAULT_LANG;
  if (codigo === DEFAULT_LANG || !localesCore[codigo]) return base;
  return fusionarDiccionarios(base, localesCore[codigo]);
}

/**
 * Resuelve el diccionario local de cualquier feature o sección (aceptando `import.meta.glob` o `{ es, en }`),
 * con fallback garantizado al idioma por defecto y fusión opcional con un diccionario padre (ej: `acercas`).
 */
export function getFeatureLang<T = any>(
  locales: Record<string, any> = {},
  lang: string = DEFAULT_LANG,
  parentLocales: Record<string, any> = {}
): T {
  const padre = normalizarLocales(parentLocales);
  const hijo = normalizarLocales(locales);
  const codigo = lang?.split('-')[0]?.toLowerCase() || DEFAULT_LANG;

  const base = fusionarDiccionarios(padre[DEFAULT_LANG] || {}, hijo[DEFAULT_LANG] || {});
  if (codigo === DEFAULT_LANG) return base as T;

  const objetivo = fusionarDiccionarios(padre[codigo] || {}, hijo[codigo] || {});
  return fusionarDiccionarios(base, objetivo) as T;
}

export const getI18n = getCoreLang;
export const useTraduccion = getCoreLang;
