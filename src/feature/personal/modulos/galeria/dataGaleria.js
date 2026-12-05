// src/feature/personal/modulos/galeria/dataGaleria.js
// Gestor Canónico de Medios y Fotos para el Módulo Galería
// Sincronización Ultra Eficiente: Cloudflare R2 (/api/gestor/media) + D1 (/api/gestor/galeria)
// Modelo Enriquecido por fila: creado, actualizado, fechaSubida (YYYY-MM-DD), pin, estado, userId
// 100% JS Nativo · Integrado con @widev

import { getls, savels } from '@widev';
import { subirImagenR2 } from '@servicios/r2Storage.js';
import { auth, obtenerHeadersGestor } from '@servicios/firebase.js';
import semillasGaleria from '@semillas/galeria.js';

export const STORAGE_KEY = 'wi_galeria_media';
export const OLD_STORAGE_KEY = 'minegocio_galeria_media';
export const CACHE_KEY = 'wi_galeria_cache_key';
export const COLECCION_GALERIA = 'galeria';
export const DOC_GALERIA_ID = 'principal';
export const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos de frescura en caché local

const IMAGENES_SEMILLA = Array.isArray(semillasGaleria) ? semillasGaleria : [];

let _sincronizando = false;

/**
 * Serializa la lista plana a un Map (objeto clave-valor por id) para Firestore
 * Cumple con la arquitectura 1 solo doc y mapitas para máximo ahorro de reads/writes
 */
export function serializarGaleriaAMap(lista = []) {
  const map = {};
  lista.forEach(img => {
    if (!img || !img.id) return;
    map[img.id] = {
      id: img.id,
      url: img.url || '',
      titulo: img.titulo || '',
      alt: img.alt || '',
      categoria: img.categoria || 'otros',
      pesoKb: typeof img.pesoKb === 'number' ? img.pesoKb : 38,
      dimensiones: img.dimensiones || 'Optimizado WebP',
      pin: Boolean(img.pin),
      estado: img.estado || 'activo',
      fechaSubida: img.fechaSubida || '',
      creado: img.creado || '',
      actualizado: img.actualizado || ''
    };
  });
  return map;
}

/**
 * Deserializa datos de Firestore soportando tanto el formato canónico Map (imagenes) como array legacy (items)
 */
export function deserializarGaleriaDeFirestore(data = {}) {
  if (data.imagenes && typeof data.imagenes === 'object' && !Array.isArray(data.imagenes)) {
    return Object.values(data.imagenes).map(normalizarImagen);
  }
  if (Array.isArray(data.items)) {
    return data.items.map(normalizarImagen);
  }
  return [];
}

export function obtenerUsuarioActualId() {
  if (auth?.currentUser?.uid) return auth.currentUser.uid;
  const smile = getls('wiSmile') || {};
  return smile.uid || smile.id || smile.usuario || '';
}

export function normalizarImagen(img = {}) {
  const ahoraIso = new Date().toISOString();
  const fechaHoy = ahoraIso.slice(0, 10);
  const fechaSlash = fechaHoy.replace(/-/g, '/');

  return {
    id: img.id || `img_${Date.now()}`,
    nombre: img.nombre || 'imagen.webp',
    titulo: img.titulo || 'Fotografía Oficial',
    alt: img.alt || (img.titulo ? `Fotografía de ${img.titulo}` : 'Fotografía Oficial'),
    url: img.url || '',
    categoria: img.categoria || 'otros',
    pesoKb: typeof img.pesoKb === 'number' ? img.pesoKb : 38,
    dimensiones: img.dimensiones || 'Optimizado WebP',
    pin: Boolean(img.pin),
    estado: img.estado || 'activo',
    userId: img.userId !== undefined ? img.userId : obtenerUsuarioActualId(),
    fecha: img.fecha || (img.fechaSubida ? img.fechaSubida.replace(/-/g, '/') : fechaSlash),
    fechaSubida: img.fechaSubida || fechaHoy,
    creado: img.creado || ahoraIso,
    actualizado: img.actualizado || ahoraIso
  };
}

