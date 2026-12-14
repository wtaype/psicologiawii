import { auth, getDb, agregarAppCheck } from '@servicios/firebase.js';
import { wiRateLimit } from '@widev/ratelimit.js';
import { getls, removels, savels } from '@widev/storage.js';
import { collection, doc, getDocFromServer, getDocs, getDocsFromServer, limit, query, runTransaction, serverTimestamp, setDoc, where } from 'firebase/firestore';

const idValido = /^[a-z0-9]{7}$/;
const horaValida = /^([01]\d|2[0-3]):[0-5]\d$/;
const BASE_CITA_NUM = 10001;
const CORREO_WORKER = (import.meta.env.PUBLIC_CORREO_WORKER || 'https://correo.consultorioamerica.com').trim().replace(/\/+$/, '');

function fechaValida(fecha) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const dia = new Date(fecha);
  return !Number.isNaN(dia.getTime()) && dia.toISOString().startsWith(fecha);
}

const min = hora => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
const nuevoId = () => Array.from(crypto.getRandomValues(new Uint8Array(7)),
  v => (v % 36).toString(36)).join('');
const fechaIso = valor => valor?.toDate?.().toISOString() || valor || '';

async function dbActual() {
  const db = await getDb();
  if (!db) throw new Error('agendaNoDisponible');
  return db;
}

export function inicioValido(fecha, hora) {
  if (!fechaValida(fecha) || !horaValida.test(hora)) return null;
  const inicio = new Date(fecha + 'T' + hora + ':00-05:00');
  return inicio > new Date() ? inicio : null;
}

function texto(valor = '', max = 160) {
  if (typeof valor !== 'string' || valor.trim().length > max) throw new Error('datosInvalidos');
  return valor.trim();
}

function contacto(paciente, correo, celular) {
  const nombre = texto(paciente);
  const email = texto(correo, 254);
  const telefono = texto(celular, 35);
  if (!nombre ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      (telefono && (!/^\+?[\d ().-]+$/.test(telefono) || telefono.replace(/\D/g, '').length < 6))) {
    throw new Error('datosInvalidos');
  }
  return { nombre, email, telefono };
}

export async function solicitarCitaWeb(datos) {
  const { fechaCita, horaCita } = datos;
  if (!inicioValido(fechaCita, horaCita)) throw new Error('seleccionarHorario');
  const { nombre, email, telefono } = contacto(datos.nombre, datos.email, datos.telefono);
  const servicioNombre = texto(datos.servicioNombre), modalidad = texto(datos.modalidad), motivo = texto(datos.motivo, 800);
  if (!servicioNombre || !modalidad) throw new Error('datosInvalidos');
  await auth?.authStateReady?.();
  const uid = auth?.currentUser?.uid || null;
  if (!uid && (!email || !telefono)) throw new Error('datosInvalidos');
  const limite = wiRateLimit('solicitarCita', 1, 30_000);
  if (!limite.ok) throw new Error('esperaSolicitud');

  const id = nuevoId();
  const codigo = id.toUpperCase();
  await setDoc(doc(await dbActual(), 'citas', id), {
    estado: 'solicitada', origen: uid ? 'portal' : 'web', userId: uid || 'webuser',
    pacienteNombre: nombre, servicio: servicioNombre, modalidad, fecha: fechaCita, hora: horaCita,
    ...(email && { pacienteEmail: email }),
    ...(telefono && { pacienteCelular: telefono }),
    ...(motivo && { notas: motivo }),
    creado: serverTimestamp()
  });
  // El bloqueo local solo se activa después de guardar. Un fallo permite reintentar.
  try { limite.fail(); } catch { /* Almacenamiento local deshabilitado. */ }
  return { id, codigo };
}

const ACTIVAS = ['pendiente', 'confirmada'];

const horariosRef = db => doc(db, 'cliente', 'horarios');

export async function consultarOcupadas(fecha) {
  if (!fechaValida(fecha)) return [];
  const key = 'wi_ocupadas_' + fecha;
  const cached = getls(key);
  if (Array.isArray(cached)) return cached;
  const datos = (await getDocFromServer(horariosRef(await dbActual()))).data();
  const lista = datos?.dias?.[fecha] || [];
  savels(key, lista, 5 / 60);
  return lista;
}

