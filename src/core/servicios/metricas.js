// src/core/servicios/metricas.js
// 🎯 Motor único, compacto y escalable de métricas D1 (vistas + likes estilo TikTok)
import { getls, savels } from '@widev/storage.js';

// ══════════════════════════════════════════════════════════════════════════════
// 1. NÚCLEO COMPARTIDO (Blogs, Noticias y futuras tablas con likes/vistas)
// ══════════════════════════════════════════════════════════════════════════════
const KEYS = {
  blogs: { stats: 'wi_blog_stats_map', likes: 'wi_liked_blogs', cache: 'wi_blogs_data_v9' },
  noticias: { stats: 'wi_noticia_stats_map', likes: 'wi_liked_noticias' }
};

const _reqs = new Map();
const _seqs = new Map();
const _visitados = new WeakSet(); // Evita doble conteo si eval inicial + astro:page-load corren sobre el mismo DOM

const readArr = (k) => {
  const v = getls(k);
  return Array.isArray(v) ? v.map(String) : [];
};

// keepalive + no-store garantiza envío al cambiar de ruta o navegador móvil y evita respuestas cacheadas
const api = (url, body = null) =>
  fetch(url, {
    method: body ? 'POST' : 'GET',
    ...(body ? { keepalive: true, body: JSON.stringify(body) } : {}),
    cache: 'no-store',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }
  })
    .then((r) => (r.ok ? r.json().catch(() => null) : null))
    .catch(() => null);

/** Formatea contadores grandes para catálogos (ej. 1200 -> 1.2k) */
export const formatearMetrica = (n = 0) => {
  const num = Number(n) || 0;
  return num >= 1000 ? `${(num / 1000).toFixed(1).replace('.0', '')}k` : String(num);
};

function guardarStat(recurso, claves = [], stat = {}) {
  const cfg = KEYS[recurso];
  if (!cfg) return;
  const map = getls(cfg.stats) || {};
  claves.filter(Boolean).forEach((k) => { map[k] = { ...(map[k] || {}), ...stat }; });
  savels(cfg.stats, map, 24);

  if (recurso === 'blogs' && cfg.cache) {
    const list = getls(cfg.cache);
    if (Array.isArray(list)) {
      const hit = list.find((b) => b && (claves.includes(b.id) || claves.includes(b.postId) || claves.includes(b.slug)));
      if (hit) {
        if (stat.vistas !== undefined) hit.vistas = stat.vistas;
        if (stat.likes !== undefined) hit.likes = stat.likes;
        savels(cfg.cache, list, 24);
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('wi:blogs-actualizado', { detail: list }));
      }
    }
  }
}

function refrescarRecurso(recurso, aplicarFn, force = false) {
  if (typeof document === 'undefined') return Promise.resolve(null);
  aplicarFn();

  // Deduplica ráfagas de principal.js + hidratadores en la misma carga salvo BFcache (force)
  if (!force && Date.now() - (_reqs.get(`${recurso}:ts`) || 0) < 1500) return Promise.resolve(null);
  if (!_reqs.has(recurso) || force) {
    const req = api(`/api/public/${recurso}/stats`)
      .then((res) => {
        if (res?.ok && res.stats && typeof res.stats === 'object') {
          _reqs.set(`${recurso}:ts`, Date.now());
          savels(KEYS[recurso].stats, res.stats, 24);
          return res.stats;
        }
        return null;
      })
      .finally(() => { if (_reqs.get(recurso) === req) _reqs.delete(recurso); });
    _reqs.set(recurso, req);
  }
  return _reqs.get(recurso).then((stats) => { if (stats) aplicarFn(stats); return stats; });
}

const animarPop = (selector, on) => {
  if (!on) return;
  document.querySelectorAll(selector).forEach((b) => {
    b.classList.remove('is-pop');
    void b.offsetWidth;
    b.classList.add('is-pop');
    setTimeout(() => b.classList.remove('is-pop'), 500);
  });
  try { navigator.vibrate?.(14); } catch {}
};

