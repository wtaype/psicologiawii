// src/core/servicios/r2Storage.js
// ☁️ Conector R2 Nativo vía Cloudflare Worker Binding (env.MEDIA) + Compresión WebP Canvas
// 0 claves S3 en navegador · 0 SigV4 · Auth automático con Firebase ID Token
import { obtenerHeadersGestor } from './firebase.js';

const ENDPOINT_MEDIA = '/api/gestor/media';

async function getAuthHeader() {
  const headers = await obtenerHeadersGestor(false);
  if (!headers) throw new Error('Inicia sesión como gestor para administrar imágenes R2.');
  return headers;
}

/** Convierte imágenes a formato .webp en el navegador mediante Canvas HTML5 (max 1920px). */
export async function convertirAWebP(file, maxAncho = 1920, calidad = 0.85) {
  if (!file) throw new Error('No se proporcionó ningún archivo para procesar');
  if (file.type && !file.type.startsWith('image/')) {
    return { file, dimensiones: 'Original', pesoKb: Math.max(1, Math.round(file.size / 1024)) };
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxAncho) {
        height = Math.round((height * maxAncho) / width);
        width = maxAncho;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);
      }
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error('Fallo al comprimir la imagen en WebP'));
          const base = (file.name || 'imagen').replace(/\.[^/.]+$/, '').toLowerCase().replace(/[^a-z0-9-_]/g, '-');
          const webpFile = new File([blob], `${base}.webp`, { type: 'image/webp' });
          resolve({
            file: webpFile,
            dimensiones: `${width}x${height}`,
            pesoKb: Math.max(1, Math.round(webpFile.size / 1024))
          });
        },
        'image/webp',
        calidad
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo decodificar la imagen en el navegador'));
    };
    img.src = url;
  });
}

/** Comprime a WebP y sube directo al Worker (/api/gestor/media -> R2 Binding MEDIA). */
export async function subirImagenR2(file, carpeta = 'general', opciones = {}) {
  if (!file) throw new Error('No se ha proporcionado ningún archivo para subir');
  const { autoWebP = true, maxAncho = 1920, calidad = 0.85, fileName = '' } = opciones;

  let archivoFinal = file;
  let dimensiones = 'Optimizado WebP';
  let pesoKb = Math.max(1, Math.round(file.size / 1024));

  if (autoWebP && file.type?.startsWith('image/') && !file.type.includes('svg')) {
    try {
      const resWebP = await convertirAWebP(file, maxAncho, calidad);
      archivoFinal = resWebP.file;
      dimensiones = resWebP.dimensiones;
      pesoKb = resWebP.pesoKb;
    } catch {}
  }

  const baseOrig = (archivoFinal.name || '')
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  const form = new FormData();
  form.append('file', archivoFinal);
  form.append('carpeta', String(carpeta || 'general').replace(/[^a-z0-9/_-]/gi, '-'));
  if (baseOrig) form.append('nombre', baseOrig);
  if (fileName) form.append('key', fileName);

  const headers = await getAuthHeader();
  const res = await fetch(ENDPOINT_MEDIA, { method: 'POST', headers, body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Error subiendo a R2 (${res.status}). Despliega el Worker con binding MEDIA.`);
  }

  return { ok: true, url: data.url, key: data.key, size: data.size, pesoKb, dimensiones };
}

/** Lista objetos del bucket R2 vía Worker (/api/gestor/media). */
export async function listarObjetosR2(prefix = '') {
  const headers = await getAuthHeader();
  const qs = prefix ? `?prefix=${encodeURIComponent(prefix)}` : '';
  const res = await fetch(`${ENDPOINT_MEDIA}${qs}`, { headers });
  const data = await res.json().catch(() => ({}));
  return res.ok && data?.ok ? data.objetos || [] : [];
}

/** Elimina físicamente un objeto de R2 vía Worker (/api/gestor/media). */
export async function eliminarObjetoR2(key) {
  if (!key) throw new Error('Se requiere la clave del archivo para eliminar');
  const headers = await getAuthHeader();
  const res = await fetch(`${ENDPOINT_MEDIA}?key=${encodeURIComponent(key)}`, { method: 'DELETE', headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) throw new Error(data?.error || `Error eliminando ${key}`);
  return { ok: true, key };
}
