// src/feature/personal/modulos/productos/dataProductos.js
// Capa Canónica Local-First de Servicios, Talleres & Ajustes Globales (50001+ · N idiomas)
import { savels, getls, removels } from '@widev/storage.js';
import { ahoraUtc, toIsoUtc, hoySlash } from '@widev/fecha.js';
import { LISTA_IDIOMAS } from '@idioma';
import { toLangMap, normalizarSeoMap, cleanUid, STORAGE_KEY_BLOGS, arrayizarBlogs, datosNegocio } from '@/negocio.js';
import { getUsuarioActivo } from '@core/servicios/firebase.js';
import serviciosSemilla, { SERVICIOS_UI, AJUSTES_SERVICIOS_SEED } from '@semillas/servicios.js';
import { leerD1, actualizarCentral, eliminarCentral } from '@core/servicios/actualizar.js';

export { SERVICIOS_UI, AJUSTES_SERVICIOS_SEED };
export const IDIOMAS_DISPONIBLES = LISTA_IDIOMAS;

export const STORAGE_KEY = 'wi_servicios';
export const STORAGE_KEY_AJUSTES = 'wi_servicios_ajustes';
export const COLECCION_SERVICIOS = 'servicios';
export const BASE_SERVICIO_ID = 50001;

export const GARANTIAS_DEFAULT = {
  es: ['Espacio seguro y 100% confidencial', 'Herramientas prácticas para tu vida diaria', 'Acompañamiento cálido basado en evidencia científica'],
  en: ['Safe and 100% confidential space', 'Practical tools for daily life', 'Compassionate evidence-based care']
};

const toMs = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const p = Date.parse(v);
  return Number.isFinite(p) ? p : 0;
};

const toMap = (val, enKey, defEs = '', defEn = '', obj = {}) =>
  toLangMap(val, defEs, defEn, obj?.[enKey] || '');

const toListMap = (raw, rawEn, defEs = [], defEn = []) => {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
      if (Array.isArray(v)) out[k] = v;
    }
    if (!out.es?.length && defEs.length) out.es = defEs;
    if (!out.en?.length) out.en = Array.isArray(rawEn) && rawEn.length ? rawEn : (defEn.length ? defEn : out.es || []);
    return out;
  }
  const es = Array.isArray(raw) && raw.length ? raw : defEs;
  const en = Array.isArray(rawEn) && rawEn.length ? rawEn : (defEn.length ? defEn : es);
  return { es, en };
};

const toObjArrayMap = (raw) => {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
      if (Array.isArray(v)) out[k] = v;
    }
    if (!out.es) out.es = [];
    if (!out.en) out.en = out.es;
    return out;
  }
  const arr = Array.isArray(raw) ? raw : [];
  return { es: arr, en: arr };
};

export const esServicioPublicado = (s) =>
  Boolean(s) && (s.estado ? s.estado === 'publicado' : s.activo !== false);

