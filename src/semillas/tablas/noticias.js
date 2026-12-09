// src/semillas/tablas/noticias.js
// Tabla dedicada: noticias (PK compuesta: id + lang, 100% camelCase, DEFAULT CURRENT_TIMESTAMP, 0 columnas vacías)
import { pickLang, ahoraUtc, toIsoUtc, cleanUserId, detectarIdiomas, upsertFilaPlana, construirCreateTableSQL } from './motor.js';

export const TABLA_NOTICIAS = {
  nombre: 'noticias',
  pk: ['id', 'lang'],
  columnas: {
    id: "TEXT NOT NULL",
    lang: "TEXT NOT NULL DEFAULT 'es'",
    likes: "INTEGER NOT NULL DEFAULT 0",
    pin: "INTEGER NOT NULL DEFAULT 0",
    activo: "INTEGER NOT NULL DEFAULT 1",
    estado: "TEXT NOT NULL DEFAULT 'activo'",
    badge: "TEXT DEFAULT ''",
    titulo: "TEXT NOT NULL DEFAULT ''",
    descripcion: "TEXT DEFAULT ''",
    flyerImg: "TEXT DEFAULT ''",
    thumbImg: "TEXT DEFAULT ''",
    fechaTexto: "TEXT DEFAULT ''",
    fechaInicio: "TEXT DEFAULT ''",
    fechaFin: "TEXT DEFAULT ''",
    estadoTexto: "TEXT DEFAULT ''",
    wsMsg: "TEXT DEFAULT ''",
    userId: "TEXT DEFAULT ''",
    creado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP",
    actualizado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_noticias_lang ON noticias(lang, activo, pin DESC, actualizado DESC)'
  ],
  async migrarTabla(db, actuales) {
    if (!actuales.size) return false;
    const ddlRow = await db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'noticias' LIMIT 1`).first().catch(() => null);
    if (!ddlRow?.sql || /creado\s+TEXT\s+NOT\s+NULL\s+DEFAULT\s+CURRENT_TIMESTAMP/i.test(ddlRow.sql)) return false;

    const { results: filas = [] } = await db.prepare(`SELECT * FROM noticias`).all().catch(() => ({ results: [] }));
    await db.prepare(`DROP TABLE IF EXISTS noticias`).run();
    await db.prepare(construirCreateTableSQL(TABLA_NOTICIAS)).run();

    for (const r of filas) {
      if (!r?.id) continue;
      await upsertFilaPlana(db, 'noticias', ['id', 'lang'], {
        id: String(r.id),
        lang: String(r.lang || 'es'),
        likes: Number(r.likes || 0),
        pin: r.pin ? 1 : 0,
        activo: r.activo === 0 ? 0 : 1,
        estado: String(r.estado || 'activo'),
        badge: String(r.badge || 'Campaña'),
        titulo: String(r.titulo || ''),
        descripcion: String(r.descripcion || ''),
        flyerImg: String(r.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
        thumbImg: String(r.thumbImg || r.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
        fechaTexto: String(r.fechaTexto || ''),
        fechaInicio: String(r.fechaInicio || '').replace(/-/g, '/'),
        fechaFin: String(r.fechaFin || '').replace(/-/g, '/'),
        estadoTexto: String(r.estadoTexto || ''),
        wsMsg: String(r.wsMsg || ''),
        userId: cleanUserId(r.userId),
        creado: toIsoUtc(r.creado),
        actualizado: toIsoUtc(r.actualizado)
      });
    }
    return true;
  }
};

export function armarNoticiasDesdeFilas(rows = []) {
  const grupos = new Map();
  for (const r of rows) {
    if (!r?.id) continue;
    if (!grupos.has(r.id)) grupos.set(r.id, []);
    grupos.get(r.id).push(r);
  }
  const salida = [];
  for (const [id, lista] of grupos.entries()) {
    const esRow = lista.find((x) => x.lang === 'es') || lista[0];
    const mapOf = (col) => Object.fromEntries(lista.map((x) => [x.lang, x[col] || esRow[col] || '']));
    salida.push({
      id,
      likes: Number(esRow.likes || 0),
      pin: Boolean(esRow.pin),
      activo: Boolean(esRow.activo),
      estadoTipo: esRow.estado || 'activo',
      badge: mapOf('badge'),
      titulo: mapOf('titulo'),
      descripcion: mapOf('descripcion'),
      flyerImg: esRow.flyerImg || '/imgwii/psicologa-sofia-consulta.webp',
      thumbImg: esRow.thumbImg || esRow.flyerImg || '/imgwii/psicologa-sofia-consulta.webp',
      fecha: mapOf('fechaTexto'),
      fechaInicio: (esRow.fechaInicio || '').replace(/-/g, '/'),
      fechaFin: (esRow.fechaFin || '').replace(/-/g, '/'),
      estado: mapOf('estadoTexto'),
      wsMsg: mapOf('wsMsg'),
      userId: cleanUserId(esRow.userId),
      creado: esRow.creado ? toIsoUtc(esRow.creado) : '',
      actualizado: esRow.actualizado ? toIsoUtc(esRow.actualizado) : ''
    });
  }
  return salida.sort((a, b) => (Boolean(b.pin) - Boolean(a.pin)) || String(b.actualizado || '').localeCompare(String(a.actualizado || '')));
}

export async function guardarNoticiaD1(db, item = {}, uid = '') {
  const nowIso = ahoraUtc();
  const creadoIso = toIsoUtc(item.creado, nowIso);
  const id = String(item.id || `nt_${crypto.randomUUID().slice(0, 8)}`).trim();
  const langs = detectarIdiomas(item, [item.titulo, item.descripcion]);
  const ownerId = cleanUserId(item.userId) || cleanUserId(uid);

  for (const lang of langs) {
    await upsertFilaPlana(db, 'noticias', ['id', 'lang'], {
      id,
      lang,
      likes: Number(item.likes || 0),
      pin: item.pin ? 1 : 0,
      activo: item.activo === false ? 0 : 1,
      estado: String(item.estadoTipo || 'activo'),
      badge: String(pickLang(item.badge, lang, 'Campaña')),
      titulo: String(pickLang(item.titulo, lang, '')),
      descripcion: String(pickLang(item.descripcion, lang, '')),
      flyerImg: String(item.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
      thumbImg: String(item.thumbImg || item.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
      fechaTexto: String(pickLang(item.fecha, lang, '')),
      fechaInicio: String(item.fechaInicio || '').replace(/-/g, '/'),
      fechaFin: String(item.fechaFin || '').replace(/-/g, '/'),
      estadoTexto: String(pickLang(item.estado, lang, '')),
      wsMsg: String(pickLang(item.wsMsg, lang, '')),
      userId: ownerId,
      creado: creadoIso,
      actualizado: nowIso
    }, ['likes', 'creado']);
  }

  const metrics = await db.prepare(`SELECT likes, creado FROM noticias WHERE id = ? LIMIT 1`).bind(id).first().catch(() => null);
  return {
    ...item,
    id,
    userId: ownerId,
    likes: Number(metrics?.likes ?? item.likes ?? 0),
    creado: metrics?.creado ? toIsoUtc(metrics.creado, creadoIso) : creadoIso,
    actualizado: nowIso
  };
}
