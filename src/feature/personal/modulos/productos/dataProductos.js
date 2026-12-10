// src/feature/personal/modulos/productos/dataProductos.js
// Capa Canónica Local-First de Servicios & Talleres (Opción B limpia · 50001+ · 0 residuos legacy)
import { savels, getls, removels } from '@widev/storage.js';
import { ahoraUtc, toIsoUtc, hoySlash } from '@widev/fecha.js';
import { toLangMap, cleanUid } from '@/negocio.js';
import { getUsuarioActivo } from '@core/servicios/firebase.js';
import serviciosSemilla from '@semillas/servicios.js';
import { leerD1, actualizarCentral, eliminarCentral } from '@core/servicios/actualizar.js';

export const STORAGE_KEY = 'wi_servicios';
export const COLECCION_PRODUCTOS = 'servicios';
export const COLECCION_SERVICIOS = COLECCION_PRODUCTOS;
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

const toGarantiasMap = (gar, garEn, defEs = [], defEn = []) => {
  if (gar && typeof gar === 'object' && !Array.isArray(gar)) {
    const out = {};
    for (const [k, v] of Object.entries(gar)) {
      if (Array.isArray(v)) out[k] = v;
    }
    if (!out.es?.length && defEs.length) out.es = defEs;
    if (!out.en?.length) out.en = Array.isArray(garEn) && garEn.length ? garEn : (defEn.length ? defEn : out.es || []);
    return out;
  }
  const es = Array.isArray(gar) && gar.length ? gar : defEs;
  const en = Array.isArray(garEn) && garEn.length ? garEn : (defEn.length ? defEn : es);
  return { es, en };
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
    const n = parseInt(String(s?.servicioId || ''), 10);
    return (!isNaN(n) && n >= BASE_SERVICIO_ID && n > m) ? n : m;
  }, BASE_SERVICIO_ID - 1);
  return String(max + 1);
}

/**
 * Normaliza un servicio/taller al contrato Opción B ({ es, en } limpio sin *En ni activo ni precio duplicado)
 */
