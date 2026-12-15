// src/core/servicios/actualizar.js
// 🚀 Motor Central Pro D1 (Fase 1: Vista 0ms + D1 0.5ms · Fase 2: Smart Dock SEO view-source)
import { savels, getls, removels } from '@widev/storage.js';
import { Notificacion } from '@widev/mensajes.js';
import { obtenerHeadersGestor } from '@servicios/firebase.js';
import actualizarCss from './actualizar.css?inline';

const RECURSO_MAP = {
  negocio: 'negocio',
  productos: 'servicios',
  servicios: 'servicios',
  'servicios-ajustes': 'servicios-ajustes',
  blogs: 'blogs',
  noticias: 'noticias',
  galeria: 'galeria'
};
const RECURSOS_SEO = new Set(['negocio', 'servicios', 'servicios-ajustes', 'blogs', 'noticias']);
const COOLDOWN_MS = 30_000, AUTO_DEPLOY_MS = 300_000, COMPILAR_MS = 45_000, DOCK_KEY = 'wi_smart_dock';

let _timer = null, _desplegando = false;

const getState = () => { try { return JSON.parse(sessionStorage.getItem(DOCK_KEY) || 'null'); } catch { return null; } };
const setState = (s) => { try { sessionStorage.setItem(DOCK_KEY, JSON.stringify(s)); } catch {} };
const clearState = () => { try { sessionStorage.removeItem(DOCK_KEY); } catch {} };
const esLocal = () => typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/i.test(location.hostname);
const fmtMinSeg = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function limpiarThrottlesSync() {
  removels('wi_sync_bootstrap_ts', 'wi_sync_servicios_ts', 'wi_sync_prods_ts', 'wi_sync_noticias_ts', 'wi_sync_blogs_ts');
}

export async function leerD1(recurso, { publicKey = recurso } = {}) {
  try {
    const hdrs = await obtenerHeadersGestor(false).catch(() => null);
    if (hdrs) {
      const r = await fetch(`/api/gestor/${recurso}`, { headers: hdrs });
      if (r.ok) {
        const j = await r.json();
        if (j?.ok) return recurso === 'negocio' ? (j.datos || null) : (Array.isArray(j.items) ? j.items : []);
      }
    }
    const pub = await fetch('/api/public/psicologiawii?fresh=1', { headers: { Accept: 'application/json' } });
    if (pub.ok) {
      const boot = await pub.json();
      if (boot?.ok) return boot[publicKey] ?? null;
    }
  } catch {}
  return null;
}

function asegurarDockDOM() {
  if (typeof document === 'undefined') return null;
  if (!document.getElementById('wiActualizarCss')) {
    const st = document.createElement('style');
    st.id = 'wiActualizarCss';
    st.textContent = actualizarCss;
    document.head.appendChild(st);
  }
  let dock = document.getElementById('twDeployDock');
  if (dock) return dock;

  dock = document.createElement('aside');
  dock.id = 'twDeployDock';
  dock.className = 'tw-dock';
  dock.innerHTML = `
    <button type="button" class="tw-dock-pill" data-dock="expand" title="Expandir estado de publicación">
      <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>
      <span id="twDockPillLbl">SEO</span>
      <strong id="twDockPillTime">5:00</strong>
    </button>
    <div class="tw-dock-card">
      <div class="tw-dock-vivo">
        <div class="tw-dock-vivo-top">
          <span class="tw-dock-vivo-tag"><span class="tw-dock-dot" aria-hidden="true"></span><strong>ACTIVO EN VIVO (0ms)</strong></span>
          <div class="tw-dock-ctrls">
            <button type="button" data-dock="mini" aria-label="Minimizar" title="Minimizar"><i class="fa-solid fa-minus" aria-hidden="true"></i></button>
            <button type="button" data-dock="close" aria-label="Cerrar" title="Cerrar">&times;</button>
          </div>
        </div>
        <p class="tw-dock-vivo-desc">Tus cambios ya están activos al instante en pantalla y en D1 Edge.</p>
        <a href="/" target="_blank" rel="noopener noreferrer" class="tw-dock-vivo-link">
          <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
          <span>Ver Web en Vivo (0ms)</span>
        </a>
      </div>
      <div class="tw-dock-seo" id="twDockSeo"></div>
    </div>`;
  document.body.appendChild(dock);

  dock.addEventListener('click', (e) => {
    const act = e.target.closest('[data-dock]')?.dataset.dock;
    if (!act) return;
    if (act === 'expand' || act === 'mini') {
      const mini = act === 'mini';
      dock.classList.toggle('is-mini', mini);
      const s = getState();
      if (s) setState({ ...s, colapsado: mini });
    } else if (act === 'pub') ejecutarDeploy('manual');
    else if (act === 'pause') {
      const s = getState();
      if (s && s.estado !== 'publicando') { setState({ ...s, estado: 'pausado' }); renderSeo(getState()); pintarTick(); }
    } else if (act === 'close') cancelarDeploy();
  });
  return dock;
}