export function generarSlug(texto = '') {
  return String(texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

export function generarSiguienteServicioId(lista = []) {
  const arr = Array.isArray(lista) && lista.length ? lista : obtenerProductosLocal();
  const max = arr.reduce((m, s) => {
    const cands = [s?.servicioId, ...Object.values(s?.servicioIds || {})];
    for (const c of cands) {
      const n = parseInt(String(c || ''), 10);
      if (!isNaN(n) && n >= BASE_SERVICIO_ID && n > m) m = n;
    }
    return m;
  }, BASE_SERVICIO_ID - 1);
  return String(max + 1);
}

/** Valida unicidad del slug contra otros servicios Y contra todos los artículos del blog. */
export function validarSlugServicio(rawSlug = '', actualIdOrSlug = '', listaServicios = null) {
  const slug = generarSlug(rawSlug);
  if (!slug || slug.length < 2) {
    return { disponible: false, slug, mensaje: 'Ingresa un slug válido (mín. 2 caracteres).' };
  }

  const servicios = Array.isArray(listaServicios) ? listaServicios : obtenerProductosLocal();
  const claveActual = String(actualIdOrSlug || '').trim();
  const hitServicio = servicios.find((s) =>
    s.slug === slug &&
    s.id !== claveActual &&
    s.uid !== claveActual &&
    s.servicioId !== claveActual &&
    !Object.values(s.servicioIds || {}).includes(claveActual)
  );
  if (hitServicio) {
    return {
      disponible: false,
      slug,
      colision: 'servicio',
      mensaje: `Ya existe un servicio con "/${slug}" (#${hitServicio.servicioId || hitServicio.id}).`
    };
  }

  let blogs = [];
  try {
    blogs = arrayizarBlogs(getls(STORAGE_KEY_BLOGS)) || [];
    if (!blogs.length && Array.isArray(datosNegocio?.blogs)) blogs = datosNegocio.blogs;
  } catch {}

  const hitBlog = blogs.find((b) => String(b?.slug || '').trim().toLowerCase() === slug);
  if (hitBlog) {
    return {
      disponible: false,
      slug,
      colision: 'blog',
      mensaje: `Colisión con artículo de blog [${(hitBlog.lang || 'es').toUpperCase()}]: "${hitBlog.titulo || hitBlog.slug}".`
    };
  }

  return { disponible: true, slug, mensaje: `Disponible: /${slug}/` };
}

/**
 * Normaliza un servicio/taller al contrato completo multilingüe ({ es, en, ... }).
 */
const findSeedMatch = (p = {}) => {
  if (!Array.isArray(serviciosSemilla) || !serviciosSemilla.length) return null;
  const slug = String(p.slug || p.id || '').trim();
  const sId = String(p.servicioId || '').trim();
  return serviciosSemilla.find((s) =>
    (s.slug && s.slug === slug) ||
    (sId && (s.servicioId === sId || Object.values(s.servicioIds || {}).includes(sId)))
  ) || null;
};

/** Enriquece solo campos vacíos desde semilla sin sobrescribir cambios reales guardados en D1. */
function enriquecerConSemillaSiFalta(prod = {}) {
  const seed = findSeedMatch(prod);
  if (!seed) return prod;
  const hasRich = Boolean(
    prod.tituloLargo?.es &&
    prod.sobreExperiencia?.es?.length &&
    prod.proceso?.es?.length &&
    prod.faqs?.es?.length &&
    prod.galeria?.length
  );
  if (hasRich) return prod;
  return {
    ...seed,
    ...prod,
    tituloLargo: prod.tituloLargo?.es ? prod.tituloLargo : seed.tituloLargo,
    badgeIzq: prod.badgeIzq?.es ? prod.badgeIzq : seed.badgeIzq,
    badgeDer: prod.badgeDer?.es ? prod.badgeDer : seed.badgeDer,
    galeria: prod.galeria?.length ? prod.galeria : seed.galeria,
    horarios: prod.horarios?.length ? prod.horarios : seed.horarios,
    paquetes: prod.paquetes?.length ? prod.paquetes : seed.paquetes,
    sobreExperiencia: prod.sobreExperiencia?.es?.length ? prod.sobreExperiencia : seed.sobreExperiencia,
    proceso: prod.proceso?.es?.length ? prod.proceso : seed.proceso,
    noIncluye: prod.noIncluye?.es?.length ? prod.noIncluye : seed.noIncluye,
    faqs: prod.faqs?.es?.length ? prod.faqs : seed.faqs,
    seo: prod.seo?.es?.titulo ? prod.seo : seed.seo
  };
}

export function normalizarProducto(p = {}) {
  const prod = enriquecerConSemillaSiFalta(p && typeof p === 'object' ? p : {});
  const nombreMap = toMap(prod.nombre, 'nombreEn', '', '', prod);
  const slug = String(
    prod.slug ||
    (!/^[0-9a-f]{8}-/i.test(String(prod.id || '')) && prod.id ? prod.id : generarSlug(nombreMap.es || 'servicio')) ||
    `srv-${Date.now()}`
  );
  const tipo = (prod.tipo === 'taller' || prod.tipo === 'asesoria' || prod.tipoCategoria === 'taller') ? 'taller' : 'psicologia';
  const estado = (prod.estado === 'borrador' || prod.estado === 'pausado' || prod.activo === false) ? 'borrador' : 'publicado';

  const garantias = toListMap(prod.garantias, prod.garantiasEn, GARANTIAS_DEFAULT.es, GARANTIAS_DEFAULT.en);
  const precioPEN = Number(prod.precioPEN ?? prod.precio ?? 85);
  const uid = prod.uid || (/^[0-9a-f]{8}-/i.test(String(prod.id || '')) ? prod.id : '');
  const servicioId = String(prod.servicioId || prod.servicioIds?.es || '').trim();
  const servicioIds = (prod.servicioIds && typeof prod.servicioIds === 'object')
    ? { ...prod.servicioIds }
    : (servicioId ? { es: servicioId } : {});
  const servicioLang = String(prod.servicioLang || prod.langId || `srv_${slug}`);
  const userId = cleanUid(prod.userId);

  const imagen = String(prod.imagen || '/imgwii/servicios/psicoterapia-individual.webp');
  const rawGaleria = Array.isArray(prod.galeria) ? prod.galeria : [];
  const galeria = rawGaleria
    .filter((g) => g && (typeof g === 'string' ? g.trim() : g.src?.trim()))
    .map((g) => typeof g === 'string'
      ? { src: g.trim(), alt: nombreMap.es || slug }
      : { src: String(g.src).trim(), alt: String(g.alt || nombreMap.es || slug) });

  const horarios = (Array.isArray(prod.horarios) ? prod.horarios : [])
    .map((h) => String(h || '').trim())
    .filter(Boolean);

  const rawPacks = Array.isArray(prod.paquetes) ? prod.paquetes.filter((pk) => pk && typeof pk === 'object') : [];
  const soloUnitario = rawPacks.length <= 1;
  const paquetes = rawPacks.map((pk, idx) => ({
    id: String(pk.id || `pack-${idx + 1}`),
    label: typeof pk.label === 'object' ? pk.label : { es: String(pk.label || ''), en: String(pk.label || '') },
    sesiones: Math.max(1, Number(pk.sesiones || 1)),
    precioPEN: (soloUnitario && Number(pk.sesiones || 1) === 1) ? precioPEN : Math.max(0, Number(pk.precioPEN ?? precioPEN))
  }));

  return {
    id: slug,
    ...(uid ? { uid } : {}),
    ...(prod.uuids ? { uuids: prod.uuids } : {}),
    servicioId,
    ...(Object.keys(servicioIds).length ? { servicioIds } : {}),
    slug,
    servicioLang,
    orden: Number(prod.orden ?? 1),
    pin: Boolean(prod.pin),
    estado,
    tipo,
    precioPEN,
    nombre: nombreMap,
    tituloLargo: toMap(prod.tituloLargo, 'tituloLargoEn', '', '', prod),
    descripcion: toMap(prod.descripcion, 'descripcionEn', '', '', prod),
    duracion: toMap(prod.duracion, 'duracionEn', '45 - 60 min', '45 - 60 mins', prod),
    enfoque: toMap(prod.enfoque, 'enfoqueEn', 'Cognitivo Conductual / ACT', 'Cognitive Behavioral / ACT', prod),
    publico: toMap(prod.publico, 'publicoEn', 'Adolescentes y Adultos', 'Teens and Adults', prod),
    modalidad: toMap(prod.modalidad, 'modalidadEn', 'Presencial y Online', 'In-Person & Online', prod),
    badge: toMap(prod.badge, 'badgeEn', prod.pin ? 'Más Solicitado' : 'Servicio', prod.pin ? 'Most Requested' : 'Service', prod),
    badgeIzq: toMap(prod.badgeIzq, 'badgeIzqEn', '', '', prod),
    badgeDer: toMap(prod.badgeDer, 'badgeDerEn', '', '', prod),
    tagClase: String(prod.tagClase || 'badge-serenidad'),
    badgeIcon: String(prod.badgeIcon || 'fa-solid fa-star'),
    garantias,
    sobreExperiencia: toListMap(prod.sobreExperiencia, null, [], []),
    proceso: toObjArrayMap(prod.proceso),
    noIncluye: toListMap(prod.noIncluye, null, [], []),
    faqs: toObjArrayMap(prod.faqs),
    seo: normalizarSeoMap(prod.seo),
    imagen,
    galeria,
    horarios,
    paquetes,
    rating: Number(prod.rating ?? 5.0),
    resenasQ: Number(prod.resenasQ ?? 0),
    publicado: String(prod.publicado || hoySlash()).replace(/-/g, '/'),
    userId,
    creado: prod.creado ? toIsoUtc(prod.creado) : ahoraUtc(),
    actualizado: prod.actualizado ? toIsoUtc(prod.actualizado) : ahoraUtc()
  };
}

export function aplanarProducto(prod, idioma = 'es') {
  if (!prod) return null;
  const p = normalizarProducto(prod);
  const lang = String(idioma || 'es').toLowerCase();
  const pick = (m, fb = '') => m?.[lang] || m?.es || fb;
  const pickArr = (m) => (Array.isArray(m?.[lang]) && m[lang].length ? m[lang] : (m?.es || []));
  const seoRaw = p.seo?.[lang] || p.seo?.es || {};

  return {
    ...p,
    nombre: pick(p.nombre),
    tituloLargo: pick(p.tituloLargo) || pick(p.nombre),
    descripcion: pick(p.descripcion),
    duracion: pick(p.duracion),
    enfoque: pick(p.enfoque),
    publico: pick(p.publico),
    modalidad: pick(p.modalidad),
    badge: pick(p.badge),
    badgeIzq: pick(p.badgeIzq),
    badgeDer: pick(p.badgeDer),
    garantias: pickArr(p.garantias),
    sobreExperiencia: pickArr(p.sobreExperiencia),
    proceso: pickArr(p.proceso),
    noIncluye: pickArr(p.noIncluye),
    faqs: pickArr(p.faqs),
    seo: {
      titulo: seoRaw.titulo || pick(p.tituloLargo) || pick(p.nombre),
      descripcion: seoRaw.descripcion || pick(p.descripcion),
      keywords: seoRaw.keywords || ''
    },
    paquetes: (p.paquetes || []).map((pk) => ({
      ...pk,
      label: typeof pk.label === 'object' ? (pk.label[lang] || pk.label.es || '') : String(pk.label || '')
    }))
  };
}

let _memoriaProductos = null;

export function obtenerProductosLocal() {
  if (_memoriaProductos?.length) {
    return [..._memoriaProductos].sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));
  }
  try {
    const local = getls(STORAGE_KEY);
    if (Array.isArray(local) && local.length > 0) {
      _memoriaProductos = local.map(normalizarProducto).sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));
      savels(STORAGE_KEY, _memoriaProductos);
      return _memoriaProductos;
    }
  } catch {}

  const semillas = (Array.isArray(serviciosSemilla) ? serviciosSemilla : [])
    .map(normalizarProducto)
    .sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));
  _memoriaProductos = semillas;
  try { savels(STORAGE_KEY, semillas); } catch {}
  return _memoriaProductos;
}

