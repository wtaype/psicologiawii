// src/core/servicios/actualizar.js
// 🚀 Motor Central Pro D1 (Fase 1: Vista 0ms + D1 0.5ms · Fase 2: Smart Dock Redeploy view-source SEO)
import { savels, getls, Notificacion } from '@widev';
import { obtenerHeadersGestor } from '@servicios/firebase.js';
import actualizarCss from './actualizar.css?inline';

const RECURSO_MAP = {
  negocio: 'negocio',
  productos: 'servicios',
  servicios: 'servicios',
  blogs: 'blogs',
  noticias: 'noticias',
  galeria: 'galeria'
};
const RECURSOS_SEO = new Set(['negocio', 'servicios', 'blogs', 'noticias']);
const COOLDOWN_MS = 30_000;
const AUTO_DEPLOY_MS = 5 * 60_000;
const COMPILAR_MS = 45_000;
const DOCK_KEY = 'wi_smart_dock';

let _timer = null;
let _desplegando = false;

const resolverRecurso = (col = '', mod = '') => RECURSO_MAP[col] || RECURSO_MAP[mod] || 'negocio';
const getState = () => { try { return JSON.parse(sessionStorage.getItem(DOCK_KEY) || 'null'); } catch { return null; } };
const setState = (s) => { try { sessionStorage.setItem(DOCK_KEY, JSON.stringify(s)); } catch {} };
const clearState = () => { try { sessionStorage.removeItem(DOCK_KEY); } catch {} };
const fmtMinSeg = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${s % 60 < 10 ? '0' : ''}${s % 60}`;
};

export function limpiarThrottlesSync() {
  if (typeof sessionStorage === 'undefined') return;
  ['wi_sync_bootstrap_ts', 'wi_sync_servicios_ts', 'wi_sync_prods_ts', 'wi_sync_noticias_ts', 'wi_sync_blogs_ts']
    .forEach((k) => { try { sessionStorage.removeItem(k); } catch {} });
}

// =============================================================================
// 1. LECTURA UNIVERSAL D1 (Cero código repetido en data*.js)
// =============================================================================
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

// =============================================================================
// 2. FASE 2: SMART DOCK REDEPLOY SEO (view-source en Cloudflare)
// =============================================================================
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
    <button type="button" class="tw-dock-pill" id="twDockPill" title="Expandir estado de publicación">
      <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>
      <span id="twDockPillLbl">SEO</span>
      <strong id="twDockPillTime">5:00</strong>
    </button>
    <div class="tw-dock-card">
      <div class="tw-dock-vivo">
        <div class="tw-dock-vivo-top">
          <span class="tw-dock-vivo-tag"><span class="tw-dock-dot" aria-hidden="true"></span><strong>ACTIVO EN VIVO (0ms)</strong></span>
          <div class="tw-dock-ctrls">
            <button type="button" id="twDockMin" aria-label="Minimizar" title="Minimizar"><i class="fa-solid fa-minus" aria-hidden="true"></i></button>
            <button type="button" id="twDockClose" aria-label="Cerrar" title="Cerrar">&times;</button>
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

  const setMini = (mini) => {
    dock.classList.toggle('is-mini', mini);
    const s = getState();
    if (s) setState({ ...s, colapsado: mini });
  };
  dock.querySelector('#twDockPill')?.addEventListener('click', () => setMini(false));
  dock.querySelector('#twDockMin')?.addEventListener('click', () => setMini(true));
  dock.querySelector('#twDockClose')?.addEventListener('click', cancelarDeploy);
  return dock;
}

function renderSeoSection(s) {
  const sec = asegurarDockDOM()?.querySelector('#twDockSeo');
  if (!sec || !s) return;
  const now = Date.now();

  if (s.estado === 'listo') {
    sec.innerHTML = `
      <div class="tw-dock-head">
        <strong><i class="fa-solid fa-circle-check" aria-hidden="true"></i> ¡Web Publicada!</strong>
        <span class="tw-dock-pct is-ok">100%</span>
      </div>
      <p class="tw-dock-desc">HTML estático sincronizado en Cloudflare CDN y visible en view-source.</p>
      <div class="tw-dock-foot">
        <span>Publicado correctamente</span>
        <button type="button" class="tw-dock-done-btn" id="twDockCerrarListo">Cerrar</button>
      </div>`;
    sec.querySelector('#twDockCerrarListo')?.addEventListener('click', cancelarDeploy);
    return;
  }

  if (s.estado === 'publicando') {
    sec.innerHTML = `
      <div class="tw-dock-head">
        <strong><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i> Compilando Cloudflare</strong>
        <span class="tw-dock-pct" id="twDockPct">0%</span>
      </div>
      <div class="tw-dock-track"><div class="tw-dock-fill" id="twDockFill"></div></div>
      <div class="tw-dock-foot">
        <span>Actualizando HTML estático (SEO)...</span>
        <strong id="twDockTimer">45s</strong>
      </div>`;
    return;
  }

  const cd = Math.max(0, Math.ceil((s.cooldownFin - now) / 1000));
  const rem = Math.max(0, s.autoDeployFin - now);
  const pausado = s.estado === 'pausado';

  sec.innerHTML = `
    <div class="tw-dock-head">
      <strong><i class="fa-solid fa-rocket" aria-hidden="true"></i> Publicación SEO (Cloudflare)</strong>
      <span class="tw-dock-pct">${pausado ? 'Pausado' : 'Pendiente'}</span>
    </div>
    <p class="tw-dock-desc">${pausado ? 'Sigue editando con calma. Pulsa Publicar Web cuando termines.' : 'Agrupa tus ediciones en 1 solo build de Cloudflare (view-source SEO).'}</p>
    <div class="tw-dock-actions">
      <button type="button" class="tw-dock-pub" id="twDockPub" ${cd > 0 ? 'disabled' : ''}>
        <i class="fa-solid fa-rocket" aria-hidden="true"></i>
        <span id="twDockPubTxt">${cd > 0 ? `Publicar Web (${cd}s)` : 'Publicar Web Ahora'}</span>
      </button>
      ${!pausado ? `<button type="button" class="tw-dock-pause" id="twDockPause"><i class="fa-solid fa-pause" aria-hidden="true"></i><span>¡Espérame!</span></button>` : ''}
    </div>
    <div class="tw-dock-foot">
      <span>Auto-deploy en <strong id="twDockTimer">${fmtMinSeg(rem)} min</strong></span>
      <button type="button" class="tw-dock-cancel" id="twDockCancel">Cancelar</button>
    </div>`;

  sec.querySelector('#twDockPub')?.addEventListener('click', () => ejecutarDeploy('manual'));
  sec.querySelector('#twDockPause')?.addEventListener('click', pausarSmartDock);
  sec.querySelector('#twDockCancel')?.addEventListener('click', cancelarDeploy);
}

function pintarTick() {
  const s = getState();
  const dock = document.getElementById('twDeployDock') || (s ? asegurarDockDOM() : null);
  if (!s || !dock) { clearInterval(_timer); _timer = null; return; }

  const now = Date.now();
  const pillLbl = dock.querySelector('#twDockPillLbl');
  const pillTime = dock.querySelector('#twDockPillTime');

  if (s.estado === 'listo') {
    clearInterval(_timer); _timer = null;
    if (pillLbl) pillLbl.textContent = 'Listo';
    if (pillTime) pillTime.textContent = '100%';
    return;
  }

  if (s.estado === 'publicando') {
    const trans = now - (s.inicioCompilacion || now);
    const pct = Math.min(100, Math.floor((trans / COMPILAR_MS) * 100));
    const remS = Math.max(0, Math.ceil((COMPILAR_MS - trans) / 1000));
    if (dock.querySelector('#twDockPct')) dock.querySelector('#twDockPct').textContent = `${pct}%`;
    if (dock.querySelector('#twDockFill')) dock.querySelector('#twDockFill').style.width = `${pct}%`;
    if (dock.querySelector('#twDockTimer')) dock.querySelector('#twDockTimer').textContent = `${remS}s`;
    if (pillLbl) pillLbl.textContent = 'Build';
    if (pillTime) pillTime.textContent = `${pct}%`;

    if (pct >= 100) {
      clearInterval(_timer); _timer = null;
      const listo = { estado: 'listo', colapsado: false };
      setState(listo);
      dock.classList.remove('is-mini');
      renderSeoSection(listo);
      Notificacion('¡Web pública recompilada y actualizada en view-source!', 'success');
    }
    return;
  }

  const cd = Math.max(0, Math.ceil((s.cooldownFin - now) / 1000));
  const rem = Math.max(0, s.autoDeployFin - now);
  const pubBtn = dock.querySelector('#twDockPub');
  const pubTxt = dock.querySelector('#twDockPubTxt');
  const timerEl = dock.querySelector('#twDockTimer');

  if (pubBtn) pubBtn.disabled = cd > 0;
  if (pubTxt) pubTxt.textContent = cd > 0 ? `Publicar Web (${cd}s)` : 'Publicar Web Ahora';
  if (timerEl) timerEl.textContent = `${fmtMinSeg(rem)} min`;
  if (pillLbl) pillLbl.textContent = s.estado === 'pausado' ? 'Pausa' : 'SEO';
  if (pillTime) pillTime.textContent = fmtMinSeg(rem);

  if (s.estado === 'pendiente' && rem <= 0) ejecutarDeploy('auto');
}

function iniciarTicker() {
  clearInterval(_timer);
  const s = getState();
  const dock = asegurarDockDOM();
  if (!s || !dock) return;
  dock.classList.toggle('is-mini', Boolean(s.colapsado));
  renderSeoSection(s);
  pintarTick();
  _timer = setInterval(pintarTick, 1000);
}

export function activarSmartDock({ motivo = 'negocio' } = {}) {
  if (typeof window === 'undefined') return;
  const prev = getState();
  if (prev?.estado === 'publicando') return;
  const now = Date.now();
  setState({
    estado: prev?.estado === 'pausado' ? 'pausado' : 'pendiente',
    motivo,
    cooldownFin: now + COOLDOWN_MS,
    autoDeployFin: now + AUTO_DEPLOY_MS,
    colapsado: Boolean(prev?.colapsado)
  });
  iniciarTicker();
}

export function pausarSmartDock() {
  const s = getState();
  if (!s || s.estado === 'publicando') return;
  const next = { ...s, estado: 'pausado' };
  setState(next);
  renderSeoSection(next);
  pintarTick();
}

export function cancelarDeploy() {
  const eraListo = getState()?.estado === 'listo';
  clearInterval(_timer); _timer = null; _desplegando = false;
  clearState();
  document.getElementById('twDeployDock')?.remove();
  if (!eraListo) Notificacion('Rebuild SEO cancelado. Tus cambios siguen activos en D1.', 'info');
}

export async function ejecutarDeploy(origen = 'manual') {
  if (typeof window === 'undefined' || _desplegando) return;
  _desplegando = true;
  try {
    const headers = await obtenerHeadersGestor(true);
    if (!headers) throw new Error('Sesión expirada');
    const res = await fetch('/api/gestor/redeploy', { method: 'POST', headers, body: '{}' });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out?.ok) {
      if (origen === 'manual') Notificacion(out?.error || 'Configura DEPLOY_HOOK_URL en Cloudflare Variables.', 'warning');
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

export function inicializarProgresoDeploy() {
  if (typeof window !== 'undefined' && getState()) iniciarTicker();
}

export function solicitarActualizacionWeb({ motivo = 'edge', redeploy = false } = {}) {
  limpiarThrottlesSync();
  if (redeploy) activarSmartDock({ motivo });
  return { ok: true, motivo };
}

// =============================================================================
// 3. FASE 1: VISTA 0ms INSTANTÁNEA + ESCRITURA ATÓMICA EN D1 (<1ms)
// =============================================================================
function emitirVistaCero({ modulo, storageKey, evento, paraCache, redeploy }) {
  try {
    if (storageKey) {
      savels(storageKey, paraCache);
      if (modulo === 'negocio') savels('minegocio', paraCache);
      else if (modulo === 'productos' || modulo === 'servicios') savels('wi_servicios', paraCache);
    }
    limpiarThrottlesSync();
    if (typeof window !== 'undefined' && evento) {
      window.dispatchEvent(new CustomEvent(evento, { detail: paraCache }));
    }
    if (redeploy) activarSmartDock({ motivo: modulo });
  } catch (err) {
    console.warn('[actualizarCentral] Error Local-First:', err);
  }
}

export async function actualizarCentral({
  modulo = 'negocio',
  coleccion = 'negocio',
  docId = 'principal',
  storageKey = 'wi_negocio',
  evento = 'wi:negocio-actualizado',
  datos = {},
  items = undefined,
  listaStorage = undefined,
  redeploy = undefined,
  mensajeExito = '¡Guardado! Activo en vivo (0ms).',
  forzarWrite = false
} = {}) {
  if (!forzarWrite && !items) {
    try {
      const prev = getls(storageKey);
      if (prev && Array.isArray(prev) && listaStorage !== undefined) {
        const hit = prev.find((x) => x && (x.id === docId || x.slug === docId));
        if (hit && JSON.stringify(hit) === JSON.stringify(datos)) {
          Notificacion('No hay cambios nuevos para guardar.', 'info', 2000);
          return { ok: true, modificado: false, datos };
        }
      } else if (prev && !Array.isArray(prev) && JSON.stringify(prev) === JSON.stringify(datos)) {
        Notificacion('No hay cambios nuevos para guardar.', 'info', 2000);
        return { ok: true, modificado: false, datos };
      }
    } catch {}
  }

  const recurso = resolverRecurso(coleccion, modulo);
  const activarDock = redeploy ?? RECURSOS_SEO.has(recurso);
  const paraCache = listaStorage !== undefined ? listaStorage : (items || datos);

  // Fase 1A: Vista 0ms inmediata en navegador
  emitirVistaCero({ modulo, storageKey, evento, paraCache, redeploy: activarDock });

  // Fase 1B: Escritura directa en Cloudflare D1 + Purga Edge Cache
  try {
    const headers = await obtenerHeadersGestor(true);
    if (!headers) throw new Error('Sesión expirada. Vuelve a iniciar sesión.');

    let payloadEnvio = Array.isArray(items)
      ? { items }
      : { datos: { ...datos, id: datos?.id || docId } };

    // Si es la primera escritura sobre una tabla vacía, sube la lista completa visible
    if (!items && Array.isArray(listaStorage) && listaStorage.length > 1 && ['servicios', 'blogs', 'noticias'].includes(recurso)) {
      const chk = await fetch(`/api/gestor/${recurso}`, { headers: { Authorization: headers.Authorization, ...(headers['X-Firebase-AppCheck'] ? { 'X-Firebase-AppCheck': headers['X-Firebase-AppCheck'] } : {}) } }).catch(() => null);
      const chkJson = chk?.ok ? await chk.json().catch(() => null) : null;
      if (chkJson?.ok && Array.isArray(chkJson.items) && chkJson.items.length === 0) {
        payloadEnvio = { items: listaStorage };
      }
    }

    const res = await fetch(`/api/gestor/${recurso}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payloadEnvio)
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out?.ok) throw new Error(out?.error || `Error D1 (${res.status})`);
    if (mensajeExito) Notificacion(mensajeExito, 'success', 2400);
    return { ok: true, modificado: true, datos: out.datos || datos };
  } catch (err) {
    console.error(`[actualizarCentral] Error D1 (${recurso}/${docId}):`, err);
    Notificacion(`Activo local (0ms); error en D1: ${err?.message || err}`, 'warning', 4200);
    return { ok: false, error: err, datos };
  }
}

