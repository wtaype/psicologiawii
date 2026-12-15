// src/semillas/tablas/noticias.js
// Tabla dedicada: noticias (PK compuesta: id + lang, 100% camelCase, solo estado 'activo'|'suspendido'|'finalizado', 0 columna activo)
import { pickLang, ahoraUtc, toIsoUtc, cleanUserId, detectarIdiomas, batchUpsertFilas, construirCreateTableSQL } from './motor.js';

const normalizarEstadoNoticia = (estado, activo) => {
  if (activo === false || activo === 0) return 'finalizado';
  const e = String(estado || 'activo').trim().toLowerCase();
  return e || 'activo';
};

const normalizarGaleriaNoticia = (raw, fallbackUrl = '') => {
  let arr = raw;
  if (typeof arr === 'string') {
    try { arr = JSON.parse(arr); } catch { arr = []; }
  }
  const seen = new Set();
  const out = [];
  for (const item of (Array.isArray(arr) ? arr : [])) {
    const src = String(typeof item === 'string' ? item : (item?.src || item?.url || '')).trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    out.push({ src, alt: String(typeof item === 'object' ? (item?.alt || '') : '').trim() });
  }
  if (!out.length && fallbackUrl) out.push({ src: String(fallbackUrl).trim(), alt: '' });
  return out;
};

