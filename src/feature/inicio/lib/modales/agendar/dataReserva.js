// src/feature/inicio/lib/modales/agendar/dataReserva.js
// 🎯 Capa de Envío de Citas desde la Web Pública hacia Firestore y Worker de Correo
// 100% JS Nativo · Integrado con Firestore 'citas' y Notificación Segura al Consultorio

import { db } from '@core/servicios/firebase.js';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

export const COLECCION_CITAS = 'citas';
const CORR_WORKER = (import.meta.env.PUBLIC_CORREO_WORKER || 'https://correo.consultorioamerica.com')
  .trim()
  .replace(/\/+$/, '');

/**
 * Registra una reserva web en Firestore y notifica al consultorio vía Worker (Carril Público 1A)
 */
export async function registrarReservaWeb({
  nombre,
  celular,
  email = '',
  ciudad = 'Lima, Perú',
  servicioId,
  servicioNombre,
  modalidad,
  fecha,
  hora,
  idioma = 'es',
  notas = ''
}) {
  const timestamp = Date.now();
  const id = `cita_${timestamp}`;
  const codigo = `CITA-${Math.floor(100 + Math.random() * 900)}`;

  const citaDoc = {
    id,
    codigo,
    creado: new Date().toISOString(),
    actualizado: new Date().toISOString(),
    paciente: {
      nombre,
      celular,
      email,
      ciudad,
      pais: 'PE',
      idioma
    },
    servicioId: servicioId || 'consulta-psicologica',
    servicioNombre: servicioNombre || 'Consulta Psicológica',
    modalidad: modalidad || 'Online (Google Meet)',
    sede: modalidad.toLowerCase().includes('presencial') ? 'Consultorio Sede América' : 'Google Meet',
    fecha,
    hora,
    estado: 'pendiente',
    precioPEN: 0,
    origen: 'web',
    notasPaciente: notas,
    correoEnviado: false,
    whatsappNotificado: false
  };

  // 1. Guardar en Firestore
  try {
    await setDoc(doc(db, COLECCION_CITAS, id), {
      ...citaDoc,
      creadoServidor: serverTimestamp()
    });
  } catch (err) {
    console.warn('[dataReserva] Guardando offline/local fallback:', err);
  }

  // 2. Notificar al consultorio vía Cloudflare Worker (Carril 1A -> CORREO_REENVIO)
  try {
    const res = await fetch(CORR_WORKER, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'solicitud-cita',
        app: 'Consultorio Psicológico América',
        nombre,
        correo: email || '',
        asunto: `Nueva Solicitud #${codigo} — ${servicioNombre || 'Consulta Psicológica'}`,
        servicio: servicioNombre || 'Consulta Psicológica',
        fecha,
        hora,
        modalidad: citaDoc.modalidad,
        mensaje: [
          `Código: ${codigo}`,
          `Paciente: ${nombre}`,
          `Celular / WhatsApp: ${celular || 'No indicado'}`,
          `Ciudad: ${ciudad}`,
          email ? `Correo: ${email}` : '',
          notas ? `Notas: ${notas}` : ''
        ]
          .filter(Boolean)
          .join('\n')
      })
    });
    citaDoc.correoEnviado = res.ok;
  } catch (e) {
    console.warn('[dataReserva] Aviso Worker correo:', e);
  }

  return citaDoc;
}
