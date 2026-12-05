// src/feature/inicio/lib/inicioInteractivo.js
// Módulo de Interactividad Smart Unificado (Diferido vía wiSmart, TBT = 0ms)
import { imgwii } from '@widev';
import { resolverRutaIdioma } from '@idioma';

/**
 * Actualiza la UI de autenticación en Header y MobileDrawer
 */
export function actualizarAuthUi(smile) {
  const u = (smile && typeof smile === 'object' && smile.value) ? smile.value : smile;
  const authBox = document.getElementById('headerAuthContainer');
  const btnLogin = document.getElementById('headerBtnLogin');
  const userContainer = document.getElementById('headerUserContainer') || document.getElementById('headerUserPerfil');
  const userAvatar = document.getElementById('headerUserAvatar');
  const userNombre = document.getElementById('headerUserNombre');
  const userBadge = document.getElementById('headerUserBadge');
  const perfilLink = document.getElementById('headerPerfilLink');

  const drawerBtnLogin = document.getElementById('drawerBtnLogin');
  const drawerUserPerfil = document.getElementById('drawerUserPerfil');
  const drawerUserAvatar = document.getElementById('drawerUserAvatar');
  const drawerUserNombre = document.getElementById('drawerUserNombre');
  const drawerUserBadge = document.getElementById('drawerUserBadge');
  const drawerPerfilLink = document.getElementById('drawerPerfilLink');

  if (u && (u.uid || u.nombre || u.usuario || u.email)) {
    if (authBox) authBox.classList.add('has-user');
    if (btnLogin) btnLogin.style.setProperty('display', 'none', 'important');
    if (userContainer) userContainer.style.setProperty('display', 'inline-flex', 'important');
    if (drawerBtnLogin) drawerBtnLogin.style.display = 'none';
    if (drawerUserPerfil) drawerUserPerfil.style.display = 'flex';

    const foto = (!u.avatar && !u.foto && !u.photoURL) || (u.avatar && u.avatar.includes('smile.webp')) 
      ? '/smile.avif' 
      : (u.avatar || u.foto || u.photoURL);
    if (userAvatar) userAvatar.src = foto;
    if (drawerUserAvatar) drawerUserAvatar.src = foto;

    const nombreCorto = (u.nombre || u.usuario || 'Usuario').trim().split(' ')[0];
    if (userNombre) userNombre.textContent = nombreCorto;
    if (drawerUserNombre) drawerUserNombre.textContent = nombreCorto;

    const rol = (u.rol || 'cliente').toLowerCase();
    const esStaff = ['personal', 'gestor', 'admin', 'colaborador'].includes(rol);
    const rolBadge = esStaff ? (u.cargo || 'Especialista') : 'Paciente';

    if (userBadge) userBadge.textContent = rolBadge;
    if (drawerUserBadge) drawerUserBadge.textContent = rolBadge;

    const rutaDestino = esStaff ? '/personal' : '/cliente';
    if (perfilLink) perfilLink.href = rutaDestino;
    if (drawerPerfilLink) drawerPerfilLink.href = rutaDestino;
  } else {
    if (authBox) authBox.classList.remove('has-user');
    if (btnLogin) {
      btnLogin.style.removeProperty('display');
      btnLogin.style.display = 'inline-flex';
    }
    if (userContainer) {
      userContainer.style.setProperty('display', 'none', 'important');
    }
    if (drawerBtnLogin) drawerBtnLogin.style.display = 'flex';
    if (drawerUserPerfil) drawerUserPerfil.style.display = 'none';
  }
}

/**
 * Switcher de idiomas dinámico preservando ruta, clusters langId de blog y anclas
 */
