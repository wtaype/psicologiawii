// src/feature/inicio/lib/inicioInteractivo.js
// Módulo de Interactividad Smart Unificado (Diferido vía wiSmart, TBT = 0ms)
import { imgwii } from '@widev/imgwii.js';
import { getls, savels } from '@widev/storage.js';
import { resolverRutaIdioma } from '@idioma';

let _globalsBound = false;

const resolverTxt = (val, lang = 'es') => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  return val[lang] || val.es || val.en || '';
};

export function actualizarAuthUi(smileRaw = undefined) {
  let parsed = smileRaw;
  if (parsed === undefined) {
    try { parsed = JSON.parse(localStorage.getItem('wiSmile') || 'null'); } catch { parsed = null; }
  }
  if (parsed?.expiry && Date.now() > parsed.expiry) {
    try { localStorage.removeItem('wiSmile'); } catch {}
    parsed = null;
  }
  const u = parsed?.value || parsed;
  const valido = Boolean(u && (u.uid || u.nombre || u.usuario || u.email));
  document.documentElement.classList.toggle('wi-has-user', valido);

  const q = (id) => document.getElementById(id);
  const authBox = q('headerAuthContainer');
  const btnLogin = q('headerBtnLogin');
  const uContainer = q('headerUserContainer') || q('headerUserPerfil');
  const userDrop = q('headerUserDropdownMenu');
  const userBtn = q('headerUserBtn');
  const mLogin = q('mobBtnLogin');
  const mUser = q('mobUserLink');
  const btnCrearNoticia = q('noticiasBtnCrear');

  if (!valido) {
    authBox?.classList.remove('has-user');
    if (btnLogin) { btnLogin.classList.remove('is-hidden'); btnLogin.style.removeProperty('display'); }
    if (uContainer) uContainer.style.setProperty('display', 'none', 'important');
    userDrop?.classList.remove('active');
    userBtn?.classList.remove('open');
    if (mLogin) mLogin.style.display = '';
    if (mUser) mUser.style.display = 'none';
    btnCrearNoticia?.classList.remove('is-auth-visible');
    return;
  }

  const rol = (u.rol || 'cliente').toLowerCase();
  const esStaff = ['personal', 'gestor', 'admin', 'colaborador'].includes(rol);
  const langMatch = location.pathname.match(/^\/([a-z]{2})(\/|$)/);
  const prefixLang = (langMatch && langMatch[1] !== 'es') ? `/${langMatch[1]}` : '';
  const rutaFinal = `${prefixLang}${esStaff ? '/personal' : '/cliente'}`;
  const primerNombre = (u.nombre || u.usuario || 'Usuario').trim().split(' ')[0];
  const nombreCompleto = u.nombreCompleto || u.nombre || primerNombre;
  const rawFoto = u.avatar || u.foto || u.photoURL || '';
  const foto = (!rawFoto || String(rawFoto).includes('smile.webp') || String(rawFoto).includes('dicebear')) ? '/smile.avif' : rawFoto;
  const ini = (u.iniciales || nombreCompleto.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('') || 'U').toUpperCase();

  authBox?.classList.add('has-user');
  if (btnLogin) { btnLogin.classList.add('is-hidden'); btnLogin.style.setProperty('display', 'none', 'important'); }
  if (uContainer) { uContainer.style.removeProperty('display'); uContainer.style.display = 'inline-flex'; }
  if (q('headerUserNombre')) q('headerUserNombre').textContent = primerNombre;
  if (q('headerUserAvatar')) { q('headerUserAvatar').src = foto; q('headerUserAvatar').alt = primerNombre; }
  if (q('headerDropdownNombre')) q('headerDropdownNombre').textContent = nombreCompleto;
  if (q('headerDropdownEmail')) q('headerDropdownEmail').textContent = u.email || u.correo || 'Cuenta activa';
  if (q('headerDropdownLinkCuenta')) q('headerDropdownLinkCuenta').href = rutaFinal;
  if (q('headerDropdownTextCuenta')) q('headerDropdownTextCuenta').textContent = esStaff ? 'Consola de Gestión' : 'Mi Portal Paciente';
  if (q('headerDropdownLinkAccion')) q('headerDropdownLinkAccion').href = `${prefixLang}${esStaff ? '/personal/dashboard' : '/cliente'}`;
  if (q('headerDropdownTextAccion')) q('headerDropdownTextAccion').textContent = esStaff ? 'Citas & Agenda' : 'Mis Consultas';

  if (mLogin) mLogin.style.display = 'none';
  if (mUser) {
    mUser.style.display = 'inline-flex';
    mUser.href = rutaFinal;
    const img = q('mobUserAvatar');
    const iniEl = q('mobUserInitials');
    if (iniEl) { iniEl.textContent = ini; iniEl.style.display = 'none'; }
    if (img) {
      img.onerror = () => { img.style.display = 'none'; if (iniEl) iniEl.style.display = 'grid'; };
      img.style.display = 'block';
      img.src = foto;
      img.alt = primerNombre;
    }
  }
  btnCrearNoticia?.classList.add('is-auth-visible');
}

