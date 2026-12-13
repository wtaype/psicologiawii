import { auth, getDb } from '@servicios/firebase.js';
import { wiRateLimit } from '@widev/ratelimit.js';
import { addDoc, collection, doc, getDoc, getDocFromServer, getDocsFromServer, getDocs, limit, query, runTransaction, serverTimestamp, updateDoc, where } from 'firebase/firestore';

const claveValida = /^[A-F0-9]{32}$/;
const horaValida = /^([01]\d|2[0-3]):[0-5]\d$/;
function fechaValida(fecha) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const dia = new Date(fecha);
  return !Number.isNaN(dia.getTime()) && dia.toISOString().startsWith(fecha);
}
const min = hora => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
const nuevaClave = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
  v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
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
  const solicitud = await addDoc(collection(await dbActual(), 'citas'), {
    clase: 'solicitud', estado: 'solicitada', origen: uid ? 'portal' : 'web', clienteUid: uid,
    nombre, email, telefono, servicioNombre, modalidad, fechaCita, horaCita, motivo, creado: serverTimestamp()
  });
  // El bloqueo local solo se activa después de guardar. Un fallo permite reintentar.
  try { limite.fail(); } catch { /* Almacenamiento local deshabilitado. */ }
  return { id: solicitud.id, codigo: solicitud.id.slice(0, 8).toUpperCase() };
}

export async function consultarOcupadas(fecha) {
  if (!fechaValida(fecha)) return [];
  const db = await dbActual();
  const dia = await getDoc(doc(db, 'citas', 'dia_' + fecha));
  return Object.values(dia.data()?.horas || {});
}

export async function listarSolicitudes() {
  const db = await dbActual();
  const snap = await getDocsFromServer(query(collection(db, 'citas'),
    where('clase', '==', 'solicitud'), where('estado', '==', 'solicitada'), limit(100)));
  return snap.docs.map(d => ({ id: d.id, codigo: d.id.slice(0, 8).toUpperCase(), ...d.data() }));
}

export async function descartarSolicitud(id) {
  const db = await dbActual();
  await runTransaction(db, async tx => {
    const ref = doc(db, 'citas', id);
    if ((await tx.get(ref)).data()?.estado !== 'solicitada') throw new Error('citaNoDisponible');
    tx.update(ref, { estado: 'descartada', actualizado: serverTimestamp() });
  });
}


export async function guardarCitaFirestore(cita, solicitudId) {
  const db = await dbActual();
  const duracion = Number(cita.duracion ?? 50);
  const inicio = inicioValido(cita.fecha, cita.hora);
  if (!inicio || !Number.isInteger(duracion) || duracion < 5 || min(cita.hora) + duracion > 1440) {
    throw new Error('datosInvalidos');
  }

  const id = solicitudId || (cita.citaId && cita.id);
  const ref = id ? doc(db, 'citas', id) : doc(collection(db, 'citas'));
  const contador = doc(db, 'citas', 'contador');
  const dia = fecha => doc(db, 'citas', 'dia_' + fecha);
  return runTransaction(db, async tx => {
    const previa = id ? (await tx.get(ref)).data() : null;
    if (solicitudId && previa?.estado !== 'solicitada') throw new Error('citaNoDisponible');
    if (cita.citaId && (!previa?.activo || previa.userId !== cita.userId)) throw new Error('citaNoDisponible');
    const anterior = previa?.clase === 'cita' ? previa : null;
    const codigo = anterior?.codigo || String(((await tx.get(contador)).data()?.ultimoId || 10000) + 1);
    const diaRef = dia(cita.fecha);
    const horas = { ...(await tx.get(diaRef)).data()?.horas };
    const anteriorDia = anterior && anterior.fecha !== cita.fecha ? dia(anterior.fecha) : null;
    const anteriores = anteriorDia ? { ...(await tx.get(anteriorDia)).data()?.horas } : null;
    const minutos = min(cita.hora);
    if (Object.entries(horas).some(([key, h]) => key !== codigo && min(h.hora) < minutos + duracion &&
        minutos < min(h.hora) + h.duracion)) throw new Error('horarioOcupado');

    const reprogramada = anterior && (anterior.fecha !== cita.fecha || anterior.hora !== cita.hora ||
      anterior.modalidad !== cita.modalidad || anterior.pacienteEmail && anterior.pacienteEmail !== cita.pacienteEmail);
    const clave = anterior && !reprogramada ? anterior.clave : nuevaClave();
    const acceso = doc(db, 'citas', clave);
    const confirmo = anterior && !reprogramada ? (await tx.get(acceso)).data()?.confirmo || null : null;
    const userId = previa?.clienteUid || cita.userId;
    const { id: localId, confirmadaPorPaciente, confirmadoEn, ...datos } = cita;
    const oficial = {
      ...datos, clase: 'cita', codigo, citaId: codigo, clave, duracion, activo: true,
      userId, tipo: userId === 'invitados' ? 'invitado' : 'paciente',
      origen: previa?.origen || cita.origen || 'consultorio',
      creado: previa?.creado || serverTimestamp(), actualizado: serverTimestamp()
    };
    if (!anterior) tx.set(contador, { ultimoId: Number(codigo) });
    if (reprogramada) tx.delete(doc(db, 'citas', anterior.clave));
    if (anteriorDia) {
      delete anteriores[codigo];
      tx.set(anteriorDia, { clase: 'disponibilidad', horas: anteriores });
    }
    horas[codigo] = { hora: cita.hora, duracion };
    tx.set(diaRef, { clase: 'disponibilidad', horas });
    tx.set(ref, oficial);
    // La invitación lleva solo datos de la sesión. El contacto queda en el registro del consultorio.
    tx.set(acceso, {
      clase: 'acceso', activo: true, citaId: codigo, fecha: cita.fecha, hora: cita.hora,
      modalidad: cita.modalidad, direccion: cita.direccion || '', enlaceMapa: cita.enlaceMapa || '',
      enlaceMeet: cita.enlaceMeet || '', inicio, confirmo,
      pacienteUid: userId === 'invitados' ? null : userId
    });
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
    if (cita.activo && !activo) {
      const dia = doc(db, 'citas', 'dia_' + cita.fecha);
      const horas = { ...(await tx.get(dia)).data()?.horas };
      delete horas[cita.codigo];
      tx.set(dia, { clase: 'disponibilidad', horas });
    }
    if (estado === 'descartada' || estado === 'cancelada') {
      tx.update(doc(db, 'citas', cita.clave), { activo: false });
    }
    tx.update(ref, { estado, activo, actualizado: serverTimestamp() });
  });
}

