// src/feature/personal/modulos/productos/modales/modalProducto.js
// Controlador del Modal Split (Inicio | Página | Galería | SEO · R2 WebP · Slug Cruzado · Gemini IA)

import { wiModal, cerrarModal } from '@widev/modales.js';
import { Notificacion } from '@widev/mensajes.js';
import { wiTip } from '@widev/witip.js';
import { hoySlash } from '@widev/fecha.js';
import { wiSpin } from '@widev/spin.js';
import { resolverUrlCompleta, datosNegocio } from '@/negocio.js';
import { subirImagenR2 } from '@core/servicios/r2Storage.js';
import { traducirPaqueteServicio } from '@core/servicios/traductor.js';
import {
  IDIOMAS_DISPONIBLES,
  GARANTIAS_DEFAULT,
  generarSlug,
  generarSiguienteServicioId,
  validarSlugServicio,
  normalizarProducto,
  obtenerProductosLocal,
  guardarServicioD1
} from '../dataProductos.js';

export { resolverUrlCompleta };
export const MODAL_ID = 'prModalBackdrop';

const FLAGS_SVG = {
  es: '<svg class="pr-lang-flag-svg" viewBox="0 0 20 14" aria-hidden="true"><rect width="20" height="14" fill="#c60b1e"/><rect y="3.5" width="20" height="7" fill="#ffc400"/></svg>',
  en: '<svg class="pr-lang-flag-svg" viewBox="0 0 20 14" aria-hidden="true"><rect width="20" height="14" fill="#b22234"/><path d="M0 3h20M0 7h20M0 11h20" stroke="#fff" stroke-width="1.6"/><rect width="9" height="7.5" fill="#3c3b6e"/></svg>'
};

let _modalReady = false;
let _editDoc = null;
let _activeSubtab = 'inicio';
let _activeLang = 'es';
let _slugManual = false;
let _draft = null;