export function normalizarProducto(p = {}) {
  const prod = p && typeof p === 'object' ? p : {};
  const nombreMap = toMap(prod.nombre, 'nombreEn', '', '', prod);
  const slug = String(prod.slug || (!/^[0-9a-f]{8}-/i.test(String(prod.id || '')) && prod.id ? prod.id : generarSlug(nombreMap.es || 'servicio')) || `srv-${Date.now()}`);
  const tipo = (prod.tipo === 'taller' || prod.tipo === 'asesoria' || prod.tipoCategoria === 'taller') ? 'taller' : 'psicologia';
  const estado = (prod.estado === 'borrador' || prod.estado === 'pausado' || prod.activo === false) ? 'borrador' : 'publicado';

  const garantias = toGarantiasMap(prod.garantias, prod.garantiasEn, GARANTIAS_DEFAULT.es, GARANTIAS_DEFAULT.en);

  const precioPEN = Number(prod.precioPEN ?? prod.precio ?? 85);
  const uid = prod.uid || (/^[0-9a-f]{8}-/i.test(String(prod.id || '')) ? prod.id : '');
  const servicioId = String(prod.servicioId || '').trim();
  const langId = String(prod.langId || `srv_${slug}`);
  const userId = cleanUid(prod.userId);

  return {
    id: slug,
    ...(uid ? { uid } : {}),
    ...(prod.uuids ? { uuids: prod.uuids } : {}),
    servicioId,
    slug,
    langId,
    orden: Number(prod.orden ?? 1),
    pin: Boolean(prod.pin),
    estado,
    tipo,
    precioPEN,
    nombre: nombreMap,
    descripcion: toMap(prod.descripcion, 'descripcionEn', '', '', prod),
    duracion: toMap(prod.duracion, 'duracionEn', '45 - 60 min', '45 - 60 mins', prod),
    enfoque: toMap(prod.enfoque, 'enfoqueEn', 'Cognitivo Conductual / ACT', 'Cognitive Behavioral / ACT', prod),
    publico: toMap(prod.publico, 'publicoEn', 'Adolescentes y Adultos', 'Teens and Adults', prod),
    modalidad: toMap(prod.modalidad, 'modalidadEn', 'Presencial y Online', 'In-Person & Online', prod),
    badge: toMap(prod.badge, 'badgeEn', prod.pin ? 'Más Solicitado' : 'Servicio', prod.pin ? 'Most Requested' : 'Service', prod),
    tagClase: String(prod.tagClase || 'badge-serenidad'),
    badgeIcon: String(prod.badgeIcon || 'fa-solid fa-star'),
    garantias,
    imagen: String(prod.imagen || '/imgwii/servicios/psicoterapia-individual.webp'),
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
  return {
    ...p,
    nombre: p.nombre?.[lang] || p.nombre.es || '',
    descripcion: p.descripcion?.[lang] || p.descripcion.es || '',
    duracion: p.duracion?.[lang] || p.duracion.es || '',
    enfoque: p.enfoque?.[lang] || p.enfoque.es || '',
    publico: p.publico?.[lang] || p.publico.es || '',
    modalidad: p.modalidad?.[lang] || p.modalidad.es || '',
    badge: p.badge?.[lang] || p.badge.es || '',
    garantias: p.garantias?.[lang]?.length ? p.garantias[lang] : p.garantias.es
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

export async function sincronizarProductosFirestore(opciones = {}) {
  try {
    if (opciones.forzarSemilla) {
      const sembrados = await resembrarProductosDesdeSemilla();
      return { ok: true, origen: 'semilla_resembrada', datos: sembrados };
    }

    const rawItems = (await leerD1('servicios')) || [];
    if (!rawItems.length) {
      // Si el usuario borró las tablas en D1 Studio, Sincronizar resiembra limpio desde semilla
      const sembrados = await resembrarProductosDesdeSemilla();
      return { ok: true, origen: 'd1_autosembrado', datos: sembrados };
    }

    const locales = obtenerProductosLocal();
    const remotos = rawItems.map(normalizarProducto);
    const mapa = new Map(remotos.map((r) => [r.id, r]));

    locales.forEach((l) => {
      const r = mapa.get(l.id);
      if (!r) return;
      if (toMs(l.actualizado) > toMs(r.actualizado)) mapa.set(l.id, { ...r, ...l });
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

export async function resembrarProductosDesdeSemilla() {
  const semillas = (Array.isArray(serviciosSemilla) ? serviciosSemilla : []).map(normalizarProducto);
  _memoriaProductos = [...semillas];
  await actualizarCentral({
    modulo: 'servicios',
    coleccion: COLECCION_PRODUCTOS,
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

export const resembrarServiciosDesdeSemilla = resembrarProductosDesdeSemilla;

export async function guardarProductoFirestore(productoRaw = {}) {
  const activeUser = getUsuarioActivo();
  const actuales = [...obtenerProductosLocal()];
  const base = normalizarProducto({
    ...productoRaw,
    servicioId: productoRaw.servicioId || generarSiguienteServicioId(actuales)
  });

  const prodFinal = {
    ...base,
    userId: base.userId || cleanUid(activeUser?.userId),
    publicado: base.publicado || hoySlash(),
    creado: base.creado || ahoraUtc(),
    actualizado: ahoraUtc()
  };

  const idx = actuales.findIndex((p) => p.id === prodFinal.id || p.slug === prodFinal.slug);
  if (idx >= 0) actuales[idx] = prodFinal;
  else actuales.push(prodFinal);

  actuales.sort((a, b) => (Number(a.orden) || 999) - (Number(b.orden) || 999));
  _memoriaProductos = [...actuales];
  removels('wi_sync_bootstrap_ts', 'wi_sync_servicios_ts', 'wi_sync_prods_ts');

  const res = await actualizarCentral({
    modulo: 'servicios',
    coleccion: COLECCION_PRODUCTOS,
    docId: prodFinal.id,
    storageKey: STORAGE_KEY,
    evento: 'wi:servicios-actualizado',
    datos: prodFinal,
    listaStorage: actuales,
    redeploy: true,
    forzarWrite: true,
    mensajeExito: `Servicio "${prodFinal.nombre.es || prodFinal.id}" actualizado al instante`
  });

  return res?.datos ? normalizarProducto(res.datos) : prodFinal;
}

export async function cambiarEstadoProducto(id, nuevoEstado) {
  const lista = obtenerProductosLocal();
  const item = lista.find((p) => p.id === id);
  if (!item) return null;
  item.estado = (nuevoEstado === 'borrador' || nuevoEstado === 'pausado') ? 'borrador' : 'publicado';
  return guardarProductoFirestore(item);
}

export async function eliminarProductoFirestore(id) {
  const lista = obtenerProductosLocal().filter((p) => p.id !== id);
  await eliminarCentral({
    modulo: 'servicios',
    coleccion: COLECCION_PRODUCTOS,
    docId: id,
    storageKey: STORAGE_KEY,
    evento: 'wi:servicios-actualizado',
    listaActualizada: lista,
    redeploy: true,
    mensajeExito: 'Servicio eliminado del catálogo'
  });
  return true;
}

export default {
  STORAGE_KEY,
  COLECCION_PRODUCTOS,
  COLECCION_SERVICIOS,
  BASE_SERVICIO_ID,
  esServicioPublicado,
  generarSiguienteServicioId,
  obtenerProductosLocal,
  guardarProductosLocal,
  sincronizarProductosFirestore,
  resembrarServiciosDesdeSemilla,
  resembrarProductosDesdeSemilla,
  guardarProductoFirestore,
  cambiarEstadoProducto,
  eliminarProductoFirestore,
  normalizarProducto,
  aplanarProducto
};
