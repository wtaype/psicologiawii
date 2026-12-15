// src/feature/personal/modulos/productos/tabs/ajustes/ajustes.js
// Controlador Ajustes Globales & Simulador WhatsApp de Servicios

import { Notificacion } from '@widev/mensajes.js';
import { wiSpin } from '@widev/spin.js';
import { datosNegocio } from '@/negocio.js';
import { traducirAjustesServicios } from '@core/servicios/traductor.js';
import {
  IDIOMAS_DISPONIBLES,
  obtenerAjustesServiciosLocal,
  guardarAjustesServiciosCentral,
  construirUrlWhatsAppServicio
} from '../../dataProductos.js';

const FLAGS_SVG = {
  es: '<svg class="paj-flag-svg" viewBox="0 0 20 14" aria-hidden="true"><rect width="20" height="14" fill="#c60b1e"/><rect y="3.5" width="20" height="7" fill="#ffc400"/></svg>',
  en: '<svg class="paj-flag-svg" viewBox="0 0 20 14" aria-hidden="true"><rect width="20" height="14" fill="#b22234"/><path d="M0 3h20M0 7h20M0 11h20" stroke="#fff" stroke-width="1.6"/><rect width="9" height="7.5" fill="#3c3b6e"/></svg>'
};

let _ready = false;
let _activeLang = 'es';
let _draft = null;

const $ = (id) => document.getElementById(id);

function getLangAj(code = _activeLang) {
  if (!_draft.idiomas) _draft.idiomas = {};
  if (!_draft.idiomas[code]) {
    const fb = _draft.idiomas.es || {};
    _draft.idiomas[code] = {
      btnVerDetalle: fb.btnVerDetalle || 'Ver detalle',
      btnAgendar: fb.btnAgendar || 'Agendar',
      btnWhatsapp: fb.btnWhatsapp || 'Consultar por WhatsApp',
      waPlantillaCard: fb.waPlantillaCard || '',
      waPlantillaDetalle: fb.waPlantillaDetalle || '',
      notaEtica: fb.notaEtica || '',
      garantias: Array.isArray(fb.garantias) ? [...fb.garantias] : []
    };
  }
  return _draft.idiomas[code];
}

function renderLangPills() {
  const box = $('prAjLangPills');
  if (!box) return;
  box.innerHTML = IDIOMAS_DISPONIBLES.map((l) => `
    <button type="button" class="paj-lang-pill ${l.code === _activeLang ? 'active' : ''}" data-aj-lang="${l.code}">
      ${FLAGS_SVG[l.code] || '<i class="fa-solid fa-globe"></i>'}
      <span>${l.code.toUpperCase()}</span>
    </button>`).join('');
}

function actualizarSimulador() {
  const L = getLangAj();
  const sampleSrv = _activeLang === 'en' ? 'Individual Psychotherapy' : 'Psicoterapia Individual';
  const sampleMod = _activeLang === 'en' ? 'Online (Google Meet)' : 'Online (Google Meet)';
  const sampleOpt = _activeLang === 'en' ? '1 Session' : '1 Sesión';
  const tel = (_draft.whatsappOverride || datosNegocio?.contacto?.celular || '51960332958').replace(/\D/g, '') || '51960332958';

  const msgCard = String(L.waPlantillaCard || '')
    .replace(/\{servicio\}/g, sampleSrv)
    .replace(/\{precio\}/g, 'S/ 85')
    .replace(/\{total\}/g, 'S/ 85');

  const msgDet = String(L.waPlantillaDetalle || '')
    .replace(/\{servicio\}/g, sampleSrv)
    .replace(/\{modalidad\}/g, sampleMod)
    .replace(/\{opcion\}/g, sampleOpt)
    .replace(/\{sesiones\}/g, '1')
    .replace(/\{total\}/g, 'S/ 85');

  if ($('prAjSimNum')) $('prAjSimNum').textContent = `Destino: +${tel}`;
  if ($('prAjSimCardTxt')) $('prAjSimCardTxt').textContent = msgCard;
  if ($('prAjSimDetalleTxt')) $('prAjSimDetalleTxt').textContent = msgDet;
  if ($('prAjSimTestLink')) {
    $('prAjSimTestLink').href = construirUrlWhatsAppServicio({
      servicio: sampleSrv,
      precioTxt: 'S/ 85',
      modalidad: sampleMod,
      opcion: sampleOpt,
      sesiones: 1,
      totalTxt: 'S/ 85',
      esDetalle: true,
      lang: _activeLang,
      ajustes: _draft,
      telefono: tel
    });
  }
}

