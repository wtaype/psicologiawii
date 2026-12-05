// src/semillas/tablas/servicios.js
// Tabla 2: servicios (PK compuesta: id + lang -> escala a N idiomas) — Única fuente de verdad
import { toPipe, fromPipe, pickLang, toEpochMs, detectarIdiomas, upsertFilaPlana } from './motor.js';

export const TABLA_SERVICIOS = {
  nombre: 'servicios',
  pk: ['id', 'lang'],
  columnas: {
    id: "TEXT NOT NULL",
    lang: "TEXT NOT NULL DEFAULT 'es'",
    tipo: "TEXT NOT NULL DEFAULT 'psicologia'",
    orden: "INTEGER NOT NULL DEFAULT 1",
    activo: "INTEGER NOT NULL DEFAULT 1",
    precio_pen: "REAL NOT NULL DEFAULT 85",
    nombre: "TEXT NOT NULL DEFAULT ''",
    descripcion: "TEXT DEFAULT ''",
    duracion: "TEXT DEFAULT '50 min'",
    enfoque: "TEXT DEFAULT ''",
    publico: "TEXT DEFAULT ''",
    modalidad: "TEXT DEFAULT ''",
    badge: "TEXT DEFAULT ''",
    tag_clase: "TEXT DEFAULT 'badge-serenidad'",
    garantias: "TEXT DEFAULT ''",
    imagen: "TEXT DEFAULT ''",
    user_id: "TEXT DEFAULT ''",
    creado: "INTEGER NOT NULL DEFAULT 0",
    actualizado: "INTEGER NOT NULL DEFAULT 0"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_servicios_lang_orden ON servicios(lang, activo, orden)'
  ]
};

export function armarServiciosDesdeFilas(rows = []) {
  const grupos = new Map();
  for (const r of rows) {
    if (!r?.id) continue;
    if (!grupos.has(r.id)) grupos.set(r.id, []);
    grupos.get(r.id).push(r);
  }
  const salida = [];
  for (const [id, lista] of grupos.entries()) {
    const esRow = lista.find((x) => x.lang === 'es') || lista[0];
    const enRow = lista.find((x) => x.lang === 'en') || esRow;
    const mapOf = (col) => Object.fromEntries(lista.map((x) => [x.lang, x[col] || esRow[col] || '']));
    const pipeMapOf = (col) => Object.fromEntries(lista.map((x) => [x.lang, fromPipe(x[col] || esRow[col] || '')]));
    salida.push({
      id,
      tipo: esRow.tipo || 'psicologia',
      orden: Number(esRow.orden ?? 1),
      activo: Boolean(esRow.activo),
      precioPEN: Number(esRow.precio_pen ?? 85),
      precio: Number(esRow.precio_pen ?? 85),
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
      tagClase: esRow.tag_clase || 'badge-serenidad',
      garantias: pipeMapOf('garantias'),
      garantiasEn: fromPipe(enRow.garantias || esRow.garantias || ''),
      imagen: esRow.imagen || '/imgwii/servicios/psicoterapia-individual.webp',
      creado: esRow.creado || 0,
      actualizado: esRow.actualizado || 0
    });
  }
  return salida.sort((a, b) => (a.orden || 999) - (b.orden || 999));
}

export async function guardarServicioD1(db, item = {}, uid = '') {
  const now = Date.now();
  const creadoMs = toEpochMs(item.creado, now);
  const id = String(item.id || `srv_${now}`).trim();
  const langs = detectarIdiomas(item, [item.nombre, item.descripcion]);

  for (const lang of langs) {
    const suf = lang === 'en' ? 'En' : '';
    const gar = item.garantias && typeof item.garantias === 'object' && !Array.isArray(item.garantias)
      ? (item.garantias[lang] || item.garantias.es || [])
      : (lang === 'en' && Array.isArray(item.garantiasEn) ? item.garantiasEn : (item.garantias || []));

    await upsertFilaPlana(db, 'servicios', ['id', 'lang'], {
      id,
      lang,
      tipo: String(item.tipo || 'psicologia'),
      orden: Number(item.orden ?? 1),
      activo: item.activo === false ? 0 : 1,
      precio_pen: Number(item.precioPEN ?? item.precio ?? 85),
      nombre: String(pickLang(item.nombre, lang, '') || (suf ? item[`nombre${suf}`] : '') || pickLang(item.nombre, 'es', '')),
      descripcion: String(pickLang(item.descripcion, lang, '') || (suf ? item[`descripcion${suf}`] : '') || pickLang(item.descripcion, 'es', '')),
      duracion: String(pickLang(item.duracion, lang, '') || (suf ? item[`duracion${suf}`] : '') || '50 min'),
      enfoque: String(item.enfoque || ''),
      publico: String(pickLang(item.publico, lang, '') || (suf ? item[`publico${suf}`] : '') || ''),
      modalidad: String(pickLang(item.modalidad, lang, '') || (suf ? item[`modalidad${suf}`] : '') || ''),
      badge: String(pickLang(item.badge, lang, '') || (suf ? item[`badge${suf}`] : '') || ''),
      tag_clase: String(item.tagClase || 'badge-serenidad'),
      garantias: toPipe(gar),
      imagen: String(item.imagen || '/imgwii/servicios/psicoterapia-individual.webp'),
      user_id: String(item.userId || uid),
      creado: creadoMs,
      actualizado: now
    });
  }
  return { ...item, id, actualizado: now };
}
