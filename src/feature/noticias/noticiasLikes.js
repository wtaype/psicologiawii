// src/feature/noticias/noticiasLikes.js
// Controlador único de Likes estilo TikTok para Noticias (/noticias + Home #noticias)
import { getls, savels } from '@widev/storage.js';

export const NOTICIA_STATS_KEY = 'wi_noticia_stats_map';
export const NOTICIA_LIKES_KEY = 'wi_liked_noticias';

let _statsReq = null;
const _seqPorId = new Map();

export const getLikedNoticias = () => {
  const list = getls(NOTICIA_LIKES_KEY);
  return Array.isArray(list) ? list.map(String) : [];
};

const saveLikedNoticias = (ids = []) => {
  savels(NOTICIA_LIKES_KEY, [...new Set(ids.map(String))], 365 * 24);
};

export const isNoticiaLiked = (id) => Boolean(id) && getLikedNoticias().includes(String(id));

function actualizarCacheStat(id, likes) {
  const key = String(id || '').trim();
  if (!key) return;
  const map = getls(NOTICIA_STATS_KEY) || {};
  map[key] = { id: key, likes: Math.max(0, Number(likes || 0)) };
  savels(NOTICIA_STATS_KEY, map, 24);
}

/**
 * Sincroniza contador y estado activo (corazón rojo TikTok) en todos los botones [data-nt-like] visibles
 */
export function aplicarStatsNoticias(statsMap = null) {
  const map = statsMap || getls(NOTICIA_STATS_KEY) || {};
  const likedSet = new Set(getLikedNoticias());

  document.querySelectorAll('button.nt-like-btn[data-nt-like]').forEach((btn) => {
    const id = String(btn.getAttribute('data-nt-like') || '').trim();
    if (!id) return;

    const liked = likedSet.has(id);
    btn.classList.toggle('active', liked);
    btn.setAttribute('aria-pressed', liked ? 'true' : 'false');

    const countEl = btn.querySelector('.nt-like-count') || btn.querySelector('span');
    const st = map?.[id];
    if (countEl && st && typeof st.likes === 'number') {
      countEl.textContent = String(Math.max(0, st.likes));
    }
  });
}

/**
 * Aplica caché local en 0ms y refresca conteos reales desde D1 (/api/public/noticias/stats)
 */
export function refrescarStatsNoticias() {
  aplicarStatsNoticias();
  if (!_statsReq) {
    _statsReq = fetch('/api/public/noticias/stats', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.ok && res.stats && typeof res.stats === 'object') {
          savels(NOTICIA_STATS_KEY, res.stats, 24);
          return res.stats;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => { _statsReq = null; });
  }
  return _statsReq.then((stats) => { if (stats) aplicarStatsNoticias(stats); });
}

/**
 * Vincula delegación global única (0 fugas SPA) para alternar like/unlike en Noticias
 */
export function vincularLikesNoticias() {
  if (typeof window === 'undefined' || window.__wiNtLikesBound) return;
  window.__wiNtLikesBound = true;

  document.addEventListener('click', (e) => {
    const btn = e.target?.closest?.('button.nt-like-btn[data-nt-like]');
    if (!btn) return;

    const id = String(btn.getAttribute('data-nt-like') || '').trim();
    if (!id) return;
    const titulo = String(btn.getAttribute('data-nt-titulo') || '').trim();

    const likedList = getLikedNoticias();
    const yaLiked = likedList.includes(id);
    const nextLiked = !yaLiked;
    const nextList = nextLiked ? [...likedList, id] : likedList.filter((x) => x !== id);
    saveLikedNoticias(nextList);

    const countEl = btn.querySelector('.nt-like-count') || btn.querySelector('span');
    const prevCount = Math.max(0, parseInt(countEl?.textContent || '0', 10) || 0);
    const optimistic = Math.max(0, prevCount + (nextLiked ? 1 : -1));

    actualizarCacheStat(id, optimistic);
    aplicarStatsNoticias();

    // Animación TikTok pop + onda en todos los botones del mismo anuncio
    document.querySelectorAll(`button.nt-like-btn[data-nt-like="${CSS.escape(id)}"]`).forEach((b) => {
      b.classList.remove('is-pop');
      if (nextLiked) {
        void b.offsetWidth;
        b.classList.add('is-pop');
      }
    });
    if (nextLiked) {
      try { navigator.vibrate?.(14); } catch {}
    }

    const seq = (_seqPorId.get(id) || 0) + 1;
    _seqPorId.set(id, seq);

    fetch('/api/public/noticias/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ id, accion: nextLiked ? 'like' : 'unlike', titulo })
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (seq !== _seqPorId.get(id)) return;
        if (res?.ok && typeof res.likes === 'number') {
          actualizarCacheStat(id, res.likes);
          aplicarStatsNoticias();
        }
      })
      .catch(() => {});
  });
}
