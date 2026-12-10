// src/semillas/tablas/citas.js
// Tabla: citas (100% camelCase · DEFAULT CURRENT_TIMESTAMP · auto-migrable desde snake_case)
import { ahoraUtc, toIsoUtc, upsertFilaPlana, batchUpsertFilas, construirCreateTableSQL } from './motor.js';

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
    creado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP",
    actualizado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_citas_horario ON citas(fechaCita, horaCita, estado)'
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
    `SELECT id FROM citas WHERE fechaCita = ? AND horaCita = ? AND estado != 'descartada' LIMIT 1`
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
