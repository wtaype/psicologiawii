// src/feature/personal/modulos/noticias/noticias.js
// 🎯 Controlador Admin de Noticias y Campañas (Likes + Fechas Locales PC + Delegación en Panel 0 Fugas + Gemini IA)
import {
  obtenerNoticias,
  sincronizarNoticiasD1,
  crearNoticia,
  actualizarNoticia,
  eliminarNoticia,
  resolverUrlCompleta
} from './dataNoticias.js';
import { consultarJsonGemini } from '@servicios/gemini.js';
import { getUsuarioActivo } from '@servicios/firebase.js';
import { wiTip } from '@widev/witip.js';
import { wicopy } from '@widev/copy.js';
import { wiInit } from '@widev/wiinit.js';
import { Notificacion } from '@widev/mensajes.js';
import { formatearFechaParaInput, formatearFechaHora } from '@widev/fecha.js';

const esNoticiaActiva = (a = {}) => ['activo', 'vigente'].includes(String(a?.estadoTipo || 'activo').toLowerCase());
const ESTADO_LABELS = {
  activo: { es: 'Activo · En curso', en: 'Active · Ongoing' },
  suspendido: { es: 'Suspendido · Pausado', en: 'Suspended · Paused' },
  finalizado: { es: 'Finalizado · Concluido', en: 'Finished · Completed' }
};

