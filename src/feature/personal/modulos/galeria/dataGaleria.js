// src/feature/personal/modulos/galeria/dataGaleria.js
// Gestor Canónico de Medios y Fotos para el Módulo Galería
// Sincronización Ultra Eficiente: Cloudflare D1 (/api/gestor/galeria) + R2 binarios (/media/*)
// Modelo Enriquecido por fila: id, galeriaId, pin, estado, categoria, url, pesoKb, publicado, userId, creado, actualizado
// 100% JS Nativo · Integrado con @widev

import { getls, savels } from '@widev/storage.js';
import { ahoraUtc, hoySlash, toIsoUtc } from '@widev/fecha.js';
import { subirImagenR2 } from '@servicios/r2Storage.js';
import { auth } from '@servicios/firebase.js';
import { leerD1, actualizarCentral, eliminarCentral } from '@core/servicios/actualizar.js';
import semillasGaleria from '@semillas/galeria.js';

export const STORAGE_KEY = 'wi_galeria_media';
export const CACHE_KEY = 'wi_galeria_cache_key';
export const COLECCION_GALERIA = 'galeria';
export const DOC_GALERIA_ID = 'principal';
export const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos de frescura en caché local

const IMAGENES_SEMILLA = Array.isArray(semillasGaleria) ? semillasGaleria : [];

let _sincronizando = false;

export function obtenerUsuarioActualId() {
  if (auth?.currentUser?.uid) return auth.currentUser.uid;
  const smile = getls('wiSmile') || {};
  const uid = String(smile.uid || smile.id || smile.usuario || '').trim();
  return (uid === 'sistema' || uid === 'admin' || uid === 'admin_sofia') ? '' : uid;
}

