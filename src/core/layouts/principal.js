// src/core/layouts/principal.js
// Orquestador cliente unificado (0ms bloqueo, sin Firebase ni @widev barrel en carga inicial)
import { wiTema } from '@widev/tema.js';
import { wiSmart } from '@widev/wismart.js';
import { getls } from '@widev/storage.js';
import { iniciarMetricas } from '@servicios/metricas.js';

const CK_KEY = 'cookiesPrivacidad';
let _globalsBound = false;
let _scrollYScheduled = false;

function toggleFloatTop() {
  const btn = document.getElementById('twTopFloat');
  if (btn) btn.classList.toggle('is-visible', window.scrollY > 340);
}

function initCookiesBanner() {
  const banner = document.getElementById('cookiess');
  if (!banner) return;
  try {
    if (localStorage.getItem(CK_KEY) !== null) {
      banner.remove();
      return;
    }
  } catch {
    banner.remove();
    return;
  }
  setTimeout(() => {
    const el = document.getElementById('cookiess');
    if (!el) return;
    try {
      if (localStorage.getItem(CK_KEY) !== null) {
        el.remove();
        return;
      }
    } catch {}
    el.classList.add('cookiess_show');
  }, 800);
}

function handleCookiesAction(val) {
  const banner = document.getElementById('cookiess');
  if (!banner) return;
  try { localStorage.setItem(CK_KEY, JSON.stringify(val)); } catch {}
  banner.classList.remove('cookiess_show');
  setTimeout(() => banner.remove(), 400);
}

function syncHeaderLightAuth() {
  try {
    const raw = localStorage.getItem('wiSmile');
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed?.expiry && Date.now() > parsed.expiry) {
      localStorage.removeItem('wiSmile');
      document.documentElement.classList.remove('wi-has-user');
      return;
    }
    const u = parsed?.value || parsed;
    const valido = Boolean(u && (u.uid || u.nombre || u.usuario || u.email));
    document.documentElement.classList.toggle('wi-has-user', valido);

    const authBox = document.getElementById('headerAuthContainer');
    const btnLogin = document.getElementById('headerBtnLogin');
    const uContainer = document.getElementById('headerUserContainer');
    const mLogin = document.getElementById('mobBtnLogin');
    const mUser = document.getElementById('mobUserLink');
    const btnCrearNoticia = document.getElementById('noticiasBtnCrear');

    if (!valido) {
      authBox?.classList.remove('has-user');
      btnLogin?.classList.remove('is-hidden');
      if (uContainer) uContainer.style.setProperty('display', 'none', 'important');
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

    const q = (id) => document.getElementById(id);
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
  } catch {}
}

function actualizarShowcaseCarrusel(gal = [], targetIdx = 0) {
  const wrap = document.getElementById('showcase-media-wrap');
  const img = document.getElementById('showcase-img');
  if (!wrap || !img || !gal.length) return;
  const idx = ((targetIdx % gal.length) + gal.length) % gal.length;
  wrap.setAttribute('data-galeria', JSON.stringify(gal));
  wrap.setAttribute('data-gal-idx', String(idx));
  img.src = gal[idx]?.src || img.src;
  if (gal[idx]?.alt) img.alt = gal[idx].alt;

  const multi = gal.length > 1;
  const q = (id) => document.getElementById(id);
  if (q('showcase-car-pill')) q('showcase-car-pill').hidden = !multi;
  if (q('showcase-car-prev')) q('showcase-car-prev').hidden = !multi;
  if (q('showcase-car-next')) q('showcase-car-next').hidden = !multi;
  if (q('showcase-car-cnt')) q('showcase-car-cnt').textContent = `${idx + 1}/${gal.length}`;
  const dotsWrap = q('showcase-car-dots');
  if (dotsWrap) {
    dotsWrap.hidden = !multi;
    dotsWrap.innerHTML = multi
      ? gal.map((_, i) => `<button type="button" class="sc-car-dot ${i === idx ? 'is-active' : ''}" data-sc-goto="${i}" aria-label="Ver foto ${i + 1}"></button>`).join('')
      : '';
  }
}