function initLanguageSwitcher() {
  document.querySelectorAll('.header-pill-group a[data-lang]').forEach((btn) => {
    if (btn.dataset.langBound === '1') return;
    btn.dataset.langBound = '1';
    btn.addEventListener('click', (e) => {
      const targetLang = btn.getAttribute('data-lang');
      if (!targetLang) return;

      const postEl = document.querySelector('.po_wrap');
      if (postEl) {
        e.preventDefault();
        const currentLang = postEl.getAttribute('data-lang') || 'es';
        if (targetLang === currentLang) return;

        const currentLangId = postEl.getAttribute('data-lang-id');
        const currentPostId = postEl.getAttribute('data-id');
        const tSlug = postEl.getAttribute('data-translation-slug');
        const partnerLang = postEl.getAttribute('data-partner-lang');

        let targetSlug = '';
        if (currentLangId || currentPostId) {
          try {
            const blogs = getls('wi_blogs_data_v9');
            if (Array.isArray(blogs)) {
              const partner = blogs.find((b) => b.activo !== false && b.estado !== 'borrador' && b.lang === targetLang &&
                ((currentLangId && (b.langId === currentLangId || b.id === currentLangId)) || (currentPostId && b.langId === currentPostId)));
              if (partner?.slug || partner?.id) targetSlug = partner.slug || partner.id;
            }
          } catch {}
        }
        if (!targetSlug && tSlug && partnerLang === targetLang) targetSlug = tSlug;
        if (!targetSlug) {
          const btnHref = btn.getAttribute('href');
          if (btnHref && btnHref !== '#' && btnHref !== '/' && btnHref !== '/en' && !btnHref.includes('/' + (postEl.getAttribute('data-slug') || ''))) {
            location.href = btnHref;
            return;
          }
        }
        location.href = targetSlug
          ? (targetLang === 'es' ? `/${targetSlug}` : `/${targetLang}/${targetSlug}`)
          : (targetLang === 'es' ? '/blog' : `/${targetLang}/blog`);
        return;
      }

      const explicitHref = btn.getAttribute('href');
      const hash = location.hash || '';
      if (explicitHref && explicitHref !== '#' && !explicitHref.startsWith('javascript:')) {
        e.preventDefault();
        location.href = explicitHref.includes('#') || !hash ? explicitHref : (explicitHref + hash);
        return;
      }
      e.preventDefault();
      location.href = resolverRutaIdioma(location.pathname, targetLang) + hash;
    });
  });
}

export function reconciliarServiciosUI(lista = null) {
  try {
    let prods = lista;
    if (!Array.isArray(prods) || !prods.length) {
      const local = getls('wi_servicios');
      prods = Array.isArray(local) ? local : [];
    }
    if (!prods.length) return;
    prods.forEach((p) => {
      const id = p.id || p.slug;
      const precioNum = Number(p.precioPEN ?? p.precio ?? 0);
      if (id && precioNum > 0) {
        document.querySelectorAll(`[data-price-id="${id}"]`).forEach((el) => { el.textContent = precioNum.toFixed(2); });
      }
    });
  } catch {}
}