export function guardarProductosLocal(lista = []) {
  const normalizados = (Array.isArray(lista) ? [...lista] : [])
    .map(normalizarProducto)
    .sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));
  _memoriaProductos = normalizados;
  savels(STORAGE_KEY, normalizados);
  removels('wi_sync_bootstrap_ts', 'wi_sync_servicios_ts', 'wi_sync_prods_ts');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:servicios-actualizado', { detail: normalizados }));
  }
  return normalizados;
}

if (typeof window !== 'undefined') {
  window.addEventListener('wi:servicios-actualizado', (e) => {
    if (Array.isArray(e.detail) && e.detail.length > 0) {
      _memoriaProductos = e.detail.map(normalizarProducto).sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));
    }
  });
}

export async function sincronizarServiciosD1(opciones = {}) {
  try {
    if (opciones.forzarSemilla) {
      const sembrados = await resembrarServiciosDesdeSemilla();
      return { ok: true, origen: 'semilla_resembrada', datos: sembrados };
    }

    const rawItems = (await leerD1('servicios')) || [];
    if (!rawItems.length) {
      const sembrados = await resembrarServiciosDesdeSemilla();
      return { ok: true, origen: 'd1_autosembrado', datos: sembrados };
    }

    const locales = obtenerProductosLocal();
    const remotos = rawItems.map(normalizarProducto);
    const mapa = new Map(remotos.map((r) => [r.id, r]));

    locales.forEach((l) => {
      const r = mapa.get(l.id);
      if (!r) return;
      if (toMs(l.actualizado) > toMs(r.actualizado)) {
        mapa.set(l.id, {
          ...r,
          ...l,
          uid: r.uid || l.uid,
          uuids: r.uuids || l.uuids,
          servicioId: r.servicioId || l.servicioId,
          servicioIds: r.servicioIds || l.servicioIds,
          servicioLang: r.servicioLang || l.servicioLang
        });
      }
    });

    const fusionados = Array.from(mapa.values())
      .map(normalizarProducto)
      .sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));

    guardarProductosLocal(fusionados);
    return { ok: true, origen: 'd1', datos: fusionados };
  } catch (err) {
    return { ok: false, error: err?.message, datos: obtenerProductosLocal() };
  }
}