// El índice público solo contiene horas y duraciones. No publica los códigos de invitación.
function liberar(dias, cita) {
  if (!cita?.citaId) return;
  const libres = dias[cita.fecha]?.filter(h => h.hora !== cita.hora);
  if (libres?.length) dias[cita.fecha] = libres;
  else delete dias[cita.fecha];
}

export async function listarSolicitudes() {
  const db = await dbActual();
  const snap = await getDocsFromServer(query(collection(db, 'citas'), where('estado', '==', 'solicitada'), limit(100)));
  return snap.docs.map(d => ({ ...d.data(), id: d.id, codigo: d.id.toUpperCase() }));
}

export async function descartarSolicitud(id) {
  const db = await dbActual();
  await runTransaction(db, async tx => {
    const ref = doc(db, 'citas', id);
    if ((await tx.get(ref)).data()?.estado !== 'solicitada') throw new Error('citaNoDisponible');
    tx.update(ref, { estado: 'descartada' });
  });
}

export async function guardarCitaFirestore(cita, solicitudId) {
  const db = await dbActual();
  const { fecha, hora, modalidad, userId } = cita;
  const duracion = Number(cita.duracion);
  const paciente = contacto(cita.pacienteNombre, cita.pacienteEmail, cita.pacienteCelular);
  if (!inicioValido(fecha, hora) || !Number.isInteger(duracion) || duracion < 5 || min(hora) + duracion > 1440 ||
      !ACTIVAS.includes(cita.estado) || !['Online', 'Presencial'].includes(modalidad)) throw new Error('datosInvalidos');

  const minutos = min(hora);
  const id = solicitudId || (cita.citaId && cita.id) || nuevoId();
  const ref = doc(db, 'citas', id);
  const agenda = horariosRef(db);
  const result = await runTransaction(db, async tx => {
    const control = (await tx.get(agenda)).data();
    const dias = control?.dias || {};
    const previa = (await tx.get(ref)).data();
    if (solicitudId ? previa?.estado !== 'solicitada' :
        cita.citaId ? !ACTIVAS.includes(previa?.estado) || previa.citaId !== cita.citaId || previa.userId !== userId : previa) {
      throw new Error('citaNoDisponible');
    }
    const hoy = new Date(Date.now() - 5 * 3600000).toISOString().slice(0,10);
    for (const dia of Object.keys(dias)) if (dia < hoy) delete dias[dia];
    liberar(dias, previa);
    const ocupadas = dias[fecha] ??= [];
    if (ocupadas.some(h => min(h.hora) < minutos + duracion && minutos < min(h.hora) + h.duracion)) {
      throw new Error('horarioOcupado');
    }
    ocupadas.push({ hora, duracion });
    const ultimo = control?.ultimoNumeroCita ?? BASE_CITA_NUM - 1;
    const citaId = previa?.citaId ?? ultimo + 1;
    const misma = previa?.citaId && ['fecha', 'hora', 'modalidad', 'duracion', 'pacienteEmail', 'enlace', 'direccion']
      .every(k => (previa[k] ?? '') === (cita[k] ?? ''));
    const oficial = {
      citaId, estado: misma ? previa.estado : previa?.citaId ? 'pendiente' : cita.estado,
      origen: previa?.origen || 'consultorio', userId: previa?.userId !== 'webuser' && previa?.userId || userId,
      pacienteNombre: paciente.nombre, fecha, hora, duracion, modalidad,
      ...(paciente.email && { pacienteEmail: paciente.email }),
      ...(paciente.telefono && { pacienteCelular: paciente.telefono }),
      creado: previa?.creado || serverTimestamp(), confirmo: misma ? previa.confirmo : null
    };
    for (const k of ['servicio', 'direccion', 'enlace', 'notas', 'honorarioPEN', 'pacienteWhatsapp']) {
      if (cita[k] || cita[k] === 0) oficial[k] = cita[k];
    }
    if (misma && previa.correoEnviado) oficial.correoEnviado = previa.correoEnviado;
    tx.set(agenda, { ultimoNumeroCita: Math.max(ultimo, citaId), dias });
    tx.set(ref, oficial);
    return { cita: paraPanel(id, oficial), fechaAnterior: previa?.fecha };
  });
  removels('wi_ocupadas_' + fecha, 'wi_ocupadas_' + result.fechaAnterior);
  return result.cita;
}

