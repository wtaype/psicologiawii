// src/feature/personal/modulos/correo/dataCorreo.js
// 🎯 Capa de Datos Local-First de Envíos de Correo con Sincronización Firestore y Resend API
// Colección: 'correos' · Documento: 'correo_{timestamp}' · 100% JS Nativo · Integrado con @widev

import { savels, getls } from '@widev';
import { auth, db } from '@core/servicios/firebase.js';
import { collection, doc, setDoc, getDocs, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { getUsuarioActivo } from '../negocio/dataNegocio.js';
import { datosNegocio } from '../../../../negocio.js';
const correosSemilla = {
  titulo: 'Centro de Correo & Notificaciones',
  subtitulo: 'Envío directo vía Resend API sin consumo extra de Firestore.',
  plantillas: [
    { id: 'citas', nombre: 'Confirmación de Cita', icono: 'fa-solid fa-calendar-check' },
    { id: 'seguimiento', nombre: 'Seguimiento Clínico', icono: 'fa-solid fa-heart-pulse' },
    { id: 'talleres', nombre: 'Talleres Vivenciales', icono: 'fa-solid fa-people-group' },
    { id: 'comprobante', nombre: 'Honorarios', icono: 'fa-solid fa-file-invoice-dollar' },
    { id: 'libre', nombre: 'Mensaje Libre', icono: 'fa-solid fa-envelope-open-text' }
  ],
  recibidos: []
};

export const STORAGE_KEY = 'wi_correos_historial';
export const STORAGE_KEY_AJUSTES = 'wi_correo_ajustes';
export const STORAGE_KEY_RECIBIDOS = 'wi_correos_recibidos';
export const STORAGE_KEY_BORRADORES = 'wi_correos_borradores';
export const COLECCION_CORREOS = 'correos';

// Memoria volátil en sesión
let _memoriaCorreos = null;

export const WORKER_CORREO_DEFAULT = 'https://correo.consultorioamerica.com';

/**
 * Normaliza la URL del Worker para envíos transaccionales autenticados (/enviar)
 */
export function resolverEndpointCorreo(custom = '') {
  const limpio = String(custom || '').trim().replace(/\/+$/, '');
  const valido = limpio && !limpio.includes('correo.psicologiawii.workers.dev') ? limpio : '';
  const base = (valido || import.meta.env.PUBLIC_CORREO_WORKER || WORKER_CORREO_DEFAULT).trim().replace(/\/+$/, '');
  return base.endsWith('/enviar') ? base : `${base}/enviar`;
}

/**
 * Obtiene los ajustes predeterminados de correo
 */
export function obtenerAjustesCorreo() {
  const guardado = getls(STORAGE_KEY_AJUSTES) || getls('minegocio_correo_ajustes');
  const negEmail = datosNegocio.emailAtencion || 'contacto@consultorioamerica.com';
  const negDominio = 'consultorioamerica.com';

  const remitenteValido = 'contacto@consultorioamerica.com';
  const responderAValido = guardado?.responderA || (negEmail.includes('@') ? negEmail : remitenteValido);
  const urlGuardada = guardado?.workerUrl && !String(guardado.workerUrl).includes('correo.psicologiawii.workers.dev')
    ? guardado.workerUrl
    : '';

  return {
    remitenteNombre: guardado?.remitenteNombre || datosNegocio.nombreCorto || datosNegocio.nombre || 'Consultorio Psicológico América',
    remitenteEmail: remitenteValido,
    responderA: responderAValido,
    dominio: negDominio,
    workerUrl: urlGuardada || import.meta.env.PUBLIC_CORREO_WORKER || WORKER_CORREO_DEFAULT
  };
}

/**
 * Guarda los ajustes predeterminados de correo
 */
export function guardarAjustesCorreo(nuevos = {}) {
  const actual = obtenerAjustesCorreo();
  const actualizado = { ...actual, ...nuevos };
  savels(STORAGE_KEY_AJUSTES, actualizado);
  return actualizado;
}

/**
 * Formatea una fecha a formato amigable en español: "21 Sep 2026, 12:38 pm"
 */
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

/**
 * Limpia y extrae una dirección de correo válida evitando símbolos extra o envoltorios erróneos
 */
export function limpiarEmail(str = '') {
  if (!str || typeof str !== 'string') return '';
  const match = str.match(/<([^>]+)>/);
  const email = (match ? match[1] : str).trim();
  return email.replace(/[<>\s]/g, '').trim();
}

/**
 * Formatea el remitente estrictamente bajo el estándar requerido por Resend:
 * "Nombre Remitente <email@dominio.com>"
 */
export function formatearRemitente(nombre = '', email = '') {
  let emailPuro = limpiarEmail(email);
  if (!emailPuro) {
    emailPuro = datosNegocio.contacto?.email || datosNegocio.email || '';
  }
  const nombreFallback = datosNegocio.nombreCorto || datosNegocio.nombre || '';
  const nombrePuro = (nombre || nombreFallback).replace(/[<>]/g, '').trim();

  return `${nombrePuro} <${emailPuro}>`.trim();
}

/**
 * Obtiene el historial de correos enviados (Caché local primero, luego memoria)
 */
export function obtenerCorreos() {
  if (_memoriaCorreos) return _memoriaCorreos;

  try {
    const local = getls(STORAGE_KEY);
    if (Array.isArray(local)) {
      _memoriaCorreos = local;
      return _memoriaCorreos;
    }
  } catch (e) {}

  _memoriaCorreos = [];
  return _memoriaCorreos;
}

/**
 * Guarda un correo en la caché local
 */
export function guardarCorreoLocal(correo) {
  const actual = obtenerCorreos();
  // Evitar duplicados por ID
  const filtrados = actual.filter(c => c.id !== correo.id);
  const nuevoHistorial = [correo, ...filtrados];
  _memoriaCorreos = nuevoHistorial;
  savels(STORAGE_KEY, nuevoHistorial);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:correo-enviado', { detail: correo }));
  }
}