const toInputDate = (val = '') => String(val || '').replace(/\//g, '-').slice(0, 10);
const addDaysInput = (days = 30, base = new Date()) =>
  formatearFechaParaInput(new Date(base.getTime() + days * 86_400_000));

const extractRelativePath = (fullUrl = '') => {
  if (!fullUrl) return '/imgwii/psicologa-sofia-consulta.webp';
  try { if (fullUrl.startsWith('http')) return new URL(fullUrl).pathname; } catch {}
  return fullUrl;
};

let _onNoticiasEvent = null;

export function initNoticiasAdmin() {
  const panel = document.getElementById('panel-noticias');
  if (!panel || panel.dataset.noticiasInit === 'true') return;
  panel.dataset.noticiasInit = 'true';
  wiTip();

  const $ = (id) => document.getElementById(id);
  const btnCreate = $('btnOpenCreateAd'), modal = $('modalNoticia');
  const btnClose = $('btnCloseAdModal'), btnCancel = $('btnCancelAdModal'), form = $('formNoticia');
  const modalTitleTxt = $('adModalTitleTxt'), previewImg = $('adPreviewImg'), previewBadge = $('adPreviewBadge');
  const previewStatusPill = $('adPreviewStatusPill'), previewStatusTxt = $('adPreviewStatusTxt');
  const inputFlyer = $('inputAdFlyer'), btnCopyUrl = $('btnCopyAdUrl'), btnAddGal = $('btnAddAdGaleria');
  const inputEstado = $('inputAdEstado'), inputPin = $('inputAdPin');
  const inputFechaInicio = $('inputAdFechaInicio'), inputFechaFin = $('inputAdFechaFin');
  const picker = $('adGalleryPicker'), galLista = $('adGaleriaLista'), galCount = $('adGaleriaCount');
  const auditId = $('adAuditId'), auditUser = $('adAuditUser'), auditUpdated = $('adAuditUpdated');
  const tabEs = $('adTabEs'), tabEn = $('adTabEn'), paneEs = $('nt-pane-es'), paneEn = $('nt-pane-en');
  const langHelperText = $('adLangHelperText'), btnGemini = $('btnTraducirGemini');
  const inputTituloEs = $('inputAdTituloEs'), inputBadgeEs = $('inputAdBadgeEs'), inputDescEs = $('inputAdDescEs'), inputWsEs = $('inputAdWsEs');
  const inputTituloEn = $('inputAdTituloEn'), inputBadgeEn = $('inputAdBadgeEn'), inputDescEn = $('inputAdDescEn'), inputWsEn = $('inputAdWsEn');
  const durationPills = panel.querySelectorAll('#adDurationPills .nt-pill-btn');

  if (!btnCreate || !modal) return;

  function setDurationActive(tipo) {
    durationPills.forEach((p) => p.classList.toggle('is-active', p.dataset.duration === tipo));
  }

  function seleccionarDuracion(tipo) {
    setDurationActive(tipo);
    const hoy = formatearFechaParaInput(new Date());
    if (tipo === '7' || tipo === '30') {
      if (inputFechaInicio) inputFechaInicio.value = hoy;
      if (inputFechaFin) inputFechaFin.value = addDaysInput(Number(tipo));
    } else if (tipo === 'unlimited') {
      if (inputFechaInicio) inputFechaInicio.value = hoy;
      if (inputFechaFin) inputFechaFin.value = '';
    }
  }

  durationPills.forEach((btn) => btn.addEventListener('click', () => seleccionarDuracion(btn.dataset.duration)));
  inputFechaInicio?.addEventListener('input', () => setDurationActive('custom'));
  inputFechaFin?.addEventListener('input', () => setDurationActive('custom'));

  function activarTab(esPane = true) {
    tabEs?.classList.toggle('is-active', esPane);
    tabEn?.classList.toggle('is-active', !esPane);
    paneEs?.classList.toggle('is-active', esPane);
    paneEn?.classList.toggle('is-active', !esPane);
    if (langHelperText) {
      langHelperText.innerHTML = esPane
        ? 'Editando campaña en <strong>Español (ES)</strong>'
        : 'English campaign for international clients <strong>(EN)</strong>';
    }
  }

  tabEs?.addEventListener('click', () => activarTab(true));
  tabEn?.addEventListener('click', () => activarTab(false));

  let galeriaActual = ['/imgwii/psicologa-sofia-consulta.webp'];
  let usaDefaultFoto = true;
  const galeriaAltMap = new Map();

  const extractGalSrc = (g) => (typeof g === 'string' ? g : (g?.src || g?.url || ''));
  const normalizarRel = (u = '') => extractRelativePath(String(extractGalSrc(u) || '').trim());

  function syncPickerSeleccionado() {
    const activos = new Set(galeriaActual.map(normalizarRel));
    picker?.querySelectorAll('.nt-gallery-thumb-btn').forEach((btn) => {
      const bRel = normalizarRel(btn.getAttribute('data-src') || '');
      btn.classList.toggle('is-selected', activos.has(bRel));
    });
  }

  function renderizarGaleriaModal(actualizarInput = true) {
    if (!galeriaActual.length) galeriaActual = ['/imgwii/psicologa-sofia-consulta.webp'];
    const portadaFull = resolverUrlCompleta(galeriaActual[0]);
    if (actualizarInput && inputFlyer) inputFlyer.value = portadaFull;
    if (actualizarInput && previewImg) previewImg.src = portadaFull;

    if (galCount) {
      galCount.innerHTML = galeriaActual.length > 1
        ? `<i class="fa-solid fa-images" aria-hidden="true"></i> Carrusel (${galeriaActual.length} fotos)`
        : `<i class="fa-solid fa-image" aria-hidden="true"></i> 1 foto (Portada)`;
    }

    if (galLista) {
      galLista.innerHTML = galeriaActual.map((src, idx) => {
        const full = resolverUrlCompleta(src);
        return `
          <div class="nt-gal-chip ${idx === 0 ? 'is-cover' : ''}">
            <button type="button" class="nt-gal-chip__main" data-gal-promote="${src}" data-witip="${idx === 0 ? 'Portada principal (1)' : 'Clic para poner como portada (1)'}" data-wtipo="top">
              <img src="${full}" alt="Foto ${idx + 1}" class="nt-gal-chip__img" loading="lazy" />
              <span class="nt-gal-chip__num">${idx === 0 ? '1·Portada' : idx + 1}</span>
            </button>
            ${galeriaActual.length > 1 ? `<button type="button" class="nt-gal-chip__del" data-gal-del="${src}" aria-label="Quitar foto ${idx + 1}" data-witip="Quitar del carrusel" data-wtipo="top"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>` : ''}
          </div>`;
      }).join('');
    }
    syncPickerSeleccionado();
    wiTip();
  }

  function setGaleriaInicial(cover, lista = [], esDefault = false) {
    usaDefaultFoto = esDefault;
    galeriaAltMap.clear();
    (Array.isArray(lista) ? lista : []).forEach((g) => {
      const rel = normalizarRel(g);
      const alt = typeof g === 'object' ? String(g?.alt || '').trim() : '';
      if (rel && alt) galeriaAltMap.set(rel, alt);
    });
    const base = normalizarRel(cover || '/imgwii/psicologa-sofia-consulta.webp');
    const extras = (Array.isArray(lista) ? lista : []).map(normalizarRel).filter(Boolean);
    galeriaActual = Array.from(new Set([base, ...extras].filter(Boolean)));
    renderizarGaleriaModal(true);
  }

  picker?.addEventListener('click', (e) => {
    const btn = e.target.closest('.nt-gallery-thumb-btn');
    if (!btn) return;
    const rel = normalizarRel(btn.dataset.src);
    if (!rel) return;
    if (usaDefaultFoto) {
      usaDefaultFoto = false;
      galeriaActual = [rel];
    } else if (galeriaActual.includes(rel)) {
      if (galeriaActual.length > 1) {
        galeriaActual = galeriaActual.filter((u) => u !== rel);
      }
    } else {
      galeriaActual = [...galeriaActual, rel];
    }
    renderizarGaleriaModal(true);
  });

  galLista?.addEventListener('click', (e) => {
    const btnDel = e.target.closest('[data-gal-del]');
    if (btnDel) {
      const target = btnDel.dataset.galDel;
      if (galeriaActual.length > 1) {
        galeriaActual = galeriaActual.filter((u) => u !== target);
        renderizarGaleriaModal(true);
      }
      return;
    }
    const btnPromote = e.target.closest('[data-gal-promote]');
    if (btnPromote) {
      const target = btnPromote.dataset.galPromote;
      usaDefaultFoto = false;
      galeriaActual = [target, ...galeriaActual.filter((u) => u !== target)];
      renderizarGaleriaModal(true);
    }
  });

  btnAddGal?.addEventListener('click', () => {
    const val = inputFlyer?.value.trim() || '';
    if (!val) return Notificacion('Pega o ingresa una URL de imagen primero.', 'warning');
    const rel = normalizarRel(val);
    if (usaDefaultFoto) {
      usaDefaultFoto = false;
      galeriaActual = [rel];
      renderizarGaleriaModal(true);
      return;
    }
    if (galeriaActual.includes(rel)) {
      return Notificacion('Esa imagen ya forma parte del carrusel.', 'info');
    }
    galeriaActual = [...galeriaActual, rel];
    renderizarGaleriaModal(true);
    Notificacion(`Foto agregada al carrusel (${galeriaActual.length}).`, 'success');
  });

  inputFlyer?.addEventListener('input', () => {
    const val = inputFlyer.value.trim();
    if (previewImg && val) previewImg.src = resolverUrlCompleta(val);
  });

  btnCopyUrl?.addEventListener('click', () => {
    if (inputFlyer?.value) wicopy(inputFlyer.value, btnCopyUrl);
  });

  inputBadgeEs?.addEventListener('input', () => {
    if (previewBadge) previewBadge.textContent = inputBadgeEs.value || 'Evaluación Clínica';
  });

  function actualizarPreviewEstado(val) {
    if (!previewStatusTxt) return;
    previewStatusPill?.classList.remove('nt-preview-status-pill--suspended', 'nt-preview-status-pill--done');
    if (val === 'activo') previewStatusTxt.textContent = 'Activo';
    else if (val === 'suspendido') { previewStatusTxt.textContent = 'Suspendido'; previewStatusPill?.classList.add('nt-preview-status-pill--suspended'); }
    else { previewStatusTxt.textContent = 'Finalizado'; previewStatusPill?.classList.add('nt-preview-status-pill--done'); }
  }

  inputEstado?.addEventListener('change', () => actualizarPreviewEstado(inputEstado.value));

  function abrirModal(ad = null) {
    modal.classList.add('is-open');
    activarTab(true);
    const hoyStr = formatearFechaParaInput(new Date());
    const finDefault = addDaysInput(30);

    if (ad) {
      if (modalTitleTxt) modalTitleTxt.textContent = 'Editar Campaña de Noticia';
      $('inputAdId').value = ad.id;

      if (inputTituloEs) inputTituloEs.value = ad.titulo?.es || ad.titulo || '';
      if (inputBadgeEs) inputBadgeEs.value = ad.badge?.es || ad.badge || '';
      if (inputDescEs) inputDescEs.value = ad.descripcion?.es || ad.descripcion || '';
      if (inputWsEs) inputWsEs.value = ad.wsMsg?.es || ad.wsMsg || '';
      if (inputTituloEn) inputTituloEn.value = ad.titulo?.en || '';
      if (inputBadgeEn) inputBadgeEn.value = ad.badge?.en || '';
      if (inputDescEn) inputDescEn.value = ad.descripcion?.en || '';
      if (inputWsEn) inputWsEn.value = ad.wsMsg?.en || '';

      const tipo = String(ad.estadoTipo || 'activo').toLowerCase();
      if (inputEstado) inputEstado.value = tipo;
      actualizarPreviewEstado(tipo);

      const fIni = toInputDate(ad.fechaInicio) || hoyStr;
      const fFin = ad.fechaFin === '' ? '' : (toInputDate(ad.fechaFin) || finDefault);
      if (inputPin) inputPin.checked = Boolean(ad.pin);
      if (inputFechaInicio) inputFechaInicio.value = fIni;
      if (inputFechaFin) inputFechaFin.value = fFin;

      if (!fFin) setDurationActive('unlimited');
      else {
        const diff = Math.round((new Date(fFin).getTime() - new Date(fIni).getTime()) / 86_400_000);
        setDurationActive(diff >= 6 && diff <= 8 ? '7' : (diff >= 28 && diff <= 32 ? '30' : 'custom'));
      }

      if (auditId) auditId.textContent = `ID: ${ad.id}`;
      if (auditUser) auditUser.textContent = `UID: ${ad.userId || getUsuarioActivo()?.uid || '—'}`;
      if (auditUpdated) auditUpdated.textContent = `Actualizado: ${formatearFechaHora(ad.actualizado)}`;

      setGaleriaInicial(ad.flyerImg || ad.thumbImg || '/imgwii/psicologa-sofia-consulta.webp', ad.galeria || [], false);
      if (previewBadge) previewBadge.textContent = ad.badge?.es || 'Evaluación Clínica';
    } else {
      if (modalTitleTxt) modalTitleTxt.textContent = 'Crear Nueva Campaña de Noticia';
      form?.reset();
      $('inputAdId').value = '';
      if (inputEstado) inputEstado.value = 'activo';
      actualizarPreviewEstado('activo');
      if (inputPin) inputPin.checked = false;
      seleccionarDuracion('30');

      if (auditId) auditId.textContent = 'ID: nuevo';
      if (auditUser) auditUser.textContent = `UID: ${getUsuarioActivo()?.uid || '—'}`;
      if (auditUpdated) auditUpdated.textContent = 'Fecha: ahora';

      setGaleriaInicial('/imgwii/psicologa-sofia-consulta.webp', [], true);
      if (previewBadge) previewBadge.textContent = 'Evaluación Clínica';
    }
  }

  const cerrarModal = () => modal.classList.remove('is-open');
  btnCreate.addEventListener('click', () => abrirModal());
  btnClose?.addEventListener('click', cerrarModal);
  btnCancel?.addEventListener('click', cerrarModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) cerrarModal(); });

  btnGemini?.addEventListener('click', async () => {
    const titulo = inputTituloEs?.value.trim() || '';
    const badge = inputBadgeEs?.value.trim() || '';
    const desc = inputDescEs?.value.trim() || '';
    const ws = inputWsEs?.value.trim() || '';
    if (!titulo && !desc) return Notificacion('Redacta primero el título o descripción en español para traducir.', 'warning');

    btnGemini.disabled = true;
    btnGemini.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> <span>Traduciendo...</span>';
    try {
      const res = await consultarJsonGemini({
        prompt: `Traduce con precisión clínica y empatía terapéutica los siguientes campos de una campaña oficial (Lic. Sofía Reynaga, C.Ps.P. 49425, Lima Perú).
Devuelve estrictamente JSON: {"tituloEn":"...","badgeEn":"...","descripcionEn":"...","wsMsgEn":"..."}
Campos ES:
- Título: ${titulo}
- Especialidad: ${badge}
- Descripción: ${desc}
- WhatsApp: ${ws}`,
        systemInstruction: 'Especialista bilingüe en traducción clínica. Responde ÚNICAMENTE con el objeto JSON solicitado.'
      });
      if (res) {
        if (res.tituloEn && inputTituloEn) inputTituloEn.value = res.tituloEn;
        if (res.badgeEn && inputBadgeEn) inputBadgeEn.value = res.badgeEn;
        if (res.descripcionEn && inputDescEn) inputDescEn.value = res.descripcionEn;
        if (res.wsMsgEn && inputWsEn) inputWsEn.value = res.wsMsgEn;
        activarTab(false);
        Notificacion('✨ Campaña traducida al inglés con IA.', 'success');
      }
    } catch (err) {
      Notificacion('Error al conectar con Gemini IA: ' + (err.message || 'Error'), 'error');
    } finally {
      btnGemini.disabled = false;
      btnGemini.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> <span>Traducir con IA</span>';
    }
  });

  function renderizarListaAdmin(lista = []) {
    const ul = panel.querySelector('.noticias-admin-list');
    if (!ul) return;

    ul.innerHTML = lista.map((ad) => {
      const estadoTipo = String(ad.estadoTipo || 'activo').toLowerCase();
      const isActivo = esNoticiaActiva(ad);
      const isPinned = Boolean(ad.pin);
      const tituloTxt = ad.titulo?.es || ad.titulo || '';
      const badgeTxt = ad.badge?.es || ad.badge || 'Evaluación Clínica';
      const estadoTxt = ad.estado?.es || ad.estado || (isActivo ? 'Activo' : 'Finalizado');
      const fechaTxt = ad.fecha?.es || ad.fecha || 'Reciente';
      const datesRange = ad.fechaInicio ? `${ad.fechaInicio} al ${ad.fechaFin || 'indefinido'}` : fechaTxt;

      const galCountItem = Array.isArray(ad.galeria) ? ad.galeria.length : 0;

      return `
        <li class="noticias-admin-item">
          <div class="noticias-admin-thumb-wrap">
            <img src="${ad.thumbImg || ad.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'}" alt="${tituloTxt}" class="noticias-admin-thumb" loading="lazy" />
            ${isPinned ? '<span class="noticias-admin-pin-badge" title="Fijado en portada"><i class="fa-solid fa-thumbtack" aria-hidden="true"></i></span>' : ''}
            ${galCountItem > 1 ? `<span class="noticias-admin-multi-badge" title="Carrusel ${galCountItem} fotos"><i class="fa-solid fa-images" aria-hidden="true"></i> ${galCountItem}</span>` : ''}
          </div>
          <div class="noticias-admin-info">
            <div class="noticias-admin-title-row">
              <h4 class="noticias-admin-title">${tituloTxt}</h4>
              <span class="noticias-admin-category-pill">${badgeTxt}</span>
            </div>
            <div class="noticias-admin-meta">
              <span><i class="fa-regular fa-clock" aria-hidden="true"></i> ${datesRange}</span>
              <span>·</span>
              <span title="Me gusta acumulados"><i class="fa-solid fa-heart" style="color:#fe0149;" aria-hidden="true"></i> ${Number(ad.likes || 0).toLocaleString()}</span>
              <span>·</span>
              <span class="status-tag status-tag--${estadoTipo}">${estadoTxt}</span>
            </div>
          </div>
          <div class="noticias-admin-actions">
            <button type="button" class="noticias-admin-btn-action ${isPinned ? 'is-pinned' : ''}" data-quick-pin="${ad.id}" data-witip="${isPinned ? 'Desfijar de portada' : 'Fijar en primer lugar (Pin)'}" data-wtipo="top"><i class="fa-solid fa-thumbtack" aria-hidden="true"></i></button>
            <button type="button" class="noticias-admin-btn-action ${isActivo ? 'is-active-btn' : 'is-paused-btn'}" data-quick-status="${ad.id}" data-witip="${isActivo ? 'Pausar campaña' : 'Activar campaña'}" data-wtipo="top"><i class="fa-solid ${isActivo ? 'fa-circle-check' : 'fa-circle-pause'}" aria-hidden="true"></i></button>
            <button type="button" class="noticias-admin-btn-action" data-quick-renew="${ad.id}" data-witip="Renovar vigencia (+30 días)" data-wtipo="top"><i class="fa-solid fa-calendar-plus" aria-hidden="true"></i></button>
            <button type="button" class="noticias-admin-btn-action" data-edit-ad="${ad.id}" data-witip="Editar ficha completa" data-wtipo="top"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>
            <button type="button" class="noticias-admin-btn-action noticias-admin-btn-action--del" data-del-ad="${ad.id}" data-witip="Eliminar campaña" data-wtipo="top"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
          </div>
        </li>`;
    }).join('');

    const activos = lista.filter(esNoticiaActiva).length;
    const fijados = lista.filter((a) => a.pin).length;
    if ($('kpiActivosCount')) $('kpiActivosCount').textContent = `${activos} / ${lista.length}`;
    if ($('kpiPinnedCount')) $('kpiPinnedCount').textContent = `${fijados} destacados`;
    if ($('kpiTotalCount')) $('kpiTotalCount').textContent = `${lista.length} registradas`;
    const statsPill = panel.querySelector('.noticias-table-header .noticias-admin-stats-pill');
    if (statsPill) statsPill.innerHTML = `<i class="fa-solid fa-list" aria-hidden="true"></i> ${lista.length} campañas`;
    wiTip();
  }

  function refrescarGaleriaPicker(lista = []) {
    if (!picker) return;
    const imgMap = new Map();
    lista.forEach((ad) => {
      const label = ad.titulo?.es || ad.titulo || 'Campaña';
      const src = ad.flyerImg || ad.thumbImg;
      if (src && !imgMap.has(src)) imgMap.set(src, label);
      (Array.isArray(ad.galeria) ? ad.galeria : []).forEach((g) => {
        const gUrl = extractGalSrc(g);
        const gAlt = typeof g === 'object' ? String(g?.alt || '').trim() : '';
        if (gUrl && !imgMap.has(gUrl)) imgMap.set(gUrl, gAlt || label);
      });
    });
    picker.querySelectorAll('.nt-gallery-thumb-btn').forEach((btn) => {
      const src = btn.getAttribute('data-src');
      const tip = btn.getAttribute('data-witip') || btn.getAttribute('title') || 'Imagen';
      if (src && !imgMap.has(src)) imgMap.set(src, tip);
    });
    picker.innerHTML = Array.from(imgMap.entries()).map(([src, label]) => `
      <button type="button" class="nt-gallery-thumb-btn" data-src="${src}" data-witip="${label}" data-wtipo="top">
        <img src="${src}" alt="${label}" class="nt-gallery-thumb-img" loading="lazy" />
      </button>`).join('');
    syncPickerSeleccionado();
  }

  if (_onNoticiasEvent) window.removeEventListener('wi:noticias-actualizado', _onNoticiasEvent);
  _onNoticiasEvent = (e) => {
    if (Array.isArray(e.detail)) {
      renderizarListaAdmin(e.detail);
      refrescarGaleriaPicker(e.detail);
    }
  };
  window.addEventListener('wi:noticias-actualizado', _onNoticiasEvent);

  const listaInicial = obtenerNoticias();
  if (listaInicial.length) {
    renderizarListaAdmin(listaInicial);
    refrescarGaleriaPicker(listaInicial);
  }
  sincronizarNoticiasD1().then((act) => {
    if (Array.isArray(act) && act.length) {
      renderizarListaAdmin(act);
      refrescarGaleriaPicker(act);
    }
  }).catch(() => {});

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('inputAdId')?.value || '';
    const tituloEs = inputTituloEs?.value.trim() || 'Nueva Campaña';
    const tituloEn = inputTituloEn?.value.trim() || tituloEs;
    const badgeEs = inputBadgeEs?.value.trim() || 'Evaluación Clínica';
    const badgeEn = inputBadgeEn?.value.trim() || badgeEs;
    const descEs = inputDescEs?.value.trim() || '';
    const descEn = inputDescEn?.value.trim() || descEs;
    const wsEs = inputWsEs?.value.trim() || 'Hola Lic. Sofía, vi la campaña y deseo agendar una consulta.';
    const wsEn = inputWsEn?.value.trim() || wsEs;
    const estadoTipo = inputEstado?.value || 'activo';
    const fInicio = (inputFechaInicio?.value || '').replace(/-/g, '/');
    const fFin = (inputFechaFin?.value || '').replace(/-/g, '/');
    const flyerRel = normalizarRel(inputFlyer?.value.trim() || '');
    const galeriaFinal = Array.from(new Set([
      flyerRel,
      ...(galeriaActual.length > 1 ? galeriaActual.slice(1).map(normalizarRel) : [])
    ].filter(Boolean))).map((src) => ({ src, alt: galeriaAltMap.get(src) || '' }));

    const adData = {
      titulo: { es: tituloEs, en: tituloEn },
      badge: { es: badgeEs, en: badgeEn },
      descripcion: { es: descEs, en: descEn },
      wsMsg: { es: wsEs, en: wsEn },
      estadoTipo,
      pin: Boolean(inputPin?.checked),
      fechaInicio: fInicio,
      fechaFin: fFin,
      estado: ESTADO_LABELS[estadoTipo] || ESTADO_LABELS.activo,
      fecha: {
        es: fInicio ? `${fInicio} al ${fFin || 'indefinido'}` : 'Vigente',
        en: fInicio ? `${fInicio} to ${fFin || 'open'}` : 'Active'
      },
      flyerImg: flyerRel,
      thumbImg: flyerRel,
      galeria: galeriaFinal,
      userId: getUsuarioActivo()?.uid || ''
    };

    cerrarModal();
    if (id) await actualizarNoticia(id, adData);
    else await crearNoticia(adData);
  });

  // Delegación O(1) acotada a #panel-noticias (0 fugas globales en document al navegar en SPA)
  panel.addEventListener('click', async (e) => {
    const btnPin = e.target.closest('[data-quick-pin]');
    if (btnPin) {
      const target = obtenerNoticias().find((a) => a.id === btnPin.dataset.quickPin);
      if (target) await actualizarNoticia(target.id, { pin: !target.pin });
      return;
    }

    const btnStatus = e.target.closest('[data-quick-status]');
    if (btnStatus) {
      const target = obtenerNoticias().find((a) => a.id === btnStatus.dataset.quickStatus);
      if (target) {
        const nuevoTipo = esNoticiaActiva(target) ? 'suspendido' : 'activo';
        await actualizarNoticia(target.id, { estadoTipo: nuevoTipo, estado: ESTADO_LABELS[nuevoTipo] });
      }
      return;
    }

    const btnRenew = e.target.closest('[data-quick-renew]');
    if (btnRenew) {
      const target = obtenerNoticias().find((a) => a.id === btnRenew.dataset.quickRenew);
      if (target) {
        const hoy = formatearFechaParaInput(new Date()).replace(/-/g, '/');
        const fin = addDaysInput(30).replace(/-/g, '/');
        await actualizarNoticia(target.id, {
          estadoTipo: 'activo',
          fechaInicio: hoy,
          fechaFin: fin,
          fecha: { es: `${hoy} al ${fin}`, en: `${hoy} to ${fin}` },
          estado: ESTADO_LABELS.activo
        });
      }
      return;
    }

    const btnDel = e.target.closest('[data-del-ad]');
    if (btnDel) {
      if (confirm('¿Deseas eliminar esta campaña?')) await eliminarNoticia(btnDel.dataset.delAd);
      return;
    }

    const btnEdit = e.target.closest('[data-edit-ad]');
    if (btnEdit) {
      const target = obtenerNoticias().find((a) => a.id === btnEdit.dataset.editAd);
      if (target) abrirModal(target);
    }
  });
}

wiInit(initNoticiasAdmin);
