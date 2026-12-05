// src/feature/personal/modulos/noticias/dataNoticias.js
// 🎯 Gestor Local-First y de Negocio para Módulo de Noticias en Backoffice
// Cascada de 3 niveles: D1 (/api/public/psicologiawii) -> LocalStorage -> Semilla (noticias.json) -> []
import { getls, savels } from '@widev';
import noticiasSemilla from '@semillas/noticias.js';
import { auth, obtenerHeadersGestor } from '@core/servicios/firebase.js';
import { actualizarCentral, eliminarCentral } from '@core/servicios/actualizar.js';

export const STORAGE_KEY = 'wi_noticias';
export const COLECCION_NOTICIAS = 'noticias';

let _memoriaNoticias = null;

export function normalizarNoticia(ad = {}) {
  const getBilingue = (obj, propEs, propEn, defEs = '', defEn = '') => {
    if (obj && typeof obj === 'object') {
      return {
        es: obj.es || defEs,
        en: obj.en || defEn || obj.es || defEs
      };
    }
    return {
      es: propEs || String(obj || defEs),
      en: propEn || defEn || propEs || String(obj || defEs)
    };
  };

  return {
    id: ad.id || `nt-${Date.now()}`,
    titulo: getBilingue(ad.titulo, ad.tituloEs, ad.tituloEn, 'Nueva Campaña', 'New Campaign'),
    badge: getBilingue(ad.badge, ad.badgeEs, ad.badgeEn, 'Evaluación Clínica', 'Clinical Assessment'),
    fecha: getBilingue(ad.fecha, ad.fechaEs, ad.fechaEn, 'Reciente', 'Recent'),
    fechaInicio: ad.fechaInicio || '',
    fechaFin: ad.fechaFin || '',
    estado: getBilingue(ad.estado, ad.estadoEs, ad.estadoEn, 'Activo · En curso', 'Active · Ongoing'),
    estadoTipo: ad.estadoTipo || (ad.activo ? 'activo' : 'finalizado'),
    activo: Boolean(ad.activo ?? (ad.estadoTipo === 'activo' || ad.estadoTipo === 'vigente')),
    pin: Boolean(ad.pin ?? false),
    flyerImg: ad.flyerImg || '/imgwii/psicologa-sofia-consulta.webp',
    thumbImg: ad.thumbImg || ad.flyerImg || '/imgwii/psicologa-sofia-consulta.webp',
    descripcion: getBilingue(ad.descripcion, ad.descEs, ad.descEn, '', ''),
    wsMsg: getBilingue(ad.wsMsg, ad.wsEs, ad.wsEn, 'Hola Lic. Sofía, vi el noticia y deseo agendar una consulta.', 'Hello Lic. Sofia, I saw the ad and would like to book a consultation.'),
    creado: ad.creado || Date.now(),
    actualizado: ad.actualizado || Date.now(),
    userId: ad.userId || 'admin_sofia'
  };
}

export function ordenarNoticias(lista = []) {
  if (!Array.isArray(lista)) return [];
  return [...lista].sort((a, b) => {
    const pinA = Boolean(a.pin);
    const pinB = Boolean(b.pin);
    if (pinA !== pinB) return pinB ? 1 : -1;
    const timeB = Number(b.actualizado || b.creado || 0);
    const timeA = Number(a.actualizado || a.creado || 0);
    return timeB - timeA;
  });
}

export function obtenerNoticias(force = false) {
  if (_memoriaNoticias && !force) return ordenarNoticias(_memoriaNoticias);

  let listaFinal = [];

  // 1. Revisar LocalStorage (0ms)
  try {
    const raw = getls(STORAGE_KEY, null);
    if (Array.isArray(raw) && raw.length > 0) {
      listaFinal = raw.map(normalizarNoticia);
    }
  } catch (e) {}

  // 2. Cascada con Semillas Oficiales (noticias.json)
  const semillas = (Array.isArray(noticiasSemilla) ? noticiasSemilla : []).map(normalizarNoticia);

  if (listaFinal.length === 0) {
    listaFinal = [...semillas];
  } else {
    // Fusión inteligente: Si semillas contiene noticias que faltan en LocalStorage (ej: nt-05, nt-06), incorporarlos
    const idsExistentes = new Set(listaFinal.map((a) => a.id));
    let huboNuevos = false;
    semillas.forEach((sem) => {
      if (sem && sem.id && !idsExistentes.has(sem.id)) {
        listaFinal.push(sem);
        huboNuevos = true;
      }
    });

    if (huboNuevos) {
      try {
        savels(STORAGE_KEY, listaFinal);
      } catch (e) {}
    }
  }

  _memoriaNoticias = ordenarNoticias(listaFinal);
  return _memoriaNoticias;
}

