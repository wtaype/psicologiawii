import { doc, serverTimestamp, runTransaction } from 'firebase/firestore';
import { getDb, obtenerHeadersGestor } from '@core/servicios/firebase.js';
import { datosNegocio } from '@/negocio.js';

const base = (import.meta.env.PUBLIC_CORREO_WORKER || 'https://correo.consultorioamerica.com').trim().replace(/\/+$/, '');
const endpoint = base.endsWith('/enviar') ? base : base + '/enviar';

export async function enviarCorreo({ para, asunto, html, cita }) {
  const destino = String(para || '').trim();
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(destino)) throw new Error('Revisa el correo del destinatario.');
  if (!asunto?.trim() || !html?.trim()) throw new Error('Completa el asunto y el contenido del correo.');
  const headers = await obtenerHeadersGestor(true);
  if (!headers) throw new Error('Inicia sesión como personal autorizado para enviar correos.');

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      from: `${datosNegocio.nombreCorto || datosNegocio.nombre} <contacto@consultorioamerica.com>`,
      to: [destino], subject: asunto, html, reply_to: datosNegocio.emailAtencion
    })
  });
  const resultado = await res.json();
  if (!res.ok || resultado.ok === false) throw new Error(resultado.error || 'No se pudo enviar el correo.');
  if (cita) {
    const db = await getDb();
    const ref = doc(db, 'citas', cita.id);
    await runTransaction(db, async tx => {
      const actual = (await tx.get(ref)).data();
      if (actual?.fecha !== cita.fecha || actual.hora !== cita.hora || actual.pacienteEmail !== destino) return false;
      tx.update(ref, { correoEnviado: serverTimestamp() });
      return true;
    }).then(ok => { if (ok) cita.correoEnviado = new Date().toISOString(); })
      .catch(() => console.warn('Correo aceptado sin registrar la fecha de envío'));
  }
  return resultado;
}
