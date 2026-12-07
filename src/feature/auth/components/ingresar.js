// src/feature/auth/components/ingresar.js
// Formulario de inicio de sesión, plantillas localizadas y llamadas de autenticación bajo demanda
// Capa de Autenticación Universal

import { wiSpin } from '@widev/spin.js';
import { Mensaje } from '@widev/mensajes.js';
import { entrar } from '../sesion.js';
import { getFeatureLang, getIdiomaActivo } from '@idioma';
const authLocales = import.meta.glob('../idioma/*.json', { eager: true, import: 'default' });
const t = () => getFeatureLang(authLocales, getIdiomaActivo());
import { loadFirebaseAuth, loadFirebaseDb } from '../firebaseAuthLoader.js';
import { datosNegocio, configurarSistema } from '@/negocio.js';

export const getLogoFull = () => datosNegocio.logoFull || datosNegocio.logo || '/imgwii/logo_full.webp';
export const getLogoSquare = () => datosNegocio.logo || '/imgwii/logo.webp';
export const getRutaTerminos = () => configurarSistema?.rutas?.terminos || '/terminos';
export const getColeccionUsuarios = () => configurarSistema?.colecciones?.usuarios || 'smiles';
export const getAvatarDefault = () => datosNegocio?.avatarDefault || '/smile.avif';

// Mapeo de errores Firebase — claves del JSON, sin exponer códigos internos
export const mapearErrorAuth = (e) => {
  const txt = t();
  const map = {
    'auth/invalid-credential':    txt.err_invalid_credential,
    'auth/wrong-password':        txt.err_wrong_password,
    'auth/user-not-found':        txt.err_user_not_found,
    'auth/email-already-in-use':  txt.err_email_in_use,
    'auth/weak-password':         txt.err_weak_password,
    'auth/invalid-email':         txt.err_invalid_email,
    'auth/too-many-requests':     txt.err_too_many,
    'auth/popup-closed-by-user':  txt.err_popup_closed,
    'auth/network-request-failed':txt.err_network
  };
  return map[e?.code || ''] || txt.err_unexpected;
};

// Helper para dibujar campos de formulario
export const campo = (ico, tipo, id, place, ojo = false, col = 'half') => `
  <div class="wilg_grupo ${col === 'full' ? 'wilg_col_full' : ''}">
    <i class="fa-solid fa-${ico}"></i>
    <input type="${tipo}" id="${id}" placeholder="${place}" autocomplete="off">
    ${ojo ? '<i class="fa-solid fa-eye wilg_ojo"></i>' : ''}
  </div>`;

// Template HTML del formulario de ingreso
export const tplLogin = () => {
  const txt = t();
  return `
  <div class="wilg_head">
    <img src="${getLogoFull()}" alt="Logo" class="wilg_brand_logo" onerror="this.src='/favicon.ico'">
    <h2>${txt.bienvenido_de_vuelta}</h2>
    <p>${txt.bienvenido_sub}</p>
  </div>
  <button type="button" class="wilg_btn_google" id="btnGoogle">
    <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google"> ${txt.btn_google}
  </button>
  <div class="wilg_or"><span>${txt.o_usa_email}</span></div>
  ${campo('envelope', 'text', 'email', txt.usuario_o_correo_ph, false, 'full')}
  ${campo('lock', 'password', 'password', txt.pass_ph, true, 'full')}
  <label class="wilg_recordar_check">
    <input type="checkbox" id="checkRecordarSesion" checked>
    <span>${txt.recordar_sesion || 'Recordar mi sesión'}</span>
  </label>
  <button type="button" id="Login" class="wilg_btn inactivo" disabled>
    <i class="fa-solid fa-right-to-bracket"></i> ${txt.btn_login}
  </button>
  <div class="wilg_links_col">
    <p class="wilg_foot_row">
      <span>${txt.no_tienes_cuenta}</span>
      <span class="wilg_reg">${txt.crear_cuenta_gratis}</span>
    </p>
    <span class="wilg_rec"><i class="fa-solid fa-key"></i> ${txt.link_olvidaste}</span>
  </div>`;
};

// Estado en memoria para usuario nuevo de Google SSO
let pendingGoogleUser = null;
export const getPendingGoogleUser = () => pendingGoogleUser;
export const setPendingGoogleUser = (u) => { pendingGoogleUser = u; };