export async function resembrarServiciosDesdeSemilla() {
  const semillas = (Array.isArray(serviciosSemilla) ? serviciosSemilla : []).map(normalizarProducto);
  _memoriaProductos = [...semillas];
  await actualizarCentral({
    modulo: 'servicios',
    coleccion: COLECCION_SERVICIOS,
    storageKey: STORAGE_KEY,
    evento: 'wi:servicios-actualizado',
    items: semillas,
    listaStorage: semillas,
    redeploy: true,
    forzarWrite: true,
    mensajeExito: 'Catálogo semilla restaurado y sincronizado en D1 (50001+).'
  });
  return semillas;
}

export async function guardarServicioD1(productoRaw = {}, { background = false } = {}) {
  const activeUser = getUsuarioActivo();
  const actuales = [...obtenerProductosLocal()];
  let nextNum = Number(generarSiguienteServicioId(actuales));
  const servicioIds = { ...(productoRaw.servicioIds || {}) };
  if (!servicioIds.es) servicioIds.es = String(productoRaw.servicioId || nextNum++);
  for (const { code } of IDIOMAS_DISPONIBLES) {
    if (!servicioIds[code]) servicioIds[code] = String(nextNum++);
  }
  const base = normalizarProducto({
    ...productoRaw,
    servicioId: servicioIds.es,
    servicioIds
  });

  const prodFinal = {
    ...base,
    userId: base.userId || cleanUid(activeUser?.userId),
    publicado: base.publicado || hoySlash(),
    creado: base.creado || ahoraUtc(),
    actualizado: ahoraUtc()
  };

  const matchServicio = (p) =>
    (prodFinal.uid && (p.uid === prodFinal.uid || Object.values(p.uuids || {}).includes(prodFinal.uid))) ||
    (prodFinal.servicioLang && p.servicioLang === prodFinal.servicioLang) ||
    (prodFinal.servicioId && p.servicioId === prodFinal.servicioId) ||
    p.id === prodFinal.id ||
    p.slug === prodFinal.slug;

  const idx = actuales.findIndex(matchServicio);
  if (idx >= 0) actuales[idx] = prodFinal;
  else actuales.push(prodFinal);

  actuales.sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));
  _memoriaProductos = [...actuales];
  removels('wi_sync_bootstrap_ts', 'wi_sync_servicios_ts', 'wi_sync_prods_ts');

  const res = await actualizarCentral({
    modulo: 'servicios',
    coleccion: COLECCION_SERVICIOS,
    docId: prodFinal.id,
    storageKey: STORAGE_KEY,
    evento: 'wi:servicios-actualizado',
    datos: prodFinal,
    listaStorage: actuales,
    redeploy: true,
    forzarWrite: true,
    enSegundoPlano: background,
    onSync: (datoSrv) => {
      if (!datoSrv) return;
      const normSrv = normalizarProducto(datoSrv);
      const lista = [...(_memoriaProductos || obtenerProductosLocal())];
      const pos = lista.findIndex((p) =>
        (normSrv.uid && p.uid === normSrv.uid) ||
        (normSrv.servicioLang && p.servicioLang === normSrv.servicioLang) ||
        p.id === normSrv.id
      );
      if (pos >= 0) lista[pos] = normSrv;
      else lista.push(normSrv);
      lista.sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));
      _memoriaProductos = lista;
      savels(STORAGE_KEY, lista);
    },
    mensajeExito: `Servicio "${prodFinal.nombre.es || prodFinal.id}" guardado en Cloudflare D1`
  });

  return res?.datos ? normalizarProducto(res.datos) : prodFinal;
}

