// src/feature/blogs/blogPage.js
// 🎯 Controlador Único de Blogs: SSR helpers + Catálogo (/blog) + PostPage + Métricas D1 + Home (#blog)
// Reemplaza la lógica duplicada en PostPage.astro, BlogCatalog.astro, inicioInteractivo.js y modalimgs.js (19 KB)
import { getls, savels, wicopy, wiGaleria, wiInit, imgwii, hoySlash } from '@widev';
import { consultarBlogsFirestoreFresco, resolverTexto, datosNegocio, STORAGE_KEY_BLOGS } from '@/negocio.js';
import { initYtModal, cleanupYtModal } from './lib/modalyt.js';

export const STATS_MAP_KEY = 'wi_blog_stats_map';
export const LIKES_KEY = 'wi_liked_blogs';

let _scrollFn = null;
let _galeriaCtrl = null;
let _statsReq = null;
let _catalogListenerBound = false;
let _postPrepBound = false;

const esc = (v = '') =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function formatearMetrica(n = 0) {
  const num = Number(n) || 0;
  return num >= 1000 ? `${(num / 1000).toFixed(1).replace('.0', '')}k` : String(num);
}

export function renderBlogCard(post = {}, { modo = 'catalogo', idioma = 'es', labelLeer = 'Leer artículo', labelVistas = 'vistas', autorDefault = '' } = {}) {
  const slug = post.slug || post.id || '';
  const href = idioma === 'es' ? `/${slug}` : `/${idioma}/${slug}`;
  const titulo = resolverTexto(post.titulo, idioma);
  const desc = resolverTexto(post.descripcion, idioma);
  const cat = resolverTexto(post.categoria || 'General', idioma);
  const fecha = String(post.publicado || hoySlash(new Date(post.creado || Date.now()))).replace(/-/g, '/');
  const vistas = Number(post.vistas || 0);
  const likes = Number(post.likes || 0);
  const alt = post.metaSEO?.alt || titulo;
  const img = (modo === 'catalogo' ? (post.imagenTop || post.imagen) : (post.imagen || post.imagenTop)) || '/imgwii/consultorio-interior.webp';

  if (modo === 'inicio') {
    return `
      <article class="blog-card-item" data-blog-id="${esc(post.id || slug)}" data-blog-slug="${esc(slug)}">
        <div class="blog-image-box">
          <img src="${esc(img)}" alt="${esc(titulo)}" class="blog-img" width="400" height="250" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${imgwii.svg}';" />
        </div>
        <div class="blog-content-body">
          <span class="blog-badge-cat">${esc(cat)}</span>
          <h3 class="blog-title-h3" title="${esc(titulo)}">
            <a href="${esc(href)}" class="blog-card-item__link">${esc(titulo)}</a>
          </h3>
          <p class="blog-excerpt-para">${esc(desc)}</p>
          <div class="blog-footer-row">
            <span class="blog-date-col"><i class="fa-regular fa-calendar" aria-hidden="true"></i><span>${esc(fecha)}</span></span>
            <div class="blog-stats-cluster">
              <span class="blog-stat-item blog-stat-item--views" title="${vistas} ${esc(labelVistas)}"><i class="fa-regular fa-eye" aria-hidden="true"></i><span>${vistas}</span></span>
              <span class="blog-stat-item blog-stat-item--likes" title="${likes} me gusta"><i class="fa-regular fa-heart" aria-hidden="true"></i><span>${likes}</span></span>
            </div>
          </div>
        </div>
      </article>`;
  }

  return `
    <article class="bl_card" data-blog-id="${esc(post.id || slug)}" data-blog-slug="${esc(slug)}" data-cat="${esc(cat)}" data-titulo="${esc(titulo.toLowerCase())}" data-desc="${esc(desc.toLowerCase())}">
      <a href="${esc(href)}" class="bl_card_cover_link" title="${esc(titulo)}">
        <div class="bl_card_img_wrap">
          <img src="${esc(img)}" alt="${esc(alt)}" class="bl_card_img" loading="lazy" />
          <div class="bl_card_badges">
            <span class="bl_badge_cat"><i class="fa-solid fa-tag"></i> ${esc(cat)}</span>
            ${post.pin ? '<span class="bl_badge_pin" title="Artículo Destacado"><i class="fa-solid fa-thumbtack"></i></span>' : ''}
          </div>
        </div>
      </a>
      <div class="bl_card_body">
        <div class="bl_card_meta_top">
          <span><i class="fa-regular fa-calendar"></i> ${esc(fecha)}</span>
          <span><i class="fa-regular fa-clock"></i> ${esc(post.lecturaTM || '5 min')}</span>
          <span class="bl_meta_vistas" title="${vistas} vistas"><i class="fa-solid fa-eye"></i> ${formatearMetrica(vistas)}</span>
          <span class="bl_meta_likes" title="${likes} me gusta"><i class="fa-solid fa-heart"></i> ${formatearMetrica(likes)}</span>
        </div>
        <h2 class="bl_card_title"><a href="${esc(href)}" class="bl_title_link">${esc(titulo)}</a></h2>
        <p class="bl_card_desc">${esc(desc)}</p>
        <div class="bl_card_footer">
          <div class="bl_author_mini"><i class="fa-solid fa-user-doctor"></i> <span>${esc(post.autor || autorDefault || 'Autor')}</span></div>
          <a href="${esc(href)}" class="bl_btn_leer"><span>${esc(labelLeer)}</span> <i class="fa-solid fa-arrow-right"></i></a>
        </div>
      </div>
    </article>`;
}

