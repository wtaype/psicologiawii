// src/feature/personal/modulos/galeria/dataGaleria.js
// 🖼️ Capa Canónica de Galería (Cloudflare R2 + D1 + Caché 0ms estilo tourswii-web)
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
export const CACHE_TTL_MS = 10 * 60 * 1000;
export const EVENTO_GALERIA_ACTUALIZADA = 'wi:galeria:actualizada';
export const CATEGORIAS_GALERIA = ['consultorio', 'especialista', 'servicios', 'talleres', 'eventos', 'sesiones', 'branding', 'otros'];

const IMAGENES_SEMILLA = Array.isArray(semillasGaleria) ? semillasGaleria : [];
let _sincronizando = false;

const esVisible = (x) => x && x.estado !== 'archivado' && x.estado !== 'eliminado';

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
  const url = String(img.url || '').trim();
  const origen = img.origen === 'r2' || url.startsWith('/media/') || /^https?:\/\/.*r2/i.test(url) ? 'r2' : 'repo';
  const pubRaw = img.publicado || img.fecha || (img.fechaSubida ? String(img.fechaSubida).replace(/-/g, '/') : fechaSlash);
  const publicado = String(pubRaw).slice(0, 10).replace(/-/g, '/');
  const titulo = String(img.titulo || img.alt || 'Consultorio América Perú').trim();

  return {
    id: String(img.id || `img_${Date.now()}`),
    ...(img.galeriaId ? { galeriaId: String(img.galeriaId) } : {}),
    origen,
    nombre: String(img.nombre || url.split('/').pop() || 'imagen.webp'),
    titulo,
    alt: String(img.alt || titulo).trim(),
    url,
    categoria: String(img.categoria || 'otros').trim() || 'otros',
    pesoKb: Math.max(1, Math.round((Number(img.pesoKb ?? 38)) * 10) / 10),
    dimensiones: String(img.dimensiones || 'WebP HD'),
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

export function ordenarGaleria(arr = []) {
  return [...(arr || [])].sort((a, b) => {
    if (Boolean(a.pin) !== Boolean(b.pin)) return a.pin ? -1 : 1;
    const diff = new Date(b.actualizado || b.creado || b.fechaSubida || 0).getTime() - new Date(a.actualizado || a.creado || a.fechaSubida || 0).getTime();
    return diff || String(b.id || '').localeCompare(String(a.id || ''));
  });
}

function fusionarSemillas(remotos = []) {
  let huboCambios = false;
  const mapaSem = new Map(IMAGENES_SEMILLA.map((s) => [s.url || s.id, normalizarImagen(s)]));
  const actualizados = remotos.map((img) => {
    const sem = mapaSem.get(img.url) || mapaSem.get(img.id);
    if (sem && (sem.pesoKb !== img.pesoKb || sem.dimensiones !== img.dimensiones || sem.categoria !== img.categoria)) {
      huboCambios = true;
      return { ...img, pesoKb: sem.pesoKb, dimensiones: sem.dimensiones, categoria: img.categoria || sem.categoria, actualizado: sem.actualizado };
    }
    return img;
  });
  const existentes = new Set(actualizados.map((i) => i.url || i.id));
  const faltantes = IMAGENES_SEMILLA.filter((s) => !existentes.has(s.url) && !existentes.has(s.id)).map(normalizarImagen);
  if (faltantes.length > 0) huboCambios = true;
  return { lista: [...actualizados, ...faltantes], huboCambios };
}

export function obtenerImagenesGaleria(incluirEliminadas = false) {
  const guardadas = getls(STORAGE_KEY);
  if (Array.isArray(guardadas) && guardadas.length > 0) {
    const { lista, huboCambios } = fusionarSemillas(guardadas.map(normalizarImagen));
    if (huboCambios) savels(STORAGE_KEY, lista);
    verificarSyncBackground();
    return ordenarGaleria(incluirEliminadas ? lista : lista.filter(esVisible));
  }
  const inicial = IMAGENES_SEMILLA.map(normalizarImagen);
  savels(STORAGE_KEY, inicial);
  verificarSyncBackground(true);
  return ordenarGaleria(incluirEliminadas ? inicial : inicial.filter(esVisible));
}

export async function sincronizarGaleriaD1(forzar = false) {
  if (_sincronizando) return obtenerImagenesGaleria();
  const ahora = Date.now();
  const ultimo = parseInt(getls(CACHE_KEY) || '0', 10);
  if (!forzar && ultimo && (ahora - ultimo) < CACHE_TTL_MS) return obtenerImagenesGaleria();

  _sincronizando = true;
  try {
    const rawRemotos = await leerD1('galeria');
    const itemsRemotos = Array.isArray(rawRemotos) ? rawRemotos.map(normalizarImagen) : [];
    const { lista, huboCambios } = itemsRemotos.length
      ? fusionarSemillas(itemsRemotos)
      : { lista: IMAGENES_SEMILLA.map(normalizarImagen), huboCambios: true };

    savels(CACHE_KEY, String(ahora));
    if ((forzar && !itemsRemotos.length) || huboCambios) {
      await actualizarCentral({
        modulo: 'galeria',
        coleccion: COLECCION_GALERIA,
        storageKey: STORAGE_KEY,
        evento: EVENTO_GALERIA_ACTUALIZADA,
        items: lista,
        listaStorage: lista,
        redeploy: false,
        forzarWrite: true,
        mensajeExito: ''
      });
    } else {
      savels(STORAGE_KEY, lista);
      window.dispatchEvent(new CustomEvent(EVENTO_GALERIA_ACTUALIZADA, { detail: lista }));
    }
    return ordenarGaleria(lista.filter(esVisible));
  } catch (err) {
    console.warn('[dataGaleria] D1 sync:', err?.message || err);
    return obtenerImagenesGaleria();
  } finally {
    _sincronizando = false;
  }
}

function verificarSyncBackground(forzar = false) {
  if (typeof window === 'undefined') return;
  setTimeout(() => { sincronizarGaleriaD1(forzar).catch(() => {}); }, 200);
}

async function persistir(lista, itemIndividual = null) {
  savels(CACHE_KEY, String(Date.now()));
  await actualizarCentral({
    modulo: 'galeria',
    coleccion: COLECCION_GALERIA,
    docId: itemIndividual?.id || DOC_GALERIA_ID,
    storageKey: STORAGE_KEY,
    evento: EVENTO_GALERIA_ACTUALIZADA,
    datos: itemIndividual || {},
    items: itemIndividual ? undefined : lista,
    listaStorage: lista,
    redeploy: false,
    forzarWrite: true,
    mensajeExito: ''
  });
}

export async function subirImagenGaleria(file, categoria = 'consultorio') {
  const catLimpia = String(categoria || 'consultorio').trim().toLowerCase() || 'consultorio';
  const res = await subirImagenR2(file, catLimpia, { autoWebP: true, maxAncho: 1920, calidad: 0.85 });
  const base = String(file.name || 'imagen').replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim();
  const titulo = base ? `${base.charAt(0).toUpperCase()}${base.slice(1)}` : 'Consultorio América Perú';
  const ahoraIso = ahoraUtc();

  const nueva = normalizarImagen({
    id: crypto?.randomUUID ? crypto.randomUUID() : `img_${Date.now()}`,
    origen: 'r2',
    nombre: res.key || `${base || 'imagen'}.webp`,
    titulo,
    alt: titulo,
    url: res.url,
    categoria: catLimpia,
    pesoKb: res.pesoKb || Math.max(1, Math.round(file.size / 1024)),
    dimensiones: res.dimensiones || 'WebP HD',
    pin: false,
    estado: 'publicado',
    userId: obtenerUsuarioActualId(),
    publicado: hoySlash(),
    creado: ahoraIso,
    actualizado: ahoraIso
  });

  const lista = (getls(STORAGE_KEY) || IMAGENES_SEMILLA).map(normalizarImagen);
  lista.unshift(nueva);
  await persistir(lista, nueva);
  return nueva;
}

export async function actualizarImagenCompleta(id, cambios = {}) {
  const lista = (getls(STORAGE_KEY) || IMAGENES_SEMILLA).map(normalizarImagen);
  const idx = lista.findIndex((img) => img.id === id);
  if (idx < 0) return null;
  lista[idx] = { ...lista[idx], ...cambios, id, actualizado: ahoraUtc() };
  await persistir(lista, lista[idx]);
  return lista[idx];
}

export async function eliminarImagenGaleria(id) {
  const lista = (getls(STORAGE_KEY) || IMAGENES_SEMILLA).map(normalizarImagen);
  const nuevaLista = lista.filter((img) => img.id !== id);
  savels(CACHE_KEY, String(Date.now()));
  await eliminarCentral({
    modulo: 'galeria',
    coleccion: COLECCION_GALERIA,
    docId: id,
    storageKey: STORAGE_KEY,
    evento: EVENTO_GALERIA_ACTUALIZADA,
    listaActualizada: nuevaLista,
    redeploy: false,
    mensajeExito: ''
  });
  return ordenarGaleria(nuevaLista.filter(esVisible));
}