function renderSeo(s) {
  const sec = asegurarDockDOM()?.querySelector('#twDockSeo');
  if (!sec || !s) return;
  const now = Date.now();
  if (s.estado === 'listo') {
    sec.innerHTML = `<div class="tw-dock-head"><strong><i class="fa-solid fa-circle-check"></i> ¡Web Publicada!</strong><span class="tw-dock-pct is-ok">100%</span></div>
      <p class="tw-dock-desc">HTML estático sincronizado en Cloudflare CDN y visible en view-source.</p>
      <div class="tw-dock-foot"><span>Publicado correctamente</span><button type="button" class="tw-dock-done-btn" data-dock="close">Cerrar</button></div>`;
    return;
  }
  if (s.estado === 'publicando') {
    sec.innerHTML = `<div class="tw-dock-head"><strong><i class="fa-solid fa-cloud-arrow-up"></i> Compilando Cloudflare</strong><span class="tw-dock-pct" id="twDockPct">0%</span></div>
      <div class="tw-dock-track"><div class="tw-dock-fill" id="twDockFill"></div></div>
      <div class="tw-dock-foot"><span>Actualizando HTML estático (SEO)...</span><strong id="twDockTimer">45s</strong></div>`;
    return;
  }
  const cd = Math.max(0, Math.ceil((s.cooldownFin - now) / 1000));
  const pausado = s.estado === 'pausado';
  sec.innerHTML = `<div class="tw-dock-head"><strong><i class="fa-solid fa-rocket"></i> Publicación SEO (Cloudflare)</strong><span class="tw-dock-pct">${pausado ? 'Pausado' : 'Pendiente'}</span></div>
    <p class="tw-dock-desc">${pausado ? 'Sigue editando con calma. Pulsa Publicar Web cuando termines.' : 'Agrupa tus ediciones en 1 solo build de Cloudflare (view-source SEO).'}</p>
    <div class="tw-dock-actions">
      <button type="button" class="tw-dock-pub" id="twDockPub" data-dock="pub" ${cd > 0 ? 'disabled' : ''}><i class="fa-solid fa-rocket"></i><span id="twDockPubTxt">${cd > 0 ? `Publicar Web (${cd}s)` : 'Publicar Web Ahora'}</span></button>
      ${!pausado ? `<button type="button" class="tw-dock-pause" data-dock="pause"><i class="fa-solid fa-pause"></i><span>¡Espérame!</span></button>` : ''}
    </div>
    <div class="tw-dock-foot"><span>Auto-deploy en <strong id="twDockTimer">${fmtMinSeg(s.autoDeployFin - now)} min</strong></span><button type="button" class="tw-dock-cancel" data-dock="close">Cancelar</button></div>`;
}

