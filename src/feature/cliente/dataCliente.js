// src/feature/cliente/dataCliente.js
// 🎯 Gestor Single-Doc Local-First para el Portal del Paciente (Consultorio América)
// Colección Única: 'cliente/{uid}' (citas, certificados, sesiones, perfil) + 'smiles/{uid}'
// CERO fallbacks dummy · 1 sola lectura por sesión con caché TTL de 10 minutos

import { getls, savels } from '@widev/storage.js';

const COLECCION_CLIENTE = 'cliente';
const COLECCION_SMILES = 'smiles';
const CACHE_TTL_MS = 10 * 60 * 1000;

function getCacheKey(uid) {
  return `wi_portal_pac_${uid}`;
}

export async function cargarPortalCliente(uid, forzar = false) {
  if (!uid) return { perfil: {}, citas: {}, certificados: {}, sesiones: {} };
  const key = getCacheKey(uid);

  if (!forzar) {
    try {
      const cache = getls(key);
      if (cache && cache.timestamp && (Date.now() - cache.timestamp < CACHE_TTL_MS)) {
        return cache.datos;
      }
    } catch (e) {}
  }

  try {
    const { getDb } = await import('@core/servicios/firebase.js');
    const db = await getDb();
    if (db) {
      const { doc, getDoc } = await import('firebase/firestore');
      const snap = await getDoc(doc(db, COLECCION_CLIENTE, uid));
      const data = snap.exists() ? snap.data() : {};
      const normalizado = {
        userId: data.userId || uid,
        smileId: data.smileId || '',
        perfil: data.perfil || {},
        citas: data.citas || {},
        certificados: data.certificados || {},
        sesiones: data.sesiones || {}
      };
      savels(key, { timestamp: Date.now(), datos: normalizado });
      return normalizado;
    }
  } catch (err) {
    console.debug('[dataCliente] Lectura diferida:', err?.message || err);
  }

  return { uid, perfil: {}, citas: {}, certificados: {}, sesiones: {} };
}

export async function solicitarCitaCliente(uid, payload = {}) {
  if (!uid) throw new Error('Inicia sesión para solicitar una cita');
  const userLocal = getls('wiSmile') || {};
  const citaId = `cita_${Date.now()}`;
  const codigo = `WEB-${String(Date.now()).slice(-4)}`;

  const citaObj = {
    id: citaId,
    codigo,
    uid,
    servicio: payload.servicio || 'Psicoterapia Individual (TCC)',
    fecha: payload.fecha || new Date().toISOString().slice(0, 10),
    hora: payload.hora || '18:00',
    modalidad: payload.modalidad || 'Virtual Vía Google Meet',
    enlaceMeet: '',
    estado: 'pendiente',
    honorarioPEN: parseFloat(payload.honorarioPEN) > 0 ? parseFloat(payload.honorarioPEN) : 0,
    notas: payload.notas || '',
    pacienteNombre: userLocal.nombre || 'Paciente',
    pacienteEmail: userLocal.email || '',
    pacienteCelular: userLocal.celular || '',
    creado: new Date().toISOString(),
    actualizado: new Date().toISOString()
  };

  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();
  if (db) {
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
    await setDoc(doc(db, COLECCION_CLIENTE, uid), {
      userId: uid,
      citas: { [citaId]: citaObj },
      actualizado: serverTimestamp()
    }, { merge: true });
  }

  // Actualizar caché local inmediatamente
  const actual = await cargarPortalCliente(uid, false);
  actual.citas = { ...(actual.citas || {}), [citaId]: citaObj };
  savels(getCacheKey(uid), { timestamp: Date.now(), datos: actual });

  return citaObj;
}

