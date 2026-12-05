// src/semillas/tablas/citas.js
// Tabla 4: citas (Solicitudes públicas de /citas y horarios ocupados)
import { upsertFilaPlana } from './motor.js';

export const TABLA_CITAS = {
  nombre: 'citas',
  pk: 'id',
  columnas: {
    id: "TEXT NOT NULL",
    codigo: "TEXT UNIQUE",
    servicio_id: "TEXT DEFAULT ''",
    servicio_nombre: "TEXT DEFAULT ''",
    modalidad: "TEXT DEFAULT ''",
    fecha_cita: "TEXT NOT NULL DEFAULT ''",
    hora_cita: "TEXT NOT NULL DEFAULT ''",
    nombre: "TEXT NOT NULL DEFAULT ''",
    email: "TEXT DEFAULT ''",
    telefono: "TEXT DEFAULT ''",
    motivo: "TEXT DEFAULT ''",
    estado: "TEXT NOT NULL DEFAULT 'pendiente'",
    cliente_uid: "TEXT DEFAULT ''",
    cita_oficial_id: "TEXT DEFAULT ''",
    creado: "INTEGER NOT NULL DEFAULT 0",
    actualizado: "INTEGER NOT NULL DEFAULT 0"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_citas_horario ON citas(fecha_cita, hora_cita, estado)'
  ]
};

export async function crearSolicitudCitaD1(db, body = {}) {
  const servicioId = String(body.servicio_id || body.servicioId || '').trim().slice(0, 80);
  const servicioNombre = String(body.servicio_nombre || body.servicioNombre || 'Consulta de Psicología').trim().slice(0, 140);
  const modalidad = String(body.modalidad || 'Virtual Vía Google Meet').trim().slice(0, 80);
  const fechaCita = String(body.fecha_cita || body.fecha || '').trim();
  const horaCita = String(body.hora_cita || body.hora || '').trim();
  const nombre = String(body.nombre || '').trim().slice(0, 120);
  const email = String(body.email || body.correo || '').trim().slice(0, 140);
  const telefono = String(body.telefono || body.celular || '').trim().slice(0, 40);
  const motivo = String(body.motivo || body.notas || '').trim().slice(0, 1000);
  const clienteUid = String(body.cliente_uid || '').trim().slice(0, 80);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaCita) || !/^\d{2}:\d{2}$/.test(horaCita)) {
    return { ok: false, status: 400, error: 'Selecciona una fecha y hora válidas.' };
  }
  if (nombre.length < 2 || (!email && telefono.length < 6)) {
    return { ok: false, status: 400, error: 'Ingresa tu nombre y un teléfono o correo de contacto.' };
  }

  const ocupado = await db.prepare(
    `SELECT id FROM citas WHERE fecha_cita = ? AND hora_cita = ? AND estado != 'descartada' LIMIT 1`
  ).bind(fechaCita, horaCita).first();
  if (ocupado) {
    return { ok: false, status: 409, error: 'Ese horario acaba de ser reservado. Por favor elige otro bloque.' };
  }

  const now = Date.now();
  const rand = Math.floor(1000 + Math.random() * 9000);
  const codigo = `CITA-${fechaCita.replace(/-/g, '').slice(2)}-${rand}`;
  const id = `sol_${now}_${rand}`;

  await upsertFilaPlana(db, 'citas', 'id', {
    id,
    codigo,
    servicio_id: servicioId,
    servicio_nombre: servicioNombre,
    modalidad,
    fecha_cita: fechaCita,
    hora_cita: horaCita,
    nombre,
    email,
    telefono,
    motivo,
    estado: 'pendiente',
    cliente_uid: clienteUid,
    cita_oficial_id: '',
    creado: now,
    actualizado: now
  });

  return { ok: true, status: 201, id, codigo, fecha_cita: fechaCita, hora_cita: horaCita };
}