export function aplicarStatsBlogs(statsMap = null) {
  if (typeof document === 'undefined') return;
  const map = statsMap || getls(STATS_MAP_KEY);
  if (!map || typeof map !== 'object') return;

  document.querySelectorAll('.bl_card[data-blog-id], .blog-card-item[data-blog-id]').forEach((card) => {
    const id = card.getAttribute('data-blog-id') || '';
    const slug = card.getAttribute('data-blog-slug') || '';
    const st = map[id] || map[slug];
    if (!st) return;

    if (card.classList.contains('bl_card')) {
      const vEl = card.querySelector('.bl_meta_vistas');
      const lEl = card.querySelector('.bl_meta_likes');
      if (vEl && st.vistas !== undefined) {
        vEl.title = `${st.vistas} vistas`;
        vEl.innerHTML = `<i class="fa-solid fa-eye"></i> ${formatearMetrica(st.vistas)}`;
      }
      if (lEl && st.likes !== undefined) {
        lEl.title = `${st.likes} me gusta`;
        lEl.innerHTML = `<i class="fa-solid fa-heart"></i> ${formatearMetrica(st.likes)}`;
      }
    } else {
      const vSpan = card.querySelector('.blog-stat-item--views span');
      const lSpan = card.querySelector('.blog-stat-item--likes span');
      if (vSpan && st.vistas !== undefined) vSpan.textContent = String(st.vistas);
      if (lSpan && st.likes !== undefined) lSpan.textContent = String(st.likes);
    }
  });
}

export function refrescarStatsBlogs() {
  if (typeof document === 'undefined') return;
  aplicarStatsBlogs();
  if (!_statsReq) {
    _statsReq = fetch('/api/public/blogs/stats', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.ok && res.stats) {
          savels(STATS_MAP_KEY, res.stats, 24);
          return res.stats;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => { _statsReq = null; });
  }
  return _statsReq.then((stats) => { if (stats) aplicarStatsBlogs(stats); });
}

export function hidratarBlogInicio(posts = null) {
  const sec = document.getElementById('blog');
  const grid = document.getElementById('blogInicioGrid');
  if (!sec || !grid) return;

  const lista = Array.isArray(posts) && posts.length ? posts : getls(STORAGE_KEY_BLOGS);
  if (!Array.isArray(lista) || !lista.length) return;

  const idioma = sec.getAttribute('data-idioma') || 'es';
  const labelVistas = sec.getAttribute('data-vistas-label') || 'vistas';
  const filtrados = lista
    .filter((b) => (b.lang === idioma || (!b.lang && idioma === 'es')) && b.activo !== false && b.estado !== 'borrador')
    .slice(0, 8);
  if (!filtrados.length) return;

  grid.innerHTML = filtrados.map((art) => renderBlogCard(art, { modo: 'inicio', idioma, labelVistas })).join('');
}