function pintarTick() {
  const s = getState();
  const dock = document.getElementById('twDeployDock') || (s ? asegurarDockDOM() : null);
  if (!s || !dock) { clearInterval(_timer); _timer = null; return; }
  const now = Date.now();
  const q = (sel) => dock.querySelector(sel);

  if (s.estado === 'listo') {
    clearInterval(_timer); _timer = null;
    if (q('#twDockPillLbl')) q('#twDockPillLbl').textContent = 'Listo';
    if (q('#twDockPillTime')) q('#twDockPillTime').textContent = '100%';
    return;
  }
  if (s.estado === 'publicando') {
    const trans = now - (s.inicioCompilacion || now);
    const pct = Math.min(100, Math.floor((trans / COMPILAR_MS) * 100));
    if (q('#twDockPct')) q('#twDockPct').textContent = `${pct}%`;
    if (q('#twDockFill')) q('#twDockFill').style.width = `${pct}%`;
    if (q('#twDockTimer')) q('#twDockTimer').textContent = `${Math.max(0, Math.ceil((COMPILAR_MS - trans) / 1000))}s`;
    if (q('#twDockPillLbl')) q('#twDockPillLbl').textContent = 'Build';
    if (q('#twDockPillTime')) q('#twDockPillTime').textContent = `${pct}%`;
    if (pct >= 100) {
      clearInterval(_timer); _timer = null;
      const listo = { estado: 'listo', colapsado: false };
      setState(listo);
      dock.classList.remove('is-mini');
      renderSeo(listo);
      Notificacion('¡Web pública recompilada y actualizada en view-source!', 'success');
    }
    return;
  }
  const cd = Math.max(0, Math.ceil((s.cooldownFin - now) / 1000));
  const rem = Math.max(0, s.autoDeployFin - now);
  if (q('#twDockPub')) q('#twDockPub').disabled = cd > 0;
  if (q('#twDockPubTxt')) q('#twDockPubTxt').textContent = cd > 0 ? `Publicar Web (${cd}s)` : 'Publicar Web Ahora';
  if (q('#twDockTimer')) q('#twDockTimer').textContent = `${fmtMinSeg(rem)} min`;
  if (q('#twDockPillLbl')) q('#twDockPillLbl').textContent = s.estado === 'pausado' ? 'Pausa' : 'SEO';
  if (q('#twDockPillTime')) q('#twDockPillTime').textContent = fmtMinSeg(rem);
  if (s.estado === 'pendiente' && rem <= 0) ejecutarDeploy('auto');
}

function iniciarTicker() {
  clearInterval(_timer);
  const s = getState(), dock = asegurarDockDOM();
  if (!s || !dock) return;
  dock.classList.toggle('is-mini', Boolean(s.colapsado));
  renderSeo(s);
  pintarTick();
  _timer = setInterval(pintarTick, 1000);
}

export function activarSmartDock({ motivo = 'negocio' } = {}) {
  if (typeof window === 'undefined' || esLocal()) return;
  const prev = getState();
  if (prev?.estado === 'publicando') return;
  const now = Date.now();
  setState({ estado: prev?.estado === 'pausado' ? 'pausado' : 'pendiente', motivo, cooldownFin: now + COOLDOWN_MS, autoDeployFin: now + AUTO_DEPLOY_MS, colapsado: Boolean(prev?.colapsado) });
  iniciarTicker();
}

export function cancelarDeploy() {
  const eraListo = getState()?.estado === 'listo';
  clearInterval(_timer); _timer = null; _desplegando = false;
  clearState();
  document.getElementById('twDeployDock')?.remove();
  if (!eraListo) Notificacion('Rebuild SEO cancelado. Tus cambios siguen activos en D1.', 'info');
}

export async function ejecutarDeploy(origen = 'manual') {
  if (typeof window === 'undefined' || _desplegando || esLocal()) return;
  _desplegando = true;
  try {
    const headers = await obtenerHeadersGestor(true);
    if (!headers) throw new Error('Sesión expirada');
    const res = await fetch('/api/gestor/redeploy', { method: 'POST', headers, body: '{}' });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out?.ok || out?.sinHook) {
      if (origen === 'manual') Notificacion(out?.error || 'Revisa DEPLOY_HOOK_URL en Cloudflare Runtime Variables.', 'warning', 4500);
      cancelarDeploy();
      return;
    }
    setState({ estado: 'publicando', inicioCompilacion: Date.now(), colapsado: false });
    iniciarTicker();
  } catch (err) {
    if (origen === 'manual') Notificacion(`No se pudo iniciar el deploy: ${err?.message || err}`, 'error');
  } finally {
    _desplegando = false;
  }
}

export const inicializarProgresoDeploy = () => { if (typeof window !== 'undefined' && !esLocal() && getState()) iniciarTicker(); };

function emitirVistaCero({ modulo, storageKey, evento, paraCache, redeploy }) {
  try {
    if (storageKey) {
      savels(storageKey, paraCache);
      if (modulo === 'productos' || modulo === 'servicios') savels('wi_servicios', paraCache);
      if (modulo === 'servicios-ajustes') {
        const neg = getls('wi_negocio');
        if (neg && typeof neg === 'object') savels('wi_negocio', { ...neg, serviciosAjustes: paraCache });
      }
    }
    limpiarThrottlesSync();
    savels('wi_force_fresh_boot', 1, 0.05);
    if (typeof window !== 'undefined' && evento) window.dispatchEvent(new CustomEvent(evento, { detail: paraCache }));
    if (redeploy) activarSmartDock({ motivo: modulo });
  } catch {}
}

