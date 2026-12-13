// src/feature/personal/modulos/correo/dataCorreo.js
// Capa de Datos Local-First de Envíos de Correo vía Worker (correo.consultorioamerica.com)

import { savels, getls } from '@widev/storage.js';
import { obtenerHeadersGestor, getUsuarioActivo } from '@core/servicios/firebase.js';
import { datosNegocio } from '@/negocio.js';

export const STORAGE_KEY = 'wi_correos_historial';
export const STORAGE_KEY_AJUSTES = 'wi_correo_ajustes';
export const STORAGE_KEY_RECIBIDOS = 'wi_correos_recibidos';
export const STORAGE_KEY_BORRADORES = 'wi_correos_borradores';
export const WORKER_CORREO_DEFAULT = 'https://correo.consultorioamerica.com';

let _memoriaCorreos = null;

export function resolverEndpointCorreo(custom = '') {
  const base = (String(custom || '').trim() || import.meta.env.PUBLIC_CORREO_WORKER || WORKER_CORREO_DEFAULT)
    .trim()
    .replace(/\/+$/, '');
  return base.endsWith('/enviar') ? base : `${base}/enviar`;
}

export function obtenerAjustesCorreo() {
  const guardado = getls(STORAGE_KEY_AJUSTES);
  const negEmail = datosNegocio.emailAtencion || 'contacto@consultorioamerica.com';
  const remitenteEmail = 'contacto@consultorioamerica.com';

  return {
    remitenteNombre: guardado?.remitenteNombre || datosNegocio.nombreCorto || datosNegocio.nombre || 'Consultorio Psicológico América',
    remitenteEmail,
    responderA: guardado?.responderA || (negEmail.includes('@') ? negEmail : remitenteEmail),
    dominio: 'consultorioamerica.com',
    workerUrl: guardado?.workerUrl || import.meta.env.PUBLIC_CORREO_WORKER || WORKER_CORREO_DEFAULT
  };
}

export function guardarAjustesCorreo(nuevos = {}) {
  const actualizado = { ...obtenerAjustesCorreo(), ...nuevos };
  savels(STORAGE_KEY_AJUSTES, actualizado);
  return actualizado;
}

function formatearFechaLegible(dateObj = new Date()) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(d);
}

export function limpiarEmail(str = '') {
  if (!str || typeof str !== 'string') return '';
  const match = str.match(/<([^>]+)>/);
  return (match ? match[1] : str).trim().replace(/[<>\s]/g, '');
}

export function formatearRemitente(nombre = '', email = '') {
  const emailPuro = limpiarEmail(email) || datosNegocio.contacto?.email || datosNegocio.email || '';
  const nombrePuro = (nombre || datosNegocio.nombreCorto || datosNegocio.nombre || '').replace(/[<>]/g, '').trim();
  return `${nombrePuro} <${emailPuro}>`.trim();
}

export function obtenerCorreos() {
  if (_memoriaCorreos) return _memoriaCorreos;
  try {
    const local = getls(STORAGE_KEY);
    if (Array.isArray(local)) {
      _memoriaCorreos = local;
      return _memoriaCorreos;
    }
  } catch {}
  _memoriaCorreos = [];
  return _memoriaCorreos;
}

export function guardarCorreoLocal(correo) {
  const nuevoHistorial = [correo, ...obtenerCorreos().filter(c => c.id !== correo.id)];
  _memoriaCorreos = nuevoHistorial;
  savels(STORAGE_KEY, nuevoHistorial);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:correo-enviado', { detail: correo }));
  }
}