export function hidratarNoticiasDOM(lista = null) {
  const sec = document.getElementById('noticias');
  if (!sec) return;
  try {
    if (!Array.isArray(lista) || !lista.length) {
      const local = getls('wi_noticias');
      lista = Array.isArray(local) ? local : [];
    }
    if (!Array.isArray(lista) || !lista.length) return;

    const idioma = sec.getAttribute('data-idioma') || 'es';
    const waNumGlobal = sec.getAttribute('data-wa-num') || '51960332958';
    const ul = sec.querySelector('.noticias-meta-feed__list');
    const counter = sec.querySelector('.noticias-meta-feed__counter');
    if (counter) counter.textContent = String(lista.length);
    if (!ul) return;

    ul.innerHTML = lista.map((ad, index) => {
      const isActivo = ad.activo !== false;
      const estadoTipo = ad.estadoTipo || (isActivo ? 'activo' : 'completado');
      const fechaTxt = resolverTxt(ad.fecha, idioma);
      const estadoTxt = resolverTxt(ad.estado, idioma);
      const tituloTxt = resolverTxt(ad.titulo, idioma);
      const descTxt = resolverTxt(ad.descripcion, idioma);
      const badgeTxt = resolverTxt(ad.badge, idioma);
      const wsTxt = resolverTxt(ad.wsMsg, idioma);

      return `
        <li>
          <div
            class="noticia-meta-item ${index === 0 ? 'is-selected' : ''}"
            role="button"
            tabindex="0"
            data-nt-id="${ad.id}"
            data-flyer="${ad.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'}"
            data-titulo="${tituloTxt}"
            data-desc="${descTxt}"
            data-badge="${badgeTxt}"
            data-fecha="${fechaTxt}"
            data-estado="${estadoTxt}"
            data-pin="${Boolean(ad.pin)}"
            data-ws-msg="${wsTxt}"
            data-wa-num="${waNumGlobal}"
          >
            <div class="noticia-meta-item__thumb-wrap">
              <img src="${ad.thumbImg || ad.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'}" alt="${tituloTxt}" class="noticia-meta-item__thumb" loading="lazy" />
              ${isActivo ? '<span class="noticia-meta-item__check-icon" aria-label="Activo"><i class="fa-solid fa-check" aria-hidden="true"></i></span>' : ''}
            </div>
            <div class="noticia-meta-item__content">
              <div class="noticia-meta-item__created">${fechaTxt}</div>
              <div class="noticia-meta-item__status noticia-meta-item__status--${estadoTipo}">${estadoTxt}</div>
              <div class="noticia-meta-item__badge"><i class="fa-solid fa-certificate" aria-hidden="true"></i><span>${badgeTxt}</span></div>
            </div>
            <div class="noticia-meta-item__action" aria-label="Ver noticia"><i class="fa-solid fa-ellipsis-vertical" aria-hidden="true"></i></div>
          </div>
        </li>`;
    }).join('');

    const destacado = lista.find((a) => a.activo !== false) || lista[0];
    if (destacado) {
      const q = (id) => document.getElementById(id);
      const img = q('showcase-img');
      const btnWa = q('showcase-btn-wa');
      if (img) img.src = destacado.flyerImg || '/imgwii/psicologa-sofia-consulta.webp';
      if (q('showcase-titulo')) q('showcase-titulo').textContent = resolverTxt(destacado.titulo, idioma);
      if (q('showcase-desc')) q('showcase-desc').textContent = resolverTxt(destacado.descripcion, idioma);
      if (q('showcase-badge')) q('showcase-badge').textContent = resolverTxt(destacado.badge, idioma);
      if (q('showcase-fecha')) q('showcase-fecha').textContent = resolverTxt(destacado.fecha, idioma);
      if (q('showcase-status-text')) q('showcase-status-text').textContent = resolverTxt(destacado.estado, idioma);
      if (q('showcase-vigencia')) q('showcase-vigencia').textContent = resolverTxt(destacado.fecha, idioma);
      if (btnWa) btnWa.href = `https://wa.me/${waNumGlobal}?text=${encodeURIComponent(resolverTxt(destacado.wsMsg, idioma))}`;
    }
  } catch {}
}

export function hidratarBlogGrid(posts = null) {
  const sec = document.getElementById('blog');
  const grid = document.getElementById('blogInicioGrid');
  if (!sec || !grid) return;
  try {
    if (!Array.isArray(posts) || !posts.length) {
      const local = getls('wi_blogs_data_v9');
      posts = Array.isArray(local) ? local : [];
    }
    if (!Array.isArray(posts) || !posts.length) return;

    const idioma = sec.getAttribute('data-idioma') || 'es';
    const vistasLabel = sec.getAttribute('data-vistas-label') || 'vistas';
    const filtrados = posts
      .filter((b) => (b.lang === idioma || (!b.lang && idioma === 'es')) && b.activo !== false && b.estado !== 'borrador')
      .slice(0, 8);
    if (!filtrados.length) return;

    grid.innerHTML = filtrados.map((art) => {
      const linkArticulo = (idioma && idioma !== 'es') ? `/${idioma}/${art.slug}` : `/${art.slug}`;
      const tituloTxt = resolverTxt(art.titulo, idioma);
      const descTxt = resolverTxt(art.descripcion, idioma);
      const catTxt = resolverTxt(art.categoria || 'General', idioma);
      const fechaTxt = art.publicado || '2026-10-26';
      const numVistas = art.vistas ?? 0;
      const numLikes = art.likes ?? 0;
      const img = art.imagen || art.imagenTop || '/imgwii/consultorio-interior.webp';

      return `
        <article class="blog-card-item" data-blog-id="${art.id || art.slug}" data-blog-slug="${art.slug || art.id}">
          <div class="blog-image-box">
            <img src="${img}" alt="${tituloTxt}" class="blog-img" width="400" height="250" loading="lazy" decoding="async" />
          </div>
          <div class="blog-content-body">
            <span class="blog-badge-cat">${catTxt}</span>
            <h3 class="blog-title-h3" title="${tituloTxt}">
              <a href="${linkArticulo}" class="blog-card-item__link">${tituloTxt}</a>
            </h3>
            <p class="blog-excerpt-para">${descTxt}</p>
            <div class="blog-footer-row">
              <span class="blog-date-col"><i class="fa-regular fa-calendar" aria-hidden="true"></i><span>${fechaTxt}</span></span>
              <div class="blog-stats-cluster">
                <span class="blog-stat-item blog-stat-item--views" title="${numVistas} ${vistasLabel}"><i class="fa-regular fa-eye" aria-hidden="true"></i><span>${numVistas}</span></span>
                <span class="blog-stat-item blog-stat-item--likes" title="${numLikes} me gusta"><i class="fa-regular fa-heart" aria-hidden="true"></i><span>${numLikes}</span></span>
              </div>
            </div>
          </div>
        </article>`;
    }).join('');
  } catch {}
}

