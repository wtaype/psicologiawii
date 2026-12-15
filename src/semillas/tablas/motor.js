// src/semillas/tablas/motor.js
// Motor D1 Auto-Migrable: crea las 5 tablas si no existen y agrega columnas nuevas automáticamente (ALTER TABLE)

export const toPipe = (v) =>
  Array.isArray(v)
    ? v.map((s) => String(s ?? '').trim()).filter(Boolean).join(' | ')
    : String(v ?? '').trim();

export const fromPipe = (s) =>
  String(s ?? '')
    .split('|')
    .map((x) => x.trim())
    .filter(Boolean);

export const safeJson = (raw, fallback) => {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
};

export const toEpochMs = (val, fallback = 0) => {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && typeof val.seconds === 'number') return val.seconds * 1000;
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
};

// Timestamp ISO-8601 UTC limpio al segundo ("YYYY-MM-DDTHH:MM:SSZ", compatible con SQLite, Firebase y Kotlin Instant)
export const ahoraUtc = (d = new Date()) => d.toISOString().slice(0, 19) + 'Z';

// Fecha calendario local ("YYYY/MM/DD"): usa zona del visitante (cf.timezone) o reloj local de la PC
export const hoyLocalSlash = (tz = '', d = new Date()) => {
  if (tz) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d).replace(/-/g, '/'); } catch {}
  }
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10).replace(/-/g, '/');
};

export const toIsoUtc = (val, fallback = ahoraUtc()) => {
  if (typeof val === 'string' && val.trim()) {
    const s = val.trim();
    if (/^\d+$/.test(s)) {
      const d = new Date(Number(s));
      return Number.isFinite(d.getTime()) ? ahoraUtc(d) : fallback;
    }
    const norm = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? `${s.replace(' ', 'T')}Z` : s;
    const ms = Date.parse(norm);
    if (Number.isFinite(ms)) return ahoraUtc(new Date(ms));
  }
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    return ahoraUtc(new Date(val));
  }
  if (val && typeof val === 'object' && typeof val.seconds === 'number') {
    return ahoraUtc(new Date(val.seconds * 1000));
  }
  return fallback;
};

export const cleanUserId = (val = '') => {
  const s = String(val ?? '').trim();
  return (s === 'admin' || s === 'admin_sofia' || s === 'sistema') ? '' : s;
};

export const pickJsonCol = (row = {}, cleanKey = '', legacyKey = '', fallback = '{}') => {
  const val = row[cleanKey] ?? row[legacyKey];
  return (typeof val === 'string' && val.trim()) ? val : fallback;
};

export const pickLang = (val, lang = 'es', fallback = '') => {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val[lang] ?? val.es ?? fallback;
  }
  return val ?? fallback;
};

export function detectarIdiomas(obj = {}, extraMaps = []) {
  const set = new Set(Array.isArray(obj.langs) && obj.langs.length ? obj.langs : ['es', 'en']);
  for (const m of extraMaps) {
    if (m && typeof m === 'object' && !Array.isArray(m)) {
      for (const k of Object.keys(m)) if (/^[a-z]{2,5}$/i.test(k)) set.add(k.toLowerCase());
    }
  }
  return [...set];
}

// Construye statement de UPSERT genérico (compartido por single y batch D1)
export function construirUpsertStmt(db, tabla, pkCols, filaObj, preserveCols = []) {
  const cols = Object.keys(filaObj);
  const pks = Array.isArray(pkCols) ? pkCols : [pkCols];
  const skipSet = new Set([...pks, ...preserveCols]);
  const placeholders = cols.map(() => '?').join(', ');
  const updates = cols.filter((c) => !skipSet.has(c)).map((c) => `${c} = excluded.${c}`).join(', ');
  const sql = `INSERT INTO ${tabla} (${cols.join(', ')}) VALUES (${placeholders}) ON CONFLICT(${pks.join(', ')}) DO UPDATE SET ${updates}`;
  return db.prepare(sql).bind(...cols.map((c) => filaObj[c]));
}

export async function upsertFilaPlana(db, tabla, pkCols, filaObj, preserveCols = []) {
  await construirUpsertStmt(db, tabla, pkCols, filaObj, preserveCols).run();
}

// Ejecuta múltiples UPSERT en lotes de 1 solo viaje D1 (db.batch) respetando límite SQLite
export async function batchUpsertFilas(db, tabla, pkCols, filas = [], preserveCols = [], chunkSize = 80) {
  if (!Array.isArray(filas) || !filas.length) return;
  for (let i = 0; i < filas.length; i += chunkSize) {
    const stmts = filas.slice(i, i + chunkSize).map((f) => construirUpsertStmt(db, tabla, pkCols, f, preserveCols));
    await db.batch(stmts);
  }
}

// Construye sentencia CREATE TABLE IF NOT EXISTS a partir de la definición declarativa
export function construirCreateTableSQL(def) {
  const pks = Array.isArray(def.pk) ? def.pk : [def.pk];
  const esCompuesta = pks.length > 1;
  const lineas = Object.entries(def.columnas).map(([col, tipoDef]) => {
    if (!esCompuesta && col === pks[0] && !/PRIMARY KEY/i.test(tipoDef)) {
      return `${col} ${tipoDef} PRIMARY KEY`;
    }
    return `${col} ${tipoDef}`;
  });
  if (esCompuesta) {
    lineas.push(`PRIMARY KEY (${pks.join(', ')})`);
  }
  return `CREATE TABLE IF NOT EXISTS ${def.nombre} (${lineas.join(', ')})`;
}

