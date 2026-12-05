// src/semillas/tablas/forms.js
// Tabla 5: forms (Libro de Reclamaciones, Feedback y Contacto)
import { upsertFilaPlana } from './motor.js';

export const FORM_TIPOS = new Set(['reclamacion', 'feedback', 'contacto']);

export const TABLA_FORMS = {
  nombre: 'forms',
  pk: 'id',
  columnas: {
    id: "TEXT NOT NULL",
    codigo: "TEXT UNIQUE",
    tipo: "TEXT NOT NULL DEFAULT 'contacto'",
    nombre: "TEXT DEFAULT ''",
    documento: "TEXT DEFAULT ''",
    email: "TEXT DEFAULT ''",
    telefono: "TEXT DEFAULT ''",
    asunto: "TEXT DEFAULT ''",
    mensaje: "TEXT DEFAULT ''",
    calificacion: "INTEGER DEFAULT 5",
    pedido_consumidor: "TEXT DEFAULT ''",
    bien_contratado: "TEXT DEFAULT ''",
    monto_reclamado: "TEXT DEFAULT ''",
    tipo_incidencia: "TEXT DEFAULT ''",
    estado: "TEXT NOT NULL DEFAULT 'pendiente'",
    creado: "INTEGER NOT NULL DEFAULT 0",
    actualizado: "INTEGER NOT NULL DEFAULT 0"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_forms_tipo ON forms(tipo, estado, creado DESC)'
  ]
};

export async function crearFormularioD1(db, body = {}) {
  const tipo = String(body.tipo || '').trim().toLowerCase();
  if (!FORM_TIPOS.has(tipo)) return { ok: false, status: 400, error: 'Tipo de formulario inválido' };

  const datos = body.datos && typeof body.datos === 'object' ? body.datos : body;
  const nombre = String(datos.nombre || 'Anónimo').trim().slice(0, 120);
  const documento = String(datos.documento || datos.dni || '').trim().slice(0, 40);
  const email = String(datos.email || datos.correo || '').trim().slice(0, 140);
  const telefono = String(datos.telefono || datos.celular || datos.contacto || '').trim().slice(0, 80);
  const asunto = String(datos.asunto || datos.motivo || '').trim().slice(0, 160);
  const mensaje = String(datos.mensaje || datos.comentario || datos.detalle || '').trim().slice(0, 3000);
  const calificacion = Math.min(5, Math.max(1, Number(datos.calificacion || datos.rating || 5)));
  const pedidoConsumidor = String(datos.pedido || datos.pedido_consumidor || '').trim().slice(0, 1500);
  const bienContratado = String(datos.bien || datos.bien_contratado || '').trim().slice(0, 200);
  const montoReclamado = String(datos.monto || datos.monto_reclamado || '').trim().slice(0, 60);
  const tipoIncidencia = String(datos.tipoReclamo || datos.tipo_incidencia || '').trim().slice(0, 60);

  if (tipo === 'reclamacion' && (!mensaje || !datos.nombre)) {
    return { ok: false, status: 400, error: 'Faltan campos obligatorios del reclamo.' };
  }
  if (tipo === 'feedback' && !mensaje) {
    return { ok: false, status: 400, error: 'El comentario es obligatorio.' };
  }

  const now = Date.now();
  const prefix = tipo === 'reclamacion' ? 'HR' : tipo === 'feedback' ? 'FB' : 'CNT';
  const rand = Math.floor(1000 + Math.random() * 9000);
  const codigo = String(datos.codigoHR || datos.codigo || `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${rand}`).slice(0, 40);
  const id = `${prefix.toLowerCase()}_${now}_${rand}`;

  await upsertFilaPlana(db, 'forms', 'id', {
    id,
    codigo,
    tipo,
    nombre,
    documento,
    email,
    telefono,
    asunto,
    mensaje,
    calificacion,
    pedido_consumidor: pedidoConsumidor,
    bien_contratado: bienContratado,
    monto_reclamado: montoReclamado,
    tipo_incidencia: tipoIncidencia,
    estado: 'pendiente',
    creado: now,
    actualizado: now
  });

  return { ok: true, status: 201, id, codigo };
}

export function normalizarFilaForm(r) {
  return {
    ...r,
    datos: {
      ...r,
      comentario: r.mensaje,
      detalle: r.mensaje,
      pedido: r.pedido_consumidor
    }
  };
}
