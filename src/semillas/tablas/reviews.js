// src/semillas/tablas/reviews.js
// Tabla dedicada: reviews (15 columnas · UUID PK + reviewId 70001+ · 0 AUTOINCREMENT · 0 sqlite_sequence)
import { ahoraUtc, toIsoUtc, batchUpsertFilas, construirCreateTableSQL } from './motor.js';

export const BASE_REVIEW_ID = 70001;
export const ESTADOS_REVIEW = new Set(['aprobada', 'oculta']);

const esUuid = (v = '') => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(v || '').trim());

export const TABLA_REVIEWS = {
  nombre: 'reviews',
  pk: 'id',
  columnas: {
    id: 'TEXT NOT NULL',
    reviewId: "TEXT NOT NULL DEFAULT ''",
    slug: "TEXT NOT NULL DEFAULT ''",
    autorNombre: "TEXT NOT NULL DEFAULT ''",
    ciudad: "TEXT NOT NULL DEFAULT ''",
    autorEmail: "TEXT NOT NULL DEFAULT ''",
    rating: 'INTEGER NOT NULL DEFAULT 5',
    comentario: "TEXT NOT NULL DEFAULT ''",
    respuestaGestor: "TEXT NOT NULL DEFAULT ''",
    respondido: "TEXT NOT NULL DEFAULT ''",
    verificada: 'INTEGER NOT NULL DEFAULT 0',
    estado: "TEXT NOT NULL DEFAULT 'aprobada'",
    ipHash: "TEXT NOT NULL DEFAULT ''",
    creado: 'TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP',
    actualizado: 'TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP'
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_reviews_slug_estado ON reviews(slug, estado, creado DESC)',
    'CREATE INDEX IF NOT EXISTS idx_reviews_estado_fecha ON reviews(estado, creado DESC)',
    'CREATE INDEX IF NOT EXISTS idx_reviews_reviewId ON reviews(reviewId)'
  ],
  async migrarTabla(db, actuales) {
    if (!actuales.size) return false;
    const ddlRow = await db
      .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'reviews' LIMIT 1`)
      .first()
      .catch(() => null);
    const tieneAutoInc = /\bAUTOINCREMENT\b/i.test(ddlRow?.sql || '');
    if (!tieneAutoInc && actuales.has('reviewId')) return false;

    const { results: viejas = [] } = await db
      .prepare(`SELECT * FROM reviews ORDER BY creado ASC`)
      .all()
      .catch(() => ({ results: [] }));

    await db.prepare(`DROP TABLE IF EXISTS reviews`).run();
    await db.prepare(construirCreateTableSQL(TABLA_REVIEWS)).run();

    const tieneSeq = await db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence' LIMIT 1`)
      .first()
      .catch(() => null);
    if (tieneSeq) {
      await db.prepare(`DELETE FROM sqlite_sequence WHERE name = 'reviews'`).run().catch(() => {});
    }

    let seq = BASE_REVIEW_ID;
    const filasMigrar = viejas.filter(Boolean).map((r) => ({
      id: esUuid(r.id) ? String(r.id) : crypto.randomUUID(),
      reviewId: /^\d+$/.test(String(r.reviewId || '')) ? String(r.reviewId) : String(seq++),
      slug: String(r.slug || ''),
      autorNombre: String(r.autorNombre || ''),
      ciudad: String(r.ciudad || ''),
      autorEmail: String(r.autorEmail || ''),
      rating: Math.max(1, Math.min(5, Number(r.rating || 5))),
      comentario: String(r.comentario || ''),
      respuestaGestor: String(r.respuestaGestor || ''),
      respondido: r.respondido ? toIsoUtc(r.respondido, '') : '',
      verificada: r.verificada ? 1 : 0,
      estado: ESTADOS_REVIEW.has(r.estado) ? r.estado : 'aprobada',
      ipHash: String(r.ipHash || ''),
      creado: toIsoUtc(r.creado),
      actualizado: toIsoUtc(r.actualizado)
    }));

    if (filasMigrar.length) {
      await batchUpsertFilas(db, 'reviews', 'id', filasMigrar);
    }
    return true;
  }
};

export async function generarSiguienteReviewIdD1(db) {
  if (!db) return String(BASE_REVIEW_ID);
  const row = await db
    .prepare(`SELECT MAX(CAST(reviewId AS INTEGER)) AS maxId FROM reviews WHERE reviewId GLOB '[0-9]*'`)
    .first()
    .catch(() => null);
  const maxNum = Number(row?.maxId || 0);
  return String((maxNum >= BASE_REVIEW_ID ? maxNum : BASE_REVIEW_ID - 1) + 1);
}

export function filaReviewADto(r = {}) {
  return {
    id: String(r.id || ''),
    reviewId: String(r.reviewId || ''),
    slug: String(r.slug || ''),
    autorNombre: String(r.autorNombre || ''),
    ciudad: String(r.ciudad || ''),
    ...(r.autorEmail ? { autorEmail: String(r.autorEmail) } : {}),
    rating: Math.max(1, Math.min(5, Number(r.rating || 5))),
    comentario: String(r.comentario || ''),
    respuestaGestor: String(r.respuestaGestor || ''),
    respondido: r.respondido ? toIsoUtc(r.respondido, '') : '',
    verificada: Boolean(r.verificada),
    estado: ESTADOS_REVIEW.has(r.estado) ? r.estado : 'aprobada',
    creado: r.creado ? toIsoUtc(r.creado, ahoraUtc()) : '',
    actualizado: r.actualizado ? toIsoUtc(r.actualizado, ahoraUtc()) : '',
    ...(r.revNum !== undefined ? { revNum: Number(r.revNum) } : {})
  };
}

export async function crearTablaReviewsSiFalta(db) {
  await db.prepare(construirCreateTableSQL(TABLA_REVIEWS)).run();
  for (const idx of TABLA_REVIEWS.indices) await db.prepare(idx).run();
}