export const TABLA_NOTICIAS = {
  nombre: 'noticias',
  pk: ['id', 'lang'],
  columnas: {
    id: "TEXT NOT NULL",
    lang: "TEXT NOT NULL DEFAULT 'es'",
    likes: "INTEGER NOT NULL DEFAULT 0",
    pin: "INTEGER NOT NULL DEFAULT 0",
    estado: "TEXT NOT NULL DEFAULT 'activo'",
    badge: "TEXT DEFAULT ''",
    titulo: "TEXT NOT NULL DEFAULT ''",
    descripcion: "TEXT DEFAULT ''",
    flyerImg: "TEXT DEFAULT ''",
    thumbImg: "TEXT DEFAULT ''",
    galeria: "TEXT NOT NULL DEFAULT '[]'",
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
    'CREATE INDEX IF NOT EXISTS idx_noticias_lang ON noticias(lang, estado, pin DESC, actualizado DESC)'
  ],
  async migrarTabla(db, actuales) {
    if (!actuales.size) return false;
    const tieneActivoLegacy = actuales.has('activo');
    const ddlRow = !tieneActivoLegacy
      ? await db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'noticias' LIMIT 1`).first().catch(() => null)
      : null;
    const faltaCurrentTs = Boolean(ddlRow?.sql && !/creado\s+TEXT\s+NOT\s+NULL\s+DEFAULT\s+CURRENT_TIMESTAMP/i.test(ddlRow.sql));
    if (!tieneActivoLegacy && !faltaCurrentTs) return false;

    const { results: filas = [] } = await db.prepare(`SELECT * FROM noticias`).all().catch(() => ({ results: [] }));
    await db.prepare(`DROP TABLE IF EXISTS noticias`).run();
    await db.prepare(construirCreateTableSQL(TABLA_NOTICIAS)).run();

    const filasMigrar = filas
      .filter((r) => r?.id)
      .map((r) => ({
        id: String(r.id),
        lang: String(r.lang || 'es'),
        likes: Number(r.likes || 0),
        pin: r.pin ? 1 : 0,
        estado: normalizarEstadoNoticia(r.estado, r.activo),
        badge: String(r.badge || 'Campaña'),
        titulo: String(r.titulo || ''),
        descripcion: String(r.descripcion || ''),
        flyerImg: String(r.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
        thumbImg: String(r.thumbImg || r.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
        galeria: JSON.stringify(normalizarGaleriaNoticia(r.galeria, r.flyerImg || '/imgwii/psicologa-sofia-consulta.webp')),
        fechaTexto: String(r.fechaTexto || ''),
        fechaInicio: String(r.fechaInicio || '').replace(/-/g, '/'),
        fechaFin: String(r.fechaFin || '').replace(/-/g, '/'),
        estadoTexto: String(r.estadoTexto || ''),
        wsMsg: String(r.wsMsg || ''),
        userId: cleanUserId(r.userId),
        creado: toIsoUtc(r.creado),
        actualizado: toIsoUtc(r.actualizado)
      }));

    await batchUpsertFilas(db, 'noticias', ['id', 'lang'], filasMigrar);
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
      estadoTipo: normalizarEstadoNoticia(esRow.estado, esRow.activo),
      badge: mapOf('badge'),
      titulo: mapOf('titulo'),
      descripcion: mapOf('descripcion'),
      flyerImg: esRow.flyerImg || '/imgwii/psicologa-sofia-consulta.webp',
      thumbImg: esRow.thumbImg || esRow.flyerImg || '/imgwii/psicologa-sofia-consulta.webp',
      galeria: normalizarGaleriaNoticia(esRow.galeria, esRow.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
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

export async function guardarNoticiasLoteD1(db, items = [], uid = '') {
  const lista = (Array.isArray(items) ? items : [items]).filter((x) => x && typeof x === 'object');
  if (!lista.length) return [];

  const { results: actuales = [] } = await db
    .prepare(`SELECT id, MAX(likes) AS likes, MIN(creado) AS creado FROM noticias GROUP BY id`)
    .all()
    .catch(() => ({ results: [] }));
  const prevMap = new Map(actuales.map((r) => [r.id, r]));

  const nowIso = ahoraUtc();
  const filasUpsert = [];
  const salida = [];

  for (const item of lista) {
    const creadoIso = toIsoUtc(item.creado, nowIso);
    const id = String(item.id || `nt_${crypto.randomUUID().slice(0, 8)}`).trim();
    const langs = detectarIdiomas(item, [item.titulo, item.descripcion]);
    const ownerId = cleanUserId(item.userId) || cleanUserId(uid);
    const estadoTipo = normalizarEstadoNoticia(item.estadoTipo, item.activo);
    const prev = prevMap.get(id);

    for (const lang of langs) {
      filasUpsert.push({
        id,
        lang,
        likes: Number(item.likes || 0),
        pin: item.pin ? 1 : 0,
        estado: estadoTipo,
        badge: String(pickLang(item.badge, lang, 'Campaña')),
        titulo: String(pickLang(item.titulo, lang, '')),
        descripcion: String(pickLang(item.descripcion, lang, '')),
        flyerImg: String(item.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
        thumbImg: String(item.thumbImg || item.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
        galeria: JSON.stringify(normalizarGaleriaNoticia(item.galeria, item.flyerImg || '/imgwii/psicologa-sofia-consulta.webp')),
        fechaTexto: String(pickLang(item.fecha, lang, '')),
        fechaInicio: String(item.fechaInicio || '').replace(/-/g, '/'),
        fechaFin: String(item.fechaFin || '').replace(/-/g, '/'),
        estadoTexto: String(pickLang(item.estado, lang, '')),
        wsMsg: String(pickLang(item.wsMsg, lang, '')),
        userId: ownerId,
        creado: creadoIso,
        actualizado: nowIso
      });
    }

    salida.push({
      ...item,
      id,
      estadoTipo,
      userId: ownerId,
      likes: Number(prev?.likes ?? item.likes ?? 0),
      creado: prev?.creado ? toIsoUtc(prev.creado, creadoIso) : creadoIso,
      actualizado: nowIso
    });
  }

  await batchUpsertFilas(db, 'noticias', ['id', 'lang'], filasUpsert, ['likes', 'creado']);
  return salida;
}

export async function guardarNoticiaD1(db, item = {}, uid = '') {
  const [guardado] = await guardarNoticiasLoteD1(db, [item], uid);
  return guardado;
}
