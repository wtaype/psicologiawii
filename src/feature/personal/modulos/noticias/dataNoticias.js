// src/feature/personal/modulos/noticias/dataNoticias.js
// 🎯 Gestor Local-First para Módulo Noticias (100% camelCase · likes + fechas ISO UTC limpias · 0 'admin')
import { getls, savels } from '@widev/storage.js';
import { ahoraUtc, toIsoUtc } from '@widev/fecha.js';
import noticiasSemilla from '@semillas/noticias.js';
import { leerD1, actualizarCentral, eliminarCentral } from '@core/servicios/actualizar.js';
import { ordenarNoticias, resolverUrlCompleta, toLangMap, cleanUid, STORAGE_KEY_NOTICIAS, COLECCION_NOTICIAS } from '@/negocio.js';

export { ordenarNoticias, resolverUrlCompleta, COLECCION_NOTICIAS };
export const STORAGE_KEY = STORAGE_KEY_NOTICIAS;

let _memoriaNoticias = null;

const normalizarEstadoTipo = (ad = {}) => String(ad.estadoTipo || (ad.activo === false ? 'finalizado' : 'activo')).toLowerCase();
const toBilingue = (obj, propEs, propEn, defEs = '', defEn = '') => toLangMap(obj || propEs, defEs, defEn, propEn || '');

const parseGaleria = (raw, fallbackUrl = '') => {
  let arr = raw;
  if (typeof arr === 'string') { try { arr = JSON.parse(arr); } catch { arr = []; } }
  const seen = new Set();
  const out = [];
  for (const g of (Array.isArray(arr) ? arr : [])) {
    const src = String(typeof g === 'string' ? g : (g?.src || g?.url || '')).trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    out.push({ src, alt: String(typeof g === 'object' ? (g?.alt || '') : '').trim() });
  }
  if (!out.length && fallbackUrl) out.push({ src: String(fallbackUrl).trim(), alt: '' });
  return out;
};

export function normalizarNoticia(ad = {}) {
  const nowIso = ahoraUtc();
  const estadoTipo = normalizarEstadoTipo(ad);
  const flyerImg = ad.flyerImg || '/imgwii/psicologa-sofia-consulta.webp';
  return {
    id: String(ad.id || `nt_${crypto.randomUUID().slice(0, 8)}`).trim(),
    likes: Number(ad.likes ?? 0),
    pin: Boolean(ad.pin ?? false),
    estadoTipo,
    badge: toBilingue(ad.badge, ad.badgeEs, ad.badgeEn, 'Evaluación Clínica', 'Clinical Assessment'),
    titulo: toBilingue(ad.titulo, ad.tituloEs, ad.tituloEn, 'Nueva Campaña', 'New Campaign'),
    descripcion: toBilingue(ad.descripcion, ad.descEs, ad.descEn, '', ''),
    flyerImg,
    thumbImg: ad.thumbImg || flyerImg,
    galeria: parseGaleria(ad.galeria, flyerImg),
    fecha: toBilingue(ad.fecha, ad.fechaEs, ad.fechaEn, 'Reciente', 'Recent'),
    fechaInicio: String(ad.fechaInicio || '').replace(/-/g, '/'),
    fechaFin: String(ad.fechaFin || '').replace(/-/g, '/'),
    estado: toBilingue(ad.estado, ad.estadoEs, ad.estadoEn, 'Activo · En curso', 'Active · Ongoing'),
    wsMsg: toBilingue(
      ad.wsMsg,
      ad.wsEs,
      ad.wsEn,
      'Hola Lic. Sofía, vi la campaña y deseo agendar una consulta.',
      'Hello Lic. Sofia, I saw the campaign and would like to book a consultation.'
    ),
    userId: cleanUid(ad.userId),
    creado: toIsoUtc(ad.creado, nowIso),
    actualizado: toIsoUtc(ad.actualizado, nowIso)
  };
}

export function obtenerNoticias(force = false) {
  if (_memoriaNoticias && !force) return ordenarNoticias(_memoriaNoticias);

  let listaFinal = [];
  if (!force) {
    try {
      const raw = getls(STORAGE_KEY, null);
      if (Array.isArray(raw) && raw.length > 0) listaFinal = raw.map(normalizarNoticia);
    } catch {}
  }

  const semillas = (Array.isArray(noticiasSemilla) ? noticiasSemilla : []).map(normalizarNoticia);
  if (!listaFinal.length) {
    listaFinal = [...semillas];
  } else {
    const ids = new Set(listaFinal.map((a) => a.id));
    let huboNuevos = false;
    for (const sem of semillas) {
      if (sem?.id && !ids.has(sem.id)) {
        listaFinal.push(sem);
        huboNuevos = true;
      }
    }
    if (huboNuevos) savels(STORAGE_KEY, listaFinal);
  }

  _memoriaNoticias = ordenarNoticias(listaFinal);
  return _memoriaNoticias;
}