export async function cambiarEstadoServicioD1(id, nuevoEstado, { background = true } = {}) {
  const lista = obtenerProductosLocal();
  const item = lista.find((p) => p.id === id);
  if (!item) return null;
  item.estado = (nuevoEstado === 'borrador' || nuevoEstado === 'pausado') ? 'borrador' : 'publicado';
  return guardarServicioD1(item, { background });
}

export async function eliminarServicioD1(id) {
  const lista = obtenerProductosLocal().filter((p) => p.id !== id);
  _memoriaProductos = lista;
  await eliminarCentral({
    modulo: 'servicios',
    coleccion: COLECCION_SERVICIOS,
    docId: id,
    storageKey: STORAGE_KEY,
    evento: 'wi:servicios-actualizado',
    listaActualizada: lista,
    listaStorage: lista,
    redeploy: true,
    mensajeExito: 'Servicio eliminado del catálogo'
  });
  return true;
}

/* ── AJUSTES GLOBALES DE SERVICIOS (Single Source of Truth · negocio.serviciosAjustes) ── */
export function normalizarAjustesServicios(raw = {}) {
  const aj = raw && typeof raw === 'object' ? raw : {};
  const seed = AJUSTES_SERVICIOS_SEED || {};
  const idiomas = {};
  const codes = new Set(['es', 'en', ...LISTA_IDIOMAS.map((l) => l.code), ...Object.keys(aj.idiomas || {})]);
  for (const code of codes) {
    const o = aj.idiomas?.[code] || {};
    const s = seed.idiomas?.[code] || seed.idiomas?.es || {};
    const rawAgendar = o.btnAgendar === 'Agendar Cita Online' ? 'Agendar' : (o.btnAgendar === 'Book Online' ? 'Book' : o.btnAgendar);
    idiomas[code] = {
      btnVerDetalle: o.btnVerDetalle || s.btnVerDetalle || 'Ver detalle',
      btnAgendar: rawAgendar || s.btnAgendar || (code === 'en' ? 'Book' : 'Agendar'),
      btnWhatsapp: o.btnWhatsapp || s.btnWhatsapp || 'Consultar por WhatsApp',
      waPlantillaCard: o.waPlantillaCard || s.waPlantillaCard || '',
      waPlantillaDetalle: o.waPlantillaDetalle || s.waPlantillaDetalle || '',
      notaEtica: o.notaEtica || s.notaEtica || '',
      garantias: Array.isArray(o.garantias) && o.garantias.length ? o.garantias : (s.garantias || [])
    };
  }
  return {
    whatsappOverride: String(aj.whatsappOverride ?? seed.whatsappOverride ?? '').replace(/\D/g, ''),
    horariosDefecto: Array.isArray(aj.horariosDefecto) && aj.horariosDefecto.length ? aj.horariosDefecto : (seed.horariosDefecto || []),
    mostrarVerDetalle: aj.mostrarVerDetalle ?? seed.mostrarVerDetalle ?? true,
    mostrarAgendarDirecto: aj.mostrarAgendarDirecto ?? seed.mostrarAgendarDirecto ?? true,
    idiomas
  };
}

