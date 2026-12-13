import { guardarCitaFirestore, actualizarCitaFirestore, citasOficiales } from '@feature/agendar/citas.js';
import { auth, getDb } from '@servicios/firebase.js';
import { collection, doc, getDocFromServer, getDocsFromServer, query, where, writeBatch, setDoc, serverTimestamp } from 'firebase/firestore';
import { leerPanel, guardarPanel } from './cache.js';
import { datosNegocio } from '@/negocio.js';
import { wiPath } from '@widev/navegador.js';
import { removels } from '@widev/storage.js';
import { avatar as calcIniciales } from '@widev/nombre.js';
import { generarSiguienteSmileId } from '@feature/auth/lib/smileId.js';

const COLECCION_SMILES = 'smiles';
export const BASE_CODIGO_CITA = 10001;


export function generarSiguienteCodigoCita() {
  const existentes = obtenerCitasConsolidadasLocal()
    .map(c => parseInt(String(c.codigo || '').replace(/\D/g, ''), 10))
    .filter(n => !isNaN(n) && n >= BASE_CODIGO_CITA);
  return String(existentes.length ? Math.max(...existentes) + 1 : BASE_CODIGO_CITA);
}

export function generarTokenNuevo(payload = {}) {
  try {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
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

export function generarUsername(nombre = '', apellidos = '', email = '') {
  const base = `${nombre} ${apellidos}`.trim() || (email ? email.split('@')[0] : 'paciente');
  return base
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/(^\.|\.$)/g, '')
    .slice(0, 24) || 'paciente';
}

/**
 * Normaliza los datos combinados de un paciente (smiles + perfil cliente)
 */
export function normalizarCliente(c = {}) {
  const uid = c.uid || c.id || `pac_${Date.now()}`;
  const nombre = (c.nombre || c.razonSocial || '').trim();
  const apellidos = (c.apellidos || '').trim();
  const nombreCompleto = `${nombre} ${apellidos}`.trim() || nombre;
  const usuario = (c.usuario || generarUsername(nombre, apellidos, c.email))
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]/g, '') || 'paciente';
  const iniciales = c.iniciales || (calcIniciales ? calcIniciales(nombreCompleto || usuario) : (nombre.charAt(0) || 'P').toUpperCase());

  let avatarUrl = c.avatar || '';
  if (!avatarUrl || avatarUrl.includes('smile.webp') || avatarUrl.includes('hero.webp')) {
    const seed = encodeURIComponent(nombre || 'Paciente');
    avatarUrl = `https://api.dicebear.com/7.x/initials/svg?seed=${seed}&backgroundColor=059669`;
  }

  const estadoValido = ['activo', 'suspendido', 'sin-password'].includes(c.estado)
    ? c.estado
    : (c.debeCambiarPassword ? 'sin-password' : 'activo');

  return {
    id: uid,
    uid,
    smileId: c.smileId || '',
    usuario,
    nombre,
    apellidos,
    contacto: nombreCompleto,
    email: c.email || '',
    celular: c.celular || '',
    rol: 'cliente',
    estado: estadoValido,
    avatar: avatarUrl,
    iniciales,
    // Datos clínicos (viven en pacientes/{uid}.perfil)
    documentoTipo: c.documentoTipo || 'DNI',
    documento: String(c.documento || '').trim(),
    pais: c.pais || 'Perú',
    ciudad: c.ciudad || '',
    idiomaPreferido: c.idiomaPreferido || 'es',
    motivoConsulta: c.motivoConsulta || 'Psicoterapia Individual (TCC)',
    modalidad: normalizarModalidadCita(c.modalidad),
    horarioFavorito: c.horarioFavorito || '',
    gustos: c.gustos || '',
    categoria: c.categoria || 'individual',
    totalSesiones: typeof c.totalSesiones === 'number' ? c.totalSesiones : (parseInt(c.sesiones, 10) || 1),
    honorarioPEN: Number.isFinite(parseFloat(c.honorarioPEN)) ? parseFloat(c.honorarioPEN) : null,
    fechaInicio: c.fechaInicio || new Date().toISOString().slice(0, 10)
  };
}

export const obtenerClientes = () => sesion().clientes || [];

export async function guardarCliente(clienteData) {
  const clientes = obtenerClientes();
  const db = await getDb();
  const smileId = clienteData.smileId || await generarSiguienteSmileId(db, 'cliente', COLECCION_SMILES);
  const normalizado = normalizarCliente({ ...clienteData, smileId });
  const index = clientes.findIndex(c => c.id === normalizado.id);
  const payloadSmiles = {
    uid: normalizado.uid,
    smileId: normalizado.smileId,
    usuario: normalizado.usuario,
    nombre: normalizado.nombre,
    apellidos: normalizado.apellidos,
    email: normalizado.email,
    celular: normalizado.celular,
    rol: 'cliente',
    estado: normalizado.estado,
    avatar: normalizado.avatar,
    iniciales: normalizado.iniciales,
    actualizado: serverTimestamp(),
    ...(index < 0 ? { creado: serverTimestamp() } : {})
  };

  // 2. Expediente en pacientes/{uid} con userId heredado
  const payloadCliente = {
    userId: normalizado.uid,
    smileId: normalizado.smileId,
    perfil: {
      documentoTipo: normalizado.documentoTipo,
      documento: normalizado.documento,
      pais: normalizado.pais,
      ciudad: normalizado.ciudad,
      idiomaPreferido: normalizado.idiomaPreferido,
      motivoConsulta: normalizado.motivoConsulta,
      modalidad: normalizado.modalidad,
      horarioFavorito: normalizado.horarioFavorito,
      gustos: normalizado.gustos,
      honorarioPEN: normalizado.honorarioPEN
    },
    actualizado: serverTimestamp()
  };

  const lote = writeBatch(db);
  lote.set(doc(db, 'smiles', normalizado.uid), payloadSmiles, { merge: true });
  lote.set(doc(db, 'pacientes', normalizado.uid), payloadCliente, { merge: true });
  await lote.commit();
  if (index < 0) clientes.unshift(normalizado);
  else clientes[index] = normalizado;
  await guardarCache();

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:cliente-guardado', { detail: normalizado }));
  }

  return normalizado;
}