export async function sincronizarNoticiasD1(forzar = false) {
  const remotosRaw = await leerD1('noticias');
  const semillas = (Array.isArray(noticiasSemilla) ? noticiasSemilla : []).map(normalizarNoticia);
  if (Array.isArray(remotosRaw) && remotosRaw.length > 0) {
    const remotos = remotosRaw.map(normalizarNoticia);
    const ids = new Set(remotos.map((n) => n.id));
    const faltantes = semillas.filter((s) => s?.id && !ids.has(s.id));
    const consolidado = [...remotos, ...faltantes];
    if (faltantes.length > 0) {
      _memoriaNoticias = ordenarNoticias(consolidado);
      await actualizarCentral({
        modulo: 'noticias',
        coleccion: COLECCION_NOTICIAS,
        storageKey: STORAGE_KEY,
        evento: 'wi:noticias-actualizado',
        items: faltantes,
        listaStorage: _memoriaNoticias,
        redeploy: true,
        forzarWrite: true,
        mensajeExito: ''
      });
      return _memoriaNoticias;
    }
    return guardarNoticias(consolidado);
  }
  if (Array.isArray(remotosRaw) && remotosRaw.length === 0 && semillas.length > 0) {
    _memoriaNoticias = ordenarNoticias(semillas);
    await actualizarCentral({
      modulo: 'noticias',
      coleccion: COLECCION_NOTICIAS,
      storageKey: STORAGE_KEY,
      evento: 'wi:noticias-actualizado',
      items: semillas,
      listaStorage: _memoriaNoticias,
      redeploy: true,
      forzarWrite: true,
      mensajeExito: 'Noticias restauradas desde semilla en D1.'
    });
    return _memoriaNoticias;
  }
  return obtenerNoticias(forzar);
}

export function guardarNoticias(lista = []) {
  const normalizados = ordenarNoticias(lista.map(normalizarNoticia));
  _memoriaNoticias = normalizados;
  savels(STORAGE_KEY, normalizados);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:noticias-actualizado', { detail: normalizados }));
  }
  return normalizados;
}

export async function crearNoticia(nuevo = {}) {
  const nowIso = ahoraUtc();
  const lista = [...obtenerNoticias()];
  const normalizado = normalizarNoticia({
    ...nuevo,
    id: nuevo.id || `nt_${crypto.randomUUID().slice(0, 8)}`,
    likes: Number(nuevo.likes ?? 0),
    creado: nowIso,
    actualizado: nowIso
  });
  lista.unshift(normalizado);
  _memoriaNoticias = ordenarNoticias(lista);

  await actualizarCentral({
    modulo: 'noticias',
    coleccion: COLECCION_NOTICIAS,
    docId: normalizado.id,
    storageKey: STORAGE_KEY,
    evento: 'wi:noticias-actualizado',
    datos: normalizado,
    listaStorage: _memoriaNoticias,
    redeploy: true,
    forzarWrite: true,
    mensajeExito: `Campaña "${normalizado.titulo.es || normalizado.id}" creada con éxito`
  });

  return _memoriaNoticias;
}

export async function actualizarNoticia(id, data = {}) {
  const lista = [...obtenerNoticias()];
  const idx = lista.findIndex((a) => a.id === id);
  if (idx === -1) return lista;

  const prev = lista[idx];
  const normalizado = normalizarNoticia({
    ...prev,
    ...data,
    id,
    likes: data.likes ?? prev.likes ?? 0,
    creado: prev.creado,
    actualizado: ahoraUtc()
  });
  lista[idx] = normalizado;
  _memoriaNoticias = ordenarNoticias(lista);

  await actualizarCentral({
    modulo: 'noticias',
    coleccion: COLECCION_NOTICIAS,
    docId: id,
    storageKey: STORAGE_KEY,
    evento: 'wi:noticias-actualizado',
    datos: normalizado,
    listaStorage: _memoriaNoticias,
    redeploy: true,
    forzarWrite: true,
    mensajeExito: `Campaña "${normalizado.titulo.es || id}" actualizada al instante`
  });

  return _memoriaNoticias;
}

export async function eliminarNoticia(id) {
  const lista = obtenerNoticias().filter((a) => a.id !== id);
  _memoriaNoticias = lista;

  await eliminarCentral({
    modulo: 'noticias',
    coleccion: COLECCION_NOTICIAS,
    docId: id,
    storageKey: STORAGE_KEY,
    evento: 'wi:noticias-actualizado',
    listaActualizada: lista,
    redeploy: true,
    mensajeExito: 'Campaña eliminada con éxito'
  });

  return lista;
}