const $ = (id) => document.getElementById(id);
const esc = (s = '') => String(s || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export function normalizarUrlParaGuardar(urlRaw = '') {
  const val = String(urlRaw || '').trim();
  if (!val) return '/imgwii/servicios/psicoterapia-individual.webp';
  try {
    const u = new URL(val);
    if (u.origin === window.location.origin) return u.pathname + u.search + u.hash;
  } catch {}
  return val;
}

function pintarPreviewImg(urlRaw = '') {
  const img = $('prModalPreviewImg');
  const empty = $('prModalPreviewEmpty');
  const link = $('prLinkImgPreview');
  if (!img || !empty) return;

  const url = String(urlRaw || '').trim();
  if (link) link.href = resolverUrlCompleta(url || '/imgwii/servicios/psicoterapia-individual.webp');
  if (!url) {
    img.hidden = true;
    empty.hidden = false;
    return;
  }
  empty.hidden = true;
  img.hidden = false;
  img.src = resolverUrlCompleta(url);
}

function crearBorradorVacio(base = {}) {
  const norm = normalizarProducto(base);
  const langState = {};
  for (const { code } of IDIOMAS_DISPONIBLES) {
    const fb = code === 'es' ? norm : {};
    const garDef = GARANTIAS_DEFAULT[code] || GARANTIAS_DEFAULT.es;
    langState[code] = {
      nombre: String(norm.nombre?.[code] || ''),
      tituloLargo: String(norm.tituloLargo?.[code] || ''),
      descripcion: String(norm.descripcion?.[code] || ''),
      badge: String(norm.badge?.[code] || (code === 'es' ? 'Servicio Clínico' : 'Clinical Service')),
      badgeIzq: String(norm.badgeIzq?.[code] || ''),
      badgeDer: String(norm.badgeDer?.[code] || ''),
      duracion: String(norm.duracion?.[code] || (code === 'es' ? '45 - 60 min' : '45 - 60 mins')),
      modalidad: String(norm.modalidad?.[code] || (code === 'es' ? 'Presencial y Online' : 'In-Person & Online')),
      publico: String(norm.publico?.[code] || (code === 'es' ? 'Adolescentes y Adultos' : 'Teens & Adults')),
      enfoque: String(norm.enfoque?.[code] || (code === 'es' ? 'Cognitivo Conductual / ACT' : 'Cognitive Behavioral / ACT')),
      garantias: Array.isArray(norm.garantias?.[code]) && norm.garantias[code].length
        ? [...norm.garantias[code]]
        : (code === 'es' ? [...garDef] : []),
      sobreExperiencia: Array.isArray(norm.sobreExperiencia?.[code]) ? [...norm.sobreExperiencia[code]] : [],
      proceso: Array.isArray(norm.proceso?.[code]) ? norm.proceso[code].map((p) => ({ ...p })) : [],
      noIncluye: Array.isArray(norm.noIncluye?.[code]) ? [...norm.noIncluye[code]] : [],
      faqs: Array.isArray(norm.faqs?.[code]) ? norm.faqs[code].map((f) => ({ ...f })) : [],
      seo: {
        titulo: String(norm.seo?.[code]?.titulo || ''),
        descripcion: String(norm.seo?.[code]?.descripcion || ''),
        keywords: String(norm.seo?.[code]?.keywords || '')
      }
    };
    if (fb && !langState[code].garantias.length && Array.isArray(norm.garantias?.[code])) {
      langState[code].garantias = [...norm.garantias[code]];
    }
  }
  return {
    langs: langState,
    galeria: Array.isArray(norm.galeria) ? norm.galeria.map((g) => ({ ...g })) : [],
    paquetes: Array.isArray(norm.paquetes) ? norm.paquetes.map((pk) => ({
      id: pk.id || `pack-${Date.now()}`,
      sesiones: Number(pk.sesiones || 1),
      precioPEN: Number(pk.precioPEN ?? norm.precioPEN),
      label: { ...(typeof pk.label === 'object' ? pk.label : { es: String(pk.label || ''), en: String(pk.label || '') }) }
    })) : [],
    horarios: Array.isArray(norm.horarios) && norm.horarios.length
      ? [...norm.horarios]
      : ['09:00', '10:30', '12:00', '15:00', '16:30', '18:00']
  };
}

function getLangDraft(code = _activeLang) {
  if (!_draft.langs[code]) {
    _draft.langs[code] = {
      nombre: '', tituloLargo: '', descripcion: '', badge: '', badgeIzq: '', badgeDer: '',
      duracion: '', modalidad: '', publico: '', enfoque: '',
      garantias: [], sobreExperiencia: [], proceso: [], noIncluye: [], faqs: [],
      seo: { titulo: '', descripcion: '', keywords: '' }
    };
  }
  return _draft.langs[code];
}

function actualizarSerpPreview() {
  const L = getLangDraft();
  const slug = generarSlug($('prFormSlug')?.value || L.nombre || 'nuevo-servicio');
  const dominio = String(datosNegocio?.linkweb || 'https://consultorioamerica.com').replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const prefijo = _activeLang === 'es' ? '' : `${_activeLang} › `;
  const t = L.seo.titulo || L.tituloLargo || L.nombre || 'Servicio Psicológico';
  const d = L.seo.descripcion || L.descripcion || 'Atención psicológica ética presencial en Lima y online por Google Meet.';

  if ($('prSerpUrl')) $('prSerpUrl').textContent = `${dominio} › ${prefijo}${slug}`;
  if ($('prSerpTitle')) $('prSerpTitle').textContent = t;
  if ($('prSerpDesc')) $('prSerpDesc').textContent = d;
  if ($('prSeoTituloCnt')) $('prSeoTituloCnt').textContent = `${(L.seo.titulo || '').length}/65`;
  if ($('prSeoDescCnt')) $('prSeoDescCnt').textContent = `${(L.seo.descripcion || '').length}/160`;
  if ($('prModalSubUrl')) $('prModalSubUrl').textContent = `URL: ${_activeLang === 'es' ? '' : '/' + _activeLang}/${slug}/`;
}

function validarSlugLive() {
  const inSlug = $('prFormSlug');
  const indicator = $('prSlugStatusIndicator');
  if (!inSlug) return true;
  const val = inSlug.value.trim();
  const res = validarSlugServicio(val, _editDoc?.id || _editDoc?.servicioId || '');
  if (indicator) {
    indicator.className = `pr-slug-status ${res.disponible ? 'is-available' : 'is-taken'}`;
    indicator.innerHTML = res.disponible
      ? '<i class="fa-solid fa-circle-check"></i>'
      : '<i class="fa-solid fa-circle-xmark"></i>';
    indicator.setAttribute('data-witip', res.mensaje);
  }
  wiTip();
  actualizarSerpPreview();
  return res.disponible;
}

function renderLangPills() {
  const box = $('prLangPills');
  if (!box) return;
  box.innerHTML = IDIOMAS_DISPONIBLES.map((l) => `
    <button type="button" class="pr-lang-pill ${l.code === _activeLang ? 'active' : ''}" data-lang="${l.code}" data-witip="${esc(l.nombre)}" data-wtipo="top">
      ${FLAGS_SVG[l.code] || '<i class="fa-solid fa-globe"></i>'}
      <span>${l.code.toUpperCase()}</span>
    </button>`).join('');
}

function renderSimpleStringList(containerId, arr = [], keyName, placeholder = '') {
  const box = $(containerId);
  if (!box) return;
  if (!arr.length) {
    box.innerHTML = `<div class="pr-empty-mini">Sin elementos aún. Haz clic en "+ Agregar".</div>`;
    return;
  }
  const badgeCls = keyName === 'garantias'
    ? 'is-ok'
    : (keyName === 'sobreExperiencia' ? 'is-rose' : (keyName === 'noIncluye' ? 'is-amber' : ''));
  const badgeInner = (i) => keyName === 'garantias'
    ? '<i class="fa-solid fa-check"></i>'
    : (keyName === 'noIncluye' ? '<i class="fa-solid fa-minus"></i>' : String(i + 1));

  box.innerHTML = arr.map((val, i) => `
    <div class="pr-dyn-row" data-list-key="${keyName}" data-idx="${i}">
      <span class="pr-dyn-num ${badgeCls}">${badgeInner(i)}</span>
      ${keyName === 'sobreExperiencia'
        ? `<textarea class="pr-f-textarea pr-dyn-input" rows="3" data-field="val" placeholder="${esc(placeholder)}">${esc(val)}</textarea>`
        : `<input type="text" class="pr-f-input pr-dyn-input" data-field="val" value="${esc(val)}" placeholder="${esc(placeholder)}" />`}
      <button type="button" class="pr-del-row" data-del-row="${keyName}:${i}" title="Eliminar"><i class="fa-solid fa-trash-can"></i></button>
    </div>`).join('');
}

function renderProcesoList() {
  const box = $('prListProceso');
  const arr = getLangDraft().proceso;
  if (!box) return;
  if (!arr.length) {
    box.innerHTML = `<div class="pr-empty-mini">Sin pasos configurados. Agrega el paso 01 del proceso terapéutico.</div>`;
    return;
  }
  box.innerHTML = arr.map((p, i) => `
    <div class="pr-dyn-card" data-list-key="proceso" data-idx="${i}">
      <div class="pr-dyn-card-top">
        <span class="pr-dyn-num is-info"><i class="fa-solid fa-shoe-prints"></i></span>
        <input type="text" class="pr-f-input pr-w-sm pr-dyn-input" data-field="fase" value="${esc(p.fase || `Paso 0${i + 1}`)}" placeholder="Paso 0${i + 1}" />
        <input type="text" class="pr-f-input pr-w-sm pr-dyn-input" data-field="hora" value="${esc(p.hora || '')}" placeholder="Sesión 1 / 50 min" />
        <input type="text" class="pr-f-input pr-flex-1 pr-dyn-input" data-field="titulo" value="${esc(p.titulo || '')}" placeholder="Título de la etapa" />
        <button type="button" class="pr-del-row" data-del-row="proceso:${i}" title="Eliminar paso"><i class="fa-solid fa-trash-can"></i></button>
      </div>
      <textarea class="pr-f-textarea pr-dyn-input" rows="2" data-field="desc" placeholder="Descripción clara de lo que ocurre en esta etapa...">${esc(p.desc || '')}</textarea>
    </div>`).join('');
}

function renderFaqsList() {
  const box = $('prListFaqs');
  const arr = getLangDraft().faqs;
  if (!box) return;
  if (!arr.length) {
    box.innerHTML = `<div class="pr-empty-mini">Sin preguntas frecuentes aún.</div>`;
    return;
  }
  box.innerHTML = arr.map((f, i) => `
    <div class="pr-dyn-card" data-list-key="faqs" data-idx="${i}">
      <div class="pr-dyn-card-top">
        <span class="pr-dyn-num is-purple"><i class="fa-solid fa-question"></i></span>
        <input type="text" class="pr-f-input pr-flex-1 pr-dyn-input" data-field="q" value="${esc(f.q || '')}" placeholder="Pregunta frecuente de pacientes..." />
        <button type="button" class="pr-del-row" data-del-row="faqs:${i}" title="Eliminar FAQ"><i class="fa-solid fa-trash-can"></i></button>
      </div>
      <textarea class="pr-f-textarea pr-dyn-input" rows="2" data-field="a" placeholder="Respuesta clara y empática...">${esc(f.a || '')}</textarea>
    </div>`).join('');
}

function renderPaquetesList() {
  const box = $('prListPaquetes');
  if (!box) return;
  if (!_draft.paquetes.length) {
    box.innerHTML = `<div class="pr-empty-mini">Sin opciones personalizadas (la calculadora usará sesiones unitarias al precio base S/).</div>`;
    return;
  }
  box.innerHTML = _draft.paquetes.map((pk, i) => `
    <div class="pr-dyn-row pr-pack-row" data-list-key="paquetes" data-idx="${i}">
      <span class="pr-dyn-num is-amber"><i class="fa-solid fa-ticket"></i></span>
      <input type="text" class="pr-f-input pr-flex-1 pr-dyn-input" data-field="label" value="${esc(pk.label?.[_activeLang] || pk.label?.es || '')}" placeholder="Ej: Pack 4 Sesiones (Mensual · Ahorro)" />
      <input type="number" min="1" class="pr-f-input pr-w-xs pr-dyn-input" data-field="sesiones" value="${pk.sesiones || 1}" title="N° de sesiones" />
      <input type="number" min="0" step="1" class="pr-f-input pr-w-sm pr-dyn-input" data-field="precioPEN" value="${pk.precioPEN ?? 85}" title="Precio Total S/" />
      <button type="button" class="pr-del-row" data-del-row="paquetes:${i}" title="Eliminar opción"><i class="fa-solid fa-trash-can"></i></button>
    </div>`).join('');
}

function renderGaleriaList() {
  const box = $('prListGaleria');
  if ($('prGaleriaCount')) $('prGaleriaCount').textContent = String(_draft.galeria.length);
  if (!box) return;
  if (!_draft.galeria.length) {
    box.innerHTML = `<div class="pr-empty-mini">Sin fotos en galería aún. Sube imágenes WebP a R2 o agrega una URL manual.</div>`;
    return;
  }
  box.innerHTML = _draft.galeria.map((g, i) => `
    <div class="pr-dyn-row pr-gal-row" data-list-key="galeria" data-idx="${i}">
      <img src="${esc(resolverUrlCompleta(g.src))}" alt="${esc(g.alt || '')}" class="pr-gal-thumb" loading="lazy" />
      <div class="pr-gal-fields">
        <input type="text" class="pr-f-input pr-f-input-url pr-dyn-input" data-field="src" value="${esc(g.src)}" placeholder="/imgwii/... o https://..." />
        <input type="text" class="pr-f-input pr-dyn-input" data-field="alt" value="${esc(g.alt || '')}" placeholder="Texto alternativo SEO de la fotografía..." />
      </div>
      <div class="pr-gal-actions">
        <button type="button" class="pr-move-row" data-move-gal="${i}:-1" title="Subir"><i class="fa-solid fa-chevron-up"></i></button>
        <button type="button" class="pr-move-row" data-move-gal="${i}:1" title="Bajar"><i class="fa-solid fa-chevron-down"></i></button>
        <button type="button" class="pr-del-row" data-del-row="galeria:${i}" title="Eliminar foto"><i class="fa-solid fa-trash-can"></i></button>
      </div>
    </div>`).join('');
}

function renderCamposIdiomaActual() {
  const L = getLangDraft();
  document.querySelectorAll('.pr-cur-lang').forEach((el) => { el.textContent = _activeLang.toUpperCase(); });
  if ($('prF_badge')) $('prF_badge').value = L.badge;
  if ($('prF_badgeIzq')) $('prF_badgeIzq').value = L.badgeIzq;
  if ($('prF_badgeDer')) $('prF_badgeDer').value = L.badgeDer;
  if ($('prF_nombre')) $('prF_nombre').value = L.nombre;
  if ($('prF_tituloLargo')) $('prF_tituloLargo').value = L.tituloLargo;
  if ($('prF_descripcion')) $('prF_descripcion').value = L.descripcion;
  if ($('prF_duracion')) $('prF_duracion').value = L.duracion;
  if ($('prF_modalidad')) $('prF_modalidad').value = L.modalidad;
  if ($('prF_publico')) $('prF_publico').value = L.publico;
  if ($('prF_enfoque')) $('prF_enfoque').value = L.enfoque;
  if ($('prF_seoTitulo')) $('prF_seoTitulo').value = L.seo.titulo;
  if ($('prF_seoDesc')) $('prF_seoDesc').value = L.seo.descripcion;
  if ($('prF_seoKw')) $('prF_seoKw').value = L.seo.keywords;

  renderSimpleStringList('prListGarantias', L.garantias, 'garantias', 'Ej: Espacio seguro y 100% confidencial');
  renderSimpleStringList('prListSobre', L.sobreExperiencia, 'sobreExperiencia', 'Párrafo descriptivo sobre el enfoque clínico...');
  renderSimpleStringList('prListNoIncluye', L.noIncluye, 'noIncluye', 'Ej: Prescripción de medicación psiquiátrica...');
  renderProcesoList();
  renderFaqsList();
  renderPaquetesList();
  renderGaleriaList();
  actualizarSerpPreview();
  actualizarResumenPagina();
}

function actualizarResumenPagina() {
  const L = getLangDraft();
  const textos = [
    L.tituloLargo,
    L.descripcion,
    ...(L.sobreExperiencia || []),
    ...(L.garantias || []),
    ...(L.noIncluye || []),
    ...(L.proceso || []).map((p) => `${p.titulo} ${p.desc}`),
    ...(L.faqs || []).map((f) => `${f.q} ${f.a}`)
  ].join(' ').trim();
  const words = textos ? textos.split(/\s+/).length : 0;

  if ($('prStatWords')) $('prStatWords').textContent = `${words} palabras clínicas SEO`;
  if ($('prStatParrafos')) $('prStatParrafos').textContent = `${(L.sobreExperiencia || []).length} párrafos`;
  if ($('prStatPasos')) $('prStatPasos').textContent = `${(L.proceso || []).length} pasos`;
  if ($('prStatFaqs')) $('prStatFaqs').textContent = `${(L.faqs || []).length} FAQs`;
  if ($('prCntSobre')) $('prCntSobre').textContent = String((L.sobreExperiencia || []).length);
  if ($('prCntProceso')) $('prCntProceso').textContent = String((L.proceso || []).length);
  if ($('prCntNoIncluye')) $('prCntNoIncluye').textContent = String((L.noIncluye || []).length);
  if ($('prCntFaqs')) $('prCntFaqs').textContent = String((L.faqs || []).length);
}

function activarSubtab(sub = 'inicio') {
  _activeSubtab = sub;
  document.querySelectorAll('#prSubtabsNav .pr-subtab-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.subtab === sub);
  });
  document.querySelectorAll('.pr-subtab-pane').forEach((p) => {
    const activo = p.dataset.subpane === sub;
    p.hidden = !activo;
    p.classList.toggle('active', activo);
  });
}