export function obtenerAjustesServiciosLocal() {
  try {
    const localAj = getls(STORAGE_KEY_AJUSTES);
    if (localAj && typeof localAj === 'object') return normalizarAjustesServicios(localAj);
    const localNeg = getls('wi_negocio');
    if (localNeg?.serviciosAjustes) return normalizarAjustesServicios(localNeg.serviciosAjustes);
  } catch {}
  return normalizarAjustesServicios(datosNegocio?.serviciosAjustes || AJUSTES_SERVICIOS_SEED);
}

export function guardarAjustesServiciosLocal(ajustes = {}) {
  const norm = normalizarAjustesServicios(ajustes);
  try { savels(STORAGE_KEY_AJUSTES, norm); } catch {}
  return norm;
}

export async function guardarAjustesServiciosCentral(ajustes = {}) {
  const norm = normalizarAjustesServicios(ajustes);
  const res = await actualizarCentral({
    modulo: 'servicios-ajustes',
    coleccion: 'servicios-ajustes',
    docId: 'principal',
    storageKey: STORAGE_KEY_AJUSTES,
    evento: 'wi:servicios-ajustes-actualizado',
    datos: norm,
    redeploy: true,
    forzarWrite: true,
    mensajeExito: 'Ajustes globales del catálogo guardados en D1.'
  });
  return res?.datos ? normalizarAjustesServicios(res.datos) : norm;
}

