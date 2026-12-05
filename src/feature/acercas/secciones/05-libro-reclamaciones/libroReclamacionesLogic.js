// src/feature/acercas/secciones/05-libro-reclamaciones/libroReclamacionesLogic.js
// Lógica de Persistencia Blindada en D1 (/api/public/formularios) y Despacho Legal INDECOPI
import { datosNegocio } from '@/negocio.js';

const CLOUDFLARE_CORREO_ENDPOINT = (import.meta.env.PUBLIC_CORREO_WORKER || 'https://correo.consultorioamerica.com')
  .trim()
  .replace(/\/+$/, '');

/**
 * Guarda la reclamación en Cloudflare D1 (/api/public/formularios) y en caché local
 */
export async function guardarReclamoFirestore(reclamo) {
  try {
    const listRaw = localStorage.getItem('wiReclamaciones');
    const lista = listRaw ? JSON.parse(listRaw) : [];
    lista.unshift(reclamo);
    localStorage.setItem('wiReclamaciones', JSON.stringify(lista.slice(0, 10)));
  } catch {}

  try {
    const res = await fetch('/api/public/formularios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'reclamacion',
        website: reclamo.website || '',
        datos: {
          ...reclamo,
          proveedorRuc: String(datosNegocio.ruc || ''),
          proveedorRazon: String(datosNegocio.razonSocial || '')
        }
      })
    });
    return res.ok;
  } catch (err) {
    console.warn('[LibroReclamaciones] D1 write fallback:', err);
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
