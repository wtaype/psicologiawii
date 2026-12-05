// src/core/servicios/firebase.js
// Instancia Base Singleton de Firebase para Gaswii con App Check Enterprise (JavaScript Puro)

import { initializeApp, getApps, deleteApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken } from 'firebase/app-check';
import { id as wiiId } from '@wii';
import { configurarSistema } from '@semillas/configurar.js';

export const firebaseConfig = {
  apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY,
  authDomain: import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.PUBLIC_FIREBASE_PROJECT_ID || configurarSistema.id || wiiId || '',
  messagingSenderId: import.meta.env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.PUBLIC_FIREBASE_APP_ID,
  databaseURL: import.meta.env.PUBLIC_FIREBASE_DATABASE_URL
};

export const app = getApps()[0] || initializeApp(firebaseConfig);

export let appCheck = null;

export function initAppCheck() {
  if (appCheck) return appCheck;
  if (typeof window !== 'undefined' && import.meta.env.PUBLIC_RECAPTCHA_WEB) {
    if (['localhost', '127.0.0.1'].includes(location.hostname)) {
      self.FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.PUBLIC_APPCHECK_DEBUG_TOKEN || true;
    }
    try {
      appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(import.meta.env.PUBLIC_RECAPTCHA_WEB),
        isTokenAutoRefreshEnabled: true
      });
    } catch (err) {
      console.warn('[Firebase AppCheck] Inicialización ignorada:', err?.message || err);
    }
  }
  return appCheck;
}

if (typeof window !== 'undefined') {
  initAppCheck();
}

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);

/**
 * Obtiene cabeceras autenticadas para /api/gestor/* (Bearer ID Token + X-Firebase-AppCheck)
 */
export async function obtenerHeadersGestor(conJson = false) {
  const token = await auth?.currentUser?.getIdToken?.();
  if (!token) return null;
  const headers = { Authorization: `Bearer ${token}` };
  if (conJson) headers['Content-Type'] = 'application/json';
  const instanciaAc = appCheck || initAppCheck();
  if (instanciaAc) {
    try {
      const ac = await getToken(instanciaAc, false);
      if (ac?.token) headers['X-Firebase-AppCheck'] = ac.token;
    } catch {}
  }
  return headers;
}

/**
 * Crea un usuario paciente en Firebase Auth usando una instancia secundaria
 * para obtener su UID real sin cerrar la sesión del especialista activo.
 */
export async function crearUsuarioPacienteSilencioso(email, password) {
  if (!email || !password) return { uid: null, error: 'Faltan credenciales' };
  const appName = `SecondaryAuth_${Date.now()}`;
  let secApp = null;
  try {
    secApp = initializeApp(firebaseConfig, appName);
    const secAuth = getAuth(secApp);
    const cred = await createUserWithEmailAndPassword(secAuth, email, String(password));
    const uid = cred.user.uid;
    await signOut(secAuth).catch(() => {});
    return { uid, email: cred.user.email, yaExistia: false };
  } catch (err) {
    if (err?.code === 'auth/email-already-in-use') {
      return { uid: null, email, yaExistia: true, error: err.message };
    }
    return { uid: null, email, yaExistia: false, error: err?.message || String(err) };
  } finally {
    if (secApp) {
      await deleteApp(secApp).catch(() => {});
    }
  }
}

export default app;