/**
 * Envía un correo electrónico a través de la API de Resend y lo registra en Firestore 'correos'
 */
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
  responderA = ''
} = {}) {
  const ajustes = obtenerAjustesCorreo();
  const endpoint = resolverEndpointCorreo(ajustes.workerUrl);

  const token = await auth?.currentUser?.getIdToken?.();
  if (!token) {
    throw new Error('Inicia sesión como personal autorizado para enviar correos.');
  }

  if (!para) {
    throw new Error('Debes indicar al menos un correo de destinatario.');
  }

  if (!asunto) {
    throw new Error('El asunto del correo no puede estar vacío.');
  }

  const remitenteFinal = desde 
    ? (desde.includes('<') ? desde : `${ajustes.remitenteNombre} <${limpiarEmail(desde)}>`)
    : formatearRemitente(ajustes.remitenteNombre, ajustes.remitenteEmail);

  const responderAFinal = responderA 
    ? limpiarEmail(responderA) 
    : (limpiarEmail(ajustes.responderA) || datosNegocio.email || '');

  // Limpiar y asegurar formato de los destinatarios
  const rawDestinatarios = Array.isArray(para)
    ? para
    : [para];

  const destinatariosArray = rawDestinatarios
    .map(p => {
      const emailLimpio = limpiarEmail(p);
      return emailLimpio;
    })
    .filter(Boolean);

  if (destinatariosArray.length === 0) {
    throw new Error('El correo del destinatario no tiene un formato válido.');
  }

  // Limpiar y asegurar formato de las copias (CC)
  const rawCc = Array.isArray(cc)
    ? cc
    : (typeof cc === 'string' && cc ? cc.split(',') : []);

  const ccArray = rawCc
    .map(c => limpiarEmail(c))
    .filter(Boolean);

  // 1. Enviar a través de la API REST oficial de Resend
  const payloadResend = {
    from: remitenteFinal,
    to: destinatariosArray,
    subject: asunto,
    html: html || `<p>${mensaje.replace(/\n/g, '<br/>')}</p>`
  };

  if (ccArray.length > 0) {
    payloadResend.cc = ccArray;
  }
  if (responderAFinal) {
    payloadResend.reply_to = responderAFinal;
  }

  let respuestaResend = null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ...payloadResend, tipo })
    });

    respuestaResend = await res.json();

    if (!res.ok) {
      let errorMsg = respuestaResend?.error || respuestaResend?.message || `Error al enviar correo (HTTP ${res.status})`;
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

  // 2. Preparar documento oficial para Firestore con campos raíz limpios
  const ahora = new Date();
  const timestamp = ahora.getTime();
  const docId = `correo_${timestamp}`;
  const usuario = getUsuarioActivo();

  const registroCorreo = {
    id: docId,
    resendId: respuestaResend?.id || '',
    estado: 'enviado',
    destinatario: {
      para: destinatariosArray.join(', '),
      nombre: nombre || '',
      cc: ccArray
    },
    remitente: {
      desde,
      responderA
    },
    mensaje: {
      asunto,
      tipo,
      resumen: mensaje ? mensaje.substring(0, 90) : asunto,
      html: html || ''
    },
    relacion: {
      pedidoId: pedidoId || '',
      clienteId: clienteId || ''
    },
    autor: usuario.autor || datosNegocio.identidad?.especialista || datosNegocio.identidad?.nombre || 'Administrador',
    userId: usuario.userId || '',
    email: usuario.email || '',
    fecha: formatearFechaLegible(ahora),
    creado: serverTimestamp()
  };

  // 3. Guardar en caché local inmediatamente
  guardarCorreoLocal({
    ...registroCorreo,
    creado: timestamp
  });

  // 4. Modo compacto 7 colecciones: historial guardado localmente (sin colección extra en Firestore)
  return registroCorreo;
}