/**
 * Guarda o actualiza una cita en la agenda oficial de Firestore.
 */
export async function guardarCitaEnCliente(uidTarget, citaData, pacienteSnapshot = {}) {
  const esInvitado = citaData.tipoRegistro === 'invitado' || !uidTarget;
  const docId = uidTarget || auth.currentUser?.uid || 'webuser';
  const modalidad = normalizarModalidadCita(citaData.modalidad);

  let citaObj = {
    id: citaData.id,
    citaId: citaData.citaId || null,
    userId: docId,
    tipoRegistro: esInvitado ? 'invitado' : 'registrado',
    servicio: citaData.servicio ?? '',
    tema: citaData.tema || '',
    fecha: citaData.fecha || new Date().toISOString().slice(0, 10),
    hora: citaData.hora || '19:30',
    duracion: citaData.duracion || obtenerAjustesClientesLocal().duracionMin || 50,
    modalidad,
    enlaceMeet: citaData.enlaceMeet || '',
    enlaceMapa: citaData.enlaceMapa || '',
    direccion: modalidad === 'Presencial' ? String(citaData.direccion || '').trim().slice(0, 240) : '',
    estado: citaData.estado || 'confirmada',
    confirmadaPorPaciente: Boolean(citaData.confirmadaPorPaciente),
    ...(citaData.confirmadoEn ? { confirmadoEn: citaData.confirmadoEn } : {}),
    origen: citaData.origen || 'consultorio',
    honorarioPEN: parseFloat(citaData.honorarioPEN) > 0 ? parseFloat(citaData.honorarioPEN) : 0,
    notas: citaData.notas || '',
    pacienteNombre: pacienteSnapshot.nombre ? `${pacienteSnapshot.nombre} ${pacienteSnapshot.apellidos || ''}`.trim() : (citaData.pacienteNombre || 'Paciente'),
    pacienteEmail: pacienteSnapshot.email || citaData.pacienteEmail || '',
    pacienteCelular: pacienteSnapshot.celular || citaData.pacienteCelular || '',
    idioma: pacienteSnapshot.idiomaPreferido || citaData.idioma || 'es',
    creado: citaData.creado || new Date().toISOString(),
    actualizado: new Date().toISOString()
  };

  citaObj = await guardarCitaFirestore(citaObj, citaData.solicitudId);
  const lista = obtenerCitasConsolidadasLocal();
  const idx = lista.findIndex(x => x.id === citaObj.id);
  if (idx >= 0) lista[idx] = { ...lista[idx], ...citaObj };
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
  if (estado === 'descartada') panel.citas = lista.filter(c => c !== cita);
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
  lote.delete(doc(db, 'smiles', id));
  lote.delete(doc(db, 'pacientes', id));
  await lote.commit();
  panel.clientes = obtenerClientes().filter(c => c.id !== id);
  await guardarCache();
  window.dispatchEvent(new CustomEvent('wi:cliente-eliminado', { detail: { id } }));
  return panel.clientes;
}

export function calcularMetricasClientes(clientes = []) {
  const total = clientes.length;
  const activos = clientes.filter(c => c.estado === 'activo').length;
  const sinPass = clientes.filter(c => c.estado === 'sin-password').length;
  const honorarios = clientes.reduce((acc, c) => acc + tarifaCliente(c), 0);

  return {
    total,
    mype: activos,
    independientes: sinPass,
    facturacionMensual: honorarios.toFixed(2)
  };
}

async function cargarPanel(forzar) {
  await auth.authStateReady();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Inicia sesi\u00f3n para continuar.');
  const db = await getDb();
  removels('wi_crm_clientes', 'wi_certificados_consolidados', 'wi_citas_consolidadas', 'wi_cliente_ajustes', 'wi_cliente_plantillas');
  const copia = !forzar && await leerPanel(uid);
  if (copia) {
    const personal = await getDocFromServer(doc(db, 'smiles', uid));
    if (!['personal', 'gestor', 'admin'].includes(personal.data()?.rol) || uid !== auth.currentUser?.uid) {
      panel = {};
      removels('wi_panel_pacientes');
      throw new Error('Acceso denegado');
    }
    panel = copia;
    return panel.clientes;
  }

  const [usuarios, perfiles, ajustes, plantillas, citas] = await Promise.all([
    getDocsFromServer(query(collection(db, 'smiles'), where('rol', '==', 'cliente'))),
    getDocsFromServer(collection(db, 'pacientes')),
    getDocFromServer(doc(db, 'cliente', 'ajustes')),
    getDocFromServer(doc(db, 'cliente', 'plantillas')),
    citasOficiales()
  ]);
  if (auth.currentUser?.uid !== uid) throw new Error('Sesi\u00f3n finalizada.');
  const fichas = new Map(perfiles.docs.map(d => [d.id, d.data().perfil]));
  const clientes = usuarios.docs.map(d => normalizarCliente({ ...d.data(), ...fichas.get(d.id), uid: d.id }));
  citas.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  panel = { uid, clientes, citas, ajustes: ajustes.data(), plantillas: plantillas.data(), sincronizado: Date.now() };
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
    c.codigo || '',
    c.tipoRegistro || 'registrado',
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
