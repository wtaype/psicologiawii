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

export const toEpochMs = (val, fallback = 0) => {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && typeof val.seconds === 'number') return val.seconds * 1000;
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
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

// UPSERT genérico para cualquier tabla SQL plana (PK simple o compuesta, opcional preserveCols en UPDATE)
export async function upsertFilaPlana(db, tabla, pkCols, filaObj, preserveCols = []) {
  const cols = Object.keys(filaObj);
  const pks = Array.isArray(pkCols) ? pkCols : [pkCols];
  const skipSet = new Set([...pks, ...preserveCols]);
  const placeholders = cols.map(() => '?').join(', ');
  const updates = cols.filter((c) => !skipSet.has(c)).map((c) => `${c} = excluded.${c}`).join(', ');
  const sql = `INSERT INTO ${tabla} (${cols.join(', ')}) VALUES (${placeholders}) ON CONFLICT(${pks.join(', ')}) DO UPDATE SET ${updates}`;
  await db.prepare(sql).bind(...cols.map((c) => filaObj[c])).run();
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

let _esquemaListo = false;
let _promesaMigracion = null;

/**
 * Crea automáticamente las 5 tablas e índices si D1 está vacío,
 * y agrega en caliente cualquier columna nueva definida en src/semillas/tablas/*.js (1 vez por instancia).
 */
export async function asegurarEsquemaD1(db, definiciones = [], forzar = false) {
  if (!db) return;
  if (_esquemaListo && !forzar) return;
  if (_promesaMigracion) return _promesaMigracion;

  _promesaMigracion = (async () => {
    const createStmts = [];
    for (const def of definiciones) {
      createStmts.push(db.prepare(construirCreateTableSQL(def)));
      for (const idxSql of def.indices || []) {
        createStmts.push(db.prepare(idxSql));
      }
    }
    if (createStmts.length) {
      await db.batch(createStmts);
    }

    // Verificar columnas faltantes con PRAGMA table_info y aplicar ALTER TABLE ADD COLUMN sin perder datos
    const infoBatch = await db.batch(definiciones.map((d) => db.prepare(`PRAGMA table_info(${d.nombre})`)));
    const alterStmts = [];

    definiciones.forEach((def, i) => {
      const actuales = new Set((infoBatch?.[i]?.results || []).map((r) => r.name));
      for (const [col, tipoDef] of Object.entries(def.columnas)) {
        if (!actuales.has(col)) {
          // Limpiar UNIQUE/PRIMARY KEY en ADD COLUMN (restricción estándar de SQLite)
          const defSegura = tipoDef.replace(/\b(PRIMARY\s+KEY|UNIQUE)\b/gi, '').trim();
          alterStmts.push(db.prepare(`ALTER TABLE ${def.nombre} ADD COLUMN ${col} ${defSegura}`));
        }
      }
    });

    if (alterStmts.length) {
      await db.batch(alterStmts);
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
    _esquemaListo = true;
  })().finally(() => {
    _promesaMigracion = null;
  });

  return _promesaMigracion;
}
