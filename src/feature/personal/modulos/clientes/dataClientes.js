import { guardarCitaFirestore, actualizarCitaFirestore, citasOficiales } from '@feature/agendar/citas.js';
import { auth, getDb } from '@servicios/firebase.js';
import { collection, doc, getDocFromServer, getDocsFromServer, query, where, writeBatch, runTransaction, updateDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { leerPanel, guardarPanel } from './cache.js';
import { datosNegocio } from '@/negocio.js';
import { wiPath } from '@widev/navegador.js';
import { removels } from '@widev/storage.js';
import { avatar as calcIniciales } from '@widev/nombre.js';
export const BASE_CODIGO_CITA = 10001;


export function generarSiguienteCodigoCita() {
  const existentes = obtenerCitasConsolidadasLocal()
    .map(c => parseInt(String(c.citaId || '').replace(/\D/g, ''), 10))
    .filter(n => !isNaN(n) && n >= BASE_CODIGO_CITA);
  return String(existentes.length ? Math.max(...existentes) + 1 : BASE_CODIGO_CITA);
}

let panel = {};
let pendiente;
const sesion = () => panel.uid && panel.uid === auth.currentUser?.uid ? panel : {};
const guardarCache = () => sesion().uid && guardarPanel(panel.uid, panel);
export const ultimaSincronizacion = () => sesion().sincronizado;

export const AJUSTES_DEFAULT = {
  tarifaDefecto: '',
  duracionMin: 50,
  horaDefecto: '19:30',
  modalidadDefecto: 'Online',
  meetBase: ''
};

export const normalizarModalidadCita = valor => /presencial/i.test(valor) ? 'Presencial' : 'Online';

export const PLANTILLAS_DEFAULT = {
  correoAsunto: 'Confirmación de citas en Consultorio Psicológico América',
  correoSaludo: 'Confirmamos con éxito tu sesión terapéutica con la especialista Lic. Sofia Reynaga.',
  correoRecordatorio: 'Tu espacio terapéutico está protegido bajo estricto secreto profesional. Te recomendamos conectarte o presentarte 5 minutos antes.',
  correoFirma: 'Consultorio Psicológico América · C.Ps.P. 49425',
  whatsappCita: '{saludo}. {aviso}Por favor, confirma tu cita aquí: {link}'
};

function normalizarCliente(c) {
  const uid = c.uid || c.id;
  const nombre = (c.nombre || c.razonSocial || '').trim();
  const apellidos = (c.apellidos || '').trim();
  const nombreCompleto = `${nombre} ${apellidos}`.trim() || nombre;
  const usuario = c.usuario || '';
  const iniciales = c.iniciales || calcIniciales(nombreCompleto || usuario);
  const avatarUrl = c.avatar || '';
  const estadoValido = ['activo', 'suspendido', 'sin-password'].includes(c.estado)
    ? c.estado
    : (c.debeCambiarPassword ? 'sin-password' : 'activo');

  return {
    id: c.id || uid,
    uid,
    pacienteId: c.pacienteId || '',
    notasInternas: c.notasInternas || '',
    smileId: c.smileId || '',
    usuario,
    nombre,
    apellidos,
    contacto: nombreCompleto,
    email: c.email || '',
    celular: c.celular || '',
    whatsapp: c.whatsapp || '',
    rol: 'cliente',
    estado: c.uid ? estadoValido : (c.invitado || c.invitadoEn) ? 'invitado' : 'sin-cuenta',
    avatar: avatarUrl,
    iniciales,
    // Datos clínicos (viven en pacientes/{id}.perfil)
    documentoTipo: c.documentoTipo || 'DNI',
    documento: String(c.documento || '').trim(),
    pais: c.pais || 'Perú',
    ciudad: c.ciudad || '',
    idiomaPreferido: c.idiomaPreferido || 'es',
    motivoConsulta: c.motivoConsulta || '',
    modalidad: c.modalidad ? normalizarModalidadCita(c.modalidad) : '',
    horarioFavorito: c.horarioFavorito || '',
    gustos: c.gustos || '',
    categoria: c.categoria || '',
    totalSesiones: typeof c.totalSesiones === 'number' ? c.totalSesiones : (parseInt(c.sesiones, 10) || 1),
    honorarioPEN: Number.isFinite(parseFloat(c.honorarioPEN)) ? parseFloat(c.honorarioPEN) : null,
    fechaInicio: c.fechaInicio || new Date().toISOString().slice(0, 10)
  };
}

export const obtenerClientes = () => sesion().clientes || [];

export const siguientePacienteId = () => (sesion().ultimoPacienteId ?? 50000) + 1;

export async function guardarCliente({ nombre, apellidos, celular, whatsapp, email, notasInternas, modalidad, motivoConsulta, honorarioPEN, idiomaPreferido }) {
  email = email.trim().toLowerCase();
  const duplicado = 'Ya existe un paciente con ese correo. Búscalo en el directorio.';
  if (obtenerClientes().some(c => c.email.trim().toLowerCase() === email)) throw new Error(duplicado);
  if (!sesion().clientes) throw new Error('Actualiza el directorio antes de guardar.');
  for (const [campo, valor] of Object.entries({ celular, WhatsApp: whatsapp })) {
    if (valor && !/^\d{7,15}$/.test(valor.replace(/\D/g, ''))) throw new Error('Revisa el número de ' + campo + '.');
  }
  const db = await getDb();
  const secuencia = doc(db, 'cliente', 'secuenciaPacientes');
  const perfil = {};
  if (modalidad) perfil.modalidad = modalidad;
  if (motivoConsulta) perfil.motivoConsulta = motivoConsulta;
  if (honorarioPEN) perfil.honorarioPEN = Number(honorarioPEN);
  if (idiomaPreferido === 'en') perfil.idiomaPreferido = idiomaPreferido;
  const ficha = { nombre, email, userId: null };
  if (apellidos) ficha.apellidos = apellidos;
  if (celular) ficha.celular = celular;
  if (whatsapp) ficha.whatsapp = whatsapp;
  if (Object.keys(perfil).length) ficha.perfil = perfil;
  // El contador serializa las altas. Ante un conflicto se repite también la consulta del correo.
  const pacienteId = await runTransaction(db, async tx => {
    const ultimo = (await tx.get(secuencia)).data()?.ultimoId ?? 50000;
    const numero = Math.max(ultimo, panel.ultimoPacienteId ?? 50000) + 1;
    const ref = doc(db, 'pacientes', String(numero));
    if ((await tx.get(ref)).exists()) throw new Error('Actualiza el directorio para obtener el siguiente ID.');
    const repetidos = await getDocsFromServer(query(collection(db, 'pacientes'), where('email', '==', email)));
    if (!repetidos.empty) throw new Error(duplicado);
    tx.set(secuencia, { tipo: 'secuenciaPacientes', ultimoId: numero });
    tx.set(ref, { ...ficha, pacienteId: numero });
    if (notasInternas) tx.set(doc(db, 'cliente', 'nota_' + numero), { tipo: 'nota', texto: notasInternas });
    return numero;
  });
  panel.ultimoPacienteId = pacienteId;
  const paciente = normalizarCliente({ ...ficha, ...perfil, pacienteId, id: String(pacienteId), notasInternas });
  panel.clientes.unshift(paciente);
  await guardarCache();
  return paciente;
}

export async function marcarInvitacion(paciente) {
  await updateDoc(doc(await getDb(), 'pacientes', paciente.id), { invitado: true });
  paciente.estado = 'invitado';
  await guardarCache();
}

/**
 * Guarda o actualiza una cita en la agenda oficial de Firestore.
 */
export async function guardarCitaEnCliente(uidTarget, citaData, pacienteSnapshot = {}) {
  const docId = uidTarget || 'webuser';
  const modalidad = normalizarModalidadCita(citaData.modalidad);

  let citaObj = {
    id: citaData.id,
    citaId: citaData.citaId || null,
    userId: docId,
    servicio: citaData.servicio ?? '',
    fecha: citaData.fecha || new Date().toISOString().slice(0, 10),
    hora: citaData.hora || '19:30',
    duracion: citaData.duracion || obtenerAjustesClientesLocal().duracionMin || 50,
    modalidad,
    enlace: citaData.enlace || '',
    direccion: modalidad === 'Presencial' ? String(citaData.direccion || '').trim().slice(0, 240) : '',
    estado: citaData.estado || 'confirmada',
    confirmadaPorPaciente: Boolean(citaData.confirmadaPorPaciente),
    ...(citaData.confirmadoEn ? { confirmadoEn: citaData.confirmadoEn } : {}),
    origen: citaData.origen || 'consultorio',
    honorarioPEN: citaData.honorarioPEN === 0 || Number(citaData.honorarioPEN) > 0 ? Number(citaData.honorarioPEN) : undefined,
    notas: citaData.notas || '',
    pacienteNombre: pacienteSnapshot.nombre ? `${pacienteSnapshot.nombre} ${pacienteSnapshot.apellidos || ''}`.trim() : (citaData.pacienteNombre || 'Paciente'),
    pacienteEmail: pacienteSnapshot.email || citaData.pacienteEmail || '',
    pacienteCelular: pacienteSnapshot.celular || citaData.pacienteCelular || '',
    pacienteWhatsapp: obtenerClientes().find(p => p.id === docId || p.uid === docId)?.whatsapp,

  };

  citaObj = await guardarCitaFirestore(citaObj, citaData.solicitudId);
  const lista = obtenerCitasConsolidadasLocal();
  const idx = lista.findIndex(x => x.id === citaObj.id);
  if (idx >= 0) lista[idx] = citaObj;
  else lista.unshift(citaObj);

  panel.citas = lista;
  await guardarCache();

  return citaObj;
}

export async function cambiarEstadoCitaCliente(_docId, citaId, estado) {
  const lista = obtenerCitasConsolidadasLocal();
  const cita = lista.find(c => c.id === citaId);
  if (!cita) throw new Error('Cita no disponible.');
  await actualizarCitaFirestore(citaId, estado);
  if (estado === 'cancelada') panel.citas = lista.filter(c => c !== cita);
  Object.assign(cita, { estado, activo: !['atendida', 'cancelada', 'descartada'].includes(estado) });
  await guardarCache();
  return cita;
}

export async function guardarCertificadoEnCliente(uid, certData) {
  const db = await getDb();
  const ref = doc(collection(db, 'certificados'));
  const certificado = { ...certData, certificadoId: ref.id, uid: uid === 'invitados' ? null : uid,
    uidCertificado: auth.currentUser.uid, emitido: serverTimestamp() };
  await setDoc(ref, certificado);
  return certificado;
}

function completarAjustes(guardados = {}) {
  return {
    ...AJUSTES_DEFAULT,
    direccionBase: datosNegocio.direccionSede || '',
    mapaBase: wiPath.https(datosNegocio.mapsUrl),
    ...guardados,
    modalidadDefecto: normalizarModalidadCita(guardados.modalidadDefecto || AJUSTES_DEFAULT.modalidadDefecto)
  };
}

export const obtenerAjustesClientesLocal = () => completarAjustes(sesion().ajustes);
export const tarifaCliente = c => c.honorarioPEN ?? (parseFloat(sesion().ajustes?.tarifaDefecto) || 0);
export function obtenerPlantillasClientesLocal() {
  const p = { ...PLANTILLAS_DEFAULT, ...sesion().plantillas };
  if (p.whatsappCita === 'Hola, {nombre}. Te esperamos el {fecha} a las {hora} (hora de Lima). Revisa tu cita aquí:\n{link}') {
    p.whatsappCita = PLANTILLAS_DEFAULT.whatsappCita;
  }
  return p;
}
export const obtenerCitasConsolidadasLocal = () => sesion().citas || [];

async function guardarConfiguracion(id, datos) {
  await setDoc(doc(await getDb(), 'cliente', id), { ...datos, actualizado: serverTimestamp() }, { merge: true });
  panel[id] = datos;
  await guardarCache();
  return datos;
}

export async function guardarAjustesClientes(ajustesPayload = {}) {
  const finalObj = completarAjustes(ajustesPayload);
  for (const campo of ['meetBase', 'mapaBase']) {
    const enlace = wiPath.https(finalObj[campo]);
    if (finalObj[campo] && !enlace) throw new Error('Pega enlaces HTTPS válidos para Meet y Google Maps.');
    finalObj[campo] = enlace;
  }
  return guardarConfiguracion('ajustes', finalObj);
}

export const guardarPlantillasClientes = datos => guardarConfiguracion('plantillas', { ...PLANTILLAS_DEFAULT, ...datos });

export async function eliminarCliente(id) {
  const db = await getDb();
  const lote = writeBatch(db);
  const paciente = obtenerClientes().find(c => c.id === id);
  if (paciente?.smileId && paciente.uid === id) lote.delete(doc(db, 'smiles', id));
  if (/^\d+$/.test(id)) lote.delete(doc(db, 'cliente', 'nota_' + id));
  lote.delete(doc(db, 'pacientes', id));
  if (id.startsWith('f_')) lote.delete(doc(db, 'pacientes', 'nota_' + id));
  await lote.commit();
  panel.clientes = obtenerClientes().filter(c => c.id !== id);
  await guardarCache();
  window.dispatchEvent(new CustomEvent('wi:cliente-eliminado', { detail: { id } }));
  return panel.clientes;
}

async function leerDirectorio(origen, lectura) {
  try {
    return await lectura;
  } catch (error) {
    console.warn('Directorio · ' + origen, error.code || error.name);
    throw Object.assign(new Error('No se pudo consultar ' + origen), { code: error.code, origen });
  }
}

async function cargarPanel(forzar) {
  await auth.authStateReady();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Inicia sesi\u00f3n para continuar.');
  const db = await getDb();
  removels('wi_crm_clientes', 'wi_certificados_consolidados', 'wi_citas_consolidadas', 'wi_cliente_ajustes', 'wi_cliente_plantillas');
  const copia = !forzar && await leerPanel(uid);
  if (copia) {
    const personal = await leerDirectorio('sesión del personal', getDocFromServer(doc(db, 'smiles', uid)));
    if (!['personal', 'gestor', 'admin'].includes(personal.data()?.rol) || uid !== auth.currentUser?.uid) {
      panel = {};
      removels('wi_panel_pacientes');
      throw Object.assign(new Error('Acceso denegado'), { code: 'permission-denied', origen: 'rol del personal' });
    }
    panel = copia;
    return panel.clientes;
  }

  const [usuarios, perfiles, ajustes, plantillas, citas, auxiliares] = await Promise.all([
    leerDirectorio('smiles', getDocsFromServer(query(collection(db, 'smiles'), where('rol', '==', 'cliente')))),
    leerDirectorio('pacientes', getDocsFromServer(collection(db, 'pacientes'))),
    leerDirectorio('cliente/ajustes', getDocFromServer(doc(db, 'cliente', 'ajustes'))),
    leerDirectorio('cliente/plantillas', getDocFromServer(doc(db, 'cliente', 'plantillas'))),
    leerDirectorio('citas', citasOficiales()),
    leerDirectorio('cliente · notas, perfiles y numeración', getDocsFromServer(query(collection(db, 'cliente'), where('tipo', 'in', ['secuenciaPacientes', 'nota', 'perfil']))))
  ]);
  if (auth.currentUser?.uid !== uid) throw new Error('Sesi\u00f3n finalizada.');
  const cuentas = new Map(usuarios.docs.map(d => [d.id, d.data()]));
  const privados = new Map(auxiliares.docs.map(d => [d.id, d.data()]));
  let ultimoPacienteId = privados.get('secuenciaPacientes')?.ultimoId ?? 50000;
  const notas = new Map(perfiles.docs.filter(d => d.id.startsWith('nota_f_')).map(d => [d.id.slice(5), d.data().texto]));
  const clientes = [];
  for (const doc of perfiles.docs) {
    const ficha = doc.data();
    const cuenta = cuentas.get(ficha.userId);
    const numerica = /^\d+$/.test(doc.id);
    if (numerica) ultimoPacienteId = Math.max(ultimoPacienteId, Number(doc.id));
    if (!numerica && !cuenta && ficha.origen !== 'consultorio') continue;
    clientes.push(normalizarCliente({
      ...ficha, ...cuenta, ...ficha.perfil, nombre: ficha.nombre || cuenta?.nombre, apellidos: ficha.apellidos || cuenta?.apellidos,
      id: doc.id, uid: cuenta ? ficha.userId : null,
      pacienteId: numerica ? Number(doc.id) : ficha.pacienteId, notasInternas: privados.get('nota_' + doc.id)?.texto || notas.get(doc.id),
      email: ficha.email || cuenta?.email, celular: ficha.celular || cuenta?.celular, whatsapp: ficha.whatsapp
    }));
    cuentas.delete(ficha.userId);
  }
  for (const [uid, cuenta] of cuentas) clientes.push(normalizarCliente({ ...cuenta, ...privados.get('perfil_' + uid)?.perfil, uid, id: uid, pacienteId: '', notasInternas: '' }));
  citas.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  panel = { uid, clientes, citas, ultimoPacienteId, ajustes: ajustes.data(), plantillas: plantillas.data(), sincronizado: Date.now() };
  await guardarCache();
  return clientes;
}

export function sincronizarClientesDesdeFirestore(forzar = false) {
  if (!pendiente) pendiente = cargarPanel(forzar).catch(error => {
    if (error.code === 'permission-denied') {
      panel = {};
      removels('wi_panel_pacientes');
    }
    throw error;
  }).finally(() => { pendiente = null; });
  return pendiente;
}

export function exportarCitasCSV(citas = []) {
  const headers = ['Codigo', 'Tipo', 'Fecha', 'Hora', 'Paciente', 'Celular', 'Correo', 'Servicio', 'Modalidad', 'Estado', 'Monto S/'];
  const rows = citas.map(c => [
    c.citaId || '',
    c.userId === 'webuser' ? 'invitado' : 'registrado',
    c.fecha || '',
    c.hora || '',
    `"${(c.pacienteNombre || '').replace(/"/g, '""')}"`,
    c.pacienteCelular || '',
    c.pacienteEmail || '',
    `"${(c.servicio || '').replace(/"/g, '""')}"`,
    `"${(c.modalidad || '').replace(/"/g, '""')}"`,
    c.estado || 'pendiente',
    Number(c.honorarioPEN) > 0 ? c.honorarioPEN : ''
  ]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `citas-consultorio-america-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
