import { getls, savels, removels } from '@widev/storage.js';

// La clave dura una pestaña. El directorio nunca se escribe en claro en localStorage.
const nombre = 'wi_panel_pacientes_v2';
const vigencia = 30 * 60_000;
const bytes = valor => Uint8Array.from(atob(valor), c => c.charCodeAt(0));
const base64 = valor => btoa(Array.from(new Uint8Array(valor), n => String.fromCharCode(n)).join(''));

async function clave(uid) {
  const id = nombre + ':' + uid;
  let secreto = sessionStorage.getItem(id);
  if (!secreto) {
    secreto = base64(crypto.getRandomValues(new Uint8Array(32)));
    sessionStorage.setItem(id, secreto);
  }
  return crypto.subtle.importKey('raw', bytes(secreto), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function leerPanel(uid) {
  const copia = getls(nombre);
  if (copia?.uid !== uid) return null;
  try {
    const datos = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(copia.iv) }, await clave(uid), bytes(copia.datos));
    return JSON.parse(new TextDecoder().decode(datos));
  } catch { return null; }
}

export async function guardarPanel(uid, panel) {
  removels(nombre);
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const json = new TextEncoder().encode(JSON.stringify(panel));
    const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await clave(uid), json);
    const restante = panel.sincronizado + vigencia - Date.now();
    if (restante > 0) savels(nombre, { uid, iv: base64(iv), datos: base64(datos) }, restante / 3_600_000);
  } catch { /* Sin almacenamiento disponible, se conserva únicamente la memoria. */ }
}