function recopilarPayloadFinal() {
  const prev = _editDoc || {};
  const nombreMap = {}, tituloLargoMap = {}, descMap = {}, duracionMap = {}, enfoqueMap = {}, publicoMap = {};
  const modMap = {}, badgeMap = {}, izqMap = {}, derMap = {}, garMap = {}, sobreMap = {}, procMap = {}, noIncMap = {}, faqsMap = {}, seoMap = {};

  for (const [code, data] of Object.entries(_draft.langs)) {
    nombreMap[code] = data.nombre.trim();
    tituloLargoMap[code] = data.tituloLargo.trim();
    descMap[code] = data.descripcion.trim();
    duracionMap[code] = data.duracion.trim();
    enfoqueMap[code] = data.enfoque.trim();
    publicoMap[code] = data.publico.trim();
    modMap[code] = data.modalidad.trim();
    badgeMap[code] = data.badge.trim();
    izqMap[code] = data.badgeIzq.trim();
    derMap[code] = data.badgeDer.trim();
    garMap[code] = data.garantias.map((s) => s.trim()).filter(Boolean);
    sobreMap[code] = data.sobreExperiencia.map((s) => s.trim()).filter(Boolean);
    procMap[code] = data.proceso.filter((p) => p.titulo?.trim() || p.desc?.trim());
    noIncMap[code] = data.noIncluye.map((s) => s.trim()).filter(Boolean);
    faqsMap[code] = data.faqs.filter((f) => f.q?.trim() && f.a?.trim());
    seoMap[code] = {
      titulo: data.seo.titulo.trim(),
      descripcion: data.seo.descripcion.trim(),
      keywords: data.seo.keywords.trim()
    };
  }

  const horariosArr = String($('prFormHorarios')?.value || '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean);

  const precioPEN = parseFloat(String($('prFormPrecio')?.value || '85').replace(',', '.')) || 85;
  const paquetesBase = _draft.paquetes?.length
    ? _draft.paquetes
    : [{
        id: 'sesion-1',
        sesiones: 1,
        precioPEN,
        label: { es: '1 Sesión (50 min)', en: '1 Session (50 mins)' }
      }];

  return {
    ...prev,
    id: prev.id || undefined,
    servicioId: ($('prFormServicioId')?.value || prev.servicioId || generarSiguienteServicioId()).trim(),
    slug: generarSlug($('prFormSlug')?.value || nombreMap.es || 'servicio'),
    publicado: ($('prFormPublicado')?.value || hoySlash()).trim().replace(/-/g, '/'),
    precioPEN,
    orden: parseInt($('prFormOrden')?.value || '1', 10) || 1,
    rating: Number(prev.rating ?? 5.0),
    resenasQ: Number(prev.resenasQ ?? 0),
    tipo: $('prFormTipo')?.value || 'psicologia',
    tagClase: $('prFormTagClase')?.value || 'badge-serenidad',
    badgeIcon: ($('prFormBadgeIcon')?.value || 'fa-solid fa-star').trim(),
    estado: $('prFormEstado')?.checked ? 'publicado' : 'borrador',
    pin: Boolean($('prFormPin')?.checked),
    imagen: normalizarUrlParaGuardar($('prFormImagen')?.value || ''),
    galeria: _draft.galeria.filter((g) => g.src?.trim()).map((g) => ({
      src: normalizarUrlParaGuardar(g.src),
      alt: g.alt?.trim() || nombreMap.es || 'Servicio'
    })),
    paquetes: paquetesBase.map((pk, idx) => ({
      id: pk.id || `pack-${idx + 1}`,
      sesiones: Math.max(1, Number(pk.sesiones || 1)),
      precioPEN: Number(pk.sesiones || 1) === 1 ? precioPEN : Math.max(0, Number(pk.precioPEN || precioPEN)),
      label: pk.label
    })),
    horarios: horariosArr,
    nombre: nombreMap,
    tituloLargo: tituloLargoMap,
    descripcion: descMap,
    duracion: duracionMap,
    enfoque: enfoqueMap,
    publico: publicoMap,
    modalidad: modMap,
    badge: badgeMap,
    badgeIzq: izqMap,
    badgeDer: derMap,
    garantias: garMap,
    sobreExperiencia: sobreMap,
    proceso: procMap,
    noIncluye: noIncMap,
    faqs: faqsMap,
    seo: seoMap
  };
}

export function inicializarModalProducto() {
  if (_modalReady) return;
  const form = $('prFormProducto');
  const modal = $(MODAL_ID);
  if (!form || !modal) return;
  _modalReady = true;

  // Sub-tabs Inicio | Página | Galería | SEO
  $('prSubtabsNav')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.pr-subtab-btn[data-subtab]');
    if (btn) activarSubtab(btn.dataset.subtab);
  });
  $('prBtnJumpSeo')?.addEventListener('click', () => activarSubtab('seo'));

  // Cambio de idioma activo
  $('prLangPills')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.pr-lang-pill[data-lang]');
    if (!btn || btn.dataset.lang === _activeLang) return;
    _activeLang = btn.dataset.lang;
    renderLangPills();
    renderCamposIdiomaActual();
  });

  // Preview + Slug vivo
  $('prFormImagen')?.addEventListener('input', (e) => pintarPreviewImg(e.target.value));
  $('prModalPreviewImg')?.addEventListener('error', () => {
    if ($('prModalPreviewImg')) $('prModalPreviewImg').hidden = true;
    if ($('prModalPreviewEmpty')) $('prModalPreviewEmpty').hidden = false;
  });

  $('prFormSlug')?.addEventListener('input', () => {
    _slugManual = true;
    validarSlugLive();
  });
  $('prBtnSlugAuto')?.addEventListener('click', () => {
    _slugManual = false;
    const base = getLangDraft('es').nombre || $('prF_nombre')?.value || '';
    if ($('prFormSlug')) $('prFormSlug').value = generarSlug(base);
    validarSlugLive();
  });

  // Inputs de idioma directo -> _draft[_activeLang]
  const MAP_INPUTS = {
    prF_badge: 'badge',
    prF_badgeIzq: 'badgeIzq',
    prF_badgeDer: 'badgeDer',
    prF_nombre: 'nombre',
    prF_tituloLargo: 'tituloLargo',
    prF_descripcion: 'descripcion',
    prF_duracion: 'duracion',
    prF_modalidad: 'modalidad',
    prF_publico: 'publico',
    prF_enfoque: 'enfoque'
  };
  Object.entries(MAP_INPUTS).forEach(([elId, key]) => {
    $(elId)?.addEventListener('input', (e) => {
      const val = e.target.value;
      getLangDraft()[key] = val;
      if (key === 'nombre' && _activeLang === 'es' && !_slugManual && $('prFormSlug')) {
        $('prFormSlug').value = generarSlug(val);
        validarSlugLive();
      }
      if (key === 'nombre' || key === 'tituloLargo' || key === 'descripcion') actualizarSerpPreview();
    });
  });

  $('prF_seoTitulo')?.addEventListener('input', (e) => { getLangDraft().seo.titulo = e.target.value; actualizarSerpPreview(); });
  $('prF_seoDesc')?.addEventListener('input', (e) => { getLangDraft().seo.descripcion = e.target.value; actualizarSerpPreview(); });
  $('prF_seoKw')?.addEventListener('input', (e) => { getLangDraft().seo.keywords = e.target.value; });

  // Subida WebP Portada a Cloudflare R2
  $('prBtnSubirPortadaR2')?.addEventListener('click', () => $('prInputFilePortada')?.click());
  $('prInputFilePortada')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const btn = $('prBtnSubirPortadaR2');
    const stop = wiSpin(btn, true, '<i class="fa-solid fa-spinner fa-spin"></i> Subiendo...');
    try {
      const res = await subirImagenR2(file, 'servicios', { autoWebP: true, maxAncho: 1600, calidad: 0.85 });
      if ($('prFormImagen')) $('prFormImagen').value = res.url;
      pintarPreviewImg(res.url);
      Notificacion(`Portada WebP subida a R2 (${res.pesoKb} KB)`, 'success');
    } catch (err) {
      Notificacion(err?.message || 'Error al subir portada a R2', 'error');
    } finally {
      stop?.();
    }
  });

  // Subida múltiple Galería WebP a R2
  $('prBtnSubirGaleriaR2')?.addEventListener('click', () => $('prInputFileGaleria')?.click());
  $('prInputFileGaleria')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const btn = $('prBtnSubirGaleriaR2');
    const stop = wiSpin(btn, true, `<i class="fa-solid fa-spinner fa-spin"></i> Subiendo (${files.length})...`);
    try {
      for (const f of files) {
        const res = await subirImagenR2(f, 'servicios', { autoWebP: true, maxAncho: 1600, calidad: 0.85 });
        _draft.galeria.push({
          src: res.url,
          alt: getLangDraft('es').nombre || $('prFormSlug')?.value || 'Consultorio Psicológico América'
        });
      }
      renderGaleriaList();
      Notificacion(`${files.length} imagen(es) WebP agregadas a R2.`, 'success');
    } catch (err) {
      Notificacion(err?.message || 'Error al subir imágenes a R2', 'error');
    } finally {
      stop?.();
    }
  });

  // Botones + Agregar listas dinámicas
  $('prBtnAddGarantia')?.addEventListener('click', () => {
    getLangDraft().garantias.push('');
    renderSimpleStringList('prListGarantias', getLangDraft().garantias, 'garantias', 'Nuevo beneficio incluido...');
  });
  $('prBtnAddSobre')?.addEventListener('click', () => {
    getLangDraft().sobreExperiencia.push('');
    renderSimpleStringList('prListSobre', getLangDraft().sobreExperiencia, 'sobreExperiencia', 'Nuevo párrafo descriptivo...');
    actualizarResumenPagina();
  });
  $('prBtnAddNoIncluye')?.addEventListener('click', () => {
    getLangDraft().noIncluye.push('');
    renderSimpleStringList('prListNoIncluye', getLangDraft().noIncluye, 'noIncluye', 'Elemento no incluido o alcance ético...');
    actualizarResumenPagina();
  });
  $('prBtnAddProceso')?.addEventListener('click', () => {
    const arr = getLangDraft().proceso;
    arr.push({ fase: `Paso 0${arr.length + 1}`, hora: '', titulo: '', desc: '' });
    renderProcesoList();
    actualizarResumenPagina();
  });
  $('prBtnAddFaq')?.addEventListener('click', () => {
    getLangDraft().faqs.push({ q: '', a: '' });
    renderFaqsList();
    actualizarResumenPagina();
  });
  $('prBtnAddPaquete')?.addEventListener('click', () => {
    _draft.paquetes.push({
      id: `pack-${Date.now().toString(36)}`,
      sesiones: 4,
      precioPEN: (Number($('prFormPrecio')?.value || 85) * 3.5) | 0,
      label: { es: 'Pack 4 Sesiones (Mensual)', en: '4-Session Pack (Monthly)' }
    });
    renderPaquetesList();
  });
  $('prBtnAddGaleriaRow')?.addEventListener('click', () => {
    _draft.galeria.push({ src: '/imgwii/consultorio-interior.webp', alt: getLangDraft('es').nombre || '' });
    renderGaleriaList();
  });

  // Delegación de inputs, eliminar y reordenar listas dinámicas en columna derecha
  const rightScroll = modal.querySelector('.pr-right-scroll');
  rightScroll?.addEventListener('input', (e) => {
    const row = e.target.closest('[data-list-key][data-idx]');
    if (!row) return;
    const key = row.dataset.listKey;
    const idx = parseInt(row.dataset.idx, 10);
    const field = e.target.dataset.field;
    const val = e.target.value;

    if (key === 'garantias' || key === 'sobreExperiencia' || key === 'noIncluye') {
      getLangDraft()[key][idx] = val;
    } else if (key === 'proceso' || key === 'faqs') {
      if (getLangDraft()[key][idx]) getLangDraft()[key][idx][field] = val;
    } else if (key === 'paquetes' && _draft.paquetes[idx]) {
      if (field === 'label') _draft.paquetes[idx].label[_activeLang] = val;
      else _draft.paquetes[idx][field] = Number(val || 0);
    } else if (key === 'galeria' && _draft.galeria[idx]) {
      _draft.galeria[idx][field] = val;
      if (field === 'src') {
        const thumb = row.querySelector('.pr-gal-thumb');
        if (thumb) thumb.src = resolverUrlCompleta(val || '/imgwii/consultorio-interior.webp');
      }
    }
    actualizarResumenPagina();
  });

  rightScroll?.addEventListener('click', (e) => {
    const del = e.target.closest('[data-del-row]');
    if (del) {
      const [key, idxStr] = del.dataset.delRow.split(':');
      const idx = parseInt(idxStr, 10);
      if (key === 'garantias') { getLangDraft().garantias.splice(idx, 1); renderSimpleStringList('prListGarantias', getLangDraft().garantias, 'garantias', ''); }
      else if (key === 'sobreExperiencia') { getLangDraft().sobreExperiencia.splice(idx, 1); renderSimpleStringList('prListSobre', getLangDraft().sobreExperiencia, 'sobreExperiencia', ''); }
      else if (key === 'noIncluye') { getLangDraft().noIncluye.splice(idx, 1); renderSimpleStringList('prListNoIncluye', getLangDraft().noIncluye, 'noIncluye', ''); }
      else if (key === 'proceso') { getLangDraft().proceso.splice(idx, 1); renderProcesoList(); }
      else if (key === 'faqs') { getLangDraft().faqs.splice(idx, 1); renderFaqsList(); }
      else if (key === 'paquetes') { _draft.paquetes.splice(idx, 1); renderPaquetesList(); }
      else if (key === 'galeria') { _draft.galeria.splice(idx, 1); renderGaleriaList(); }
      return;
    }

    const mv = e.target.closest('[data-move-gal]');
    if (mv) {
      const [idxStr, dirStr] = mv.dataset.moveGal.split(':');
      const idx = parseInt(idxStr, 10);
      const next = idx + parseInt(dirStr, 10);
      if (next >= 0 && next < _draft.galeria.length) {
        const tmp = _draft.galeria[idx];
        _draft.galeria[idx] = _draft.galeria[next];
        _draft.galeria[next] = tmp;
        renderGaleriaList();
      }
    }
  });

  // Traductor IA Batch ES -> EN (+ otros idiomas registrados en LISTA_IDIOMAS)
  $('prBtnTraducirIA')?.addEventListener('click', async () => {
    const es = getLangDraft('es');
    if (!es.nombre || es.nombre.trim().length < 3) {
      return Notificacion('Completa el Nombre en Español antes de traducir con IA.', 'warning');
    }
    const destinos = IDIOMAS_DISPONIBLES.map((l) => l.code).filter((c) => c !== 'es');
    if (!destinos.length) return Notificacion('No hay otros idiomas configurados.', 'info');

    const btn = $('prBtnTraducirIA');
    const stop = wiSpin(btn, true, '<i class="fa-solid fa-spinner fa-spin"></i> <span>Traduciendo...</span>');
    Notificacion(`Traduciendo servicio completo (${destinos.join(', ').toUpperCase()}) con Gemini IA...`, 'info');
    try {
      const origenEs = {
        nombre: es.nombre,
        descripcion: es.descripcion,
        duracion: es.duracion,
        enfoque: es.enfoque,
        publico: es.publico,
        modalidad: es.modalidad,
        badge: es.badge,
        badgeIzq: es.badgeIzq,
        badgeDer: es.badgeDer,
        tituloLargo: es.tituloLargo || es.nombre,
        garantias: es.garantias,
        sobreExperiencia: es.sobreExperiencia,
        proceso: es.proceso,
        noIncluye: es.noIncluye,
        faqs: es.faqs,
        seo: {
          titulo: es.seo.titulo || es.tituloLargo || es.nombre,
          descripcion: es.seo.descripcion || es.descripcion,
          keywords: es.seo.keywords || ''
        }
      };

      const resMap = await traducirPaqueteServicio(origenEs, destinos, { tipo: $('prFormTipo')?.value || 'psicologia' });
      destinos.forEach((code) => {
        const tr = resMap?.[code];
        if (!tr) return;
        const dst = getLangDraft(code);
        dst.nombre = tr.nombre || dst.nombre;
        dst.descripcion = tr.descripcion || dst.descripcion;
        dst.duracion = tr.duracion || dst.duracion;
        dst.enfoque = tr.enfoque || dst.enfoque;
        dst.publico = tr.publico || dst.publico;
        dst.modalidad = tr.modalidad || dst.modalidad;
        dst.badge = tr.badge || dst.badge;
        dst.badgeIzq = tr.badgeIzq || dst.badgeIzq;
        dst.badgeDer = tr.badgeDer || dst.badgeDer;
        dst.tituloLargo = tr.tituloLargo || dst.tituloLargo;
        if (Array.isArray(tr.garantias)) dst.garantias = tr.garantias;
        if (Array.isArray(tr.sobreExperiencia)) dst.sobreExperiencia = tr.sobreExperiencia;
        if (Array.isArray(tr.proceso)) dst.proceso = tr.proceso;
        if (Array.isArray(tr.noIncluye)) dst.noIncluye = tr.noIncluye;
        if (Array.isArray(tr.faqs)) dst.faqs = tr.faqs;
        if (tr.seo) dst.seo = { titulo: tr.seo.titulo || '', descripcion: tr.seo.descripcion || '', keywords: tr.seo.keywords || '' };
      });

      _activeLang = destinos[0];
      renderLangPills();
      renderCamposIdiomaActual();
      Notificacion('✨ ¡Traducción completa generada con Gemini IA! Revisa antes de guardar.', 'success');
    } catch (err) {
      Notificacion(err?.message || 'Error al traducir con Gemini IA.', 'error');
    } finally {
      stop?.();
    }
  });

  // Guardar en D1 + Caché Local
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!getLangDraft('es').nombre.trim()) {
      _activeLang = 'es';
      renderLangPills();
      activarSubtab('inicio');
      renderCamposIdiomaActual();
      $('prF_nombre')?.focus();
      return Notificacion('El nombre en Español es obligatorio.', 'error');
    }
    if (!validarSlugLive()) {
      activarSubtab('inicio');
      $('prFormSlug')?.focus();
      return Notificacion($('prSlugStatusIndicator')?.getAttribute('data-witip') || 'El slug ya está ocupado.', 'error');
    }

    const btnSubmit = $('prBtnGuardarModal');
    const stopSpin = wiSpin(btnSubmit, true, '<i class="fa-solid fa-spinner fa-spin"></i> Guardando...');
    try {
      const payload = recopilarPayloadFinal();
      await guardarServicioD1(payload);
      cerrarModalProducto();
    } catch (err) {
      Notificacion(err?.message || 'Error al guardar el servicio', 'error');
    } finally {
      stopSpin?.();
    }
  });
}