// Template HTML para completar usuario nuevo de Google SSO
export const tplUsername = () => {
  const txt = t();
  const u = pendingGoogleUser;
  const sugerenciaUser = (u?.email?.split('@')[0] || 'usuario').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return `
  <div class="wilg_head">
    <img src="${getLogoSquare()}" alt="Logo" class="wilg_brand_logo" onerror="this.src='/favicon.ico'">
    <h2>${txt.casi_listo}</h2>
    <p>${txt.casi_listo_sub}</p>
  </div>
  ${u ? `
  <div class="wilg_user_preview">
    <strong>${u.displayName || 'Usuario'}</strong>
    <small>${u.email}</small>
  </div>` : ''}
  <div class="wilg_grupo">
    <i class="fa-solid fa-at"></i>
    <input type="text" id="regUsuarioGoogle" placeholder="${txt.usuario_ph_google}" autocomplete="off" value="${sugerenciaUser}">
  </div>
  <label class="wilg_terminos_check">
    <input type="checkbox" id="checkTerminosGoogle">
    <span>${txt.acepto_terminos_1} <a href="${getRutaTerminos()}" target="_blank" rel="noopener noreferrer">${txt.acepto_terminos_link}</a> ${txt.acepto_terminos_2}</span>
  </label>
  <button type="button" id="CompletarGoogle" class="wilg_btn inactivo" disabled>
    <i class="fa-solid fa-rocket"></i> ${txt.completar_registro}
  </button>`;
};

// Activar o desactivar botón de login según inputs
export const checkLoginBtn = () => {
  const loginBtn = document.getElementById('Login');
  if (!loginBtn) return;
  const ok = (document.getElementById('email')?.value.trim().length || 0) > 0
          && (document.getElementById('password')?.value.length || 0) >= 6;
  loginBtn.classList.toggle('inactivo', !ok);
  loginBtn.disabled = !ok;
};

