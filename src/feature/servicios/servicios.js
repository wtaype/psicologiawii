// src/feature/servicios/servicios.js
// Controlador Interactivo de ServicioPage (Galería Lightbox · Calculadora Modalidad/Packs · WhatsApp · Reseñas D1)

import { abrirGaleria } from '@widev/galeria.js';
import { Notificacion } from '@widev/mensajes.js';
import { wiSpin } from '@widev/spin.js';
import { getls } from '@widev/storage.js';
import { consultarBootstrapD1Fresco, normalizarConfig, STORAGE_KEY_PRODUCTOS } from '@/negocio.js';

const esc = (s = '') => String(s || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export function initServicioShowcase() {
  const root = document.getElementById('srvShowcaseRoot');
  if (!root || root.dataset.srvInit === 'true') return;
  root.dataset.srvInit = 'true';

  let cfg = {};
  try {
    cfg = JSON.parse(root.dataset.config || '{}');
  } catch {}

  const $ = (id) => document.getElementById(id);
  const stageBox = $('srvStageBox');
  const stageImg = $('srvStageImg');
  const btnZoom = $('srvBtnZoom');
  const thumbsStrip = $('srvThumbsStrip');

  // ── 1. Galería & Lightbox (@widev/galeria.js) ──
  thumbsStrip?.addEventListener('click', (e) => {
    const btn = e.target.closest('.srv-thumb-btn[data-src]');
    if (!btn || !stageImg) return;
    thumbsStrip.querySelectorAll('.srv-thumb-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    btn.scrollIntoView?.({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    stageImg.src = btn.dataset.src;
    stageImg.alt = btn.dataset.alt || cfg.nombre || '';
  });

  const abrirLightboxActual = () => {
    const thumbs = Array.from(document.querySelectorAll('.srv-thumb-img'));
    const activeThumb = document.querySelector('.srv-thumb-btn.active .srv-thumb-img');
    if (thumbs.length && activeThumb) {
      abrirGaleria(activeThumb, '.srv-thumb-img', cfg.nombre || 'Servicio');
    } else if (stageImg) {
      abrirGaleria(stageImg, '#srvStageImg', cfg.nombre || 'Servicio');
    }
  };

  stageBox?.addEventListener('click', (e) => {
    if (e.target.closest('#srvBtnZoom') || e.target === stageImg || e.target === stageBox) {
      abrirLightboxActual();
    }
  });
  btnZoom?.addEventListener('click', (e) => {
    e.stopPropagation();
    abrirLightboxActual();
  });

  // ── 2. Modalidad, Fecha (siempre mañana por defecto), Horario & CTA Links ──
  const modBtns = root.querySelectorAll('.srv-mod-btn[data-mod]');
  const inpFecha = $('srvInputFecha');
  const selHora = $('srvSelectHorario');
  const elTotal = $('srvCalcTotal');
  const elPriceTop = $('srvPriceTop');
  const elPackPrecio = $('srvPackPrecio');
  const elMobilePrice = $('srvMobilePrice');
  const btnAgendar = $('srvBtnAgendar');
  const btnMobileAgendar = $('srvMobileAgendar');
  const btnWa = $('srvBtnWhatsapp');
  const btnMobileWa = $('srvMobileWa');
  const mobileBar = $('srvMobileBar');
  const mobileCalcJump = $('srvMobileCalcJump');
  const calcCard = $('srvCalcCard');
  const siteDock = $('dock');

  mobileCalcJump?.addEventListener('click', (e) => {
    if (!calcCard) return;
    e.preventDefault();
    calcCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  if (mobileBar) {
    const syncDockOffset = () => {
      mobileBar.classList.toggle('is-dock-hidden', Boolean(siteDock?.classList.contains('dock-hide')));
    };
    syncDockOffset();

    let dockObs = null;
    if (siteDock && 'MutationObserver' in window) {
      dockObs = new MutationObserver(syncDockOffset);
      dockObs.observe(siteDock, { attributes: true, attributeFilter: ['class'] });
    }

    let calcObs = null;
    if (calcCard && 'IntersectionObserver' in window) {
      calcObs = new IntersectionObserver(
        (entries) => {
          mobileBar.classList.toggle('is-over-calc', Boolean(entries[0]?.isIntersecting));
        },
        { threshold: 0.12 }
      );
      calcObs.observe(calcCard);
    }

    document.addEventListener('astro:before-swap', () => {
      dockObs?.disconnect();
      calcObs?.disconnect();
    }, { once: true });
  }

  let modalidad = 'virtual';
  let waTemplate = cfg.waTemplate || 'Hola Lic. Sofía, quiero agendar "{servicio}" | Modalidad: {modalidad} | Opción: {opcion} | Ref: {total}';
  let telefonoWa = String(cfg.telefono || '51960332958').replace(/\D/g, '') || '51960332958';

  let precioBase = Number(cfg.precioPEN || 85);
  const opcionTxt = cfg.opcionTxt || '1 Sesión';
  const fmtPen = (n) => {
    const val = Number(n || 0);
    return `S/ ${Number.isInteger(val) ? val : val.toFixed(2)}`;
  };

  // Fijar siempre mañana según la fecha real del visitante
  const toIsoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoyLocal = new Date();
  const hoyIso = toIsoLocal(hoyLocal);
  const mananaIso = toIsoLocal(new Date(hoyLocal.getFullYear(), hoyLocal.getMonth(), hoyLocal.getDate() + 1));
  if (inpFecha) {
    inpFecha.min = hoyIso;
    inpFecha.value = mananaIso;
  }

  function actualizarCalculadora() {
    const totalFmt = fmtPen(precioBase);
    if (elTotal) elTotal.textContent = totalFmt;
    if (elMobilePrice) elMobilePrice.textContent = totalFmt;
    if (elPriceTop) elPriceTop.textContent = totalFmt;
    if (elPackPrecio) elPackPrecio.textContent = totalFmt;

    const modTexto = modalidad === 'presencial' ? (cfg.tModPresencial || 'Presencial (Lima)') : (cfg.tModVirtual || 'Online (Google Meet)');
    const fechaIso = (inpFecha?.value && inpFecha.value >= hoyIso) ? inpFecha.value : mananaIso;
    const hora = selHora?.value || '';

    const baseAgendar = cfg.rutaAgendar || '/agendar';
    const qs = new URLSearchParams({ servicio: cfg.slug || '', modalidad, fecha: fechaIso });
    if (hora) qs.set('hora', hora);
    const agendarUrl = `${baseAgendar}?${qs.toString()}`;
    if (btnAgendar) btnAgendar.href = agendarUrl;
    if (btnMobileAgendar) btnMobileAgendar.href = agendarUrl;

    const fechaBonita = /^\d{4}-\d{2}-\d{2}$/.test(fechaIso)
      ? `${fechaIso.slice(8, 10)}/${fechaIso.slice(5, 7)}/${fechaIso.slice(0, 4)}`
      : fechaIso;
    const detalleCita = [fechaBonita, hora ? `${hora} hrs` : ''].filter(Boolean).join(' · ');

    const msgWa = String(waTemplate)
      .replace(/\{servicio\}/g, cfg.nombre || '')
      .replace(/\{precio\}/g, totalFmt)
      .replace(/\{modalidad\}/g, modTexto)
      .replace(/\{opcion\}/g, detalleCita ? `${opcionTxt} (${detalleCita})` : opcionTxt)
      .replace(/\{sesiones\}/g, '1')
      .replace(/\{total\}/g, totalFmt);

    const waHref = `https://wa.me/${telefonoWa}?text=${encodeURIComponent(msgWa)}`;
    if (btnWa) btnWa.href = waHref;
    if (btnMobileWa) btnMobileWa.href = waHref;
  }

  modBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      modBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      modalidad = btn.dataset.mod || 'virtual';
      actualizarCalculadora();
    });
  });

  inpFecha?.addEventListener('change', actualizarCalculadora);
  inpFecha?.addEventListener('input', actualizarCalculadora);
  selHora?.addEventListener('change', actualizarCalculadora);

  const reconciliarPreciosLista = (lista = []) => {
    if (!Array.isArray(lista) || !lista.length) return;
    const actual = lista.find((s) => s && (s.slug === cfg.slug || s.id === cfg.slug));
    const nuevoPrecio = Number(actual?.precioPEN ?? actual?.precio ?? 0);
    if (nuevoPrecio > 0 && nuevoPrecio !== precioBase) {
      precioBase = nuevoPrecio;
      actualizarCalculadora();
    }
    const porSlug = new Map(lista.filter(Boolean).map((s) => [s.slug || s.id, s]));
    root.querySelectorAll('[data-srv-price-slug]').forEach((el) => {
      const item = porSlug.get(el.getAttribute('data-srv-price-slug'));
      const p = Number(item?.precioPEN ?? item?.precio ?? 0);
      if (p > 0) el.textContent = fmtPen(p);
    });
  };

  reconciliarPreciosLista(getls(STORAGE_KEY_PRODUCTOS));
  actualizarCalculadora();

  const onSrvLiveUpdate = (e) => reconciliarPreciosLista(e?.detail);
  window.addEventListener('wi:servicios-actualizado', onSrvLiveUpdate);
  document.addEventListener('astro:before-swap', () => {
    window.removeEventListener('wi:servicios-actualizado', onSrvLiveUpdate);
  }, { once: true });

  // Hidratar precios, teléfono y plantilla fresca desde Edge Bootstrap D1 (0ms)
  consultarBootstrapD1Fresco().then((boot) => {
    if (boot?.servicios?.length) reconciliarPreciosLista(boot.servicios);
    if (!boot?.negocio) return;
    const neg = normalizarConfig(boot.negocio);
    const aj = neg.serviciosAjustes || {};
    const tplLang = aj.idiomas?.[cfg.lang]?.waPlantillaDetalle || aj.idiomas?.es?.waPlantillaDetalle;
    if (tplLang) waTemplate = tplLang;
    const tel = (aj.whatsappOverride || neg.contacto?.celular || '').replace(/\D/g, '');
    if (tel) telefonoWa = tel;
    actualizarCalculadora();
  }).catch(() => {});

  // ── 3. Reseñas Públicas D1 (Solo Nombre + Auto-Aprobación + Email Alert en Edge) ──
  const revList = $('srvRevList');
  const revForm = $('srvRevForm');
  const revNombre = $('srvRevNombre');
  const revCom = $('srvRevComentario');
  const revStarBtns = root.querySelectorAll('.srv-star-btn[data-star]');
  const elTopRating = $('srvTopRatingTxt');
  const elSecRating = $('srvSecRatingTxt');
  let selectedRating = 5;

  function pintarEstrellasPicker() {
    revStarBtns.forEach((b) => {
      const val = parseInt(b.dataset.star || '5', 10);
      b.classList.toggle('active', val <= selectedRating);
    });
  }
  pintarEstrellasPicker();

  revStarBtns.forEach((b) => {
    b.addEventListener('click', () => {
      selectedRating = parseInt(b.dataset.star || '5', 10) || 5;
      pintarEstrellasPicker();
    });
  });

  function renderizarResenas(items = [], stats = null) {
    const count = stats?.total ?? items.length;
    const avg = count > 0
      ? Number(stats?.promedio ?? (items.reduce((a, r) => a + Number(r.rating || 5), 0) / items.length)).toFixed(1)
      : Number(cfg.ratingSeed || 5.0).toFixed(1);

    const badgeText = count > 0
      ? `${avg} (${count})`
      : `${avg} (${cfg.resenasSeed || 0})`;
    if (elTopRating) elTopRating.textContent = badgeText;
    if (elSecRating) {
      elSecRating.textContent = count > 0
        ? `${avg} / 5.0 • ${count} ${cfg.tResenasCount || 'reseñas'}`
        : (cfg.tResenasSin || 'Sé el primero en compartir tu experiencia');
    }

    if (!revList) return;
    if (!items.length) {
      revList.innerHTML = `<div class="srv-rev-empty">${esc(cfg.tResenasSin || 'Sé el primero en compartir tu experiencia.')}</div>`;
      return;
    }

    revList.innerHTML = items.map((r) => {
      const stars = Array.from({ length: 5 }, (_, i) =>
        i < Number(r.rating || 5) ? '<i class="fa-solid fa-star"></i>' : '<i class="fa-regular fa-star"></i>'
      ).join('');
      return `
        <article class="srv-rev-item">
          <div class="srv-rev-item-top">
            <div class="srv-rev-author">
              <span>${esc(r.nombre || 'Paciente')}</span>
              ${r.verificada ? `<span class="srv-rev-ver"><i class="fa-solid fa-circle-check"></i> Verificada</span>` : ''}
            </div>
            <span class="srv-rev-stars" aria-label="${r.rating || 5} estrellas">${stars}</span>
          </div>
          <p class="srv-rev-text">${esc(r.comentario || '')}</p>
          ${r.respuesta ? `<div class="srv-rev-reply"><strong>Consultorio América:</strong> ${esc(r.respuesta)}</div>` : ''}
        </article>`;
    }).join('');
  }

  let _revCache = [];
  async function cargarResenas() {
    if (!cfg.slug) return;
    try {
      const res = await fetch(`/api/public/reviews?slug=${encodeURIComponent(cfg.slug)}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        _revCache = Array.isArray(data.items) ? data.items : [];
        renderizarResenas(_revCache, data.stats || null);
      }
    } catch {}
  }

  cargarResenas();

  revForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombre = revNombre?.value.trim() || '';
    const comentario = revCom?.value.trim() || '';
    if (nombre.length < 2) {
      revNombre?.focus();
      return Notificacion('Por favor escribe tu nombre.', 'warning');
    }
    if (comentario.length < 5) {
      revCom?.focus();
      return Notificacion('Cuéntanos un poco más en tu recomendación (mín. 5 caracteres).', 'warning');
    }

    const btn = $('srvRevSubmit');
    const stop = wiSpin(btn, true, cfg.lang === 'en' ? 'Posting...' : 'Publicando...');
    try {
      const res = await fetch('/api/public/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          servicioSlug: cfg.slug,
          servicioNombre: cfg.nombre,
          nombre,
          rating: selectedRating,
          comentario,
          lang: cfg.lang || 'es'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'No se pudo publicar tu opinión.');
      }
      if (data.item) _revCache.unshift(data.item);
      renderizarResenas(_revCache, data.stats || {
        total: _revCache.length,
        promedio: _revCache.reduce((a, r) => a + Number(r.rating || 5), 0) / _revCache.length
      });
      revForm.reset();
      selectedRating = 5;
      pintarEstrellasPicker();
      Notificacion(cfg.tRevExito || '¡Gracias por compartir tu experiencia! Tu opinión ya es visible.', 'success');
    } catch (err) {
      Notificacion(err?.message || 'Error al enviar tu reseña.', 'error');
    } finally {
      stop?.();
    }
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initServicioShowcase);
  else initServicioShowcase();
  document.addEventListener('astro:page-load', initServicioShowcase);
}

export default { initServicioShowcase };
