// src/core/widev/fecha.js
// fecha v14.0: Fechas escalables (ISO-8601 UTC limpio + fecha local PC + soporte i18n via langwii)

import { langwii } from './langwii.js';

// ── Conversor universal → Date (soporta ISO UTC, RFC3339, SQLite CURRENT_TIMESTAMP, epoch ms y Firebase Timestamp) ──
const toDate = (ts) => {
  if (!ts) return null;
  if (ts instanceof Date) return Number.isFinite(ts.getTime()) ? ts : null;
  if (typeof ts?.toDate === 'function') return ts.toDate();
  if (typeof ts?.seconds === 'number') return new Date(ts.seconds * 1000);
  if (typeof ts === 'string') {
    const s = ts.trim();
    if (!s) return null;
    if (/^\d+$/.test(s)) return new Date(Number(s));
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return new Date(`${s.replace(' ', 'T')}Z`);
    const d = new Date(s);
    return Number.isFinite(d.getTime()) ? d : null;
  }
  if (typeof ts === 'number') return Number.isFinite(ts) ? new Date(ts) : null;
  return null;
};

// ── Año actual ───────────────────────────────────────────────────────────────
export const year = () => new Date().getFullYear();

// ── Timestamp UTC limpio al segundo ("2026-12-09T01:54:32Z", 0 milisegundos basura) ──
export const ahoraUtc = (d = new Date()) => d.toISOString().slice(0, 19) + 'Z';
export const toIsoUtc = (ts, fallback = ahoraUtc()) => { const d = toDate(ts); return d ? ahoraUtc(d) : fallback; };

// ── Fecha calendario local de la PC ("2026/12/08", nunca salta a mañana por UTC) ──
export const hoySlash = (d = new Date(), tz = '') => {
  if (tz) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d).replace(/-/g, '/'); } catch {}
  }
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10).replace(/-/g, '/');
};

// ── Fechas de Firebase con formato múltiple ──────────────────────────────────
export const wiDate = (tm) => ({
  save: (val) => {
    if (!val) return null;
    if (val.length === 10) val = `${val}T${new Date().toTimeString().split(' ')[0]}`;
    return tm.fromDate(new Date(val));
  },
  get: (val, fmt) => {
    const fec = toDate(val);
    if (!fec) return '';
    const ajustada = new Date(fec.getTime() - fec.getTimezoneOffset() * 60000);
    if (fmt === 'full')  return ajustada.toISOString().slice(0, 16);
    if (fmt === 'local') return fec.toLocaleDateString();
    return ajustada.toISOString().split('T')[0];
  }
});

// ── Fecha de hoy localizada ("domingo, 13 de abril de 2026" / "Sunday, April 13, 2026") ──
export const fechaHoy = (lang = '') => {
  const locale = langwii.localeOf(lang);
  return new Date().toLocaleDateString(locale, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
};

// ── Timestamp → "YYYY-MM-DD" local para input[type=date] ─────────────────────
export const formatearFechaParaInput = (ts) => {
  const d = toDate(ts);
  if (!d) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// ── Timestamp → Hora automática de la PC del usuario ("08 dic 2026 20:54") ──
export const formatearFechaHora = (ts, lang = '', opciones) => {
  const d = toDate(ts);
  if (!d) return '—';
  const locale = langwii.localeOf(lang);
  if (opciones) return new Intl.DateTimeFormat(locale, opciones).format(d);
  return d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' })
       + ' ' + d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
};

// Presenta una fecha y hora de formulario sin convertirlas a la zona del navegador.
export const formatearHorarioLocal = (fecha, hora, lang = '') => {
  const ts = `${fecha}T${hora || '12:00'}:00Z`;
  return {
    fecha: formatearFechaHora(ts, lang, { timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    hora: hora ? formatearFechaHora(ts, lang, { timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: true }) : ''
  };
};

// ── Tiempo relativo i18n — "Hace 5 min" / "5 min ago" ──────────────────────
export const wiTiempo = (ts, lang = '') => {
  const dObj = toDate(ts);
  if (!dObj) return '—';
  const lCode = langwii.get(lang);
  const s = Math.max(0, Math.floor((Date.now() - dObj.getTime()) / 1000));

  if (s < 60) return langwii.nw({ es: 'Hace un momento', en: 'Just now' }, {}, lCode);
  const m = Math.floor(s / 60);
  if (m < 60) return langwii.nw({ es: 'Hace {m} min', en: '{m} min ago' }, { m }, lCode);
  const h = Math.floor(m / 60);
  if (h < 24) return langwii.nw({ es: 'Hace {h}h', en: '{h}h ago' }, { h }, lCode);
  const d = Math.floor(h / 24);
  if (d < 7) return langwii.nw({ es: 'Hace {d}d', en: '{d}d ago' }, { d }, lCode);

  return formatearFechaHora(dObj, lang);
};

// ── Meses entre una fecha y hoy ─────────────────────────────────────────────
export const calcMeses = (desde) => {
  const h = new Date(), f = toDate(desde) || new Date(desde);
  return (h.getFullYear() - f.getFullYear()) * 12 + (h.getMonth() - f.getMonth());
};