function pintarInputs() {
  const L = getLangAj();
  if ($('prAjCurLangLabel')) $('prAjCurLangLabel').textContent = _activeLang.toUpperCase();
  if ($('prAjWhatsapp')) $('prAjWhatsapp').value = _draft.whatsappOverride || '';
  if ($('prAjHorarios')) $('prAjHorarios').value = (_draft.horariosDefecto || []).join(', ');
  if ($('prAjVerDetalle')) $('prAjVerDetalle').checked = Boolean(_draft.mostrarVerDetalle);
  if ($('prAjAgendarDirecto')) $('prAjAgendarDirecto').checked = Boolean(_draft.mostrarAgendarDirecto);

  if ($('prAjBtnVerDetalle')) $('prAjBtnVerDetalle').value = L.btnVerDetalle || '';
  if ($('prAjBtnAgendar')) $('prAjBtnAgendar').value = L.btnAgendar || '';
  if ($('prAjBtnWhatsapp')) $('prAjBtnWhatsapp').value = L.btnWhatsapp || '';
  if ($('prAjTplCard')) $('prAjTplCard').value = L.waPlantillaCard || '';
  if ($('prAjTplDetalle')) $('prAjTplDetalle').value = L.waPlantillaDetalle || '';
  if ($('prAjNotaEtica')) $('prAjNotaEtica').value = L.notaEtica || '';
  if ($('prAjGarantias')) $('prAjGarantias').value = (L.garantias || []).join('\n');

  actualizarSimulador();
}

export function inicializarAjustesServicios() {
  const root = $('prAjustesRoot');
  if (!root || _ready) return;
  _ready = true;
  _draft = obtenerAjustesServiciosLocal();

  renderLangPills();
  pintarInputs();

  $('prAjLangPills')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-aj-lang]');
    if (!btn || btn.dataset.ajLang === _activeLang) return;
    _activeLang = btn.dataset.ajLang;
    renderLangPills();
    pintarInputs();
  });

  $('prAjWhatsapp')?.addEventListener('input', (e) => {
    _draft.whatsappOverride = e.target.value.replace(/\D/g, '');
    actualizarSimulador();
  });
  $('prAjHorarios')?.addEventListener('input', (e) => {
    _draft.horariosDefecto = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
  });
  $('prAjVerDetalle')?.addEventListener('change', (e) => { _draft.mostrarVerDetalle = e.target.checked; });
  $('prAjAgendarDirecto')?.addEventListener('change', (e) => { _draft.mostrarAgendarDirecto = e.target.checked; });

  const TEXT_MAP = {
    prAjBtnVerDetalle: 'btnVerDetalle',
    prAjBtnAgendar: 'btnAgendar',
    prAjBtnWhatsapp: 'btnWhatsapp',
    prAjTplCard: 'waPlantillaCard',
    prAjTplDetalle: 'waPlantillaDetalle',
    prAjNotaEtica: 'notaEtica'
  };
  Object.entries(TEXT_MAP).forEach(([id, key]) => {
    $(id)?.addEventListener('input', (e) => {
      getLangAj()[key] = e.target.value;
      actualizarSimulador();
    });
  });

  $('prAjGarantias')?.addEventListener('input', (e) => {
    getLangAj().garantias = e.target.value.split('\n').map((s) => s.trim()).filter(Boolean);
  });

  $('prAjBtnTraducirIA')?.addEventListener('click', async () => {
    const es = getLangAj('es');
    const destinos = IDIOMAS_DISPONIBLES.map((l) => l.code).filter((c) => c !== 'es');
    if (!destinos.length) return;
    const btn = $('prAjBtnTraducirIA');
    const stop = wiSpin(btn, true, '<i class="fa-solid fa-spinner fa-spin"></i> Traduciendo...');
    try {
      const trMap = await traducirAjustesServicios(es, destinos);
      destinos.forEach((code) => {
        if (trMap?.[code]) {
          _draft.idiomas[code] = { ...getLangAj(code), ...trMap[code] };
        }
      });
      _activeLang = destinos[0];
      renderLangPills();
      pintarInputs();
      Notificacion('✨ Ajustes traducidos automáticamente con Gemini IA.', 'success');
    } catch (err) {
      Notificacion(err?.message || 'Error al traducir ajustes con IA', 'error');
    } finally {
      stop?.();
    }
  });

  $('prAjForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('prAjBtnGuardar');
    const stop = wiSpin(btn, true, '<i class="fa-solid fa-spinner fa-spin"></i> Guardando...');
    try {
      _draft = await guardarAjustesServiciosCentral(_draft);
      pintarInputs();
    } catch (err) {
      Notificacion(err?.message || 'No se pudieron guardar los ajustes', 'error');
    } finally {
      stop?.();
    }
  });
}

export default { inicializarAjustesServicios };
