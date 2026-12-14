import { limiteCita, solicitarCitaWeb, citasDelPortal, consultarInvitacion } from '@feature/agendar/citas.js';
import { getls, savels } from '@widev/storage.js';

const PACIENTES = 'pacientes';
const COLECCION_SMILES = 'smiles';
const CACHE_TTL_MS = 10 * 60 * 1000;

let cachePortal;

let carga;
export function cargarPortalCliente(uid, forzar = false) {
  if (carga && carga.uid === uid && !forzar) return carga.promesa;
  const promesa = cargarPortal(uid, forzar).finally(() => {
    if (carga?.promesa === promesa) carga = null;
  });
  carga = { uid, promesa };
  return promesa;
}

async function buscarFicha(db, user) {
  const { collection, query, where, getDocsFromServer, runTransaction } = await import('firebase/firestore');
  const fichas = collection(db, PACIENTES);
  const propias = await getDocsFromServer(query(fichas, where('userId', '==', user.uid)));
  if (!propias.empty) return propias.docs[0];
  if (!user.emailVerified || !user.email) return;
  const libres = await getDocsFromServer(query(fichas, where('userId', '==', null), where('email', '==', user.email)));
  if (libres.empty) return;
  if (libres.size !== 1) throw new Error('Hay varias fichas para este correo. Contacta al consultorio.');
  const { ref } = libres.docs[0];
  return runTransaction(db, async tx => {
    const ficha = await tx.get(ref);
    if (!ficha.exists()) return;
    if (ficha.data().userId === null) tx.update(ref, { userId: user.uid });
    return ficha;
  });
}

async function cargarPortal(uid, forzar) {
  if (!uid) return { perfil: {}, citas: {}, certificados: {}, sesiones: {} };
  if (!forzar && cachePortal?.uid === uid && Date.now() - cachePortal.timestamp < CACHE_TTL_MS) {
    const datos = cachePortal.datos;
    for (const [id, cita] of Object.entries(datos.citas)) {
      if (Date.now() >= limiteCita(cita)) delete datos.citas[id];
    }
    return datos;
  }

  try {
    const { getDb, auth } = await import('@core/servicios/firebase.js');
    const db = await getDb();
    await auth.authStateReady();
    const user = auth.currentUser;
    if (db && user?.uid === uid) {
      const [snap, citas] = await Promise.all([buscarFicha(db, user), citasDelPortal(uid)]);
      let data = snap?.data();
      if (!snap && user.emailVerified) {
        const { getDoc, doc } = await import('firebase/firestore');
        data = (await getDoc(doc(db, 'cliente', 'perfil_' + uid))).data();
      }
      data ??= {};
      if (snap && snap.id !== uid) Object.assign(citas, await citasDelPortal(snap.id));
      const normalizado = {
        userId: uid,
        fichaId: snap?.id,
        puedeEditar: Boolean(snap || user.emailVerified),
        smileId: data.smileId || getls('wiSmile')?.smileId || '',
        perfil: { ...data.perfil, celular: getls('wiSmile')?.celular || data.celular || '' },
        citas,
        sesiones: data.sesiones || {}
      };
      cachePortal = { uid, timestamp: Date.now(), datos: normalizado };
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
  return solicitarCitaWeb({ servicioNombre: payload.servicio, fechaCita: payload.fecha, horaCita: payload.hora,
    modalidad: payload.modalidad, nombre: userLocal.nombre || "Paciente", email: userLocal.email || "",
    telefono: userLocal.celular || "", motivo: payload.notas || "" });
}

export async function confirmarCitaPaciente(uid, citaId) {
  if (!uid || !citaId) throw new Error('Faltan datos de la cita para confirmar.');
  await consultarInvitacion(citaId, true);
  return (await cargarPortalCliente(uid, true)).citas[citaId];
}

export async function actualizarPerfilCliente(uid, perfilPayload = {}) {
  if (!uid) throw new Error('UID requerido');
  const { getDb } = await import('@core/servicios/firebase.js');
  const db = await getDb();

  const actual = await cargarPortalCliente(uid);
  if (!actual.puedeEditar) throw new Error('Verifica tu correo y vuelve a cargar el portal antes de guardar.');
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
    const ref = actual.fichaId ? doc(db, PACIENTES, actual.fichaId) : doc(db, 'cliente', 'perfil_' + uid);
    await Promise.all([
      setDoc(ref, {
        ...(actual.fichaId ? {} : { tipo: 'perfil' }),
        perfil: {
          documentoTipo: limpio.documentoTipo,
          documento: limpio.documento,
          pais: limpio.pais,
          ciudad: limpio.ciudad,
          idiomaPreferido: limpio.idiomaPreferido,
          modalidad: limpio.modalidad,
          gustos: limpio.gustos,
          horarioFavorito: limpio.horarioFavorito
        }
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

  actual.perfil = { ...(actual.perfil || {}), ...limpio };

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