function toggleLike({ recurso, id, alias = '', payload = {}, curLikes = 0, popSel = '', onPaint }) {
  const cfg = KEYS[recurso];
  const list = readArr(cfg.likes);
  const keysMatch = (x) => x === id || (alias && x === alias);
  const nextLiked = !list.some(keysMatch);
  const seqKey = `${recurso}:${id}`;
  const seq = (_seqs.get(seqKey) || 0) + 1; // Evita que respuestas tardías pisen toques rápidos seguidos
  _seqs.set(seqKey, seq);

  const nextList = nextLiked ? [...list.filter((x) => !keysMatch(x)), id] : list.filter((x) => !keysMatch(x));
  savels(cfg.likes, nextList, false);

  const optimistic = Math.max(0, curLikes + (nextLiked ? 1 : -1));
  onPaint(nextLiked, optimistic, null);
  animarPop(popSel, nextLiked);

  api(`/api/public/${recurso}/stats`, { id, accion: nextLiked ? 'like' : 'unlike', ...payload }).then((res) => {
    if (!res?.ok || res.likes === undefined || seq !== _seqs.get(seqKey)) return;
    onPaint(nextLiked, Math.max(0, Number(res.likes)), res.vistas !== undefined ? Number(res.vistas) : null);
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// 2. NOTICIAS (/noticias + Home #noticias)
// ══════════════════════════════════════════════════════════════════════════════
/** Sincroniza estado activo y contador en todos los botones .nt-like-btn visibles */
export function aplicarStatsNoticias(statsMap = null) {
  if (typeof document === 'undefined') return;
  const map = statsMap || getls(KEYS.noticias.stats) || {};
  const likedSet = new Set(readArr(KEYS.noticias.likes));

  document.querySelectorAll('button.nt-like-btn[data-nt-like]').forEach((btn) => {
    const id = String(btn.getAttribute('data-nt-like') || '').trim();
    if (!id) return;
    const liked = likedSet.has(id);
    btn.classList.toggle('active', liked);
    btn.setAttribute('aria-pressed', String(liked));
    const el = btn.querySelector('.nt-like-count, span');
    if (el && typeof map?.[id]?.likes === 'number') el.textContent = String(Math.max(0, map[id].likes));
  });
}

/** Aplica caché local en 0ms y sincroniza likes vivos de Noticias desde D1 */
export const refrescarStatsNoticias = (force = false) => refrescarRecurso('noticias', aplicarStatsNoticias, force);

// ══════════════════════════════════════════════════════════════════════════════
// 3. BLOGS (Home #blog + Catálogo /blog + Artículo PostPage + Sidebar)
// ══════════════════════════════════════════════════════════════════════════════
/** Sincroniza vistas y likes reales en Home (#blog), /blog y PostSidebar */
export function aplicarStatsBlogs(statsMap = null) {
  if (typeof document === 'undefined') return;
  const map = statsMap || getls(KEYS.blogs.stats);
  if (!map || typeof map !== 'object') return;

  document.querySelectorAll('.bl_card[data-blog-id], .blog-card-item[data-blog-id], .po_rel_card[data-blog-id]').forEach((card) => {
    const st = map[card.getAttribute('data-blog-id') || ''] || map[card.getAttribute('data-blog-slug') || ''];
    if (!st) return;

    if (card.classList.contains('bl_card')) {
      const vEl = card.querySelector('.bl_meta_vistas');
      const lEl = card.querySelector('.bl_meta_likes');
      if (vEl && st.vistas !== undefined) { vEl.title = `${st.vistas} vistas`; vEl.innerHTML = `<i class="fa-solid fa-eye"></i> ${formatearMetrica(st.vistas)}`; }
      if (lEl && st.likes !== undefined) { lEl.title = `${st.likes} me gusta`; lEl.innerHTML = `<i class="fa-solid fa-heart"></i> ${formatearMetrica(st.likes)}`; }
    } else if (card.classList.contains('po_rel_card')) {
      const vEl = card.querySelector('.po_rel_vistas');
      const lEl = card.querySelector('.po_rel_likes');
      if (vEl && st.vistas !== undefined) vEl.textContent = String(st.vistas);
      if (lEl && st.likes !== undefined) lEl.textContent = String(st.likes);
    } else {
      const vEl = card.querySelector('.blog-stat-item--views span');
      const lEl = card.querySelector('.blog-stat-item--likes span');
      if (vEl && st.vistas !== undefined) vEl.textContent = String(st.vistas);
      if (lEl && st.likes !== undefined) lEl.textContent = String(st.likes);
    }
  });
}

/** Aplica caché local en 0ms y sincroniza métricas vivas de Blogs desde D1 */
export const refrescarStatsBlogs = (force = false) => refrescarRecurso('blogs', aplicarStatsBlogs, force);

const pintarPost = (vistas, likes = null, liked = null) => {
  if (vistas !== null) document.querySelectorAll('.po_vistas_count_text').forEach((el) => { el.textContent = String(vistas); });
  if (likes !== null) document.querySelectorAll('.po_likes_count_text').forEach((el) => { el.textContent = String(likes); });
  if (liked !== null) {
    document.querySelectorAll('.po_like_sync').forEach((b) => {
      b.classList.toggle('active', liked);
      b.setAttribute('aria-pressed', String(liked));
      const ic = b.querySelector('i');
      if (ic) { ic.classList.toggle('fa-solid', liked); ic.classList.toggle('fa-regular', !liked); }
    });
  }
};

/** Registra lectura libre (+1 vista) en el artículo visible y actualiza PostPage en vivo */
export function registrarVistaPostActual({ force = false } = {}) {
  if (typeof document === 'undefined') return;
  const postEl = document.querySelector('.po_wrap');
  if (!postEl) return;

  const { slug = '', id: postId = '', titulo = slug, lang = 'es' } = postEl.dataset;
  const postKey = postId || slug;
  if (!postKey) return;

  const liked = readArr(KEYS.blogs.likes).some((x) => x === postKey || (slug && x === slug));
  pintarPost(null, null, liked);

  if (force) _visitados.delete(postEl);
  if (_visitados.has(postEl)) return;
  _visitados.add(postEl);

  const cache = getls(KEYS.blogs.stats) || {};
  const prev = cache[postKey] || cache[slug];
  const curV = parseInt(document.querySelector('.po_vistas_count_text')?.textContent || '0', 10) || 0;
  const curL = parseInt(document.querySelector('.po_likes_count_text')?.textContent || '0', 10) || 0;
  const baseV = prev && typeof prev.vistas === 'number' ? Math.max(prev.vistas, curV) : curV;
  const baseL = prev && typeof prev.likes === 'number' ? Math.max(prev.likes, curL) : curL;
  pintarPost(baseV + 1, baseL, liked);

  const seqKey = `blogs:${postKey}`;
  const seqView = _seqs.get(seqKey) || 0;
  api('/api/public/blogs/stats', { id: postKey, accion: 'vista', slug, lang, titulo }).then((res) => {
    if (!res?.ok || res.vistas === undefined) return;
    const vistas = Number(res.vistas || 0);
    const likes = seqView === (_seqs.get(seqKey) || 0) ? Number(res.likes || 0) : null;
    pintarPost(vistas, likes);
    guardarStat('blogs', [postKey, slug], { id: postKey, vistas, ...(likes !== null ? { likes } : {}) });
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// 4. DELEGACIÓN ÚNICA DE CLICS Y ARRANQUE GLOBAL (0ms · móvil y BFcache)
// ══════════════════════════════════════════════════════════════════════════════
function iniciarDelegacionClicks() {
  if (typeof window === 'undefined' || window.__wiMetricasBound) return;
  window.__wiMetricasBound = true;

  document.addEventListener('click', (e) => {
    // 1) Likes de Noticias (Home #noticias + /noticias)
    const ntBtn = e.target?.closest?.('button.nt-like-btn[data-nt-like]');
    if (ntBtn) {
      const id = String(ntBtn.getAttribute('data-nt-like') || '').trim();
      if (!id) return;
      const curLikes = parseInt(ntBtn.querySelector('.nt-like-count, span')?.textContent || '0', 10) || 0;
      toggleLike({
        recurso: 'noticias',
        id,
        payload: { titulo: String(ntBtn.getAttribute('data-nt-titulo') || '').trim() },
        curLikes,
        popSel: `button.nt-like-btn[data-nt-like="${CSS.escape(id)}"]`,
        onPaint: (_liked, likes) => {
          guardarStat('noticias', [id], { id, likes });
          aplicarStatsNoticias();
        }
      });
      return;
    }

    // 2) Likes de Blogs (PostPage: hero, meta y bloque compartir)
    const postEl = e.target?.closest?.('.po_like_sync')?.closest?.('.po_wrap');
    if (!postEl) return;
    const { slug = '', id: postId = '', titulo = slug, lang = 'es' } = postEl.dataset;
    const postKey = postId || slug;
    if (!postKey) return;

    const curLikes = parseInt(document.querySelector('.po_likes_count_text')?.textContent || '0', 10) || 0;
    const vNow = parseInt(document.querySelector('.po_vistas_count_text')?.textContent || '0', 10) || 0;
    toggleLike({
      recurso: 'blogs',
      id: postKey,
      alias: slug,
      payload: { slug, lang, titulo },
      curLikes,
      popSel: '.po_like_sync',
      onPaint: (liked, likes, vistasSrv) => {
        const vFinal = vistasSrv ?? vNow;
        pintarPost(vFinal, likes, liked);
        guardarStat('blogs', [postKey, slug], { id: postKey, vistas: vFinal, likes });
      }
    });
  });
}

/** Inicializa métricas al instante desde principal.js (sin esperar wiSmart) y en BFcache */
export function iniciarMetricas({ fromBfcache = false } = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  iniciarDelegacionClicks();

  if (!window.__wiMetricasBfcache) {
    window.__wiMetricasBfcache = true;
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) iniciarMetricas({ fromBfcache: true });
    });
  }

  if (document.querySelector('.po_wrap')) registrarVistaPostActual({ force: fromBfcache });
  if (document.getElementById('noticias') || document.querySelector('button.nt-like-btn[data-nt-like]')) refrescarStatsNoticias(fromBfcache);
  if (document.getElementById('blog') || document.getElementById('blPostsGrid') || document.querySelector('.po_rel_card[data-blog-id]')) {
    refrescarStatsBlogs(fromBfcache);
  }
}