/**
 * Extrae las categorías únicas existentes de las imágenes (100% dinámico y reutilizable)
 */
export function obtenerCategoriasDisponibles() {
  const lista = obtenerImagenesGaleria(true);
  const categoriasSet = new Set(lista.map(i => i.categoria).filter(Boolean));
  categoriasSet.add('otros');
  return Array.from(categoriasSet);
}

/**
 * Ordenamiento Inteligente:
 * 1° Criterio: Imágenes con Pin = true arriba
 * 2° Criterio: Más recientemente modificada (campo actualizado / timestamp numérico) primero
 */
export function ordenarGaleria(arr = []) {
  return [...arr].sort((a, b) => {
    if (a.pin !== b.pin) return a.pin ? -1 : 1;

    const tiempoB = new Date(b.actualizado || b.creado || b.fechaSubida || 0).getTime();
    const tiempoA = new Date(a.actualizado || a.creado || a.fechaSubida || 0).getTime();
    if (tiempoB !== tiempoA) return tiempoB - tiempoA;

    return (b.id || '').localeCompare(a.id || '');
  });
}

/**
 * Retorna las imágenes al instante desde el almacenamiento local (0ms lag)
 * con soporte para pin, filtros y ordenación por último modificado.
 */
export function obtenerImagenesGaleria(incluirEliminadas = false) {
  const guardadas = getls(STORAGE_KEY) || getls(OLD_STORAGE_KEY);
  if (guardadas && Array.isArray(guardadas) && guardadas.length > 0) {
    // 🛡️ Detección y purga de imágenes viejas residuales (ej. imágenes de solgas / gas)
    const tieneFotosResiduales = guardadas.some(img => 
      (img.url && (img.url.includes('solgas') || img.url.includes('balanza') || img.url.includes('cocina'))) ||
      (img.id && img.id.startsWith('img_solgas_'))
    );

    // Si contiene formato viejo o imágenes residuales del giro anterior, autorreparar limpiamente con las semillas oficiales
    const tieneFechasViejas = guardadas.some(img => img.fechaSubida && (img.fechaSubida.includes('Ene') || img.fechaSubida.includes('Feb')));
    if (!tieneFechasViejas && !tieneFotosResiduales) {
      // 🎯 Auto-actualización inteligente de semillas (pesos reales y URLs sin esperar Firestore)
      let huboCambios = false;
      const semillasMap = new Map(IMAGENES_SEMILLA.map(s => [s.id, s]));
      const sincronizadas = guardadas.map(img => {
        const semilla = semillasMap.get(img.id);
        if (semilla) {
          const urlDistinta = semilla.url !== img.url;
          const pesoDistinto = semilla.pesoKb !== img.pesoKb;
          if (urlDistinta || pesoDistinto) {
            huboCambios = true;
            return {
              ...img,
              url: semilla.url,
              pesoKb: semilla.pesoKb,
              dimensiones: semilla.dimensiones || img.dimensiones,
              actualizado: semilla.actualizado || img.actualizado
            };
          }
        }
        return img;
      });

      if (huboCambios) {
        savels(STORAGE_KEY, sincronizadas);
      }

      verificarSyncBackground();
      const normalizadas = (huboCambios ? sincronizadas : guardadas).map(normalizarImagen);
      const filtradas = incluirEliminadas ? normalizadas : normalizadas.filter(x => x.estado !== 'eliminado');
      return ordenarGaleria(filtradas);
    }
  }

  // Primera carga o autorreparación: semilla local de octubre y sincronización con Firestore
  const inicial = IMAGENES_SEMILLA.map(normalizarImagen);
  savels(STORAGE_KEY, inicial);
  verificarSyncBackground(true);
  const filtradas = incluirEliminadas ? inicial : inicial.filter(x => x.estado !== 'eliminado');
  return ordenarGaleria(filtradas);
}

/**
 * Sincronización desde D1 (/api/gestor/galeria o /api/public/psicologiawii)
 */