export function decodificarTokenNuevo(token = '') {
  try {
    const b64 = String(token).replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(token.length / 4) * 4, '=');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export const tplActivarCuenta = () => {
  const txt = t();
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const data = decodificarTokenNuevo(params?.get('nuevo') || '') || {};
  const sugerenciaBase = data.usr || data.n || data.e?.split('@')[0] || 'paciente';
  const sugerencia = sugerenciaBase
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._-]/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 22);

  return `
  <div class="wilg_head">
    <img src="${getLogoFull()}" alt="Logo" class="wilg_brand_logo" onerror="this.src='/favicon.ico'">
    <h2>${data.cod ? `Activar Acceso · Cita #${data.cod}` : 'Activar Portal de Paciente'}</h2>
    <p>Define tu usuario y crea tu contraseña para ingresar y confirmar tu cita.</p>
  </div>
  ${data.e || data.n ? `
  <div class="wilg_user_preview">
    <strong>${data.n || 'Paciente'}${data.sid ? ` · ${data.sid}` : ''}</strong>
    <small>${data.e || ''}${data.f ? ` · Cita: ${data.f} ${data.h || ''}` : ''}</small>
  </div>` : ''}
  ${campo('at', 'text', 'actUsuario', 'Crea tu usuario (ej. mariana.flores)', false, 'full')}
  ${campo('lock', 'password', 'actPassword', 'Nueva contraseña (mínimo 6 caracteres)', true, 'full')}
  ${campo('lock', 'password', 'actPasswordConfirm', 'Confirmar contraseña', true, 'full')}
  <label class="wilg_terminos_check">
    <input type="checkbox" id="checkTerminosActivar">
    <span>${txt.acepto_terminos_1} <a href="${getRutaTerminos()}" target="_blank" rel="noopener noreferrer">${txt.acepto_terminos_link}</a> ${txt.acepto_terminos_2}</span>
  </label>
  <button type="button" id="btnActivarCuenta" class="wilg_btn inactivo" disabled data-sugerencia="${sugerencia}">
    <i class="fa-solid fa-check-circle"></i> Crear Contraseña e Ingresar
  </button>`;
};

export const checkActivarBtn = () => {
  const btn = document.getElementById('btnActivarCuenta');
  if (!btn) return;
  const userOk = (document.getElementById('actUsuario')?.value.trim().length || 0) >= 3;
  const p1 = document.getElementById('actPassword')?.value || '';
  const p2 = document.getElementById('actPasswordConfirm')?.value || '';
  const termOk = document.getElementById('checkTerminosActivar')?.checked || false;
  const ok = userOk && p1.length >= 6 && p1 === p2 && termOk;
  btn.classList.toggle('inactivo', !ok);
  btn.disabled = !ok;
};

export const activarCuentaDesdeToken = async (btn) => {
  const params = new URLSearchParams(window.location.search);
  const data = decodificarTokenNuevo(params.get('nuevo') || '') || {};
  const usuarioRaw = document.getElementById('actUsuario')?.value.trim() || '';
  const pass = document.getElementById('actPassword')?.value || '';
  const pass2 = document.getElementById('actPasswordConfirm')?.value || '';
  const terminos = document.getElementById('checkTerminosActivar')?.checked || false;

  if (usuarioRaw.length < 3 || pass.length < 6 || pass !== pass2 || !terminos) {
    Mensaje('Verifica usuario, contraseñas iguales (mín. 6) y aceptación de términos.', 'warning');
    return;
  }

  if (!data.e) {
    Mensaje('El enlace de confirmación no incluye correo válido.', 'error');
    return;
  }

  wiSpin(btn, true, 'Activando cuenta...');
  try {
    const { auth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updatePassword, updateProfile } = await loadFirebaseAuth();
    const { db, doc, getDoc, setDoc, serverTimestamp } = await loadFirebaseDb();
    const { avatar: calcIniciales } = await import('@widev/nombre.js');
    const { generarSiguienteSmileId } = await import('../lib/smileId.js');

    let user = null;
    try {
      const cred = await createUserWithEmailAndPassword(auth, data.e, pass);
      user = cred.user;
    } catch (err) {
      if (err?.code === 'auth/email-already-in-use' && data.c) {
        try {
          const cred = await signInWithEmailAndPassword(auth, data.e, String(data.c));
          user = cred.user;
          await updatePassword(user, pass);
        } catch (loginErr) {
          if (loginErr?.code === 'auth/wrong-password' || loginErr?.code === 'auth/invalid-credential') {
            Mensaje('Tu cuenta ya fue activada anteriormente. Inicia sesión con tu contraseña.', 'info');
            document.dispatchEvent(new CustomEvent('auth:swap', { detail: 'login' }));
            setTimeout(() => {
              const mailInp = document.getElementById('email');
              if (mailInp) mailInp.value = data.e || '';
            }, 80);
            return;
          }
          throw loginErr;
        }
      } else {
        throw err;
      }
    }

    const [snapSmiles, snapCliente] = await Promise.all([
      getDoc(doc(db, getColeccionUsuarios(), user.uid)).catch(() => null),
      getDoc(doc(db, 'cliente', user.uid)).catch(() => null)
    ]);
    const docSmiles = snapSmiles?.exists?.() ? snapSmiles.data() : {};
    const docCliente = snapCliente?.exists?.() ? snapCliente.data() : {};

    const partes = (data.n || docSmiles.nombre || 'Paciente').trim().split(/\s+/);
    const nombre = docSmiles.nombre || partes[0] || 'Paciente';
    const apellidos = docSmiles.apellidos ?? partes.slice(1).join(' ');
    const usuario = usuarioRaw.toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const iniciales = docSmiles.iniciales || calcIniciales(data.n || `${nombre} ${apellidos}`.trim() || usuario);
    const smileId = docSmiles.smileId || docCliente.smileId || data.sid || await generarSiguienteSmileId(db, 'cliente', getColeccionUsuarios());

    const profile = {
      uid: user.uid,
      smileId,
      usuario,
      nombre,
      apellidos,
      email: data.e,
      celular: docSmiles.celular || data.c || '',
      rol: docSmiles.rol || 'cliente',
      estado: 'activo',
      avatar: docSmiles.avatar || getAvatarDefault(),
      iniciales,
      terminos: true
    };

    const citasExistentes = Object.values(docCliente.citas || {});
    const yaExisteCita = data.cod && citasExistentes.some(ct => String(ct?.codigo || '') === String(data.cod));

    const citaId = `cita_${Date.now()}`;
    const citaPayload = (data.cod && !yaExisteCita) ? {
      [citaId]: {
        id: citaId,
        codigo: String(data.cod),
        userId: user.uid,
        tipoRegistro: 'registrado',
        servicio: data.s || 'Psicoterapia Individual (TCC)',
        fecha: data.f || new Date().toISOString().slice(0, 10),
        hora: data.h || '19:30',
        modalidad: data.mod || 'Virtual Vía Google Meet',
        enlaceMeet: data.meet || '',
        estado: 'pendiente',
        confirmadaPorPaciente: false,
        pacienteNombre: data.n || nombre,
        pacienteEmail: data.e,
        pacienteCelular: data.c || '',
        creado: new Date().toISOString()
      }
    } : {};

    await Promise.all([
      updateProfile(user, { displayName: data.n || nombre }),
      setDoc(doc(db, getColeccionUsuarios(), user.uid), {
        ...profile,
        ...(!snapSmiles?.exists?.() ? { creado: serverTimestamp() } : {}),
        actualizado: serverTimestamp()
      }, { merge: true }),
      setDoc(doc(db, 'cliente', user.uid), {
        userId: user.uid,
        smileId,
        ...(Object.keys(citaPayload).length ? { citas: citaPayload } : {}),
        actualizado: serverTimestamp()
      }, { merge: true })
    ]);

    const destinoPortal = data.cod ? `/cliente?confirmar=${encodeURIComponent(data.cod)}` : '/cliente';
    entrar(profile, true, destinoPortal);
  } catch (e) {
    console.error('Error activando cuenta:', e);
    Mensaje(mapearErrorAuth(e), 'error');
  } finally {
    wiSpin(btn, false);
  }
};

// Validar botón de completar registro con Google
export const checkGoogleBtn = () => {
  const btn = document.getElementById('CompletarGoogle');
  if (!btn) return;
  const userInput = document.getElementById('regUsuarioGoogle')?.value.trim() || '';
  const terminos = document.getElementById('checkTerminosGoogle')?.checked || false;
  const ok = userInput.length >= 3 && terminos;
  btn.classList.toggle('inactivo', !ok);
  btn.disabled = !ok;
};

// Iniciar sesión ordinaria (Soporta Email y Usuario con Firebase Real)
export const iniciarSesionOrdinaria = async (btn) => {
  const input = document.getElementById('email')?.value.trim() || '';
  const pass  = document.getElementById('password')?.value || '';
  if (!input || pass.length < 6) return;

  const txt = t();
  wiSpin(btn, true, txt.signing_in);
  try {
    let email = input;

    // Resolver username → email cuando no es correo (soporta "wilder" y "@wilder")
    if (!input.includes('@') || input.startsWith('@')) {
      const { db, query, collection, where, limit, getDocs } = await loadFirebaseDb();
      const usuarioClean = input.replace(/^@+/, '').toLowerCase();
      if (!usuarioClean) throw { code: 'auth/user-not-found' };
      const q = query(collection(db, getColeccionUsuarios()), where('usuario', '==', usuarioClean), limit(1));
      const snap = await getDocs(q);
      if (snap.empty) throw { code: 'auth/user-not-found' };
      email = snap.docs[0].data().email || '';
      if (!email) throw { code: 'auth/user-not-found' };
    }

    const { auth, signInWithEmailAndPassword } = await loadFirebaseAuth();
    const { user } = await signInWithEmailAndPassword(auth, email, pass);

    // Leer perfil de Firestore
    const { db, doc, getDoc, setDoc, serverTimestamp } = await loadFirebaseDb();
    const docSnap = await getDoc(doc(db, getColeccionUsuarios(), user.uid));
    if (docSnap.exists() && docSnap.data()?.estado === 'suspendido') {
      Mensaje('Tu cuenta se encuentra suspendida. Comunícate con el consultorio.', 'error');
      return;
    }
    const imgEmail = getAvatarDefault();
    const { avatar: calcIniciales } = await import('@widev/nombre.js');
    const profile = docSnap.exists()
      ? docSnap.data()
      : {
          uid: user.uid, email: user.email || email,
          nombre: user.displayName || 'Usuario',
          usuario: email.split('@')[0],
          avatar: user.photoURL || imgEmail,
          iniciales: calcIniciales(user.displayName || email.split('@')[0]),
          rol: 'cliente', plan: 'estandar', activo: true
        };

    if (!docSnap.exists()) {
      setDoc(doc(db, getColeccionUsuarios(), user.uid), { ...profile, creado: serverTimestamp(), actualizado: serverTimestamp() }).catch(() => {});
    }

    const recordar = document.getElementById('checkRecordarSesion')?.checked ?? true;
    entrar(profile, recordar);
  } catch (e) {
    console.error('Login error:', e);
    Mensaje(mapearErrorAuth(e), 'error');
  } finally {
    wiSpin(btn, false);
  }
};

// Iniciar sesión con Google SSO (Flujo Limpio de 2 Pasos)
export const iniciarGoogleSSO = async (btn, onNuevoUsuario) => {
  wiSpin(btn, true, t().connecting);
  try {
    const { auth, googleProvider, signInWithPopup } = await loadFirebaseAuth();
    const res  = await signInWithPopup(auth, googleProvider);
    const user = res.user;

    const { db, doc, getDoc } = await loadFirebaseDb();
    const docRef  = doc(db, getColeccionUsuarios(), user.uid);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      // ✅ Usuario recurrente: Entra directo sin fricción
      const recordar = document.getElementById('checkRecordarSesion')?.checked ?? true;
      entrar(docSnap.data(), recordar);
    } else {
      // 🚀 Usuario nuevo: Guardar referencia y solicitar que elija @usuario y acepte términos
      pendingGoogleUser = user;
      if (typeof onNuevoUsuario === 'function') {
        onNuevoUsuario('username');
      } else {
        const ev = new CustomEvent('auth:swap', { detail: 'username' });
        document.dispatchEvent(ev);
      }
    }
  } catch (e) {
    if (e?.code !== 'auth/popup-closed-by-user') {
      console.error('Google SSO error:', e);
      Mensaje(mapearErrorAuth(e), 'error');
    }
  } finally {
    wiSpin(btn, false);
  }
};

// Completar registro del usuario nuevo de Google
export const completarRegistroGoogle = async (btn) => {
  const { auth } = await loadFirebaseAuth();
  const user = pendingGoogleUser || auth?.currentUser;
  const txt = t();
  if (!user) {
    Mensaje(txt.err_unexpected, 'error');
    return;
  }

  const userEl = document.getElementById('regUsuarioGoogle');
  const userInput = userEl?.value.trim() || '';
  const terminos = document.getElementById('checkTerminosGoogle')?.checked || false;

  if (userInput.length < 3) {
    wiTip(userEl, txt.val_min3, 'error', 2500);
    return;
  }

  if (!terminos) {
    const termEl = document.getElementById('checkTerminosGoogle');
    if (termEl) wiTip(termEl, txt.val_terminos_requeridos, 'error', 2500);
    else Mensaje(txt.val_terminos_requeridos, 'error');
    return;
  }

  wiSpin(btn, true, txt.completar_registro + '...');
  try {
    const { db, doc, setDoc, query, collection, where, limit, getDocs, serverTimestamp } = await loadFirebaseDb();
    const usernameLimpio = userInput.toLowerCase().replace(/[^a-z0-9_-]/g, '');

    // Comprobar unicidad de username
    const q = query(collection(db, getColeccionUsuarios()), where('usuario', '==', usernameLimpio), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty && snap.docs[0].id !== user.uid) {
      wiTip(userEl, txt.tip_user_exists, 'error', 2500);
      return;
    }

    const docRef = doc(db, getColeccionUsuarios(), user.uid);
    const imgEmail = getAvatarDefault();
    const { avatar: calcIniciales } = await import('@widev/nombre.js');
    const iniciales = calcIniciales(user.displayName || usernameLimpio);

    const partes = (user.displayName || '').trim().split(/\s+/);
    const nombre = partes[0] || 'Usuario';
    const apellidos = partes.slice(1).join(' ');
    const { generarSiguienteSmileId } = await import('../lib/smileId.js');
    const smileId = await generarSiguienteSmileId(db, 'cliente', getColeccionUsuarios());

    const profile = {
      uid: user.uid,
      smileId,
      email: user.email || '',
      nombre: nombre,
      apellidos: apellidos,
      usuario: usernameLimpio,
      celular: '',
      avatar: user.photoURL || imgEmail,
      iniciales: iniciales,
      rol: 'cliente',
      plan: 'estandar',
      activo: true,
      direcciones: [],
      terminos: true,
      terminosFecha: serverTimestamp()
    };

    await setDoc(docRef, {
      ...profile,
      creado: serverTimestamp(),
      actualizado: serverTimestamp()
    });

    pendingGoogleUser = null;
    entrar(profile);
  } catch (e) {
    console.error('Completar Google error:', e);
    Mensaje(mapearErrorAuth(e), 'error');
  } finally {
    wiSpin(btn, false);
  }
};
