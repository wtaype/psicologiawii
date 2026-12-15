// src/feature/inicio/lib/inicioInteractivo.js
// Módulo de Interactividad Smart Unificado (Diferido vía wiSmart, TBT = 0ms)
import { imgwii } from '@widev/imgwii.js';
import { getls, savels, removels } from '@widev/storage.js';
import { resolverRutaIdioma } from '@idioma';
import { hidratarBlogInicio, refrescarStatsBlogs } from '../../blogs/blogPage.js';
import { aplicarStatsNoticias, refrescarStatsNoticias } from '@servicios/metricas.js';
export { hidratarBlogInicio as hidratarBlogGrid };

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
              const partner = blogs.find((b) => b.estado === 'publicado' && b.lang === targetLang &&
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

const partirTituloHero = (tit = '') => {
  const limpio = String(tit || '').trim();
  if (!limpio) return null;
  if (limpio.includes('ansiedad te sobrepasan?')) {
    const [base] = limpio.split('ansiedad te sobrepasan?');
    return { base, resaltado: 'ansiedad te sobrepasan?' };
  }
  const palabras = limpio.split(/\s+/);
  if (palabras.length <= 3) return { base: limpio, resaltado: '' };
  const corte = Math.max(1, palabras.length - 3);
  return { base: `${palabras.slice(0, corte).join(' ')} `, resaltado: palabras.slice(corte).join(' ') };
};

export function reconciliarNegocioUI(datos = null) {
  try {
    const neg = datos && typeof datos === 'object' ? datos : getls('wi_negocio');
    if (!neg || typeof neg !== 'object') return;
    const lang = document.documentElement.lang?.slice(0, 2) || 'es';
    const root = document.getElementById('wimain') || document.body;

    const titHero = resolverTxt(neg.hero?.titulo, lang);
    const subHero = resolverTxt(neg.hero?.subtitulo, lang);
    const badgeHero = resolverTxt(neg.hero?.badge, lang);
    const drvTit = resolverTxt(neg.hero?.driverTitulo, lang);
    const drvDesc = resolverTxt(neg.hero?.driverDesc, lang);
    const dir = neg.ubicacion?.direccion || '';
    const tel = neg.contacto?.celular || neg.contacto?.telefono || '';
    const telLimpio = String(tel).replace(/\D/g, '');
    const waNum = String(neg.contacto?.whatsapp || '').replace(/\D/g, '');
    const horario = resolverTxt(neg.contacto?.horario, lang);
    const nomCorto = resolverTxt(neg.identidad?.nombreCorto || neg.identidad?.nombre, lang);
    const espNom = neg.identidad?.especialista || '';
    const espGrado = resolverTxt(neg.identidad?.grado, lang);
    const met = neg.metricas || {};
    const col = String(met.colegiatura || neg.identidad?.colegiatura || '').replace(/[^0-9]/g, '');

    const sig = `${lang}|${neg.actualizado || ''}|${titHero}|${tel}|${waNum}|${dir}|${met.years || ''}|${met.pacientes || ''}`;
    if (root?.dataset?.negSig === sig) return;

    const setAll = (sel, val) => {
      if (!val) return;
      document.querySelectorAll(sel).forEach((el) => { el.textContent = String(val); });
    };

    const partes = partirTituloHero(titHero);
    if (partes) {
      setAll('[data-negocio-hero-base]', partes.base);
      setAll('[data-negocio-hero-highlight]', partes.resaltado);
    }
    setAll('[data-negocio-hero-sub]', subHero);
    setAll('[data-negocio-badge]', badgeHero);
    setAll('[data-negocio-driver-titulo]', drvTit);
    setAll('[data-negocio-driver-desc]', drvDesc);
    setAll('[data-negocio-metrica-pacientes]', met.pacientes);
    setAll('[data-negocio-colegiatura]', col);
    setAll('[data-negocio-metrica-years]', met.years);
    setAll('[data-negocio-metrica-confidencial]', met.confidencialidad);
    setAll('[data-negocio-especialista-nombre]', espNom);
    setAll('[data-negocio-especialista-enfoque]', espGrado);
    setAll('[data-negocio-bio]', resolverTxt(neg.identidad?.bio, lang));
    setAll('[data-negocio-nombre]', nomCorto);
    setAll('[data-negocio-direccion]', dir);
    setAll('[data-negocio-horario]', horario);
    setAll('[data-negocio-tel-text]', tel);

    if (telLimpio) {
      document.querySelectorAll('[data-negocio-tel-link]').forEach((a) => a.setAttribute('href', `tel:${telLimpio}`));
    }
    if (waNum) {
      document.querySelectorAll('[data-negocio-ws-link]').forEach((a) => {
        const href = a.getAttribute('href') || '';
        const qIdx = href.indexOf('?');
        a.setAttribute('href', `https://wa.me/${waNum}${qIdx >= 0 ? href.slice(qIdx) : ''}`);
      });
    }
    const rawImgHero = neg.hero?.imgHero || '';
    if (rawImgHero && !/Psychologist_listening_in_therapy|psicologa-terapia|psicologa-sofia-reynaga/i.test(rawImgHero)) {
      document.querySelectorAll('[data-negocio-foto-especialista]').forEach((img) => { img.src = rawImgHero; });
    }
    if (neg.identidad?.imagenSede) {
      document.querySelectorAll('[data-negocio-avatar]').forEach((img) => { img.src = neg.identidad.imagenSede; });
    }
    if (root) root.dataset.negSig = sig;
  } catch {}
}

export function reconciliarServiciosUI(lista = null) {
  try {
    let prods = lista;
    if (!Array.isArray(prods) || !prods.length) {
      const local = getls('wi_servicios');
      prods = Array.isArray(local) ? local : [];
    }
    if (!prods.length) return;

    const sig = prods.map((p) => `${p.slug || p.id}:${Number(p.precioPEN ?? p.precio ?? 0)}:${p.estado || ''}`).join('|');
    const root = document.getElementById('wimain') || document.body;
    if (root?.dataset?.srvSig === sig) return;

    prods.forEach((p) => {
      const precioNum = Number(p.precioPEN ?? p.precio ?? 0);
      if (!(precioNum > 0)) return;
      const keys = [...new Set([p.slug, p.id].filter(Boolean))];
      keys.forEach((k) => {
        document.querySelectorAll(`[data-price-id="${k}"]`).forEach((el) => { el.textContent = precioNum.toFixed(2); });
      });
    });
    if (root) root.dataset.srvSig = sig;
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

    const esNtActiva = (ad = {}) => ['activo', 'vigente'].includes(String(ad?.estadoTipo || (ad?.activo === false ? 'finalizado' : 'activo')).toLowerCase());
    ul.innerHTML = lista.map((ad, index) => {
      const isActivo = esNtActiva(ad);
      const estadoTipo = ad.estadoTipo || (isActivo ? 'activo' : 'completado');
      const fechaTxt = resolverTxt(ad.fecha, idioma);
      const estadoTxt = resolverTxt(ad.estado, idioma);
      const tituloTxt = resolverTxt(ad.titulo, idioma);
      const descTxt = resolverTxt(ad.descripcion, idioma);
      const badgeTxt = resolverTxt(ad.badge, idioma);
      const wsTxt = resolverTxt(ad.wsMsg, idioma);
      const galItem = Array.isArray(ad.galeria) && ad.galeria.length
        ? ad.galeria.map((g) => ({ src: typeof g === 'string' ? g : g.src, alt: (typeof g === 'object' && g.alt) || tituloTxt }))
        : [{ src: ad.flyerImg || '/imgwii/psicologa-sofia-consulta.webp', alt: tituloTxt }];
      const galAttr = JSON.stringify(galItem).replace(/"/g, '&quot;');

      return `
        <li>
          <div
            class="noticia-meta-item ${index === 0 ? 'is-selected' : ''}"
            role="button"
            tabindex="0"
            data-nt-id="${ad.id}"
            data-flyer="${ad.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'}"
            data-galeria="${galAttr}"
            data-titulo="${tituloTxt}"
            data-desc="${descTxt}"
            data-badge="${badgeTxt}"
            data-fecha="${fechaTxt}"
            data-estado="${estadoTxt}"
            data-pin="${Boolean(ad.pin)}"
            data-likes="${Number(ad.likes || 0)}"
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

    const destacado = lista.find(esNtActiva) || lista[0];
    if (destacado) {
      const q = (id) => document.getElementById(id);
      const img = q('showcase-img');
      const btnWa = q('showcase-btn-wa');
      if (img) img.src = destacado.flyerImg || '/imgwii/psicologa-sofia-consulta.webp';
      const wrap = q('showcase-media-wrap');
      if (wrap) {
        const tituloDest = resolverTxt(destacado.titulo, idioma);
        const galDest = Array.isArray(destacado.galeria) && destacado.galeria.length
          ? destacado.galeria.map((g) => ({ src: typeof g === 'string' ? g : g.src, alt: (typeof g === 'object' && g.alt) || tituloDest }))
          : [{ src: destacado.flyerImg || '/imgwii/psicologa-sofia-consulta.webp', alt: tituloDest }];
        wrap.setAttribute('data-galeria', JSON.stringify(galDest));
        wrap.setAttribute('data-gal-idx', '0');
        const multi = galDest.length > 1;
        if (q('showcase-car-pill')) q('showcase-car-pill').hidden = !multi;
        if (q('showcase-car-prev')) q('showcase-car-prev').hidden = !multi;
        if (q('showcase-car-next')) q('showcase-car-next').hidden = !multi;
        if (q('showcase-car-cnt')) q('showcase-car-cnt').textContent = `1/${galDest.length}`;
        const dotsWrap = q('showcase-car-dots');
        if (dotsWrap) {
          dotsWrap.hidden = !multi;
          dotsWrap.innerHTML = multi
            ? galDest.map((_, i) => `<button type="button" class="sc-car-dot ${i === 0 ? 'is-active' : ''}" data-sc-goto="${i}" aria-label="Ver foto ${i + 1}"></button>`).join('')
            : '';
        }
      }
      if (q('showcase-titulo')) q('showcase-titulo').textContent = resolverTxt(destacado.titulo, idioma);
      if (q('showcase-desc')) q('showcase-desc').textContent = resolverTxt(destacado.descripcion, idioma);
      if (q('showcase-badge')) q('showcase-badge').textContent = resolverTxt(destacado.badge, idioma);
      if (q('showcase-fecha')) q('showcase-fecha').textContent = resolverTxt(destacado.fecha, idioma);
      if (q('showcase-status-text')) q('showcase-status-text').textContent = resolverTxt(destacado.estado, idioma);
      if (q('showcase-vigencia')) q('showcase-vigencia').textContent = resolverTxt(destacado.fecha, idioma);
      if (btnWa) btnWa.href = `https://wa.me/${waNumGlobal}?text=${encodeURIComponent(resolverTxt(destacado.wsMsg, idioma))}`;
      const likeBtn = q('showcase-like-btn');
      const likeCount = q('showcase-like-count');
      if (likeBtn) {
        likeBtn.setAttribute('data-nt-like', destacado.id);
        likeBtn.setAttribute('data-nt-titulo', resolverTxt(destacado.titulo, idioma));
      }
      if (likeCount) likeCount.textContent = String(Number(destacado.likes || 0));
    }
    aplicarStatsNoticias();
  } catch {}
}

function refrescarVista() {
  imgwii.ver();
  actualizarAuthUi();
  initLanguageSwitcher();
  reconciliarNegocioUI();
  reconciliarServiciosUI();
  hidratarNoticiasDOM();
  if (document.getElementById('noticias')) refrescarStatsNoticias();
  hidratarBlogInicio();
  if (document.getElementById('blog')) refrescarStatsBlogs();
}

export function initInicioInteractivo() {
  refrescarVista();
  if (_globalsBound) return;
  _globalsBound = true;

  window.sincronizarAuthHeader = () => actualizarAuthUi();
  window.addEventListener('wi-auth-cambio', () => actualizarAuthUi());
  window.addEventListener('wi:negocio-actualizado', (e) => reconciliarNegocioUI(e.detail));
  window.addEventListener('wi:servicios-actualizado', (e) => reconciliarServiciosUI(e.detail));
  window.addEventListener('wi:noticias-actualizado', (e) => {
    if (Array.isArray(e.detail)) hidratarNoticiasDOM(e.detail);
  });
  window.addEventListener('wi:blogs-actualizado', (e) => {
    if (Array.isArray(e.detail)) hidratarBlogInicio(e.detail);
  });
  window.addEventListener('storage', (e) => {
    if (e.key === 'wiSmile') actualizarAuthUi();
    else if (e.key === 'wi_negocio') reconciliarNegocioUI();
    else if (e.key === 'wi_servicios') reconciliarServiciosUI();
    else if (e.key === 'wi_noticias') hidratarNoticiasDOM();
    else if (e.key === 'wi_blogs_data_v9') hidratarBlogInicio();
  });
  document.addEventListener('astro:page-load', refrescarVista);

  const syncIdle = () => {
    try {
      const forceFresh = Boolean(getls('wi_force_fresh_boot'));
      if (getls('wi_sync_bootstrap_ts') && !forceFresh) return;

      const cacheSrv = getls('wi_servicios');
      const cacheCompleto = Boolean(
        !forceFresh &&
        Array.isArray(cacheSrv) && cacheSrv.length &&
        getls('wi_negocio') &&
        getls('wi_noticias') &&
        getls('wi_blogs_data_v9')
      );

      if (cacheCompleto) {
        Promise.allSettled([
          fetch('/api/public/servicios?campos=precios', { cache: 'no-cache', headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)),
          fetch('/api/public/negocio?campos=version', { cache: 'no-cache', headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null))
        ]).then(([srvOut, negVerOut]) => {
          const res = srvOut.status === 'fulfilled' ? srvOut.value : null;
          if (res?.ok && Array.isArray(res.servicios) && res.servicios.length) {
            savels('wi_sync_bootstrap_ts', 1, 0.25);
            const porSlug = new Map(res.servicios.map((s) => [s.slug || s.id, s]));
            const merged = cacheSrv.map((prev) => {
              const upd = porSlug.get(prev.slug || prev.id);
              return upd ? { ...prev, ...upd } : prev;
            });
            savels('wi_servicios', merged, 24);
            reconciliarServiciosUI(merged);
          }
          const ver = negVerOut.status === 'fulfilled' ? negVerOut.value?.version : '';
          const negLocal = getls('wi_negocio');
          if (ver && ver !== negLocal?.actualizado) {
            fetch('/api/public/negocio?fresh=1', { cache: 'no-store', headers: { Accept: 'application/json' } })
              .then((r) => (r.ok ? r.json() : null))
              .then((jn) => {
                if (!jn?.ok || !jn.negocio) return;
                savels('wi_negocio', jn.negocio, 24);
                reconciliarNegocioUI(jn.negocio);
              })
              .catch(() => {});
          }
        }).catch(() => {});
        return;
      }

      fetch(`/api/public/psicologiawii${forceFresh ? '?fresh=1' : ''}`, {
        cache: forceFresh ? 'no-store' : 'no-cache',
        headers: { Accept: 'application/json' }
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d?.ok) return;
          removels('wi_force_fresh_boot');
          savels('wi_sync_bootstrap_ts', 1, 0.25);
          if (d.negocio && typeof d.negocio === 'object') {
            savels('wi_negocio', d.negocio, 24);
            reconciliarNegocioUI(d.negocio);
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
            hidratarBlogInicio(d.blogs);
          }
        })
        .catch(() => {});
    } catch {}
  };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(syncIdle, { timeout: 3000 });
  else setTimeout(syncIdle, 1500);
}