export async function confirmarCitaPaciente(uid, citaId, citaInfo = {}) {
  if (!uid || !citaId) throw new Error('Faltan datos de la cita para confirmar.');
  const ahoraIso = new Date().toISOString();

  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();
  if (db) {
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
    await setDoc(doc(db, COLECCION_CLIENTE, uid), {
      userId: uid,
      citas: {
        [citaId]: {
          estado: 'confirmada',
          confirmadaPorPaciente: true,
          confirmadoEn: ahoraIso,
          actualizado: ahoraIso
        }
      },
      actualizado: serverTimestamp()
    }, { merge: true });
  }

  const actual = await cargarPortalCliente(uid, false);
  if (actual.citas?.[citaId]) {
    actual.citas[citaId] = {
      ...actual.citas[citaId],
      estado: 'confirmada',
      confirmadaPorPaciente: true,
      confirmadoEn: ahoraIso,
      actualizado: ahoraIso
    };
    savels(getCacheKey(uid), { timestamp: Date.now(), datos: actual });
  }

  // Aviso no-bloqueante al consultorio vía Worker Carril 1A
  try {
    const userLocal = getls('wiSmile') || {};
    const paciente = citaInfo.pacienteNombre || `${userLocal.nombre || ''} ${userLocal.apellidos || ''}`.trim() || 'Paciente';
    const cod = citaInfo.codigo || 'CITA';
    fetch('https://correo.consultorioamerica.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'contacto',
        app: 'Consultorio Psicológico América',
        nombre: paciente,
        correo: userLocal.email || citaInfo.pacienteEmail || '',
        asunto: `Cita #${cod} confirmada por el paciente`,
        servicio: citaInfo.servicio || 'Psicoterapia Individual (TCC)',
        fecha: citaInfo.fecha || '',
        hora: citaInfo.hora || '',
        modalidad: citaInfo.modalidad || '',
        mensaje: `El paciente ${paciente} (${userLocal.smileId || uid}) acaba de confirmar su asistencia a la cita #${cod} programada para el ${citaInfo.fecha || '-'} a las ${citaInfo.hora || '-'}.`
      })
    }).catch(() => {});
  } catch {}

  return actual.citas?.[citaId] || { id: citaId, estado: 'confirmada', confirmadaPorPaciente: true };
}

export async function actualizarPerfilCliente(uid, perfilPayload = {}) {
  if (!uid) throw new Error('UID requerido');
  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();

  const limpio = {
    nombre: (perfilPayload.nombre || '').trim(),
    apellidos: (perfilPayload.apellidos || '').trim(),
    celular: (perfilPayload.celular || '').trim(),
    documentoTipo: perfilPayload.documentoTipo || 'DNI',
    documento: (perfilPayload.documento || '').trim(),
    pais: (perfilPayload.pais || 'Perú').trim(),
    ciudad: (perfilPayload.ciudad || '').trim(),
    idiomaPreferido: perfilPayload.idiomaPreferido || 'es',
    modalidad: perfilPayload.modalidad || 'Virtual Vía Google Meet',
    gustos: (perfilPayload.gustos || '').trim(),
    horarioFavorito: (perfilPayload.horarioFavorito || '').trim()
  };

  if (db) {
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
    await Promise.all([
      setDoc(doc(db, COLECCION_CLIENTE, uid), {
        userId: uid,
        perfil: {
          documentoTipo: limpio.documentoTipo,
          documento: limpio.documento,
          pais: limpio.pais,
          ciudad: limpio.ciudad,
          idiomaPreferido: limpio.idiomaPreferido,
          modalidad: limpio.modalidad,
          gustos: limpio.gustos,
          horarioFavorito: limpio.horarioFavorito
        },
        actualizado: serverTimestamp()
      }, { merge: true }),
      setDoc(doc(db, COLECCION_SMILES, uid), {
        nombre: limpio.nombre,
        apellidos: limpio.apellidos,
        celular: limpio.celular,
        actualizado: serverTimestamp()
      }, { merge: true })
    ]);
  }

  // Sincronizar wiSmile y caché de portal
  const wi = getls('wiSmile') || {};
  savels('wiSmile', { ...wi, ...limpio }, null);

  const actual = await cargarPortalCliente(uid, false);
  actual.perfil = { ...(actual.perfil || {}), ...limpio };
  savels(getCacheKey(uid), { timestamp: Date.now(), datos: actual });

  return limpio;
}

export async function actualizarPasswordInicial(nuevaPassword) {
  if (!nuevaPassword || nuevaPassword.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.');
  }
  const { auth, getDb } = await import('@core/servicios/firebase.js');
  const { updatePassword } = await import('firebase/auth');

  if (!auth?.currentUser) {
    throw new Error('Tu sesión ha expirado. Vuelve a iniciar sesión para cambiar tu contraseña.');
  }

  await updatePassword(auth.currentUser, nuevaPassword);
  const uid = auth.currentUser.uid;
  const db = await getDb();

  if (db) {
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
    await setDoc(doc(db, COLECCION_SMILES, uid), {
      estado: 'activo',
      actualizado: serverTimestamp()
    }, { merge: true });
  }

  const wi = getls('wiSmile') || {};
  savels('wiSmile', { ...wi, estado: 'activo', debeCambiarPassword: false }, null);
  return true;
}