export function abrirModalProducto(producto = null) {
  inicializarModalProducto();
  _editDoc = producto ? normalizarProducto(producto) : null;
  _activeLang = 'es';
  _activeSubtab = 'inicio';
  _slugManual = Boolean(_editDoc?.slug);
  _draft = crearBorradorVacio(_editDoc || {});

  const lista = obtenerProductosLocal();
  const srvId = _editDoc?.servicioId || generarSiguienteServicioId(lista);
  const ordenSig = _editDoc?.orden ?? (lista.length + 1);
  const imgUrl = _editDoc?.imagen || '/imgwii/servicios/psicoterapia-individual.webp';

  if ($('prModalTitle')) {
    $('prModalTitle').textContent = _editDoc
      ? `Editar: ${_editDoc.nombre?.es || _editDoc.slug} (#${srvId})`
      : `Nuevo Servicio / Taller (#${srvId})`;
  }

  if ($('prFormId')) $('prFormId').value = _editDoc?.id || '';
  if ($('prFormServicioId')) $('prFormServicioId').value = srvId;
  if ($('prFormPublicado')) $('prFormPublicado').value = _editDoc?.publicado || hoySlash();
  if ($('prFormSlug')) $('prFormSlug').value = _editDoc?.slug || '';
  if ($('prFormImagen')) $('prFormImagen').value = resolverUrlCompleta(imgUrl);
  pintarPreviewImg(imgUrl);

  if ($('prFormPrecio')) $('prFormPrecio').value = String(_editDoc?.precioPEN ?? 85);
  if ($('prFormOrden')) $('prFormOrden').value = String(ordenSig);
  if ($('prFormTipo')) $('prFormTipo').value = _editDoc?.tipo || 'psicologia';
  if ($('prFormTagClase')) $('prFormTagClase').value = _editDoc?.tagClase || 'badge-serenidad';
  if ($('prFormBadgeIcon')) $('prFormBadgeIcon').value = _editDoc?.badgeIcon || 'fa-solid fa-star';
  if ($('prFormEstado')) $('prFormEstado').checked = _editDoc ? (_editDoc.estado !== 'borrador') : true;
  if ($('prFormPin')) $('prFormPin').checked = Boolean(_editDoc?.pin);
  if ($('prFormHorarios')) $('prFormHorarios').value = _draft.horarios.join(', ');

  renderLangPills();
  activarSubtab('inicio');
  renderCamposIdiomaActual();
  validarSlugLive();
  wiModal.open(MODAL_ID);
}

export function cerrarModalProducto() {
  cerrarModal(MODAL_ID);
  _editDoc = null;
}

export default { inicializarModalProducto, abrirModalProducto, cerrarModalProducto };