let _esquemaFirma = '';
let _promesaMigracion = null;

function esDdlTablaCompatible(def, ddlSql = '') {
  if (!ddlSql) return false;
  if (def.columnas?.creado?.includes('CURRENT_TIMESTAMP') && !/creado\s+TEXT\s+NOT\s+NULL\s+DEFAULT\s+CURRENT_TIMESTAMP/i.test(ddlSql)) {
    return false;
  }
  if (!Array.isArray(def.pk) && /PRIMARY\s+KEY\s*\([^)]+,[^)]+\)/i.test(ddlSql)) {
    return false;
  }
  if (!def.columnas?.id?.includes('AUTOINCREMENT') && /\bAUTOINCREMENT\b/i.test(ddlSql)) {
    return false;
  }
  if (def.nombre === 'servicios' && /\blangId\b/i.test(ddlSql)) {
    return false;
  }
  for (const col of Object.keys(def.columnas || {})) {
    if (!new RegExp(`(?:\\(|,)\\s*["'\`]?${col}["'\`]?\\s+`, 'i').test(ddlSql)) return false;
  }
  const colsLegacy = [
    'tipo', 'contenido_html', 'precio_pen', 'tag_clase', 'user_id', 'activo', 'heroBadge', 'sedeLimaNombre',
    'galeriaJson', 'horariosJson', 'paquetesJson', 'canalesJson', 'sobreJson', 'procesoJson', 'faqsJson', 'seoJson',
    'mediaJSON', 'contactoJSON', 'horariosJSON', 'heroJSON', 'metricasJSON', 'sedesJSON', 'redesJSON', 'zonasJSON', 'seoJSON', 'serviciosAjustesJSON'
  ];
  for (const legacy of colsLegacy) {
    if (!(legacy in (def.columnas || {})) && new RegExp(`(?:\\(|,)\\s*["'\`]?${legacy}["'\`]?\\s+`, 'i').test(ddlSql)) {
      return false;
    }
  }
  return true;
}

/**
 * Crea automáticamente las tablas e índices si D1 está vacío,
 * y usa fast-path en 1 sola lectura sqlite_master cuando ya está migrado (!forzar).
 */
export async function asegurarEsquemaD1(db, definiciones = [], forzar = false) {
  if (!db) return;
  const firmaActual = definiciones.map((d) => `${d.nombre}:${Object.entries(d.columnas).map((e) => e.join('=')).join(',')}`).join(';');
  if (_esquemaFirma === firmaActual && !forzar) return;
  if (_promesaMigracion) return _promesaMigracion;

  _promesaMigracion = (async () => {
    if (!forzar && definiciones.length) {
      const nombresSql = definiciones.map((d) => `'${d.nombre}'`).join(', ');
      const { results = [] } = await db
        .prepare(`SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name IN (${nombresSql})`)
        .all()
        .catch(() => ({ results: [] }));
      const mapaDdl = new Map(results.map((r) => [r.name, r.sql || '']));
      if (definiciones.every((def) => esDdlTablaCompatible(def, mapaDdl.get(def.nombre)))) {
        _esquemaFirma = firmaActual;
        return;
      }
    }

    const createStmts = definiciones.map((def) => db.prepare(construirCreateTableSQL(def)));
    if (createStmts.length) {
      await db.batch(createStmts);
    }

    // Verificar columnas actuales con PRAGMA table_info
    const infoBatch = await db.batch(definiciones.map((d) => db.prepare(`PRAGMA table_info(${d.nombre})`)));
    let necesitoRefrescarInfo = false;

    for (let i = 0; i < definiciones.length; i++) {
      const def = definiciones[i];
      const actuales = new Set((infoBatch?.[i]?.results || []).map((r) => r.name));
      if (typeof def.migrarTabla === 'function') {
        const cambio = await def.migrarTabla(db, actuales);
        if (cambio) necesitoRefrescarInfo = true;
      }
    }

    const infoFinal = necesitoRefrescarInfo
      ? await db.batch(definiciones.map((d) => db.prepare(`PRAGMA table_info(${d.nombre})`)))
      : infoBatch;

    const alterStmts = [];
    definiciones.forEach((def, i) => {
      const actuales = new Set((infoFinal?.[i]?.results || []).map((r) => r.name));
      for (const [col, tipoDef] of Object.entries(def.columnas)) {
        if (!actuales.has(col)) {
          const defSegura = tipoDef.replace(/\b(PRIMARY\s+KEY|UNIQUE)\b/gi, '').trim();
          alterStmts.push(db.prepare(`ALTER TABLE ${def.nombre} ADD COLUMN ${col} ${defSegura}`));
        }
      }
    });

    if (alterStmts.length) {
      await db.batch(alterStmts);
    }

    const indexStmts = [];
    for (const def of definiciones) {
      for (const idxSql of def.indices || []) {
        indexStmts.push(db.prepare(idxSql));
      }
    }
    if (indexStmts.length) {
      await db.batch(indexStmts);
    }

    const migStmts = [];
    for (const def of definiciones) {
      for (const migSql of def.migraciones || []) {
        migStmts.push(db.prepare(migSql));
      }
    }
    if (migStmts.length) {
      await db.batch(migStmts);
    }
    _esquemaFirma = firmaActual;
  })().finally(() => {
    _promesaMigracion = null;
  });

  return _promesaMigracion;
}