/**
 * Consulta y reconcilia noticias desde D1 (/api/gestor/noticias o /api/public/psicologiawii)
 */
export async function sincronizarNoticiasFirestore(forzar = false) {
  try {
    let remotosRaw = [];
    const hdrs = await obtenerHeadersGestor(false).catch(() => null);
    if (hdrs) {
      const res = await fetch('/api/gestor/noticias', { headers: hdrs });
      if (res.ok) {
        const out = await res.json();
        if (out?.ok && Array.isArray(out.items)) remotosRaw = out.items;
      }
    }
    if (!remotosRaw.length) {
      const resPub = await fetch('/api/public/psicologiawii?fresh=1', { headers: { Accept: 'application/json' } });
      if (resPub.ok) {
        const boot = await resPub.json();
        if (boot?.ok && Array.isArray(boot.noticias)) remotosRaw = boot.noticias;
      }
    }
    if (remotosRaw.length > 0) {
      return guardarNoticias(remotosRaw.map(normalizarNoticia));
    }
  } catch (e) {}
  return obtenerNoticias(forzar);
}

export function guardarNoticias(lista) {
  const normalizados = ordenarNoticias((lista || []).map(normalizarNoticia));
  _memoriaNoticias = normalizados;
  savels(STORAGE_KEY, normalizados);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:noticias-actualizado', { detail: normalizados }));
  }
  return normalizados;
}

export async function crearNoticia(nuevo) {
  const lista = [...obtenerNoticias()];
  const normalizado = normalizarNoticia({
    ...nuevo,
    id: nuevo.id || `nt-${Date.now()}`
  });
  lista.unshift(normalizado);
  _memoriaNoticias = lista;
  savels(STORAGE_KEY, lista);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:noticias-actualizado', { detail: lista }));
  }

  await actualizarCentral({
    modulo: 'noticias',
    coleccion: COLECCION_NOTICIAS,
    docId: normalizado.id,
    storageKey: STORAGE_KEY,
    evento: 'wi:noticias-actualizado',
    datos: normalizado,
    listaStorage: lista,
    redeploy: true,
    forzarWrite: true,
    mensajeExito: `Campaña "${normalizado.titulo.es || normalizado.id}" creada con éxito`
  });

  return lista;
}

export async function actualizarNoticia(id, data) {
  const lista = [...obtenerNoticias()];
  const idx = lista.findIndex(a => a.id === id);
  if (idx !== -1) {
    const normalizado = normalizarNoticia({ ...lista[idx], ...data, id });
    lista[idx] = normalizado;
    _memoriaNoticias = lista;
    savels(STORAGE_KEY, lista);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('wi:noticias-actualizado', { detail: lista }));
    }

    await actualizarCentral({
      modulo: 'noticias',
      coleccion: COLECCION_NOTICIAS,
      docId: id,
      storageKey: STORAGE_KEY,
      evento: 'wi:noticias-actualizado',
      datos: normalizado,
      listaStorage: lista,
      redeploy: true,
      forzarWrite: true,
      mensajeExito: `Campaña "${normalizado.titulo.es || id}" actualizada al instante`
    });

    return lista;
  }
  return lista;
}

export async function eliminarNoticia(id) {
  const lista = obtenerNoticias().filter(a => a.id !== id);
  _memoriaNoticias = lista;
  savels(STORAGE_KEY, lista);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:noticias-actualizado', { detail: lista }));
  }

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
