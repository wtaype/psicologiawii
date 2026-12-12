// src/feature/personal/modulos/clientes/dataClientes.js
// Gestor Canónico Local-First para Pacientes, Citas, Certificados, Ajustes y Plantillas
// Colección 'smiles/{uid}' (identidad y estado) + Colección única 'cliente' (cliente/{uid}, invitados, ajustes, plantillas)

import { datosNegocio } from '@/negocio.js';
import { wiPath } from '@widev/navegador.js';
import { getls, savels } from '@widev/storage.js';
import { avatar as calcIniciales } from '@widev/nombre.js';
import { generarSiguienteSmileId } from '@feature/auth/lib/smileId.js';

export const STORAGE_KEY = 'wi_crm_clientes';
export const STORAGE_KEY_CITAS = 'wi_citas_consolidadas';
export const STORAGE_KEY_CERTIFICADOS = 'wi_certificados_consolidados';
export const STORAGE_KEY_AJUSTES_CL = 'wi_cliente_ajustes';
export const STORAGE_KEY_PLANTILLAS_CL = 'wi_cliente_plantillas';

export const COLECCION_SMILES = 'smiles';
export const COLECCION_CLIENTE = 'cliente';
export const BASE_CODIGO_CITA = 200101;
const CACHE_TTL_MS = 10 * 60 * 1000;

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

let _memoriaClientes = null;
let _memoriaCitas = null;
let _memoriaCertificados = null;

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
  whatsappCita: 'Hola {nombre}, confirmamos tu cita psicológica para el {fecha} a las {hora}.{meet} Accede a tu portal: {link} (Clave inicial: {clave}).'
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
    // Datos clínicos (viven en cliente/{uid}.perfil)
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
    honorarioPEN: parseFloat(c.honorarioPEN) || 0,
    fechaInicio: c.fechaInicio || new Date().toISOString().slice(0, 10)
  };
}

export function obtenerClientes() {
  if (_memoriaClientes) return _memoriaClientes;
  try {
    const local = getls(STORAGE_KEY);
    if (local) {
      if (local.fuente === 'semilla') {
        _memoriaClientes = [];
        return [];
      }
      const datos = Array.isArray(local) ? local : (local.datos || []);
      _memoriaClientes = datos.map(normalizarCliente);
      return _memoriaClientes;
    }
  } catch (e) {}
  _memoriaClientes = [];
  return [];
}

/**
 * Guarda paciente:
 * - En 'smiles/{uid}': SOLO identidad (uid, smileId, usuario, nombre, apellidos, email, celular, rol, estado, avatar, iniciales)
 * - En 'cliente/{uid}': userId + smileId + perfil (documento, pais, ciudad, gustos, motivoConsulta, modalidad)
 */
