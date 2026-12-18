// src/core/widev/saludo.js
// Saludar: Saludos inteligentes localizados (N-idiomas con fallback automático a español)
import { langwii } from './langwii.js';
import { getls } from './storage.js';

const SALUDOS = {
  es: ['Buenos días', 'Buenas tardes', 'Buenas noches'],
  en: ['Good morning', 'Good afternoon', 'Good evening'],
  pt: ['Bom dia', 'Boa tarde', 'Boa noite'],
  fr: ['Bonjour', 'Bon après-midi', 'Bonsoir']
};

export const Saludar = (nombre = '', lang = '', { timeZone, fecha = new Date() } = {}) => {
  const hrs = timeZone
    ? Number(new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(fecha))
    : fecha.getHours();
  const code = langwii.get(lang);
  const tr = SALUDOS[code] || SALUDOS.es;
  const idx = hrs < 12 ? 0 : hrs < 18 ? 1 : 2;
  const saludo = tr[idx];
  const limpio = String(nombre || '').trim();
  return limpio ? `${saludo}, ${limpio}` : saludo;
};

export const saludoSmile = (lang = '') => {
  const perfil = getls('wiSmile');
  const nombreCompleto = perfil ? (perfil.nombre || '') : '';
  const primerNombre = nombreCompleto.trim().split(/\s+/)[0] || 'Campeón';
  return Saludar(primerNombre, lang || langwii.get());
};