export async function actualizarCentral({
  modulo = 'negocio', coleccion = 'negocio', docId = 'principal', storageKey = 'wi_negocio',
  evento = 'wi:negocio-actualizado', datos = {}, items = undefined, listaStorage = undefined,
  redeploy = undefined, mensajeExito = '¡Guardado! Activo en vivo (0ms).', forzarWrite = false,
  enSegundoPlano = false, onSync = null
} = {}) {
  if (!forzarWrite && !items) {
    try {
      const prev = getls(storageKey);
      const hit = Array.isArray(prev) && listaStorage !== undefined ? prev.find((x) => x && (x.id === docId || x.slug === docId)) : prev;
      if (hit && JSON.stringify(hit) === JSON.stringify(datos)) {
        Notificacion('No hay cambios nuevos para guardar.', 'info', 2000);
        return { ok: true, modificado: false, datos };
      }
    } catch {}
  }

  const recurso = RECURSO_MAP[coleccion] || RECURSO_MAP[modulo] || 'negocio';
  const paraCache = listaStorage !== undefined ? listaStorage : (items || datos);
  emitirVistaCero({ modulo, storageKey, evento, paraCache, redeploy: redeploy ?? RECURSOS_SEO.has(recurso) });

  const sincronizarRemoto = async () => {
    try {
      const headers = await obtenerHeadersGestor(true);
      if (!headers) throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
      const payloadEnvio = Array.isArray(items) ? { items } : { datos: { ...datos, id: datos?.id || docId } };

      const res = await fetch(`/api/gestor/${recurso}`, { method: 'POST', headers, body: JSON.stringify(payloadEnvio) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out?.ok) throw new Error(out?.error || `Error D1 (${res.status})`);
      const datoFinal = out.datos || datos;
      try { onSync?.(datoFinal); } catch {}
      if (mensajeExito) Notificacion(mensajeExito, 'success', 2200);
      return { ok: true, modificado: true, datos: datoFinal };
    } catch (err) {
      Notificacion(`Activo local (0ms); error en D1: ${err?.message || err}`, 'warning', 4200);
      return { ok: false, error: err, datos };
    }
  };

  if (enSegundoPlano) {
    Notificacion('⚡ Actualizado al instante · guardando en D1...', 'info', 1400);
    void sincronizarRemoto();
    return { ok: true, modificado: true, optimista: true, datos };
  }

  return await sincronizarRemoto();
}

export async function eliminarCentral({
  modulo = 'servicios', coleccion = 'servicios', docId = '', storageKey = 'wi_servicios',
  evento = 'wi:servicios-actualizado', listaActualizada = [], listaStorage = undefined,
  redeploy = undefined, mensajeExito = 'Elemento eliminado con éxito'
} = {}) {
  if (!docId) return { ok: false, error: 'Sin docId' };
  const recurso = RECURSO_MAP[coleccion] || RECURSO_MAP[modulo] || 'servicios';
  const listaFinal = Array.isArray(listaActualizada) && listaActualizada.length ? listaActualizada : (listaStorage || []);
  emitirVistaCero({ modulo, storageKey, evento, paraCache: listaFinal, redeploy: redeploy ?? RECURSOS_SEO.has(recurso) });

  try {
    const headers = await obtenerHeadersGestor(true);
    if (!headers) throw new Error('Sesión expirada');
    const res = await fetch(`/api/gestor/${recurso}?id=${encodeURIComponent(docId)}`, { method: 'DELETE', headers });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out?.ok) throw new Error(out?.error || `Error D1 (${res.status})`);
    if (mensajeExito) Notificacion(mensajeExito, 'info', 2200);
    return { ok: true, modificado: true };
  } catch (err) {
    Notificacion(`Eliminado local; error D1: ${err?.message || err}`, 'warning', 3500);
    return { ok: false, error: err };
  }
}

export default { leerD1, actualizarCentral, eliminarCentral, activarSmartDock, cancelarDeploy, ejecutarDeploy, inicializarProgresoDeploy };