function aplicarStatsBlogsHome(statsMap = null) {
  const sec = document.getElementById('blog');
  if (!sec) return;
  const map = statsMap || getls('wi_blog_stats_map');
  if (map && typeof map === 'object') {
    sec.querySelectorAll('.blog-card-item').forEach((card) => {
      const id = card.getAttribute('data-blog-id') || '';
      const slug = card.getAttribute('data-blog-slug') || '';
      const st = map[id] || map[slug];
      if (!st) return;
      const vSpan = card.querySelector('.blog-stat-item--views span');
      const lSpan = card.querySelector('.blog-stat-item--likes span');
      if (vSpan && st.vistas !== undefined) vSpan.textContent = String(st.vistas);
      if (lSpan && st.likes !== undefined) lSpan.textContent = String(st.likes);
    });
  }
}

function refrescarStatsBlogsHome() {
  if (!document.getElementById('blog')) return;
  aplicarStatsBlogsHome();
  fetch('/api/public/blogs/stats', { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((res) => {
      if (res?.ok && res.stats) {
        savels('wi_blog_stats_map', res.stats, 24);
        aplicarStatsBlogsHome(res.stats);
      }
    })
    .catch(() => {});
}

function refrescarVista() {
  imgwii.ver();
  actualizarAuthUi();
  initLanguageSwitcher();
  reconciliarServiciosUI();
  hidratarNoticiasDOM();
  hidratarBlogGrid();
  refrescarStatsBlogsHome();
}

export function initInicioInteractivo() {
  refrescarVista();
  if (_globalsBound) return;
  _globalsBound = true;

  window.sincronizarAuthHeader = () => actualizarAuthUi();
  window.addEventListener('wi-auth-cambio', () => actualizarAuthUi());
  window.addEventListener('wi:servicios-actualizado', (e) => reconciliarServiciosUI(e.detail));
  window.addEventListener('wi:noticias-actualizado', (e) => {
    if (Array.isArray(e.detail)) hidratarNoticiasDOM(e.detail);
  });
  window.addEventListener('wi:blogs-actualizado', (e) => {
    if (Array.isArray(e.detail)) hidratarBlogGrid(e.detail);
  });
  window.addEventListener('storage', (e) => {
    if (e.key === 'wiSmile') actualizarAuthUi();
    else if (e.key === 'wi_servicios') reconciliarServiciosUI();
    else if (e.key === 'wi_noticias') hidratarNoticiasDOM();
    else if (e.key === 'wi_blogs_data_v9') hidratarBlogGrid();
  });
  document.addEventListener('astro:page-load', refrescarVista);

  const syncIdle = () => {
    try {
      if (getls('wi_sync_bootstrap_ts')) return;
      fetch('/api/public/psicologiawii', { headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d?.ok) return;
          savels('wi_sync_bootstrap_ts', 1, 0.25);
          if (d.negocio && typeof d.negocio === 'object') {
            savels('wi_negocio', d.negocio, 24);
          }
          if (Array.isArray(d.servicios) && d.servicios.length) {
            savels('wi_servicios', d.servicios, 24);
            reconciliarServiciosUI(d.servicios);
          }
          if (Array.isArray(d.noticias) && d.noticias.length) {
            savels('wi_noticias', d.noticias, 24);
            hidratarNoticiasDOM(d.noticias);
          }
          if (Array.isArray(d.blogs) && d.blogs.length) {
            savels('wi_blogs_data_v9', d.blogs, 24);
            hidratarBlogGrid(d.blogs);
          }
        })
        .catch(() => {});
    } catch {}
  };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(syncIdle, { timeout: 3000 });
  else setTimeout(syncIdle, 1500);
}