export async function sincronizarGaleriaConFirestore(forzar = false) {
  if (_sincronizando) return obtenerImagenesGaleria();

  const ahora = Date.now();
  const ultimoSync = parseInt(getls(CACHE_KEY) || '0', 10);

  if (!forzar && ultimoSync && (ahora - ultimoSync) < CACHE_TTL_MS) {
    return obtenerImagenesGaleria();
  }

  _sincronizando = true;
  try {
    let itemsRemotos = [];
    const hdrs = await obtenerHeadersGestor(false).catch(() => null);
    if (hdrs) {
      const res = await fetch('/api/gestor/galeria', { headers: hdrs });
      if (res.ok) {
        const out = await res.json();
        if (out?.ok && Array.isArray(out.items)) itemsRemotos = out.items.map(normalizarImagen);
      }
    }
    if (!itemsRemotos.length) {
      const resPub = await fetch('/api/public/psicologiawii?fresh=1', { headers: { Accept: 'application/json' } });
      if (resPub.ok) {
        const boot = await resPub.json();
        if (boot?.ok && Array.isArray(boot.galeria)) itemsRemotos = boot.galeria.map(normalizarImagen);
      }
    }

    if (!itemsRemotos.length) {
      return obtenerImagenesGaleria();
    }

    let huboCambios = false;
    const semillasMap = new Map(IMAGENES_SEMILLA.map(s => [s.id, normalizarImagen(s)]));
    const itemsFusionados = itemsRemotos.map(item => {
      const semilla = semillasMap.get(item.id);
      if (semilla && (semilla.url !== item.url || semilla.pesoKb !== item.pesoKb)) {
        huboCambios = true;
        return {
          ...item,
          url: semilla.url,
          pesoKb: semilla.pesoKb,
          dimensiones: semilla.dimensiones,
          actualizado: semilla.actualizado
        };
      }
      return item;
    });

    const idsRemotos = new Set(itemsFusionados.map(i => i.id));
    const semillasFaltantes = IMAGENES_SEMILLA.filter(s => !idsRemotos.has(s.id)).map(normalizarImagen);
    if (semillasFaltantes.length > 0) huboCambios = true;

    const consolidado = [...itemsFusionados, ...semillasFaltantes];
    savels(STORAGE_KEY, consolidado);
    savels(CACHE_KEY, ahora.toString());

    if (hdrs && (forzar || huboCambios)) {
      const postHdrs = { ...hdrs, 'Content-Type': 'application/json' };
      await fetch('/api/gestor/galeria', {
        method: 'POST',
        headers: postHdrs,
        body: JSON.stringify({ items: consolidado })
      }).catch(() => {});
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('wi:galeria:actualizada', { detail: consolidado }));
    }

    return ordenarGaleria(consolidado.filter(x => x.estado !== 'eliminado'));
  } catch (err) {
    console.warn('[dataGaleria] Sincronización D1:', err?.message || err);
    return obtenerImagenesGaleria();
  } finally {
    _sincronizando = false;
  }
}

function verificarSyncBackground(forzar = false) {
  if (typeof window === 'undefined') return;
  setTimeout(() => {
    sincronizarGaleriaConFirestore(forzar).catch(() => {});
  }, 200);
}

async function persistirGaleriaCompleta(lista, itemIndividual = null) {
  savels(STORAGE_KEY, lista);
  savels(CACHE_KEY, Date.now().toString());
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('wi_sync_bootstrap_ts');
    const hdrs = await obtenerHeadersGestor(true);
    if (!hdrs) return;
    await fetch('/api/gestor/galeria', {
      method: 'POST',
      headers: hdrs,
      body: JSON.stringify(itemIndividual ? { datos: itemIndividual } : { items: lista })
    });
  } catch (err) {
    console.warn('[dataGaleria] Error al guardar en D1:', err?.message || err);
  }
}

/**
 * Sube el archivo físico a Cloudflare R2 y actualiza el array consolidado en Firestore (1 Write atómico)
 */