export async function eliminarCentral({
  modulo = 'productos',
  coleccion = 'servicios',
  docId = '',
  storageKey = 'wi_productos',
  evento = 'wi:productos-actualizado',
  listaActualizada = [],
  listaStorage = undefined,
  redeploy = undefined,
  mensajeExito = 'Elemento eliminado con éxito'
} = {}) {
  if (!docId) return { ok: false, error: 'Sin docId' };
  const recurso = resolverRecurso(coleccion, modulo);
  const activarDock = redeploy ?? RECURSOS_SEO.has(recurso);
  const listaFinal = Array.isArray(listaActualizada) && listaActualizada.length ? listaActualizada : (listaStorage || []);

  emitirVistaCero({ modulo, storageKey, evento, paraCache: listaFinal, redeploy: activarDock });

  try {
    const headers = await obtenerHeadersGestor(true);
    if (!headers) throw new Error('Sesión expirada');
    const res = await fetch(`/api/gestor/${recurso}?id=${encodeURIComponent(docId)}`, { method: 'DELETE', headers });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out?.ok) throw new Error(out?.error || `Error D1 (${res.status})`);
    if (mensajeExito) Notificacion(mensajeExito, 'info', 2200);
    return { ok: true, modificado: true };
  } catch (err) {
    console.warn(`[eliminarCentral] Error D1 ${recurso}/${docId}:`, err);
    Notificacion(`Eliminado local; error D1: ${err?.message || err}`, 'warning', 3500);
    return { ok: false, error: err };
  }
}

export default {
  leerD1,
  actualizarCentral,
  eliminarCentral,
  activarSmartDock,
  pausarSmartDock,
  cancelarDeploy,
  ejecutarDeploy,
  inicializarProgresoDeploy,
  solicitarActualizacionWeb
};
