// src/semillas/tablas/citas.js
// Tabla: citas (100% camelCase · DEFAULT CURRENT_TIMESTAMP · auto-migrable desde snake_case)
import { ahoraUtc, toIsoUtc, upsertFilaPlana, batchUpsertFilas, construirCreateTableSQL } from './motor.js';
import { wiPath } from '../../core/widev/navegador.js';
import { getNombre } from '../../core/widev/nombre.js';

export const TABLA_CITAS = {
  nombre: 'citas',
  pk: 'id',
  columnas: {
    id: "TEXT NOT NULL",
    codigo: "TEXT UNIQUE",
    servicioId: "TEXT DEFAULT ''",
    servicioNombre: "TEXT DEFAULT ''",
    modalidad: "TEXT DEFAULT ''",
    fechaCita: "TEXT NOT NULL DEFAULT ''",
    horaCita: "TEXT NOT NULL DEFAULT ''",
    nombre: "TEXT NOT NULL DEFAULT ''",
    email: "TEXT DEFAULT ''",
    telefono: "TEXT DEFAULT ''",
    motivo: "TEXT DEFAULT ''",
    estado: "TEXT NOT NULL DEFAULT 'pendiente'",
    clienteUid: "TEXT DEFAULT ''",
    citaOficialId: "TEXT DEFAULT ''",
    confirmacion: 'TEXT',
    creado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP",
    actualizado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_citas_horario ON citas(fechaCita, horaCita, estado)',
    'CREATE INDEX IF NOT EXISTS idx_citas_confirmacion ON citas(clienteUid, citaOficialId) WHERE confirmacion IS NOT NULL',
    "CREATE INDEX IF NOT EXISTS idx_citas_codigo_acceso ON citas(json_extract(confirmacion, '$.codigo')) WHERE confirmacion IS NOT NULL"
  ],
  async migrarTabla(db, actuales) {
    if (!actuales.size) return false;
    const esVieja = actuales.has('fecha_cita') || actuales.has('servicio_id') || actuales.has('cliente_uid');
    const ddlRow = !esVieja
      ? await db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'citas' LIMIT 1`).first().catch(() => null)
      : null;
    const faltaCurrentTs = Boolean(ddlRow?.sql && !/creado\s+TEXT\s+NOT\s+NULL\s+DEFAULT\s+CURRENT_TIMESTAMP/i.test(ddlRow.sql));
    if (!esVieja && !faltaCurrentTs) return false;

    const { results: filas = [] } = await db.prepare(`SELECT * FROM citas`).all().catch(() => ({ results: [] }));
    await db.prepare(`DROP TABLE IF EXISTS citas`).run();
    await db.prepare(construirCreateTableSQL(TABLA_CITAS)).run();

    const filasMigrar = filas.filter((r) => r?.id).map((r) => ({
      id: String(r.id),
      codigo: r.codigo ? String(r.codigo) : null,
      servicioId: String(r.servicioId ?? r.servicio_id ?? ''),
      servicioNombre: String(r.servicioNombre ?? r.servicio_nombre ?? ''),
      modalidad: String(r.modalidad || ''),
      fechaCita: String(r.fechaCita ?? r.fecha_cita ?? ''),
      horaCita: String(r.horaCita ?? r.hora_cita ?? ''),
      nombre: String(r.nombre || ''),
      email: String(r.email || ''),
      telefono: String(r.telefono || ''),
      motivo: String(r.motivo || ''),
      estado: String(r.estado || 'pendiente'),
      clienteUid: String(r.clienteUid ?? r.cliente_uid ?? ''),
      citaOficialId: String(r.citaOficialId ?? r.cita_oficial_id ?? ''),
      confirmacion: r.confirmacion ?? null,
      creado: toIsoUtc(r.creado),
      actualizado: toIsoUtc(r.actualizado)
    }));

    await batchUpsertFilas(db, 'citas', 'id', filasMigrar);
    return true;
  }
};

export async function crearSolicitudCitaD1(db, body = {}) {
  const servicioId = String(body.servicioId || body.servicio_id || '').trim().slice(0, 80);
  const servicioNombre = String(body.servicioNombre || body.servicio_nombre || 'Consulta de Psicología').trim().slice(0, 140);
  const modalidad = String(body.modalidad || 'Virtual Vía Google Meet').trim().slice(0, 80);
  const fechaCita = String(body.fechaCita || body.fecha_cita || body.fecha || '').trim();
  const horaCita = String(body.horaCita || body.hora_cita || body.hora || '').trim();
  const nombre = String(body.nombre || '').trim().slice(0, 120);
  const email = String(body.email || body.correo || '').trim().slice(0, 140);
  const telefono = String(body.telefono || body.celular || '').trim().slice(0, 40);
  const motivo = String(body.motivo || body.notas || '').trim().slice(0, 1000);
  const clienteUid = String(body.clienteUid || body.cliente_uid || '').trim().slice(0, 80);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaCita) || !/^\d{2}:\d{2}$/.test(horaCita)) {
    return { ok: false, status: 400, error: 'Selecciona una fecha y hora válidas.' };
  }
  if (nombre.length < 2 || (!email && telefono.length < 6)) {
    return { ok: false, status: 400, error: 'Ingresa tu nombre y un teléfono o correo de contacto.' };
  }

  const ocupado = await db.prepare(
    `SELECT id FROM citas WHERE fechaCita = ? AND horaCita = ? AND estado != 'descartada' AND confirmacion IS NULL LIMIT 1`
  ).bind(fechaCita, horaCita).first();
  if (ocupado) {
    return { ok: false, status: 409, error: 'Ese horario acaba de ser reservado. Por favor elige otro bloque.' };
  }

  const nowIso = ahoraUtc();
  const rand = Math.floor(1000 + Math.random() * 9000);
  const codigo = `CITA-${fechaCita.replace(/-/g, '').slice(2)}-${rand}`;
  const id = `sol_${Date.now()}_${rand}`;

  await upsertFilaPlana(db, 'citas', 'id', {
    id,
    codigo,
    servicioId,
    servicioNombre,
    modalidad,
    fechaCita,
    horaCita,
    nombre,
    email,
    telefono,
    motivo,
    estado: 'pendiente',
    clienteUid,
    citaOficialId: '',
    creado: nowIso,
    actualizado: nowIso
  });

  return { ok: true, status: 201, id, codigo, fechaCita, horaCita };
}

const uuidValido = valor => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(valor);
export const codigoCitaValido = codigo => typeof codigo === 'string' && /^[A-Za-z0-9-]{1,80}$/.test(codigo);
const CODIGO = "json_extract(confirmacion, '$.codigo')";

async function huellaCita(valor) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(valor));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function registrarEnlaceCitaD1(db, body) {
  const { token, clienteUid, citaOficialId, codigo, fecha, hora, modalidad, nombre, servicio } = body;
  if (!uuidValido(token) || !clienteUid || !citaOficialId || !codigoCitaValido(codigo) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora) ||
      !(Date.parse(`${fecha}T${hora}:00-05:00`) > Date.now())) return false;

  const id = 'enlace_' + await huellaCita(token);
  const virtual = /virtual|online|meet/i.test(modalidad);
  const confirmacion = JSON.stringify({
    codigo: String(codigo).slice(0, 80),
    sesiones: [],
    direccion: virtual ? '' : String(body.direccion || '').trim().slice(0, 240),
    enlaceMapa: virtual ? '' : wiPath.https(body.enlaceMapa),
    enlaceMeet: virtual ? wiPath.https(body.enlaceMeet) : ''
  });
  const res = await db.prepare(`
    INSERT INTO citas (id, clienteUid, citaOficialId, fechaCita, horaCita, modalidad,
                      nombre, servicioNombre, estado, confirmacion)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'enlace_paciente', ?) ON CONFLICT(id) DO NOTHING
  `).bind(id, String(clienteUid), String(citaOficialId), fecha, hora, String(modalidad || '').slice(0, 80),
    getNombre(String(nombre || '').trim()).slice(0, 60), String(servicio || '').slice(0, 140), confirmacion).run();
  if (res.meta.changes) return true;
  const previo = await db.prepare(`
    SELECT 1 FROM citas WHERE id = ? AND estado != 'descartada'
      AND clienteUid = ? AND citaOficialId = ? AND fechaCita = ? AND horaCita = ?
      AND json_remove(confirmacion, '$.sesiones') = json_remove(?, '$.sesiones')
  `).bind(id, clienteUid, citaOficialId, fecha, hora, confirmacion).first();
  return Boolean(previo);
}

export async function consultarEnlaceCitaD1(db, token, confirmar) {
  if (!uuidValido(token)) return null;
  const id = 'enlace_' + await huellaCita(token);
  return resolverConfirmacionD1(db, id, confirmar);
}

async function resolverConfirmacionD1(db, id, confirmar) {
  let registrada = false;
  const ahora = Date.now();
  if (confirmar) {
    const horaLima = new Date(ahora - 5 * 3600000).toISOString().slice(0, 16);
    const resultado = await db.prepare(`
      UPDATE citas AS enlace SET estado = 'confirmada_paciente', actualizado = ?
      WHERE id = ? AND estado = 'enlace_paciente' AND fechaCita || 'T' || horaCita > ?
        AND NOT EXISTS (
          SELECT 1 FROM citas AS previa WHERE previa.clienteUid = enlace.clienteUid
            AND previa.citaOficialId = enlace.citaOficialId AND previa.confirmacion IS NOT NULL
            AND previa.estado IN ('confirmada_paciente', 'confirmada')
        )
    `).bind(ahoraUtc(), id, horaLima).run();
    registrada = Boolean(resultado.meta.changes);
  }
  const fila = await db.prepare(`
    SELECT enlace.*, (
      SELECT previa.actualizado FROM citas AS previa WHERE previa.clienteUid = enlace.clienteUid
        AND previa.citaOficialId = enlace.citaOficialId AND previa.confirmacion IS NOT NULL
        AND previa.estado IN ('confirmada_paciente', 'confirmada') LIMIT 1
    ) AS confirmadaEn
    FROM citas AS enlace WHERE enlace.id = ? AND enlace.confirmacion IS NOT NULL AND enlace.estado != 'descartada'
  `).bind(id).first();
  if (!fila || ahora >= Date.parse(`${fila.fechaCita}T${fila.horaCita}:00-05:00`) + (fila.confirmadaEn ? 86400000 : 0)) return null;

  const { codigo, direccion = '', enlaceMapa, enlaceMeet } = JSON.parse(fila.confirmacion);
  return {
    codigo, nombre: fila.nombre, servicio: fila.servicioNombre, modalidad: fila.modalidad,
    fecha: fila.fechaCita, hora: fila.horaCita, direccion, confirmada: Boolean(fila.confirmadaEn), registrada,
    enlaceMapa: fila.confirmadaEn ? enlaceMapa : '', enlaceMeet: fila.confirmadaEn ? enlaceMeet : ''
  };
}

export async function consultarCitaConAccesoD1(db, codigo, sesion, uid, confirmar) {
  const [id, token] = String(sesion || '').split('.');
  if (/^enlace_[0-9a-f]{64}$/.test(id) && uuidValido(token)) {
    const fila = await db.prepare(`
      SELECT 1 FROM citas WHERE id = ? AND confirmacion IS NOT NULL AND ${CODIGO} = ?
        AND EXISTS (SELECT 1 FROM json_each(confirmacion, '$.sesiones') WHERE value = ?)
    `).bind(id, codigo, await huellaCita(token)).first();
    if (fila) return resolverConfirmacionD1(db, id, confirmar);
  }
  if (!uid || uid === 'invitados') return null;
  const { results } = await db.prepare(`
    SELECT id, MAX(creado) FROM citas WHERE confirmacion IS NOT NULL AND ${CODIGO} = ?
      AND clienteUid = ? AND estado != 'descartada'
    GROUP BY citaOficialId LIMIT 2
  `).bind(codigo, uid).all();
  // El correlativo puede repetirse. La sesión solo puede resolver una cita inequívoca.
  return results.length === 1 ? resolverConfirmacionD1(db, results[0].id, confirmar) : null;
}

export async function accederCitaD1(db, codigo, invitacion) {
  if (typeof invitacion !== 'string' || !uuidValido(invitacion)) return null;
  const id = 'enlace_' + await huellaCita(invitacion);
  const cita = await resolverConfirmacionD1(db, id, false);
  if (!codigoCitaValido(cita?.codigo) || (codigo && cita.codigo !== codigo)) return null;
  const token = crypto.randomUUID();
  const res = await db.prepare(`
    UPDATE citas SET confirmacion = json_insert(
      CASE WHEN json_type(confirmacion, '$.sesiones') IS NULL THEN json_set(confirmacion, '$.sesiones', json_array())
        WHEN json_array_length(confirmacion, '$.sesiones') >= 4 THEN json_remove(confirmacion, '$.sesiones[0]')
        ELSE confirmacion END, '$.sesiones[#]', ?
    ) WHERE id = ? AND estado != 'descartada'
  `).bind(await huellaCita(token), id).run();
  if (!res.meta.changes) return null;
  const vence = Date.parse(`${cita.fecha}T${cita.hora}:00-05:00`) + 86400000;
  return { cita, sesion: `${id}.${token}`, maxAge: Math.max(0, Math.floor((vence - Date.now()) / 1000)) };
}