export async function enviarCorreo({
  para,
  nombre = '',
  cc = [],
  asunto,
  tipo = 'general',
  mensaje = '',
  html = '',
  pedidoId = '',
  clienteId = '',
  desde = '',
  responderA = '',
  guardarHistorial = true
} = {}) {
  const ajustes = obtenerAjustesCorreo();
  const endpoint = resolverEndpointCorreo(ajustes.workerUrl);

  const hdrs = await obtenerHeadersGestor(true);
  if (!hdrs) throw new Error('Inicia sesión como personal autorizado para enviar correos.');
  if (!para) throw new Error('Debes indicar al menos un correo de destinatario.');
  if (!asunto) throw new Error('El asunto del correo no puede estar vacío.');

  const remitenteFinal = desde
    ? (desde.includes('<') ? desde : `${ajustes.remitenteNombre} <${limpiarEmail(desde)}>`)
    : formatearRemitente(ajustes.remitenteNombre, ajustes.remitenteEmail);
  const responderAFinal = limpiarEmail(responderA || ajustes.responderA);

  const rawPara = Array.isArray(para) ? para : String(para).split(',');
  const destinatariosArray = rawPara.map(limpiarEmail).filter(Boolean);
  if (!destinatariosArray.length) throw new Error('El correo del destinatario no tiene un formato válido.');

  const rawCc = Array.isArray(cc) ? cc : (typeof cc === 'string' && cc ? cc.split(',') : []);
  const ccArray = rawCc.map(limpiarEmail).filter(Boolean);

  const appCheck = hdrs['X-Firebase-AppCheck'] || '';
  const payload = {
    from: remitenteFinal,
    to: destinatariosArray,
    subject: asunto,
    html: html || `<p>${mensaje.replace(/\n/g, '<br/>')}</p>`,
    tipo,
    ...(appCheck ? { appCheck } : {}),
    ...(ccArray.length ? { cc: ccArray } : {}),
    ...(responderAFinal ? { reply_to: responderAFinal } : {})
  };

  let respuesta = null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Authorization: hdrs.Authorization,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    respuesta = await res.json();
    if (!res.ok) {
      let errorMsg = respuesta?.error || respuesta?.message || `Error al enviar correo (HTTP ${res.status})`;
      if (errorMsg.includes('Invalid `from` field') || errorMsg.includes('Invalid `to` field')) {
        errorMsg = 'Formato de remitente o destinatario no válido. Se espera un correo limpio.';
      }
      throw new Error(errorMsg);
    }
  } catch (err) {
    const msg = err?.name === 'AbortError' ? 'Tiempo de espera agotado al conectar con el servidor de correo.' : (err?.message || err);
    console.error('[dataCorreo] Error al enviar vía Worker:', err);
    throw new Error(msg);
  } finally {
    clearTimeout(timer);
  }

  const ahora = new Date();
  const timestamp = ahora.getTime();
  const usuario = getUsuarioActivo();
  const registroCorreo = {
    id: `correo_${timestamp}`,
    resendId: respuesta?.id || '',
    estado: 'enviado',
    destinatario: { para: destinatariosArray.join(', '), nombre: nombre || '', cc: ccArray },
    remitente: { desde, responderA },
    mensaje: { asunto, tipo, resumen: mensaje ? mensaje.substring(0, 90) : asunto, html: html || '' },
    relacion: { pedidoId: pedidoId || '', clienteId: clienteId || '' },
    autor: usuario.autor || datosNegocio.identidad?.especialista || datosNegocio.identidad?.nombre || 'Administrador',
    userId: usuario.userId || '',
    email: usuario.email || '',
    fecha: formatearFechaLegible(ahora),
    creado: timestamp
  };

  if (guardarHistorial) guardarCorreoLocal(registroCorreo);
  return registroCorreo;
}

export async function sincronizarCorreosDesdeFirestore() {
  return obtenerCorreos();
}

export function obtenerRecibidos() {
  let list = [];
  try {
    const local = getls(STORAGE_KEY_RECIBIDOS);
    if (Array.isArray(local)) list = local;
  } catch {}

  return list.map(item => ({
    ...item,
    id: item.id || `rec_${Date.now()}`,
    de: item.de || item.remitente?.desde || 'Consultante',
    asunto: item.asunto || item.mensaje?.asunto || 'Consulta Psicológica',
    tag: item.tag || item.categoria || item.mensaje?.tipo || 'Cita',
    fecha: item.fecha || 'Reciente',
    mensaje: typeof item.mensaje === 'string' ? item.mensaje : (item.mensaje?.resumen || item.mensaje?.html || item.resumen || ''),
    leido: !!item.leido
  }));
}

export function marcarCorreoLeido(id) {
  const actualizados = obtenerRecibidos().map(r => r.id === id ? { ...r, leido: true } : r);
  savels(STORAGE_KEY_RECIBIDOS, actualizados);
  return actualizados;
}

export function obtenerBorradores() {
  try {
    const local = getls(STORAGE_KEY_BORRADORES);
    if (Array.isArray(local)) return local;
  } catch {}
  return [];
}

export function guardarBorrador(borrador) {
  const id = borrador.id || `draft_${Date.now()}`;
  const nuevo = {
    ...borrador,
    id,
    carpeta: 'borradores',
    fecha: 'Borrador guardado: ' + formatearFechaLegible(new Date())
  };
  savels(STORAGE_KEY_BORRADORES, [nuevo, ...obtenerBorradores().filter(b => b.id !== id)]);
  return nuevo;
}

export function eliminarBorrador(id) {
  const filtrados = obtenerBorradores().filter(b => b.id !== id);
  savels(STORAGE_KEY_BORRADORES, filtrados);
  return filtrados;
}

export function eliminarCorreoPorCarpeta(id, carpeta = 'enviados') {
  if (carpeta === 'borradores') return eliminarBorrador(id);
  if (carpeta === 'recibidos') {
    const filtrados = obtenerRecibidos().filter(c => c.id !== id);
    savels(STORAGE_KEY_RECIBIDOS, filtrados);
    return filtrados;
  }
  const filtrados = obtenerCorreos().filter(c => c.id !== id);
  _memoriaCorreos = filtrados;
  savels(STORAGE_KEY, filtrados);
  return filtrados;
}
