// src/semillas/tablas/servicios.js
// Tabla: servicios (100% camelCase, 24 columnas, servicioId desde 50001+, solo estado 'publicado'|'borrador')
import { toPipe, fromPipe, pickLang, ahoraUtc, hoyLocalSlash, toIsoUtc, cleanUserId, detectarIdiomas, batchUpsertFilas, construirCreateTableSQL } from './motor.js';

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
    const filasMigrar = [];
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
      filasMigrar.push({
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
    await batchUpsertFilas(db, 'servicios', 'id', filasMigrar);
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
      tipo: esRow.tipo || 'psicologia',
      precioPEN: precio,
      nombre: mapOf('nombre'),
      descripcion: mapOf('descripcion'),
      duracion: mapOf('duracion'),
      enfoque: mapOf('enfoque'),
      publico: mapOf('publico'),
      modalidad: mapOf('modalidad'),
      badge: mapOf('badge'),
      tagClase: esRow.tagClase || esRow.tag_clase || 'badge-serenidad',
      garantias: pipeMapOf('garantias'),
      imagen: esRow.imagen || '/imgwii/servicios/psicoterapia-individual.webp',
      publicado: (esRow.publicado || '').replace(/-/g, '/'),
      userId: cleanUserId(esRow.userId),
      creado: esRow.creado ? toIsoUtc(esRow.creado) : '',
      actualizado: esRow.actualizado ? toIsoUtc(esRow.actualizado) : ''
    });
  }
  return salida.sort((a, b) => (a.orden || 999) - (b.orden || 999));
}

export async function guardarServiciosLoteD1(db, items = [], uid = '', tz = '') {
  const lista = (Array.isArray(items) ? items : [items]).filter((x) => x && typeof x === 'object');
  if (!lista.length) return [];

  const { results: actuales = [] } = await db
    .prepare(`SELECT id, servicioId, slug, langId, lang, creado FROM servicios`)
    .all()
    .catch(() => ({ results: [] }));

  const porClave = new Map();
  const codePorGrupo = new Map();
  let maxCode = BASE_SERVICIO_ID - 1;

  for (const r of actuales) {
    if (r.slug && r.lang) porClave.set(`s:${r.slug}|${r.lang}`, r);
    if (r.langId && r.lang) porClave.set(`l:${r.langId}|${r.lang}`, r);
    if (r.servicioId) {
      if (r.slug) codePorGrupo.set(r.slug, r.servicioId);
      if (r.langId) codePorGrupo.set(r.langId, r.servicioId);
      if (/^\d+$/.test(String(r.servicioId))) maxCode = Math.max(maxCode, Number(r.servicioId));
    }
  }

  const nowIso = ahoraUtc();
  const filasUpsert = [];
  const salida = [];

  for (const item of lista) {
    const creadoIso = toIsoUtc(item.creado, nowIso);
    const slug = String(item.slug || (!esUuid(item.id) && !/^\d+$/.test(String(item.id || '')) ? item.id : '') || toSlugClean(pickLang(item.nombre, 'es', 'servicio'))).trim();
    const langId = String(item.langId || (slug ? `srv_${slug}` : '')).trim();
    const langs = item.lang && typeof item.nombre === 'string'
      ? [String(item.lang).trim().toLowerCase()]
      : detectarIdiomas(item, [item.nombre, item.descripcion, item.enfoque]);

    let servicioId = String(item.servicioId || codePorGrupo.get(slug) || codePorGrupo.get(langId) || '').trim();
    if (!servicioId) {
      servicioId = String(++maxCode);
      if (slug) codePorGrupo.set(slug, servicioId);
      if (langId) codePorGrupo.set(langId, servicioId);
    }

    const publicadoFmt = String(item.publicado || hoyLocalSlash(tz)).replace(/-/g, '/');
    const ownerId = cleanUserId(item.userId) || cleanUserId(uid);
    const estado = normalizarEstadoServicio(item.estado, item.activo);
    const uuids = { ...(item.uuids || {}) };
    let creadoFinal = creadoIso;

    for (const lang of langs) {
      const gar = item.garantias && typeof item.garantias === 'object' && !Array.isArray(item.garantias)
        ? (item.garantias[lang] || item.garantias.es || [])
        : (item.garantias || []);

      const hit = porClave.get(`s:${slug}|${lang}`) || porClave.get(`l:${langId}|${lang}`);
      const rowId = uuids[lang] || (esUuid(item.uid) && lang === 'es' ? item.uid : (esUuid(item.id) && langs.length === 1 ? item.id : '')) || hit?.id || crypto.randomUUID();
      uuids[lang] = rowId;
      if (lang === 'es' && hit?.creado) creadoFinal = toIsoUtc(hit.creado, creadoIso);

      filasUpsert.push({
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
        nombre: String(pickLang(item.nombre, lang, '') || pickLang(item.nombre, 'es', '')),
        descripcion: String(pickLang(item.descripcion, lang, '') || pickLang(item.descripcion, 'es', '')),
        duracion: String(pickLang(item.duracion, lang, '') || '50 min'),
        enfoque: String(pickLang(item.enfoque, lang, '') || pickLang(item.enfoque, 'es', '')),
        publico: String(pickLang(item.publico, lang, '') || ''),
        modalidad: String(pickLang(item.modalidad, lang, '') || ''),
        badge: String(pickLang(item.badge, lang, '') || ''),
        tagClase: String(item.tagClase || 'badge-serenidad'),
        garantias: toPipe(gar),
        imagen: String(item.imagen || '/imgwii/servicios/psicoterapia-individual.webp'),
        publicado: publicadoFmt,
        userId: ownerId,
        creado: creadoIso,
        actualizado: nowIso
      });
    }

    const primaryUuid = uuids.es || Object.values(uuids)[0];
    salida.push({
      ...item,
      id: slug || primaryUuid,
      uid: primaryUuid,
      uuids,
      servicioId,
      slug,
      langId,
      estado,
      publicado: publicadoFmt,
      userId: ownerId,
      creado: creadoFinal,
      actualizado: nowIso
    });
  }

  await batchUpsertFilas(db, 'servicios', 'id', filasUpsert, ['creado']);
  return salida;
}

export async function guardarServicioD1(db, item = {}, uid = '', tz = '') {
  const [guardado] = await guardarServiciosLoteD1(db, [item], uid, tz);
  return guardado;
}