// ══════════════════════════════════════════════════════════════════════════════
// CATÁLOGO (/blog)
// ══════════════════════════════════════════════════════════════════════════════
export function initBlogCatalog() {
  const root = document.getElementById('blCatalogRoot');
  if (!root || root.dataset.catalogReady === '1') return;
  root.dataset.catalogReady = '1';

  const idioma = root.dataset.idioma || 'es';
  const labelLeer = root.dataset.leerMas || 'Leer artículo';
  const lblTodos = root.dataset.todos || 'Todos';
  const autorDefault = datosNegocio.especialista || datosNegocio.nombre || 'Autor';

  const searchInput = document.getElementById('blSearchInput');
  const searchClear = document.getElementById('blSearchClear');
  const emptyState = document.getElementById('blEmptyState');
  const btnReset = document.getElementById('blBtnReset');
  const catBox = document.getElementById('blCategoryPills');
  const grid = document.getElementById('blPostsGrid');

  let activeCat = 'all';
  let searchQuery = '';

  const filterPosts = () => {
    let visible = 0;
    grid?.querySelectorAll('.bl_card').forEach((card) => {
      const cat = card.getAttribute('data-cat') || '';
      const titulo = card.getAttribute('data-titulo') || '';
      const desc = card.getAttribute('data-desc') || '';
      const match = (activeCat === 'all' || cat.toLowerCase() === activeCat.toLowerCase())
        && (!searchQuery || titulo.includes(searchQuery) || desc.includes(searchQuery));
      card.style.display = match ? 'flex' : 'none';
      if (match) visible++;
    });
    if (emptyState) emptyState.style.display = visible === 0 ? 'block' : 'none';
  };

  const hidratar = (posts) => {
    if (!Array.isArray(posts) || !posts.length || !grid) return;
    const filtrados = posts.filter((p) => (p.lang === idioma || (!p.lang && idioma === 'es')) && p.activo !== false && p.estado !== 'borrador');

    if (catBox) {
      const cats = Array.from(new Set(filtrados.map((p) => p.categoria).filter(Boolean)));
      catBox.innerHTML = [
        `<button type="button" class="bl_cat_pill ${activeCat === 'all' ? 'active' : ''}" data-cat="all"><i class="fa-solid fa-layer-group"></i> <span>${esc(lblTodos)}</span> <span class="bl_cat_count">(${filtrados.length})</span></button>`,
        ...cats.map((c) => `<button type="button" class="bl_cat_pill ${activeCat === c ? 'active' : ''}" data-cat="${esc(c)}"><span>${esc(c)}</span> <span class="bl_cat_count">(${filtrados.filter((p) => p.categoria === c).length})</span></button>`)
      ].join('');
    }

    grid.innerHTML = filtrados.map((p) => renderBlogCard(p, { modo: 'catalogo', idioma, labelLeer, autorDefault })).join('');
    filterPosts();
    aplicarStatsBlogs();
  };

  catBox?.addEventListener('click', (e) => {
    const pill = e.target.closest('.bl_cat_pill');
    if (!pill) return;
    catBox.querySelectorAll('.bl_cat_pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    activeCat = pill.dataset.cat || 'all';
    filterPosts();
  });

  searchInput?.addEventListener('input', (e) => {
    searchQuery = (e.target?.value || '').trim().toLowerCase();
    if (searchClear) searchClear.style.display = searchQuery ? 'block' : 'none';
    filterPosts();
  });

  const resetFiltros = (clearCat = false) => {
    if (searchInput) searchInput.value = '';
    searchQuery = '';
    if (searchClear) searchClear.style.display = 'none';
    if (clearCat) {
      activeCat = 'all';
      catBox?.querySelectorAll('.bl_cat_pill').forEach((p) => p.classList.toggle('active', p.dataset.cat === 'all'));
    }
    filterPosts();
  };

  searchClear?.addEventListener('click', () => resetFiltros(false));
  btnReset?.addEventListener('click', () => resetFiltros(true));

  if (!_catalogListenerBound) {
    _catalogListenerBound = true;
    window.addEventListener('wi:blogs-actualizado', (e) => {
      if (Array.isArray(e.detail) && document.getElementById('blCatalogRoot')) {
        initBlogCatalog._hidratar?.(e.detail);
      }
    });
  }
  initBlogCatalog._hidratar = hidratar;

  const local = getls(STORAGE_KEY_BLOGS);
  if (Array.isArray(local) && local.length) hidratar(local);
  refrescarStatsBlogs();

  consultarBlogsFirestoreFresco().then((frescos) => {
    if (Array.isArray(frescos) && frescos.length) hidratar(frescos);
  }).catch(() => {});
}

// ══════════════════════════════════════════════════════════════════════════════
// ARTÍCULO (PostPage.astro)
// ══════════════════════════════════════════════════════════════════════════════
export function initBlogPost() {
  const postEl = document.querySelector('.po_wrap');
  if (!postEl || postEl.dataset.postReady === '1') return;
  postEl.dataset.postReady = '1';

  const { slug = '', id: postId = '', titulo = slug, lang: currentLang = 'es', langId = '', translationSlug = '', partnerLang = '' } = postEl.dataset;
  if (!slug) return;
  const postKey = postId || slug;

  // 1. Vincular enlace de idioma hermano en el header
  const setPartnerHref = (pLang, pSlug) => {
    if (!pLang || !pSlug) return;
    const href = pLang === 'es' ? `/${pSlug}` : `/${pLang}/${pSlug}`;
    document.querySelectorAll(`.header-pill-group [data-lang="${pLang}"]`).forEach((b) => b.setAttribute('href', href));
  };
  if (translationSlug && partnerLang) setPartnerHref(partnerLang, translationSlug);
  if (langId) {
    const local = getls(STORAGE_KEY_BLOGS);
    if (Array.isArray(local)) {
      const partner = local.find((b) => b.activo !== false && b.estado !== 'borrador' && b.lang !== currentLang && (b.langId === langId || b.id === langId || (postId && b.langId === postId)));
      if (partner?.slug || partner?.id) setPartnerHref(partner.lang || (currentLang === 'es' ? 'en' : 'es'), partner.slug || partner.id);
    }
  }

  // 2. Vistas libres + sincronización D1 en background
  let likeSeq = 0;
  const paintCounts = (vistas, likes = null) => {
    document.querySelectorAll('.po_vistas_count_text').forEach((el) => { el.textContent = String(vistas); });
    if (likes !== null) document.querySelectorAll('.po_likes_count_text').forEach((el) => { el.textContent = String(likes); });
  };

  const syncStatsCache = (vistas, likesVal = null) => {
    paintCounts(vistas, likesVal);
    const likesNow = likesVal ?? (parseInt(document.querySelector('.po_likes_count_text')?.textContent || '0', 10) || 0);
    const map = getls(STATS_MAP_KEY) || {};
    map[postKey] = { vistas, likes: likesNow };
    map[slug] = { vistas, likes: likesNow };
    savels(STATS_MAP_KEY, map, 24);

    const list = getls(STORAGE_KEY_BLOGS);
    if (Array.isArray(list)) {
      const item = list.find((b) => b.id === postKey || b.postId === postKey || b.slug === slug);
      if (item) {
        item.vistas = vistas;
        item.likes = likesNow;
        savels(STORAGE_KEY_BLOGS, list, 24);
        window.dispatchEvent(new CustomEvent('wi:blogs-actualizado', { detail: list }));
      }
    }
  };

  const cachedPrev = (getls(STATS_MAP_KEY) || {})[postKey] || (getls(STATS_MAP_KEY) || {})[slug];
  if (cachedPrev && typeof cachedPrev.vistas === 'number') {
    const curV = parseInt(document.querySelector('.po_vistas_count_text')?.textContent || '0', 10) || 0;
    const curL = parseInt(document.querySelector('.po_likes_count_text')?.textContent || '0', 10) || 0;
    paintCounts(Math.max(cachedPrev.vistas, curV), Math.max(Number(cachedPrev.likes || 0), curL));
  }
  const curVistas = parseInt(document.querySelector('.po_vistas_count_text')?.textContent || '0', 10) || 0;
  paintCounts(curVistas + 1);

  const seqView = likeSeq;
  fetch('/api/public/blogs/stats', {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: postKey, accion: 'vista', slug, lang: currentLang, titulo })
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((res) => {
      if (res?.ok && res.vistas !== undefined) {
        syncStatsCache(Number(res.vistas || 0), seqView === likeSeq ? Number(res.likes || 0) : null);
      }
    })
    .catch(() => {});

  // 3. Galería wiGaleria + YouTube Modal + Barra de Progreso
  _galeriaCtrl?.destroy();
  _galeriaCtrl = wiGaleria('.po_contenido img:not(.wi_no_zoom)', { altFallback: titulo });
  initYtModal();

  const progress = document.getElementById('po_progress');
  if (progress) {
    _scrollFn = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = total > 0 ? `${(window.scrollY / total) * 100}%` : '0%';
    };
    window.addEventListener('scroll', _scrollFn, { passive: true });
    _scrollFn();
  }

  // 4. Likes estilo TikTok (estado por navegador en localStorage + D1 atómico)
  const getLikedList = () => { const s = getls(LIKES_KEY); return Array.isArray(s) ? s : []; };
  const paintLikeState = (liked, anim = false) => {
    document.querySelectorAll('.po_like_sync').forEach((b) => {
      b.classList.toggle('active', liked);
      const ic = b.querySelector('i');
      if (ic) { ic.classList.toggle('fa-solid', liked); ic.classList.toggle('fa-regular', !liked); }
      if (anim && liked) {
        b.classList.remove('is-pop');
        void b.offsetWidth;
        b.classList.add('is-pop');
        setTimeout(() => b.classList.remove('is-pop'), 500);
      }
    });
  };

  paintLikeState(getLikedList().some((x) => x === postKey || x === slug), false);

  postEl.addEventListener('click', (e) => {
    const likeBtn = e.target.closest('.po_like_sync');
    if (likeBtn) {
      const list = getLikedList();
      const yaLiked = list.some((x) => x === postKey || x === slug);
      const diff = yaLiked ? -1 : 1;
      const mySeq = ++likeSeq;
      const nextList = yaLiked
        ? list.filter((x) => x !== postKey && x !== slug)
        : [...list.filter((x) => x !== postKey && x !== slug), postKey];

      savels(LIKES_KEY, nextList, false);
      paintLikeState(!yaLiked, !yaLiked);

      const curL = parseInt(document.querySelector('.po_likes_count_text')?.textContent || '0', 10) || 0;
      const nextCount = Math.max(0, curL + diff);
      const vNow = parseInt(document.querySelector('.po_vistas_count_text')?.textContent || '0', 10) || 0;
      syncStatsCache(vNow, nextCount);

      fetch('/api/public/blogs/stats', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: postKey, accion: diff > 0 ? 'like' : 'unlike', slug, lang: currentLang, titulo })
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.ok && res.likes !== undefined && mySeq === likeSeq) {
            syncStatsCache(Number(res.vistas || 0), Number(res.likes || 0));
          }
        })
        .catch(() => {});
      return;
    }

    const copyBtn = e.target.closest('.po_copy');
    if (copyBtn) {
      wicopy(window.location.href, copyBtn, currentLang === 'en' ? 'Link copied! 🔗' : '¡Enlace copiado! 🔗');
    }
  });

  // 5. Disqus live comment count
  if (window.DISQUSWIDGETS) {
    window.DISQUSWIDGETS.getCount({ reset: true });
  } else if (!document.querySelector('script[src*="disqus.com/count.js"]')) {
    const s = Object.assign(document.createElement('script'), { src: 'https://superwii.disqus.com/count.js', id: 'dsq-count-scr', async: true });
    document.head.appendChild(s);
  }
}

export function cleanupBlogPost() {
  if (_scrollFn) { window.removeEventListener('scroll', _scrollFn); _scrollFn = null; }
  _galeriaCtrl?.destroy();
  _galeriaCtrl = null;
  cleanupYtModal();
}

export const bootBlogCatalog = () => wiInit(initBlogCatalog);

export const bootBlogPost = () => {
  wiInit(initBlogPost);
  if (typeof document !== 'undefined' && !_postPrepBound) {
    _postPrepBound = true;
    document.addEventListener('astro:before-preparation', cleanupBlogPost);
  }
};
