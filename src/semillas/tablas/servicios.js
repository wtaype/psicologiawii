// src/semillas/tablas/servicios.js
// Tabla: servicios (38 cols camelCase · servicioId ÚNICO por fila 50001+ · servicioLang agrupa idiomas)
import { toPipe, fromPipe, safeJson, pickJsonCol, pickLang, ahoraUtc, hoyLocalSlash, toIsoUtc, cleanUserId, detectarIdiomas, batchUpsertFilas, construirCreateTableSQL } from './motor.js';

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
    servicioLang: "TEXT DEFAULT ''",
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
    actualizado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP",
    badgeIcon: "TEXT DEFAULT 'fa-solid fa-star'",
    galeria: "TEXT NOT NULL DEFAULT '[]'",
    horarios: "TEXT NOT NULL DEFAULT '[]'",
    paquetes: "TEXT NOT NULL DEFAULT '[]'",
    rating: "REAL NOT NULL DEFAULT 5.0",
    resenasQ: "INTEGER NOT NULL DEFAULT 0",
    tituloLargo: "TEXT DEFAULT ''",
    badgeIzq: "TEXT DEFAULT ''",
    badgeDer: "TEXT DEFAULT ''",
    sobre: "TEXT NOT NULL DEFAULT '[]'",
    proceso: "TEXT NOT NULL DEFAULT '[]'",
    noIncluye: "TEXT DEFAULT ''",
    faqs: "TEXT NOT NULL DEFAULT '[]'",
    seo: "TEXT NOT NULL DEFAULT '{}'"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_servicios_lang ON servicios(lang, estado, orden ASC)',
    'CREATE INDEX IF NOT EXISTS idx_servicios_slug ON servicios(lang, slug)',
    'CREATE INDEX IF NOT EXISTS idx_servicios_servicioId ON servicios(servicioId)',
    'CREATE INDEX IF NOT EXISTS idx_servicios_servicioLang ON servicios(servicioLang, lang)'
  ],
  async migrarTabla(db, actuales) {
    if (!actuales.size) return false;
    const tieneLegacyJson = ['galeriaJson', 'horariosJson', 'paquetesJson', 'canalesJson', 'sobreJson', 'procesoJson', 'faqsJson', 'seoJson'].some((c) => actuales.has(c));
    const tieneLangIdViejo = actuales.has('langId') || !actuales.has('servicioLang');
    const esVieja = tieneLegacyJson || tieneLangIdViejo || actuales.has('precio_pen') || actuales.has('tag_clase') || actuales.has('user_id') || actuales.has('activo');
    const ddlRow = !esVieja
      ? await db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'servicios' LIMIT 1`).first().catch(() => null)
      : null;
    const faltaEsquemaNuevo = Boolean(
      ddlRow?.sql &&
      (/PRIMARY\s+KEY\s*\(\s*id\s*,\s*lang\s*\)/i.test(ddlRow.sql) || !/creado\s+TEXT\s+NOT\s+NULL\s+DEFAULT\s+CURRENT_TIMESTAMP/i.test(ddlRow.sql))
    );
    const dupRow = !esVieja && !faltaEsquemaNuevo
      ? await db.prepare(`SELECT COUNT(*) - COUNT(DISTINCT servicioId) AS dup FROM servicios WHERE servicioId != ''`).first().catch(() => null)
      : null;
    const tieneServicioIdDup = Number(dupRow?.dup || 0) > 0;
    if (!esVieja && !faltaEsquemaNuevo && !tieneServicioIdDup) return false;

    const { results: viejas = [] } = await db
      .prepare(`SELECT * FROM servicios ORDER BY orden ASC, CASE WHEN lang = 'es' THEN 0 ELSE 1 END ASC, creado ASC`)
      .all()
      .catch(() => ({ results: [] }));
    await db.prepare(`DROP TABLE IF EXISTS servicios`).run();
    await db.prepare(construirCreateTableSQL(TABLA_SERVICIOS)).run();

    const usados = new Set();
    const filasMigrar = [];
    let seq = BASE_SERVICIO_ID;

    for (const r of viejas) {
      if (!r) continue;
      const slug = String(r.slug || (!esUuid(r.id) ? r.id : toSlugClean(r.nombre || 'servicio'))).trim();
      const servicioLang = String(r.servicioLang || r.langId || (slug ? `srv_${slug}` : '')).trim();
      let srvCode = String(r.servicioId || '').trim();
      if (!srvCode || usados.has(srvCode)) {
        while (usados.has(String(seq))) seq++;
        srvCode = String(seq++);
      }
      usados.add(srvCode);

      const uid = esUuid(r.id) ? String(r.id) : crypto.randomUUID();
      filasMigrar.push({
        id: uid,
        servicioId: srvCode,
        orden: Number(r.orden ?? 1),
        pin: r.pin ? 1 : 0,
        estado: normalizarEstadoServicio(r.estado, r.activo),
        lang: String(r.lang || 'es'),
        servicioLang,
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
        actualizado: toIsoUtc(r.actualizado),
        badgeIcon: String(r.badgeIcon || 'fa-solid fa-star'),
        galeria: pickJsonCol(r, 'galeria', 'galeriaJson', '[]'),
        horarios: pickJsonCol(r, 'horarios', 'horariosJson', '[]'),
        paquetes: pickJsonCol(r, 'paquetes', 'paquetesJson', '[]'),
        rating: Number(r.rating ?? 5.0),
        resenasQ: Number(r.resenasQ ?? 0),
        tituloLargo: String(r.tituloLargo || ''),
        badgeIzq: String(r.badgeIzq || ''),
        badgeDer: String(r.badgeDer || ''),
        sobre: pickJsonCol(r, 'sobre', 'sobreJson', '[]'),
        proceso: pickJsonCol(r, 'proceso', 'procesoJson', '[]'),
        noIncluye: String(r.noIncluye || ''),
        faqs: pickJsonCol(r, 'faqs', 'faqsJson', '[]'),
        seo: pickJsonCol(r, 'seo', 'seoJson', '{}')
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
    servicioLang: r.servicioLang || r.langId || '',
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
    actualizado: r.actualizado ? toIsoUtc(r.actualizado) : '',
    badgeIcon: r.badgeIcon || 'fa-solid fa-star',
    galeria: safeJson(r.galeria, []),
    horarios: safeJson(r.horarios, []),
    paquetes: safeJson(r.paquetes, []),
    rating: Number(r.rating ?? 5.0),
    resenasQ: Number(r.resenasQ ?? 0),
    tituloLargo: r.tituloLargo || '',
    badgeIzq: r.badgeIzq || '',
    badgeDer: r.badgeDer || '',
    sobreExperiencia: safeJson(r.sobre, []),
    proceso: safeJson(r.proceso, []),
    noIncluye: fromPipe(r.noIncluye),
    faqs: safeJson(r.faqs, []),
    seo: safeJson(r.seo, {})
  };
}

export function armarServiciosDesdeFilas(rows = []) {
  const grupos = new Map();
  for (const r of rows) {
    if (!r?.id) continue;
    const key = r.servicioLang || r.langId || r.slug || r.id;
    if (!grupos.has(key)) grupos.set(key, []);
    grupos.get(key).push(r);
  }
  const salida = [];
  for (const [, lista] of grupos.entries()) {
    const esRow = lista.find((x) => x.lang === 'es') || lista[0];
    const slug = esRow.slug || (!esUuid(esRow.id) ? esRow.id : toSlugClean(esRow.nombre || esRow.id));
    const servicioLang = esRow.servicioLang || esRow.langId || (slug ? `srv_${slug}` : '');
    const estado = normalizarEstadoServicio(esRow.estado, esRow.activo);
    const mapOf = (col) => Object.fromEntries(lista.map((x) => [x.lang, x[col] || esRow[col] || '']));
    const pipeMapOf = (col) => Object.fromEntries(lista.map((x) => [x.lang, fromPipe(x[col] || esRow[col] || '')]));
    const jsonMapOf = (col, fb) => Object.fromEntries(lista.map((x) => [x.lang, safeJson(x[col] || esRow[col], fb)]));
    const uuids = Object.fromEntries(lista.map((x) => [x.lang, x.id]));
    const servicioIds = Object.fromEntries(lista.map((x) => [x.lang, x.servicioId || '']));
    const precio = Number(esRow.precioPEN ?? esRow.precio_pen ?? 85);

    salida.push({
      id: slug || esRow.id,
      uid: esRow.id,
      uuids,
      servicioId: esRow.servicioId || '',
      servicioIds,
      slug,
      servicioLang,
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
      badgeIcon: esRow.badgeIcon || 'fa-solid fa-star',
      garantias: pipeMapOf('garantias'),
      imagen: esRow.imagen || '/imgwii/servicios/psicoterapia-individual.webp',
      galeria: safeJson(esRow.galeria, []),
      horarios: safeJson(esRow.horarios, []),
      paquetes: safeJson(esRow.paquetes, []),
      rating: Number(esRow.rating ?? 5.0),
      resenasQ: Number(esRow.resenasQ ?? 0),
      tituloLargo: mapOf('tituloLargo'),
      badgeIzq: mapOf('badgeIzq'),
      badgeDer: mapOf('badgeDer'),
      sobreExperiencia: jsonMapOf('sobre', []),
      proceso: jsonMapOf('proceso', []),
      noIncluye: pipeMapOf('noIncluye'),
      faqs: jsonMapOf('faqs', []),
      seo: jsonMapOf('seo', {}),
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
    .prepare(`SELECT id, servicioId, slug, servicioLang, lang, creado FROM servicios`)
    .all()
    .catch(() => ({ results: [] }));

  const porClave = new Map();
  const dueñoPorCodigo = new Map();
  let maxCode = BASE_SERVICIO_ID - 1;

  for (const r of actuales) {
    if (r.slug && r.lang) porClave.set(`s:${r.slug}|${r.lang}`, r);
    if (r.servicioLang && r.lang) porClave.set(`l:${r.servicioLang}|${r.lang}`, r);
    const code = String(r.servicioId || '').trim();
    if (code) {
      dueñoPorCodigo.set(code, r.id);
      if (/^\d+$/.test(code)) maxCode = Math.max(maxCode, Number(code));
    }
  }

  const asignadosBatch = new Set();
  const reservarCodigo = (preferido = '', rowId = '') => {
    const cand = String(preferido || '').trim();
    const disponible = cand && !asignadosBatch.has(cand) && (!dueñoPorCodigo.has(cand) || dueñoPorCodigo.get(cand) === rowId);
    if (disponible) {
      asignadosBatch.add(cand);
      dueñoPorCodigo.set(cand, rowId);
      if (/^\d+$/.test(cand)) maxCode = Math.max(maxCode, Number(cand));
      return cand;
    }
    let next = maxCode + 1;
    while (asignadosBatch.has(String(next)) || (dueñoPorCodigo.has(String(next)) && dueñoPorCodigo.get(String(next)) !== rowId)) {
      next++;
    }
    maxCode = next;
    const code = String(next);
    asignadosBatch.add(code);
    dueñoPorCodigo.set(code, rowId);
    return code;
  };

  const nowIso = ahoraUtc();
  const filasUpsert = [];
  const salida = [];

  for (const item of lista) {
    const creadoIso = toIsoUtc(item.creado, nowIso);
    const slug = String(item.slug || (!esUuid(item.id) && !/^\d+$/.test(String(item.id || '')) ? item.id : '') || toSlugClean(pickLang(item.nombre, 'es', 'servicio'))).trim();
    const servicioLang = String(item.servicioLang || item.langId || (slug ? `srv_${slug}` : '')).trim();
    const langs = item.lang && typeof item.nombre === 'string'
      ? [String(item.lang).trim().toLowerCase()]
      : detectarIdiomas(item, [item.nombre, item.descripcion, item.enfoque]);

    const publicadoFmt = String(item.publicado || hoyLocalSlash(tz)).replace(/-/g, '/');
    const ownerId = cleanUserId(item.userId) || cleanUserId(uid);
    const estado = normalizarEstadoServicio(item.estado, item.activo);
    const uuids = { ...(item.uuids || {}) };
    const servicioIds = { ...(item.servicioIds || {}) };
    let creadoFinal = creadoIso;

    for (const lang of langs) {
      const gar = item.garantias && typeof item.garantias === 'object' && !Array.isArray(item.garantias)
        ? (item.garantias[lang] || item.garantias.es || [])
        : (item.garantias || []);
      const noInc = item.noIncluye && typeof item.noIncluye === 'object' && !Array.isArray(item.noIncluye)
        ? (item.noIncluye[lang] || item.noIncluye.es || [])
        : (item.noIncluye || []);

      const hit = porClave.get(`s:${slug}|${lang}`) || porClave.get(`l:${servicioLang}|${lang}`);
      const rowId = uuids[lang] || (esUuid(item.uid) && lang === 'es' ? item.uid : (esUuid(item.id) && langs.length === 1 ? item.id : '')) || hit?.id || crypto.randomUUID();
      uuids[lang] = rowId;
      if (lang === 'es' && hit?.creado) creadoFinal = toIsoUtc(hit.creado, creadoIso);

      const preferido = item.servicioIds?.[lang] || hit?.servicioId || (lang === langs[0] ? item.servicioId : '');
      const rowServicioId = reservarCodigo(preferido, rowId);
      servicioIds[lang] = rowServicioId;

      filasUpsert.push({
        id: rowId,
        servicioId: rowServicioId,
        orden: Number(item.orden ?? 1),
        pin: item.pin ? 1 : 0,
        estado,
        lang,
        servicioLang,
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
        badgeIcon: String(item.badgeIcon || 'fa-solid fa-star'),
        garantias: toPipe(gar),
        imagen: String(item.imagen || '/imgwii/servicios/psicoterapia-individual.webp'),
        galeria: JSON.stringify(Array.isArray(item.galeria) ? item.galeria : []),
        horarios: JSON.stringify(Array.isArray(item.horarios) ? item.horarios : []),
        paquetes: JSON.stringify(Array.isArray(item.paquetes) ? item.paquetes : []),
        rating: Number(item.rating ?? 5.0),
        resenasQ: Number(item.resenasQ ?? 0),
        tituloLargo: String(pickLang(item.tituloLargo, lang, '') || pickLang(item.tituloLargo, 'es', '')),
        badgeIzq: String(pickLang(item.badgeIzq, lang, '')),
        badgeDer: String(pickLang(item.badgeDer, lang, '')),
        sobre: JSON.stringify(pickLang(item.sobreExperiencia, lang, []) || []),
        proceso: JSON.stringify(pickLang(item.proceso, lang, []) || []),
        noIncluye: toPipe(noInc),
        faqs: JSON.stringify(pickLang(item.faqs, lang, []) || []),
        seo: JSON.stringify(
          item.seo?.[lang] || (item.seo?.titulo ? {
            titulo: pickLang(item.seo.titulo, lang, ''),
            descripcion: pickLang(item.seo.descripcion, lang, ''),
            keywords: pickLang(item.seo.keywords, lang, '')
          } : {})
        ),
        publicado: publicadoFmt,
        userId: ownerId,
        creado: creadoIso,
        actualizado: nowIso
      });
    }

    const primaryUuid = uuids.es || Object.values(uuids)[0];
    const primaryServicioId = servicioIds.es || Object.values(servicioIds)[0] || '';
    salida.push({
      ...item,
      id: slug || primaryUuid,
      uid: primaryUuid,
      uuids,
      servicioId: primaryServicioId,
      servicioIds,
      slug,
      servicioLang,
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
