// src/feature/acercas/secciones/05-libro-reclamaciones/libroReclamacionesLogic.js
// Lógica de Persistencia y Despacho Legal para el Libro de Reclamaciones
import { datosNegocio } from '../../../../negocio.js';

const CLOUDFLARE_CORREO_ENDPOINT = (import.meta.env.PUBLIC_CORREO_WORKER || 'https://correo.consultorioamerica.com')
  .trim()
  .replace(/\/+$/, '');
const FIREBASE_PROJECT_ID = import.meta.env.PUBLIC_FIREBASE_PROJECT_ID || import.meta.env.FIREBASE_PROJECT_ID || 'psicologiawii';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

/**
 * Guarda la reclamación en Firestore (colección 'reclamaciones') y en caché local
 */
export async function guardarReclamoFirestore(reclamo) {
  try {
    const listRaw = localStorage.getItem('wiReclamaciones');
    const lista = listRaw ? JSON.parse(listRaw) : [];
    lista.unshift(reclamo);
    localStorage.setItem('wiReclamaciones', JSON.stringify(lista.slice(0, 10)));
  } catch {}

  try {
    const docId = reclamo.codigoHR.replace(/[^a-zA-Z0-9_-]/g, '_');
    const fields = {
      codigoHR: { stringValue: String(reclamo.codigoHR || '') },
      fecha: { stringValue: String(reclamo.fecha || '') },
      fechaTexto: { stringValue: String(reclamo.fechaTexto || '') },
      nombre: { stringValue: String(reclamo.nombre || '') },
      tipoDoc: { stringValue: String(reclamo.tipoDoc || 'DNI') },
      numDoc: { stringValue: String(reclamo.numDoc || '') },
      telefono: { stringValue: String(reclamo.telefono || '') },
      email: { stringValue: String(reclamo.email || '') },
      direccion: { stringValue: String(reclamo.direccion || '') },
      apoderado: { stringValue: String(reclamo.apoderado || '') },
      tipoBien: { stringValue: String(reclamo.tipoBien || 'Servicio') },
      monto: { stringValue: String(reclamo.monto || '0.00') },
      descBien: { stringValue: String(reclamo.descBien || '') },
      tipoReclamacion: { stringValue: String(reclamo.tipoReclamacion || 'Reclamo') },
      detalle: { stringValue: String(reclamo.detalle || '') },
      pedido: { stringValue: String(reclamo.pedido || '') },
      estado: { stringValue: 'pendiente' },
      proveedorRuc: { stringValue: String(datosNegocio.ruc || '') },
      proveedorRazon: { stringValue: String(datosNegocio.razonSocial || '') }
    };

    const res = await fetch(`${FIRESTORE_BASE}/reclamaciones?documentId=${docId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields })
    });

    return res.ok;
  } catch (err) {
    console.warn('[LibroReclamaciones] Firestore write fallback:', err);
    return false;
  }
}

/**
 * Despacha confirmación por correo electrónico vía Cloudflare Worker (Carril 1B INDECOPI)
 */
export async function enviarConfirmacionCorreo(reclamo) {
  if (!reclamo?.email) return false;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);

    const res = await fetch(CLOUDFLARE_CORREO_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        tipo: 'reclamo',
        reclamo
      })
    });
    clearTimeout(timeout);
    return res.ok;
  } catch (err) {
    console.warn('[LibroReclamaciones] Despacho email worker:', err);
    return false;
  }
}