export async function procesarSubidaImagen(file, categoria = 'otros', titulo = '', alt = '', pin = false) {
  let urlPublica = '';
  let nombreArchivo = file.name || `media_${Date.now()}.webp`;

  try {
    const res = await subirImagenR2(file, titulo || 'galeria');
    if (res && res.url) {
      urlPublica = res.url;
      nombreArchivo = res.key || nombreArchivo;
    }
  } catch (err) {
    console.warn('[dataGaleria] Fallback local-first R2:', err?.message || err);
    urlPublica = URL.createObjectURL(file);
  }

  const ahoraIso = new Date().toISOString();
  const fechaHoy = ahoraIso.slice(0, 10);

  const nuevaImagen = normalizarImagen({
    id: `img_${Date.now()}`,
    nombre: nombreArchivo,
    titulo: titulo || file.name.replace(/\.[^/.]+$/, ''),
    alt: alt || (titulo ? `Fotografía de ${titulo}` : 'Fotografía Oficial'),
    url: urlPublica,
    categoria: categoria || 'otros',
    pesoKb: Math.round(file.size / 1024) || 38,
    dimensiones: 'Optimizado WebP',
    pin: Boolean(pin),
    estado: 'activo',
    userId: obtenerUsuarioActualId(),
    fechaSubida: fechaHoy,
    creado: ahoraIso,
    actualizado: ahoraIso
  });

  const lista = (getls(STORAGE_KEY) || IMAGENES_SEMILLA).map(normalizarImagen);
  lista.unshift(nuevaImagen);

  await persistirGaleriaCompleta(lista, nuevaImagen);
  return nuevaImagen;
}

/**
 * Actualiza completamente una imagen (título, categoría, ALT, pin) en 1 solo registro D1
 */
export async function actualizarImagenCompleta(id, cambios = {}) {
  const lista = (getls(STORAGE_KEY) || IMAGENES_SEMILLA).map(normalizarImagen);
  const idx = lista.findIndex(img => img.id === id);
  if (idx >= 0) {
    const ahoraIso = new Date().toISOString();
    lista[idx] = {
      ...lista[idx],
      ...cambios,
      id, // inmutable
      actualizado: ahoraIso
    };

    await persistirGaleriaCompleta(lista, lista[idx]);
    return lista[idx];
  }
  return null;
}

export async function alternarPinImagen(id) {
  const lista = (getls(STORAGE_KEY) || IMAGENES_SEMILLA).map(normalizarImagen);
  const item = lista.find(img => img.id === id);
  if (item) {
    item.pin = !item.pin;
    item.actualizado = new Date().toISOString();
    await persistirGaleriaCompleta(lista, item);
    return item;
  }
  return null;
}

export async function actualizarAltImagen(id, nuevoAlt) {
  return actualizarImagenCompleta(id, { alt: nuevoAlt });
}

export async function eliminarImagenGaleria(id, borradoFisico = false) {
  const lista = (getls(STORAGE_KEY) || IMAGENES_SEMILLA).map(normalizarImagen);
  let nuevaLista;
  let itemActualizado = null;

  if (borradoFisico) {
    nuevaLista = lista.filter(img => img.id !== id);
    savels(STORAGE_KEY, nuevaLista);
    savels(CACHE_KEY, Date.now().toString());
    try {
      const hdrs = await obtenerHeadersGestor(false);
      if (hdrs) {
        await fetch(`/api/gestor/galeria?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: hdrs
        });
      }
    } catch {}
    return ordenarGaleria(nuevaLista.filter(x => x.estado !== 'eliminado'));
  } else {
    nuevaLista = lista.map(img => {
      if (img.id === id) {
        itemActualizado = {
          ...img,
          estado: 'eliminado',
          actualizado: new Date().toISOString()
        };
        return itemActualizado;
      }
      return img;
    });
  }

  await persistirGaleriaCompleta(nuevaLista, itemActualizado);
  return ordenarGaleria(nuevaLista.filter(x => x.estado !== 'eliminado'));
}
