// src/semillas/tablas/servicios.js
// Tabla: servicios (100% camelCase, 24 columnas, servicioId desde 50001+, solo estado 'publicado'|'borrador')
import { toPipe, fromPipe, pickLang, ahoraUtc, hoyLocalSlash, toIsoUtc, cleanUserId, detectarIdiomas, upsertFilaPlana, construirCreateTableSQL } from './motor.js';

export const BASE_SERVICIO_ID = 50001;

const esUuid = (v = '') => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(v || '').trim());
const normalizarEstadoServicio = (estado, activo) =>
  (estado === 'borrador' || estado === 'pausado' || activo === false || activo === 0) ? 'borrador' : 'publicado';

const toSlugClean = (s = '') => String(s || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)+/g, '');

export const TABLA_SERVICIOS = {
  nombre: 'servicios',
  pk: 'id',
  columnas: {
    id: "TEXT NOT NULL",
    servicioId: "TEXT DEFAULT ''",
    orden: "INTEGER NOT NULL DEFAULT 1",
    pin: "INTEGER NOT NULL DEFAULT 0",
    estado: "TEXT NOT NULL DEFAULT 'publicado'",
    lang: "TEXT NOT NULL DEFAULT 'es'",
    langId: "TEXT DEFAULT ''",
    slug: "TEXT NOT NULL DEFAULT ''",
    tipo: "TEXT NOT NULL DEFAULT 'psicologia'",
    precioPEN: "REAL NOT NULL DEFAULT 85",
    nombre: "TEXT NOT NULL DEFAULT ''",
    descripcion: "TEXT DEFAULT ''",
    duracion: "TEXT DEFAULT '50 min'",
    enfoque: "TEXT DEFAULT ''",
    publico: "TEXT DEFAULT ''",
    modalidad: "TEXT DEFAULT ''",
    badge: "TEXT DEFAULT ''",
    tagClase: "TEXT DEFAULT 'badge-serenidad'",
    garantias: "TEXT DEFAULT ''",
    imagen: "TEXT DEFAULT ''",
    publicado: "TEXT DEFAULT ''",
    userId: "TEXT DEFAULT ''",
    creado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP",
    actualizado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_servicios_lang ON servicios(lang, estado, orden ASC)',
    'CREATE INDEX IF NOT EXISTS idx_servicios_slug ON servicios(lang, slug)',
    'CREATE INDEX IF NOT EXISTS idx_servicios_servicioId ON servicios(servicioId)'
  ],
  async migrarTabla(db, actuales) {
    if (!actuales.size) return false;
    const esVieja = actuales.has('precio_pen') || actuales.has('tag_clase') || actuales.has('user_id') || actuales.has('activo');
    const ddlRow = !esVieja
      ? await db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'servicios' LIMIT 1`).first().catch(() => null)
      : null;
    const faltaEsquemaNuevo = Boolean(
      ddlRow?.sql &&
      (/PRIMARY\s+KEY\s*\(\s*id\s*,\s*lang\s*\)/i.test(ddlRow.sql) || !/creado\s+TEXT\s+NOT\s+NULL\s+DEFAULT\s+CURRENT_TIMESTAMP/i.test(ddlRow.sql))
    );
    if (!esVieja && !faltaEsquemaNuevo) return false;

    const { results: viejas = [] } = await db.prepare(`SELECT * FROM servicios ORDER BY orden ASC`).all().catch(() => ({ results: [] }));
    await db.prepare(`DROP TABLE IF EXISTS servicios`).run();
    await db.prepare(construirCreateTableSQL(TABLA_SERVICIOS)).run();

    const mapaCodigo = new Map();
    let seq = BASE_SERVICIO_ID;

    for (const r of viejas) {
      if (!r) continue;
      const slug = String(r.slug || (!esUuid(r.id) ? r.id : toSlugClean(r.nombre || 'servicio'))).trim();
      const langId = String(r.langId || (slug ? `srv_${slug}` : '')).trim();
      const claveGrupo = langId || slug || String(r.id || '');
      let srvCode = String(r.servicioId || '').trim();
      if (!srvCode) {
        if (!mapaCodigo.has(claveGrupo)) mapaCodigo.set(claveGrupo, String(seq++));
        srvCode = mapaCodigo.get(claveGrupo);
      }

      const uid = esUuid(r.id) ? String(r.id) : crypto.randomUUID();
      await upsertFilaPlana(db, 'servicios', 'id', {
        id: uid,
        servicioId: srvCode,
        orden: Number(r.orden ?? 1),
        pin: r.pin ? 1 : 0,
        estado: normalizarEstadoServicio(r.estado, r.activo),
        lang: String(r.lang || 'es'),
        langId,
        slug: slug || uid,
        tipo: String(r.tipo || 'psicologia'),
        precioPEN: Number(r.precioPEN ?? r.precio_pen ?? 85),
        nombre: String(r.nombre || ''),
        descripcion: String(r.descripcion || ''),
        duracion: String(r.duracion || '50 min'),
        enfoque: String(r.enfoque || ''),
        publico: String(r.publico || ''),
        modalidad: String(r.modalidad || ''),
        badge: String(r.badge || ''),
        tagClase: String(r.tagClase ?? r.tag_clase ?? 'badge-serenidad'),
        garantias: String(r.garantias || ''),
        imagen: String(r.imagen || '/imgwii/servicios/psicoterapia-individual.webp'),
        publicado: String(r.publicado || hoyLocalSlash()).replace(/-/g, '/'),
        userId: cleanUserId(r.userId ?? r.user_id),
        creado: toIsoUtc(r.creado),
        actualizado: toIsoUtc(r.actualizado)
      });
    }
    return true;
  }
};

export function filaServicioADto(r) {
  const est = normalizarEstadoServicio(r.estado, r.activo);
  return {
    id: r.id,
    servicioId: r.servicioId || '',
    orden: Number(r.orden ?? 1),
    pin: Boolean(r.pin),
    estado: est,
    lang: r.lang || 'es',
    langId: r.langId || '',
    slug: r.slug || r.id,
    tipo: r.tipo || 'psicologia',
    precioPEN: Number(r.precioPEN ?? r.precio_pen ?? 85),
    nombre: r.nombre || '',
    descripcion: r.descripcion || '',
    duracion: r.duracion || '50 min',
    enfoque: r.enfoque || '',
    publico: r.publico || '',
    modalidad: r.modalidad || '',
    badge: r.badge || '',
    tagClase: r.tagClase || r.tag_clase || 'badge-serenidad',
    garantias: fromPipe(r.garantias),
    imagen: r.imagen || '/imgwii/servicios/psicoterapia-individual.webp',
    publicado: (r.publicado || '').replace(/-/g, '/'),
    userId: cleanUserId(r.userId),
    creado: r.creado ? toIsoUtc(r.creado) : '',
    actualizado: r.actualizado ? toIsoUtc(r.actualizado) : ''
  };
}

export function armarServiciosDesdeFilas(rows = []) {
  const grupos = new Map();
  for (const r of rows) {
    if (!r?.id) continue;
    const key = r.langId || r.slug || r.id;
    if (!grupos.has(key)) grupos.set(key, []);
    grupos.get(key).push(r);
  }
  const salida = [];
  for (const [, lista] of grupos.entries()) {
    const esRow = lista.find((x) => x.lang === 'es') || lista[0];
    const enRow = lista.find((x) => x.lang === 'en') || esRow;
    const slug = esRow.slug || (!esUuid(esRow.id) ? esRow.id : toSlugClean(esRow.nombre || esRow.id));
    const langId = esRow.langId || (slug ? `srv_${slug}` : '');
    const estado = normalizarEstadoServicio(esRow.estado, esRow.activo);
    const mapOf = (col) => Object.fromEntries(lista.map((x) => [x.lang, x[col] || esRow[col] || '']));
    const pipeMapOf = (col) => Object.fromEntries(lista.map((x) => [x.lang, fromPipe(x[col] || esRow[col] || '')]));
    const uuids = Object.fromEntries(lista.map((x) => [x.lang, x.id]));
    const precio = Number(esRow.precioPEN ?? esRow.precio_pen ?? 85);

    salida.push({
      id: slug || esRow.id,
      uid: esRow.id,
      uuids,
      servicioId: esRow.servicioId || '',
      slug,
      langId,
      orden: Number(esRow.orden ?? 1),
      pin: Boolean(esRow.pin),
      estado,
      activo: estado === 'publicado',
      tipo: esRow.tipo || 'psicologia',
      precioPEN: precio,
      precio,
      nombre: mapOf('nombre'),
      nombreEn: enRow.nombre || esRow.nombre || '',
      descripcion: mapOf('descripcion'),
      descripcionEn: enRow.descripcion || esRow.descripcion || '',
      duracion: mapOf('duracion'),
      duracionEn: enRow.duracion || esRow.duracion || '',
      enfoque: esRow.enfoque || '',
      publico: mapOf('publico'),
      publicoEn: enRow.publico || esRow.publico || '',
      modalidad: mapOf('modalidad'),
      modalidadEn: enRow.modalidad || esRow.modalidad || '',
      badge: mapOf('badge'),
      badgeEn: enRow.badge || esRow.badge || '',
      tagClase: esRow.tagClase || esRow.tag_clase || 'badge-serenidad',
      garantias: pipeMapOf('garantias'),
      garantiasEn: fromPipe(enRow.garantias || esRow.garantias || ''),
      imagen: esRow.imagen || '/imgwii/servicios/psicoterapia-individual.webp',
      publicado: (esRow.publicado || '').replace(/-/g, '/'),
      userId: cleanUserId(esRow.userId),
      creado: esRow.creado ? toIsoUtc(esRow.creado) : '',
      actualizado: esRow.actualizado ? toIsoUtc(esRow.actualizado) : ''
    });
  }
  return salida.sort((a, b) => (a.orden || 999) - (b.orden || 999));
}

async function siguienteServicioId(db) {
  const row = await db.prepare(`SELECT MAX(CAST(servicioId AS INTEGER)) AS maxId FROM servicios WHERE servicioId GLOB '[0-9]*'`).first().catch(() => null);
  const max = Number(row?.maxId || 0);
  return String(Math.max(BASE_SERVICIO_ID - 1, max) + 1);
}

export async function guardarServicioD1(db, item = {}, uid = '', tz = '') {
  const nowIso = ahoraUtc();
  const creadoIso = toIsoUtc(item.creado, nowIso);
  const slug = String(item.slug || (!esUuid(item.id) && !/^\d+$/.test(String(item.id || '')) ? item.id : '') || toSlugClean(pickLang(item.nombre, 'es', 'servicio'))).trim();
  const langId = String(item.langId || (slug ? `srv_${slug}` : '')).trim();
  const langs = item.lang && typeof item.nombre === 'string'
    ? [String(item.lang).trim().toLowerCase()]
    : detectarIdiomas(item, [item.nombre, item.descripcion]);

  let servicioId = String(item.servicioId || '').trim();
  if (!servicioId) {
    const prev = await db.prepare(`SELECT servicioId FROM servicios WHERE (slug = ? OR (langId != '' AND langId = ?)) AND servicioId != '' LIMIT 1`).bind(slug, langId).first().catch(() => null);
    servicioId = prev?.servicioId || await siguienteServicioId(db);
  }

  const publicadoFmt = String(item.publicado || hoyLocalSlash(tz)).replace(/-/g, '/');
  const ownerId = cleanUserId(item.userId) || cleanUserId(uid);
  const estado = normalizarEstadoServicio(item.estado, item.activo);
  const uuids = { ...(item.uuids || {}) };

  for (const lang of langs) {
    const suf = lang === 'en' ? 'En' : '';
    const gar = item.garantias && typeof item.garantias === 'object' && !Array.isArray(item.garantias)
      ? (item.garantias[lang] || item.garantias.es || [])
      : (lang === 'en' && Array.isArray(item.garantiasEn) ? item.garantiasEn : (item.garantias || []));

    let rowId = uuids[lang] || (esUuid(item.uid) && lang === 'es' ? item.uid : (esUuid(item.id) && langs.length === 1 ? item.id : ''));
    if (!rowId) {
      const hit = await db.prepare(`SELECT id FROM servicios WHERE (slug = ? OR (langId != '' AND langId = ?)) AND lang = ? LIMIT 1`).bind(slug, langId, lang).first().catch(() => null);
      rowId = hit?.id || crypto.randomUUID();
    }
    uuids[lang] = rowId;

    await upsertFilaPlana(db, 'servicios', 'id', {
      id: rowId,
      servicioId,
      orden: Number(item.orden ?? 1),
      pin: item.pin ? 1 : 0,
      estado,
      lang,
      langId,
      slug,
      tipo: String(item.tipo || 'psicologia'),
      precioPEN: Number(item.precioPEN ?? item.precio ?? 85),
      nombre: String(pickLang(item.nombre, lang, '') || (suf ? item[`nombre${suf}`] : '') || pickLang(item.nombre, 'es', '')),
      descripcion: String(pickLang(item.descripcion, lang, '') || (suf ? item[`descripcion${suf}`] : '') || pickLang(item.descripcion, 'es', '')),
      duracion: String(pickLang(item.duracion, lang, '') || (suf ? item[`duracion${suf}`] : '') || '50 min'),
      enfoque: String(item.enfoque || ''),
      publico: String(pickLang(item.publico, lang, '') || (suf ? item[`publico${suf}`] : '') || ''),
      modalidad: String(pickLang(item.modalidad, lang, '') || (suf ? item[`modalidad${suf}`] : '') || ''),
      badge: String(pickLang(item.badge, lang, '') || (suf ? item[`badge${suf}`] : '') || ''),
      tagClase: String(item.tagClase || 'badge-serenidad'),
      garantias: toPipe(gar),
      imagen: String(item.imagen || '/imgwii/servicios/psicoterapia-individual.webp'),
      publicado: publicadoFmt,
      userId: ownerId,
      creado: creadoIso,
      actualizado: nowIso
    }, ['creado']);
  }

  return {
    ...item,
    id: slug || uuids.es || Object.values(uuids)[0],
    uid: uuids.es || Object.values(uuids)[0],
    uuids,
    servicioId,
    slug,
    langId,
    estado,
    activo: estado === 'publicado',
    publicado: publicadoFmt,
    userId: ownerId,
    creado: creadoIso,
    actualizado: nowIso
  };
}