export function normalizarImagen(img = {}) {
  const ahoraIso = ahoraUtc();
  const fechaSlash = hoySlash();
  const estRaw = String(img.estado || '').trim().toLowerCase();
  const estado = (estRaw === 'eliminado' || estRaw === 'archivado' || estRaw === 'inactivo') ? 'archivado' : 'publicado';
  const uidRaw = String(img.userId ?? '').trim();
  const userId = (uidRaw === 'sistema' || uidRaw === 'admin' || uidRaw === 'admin_sofia') ? '' : (img.userId !== undefined ? uidRaw : obtenerUsuarioActualId());
  const pubRaw = img.publicado || img.fecha || (img.fechaSubida ? String(img.fechaSubida).replace(/-/g, '/') : fechaSlash);
  const publicado = String(pubRaw).replace(/-/g, '/');

  return {
    id: img.id || `img_${Date.now()}`,
    ...(img.galeriaId ? { galeriaId: String(img.galeriaId) } : {}),
    nombre: img.nombre || 'imagen.webp',
    titulo: img.titulo || 'Fotografía Oficial',
    alt: img.alt || (img.titulo ? `Fotografía de ${img.titulo}` : 'Fotografía Oficial'),
    url: img.url || '',
    categoria: img.categoria || 'otros',
    pesoKb: typeof img.pesoKb === 'number' ? img.pesoKb : 38,
    dimensiones: img.dimensiones || 'Optimizado WebP',
    pin: Boolean(img.pin),
    estado,
    userId,
    publicado,
    fecha: publicado,
    fechaSubida: img.fechaSubida || publicado.replace(/\//g, '-'),
    creado: img.creado ? toIsoUtc(img.creado, ahoraIso) : ahoraIso,
    actualizado: img.actualizado ? toIsoUtc(img.actualizado, ahoraIso) : ahoraIso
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
const esVisible = (x) => x && x.estado !== 'archivado' && x.estado !== 'eliminado';

export function obtenerImagenesGaleria(incluirEliminadas = false) {
  const guardadas = getls(STORAGE_KEY);
  if (guardadas && Array.isArray(guardadas) && guardadas.length > 0) {
    let huboCambios = false;
    const semillasMap = new Map(IMAGENES_SEMILLA.map(s => [s.url || s.id, s]));
    const sincronizadas = guardadas.map(img => {
      const semilla = semillasMap.get(img.url) || semillasMap.get(img.id);
      if (semilla && (semilla.url !== img.url || semilla.pesoKb !== img.pesoKb)) {
        huboCambios = true;
        return {
          ...img,
          url: semilla.url,
          pesoKb: semilla.pesoKb,
          dimensiones: semilla.dimensiones || img.dimensiones,
          actualizado: semilla.actualizado || img.actualizado
        };
      }
      return img;
    });

    if (huboCambios) {
      savels(STORAGE_KEY, sincronizadas);
    }

    verificarSyncBackground();
    const normalizadas = (huboCambios ? sincronizadas : guardadas).map(normalizarImagen);
    const filtradas = incluirEliminadas ? normalizadas : normalizadas.filter(esVisible);
    return ordenarGaleria(filtradas);
  }

  // Primera carga: semilla local y sincronización con D1
  const inicial = IMAGENES_SEMILLA.map(normalizarImagen);
  savels(STORAGE_KEY, inicial);
  verificarSyncBackground(true);
  const filtradas = incluirEliminadas ? inicial : inicial.filter(esVisible);
  return ordenarGaleria(filtradas);
}

/**
 * Sincronización desde D1 (/api/gestor/galeria o /api/public/psicologiawii)
 */
export async function sincronizarGaleriaD1(forzar = false) {
  if (_sincronizando) return obtenerImagenesGaleria();

  const ahora = Date.now();
  const ultimoSync = parseInt(getls(CACHE_KEY) || '0', 10);

  if (!forzar && ultimoSync && (ahora - ultimoSync) < CACHE_TTL_MS) {
    return obtenerImagenesGaleria();
  }

  _sincronizando = true;
  try {
    const rawRemotos = await leerD1('galeria');
    const itemsRemotos = Array.isArray(rawRemotos) ? rawRemotos.map(normalizarImagen) : [];

    if (!itemsRemotos.length) {
      const semillaInicial = IMAGENES_SEMILLA.map(normalizarImagen);
      if (forzar && semillaInicial.length) {
        await actualizarCentral({
          modulo: 'galeria',
          coleccion: COLECCION_GALERIA,
          storageKey: STORAGE_KEY,
          evento: 'wi:galeria:actualizada',
          items: semillaInicial,
          listaStorage: semillaInicial,
          redeploy: false,
          forzarWrite: true,
          mensajeExito: ''
        });
      }
      return obtenerImagenesGaleria();
    }

    let huboCambios = false;
    const semillasMap = new Map(IMAGENES_SEMILLA.map(s => [s.url || s.id, normalizarImagen(s)]));
    const itemsFusionados = itemsRemotos.map(item => {
      const semilla = semillasMap.get(item.url) || semillasMap.get(item.id);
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

    const urlsRemotas = new Set(itemsFusionados.map(i => i.url || i.id));
    const semillasFaltantes = IMAGENES_SEMILLA.filter(s => !urlsRemotas.has(s.url) && !urlsRemotas.has(s.id)).map(normalizarImagen);
    if (semillasFaltantes.length > 0) huboCambios = true;

    const consolidado = [...itemsFusionados, ...semillasFaltantes];
    savels(CACHE_KEY, ahora.toString());

    if (forzar || huboCambios) {
      await actualizarCentral({
        modulo: 'galeria',
        coleccion: COLECCION_GALERIA,
        storageKey: STORAGE_KEY,
        evento: 'wi:galeria:actualizada',
        items: consolidado,
        listaStorage: consolidado,
        redeploy: false,
        forzarWrite: true,
        mensajeExito: ''
      });
    } else {
      savels(STORAGE_KEY, consolidado);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wi:galeria:actualizada', { detail: consolidado }));
      }
    }

    return ordenarGaleria(consolidado.filter(esVisible));
  } catch (err) {
    console.warn('[dataGaleria] Sincronización D1:', err?.message || err);
    return obtenerImagenesGaleria();
  } finally {
    _sincronizando = false;
  }
}

export const sincronizarGaleriaConFirestore = sincronizarGaleriaD1;

function verificarSyncBackground(forzar = false) {
  if (typeof window === 'undefined') return;
  setTimeout(() => {
    sincronizarGaleriaD1(forzar).catch(() => {});
  }, 200);
}

async function persistirGaleriaCompleta(lista, itemIndividual = null) {
  savels(CACHE_KEY, Date.now().toString());
  await actualizarCentral({
    modulo: 'galeria',
    coleccion: COLECCION_GALERIA,
    docId: itemIndividual?.id || DOC_GALERIA_ID,
    storageKey: STORAGE_KEY,
    evento: 'wi:galeria:actualizada',
    datos: itemIndividual || {},
    items: itemIndividual ? undefined : lista,
    listaStorage: lista,
    redeploy: false,
    forzarWrite: true,
    mensajeExito: ''
  });
}

/**
 * Sube el archivo físico a Cloudflare R2 y registra la fila en Cloudflare D1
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

  const ahoraIso = ahoraUtc();

  const nuevaImagen = normalizarImagen({
    id: crypto?.randomUUID ? crypto.randomUUID() : `img_${Date.now()}`,
    nombre: nombreArchivo,
    titulo: titulo || file.name.replace(/\.[^/.]+$/, ''),
    alt: alt || (titulo ? `Fotografía de ${titulo}` : 'Fotografía Oficial'),
    url: urlPublica,
    categoria: categoria || 'otros',
    pesoKb: Math.round(file.size / 1024) || 38,
    dimensiones: 'Optimizado WebP',
    pin: Boolean(pin),
    estado: 'publicado',
    userId: obtenerUsuarioActualId(),
    publicado: hoySlash(),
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
    const ahoraIso = ahoraUtc();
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
    item.actualizado = ahoraUtc();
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
    savels(CACHE_KEY, Date.now().toString());
    await eliminarCentral({
      modulo: 'galeria',
      coleccion: COLECCION_GALERIA,
      docId: id,
      storageKey: STORAGE_KEY,
      evento: 'wi:galeria:actualizada',
      listaActualizada: nuevaLista,
      redeploy: false,
      mensajeExito: ''
    });
    return ordenarGaleria(nuevaLista.filter(esVisible));
  } else {
    nuevaLista = lista.map(img => {
      if (img.id === id) {
        itemActualizado = {
          ...img,
          estado: 'archivado',
          actualizado: ahoraUtc()
        };
        return itemActualizado;
      }
      return img;
    });
  }

  await persistirGaleriaCompleta(nuevaLista, itemActualizado);
  return ordenarGaleria(nuevaLista.filter(esVisible));
}