export async function actualizarCitaFirestore(id, estado) {
  const db = await dbActual();
  const ref = doc(db, 'citas', id);
  const fecha = await runTransaction(db, async tx => {
    const cita = (await tx.get(ref)).data();
    if (!ACTIVAS.includes(cita?.estado) || !['atendida','cancelada','confirmada'].includes(estado)) throw new Error('citaNoDisponible');
    if (!ACTIVAS.includes(estado)) {
      const agenda = horariosRef(db);
      const control = (await tx.get(agenda)).data();
      if (control) {
        liberar(control.dias, cita);
        tx.set(agenda, control);
      }
    }
    tx.update(ref, { estado });
    return cita.fecha;
  });
  removels('wi_ocupadas_' + fecha);
}

function paraPanel(id, cita) {
  return {
    ...cita, id, activo: ACTIVAS.includes(cita.estado),
    creado: cita.creado?.toDate ? fechaIso(cita.creado) : new Date().toISOString(),
    confirmadoEn: fechaIso(cita.confirmo), confirmadaPorPaciente: Boolean(cita.confirmo)
  };
}

export async function citasOficiales() {
  const db = await dbActual();
  const registros = await getDocsFromServer(query(collection(db, 'citas'), where('citaId', '>=', BASE_CITA_NUM)));
  return registros.docs.map(d => paraPanel(d.id, d.data()));
}

export function limiteCita({ fecha, hora, confirmo, confirmada }) {
  return Date.parse(fecha + 'T' + hora + ':00-05:00') + (confirmo || confirmada ? 86400000 : 0);
}

export async function citasDelPortal(uid) {
  if (!uid) return {};
  const db = await dbActual();
  const citas = await getDocs(query(collection(db, 'citas'), where('userId', '==', uid), where('estado', 'in', ACTIVAS)));
  return Object.fromEntries(citas.docs.filter(d => Date.now() < limiteCita(d.data())).map(d => [d.id, paraPanel(d.id, d.data())]));
}

export async function consultarInvitacion(evento, confirmar = false) {
  if (!idValido.test(evento)) throw new Error('citaNoDisponible');
  const db = await dbActual();
  const ref = doc(db, 'citas', evento);
  const validar = snap => {
    const cita = snap.data();
    if (!ACTIVAS.includes(cita?.estado) || !(Date.now() < limiteCita(cita))) throw new Error('citaNoDisponible');
    return cita;
  };
  if (!confirmar) {
    const cita = validar(await getDocFromServer(ref));
    return { ...cita, confirmada: Boolean(cita.confirmo) };
  }
  const headers = await agregarAppCheck({ 'Content-Type': 'application/json' });
  if (!headers['X-Firebase-AppCheck']) throw new Error('App Check no disponible');
  const cita = await runTransaction(db, async tx => {
    const actual = validar(await tx.get(ref));
    if (!actual.confirmo) tx.update(ref, { estado:'confirmada', confirmo:serverTimestamp() });
    return actual;
  });
  if (!cita.confirmo) avisar(evento, headers).catch(() => console.error('No se pudo notificar al consultorio'));
  return { ...cita, estado: 'confirmada', confirmada: true };
}

async function avisar(evento, headers) {
  const body = JSON.stringify({ tipo:'confirmacion-cita', evento });
  for (let i = 0; i < 3; i++) {
    const res = await fetch(CORREO_WORKER, { method:'POST', headers, body, keepalive:true }).catch(() => null);
    if (res?.ok) return;
    if (i === 2 || (res && res.status < 500 && res.status !== 429)) throw new Error('Aviso pendiente');
    await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
  }
}