function activarNoticiaShowcase(item) {
  const sec = document.getElementById('noticias');
  if (!sec || !item) return;
  sec.querySelectorAll('.noticia-meta-item').forEach((el) => el.classList.remove('is-selected'));
  item.classList.add('is-selected');

  const waNumGlobal = sec.getAttribute('data-wa-num') || '51960332958';
  const flyer = item.getAttribute('data-flyer');
  const titulo = item.getAttribute('data-titulo');
  const desc = item.getAttribute('data-desc');
  const badge = item.getAttribute('data-badge');
  const fecha = item.getAttribute('data-fecha');
  const estado = item.getAttribute('data-estado');
  const wsMsg = item.getAttribute('data-ws-msg');
  const waNum = item.getAttribute('data-wa-num') || waNumGlobal;

  const q = (id) => document.getElementById(id);
  const img = q('showcase-img');
  const btnWa = q('showcase-btn-wa');
  let gal = [];
  try { gal = JSON.parse(item.getAttribute('data-galeria') || '[]'); } catch {}
  if (!gal.length && flyer) gal = [{ src: flyer, alt: titulo || 'Noticia clínica' }];
  if (gal.length) actualizarShowcaseCarrusel(gal, 0);
  else if (img && flyer) img.src = flyer;
  if (q('showcase-titulo') && titulo) q('showcase-titulo').textContent = titulo;
  if (q('showcase-desc') && desc) q('showcase-desc').textContent = desc;
  if (q('showcase-badge') && badge) q('showcase-badge').textContent = badge;
  if (q('showcase-fecha') && fecha) q('showcase-fecha').textContent = fecha;
  if (q('showcase-status-text') && estado) q('showcase-status-text').textContent = estado;
  if (q('showcase-vigencia') && fecha) q('showcase-vigencia').textContent = fecha;
  if (btnWa && wsMsg) btnWa.href = `https://wa.me/${waNum}?text=${encodeURIComponent(wsMsg)}`;

  const ntId = String(item.getAttribute('data-nt-id') || '').trim();
  const likeBtn = q('showcase-like-btn');
  const likeCount = q('showcase-like-count');
  if (likeBtn && ntId) {
    likeBtn.setAttribute('data-nt-like', ntId);
    if (titulo) likeBtn.setAttribute('data-nt-titulo', titulo);
    try {
      const statsMap = getls('wi_noticia_stats_map') || {};
      const liked = (getls('wi_liked_noticias') || []).map(String).includes(ntId);
      const count = typeof statsMap?.[ntId]?.likes === 'number'
        ? statsMap[ntId].likes
        : (parseInt(item.getAttribute('data-likes') || '0', 10) || 0);
      likeBtn.classList.toggle('active', liked);
      likeBtn.setAttribute('aria-pressed', liked ? 'true' : 'false');
      if (likeCount) likeCount.textContent = String(Math.max(0, count));
    } catch {}
  }
}

