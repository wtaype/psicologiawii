// src/core/servicios/actualizar.js
// Motor Central de Actualización Edge-First (Local-First 0ms + D1 /api/gestor/* + Purga Edge Cache <1s)

import { savels, getls, Notificacion } from '@widev';
import { obtenerHeadersGestor } from '@servicios/firebase.js';

const RECURSO_MAP = {
  negocio: 'negocio',
  productos: 'servicios',
  servicios: 'servicios',
  blogs: 'blogs',
  noticias: 'noticias',
  galeria: 'galeria'
};

function resolverRecursoGestor(coleccion = '', modulo = '') {
  return RECURSO_MAP[coleccion] || RECURSO_MAP[modulo] || 'negocio';
}

function limpiarThrottlesSync() {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem('wi_sync_bootstrap_ts');
    sessionStorage.removeItem('wi_sync_servicios_ts');
    sessionStorage.removeItem('wi_sync_noticias_ts');
    sessionStorage.removeItem('wi_sync_blogs_ts');
  } catch {}
}

async function getBearerHeader() {
  const headers = await obtenerHeadersGestor(true);
  if (!headers) throw new Error('Sesión expirada. Vuelve a iniciar sesión para guardar en D1.');
  return headers;
}

export function solicitarActualizacionWeb({ motivo = 'edge' } = {}) {
  if (typeof window !== 'undefined') limpiarThrottlesSync();
  return { ok: true, motivo };
}

export async function actualizarCentral({
  modulo = 'negocio',
  coleccion = 'negocio',
  docId = 'principal',
  storageKey = 'wi_negocio',
  evento = 'wi:negocio-actualizado',
  datos = {},
  listaStorage = undefined,
  mensajeExito = 'Cambios guardados y publicados en Edge',
  forzarWrite = false
}) {
  if (!forzarWrite) {
    try {
      const previoRaw = getls(storageKey);
      if (previoRaw && listaStorage !== undefined && Array.isArray(previoRaw)) {
        const previoItem = previoRaw.find(x => x && (x.id === docId || x.slug === docId));
        if (previoItem && JSON.stringify(previoItem) === JSON.stringify(datos)) {
          Notificacion('No se detectaron cambios en este elemento', 'info', 2000);
          return { ok: true, modificado: false, datos };
        }
      }
    } catch {}
  }

  // 1. LOCAL-FIRST INMEDIATO (0 ms)
  const aGuardar = listaStorage !== undefined ? listaStorage : datos;
  try {
    savels(storageKey, aGuardar);
    if (modulo === 'negocio') {
      try { savels('minegocio', aGuardar); } catch {}
    } else if (modulo === 'productos' || modulo === 'servicios') {
      try { savels('wi_servicios', aGuardar); } catch {}
    }
    limpiarThrottlesSync();

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(evento, { detail: aGuardar }));
      if (modulo === 'blogs') window.dispatchEvent(new CustomEvent('wi:blogs-actualizado', { detail: aGuardar }));
      else if (modulo === 'noticias') window.dispatchEvent(new CustomEvent('wi:noticias-actualizado', { detail: aGuardar }));
    }
  } catch (err) {
    console.warn('[actualizarCentral] Error en LocalStorage:', err);
  }

  // 2. PERSISTENCIA EN D1 + PURGA EDGE CACHE (<1s en todo el mundo)
  const recurso = resolverRecursoGestor(coleccion, modulo);
  try {
    const headers = await getBearerHeader();
    let payloadEnvio = { datos: { ...datos, id: datos?.id || docId } };

    // Si es la primera vez que se guarda en un D1 vacío, sincroniza toda la lista inicial visible.
    if (Array.isArray(listaStorage) && listaStorage.length > 1 && ['servicios', 'blogs', 'noticias'].includes(recurso)) {
      try {
        const chkHeaders = { Authorization: headers.Authorization };
        if (headers['X-Firebase-AppCheck']) chkHeaders['X-Firebase-AppCheck'] = headers['X-Firebase-AppCheck'];
        const chk = await fetch(`/api/gestor/${recurso}`, { headers: chkHeaders });
        const chkJson = chk.ok ? await chk.json().catch(() => null) : null;
        if (chkJson?.ok && Array.isArray(chkJson.items) && chkJson.items.length === 0) {
          payloadEnvio = { items: listaStorage };
        }
      } catch {}
    }

    const res = await fetch(`/api/gestor/${recurso}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payloadEnvio)
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out?.ok) {
      throw new Error(out?.error || `Error guardando en D1 (${res.status})`);
    }
    Notificacion(mensajeExito, 'success', 2500);
    return { ok: true, modificado: true, datos: out.datos || datos };
  } catch (err) {
    console.error(`[actualizarCentral] Error D1 (${recurso}/${docId}):`, err);
    Notificacion(`Guardado local; error D1 (${recurso}): ${err?.message || err}`, 'warning', 4500);
    return { ok: false, error: err, datos };
  }
}

export async function eliminarCentral({
  modulo = 'productos',
  coleccion = 'servicios',
  docId = '',
  storageKey = 'wi_productos',
  evento = 'wi:productos-actualizado',
  listaActualizada = [],
  listaStorage = undefined,
  mensajeExito = 'Elemento eliminado con éxito'
}) {
  if (!docId) return { ok: false, error: 'Sin docId' };

  const listaFinal = (Array.isArray(listaActualizada) && listaActualizada.length > 0)
    ? listaActualizada
    : (Array.isArray(listaStorage) ? listaStorage : []);

  try {
    savels(storageKey, listaFinal);
    limpiarThrottlesSync();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(evento, { detail: listaFinal }));
      if (modulo === 'blogs') window.dispatchEvent(new CustomEvent('wi:blogs-actualizado', { detail: listaFinal }));
      else if (modulo === 'noticias') window.dispatchEvent(new CustomEvent('wi:noticias-actualizado', { detail: listaFinal }));
    }
  } catch {}

  const recurso = resolverRecursoGestor(coleccion, modulo);
  try {
    const headers = await getBearerHeader();
    const res = await fetch(`/api/gestor/${recurso}?id=${encodeURIComponent(docId)}`, {
      method: 'DELETE',
      headers
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out?.ok) {
      throw new Error(out?.error || `Error eliminando en D1 (${res.status})`);
    }
    Notificacion(mensajeExito, 'info', 2500);
    return { ok: true, modificado: true };
  } catch (err) {
    console.warn(`[eliminarCentral] Error D1 ${recurso}/${docId}:`, err);
    Notificacion(`Eliminado localmente; error D1: ${err?.message || err}`, 'warning', 3500);
    return { ok: false, error: err };
  }
}

export default {
  actualizarCentral,
  eliminarCentral,
  solicitarActualizacionWeb
};
