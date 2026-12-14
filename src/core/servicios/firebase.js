// src/core/servicios/firebase.js
// Instancia Base Singleton de Firebase con App Check Fraud Defense (reCAPTCHA Enterprise) y Firestore Lazy (getDb)

import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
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
  const siteKey = import.meta.env.PUBLIC_RECAPTCHA_WEB;
  if (typeof window === 'undefined' || !siteKey) return null;

  if (import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(location.hostname)) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.PUBLIC_APPCHECK_DEBUG_TOKEN || true;
  }

  try {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true
    });
  } catch (err) {
    console.warn('[Firebase AppCheck]', err?.message || err);
  }
  return appCheck;
}

if (typeof window !== 'undefined') initAppCheck();

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

let _db = null;
export async function getDb() {
  if (_db) return _db;
  initAppCheck();
  const { getFirestore } = await import('firebase/firestore');
  _db = getFirestore(app);
  return _db;
}

export function getUsuarioActivo() {
  let u = null;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('wiSmile') : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!parsed?.expiry || Date.now() <= parsed.expiry) u = parsed?.value || parsed;
    }
  } catch {}
  const uid = auth?.currentUser?.uid || u?.uid || u?.id || u?.userId || '';
  const nombre = auth?.currentUser?.displayName || u?.nombre || u?.usuario || 'Usuario';
  return {
    uid,
    userId: uid,
    email: auth?.currentUser?.email || u?.email || '',
    nombre,
    autor: nombre,
    rol: u?.rol || 'cliente'
  };
}

/**
 * Cabeceras autenticadas para /api/gestor/* (Bearer ID Token + X-Firebase-AppCheck)
 */
export async function obtenerHeadersGestor(conJson = false) {
  await auth?.authStateReady?.().catch(() => {});
  const token = await auth?.currentUser?.getIdToken?.();
  if (!token) return null;

  const headers = { Authorization: `Bearer ${token}` };
  if (conJson) headers['Content-Type'] = 'application/json';

  return agregarAppCheck(headers);
}

export async function agregarAppCheck(headers) {
  const instanciaAc = appCheck || initAppCheck();
  if (instanciaAc) {
    try {
      const ac = await getToken(instanciaAc, false);
      if (ac?.token) headers['X-Firebase-AppCheck'] = ac.token;
    } catch {}
  }
  return headers;
}

export default app;