function bindGlobalHandlersOnce() {
  if (_globalsBound) return;
  _globalsBound = true;

  wiTema.listen();

  window.toggleTema = () => wiTema.toggle();
  window.abrirModalLogin = (vista = 'login') => {
    import('@auth/visualLogin.js').then((m) => {
      m.initListeners();
      m.abrirLogin(vista);
    });
  };
  window.cerrarModalLogin = () => {
    const modal = document.getElementById('wi_auth_modal');
    if (modal) {
      modal.classList.remove('active');
      setTimeout(() => modal.remove(), 200);
    }
  };

  window.abrirModalAgendar = (servicioId) => {
    import('@feature/inicio/lib/modales/modalHero.js').then((m) => m.abrirModalAgendar(servicioId));
  };
  window.cerrarModalAgendar = () => {
    import('@feature/inicio/lib/modales/modalHero.js').then((m) => m.cerrarModalAgendar());
  };
  window.abrirModalPedido = window.abrirModalAgendar;
  window.cerrarModalPedido = window.cerrarModalAgendar;

  window.abrirModalTest = (motivoId) => {
    import('@feature/inicio/lib/modales/modalHero.js').then((m) => m.abrirModalTest(motivoId));
  };
  window.cerrarModalTest = () => {
    import('@feature/inicio/lib/modales/modalHero.js').then((m) => m.cerrarModalTest());
  };

  window.cerrarSesionHeader = async () => {
    try {
      const { salir } = await import('@feature/auth/sesion.js');
      await salir();
    } catch {
      localStorage.removeItem('wiSmile');
      sessionStorage.removeItem('wiSmile');
      document.documentElement.classList.remove('wi-has-user');
      location.replace('/');
    }
  };

  window.addEventListener('scroll', () => {
    if (_scrollYScheduled) return;
    _scrollYScheduled = true;
    requestAnimationFrame(() => {
      _scrollYScheduled = false;
      toggleFloatTop();
    });
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    const noticiaItem = e.target?.closest?.('.noticia-meta-item');
    if (noticiaItem && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      activarNoticiaShowcase(noticiaItem);
    }
  });

  document.addEventListener('click', (e) => {
    const target = e.target;
    if (!target?.closest) return;

    // 1. Cookies Banner
    if (target.closest('#ck_aceptar')) { handleCookiesAction(true); return; }
    if (target.closest('#ck_rechazar')) { handleCookiesAction(false); return; }

    // 2. Hero Tema Selector
    const heroBtn = target.closest('#temaSelector .hero-district-btn');
    if (heroBtn) {
      const selector = document.getElementById('temaSelector');
      const info = document.getElementById('temaActualInfo');
      const btnWsp = document.getElementById('btnHeroWsp');
      selector?.querySelectorAll('.hero-district-btn').forEach((b) => b.classList.remove('active'));
      heroBtn.classList.add('active');
      if (info) info.textContent = heroBtn.getAttribute('data-info') || '';
      const tema = heroBtn.getAttribute('data-tema') || '';
      if (btnWsp) btnWsp.setAttribute('data-tema', tema);
      try { localStorage.setItem('psicologia_motivo_activo', tema); } catch {}
      return;
    }

    // 3. Showcase de Noticias (carrusel multi-foto · click en lista -> actualiza · click en imagen -> wiGaleria)
    const scNav = target.closest('#noticias .sc-car-btn');
    if (scNav) {
      e.preventDefault();
      const wrap = document.getElementById('showcase-media-wrap');
      if (wrap) {
        let gal = [];
        try { gal = JSON.parse(wrap.getAttribute('data-galeria') || '[]'); } catch {}
        const cur = parseInt(wrap.getAttribute('data-gal-idx') || '0', 10) || 0;
        const dir = parseInt(scNav.getAttribute('data-sc-dir') || '1', 10) || 1;
        actualizarShowcaseCarrusel(gal, cur + dir);
      }
      return;
    }
    const scDot = target.closest('#noticias .sc-car-dot');
    if (scDot) {
      e.preventDefault();
      const wrap = document.getElementById('showcase-media-wrap');
      if (wrap) {
        let gal = [];
        try { gal = JSON.parse(wrap.getAttribute('data-galeria') || '[]'); } catch {}
        actualizarShowcaseCarrusel(gal, parseInt(scDot.getAttribute('data-sc-goto') || '0', 10) || 0);
      }
      return;
    }
    const showcaseImg = target.closest('#noticias #showcase-img');
    if (showcaseImg) {
      const wrap = document.getElementById('showcase-media-wrap');
      let gal = [];
      try { gal = JSON.parse(wrap?.getAttribute('data-galeria') || '[]'); } catch {}
      const cur = parseInt(wrap?.getAttribute('data-gal-idx') || '0', 10) || 0;
      import('@widev/galeria.js').then((m) => (
        gal.length > 1
          ? m.abrirGaleriaLista(gal, cur, showcaseImg.alt || 'Noticia clínica')
          : m.abrirGaleria(showcaseImg, '#showcase-img', 'Noticia clínica')
      )).catch(() => {});
      return;
    }
    const noticiaItem = target.closest('#noticias .noticia-meta-item');
    if (noticiaItem) {
      activarNoticiaShowcase(noticiaItem);
      return;
    }

    // 4. Dropdown de Usuario en Header
    const userContainer = document.getElementById('headerUserContainer');
    const userBtn = document.getElementById('headerUserBtn');
    const userDrop = document.getElementById('headerUserDropdownMenu');
    const btnSalir = document.getElementById('headerDropdownBtnSalir');
    if (userBtn && userBtn.contains(target)) {
      e.stopPropagation();
      const open = userDrop?.classList.toggle('active');
      userBtn.classList.toggle('open', Boolean(open));
      return;
    }
    if (btnSalir && btnSalir.contains(target)) {
      userDrop?.classList.remove('active');
      userBtn?.classList.remove('open');
      window.cerrarSesionHeader?.();
      return;
    }
    if (userContainer && !userContainer.contains(target)) {
      userDrop?.classList.remove('active');
      userBtn?.classList.remove('open');
    }
  });
}

function onPageReady() {
  bindGlobalHandlersOnce();
  wiTema.set(wiTema.get(), false);
  syncHeaderLightAuth();
  iniciarMetricas();
  toggleFloatTop();
  initCookiesBanner();
}

onPageReady();
document.addEventListener('astro:page-load', onPageReady);

// Gestos moviles (swipe entre accesos del dock, scroll-spy, auto-ocultar): solo tactil, 0 KB en desktop
if (matchMedia('(max-width: 1100px)').matches && matchMedia('(pointer: coarse)').matches) {
  import('@widev/gestos.js').then((m) => m.iniciarGestosSwipe()).catch(() => {});
}

// Carga inteligente en segundo plano (0 KB de Firebase / negocio.js / widev.js en cascada inicial)
wiSmart({
  js: [
    () => import('@feature/inicio/lib/inicioInteractivo.js').then((m) => m.initInicioInteractivo()),
    () => {
      try {
        if (!localStorage.getItem('wiSmile')) return;
        const warmAuth = () => import('@auth/firebaseAuthLoader.js').then((m) => m.loadFirebaseAuth()).catch(() => {});
        if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warmAuth, { timeout: 3000 });
        else setTimeout(warmAuth, 1500);
      } catch {}
    },
    () => {
      const cfToken = (import.meta.env.PUBLIC_CLOUDFLARE_BEACON || '').trim();
      if (cfToken && typeof window !== 'undefined' && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
        if (!document.querySelector('script[src*="cloudflareinsights"]')) {
          const s = document.createElement('script');
          s.type = 'module';
          s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
          s.setAttribute('data-cf-beacon', JSON.stringify({ token: cfToken }));
          document.body.appendChild(s);
        }
      }
    }
  ]
});
