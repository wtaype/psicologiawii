// src/semillas/tablas/galeria.js
// Tabla dedicada: galeria (15 columnas · galeriaId 60001+ · 100% camelCase · solo estado 'publicado'|'archivado' · 1 solo db.batch)
import { ahoraUtc, hoyLocalSlash, toIsoUtc, cleanUserId, batchUpsertFilas } from './motor.js';

export const BASE_GALERIA_ID = 60001;

const esUuid = (v = '') => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(v || '').trim());

const normalizarEstadoGaleria = (estado = '') => {
  const e = String(estado || '').trim().toLowerCase();
  return (e === 'eliminado' || e === 'archivado' || e === 'inactivo') ? 'archivado' : 'publicado';
};

export const TABLA_GALERIA = {
  nombre: 'galeria',
  pk: 'id',
  columnas: {
    id: "TEXT NOT NULL",
    galeriaId: "TEXT NOT NULL DEFAULT ''",
    pin: "INTEGER NOT NULL DEFAULT 0",
    estado: "TEXT NOT NULL DEFAULT 'publicado'",
    categoria: "TEXT NOT NULL DEFAULT 'otros'",
    nombre: "TEXT NOT NULL DEFAULT ''",
    titulo: "TEXT NOT NULL DEFAULT ''",
    alt: "TEXT DEFAULT ''",
    url: "TEXT NOT NULL DEFAULT ''",
    pesoKb: "REAL NOT NULL DEFAULT 38",
    dimensiones: "TEXT DEFAULT 'Optimizado WebP'",
    publicado: "TEXT DEFAULT ''",
    userId: "TEXT DEFAULT ''",
    creado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP",
    actualizado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_galeria_estado ON galeria(estado, pin DESC, actualizado DESC)',
    'CREATE INDEX IF NOT EXISTS idx_galeria_cat ON galeria(categoria, estado)',
    'CREATE INDEX IF NOT EXISTS idx_galeria_url ON galeria(url)'
  ]
};

export function filaGaleriaADto(r = {}) {
  const pubSlash = r.publicado || (r.creado ? toIsoUtc(r.creado).slice(0, 10).replace(/-/g, '/') : '');
  return {
    id: String(r.id || ''),
    galeriaId: String(r.galeriaId || ''),
    pin: Boolean(r.pin),
    estado: normalizarEstadoGaleria(r.estado),
    categoria: r.categoria || 'otros',
    nombre: r.nombre || 'imagen.webp',
    titulo: r.titulo || 'Fotografía Oficial',
    alt: r.alt || '',
    url: r.url || '',
    pesoKb: Number(r.pesoKb ?? 38),
    dimensiones: r.dimensiones || 'Optimizado WebP',
    publicado: pubSlash,
    fecha: pubSlash,
    fechaSubida: pubSlash ? pubSlash.replace(/\//g, '-') : '',
    userId: cleanUserId(r.userId),
    creado: r.creado ? toIsoUtc(r.creado) : '',
    actualizado: r.actualizado ? toIsoUtc(r.actualizado) : ''
  };
}

function prepararFilaGaleria(img = {}, { id, galeriaId, uid = '', tz = '', nowIso = ahoraUtc() }) {
  const pubRaw = img.publicado || img.fecha || (img.fechaSubida ? String(img.fechaSubida).replace(/-/g, '/') : '');
  return {
    id,
    galeriaId: String(galeriaId || ''),
    pin: img.pin ? 1 : 0,
    estado: normalizarEstadoGaleria(img.estado),
    categoria: String(img.categoria || 'otros'),
    nombre: String(img.nombre || 'imagen.webp'),
    titulo: String(img.titulo || 'Fotografía Oficial'),
    alt: String(img.alt || ''),
    url: String(img.url || ''),
    pesoKb: Number(img.pesoKb ?? 38),
    dimensiones: String(img.dimensiones || 'Optimizado WebP'),
    publicado: pubRaw ? String(pubRaw).replace(/-/g, '/') : hoyLocalSlash(tz),
    userId: cleanUserId(img.userId) || cleanUserId(uid),
    creado: toIsoUtc(img.creado, nowIso),
    actualizado: nowIso
  };
}

export async function guardarGaleriaLoteD1(db, items = [], uid = '', tz = '') {
  if (!Array.isArray(items) || !items.length) return [];
  const { results: prev = [] } = await db.prepare(`SELECT id, galeriaId, url FROM galeria`).all().catch(() => ({ results: [] }));
  const porId = new Map(prev.map((r) => [String(r.id), r]));
  const porUrl = new Map(prev.filter((r) => r.url).map((r) => [String(r.url), r]));
  let maxNum = prev.reduce((mx, r) => Math.max(mx, parseInt(String(r.galeriaId || '0'), 10) || 0), BASE_GALERIA_ID - 1);

  const nowIso = ahoraUtc();
  const filas = items
    .filter((img) => img && typeof img === 'object' && img.url)
    .map((img) => {
      const match = (img.id && porId.get(String(img.id))) || porUrl.get(String(img.url));
      const idFinal = match?.id || (esUuid(img.id) ? img.id : crypto.randomUUID());
      let gid = String(img.galeriaId || match?.galeriaId || '').trim();
      if (!gid) gid = String(++maxNum);
      else maxNum = Math.max(maxNum, parseInt(gid, 10) || 0);
      return prepararFilaGaleria(img, { id: idFinal, galeriaId: gid, uid, tz, nowIso });
    });

  await batchUpsertFilas(db, 'galeria', 'id', filas, ['creado']);
  return filas.map(filaGaleriaADto);
}

export async function guardarGaleriaD1(db, img = {}, uid = '', tz = '') {
  const res = await guardarGaleriaLoteD1(db, [img], uid, tz);
  return res[0] || null;
}