function paraPanel(id, cita, confirmo) {
  const ahora = new Date().toISOString();
  return { ...cita, id, estado: confirmo && cita.estado === 'pendiente' ? 'confirmada' : cita.estado,
    creado: cita.creado?.toDate ? fechaIso(cita.creado) : ahora,
    actualizado: cita.actualizado?.toDate ? fechaIso(cita.actualizado) : ahora,
    confirmadoEn: fechaIso(confirmo), confirmadaPorPaciente: Boolean(confirmo) };
}

export async function citasOficiales() {
  const db = await dbActual();
  const registros = await getDocsFromServer(query(collection(db, 'citas'), where('clase', 'in', ['cita', 'acceso'])));
  const confirmaciones = new Map();
  const citas = [];
  for (const registro of registros.docs) {
    const datos = registro.data();
    if (datos.clase === 'acceso') confirmaciones.set(registro.id, datos.confirmo);
    else if (datos.estado !== 'descartada') citas.push(registro);
  }
  return citas.map(d => paraPanel(d.id, d.data(), confirmaciones.get(d.data().clave)));
}

export function limiteCita({ inicio, confirmo, confirmada }) {
  return inicio.toMillis() + (confirmo || confirmada ? 86400000 : 0);
}

export async function citasDelPortal(uid) {
  if (!uid) return {};
  const db = await dbActual();
  const citas = await getDocs(query(collection(db, 'citas'), where('clase', '==', 'acceso'),
    where('pacienteUid', '==', uid), where('activo', '==', true)));
  const vigentes = citas.docs.filter(d => Date.now() < limiteCita(d.data()));
  return Object.fromEntries(vigentes.map(d => {
    const c = d.data();
    return [d.id, { ...c, id: d.id, codigo: c.citaId, estado: c.confirmo ? 'confirmada' : 'pendiente',
      confirmadoEn: fechaIso(c.confirmo), confirmadaPorPaciente: Boolean(c.confirmo) }];
  }));
}

export async function consultarInvitacion(clave, confirmar = false) {
  if (!claveValida.test(clave)) throw new Error('citaNoDisponible');
  const db = await dbActual();
  const ref = doc(db, 'citas', clave);
  const cita = (await getDocFromServer(ref)).data();
  if (!cita?.activo || cita.clase !== 'acceso' || Date.now() >= limiteCita(cita)) throw new Error('citaNoDisponible');
  if (confirmar && !cita.confirmo) {
    try {
      await updateDoc(ref, { confirmo: serverTimestamp() });
    } catch (error) {
      if (!(await getDocFromServer(ref)).data()?.confirmo) throw error;
    }
  }
  return { ...cita, confirmada: confirmar || Boolean(cita.confirmo) };
}
