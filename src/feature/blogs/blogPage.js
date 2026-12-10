// src/feature/blogs/blogPage.js
// Controlador Único de Blogs: SSR helpers + Catálogo (/blog) + PostPage + Home (#blog)
import { getls } from '@widev/storage.js';
import { wicopy } from '@widev/copy.js';
import { wiGaleria } from '@widev/galeria.js';
import { wiInit } from '@widev/wiinit.js';
import { imgwii } from '@widev/imgwii.js';
import { hoySlash } from '@widev/fecha.js';
import { consultarBlogsFirestoreFresco, resolverTexto, datosNegocio, STORAGE_KEY_BLOGS } from '@/negocio.js';
import { initYtModal, cleanupYtModal } from './lib/modalyt.js';
import { formatearMetrica, aplicarStatsBlogs, refrescarStatsBlogs } from '@servicios/metricas.js';

export { formatearMetrica, aplicarStatsBlogs, refrescarStatsBlogs };

let _scrollFn = null;
let _galeriaCtrl = null;
let _catalogListenerBound = false;
let _postPrepBound = false;

const esc = (v = '') =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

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
              <span class="blog-stat-item blog-stat-item--likes" title="${likes} me gusta"><i class="fa-solid fa-heart" aria-hidden="true"></i><span>${likes}</span></span>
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

export function hidratarBlogInicio(posts = null) {
  const sec = document.getElementById('blog');
  const grid = document.getElementById('blogInicioGrid');
  if (!sec || !grid) return;

  const lista = Array.isArray(posts) && posts.length ? posts : getls(STORAGE_KEY_BLOGS);
  if (!Array.isArray(lista) || !lista.length) return;

  const idioma = sec.getAttribute('data-idioma') || 'es';
  const labelVistas = sec.getAttribute('data-vistas-label') || 'vistas';
  const filtrados = lista
    .filter((b) => (b.lang === idioma || (!b.lang && idioma === 'es')) && b.estado === 'publicado')
    .slice(0, 8);
  if (!filtrados.length) return;

  grid.innerHTML = filtrados.map((art) => renderBlogCard(art, { modo: 'inicio', idioma, labelVistas })).join('');
  aplicarStatsBlogs();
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
    const filtrados = posts.filter((p) => (p.lang === idioma || (!p.lang && idioma === 'es')) && p.estado === 'publicado');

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
      const partner = local.find((b) => b.estado === 'publicado' && b.lang !== currentLang && (b.langId === langId || b.id === langId || (postId && b.langId === postId)));
      if (partner?.slug || partner?.id) setPartnerHref(partner.lang || (currentLang === 'es' ? 'en' : 'es'), partner.slug || partner.id);
    }
  }

  // 2. Galería wiGaleria + YouTube Modal + Barra de Progreso (métricas las maneja metricas.js desde principal.js)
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

  // 4. Copiar enlace del artículo
  postEl.addEventListener('click', (e) => {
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