function initLanguageSwitcher() {
  document.querySelectorAll('.header-pill-group a[data-lang]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const targetLang = btn.getAttribute('data-lang');
      if (!targetLang) return;

      // 1. Detección prioritaria de lectura de artículo de blog (.po_wrap)
      const postEl = document.querySelector('.po_wrap');
      if (postEl) {
        e.preventDefault();
        const currentLang = postEl.getAttribute('data-lang') || 'es';
        if (targetLang === currentLang) return;

        const currentLangId = postEl.getAttribute('data-lang-id');
        const currentPostId = postEl.getAttribute('data-id');
        const tSlug = postEl.getAttribute('data-translation-slug');
        const partnerLang = postEl.getAttribute('data-partner-lang');

        // A. Buscar en localStorage si hay un hermano activo con el mismo langId o cluster
        let targetSlug = '';
        if (currentLangId || currentPostId) {
          try {
            const raw = localStorage.getItem('wi_blogs_data_v8');
            if (raw) {
              const blogs = JSON.parse(raw);
              if (Array.isArray(blogs)) {
                const partner = blogs.find(b => 
                  b.activo !== false && 
                  b.lang === targetLang && 
                  (
                    (currentLangId && b.langId === currentLangId) || 
                    (currentLangId && b.id === currentLangId) || 
                    (currentPostId && b.langId === currentPostId)
                  )
                );
                if (partner && (partner.slug || partner.id)) {
                  targetSlug = partner.slug || partner.id;
                }
              }
            }
          } catch (err) {}
        }

        // B. Si no está en localStorage, verificar el data-translation-slug del build
        if (!targetSlug && tSlug && partnerLang === targetLang) {
          targetSlug = tSlug;
        }

        // C. Si no está en datos de post, revisar si el propio botón ya tiene un href válido de build time
        if (!targetSlug) {
          const btnHref = btn.getAttribute('href');
          if (btnHref && btnHref !== '#' && btnHref !== '/' && btnHref !== '/en' && !btnHref.includes('/' + (postEl.getAttribute('data-slug') || ''))) {
            window.location.href = btnHref;
            return;
          }
        }

        // D. Redirección final segura: al artículo hermano en el idioma destino o al catálogo
        if (targetSlug) {
          const dest = targetLang === 'es' ? `/${targetSlug}` : `/${targetLang}/${targetSlug}`;
          window.location.href = dest;
        } else {
          // Si no existe traducción para este artículo, ir al catálogo de ese idioma (Cero 404)
          const dest = targetLang === 'es' ? '/blog' : `/${targetLang}/blog`;
          window.location.href = dest;
        }
        return;
      }

      // 2. Si el botón ya tiene un href explícito (p.ej. rutasIdioma en otras páginas)
      const explicitHref = btn.getAttribute('href');
      const hash = window.location.hash || '';

      if (explicitHref && explicitHref !== '#' && !explicitHref.startsWith('javascript:')) {
        e.preventDefault();
        const urlDest = explicitHref.includes('#') || !hash ? explicitHref : (explicitHref + hash);
        window.location.href = urlDest;
        return;
      }

      // 3. Fallback estándar para páginas generales con preservación de anclas vía @idioma
      e.preventDefault();
      window.location.href = resolverRutaIdioma(window.location.pathname, targetLang) + hash;
    });
  });
}

/**
 * Hidrata elementos del Hero con datos reactivos de negocio
 */
function hidratarHeroDesdeNegocio(datos) {
  if (!datos || typeof datos !== 'object') return;

  const dir = datos.ubicacion?.direccion || '';
  const maps = datos.ubicacion?.mapsUrl || '';
  const tel = datos.contacto?.telefono || '';
  const telLimpio = datos.contacto?.telefonoLimpio || tel.replace(/\D/g, '');

  if (dir) {
    document.querySelectorAll('[data-negocio-direccion], [data-negocio-direccion-sede], [data-negocio-direccion-origen]').forEach(el => {
      el.textContent = dir;
    });
  }

  if (maps) {
    document.querySelectorAll('[data-negocio-maps]').forEach(a => {
      a.setAttribute('href', maps);
    });
  }

  if (tel) {
    document.querySelectorAll('[data-negocio-tel-text]').forEach(el => el.textContent = tel);
  }
  if (telLimpio) {
    document.querySelectorAll('[data-negocio-tel-link]').forEach(a => a.setAttribute('href', `tel:${telLimpio}`));
  }

  const horario = datos.contacto?.horario || '';
  if (horario) {
    document.querySelectorAll('[data-negocio-horario]').forEach(el => el.textContent = horario);
  }
}

/**
 * Selector interactivo de temas clínicos en Hero (Psicología América)
 */
