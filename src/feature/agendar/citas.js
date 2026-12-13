import { auth, getDb, agregarAppCheck } from '@servicios/firebase.js';
import { wiRateLimit } from '@widev/ratelimit.js';
import { getls, removels, savels } from '@widev/storage.js';
import { collection, doc, getDocFromServer, getDocs, getDocsFromServer, limit, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';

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

async function siguienteCodigoCita(db) {
  const snap = await getDocsFromServer(query(collection(db, 'citas'), orderBy('citaNum', 'desc'), limit(1)));
  const ultimo = Number(snap.docs[0]?.data()?.citaNum || 0);
  return ultimo >= BASE_CITA_NUM ? ultimo + 1 : BASE_CITA_NUM;
}

export async function solicitarCitaWeb(datos) {
  const { fechaCita, horaCita } = datos;
  if (!inicioValido(fechaCita, horaCita)) throw new Error('seleccionarHorario');
  const nombre = texto(datos.nombre), email = texto(datos.email, 254), telefono = texto(datos.telefono, 35);
  const servicioNombre = texto(datos.servicioNombre), modalidad = texto(datos.modalidad), motivo = texto(datos.motivo, 800);
  if (!nombre || !servicioNombre || !modalidad ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      (telefono && (!/^\+?[\d ().-]+$/.test(telefono) || telefono.replace(/\D/g, '').length < 6))) {
    throw new Error('datosInvalidos');
  }
  await auth?.authStateReady?.();
  const uid = auth?.currentUser?.uid || null;
  if (!uid && (!email || !telefono)) throw new Error('datosInvalidos');
  const limite = wiRateLimit('solicitarCita', 1, 30_000);
  if (!limite.ok) throw new Error('esperaSolicitud');

  const id = nuevoId();
  const codigo = id.toUpperCase();
  await setDoc(doc(await dbActual(), 'citas', id), {
    clase: 'solicitud',
    estado: 'solicitada',
    activo: true,
    origen: uid ? 'portal' : 'web',
    userId: uid || 'webuser',
    tipo: uid ? 'paciente' : 'webuser',
    codigo,
    citaId: null,
    nombre,
    email,
    telefono,
    servicioNombre,
    modalidad,
    fechaCita,
    horaCita,
    motivo,
    creado: serverTimestamp()
  });
  // El bloqueo local solo se activa después de guardar. Un fallo permite reintentar.
  try { limite.fail(); } catch { /* Almacenamiento local deshabilitado. */ }
  return { id, codigo };
}

export async function consultarOcupadas(fecha) {
  if (!fechaValida(fecha)) return [];
  const cacheKey = 'wi_ocupadas_' + fecha;
  const cached = getls(cacheKey);
  if (Array.isArray(cached)) return cached;
  const db = await dbActual();
  const snap = await getDocs(query(collection(db, 'citas'), where('fecha', '==', fecha), where('activo', '==', true)));
  const lista = snap.docs
    .map(d => d.data())
    .filter(d => d.hora && d.estado !== 'descartada')
    .map(d => ({ hora: d.hora, duracion: Number(d.duracion || 50) }));
  savels(cacheKey, lista, 5 / 60);
  return lista;
}

export async function listarSolicitudes() {
  const db = await dbActual();
  const snap = await getDocsFromServer(query(collection(db, 'citas'),
    where('clase', '==', 'solicitud'), where('estado', '==', 'solicitada'), limit(100)));
  return snap.docs.map(d => ({ id: d.id, codigo: d.data().codigo || d.id.toUpperCase(), ...d.data() }));
}

export async function descartarSolicitud(id) {
  const db = await dbActual();
  await runTransaction(db, async tx => {
    const ref = doc(db, 'citas', id);
    if ((await tx.get(ref)).data()?.estado !== 'solicitada') throw new Error('citaNoDisponible');
    tx.update(ref, { estado: 'descartada', activo: false, actualizado: serverTimestamp() });
  });
}

export async function guardarCitaFirestore(cita, solicitudId) {
  const db = await dbActual();
  const duracion = Number(cita.duracion ?? 50);
  const inicio = inicioValido(cita.fecha, cita.hora);
  if (!inicio || !Number.isInteger(duracion) || duracion < 5 || min(cita.hora) + duracion > 1440) {
    throw new Error('datosInvalidos');
  }

  const idExistente = solicitudId || (cita.citaId && cita.id);
  const id = idExistente || nuevoId();
  const ref = doc(db, 'citas', id);

  const [ocupadasSnap, numSiguiente] = await Promise.all([
    getDocsFromServer(query(collection(db, 'citas'), where('fecha', '==', cita.fecha), where('activo', '==', true))),
    cita.citaId ? Promise.resolve(Number(cita.citaId)) : siguienteCodigoCita(db)
  ]);

  const minutos = min(cita.hora);
  const hayCruce = ocupadasSnap.docs.some(d => {
    if (d.id === id) return false;
    const h = d.data();
    return h.hora && min(h.hora) < minutos + duracion && minutos < min(h.hora) + Number(h.duracion || 50);
  });
  if (hayCruce) throw new Error('horarioOcupado');

  return runTransaction(db, async tx => {
    const previa = idExistente ? (await tx.get(ref)).data() : null;
    if (solicitudId && previa?.estado !== 'solicitada') throw new Error('citaNoDisponible');
    if (cita.citaId && (!previa?.activo || previa.userId !== cita.userId)) throw new Error('citaNoDisponible');
    if (!idExistente && (await tx.get(ref)).exists()) throw new Error('citaNoDisponible');

    const anterior = previa?.clase === 'cita' ? previa : null;
    const citaNum = Number(anterior?.citaNum || anterior?.codigo || numSiguiente);
    const codigo = String(citaNum);
    const reprogramada = anterior && (anterior.fecha !== cita.fecha || anterior.hora !== cita.hora ||
      anterior.modalidad !== cita.modalidad || (anterior.pacienteEmail && anterior.pacienteEmail !== cita.pacienteEmail));
    const confirmo = anterior && !reprogramada ? (anterior.confirmo || null) : null;
    const userIdPrevio = previa?.userId && previa.userId !== 'webuser' ? previa.userId : null;
    const userId = userIdPrevio || cita.userId || auth?.currentUser?.uid || 'webuser';
    const tipo = cita.tipoRegistro === 'invitado' ? 'sin-registro' : (userId === 'webuser' ? 'webuser' : 'paciente');
    const { id: localId, confirmadaPorPaciente, confirmadoEn, clave, ...datos } = cita;

    const oficial = {
      ...datos,
      clase: 'cita',
      codigo,
      citaId: codigo,
      citaNum,
      duracion,
      activo: true,
      inicio,
      confirmo,
      userId,
      tipo,
      origen: previa?.origen || cita.origen || 'consultorio',
      creado: previa?.creado || serverTimestamp(),
      actualizado: serverTimestamp()
    };

    tx.set(ref, oficial);
    removels('wi_ocupadas_' + cita.fecha);
    return paraPanel(ref.id, oficial, confirmo);
  });
}

export async function actualizarCitaFirestore(id, estado) {
  const db = await dbActual();
  const ref = doc(db, 'citas', id);
  await runTransaction(db, async tx => {
    const cita = (await tx.get(ref)).data();
    if (!cita || (!cita.activo && estado !== 'descartada')) throw new Error('citaNoDisponible');
    const activo = !['descartada', 'atendida', 'cancelada'].includes(estado);
    tx.update(ref, { estado, activo, actualizado: serverTimestamp() });
    if (cita.fecha) removels('wi_ocupadas_' + cita.fecha);
  });
}

function paraPanel(id, cita, confirmo) {
  const ahora = new Date().toISOString();
  return {
    ...cita,
    id,
    estado: confirmo && cita.estado === 'pendiente' ? 'confirmada' : cita.estado,
    creado: cita.creado?.toDate ? fechaIso(cita.creado) : ahora,
    actualizado: cita.actualizado?.toDate ? fechaIso(cita.actualizado) : ahora,
    confirmadoEn: fechaIso(confirmo),
    confirmadaPorPaciente: Boolean(confirmo)
  };
}

export async function citasOficiales() {
  const db = await dbActual();
  const registros = await getDocsFromServer(query(collection(db, 'citas'), where('clase', '==', 'cita')));
  return registros.docs
    .filter(d => d.data().estado !== 'descartada')
    .map(d => paraPanel(d.id, d.data(), d.data().confirmo));
}

export function limiteCita({ inicio, fecha, hora, confirmo, confirmada }) {
  const base = inicio?.toMillis ? inicio.toMillis() : new Date(fecha + 'T' + hora + ':00-05:00').getTime();
  return base + (confirmo || confirmada ? 86400000 : 0);
}

export async function citasDelPortal(uid) {
  if (!uid) return {};
  const db = await dbActual();
  const citas = await getDocs(query(collection(db, 'citas'),
    where('userId', '==', uid), where('activo', '==', true)));
  const vigentes = citas.docs.filter(d => d.data().clase === 'cita' && Date.now() < limiteCita(d.data()));
  return Object.fromEntries(vigentes.map(d => {
    const c = d.data();
    return [d.id, {
      ...c,
      id: d.id,
      codigo: c.citaId || c.codigo,
      estado: c.confirmo ? 'confirmada' : 'pendiente',
      confirmadoEn: fechaIso(c.confirmo),
      confirmadaPorPaciente: Boolean(c.confirmo)
    }];
  }));
}

export async function consultarInvitacion(codigo, confirmar = false) {
  if (!idValido.test(codigo)) throw new Error('citaNoDisponible');
  const db = await dbActual();
  const ref = doc(db, 'citas', codigo);
  const cita = (await getDocFromServer(ref)).data();
  if (!cita?.activo || cita.clase !== 'cita' || Date.now() >= limiteCita(cita)) throw new Error('citaNoDisponible');
  if (confirmar && !cita.confirmo) {
    try {
      await updateDoc(ref, { confirmo: serverTimestamp(), estado: 'confirmada' });
      avisarConfirmacion(codigo).catch(error => console.error('Aviso de cita', error.message));
    } catch (error) {
      if (!(await getDocFromServer(ref)).data()?.confirmo) throw error;
    }
  }
  return { ...cita, id: codigo, confirmada: confirmar || Boolean(cita.confirmo) };
}

async function avisarConfirmacion(evento) {
  const headers = await agregarAppCheck({ 'Content-Type': 'application/json' });
  const body = JSON.stringify({ tipo: 'confirmacion-cita', evento });
  for (let intento = 0; ; intento++) {
    const res = await fetch(CORREO_WORKER, { method: 'POST', keepalive: true, headers, body })
      .catch(() => null);
    if (res?.ok) return;
    if (intento || (res && res.status < 500 && res.status !== 429)) {
      const data = await res?.json().catch(() => null);
      throw new Error(data?.error || 'No se pudo notificar al consultorio');
    }
    await new Promise(resolve => setTimeout(resolve, 1200));
  }
}