export async function guardarCliente(clienteData) {
  let clientes = obtenerClientes();
  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();

  let smileId = clienteData.smileId;
  if (!smileId && db) {
    smileId = await generarSiguienteSmileId(db, 'cliente', COLECCION_SMILES);
  }

  const normalizado = normalizarCliente({ ...clienteData, smileId: smileId || '' });
  const index = clientes.findIndex(c => c.id === normalizado.id || (c.email && normalizado.email && c.email.toLowerCase() === normalizado.email.toLowerCase()));

  if (index >= 0) {
    clientes[index] = { ...clientes[index], ...normalizado };
  } else {
    clientes.unshift(normalizado);
  }

  _memoriaClientes = clientes;
  savels(STORAGE_KEY, { timestamp: Date.now(), fuente: 'firestore', datos: clientes });

  if (db) {
    try {
      const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');

      // 1. Esquema mínimo en smiles/{uid}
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

      // 2. Expediente en cliente/{uid} con userId heredado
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

      await Promise.all([
        setDoc(doc(db, COLECCION_SMILES, normalizado.uid), payloadSmiles, { merge: true }),
        setDoc(doc(db, COLECCION_CLIENTE, normalizado.uid), payloadCliente, { merge: true })
      ]);
    } catch (err) {
      console.error('[dataClientes] Error sincronizando con Firestore:', err?.message || err);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:cliente-guardado', { detail: normalizado }));
  }

  return normalizado;
}

/**
 * Guarda o actualiza una cita en `cliente/{uid}.citas` (o `cliente/invitados.citas` si es Sin Registro)
 */
export async function guardarCitaEnCliente(uidTarget, citaData, pacienteSnapshot = {}) {
  const docId = uidTarget || 'invitados';
  const esInvitado = docId === 'invitados' || citaData.tipoRegistro === 'invitado';
  const citaId = citaData.id || `cita_${esInvitado ? 'inv_' : ''}${Date.now()}`;
  const codigo = citaData.codigo || generarSiguienteCodigoCita();
  const modalidad = normalizarModalidadCita(citaData.modalidad);

  const citaObj = {
    id: citaId,
    codigo,
    userId: docId,
    tipoRegistro: esInvitado ? 'invitado' : 'registrado',
    servicio: citaData.servicio || 'Psicoterapia Individual (TCC)',
    fecha: citaData.fecha || new Date().toISOString().slice(0, 10),
    hora: citaData.hora || '19:30',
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

  const lista = obtenerCitasConsolidadasLocal();
  const idx = lista.findIndex(x => x.id === citaId && (x.userId || x.uid) === docId);
  if (idx >= 0) lista[idx] = { ...lista[idx], ...citaObj };
  else lista.unshift(citaObj);

  _memoriaCitas = lista;
  savels(STORAGE_KEY_CITAS, { timestamp: Date.now(), fuente: 'firestore', datos: lista });

  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();
  if (db) {
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
    await setDoc(doc(db, COLECCION_CLIENTE, docId), {
      userId: docId,
      citas: { [citaId]: citaObj },
      actualizado: serverTimestamp()
    }, { merge: true });
  }

  return citaObj;
}

export async function cambiarEstadoCitaCliente(docId, citaId, nuevoEstado, confirmadoEn) {
  const targetDoc = docId || 'invitados';
  const lista = obtenerCitasConsolidadasLocal();
  const item = lista.find(c => (c.userId || c.uid) === targetDoc && c.id === citaId);
  const cambios = {
    estado: nuevoEstado, actualizado: new Date().toISOString(),
    ...(confirmadoEn ? { confirmadoEn, confirmadaPorPaciente: true } : {})
  };

  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();
  if (confirmadoEn && !db) throw new Error('No se pudo guardar la confirmación en el expediente.');
  if (db) {
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
    await setDoc(doc(db, COLECCION_CLIENTE, targetDoc), {
      citas: {
        [citaId]: cambios
      },
      actualizado: serverTimestamp()
    }, { merge: true });
  }
  if (item) {
    Object.assign(item, cambios);
    _memoriaCitas = lista;
    savels(STORAGE_KEY_CITAS, { timestamp: Date.now(), fuente: 'firestore', datos: lista });
  }
  return item;
}

export async function eliminarCitaCliente(docId, citaId) {
  const targetDoc = docId || 'invitados';
  let lista = obtenerCitasConsolidadasLocal().filter(c => !((c.userId || c.uid) === targetDoc && c.id === citaId));
  _memoriaCitas = lista;
  savels(STORAGE_KEY_CITAS, { timestamp: Date.now(), fuente: 'firestore', datos: lista });

  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();
  if (db) {
    const { doc, updateDoc, deleteField } = await import('firebase/firestore');
    await updateDoc(doc(db, COLECCION_CLIENTE, targetDoc), {
      [`citas.${citaId}`]: deleteField()
    }).catch(() => {});
  }
  return lista;
}

export async function guardarCertificadoEnCliente(uid, certData) {
  const targetDoc = uid || 'invitados';
  const certId = certData.id || `cert_${Date.now()}`;
  const certObj = {
    ...certData,
    id: certId,
    userId: targetDoc,
    creado: certData.creado || new Date().toISOString()
  };

  const lista = obtenerCertificadosConsolidadosLocal();
  const idx = lista.findIndex(c => c.id === certId);
  if (idx >= 0) lista[idx] = certObj;
  else lista.unshift(certObj);

  _memoriaCertificados = lista;
  savels(STORAGE_KEY_CERTIFICADOS, { timestamp: Date.now(), fuente: 'firestore', datos: lista });

  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();
  if (db) {
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
    await setDoc(doc(db, COLECCION_CLIENTE, targetDoc), {
      userId: targetDoc,
      certificados: { [certId]: certObj },
      actualizado: serverTimestamp()
    }, { merge: true });
  }
  return certObj;
}

// ── AJUSTES & PLANTILLAS (cliente/ajustes y cliente/plantillas) ──
function completarAjustes(guardados = {}) {
  return {
    ...AJUSTES_DEFAULT,
    direccionBase: datosNegocio.direccionSede || '',
    mapaBase: wiPath.https(datosNegocio.mapsUrl),
    ...guardados,
    modalidadDefecto: normalizarModalidadCita(guardados.modalidadDefecto || AJUSTES_DEFAULT.modalidadDefecto)
  };
}

export function obtenerAjustesClientesLocal() {
  try {
    const local = getls(STORAGE_KEY_AJUSTES_CL);
    if (local && typeof local === 'object') return completarAjustes(local);
  } catch (e) {}
  return completarAjustes();
}

export async function guardarAjustesClientes(ajustesPayload = {}) {
  const finalObj = completarAjustes(ajustesPayload);
  for (const campo of ['meetBase', 'mapaBase']) {
    const enlace = wiPath.https(finalObj[campo]);
    if (finalObj[campo] && !enlace) throw new Error('Pega enlaces HTTPS válidos para Meet y Google Maps.');
    finalObj[campo] = enlace;
  }
  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();
  if (db) {
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
    await setDoc(doc(db, COLECCION_CLIENTE, 'ajustes'), {
      ...finalObj,
      actualizado: serverTimestamp()
    }, { merge: true });
  }
  savels(STORAGE_KEY_AJUSTES_CL, finalObj);
  return finalObj;
}

export function obtenerPlantillasClientesLocal() {
  try {
    const local = getls(STORAGE_KEY_PLANTILLAS_CL);
    if (local && typeof local === 'object') return { ...PLANTILLAS_DEFAULT, ...local };
  } catch (e) {}
  return { ...PLANTILLAS_DEFAULT };
}

export async function guardarPlantillasClientes(plantillasPayload = {}) {
  const finalObj = { ...PLANTILLAS_DEFAULT, ...plantillasPayload };
  savels(STORAGE_KEY_PLANTILLAS_CL, finalObj);
  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();
  if (db) {
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
    await setDoc(doc(db, COLECCION_CLIENTE, 'plantillas'), {
      ...finalObj,
      actualizado: serverTimestamp()
    }, { merge: true });
  }
  return finalObj;
}

export function obtenerCitasConsolidadasLocal() {
  if (_memoriaCitas) return _memoriaCitas;
  try {
    const local = getls(STORAGE_KEY_CITAS);
    if (local && Array.isArray(local.datos)) {
      _memoriaCitas = local.datos;
      return _memoriaCitas;
    }
  } catch (e) {}
  return [];
}

export function obtenerCertificadosConsolidadosLocal() {
  if (_memoriaCertificados) return _memoriaCertificados;
  try {
    const local = getls(STORAGE_KEY_CERTIFICADOS);
    if (local && Array.isArray(local.datos)) {
      _memoriaCertificados = local.datos;
      return _memoriaCertificados;
    }
  } catch (e) {}
  return [];
}

export async function eliminarCliente(id) {
  let clientes = obtenerClientes().filter(c => c.id !== id);
  _memoriaClientes = clientes;
  savels(STORAGE_KEY, { timestamp: Date.now(), fuente: 'firestore', datos: clientes });

  try {
    const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();
    if (db) {
      const { doc, deleteDoc } = await import('firebase/firestore');
      await deleteDoc(doc(db, COLECCION_SMILES, id));
      await deleteDoc(doc(db, COLECCION_CLIENTE, id)).catch(() => {});
    }
  } catch (err) {
    console.debug('[dataClientes] Eliminación en Firestore:', err?.message || err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:cliente-eliminado', { detail: { id } }));
  }
  return clientes;
}

export function calcularMetricasClientes(clientes = []) {
  const total = clientes.length;
  const activos = clientes.filter(c => c.estado === 'activo').length;
  const sinPass = clientes.filter(c => c.estado === 'sin-password').length;
  const honorarios = clientes.reduce((acc, c) => acc + (parseFloat(c.honorarioPEN) || 0), 0);

  return {
    total,
    mype: activos,
    independientes: sinPass,
    facturacionMensual: honorarios.toFixed(2)
  };
}

export async function sincronizarClientesDesdeFirestore(forzar = false) {
  try {
    if (!forzar) {
      const cache = getls(STORAGE_KEY);
      if (cache && cache.fuente === 'firestore' && cache.timestamp && (Date.now() - cache.timestamp < CACHE_TTL_MS)) {
        if (Array.isArray(cache.datos)) {
          _memoriaClientes = cache.datos.map(normalizarCliente);
          return _memoriaClientes;
        }
      }
    }

    const { getDb, auth } = await import('@core/servicios/firebase.js');
    const db = await getDb();
    if (!db) return obtenerClientes();

    const usuarioAuth = auth?.currentUser;
    const usuarioLocal = getls('wiSmile');
    if (!usuarioAuth && (!usuarioLocal || !['personal', 'gestor', 'admin'].includes(usuarioLocal.rol))) {
      return obtenerClientes();
    }

    const { collection, getDocs, query, where, limit } = await import('firebase/firestore');
    const q = query(collection(db, COLECCION_SMILES), where('rol', '==', 'cliente'), limit(150));
    const snap = await getDocs(q);

    const smilesRemotos = snap.empty ? [] : snap.docs.map(d => ({ id: d.id, ...d.data() }));

    const snapClientes = await getDocs(query(collection(db, COLECCION_CLIENTE), limit(150)));
    const todasCitas = [];
    const todosCerts = [];
    const perfilesMap = {};

    snapClientes.forEach(docSnap => {
      const data = docSnap.data() || {};
      const docId = docSnap.id;

      if (docId === 'ajustes') {
        savels(STORAGE_KEY_AJUSTES_CL, { ...AJUSTES_DEFAULT, ...data });
        return;
      }
      if (docId === 'plantillas') {
        savels(STORAGE_KEY_PLANTILLAS_CL, { ...PLANTILLAS_DEFAULT, ...data });
        return;
      }

      if (data.perfil && typeof data.perfil === 'object') {
        perfilesMap[docId] = data.perfil;
      }

      const pac = smilesRemotos.find(r => (r.uid || r.id) === docId) || {};

      if (data.citas && typeof data.citas === 'object') {
        Object.values(data.citas).forEach(ct => {
          if (ct && typeof ct === 'object') {
            todasCitas.push({
              ...ct,
              userId: docId,
              uid: docId,
              pacienteNombre: ct.pacienteNombre || `${pac.nombre || ''} ${pac.apellidos || ''}`.trim() || 'Paciente',
              pacienteEmail: ct.pacienteEmail || pac.email || '',
              pacienteCelular: ct.pacienteCelular || pac.celular || ''
            });
          }
        });
      }

      if (data.certificados && typeof data.certificados === 'object') {
        Object.values(data.certificados).forEach(cert => {
          if (cert && typeof cert === 'object') {
            todosCerts.push({ ...cert, userId: docId });
          }
        });
      }
    });

    const combinados = smilesRemotos.map(s => normalizarCliente({ ...s, ...(perfilesMap[s.uid || s.id] || {}) }));
    _memoriaClientes = combinados;
    savels(STORAGE_KEY, { timestamp: Date.now(), fuente: 'firestore', datos: combinados });

    todasCitas.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
    _memoriaCitas = todasCitas;
    savels(STORAGE_KEY_CITAS, { timestamp: Date.now(), fuente: 'firestore', datos: todasCitas });

    todosCerts.sort((a, b) => String(b.creado || '').localeCompare(String(a.creado || '')));
    _memoriaCertificados = todosCerts;
    savels(STORAGE_KEY_CERTIFICADOS, { timestamp: Date.now(), fuente: 'firestore', datos: todosCerts });

    return combinados;
  } catch (err) {
    console.debug('[dataClientes] Error sincronizando con Firestore:', err?.message || err);
  }
  return obtenerClientes();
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