export async function sincronizarCorreosDesdeFirestore() {
  return obtenerCorreos();
}

const RECIBIDOS_DEMO = Array.isArray(correosSemilla?.recibidos) && correosSemilla.recibidos.length > 0
  ? correosSemilla.recibidos
  : [];

/**
 * Obtiene las plantillas configuradas para el negocio
 */
export function obtenerPlantillasDisponibles() {
  return Array.isArray(correosSemilla?.plantillas) ? correosSemilla.plantillas : [];
}

/**
 * Obtiene el encabezado y subtítulo del módulo de correos
 */
export function obtenerMetadatosCorreo() {
  return {
    titulo: correosSemilla?.titulo || 'Centro de Correo & Notificaciones',
    subtitulo: correosSemilla?.subtitulo || 'Gestor oficial institucional de notificaciones, comprobantes y plantillas.'
  };
}

/**
 * Obtiene la lista de correos recibidos (inbox) con normalización resiliente
 */
export function obtenerRecibidos() {
  let list = [];
  try {
    const local = getls(STORAGE_KEY_RECIBIDOS);
    if (Array.isArray(local) && local.length > 0) {
      list = local;
    }
  } catch (e) {}

  if (!list || list.length === 0) {
    list = RECIBIDOS_DEMO;
    savels(STORAGE_KEY_RECIBIDOS, list);
  }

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

/**
 * Marca un correo como leído
 */
export function marcarCorreoLeido(id) {
  const recibidos = obtenerRecibidos();
  const actualizados = recibidos.map(r => r.id === id ? { ...r, leido: true } : r);
  savels(STORAGE_KEY_RECIBIDOS, actualizados);
  return actualizados;
}

/**
 * Obtiene la lista de borradores
 */
export function obtenerBorradores() {
  try {
    const local = getls(STORAGE_KEY_BORRADORES);
    if (Array.isArray(local)) return local;
  } catch (e) {}
  return [];
}

/**
 * Guarda o actualiza un borrador
 */
export function guardarBorrador(borrador) {
  const actuales = obtenerBorradores();
  const id = borrador.id || `draft_${Date.now()}`;
  const filtrados = actuales.filter(b => b.id !== id);
  const nuevo = {
    ...borrador,
    id,
    carpeta: 'borradores',
    fecha: 'Borrador guardado: ' + formatearFechaLegible(new Date())
  };
  const list = [nuevo, ...filtrados];
  savels(STORAGE_KEY_BORRADORES, list);
  return nuevo;
}

/**
 * Elimina un borrador
 */
export function eliminarBorrador(id) {
  const actuales = obtenerBorradores();
  const filtrados = actuales.filter(b => b.id !== id);
  savels(STORAGE_KEY_BORRADORES, filtrados);
  return filtrados;
}

/**
 * Elimina un correo de cualquier carpeta
 */
export function eliminarCorreoPorCarpeta(id, carpeta = 'enviados') {
  if (carpeta === 'borradores') {
    return eliminarBorrador(id);
  }
  if (carpeta === 'recibidos') {
    const actuales = obtenerRecibidos();
    const filtrados = actuales.filter(c => c.id !== id);
    savels(STORAGE_KEY_RECIBIDOS, filtrados);
    return filtrados;
  }
  // Enviados
  const actuales = obtenerCorreos();
  const filtrados = actuales.filter(c => c.id !== id);
  _memoriaCorreos = filtrados;
  savels(STORAGE_KEY, filtrados);
  return filtrados;
}