function initSelectorTemas() {
  const grid = document.getElementById('temaSelector') || document.getElementById('districtSelector');
  const info = document.getElementById('temaActualInfo') || document.getElementById('distritoActualInfo');
  const btnWsp = document.getElementById('btnHeroWsp');
  if (!grid) return;

  const botones = grid.querySelectorAll('.hero-district-btn');
  botones.forEach((btn) => {
    btn.addEventListener('click', () => {
      botones.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      const infoText = btn.getAttribute('data-info') || '';
      const labelText = btn.getAttribute('data-label') || btn.querySelector('.hero-district-name')?.textContent?.trim() || '';
      const tema = btn.getAttribute('data-tema') || '';

      if (info) {
        info.textContent = infoText;
      }

      if (btnWsp) {
        btnWsp.setAttribute('data-tema', tema);
      }

      try {
        localStorage.setItem('psicologia_motivo_activo', tema);
      } catch (e) {}
    });
  });
}

/**
 * Reconciliación Reactiva Local-First de precios de servicios (0ms latencia)
 */
export function reconciliarServiciosUI(lista = null) {
  try {
    let prods = lista;
    if (!Array.isArray(prods) || prods.length === 0) {
      const local = localStorage.getItem('wi_servicios') || localStorage.getItem('wi_productos');
      if (!local) return;
      const parsed = JSON.parse(local);
      prods = Array.isArray(parsed) ? parsed : (parsed?.value || []);
    }
    if (!Array.isArray(prods) || prods.length === 0) return;

    prods.forEach((p) => {
      const id = p.id || p.slug;
      if (!id) return;
      const precioNum = Number(p.precioPEN ?? p.precio ?? 0);
      if (precioNum <= 0) return;

      document.querySelectorAll(`[data-price-id="${id}"]`).forEach(el => {
        el.textContent = precioNum.toFixed(2);
      });
    });
  } catch (e) {}
}

function initReconciliacionProductos() {
  reconciliarServiciosUI();

  // Escuchar eventos en vivo emitidos desde /personal
  window.addEventListener('psicologia:servicios-actualizado', (e) => {
    reconciliarServiciosUI(e.detail);
  });
  window.addEventListener('wi:servicios-actualizado', (e) => {
    reconciliarServiciosUI(e.detail);
  });
  window.addEventListener('wi:productos-actualizado', (e) => {
    reconciliarServiciosUI(e.detail);
  });

  // Escuchar cambios entre pestañas del navegador (StorageEvent)
  window.addEventListener('storage', (e) => {
    if (e.key === 'wi_servicios' || e.key === 'wi_productos') {
      reconciliarServiciosUI();
    }
  });
}

/**
 * Inicializador Maestro diferido por wiSmart()
 */
export function initInicioInteractivo() {
  // 1. Activar lazy loading inteligente de imágenes
  imgwii.ver();

  // 2. Reactividad de sesión en Header y Drawer
  try {
    const raw = localStorage.getItem('wiSmile');
    if (raw) actualizarAuthUi(JSON.parse(raw));
  } catch (e) {}

  window.addEventListener('gaswii:auth-change', (e) => {
    actualizarAuthUi(e.detail);
  });

  window.cerrarSesionHeader = async () => {
    const { salir } = await import('@feature/auth/sesion.js');
    await salir();
    actualizarAuthUi(null);
  };

  // 3. Switcher de idiomas
  initLanguageSwitcher();

  // 4. Selector interactivo de temas clínicos en Hero
  initSelectorTemas();

  // 5. Sincronización Local-First de servicios + refresco silencioso Edge D1 en idle (0ms bloqueo)
  initReconciliacionProductos();
  const syncIdle = () => {
    try {
      const last = Number(sessionStorage.getItem('wi_sync_bootstrap_ts') || 0);
      if (Date.now() - last < 180000) return;
      fetch('/api/public/psicologiawii', { headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d?.ok) return;
          sessionStorage.setItem('wi_sync_bootstrap_ts', String(Date.now()));
          if (Array.isArray(d.servicios) && d.servicios.length) {
            localStorage.setItem('wi_servicios', JSON.stringify(d.servicios));
            reconciliarServiciosUI(d.servicios);
          }
          if (Array.isArray(d.blogs) && d.blogs.length) {
            localStorage.setItem('wi_blogs_data_v8', JSON.stringify(d.blogs));
          }
        })
        .catch(() => {});
    } catch {}
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(syncIdle, { timeout: 3000 });
  } else {
    setTimeout(syncIdle, 1500);
  }

  // 7. Accesibilidad: Cerrar Drawer con tecla Escape
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      window.cerrarDrawer?.();
    }
  });
}
