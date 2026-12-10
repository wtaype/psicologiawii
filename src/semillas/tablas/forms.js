// src/semillas/tablas/forms.js
// Tabla: forms (100% camelCase · DEFAULT CURRENT_TIMESTAMP · auto-migrable desde snake_case)
import { ahoraUtc, toIsoUtc, upsertFilaPlana, batchUpsertFilas, construirCreateTableSQL } from './motor.js';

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
    pedidoConsumidor: "TEXT DEFAULT ''",
    bienContratado: "TEXT DEFAULT ''",
    montoReclamado: "TEXT DEFAULT ''",
    tipoIncidencia: "TEXT DEFAULT ''",
    estado: "TEXT NOT NULL DEFAULT 'pendiente'",
    creado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP",
    actualizado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_forms_tipo ON forms(tipo, estado, creado DESC)'
  ],
  async migrarTabla(db, actuales) {
    if (!actuales.size) return false;
    const esVieja = actuales.has('pedido_consumidor') || actuales.has('bien_contratado') || actuales.has('monto_reclamado');
    const ddlRow = !esVieja
      ? await db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'forms' LIMIT 1`).first().catch(() => null)
      : null;
    const faltaCurrentTs = Boolean(ddlRow?.sql && !/creado\s+TEXT\s+NOT\s+NULL\s+DEFAULT\s+CURRENT_TIMESTAMP/i.test(ddlRow.sql));
    if (!esVieja && !faltaCurrentTs) return false;

    const { results: filas = [] } = await db.prepare(`SELECT * FROM forms`).all().catch(() => ({ results: [] }));
    await db.prepare(`DROP TABLE IF EXISTS forms`).run();
    await db.prepare(construirCreateTableSQL(TABLA_FORMS)).run();

    const filasMigrar = filas.filter((r) => r?.id).map((r) => ({
      id: String(r.id),
      codigo: r.codigo ? String(r.codigo) : null,
      tipo: String(r.tipo || 'contacto'),
      nombre: String(r.nombre || ''),
      documento: String(r.documento || ''),
      email: String(r.email || ''),
      telefono: String(r.telefono || ''),
      asunto: String(r.asunto || ''),
      mensaje: String(r.mensaje || ''),
      calificacion: Number(r.calificacion ?? 5),
      pedidoConsumidor: String(r.pedidoConsumidor ?? r.pedido_consumidor ?? ''),
      bienContratado: String(r.bienContratado ?? r.bien_contratado ?? ''),
      montoReclamado: String(r.montoReclamado ?? r.monto_reclamado ?? ''),
      tipoIncidencia: String(r.tipoIncidencia ?? r.tipo_incidencia ?? ''),
      estado: String(r.estado || 'pendiente'),
      creado: toIsoUtc(r.creado),
      actualizado: toIsoUtc(r.actualizado)
    }));

    await batchUpsertFilas(db, 'forms', 'id', filasMigrar);
    return true;
  }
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
  const pedidoConsumidor = String(datos.pedido || datos.pedidoConsumidor || datos.pedido_consumidor || '').trim().slice(0, 1500);
  const bienContratado = String(datos.bien || datos.bienContratado || datos.bien_contratado || '').trim().slice(0, 200);
  const montoReclamado = String(datos.monto || datos.montoReclamado || datos.monto_reclamado || '').trim().slice(0, 60);
  const tipoIncidencia = String(datos.tipoReclamo || datos.tipoIncidencia || datos.tipo_incidencia || '').trim().slice(0, 60);

  if (tipo === 'reclamacion' && (!mensaje || !datos.nombre)) {
    return { ok: false, status: 400, error: 'Faltan campos obligatorios del reclamo.' };
  }
  if (tipo === 'feedback' && !mensaje) {
    return { ok: false, status: 400, error: 'El comentario es obligatorio.' };
  }

  const nowIso = ahoraUtc();
  const prefix = tipo === 'reclamacion' ? 'HR' : tipo === 'feedback' ? 'FB' : 'CNT';
  const rand = Math.floor(1000 + Math.random() * 9000);
  const codigo = String(datos.codigoHR || datos.codigo || `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${rand}`).slice(0, 40);
  const id = `${prefix.toLowerCase()}_${Date.now()}_${rand}`;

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
    pedidoConsumidor,
    bienContratado,
    montoReclamado,
    tipoIncidencia,
    estado: 'pendiente',
    creado: nowIso,
    actualizado: nowIso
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
      pedido: r.pedidoConsumidor
    }
  };
}