export function construirUrlWhatsAppServicio({
  servicio = '',
  precioTxt = '',
  modalidad = 'Online (Google Meet)',
  opcion = '1 Sesión',
  sesiones = 1,
  totalTxt = '',
  esDetalle = false,
  lang = 'es',
  ajustes = null,
  telefono = ''
} = {}) {
  const aj = normalizarAjustesServicios(ajustes || obtenerAjustesServiciosLocal());
  const tplMap = aj.idiomas?.[lang] || aj.idiomas?.es || {};
  const tpl = esDetalle
    ? (tplMap.waPlantillaDetalle || 'Hola Lic. Sofía, quiero agendar "{servicio}" | {modalidad} | {opcion} | Ref: {total}')
    : (tplMap.waPlantillaCard || 'Hola Lic. Sofía, deseo consultar sobre "{servicio}" ({precio}).');

  const msg = String(tpl)
    .replace(/\{servicio\}/g, servicio)
    .replace(/\{precio\}/g, precioTxt || totalTxt)
    .replace(/\{modalidad\}/g, modalidad)
    .replace(/\{opcion\}/g, opcion)
    .replace(/\{sesiones\}/g, String(sesiones))
    .replace(/\{total\}/g, totalTxt || precioTxt);

  const telLimpio = (aj.whatsappOverride || telefono || datosNegocio?.contacto?.celular || '51960332958').replace(/\D/g, '') || '51960332958';
  return `https://wa.me/${telLimpio}?text=${encodeURIComponent(msg)}`;
}

export default {
  STORAGE_KEY,
  STORAGE_KEY_AJUSTES,
  COLECCION_SERVICIOS,
  BASE_SERVICIO_ID,
  SERVICIOS_UI,
  AJUSTES_SERVICIOS_SEED,
  IDIOMAS_DISPONIBLES,
  esServicioPublicado,
  generarSlug,
  generarSiguienteServicioId,
  validarSlugServicio,
  obtenerProductosLocal,
  guardarProductosLocal,
  sincronizarServiciosD1,
  resembrarServiciosDesdeSemilla,
  guardarServicioD1,
  cambiarEstadoServicioD1,
  eliminarServicioD1,
  normalizarProducto,
  aplanarProducto,
  obtenerAjustesServiciosLocal,
  guardarAjustesServiciosLocal,
  guardarAjustesServiciosCentral,
  construirUrlWhatsAppServicio
};
