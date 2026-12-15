// src/semillas/tablas/reviews.js
// Tabla dedicada: reviews (100% camelCase · auto-aprobadas · notificación inmediata por correo)
import { ahoraUtc, toIsoUtc, construirCreateTableSQL } from './motor.js';

export const ESTADOS_REVIEW = new Set(['aprobada', 'oculta']);

export const TABLA_REVIEWS = {
  nombre: 'reviews',
  pk: 'id',
  columnas: {
    id: 'INTEGER PRIMARY KEY AUTOINCREMENT',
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
    'CREATE INDEX IF NOT EXISTS idx_reviews_estado_fecha ON reviews(estado, creado DESC)'
  ],
  async migrarTabla() {
    return false;
  }
};

export function filaReviewADto(r = {}) {
  return {
    id: Number(r.id || 0),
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
