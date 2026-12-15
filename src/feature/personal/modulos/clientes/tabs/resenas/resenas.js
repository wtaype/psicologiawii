// src/feature/personal/modulos/clientes/tabs/resenas/resenas.js
// Controlador Admin de Reseñas (/api/gestor/reviews) en /personal/clientes

import { Notificacion } from '@widev/mensajes.js';
import { wiConfirmar } from '@widev/confirmar.js';
import { wiSpin } from '@widev/spin.js';
import { formatearFechaHora } from '@widev/fecha.js';
import { obtenerHeadersGestor } from '@core/servicios/firebase.js';
import { datosNegocio } from '@/negocio.js';

const esc = (s = '') => String(s || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export function initResenas() {
  const root = document.getElementById('clTabResenas');
  if (!root || root.dataset.resenasInit === 'true') return { cargarResenas: () => {} };
  root.dataset.resenasInit = 'true';

  const $ = (id) => document.getElementById(id);
  const elList = $('revListContainer');
  const selSrv = $('revFilterServicio');
  const selEst = $('revFilterEstado');
  const inSearch = $('revSearchInput');
  const btnSync = $('revBtnRecargar');

  let _reviews = [];
  let _cargado = false;

  const mapaNombresSrv = new Map();
  function poblarServicios() {
    const prods = Array.isArray(datosNegocio?.productos) ? datosNegocio.productos : [];
    if (!selSrv) return;
    const actual = selSrv.value || 'todos';
    selSrv.innerHTML = `<option value="todos">Todos los servicios</option>`;
    mapaNombresSrv.clear();
    prods.forEach((p) => {
      const slug = p.slug || p.id;
      const nom = typeof p.nombre === 'object' ? (p.nombre.es || slug) : (p.nombre || slug);
      mapaNombresSrv.set(slug, nom);
      const opt = document.createElement('option');
      opt.value = slug;
      opt.textContent = nom;
      selSrv.appendChild(opt);
    });
    if (selSrv.querySelector(`option[value="${actual}"]`)) selSrv.value = actual;
  }

  function actualizarMetricas() {
    const total = _reviews.length;
    const publicadas = _reviews.filter((r) => r.estado !== 'oculta');
    const sum = publicadas.reduce((acc, r) => acc + Number(r.rating || 5), 0);
    const avg = publicadas.length ? (sum / publicadas.length).toFixed(1) : '5.0';
    const ver = _reviews.filter((r) => Boolean(r.verificada)).length;
    const ocultas = _reviews.filter((r) => r.estado === 'oculta').length;

    if ($('revStatTotal')) $('revStatTotal').textContent = String(total);
    if ($('revStatAvg')) $('revStatAvg').textContent = avg;
    if ($('revStatVer')) $('revStatVer').textContent = String(ver);
    if ($('revStatOcultas')) $('revStatOcultas').textContent = String(ocultas);
  }

  function renderLista() {
    if (!elList) return;
    actualizarMetricas();

    const fSrv = selSrv?.value || 'todos';
    const fEst = selEst?.value || 'todos';
    const q = (inSearch?.value || '').toLowerCase().trim();

    const filtrados = _reviews.filter((r) => {
      if (fSrv !== 'todos' && r.servicioSlug !== fSrv) return false;
      if (fEst === 'aprobada' && r.estado === 'oculta') return false;
      if (fEst === 'oculta' && r.estado !== 'oculta') return false;
      if (fEst === 'verificada' && !r.verificada) return false;
      if (q) {
        const blob = `${r.nombre || ''} ${r.comentario || ''} ${r.respuesta || ''} ${r.servicioSlug || ''}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });

    if (!filtrados.length) {
      elList.innerHTML = `
        <div class="rev-empty">
          <i class="fa-regular fa-face-smile"></i>
          <p>${_reviews.length ? 'Ninguna reseña coincide con los filtros.' : 'Aún no se registran reseñas de pacientes.'}</p>
        </div>`;
      return;
    }

    elList.innerHTML = filtrados.map((r) => {
      const oc = r.estado === 'oculta';
      const ver = Boolean(r.verificada);
      const stars = Array.from({ length: 5 }, (_, i) => i < Number(r.rating || 5)
        ? '<i class="fa-solid fa-star"></i>'
        : '<i class="fa-regular fa-star"></i>').join('');
      const nomSrv = mapaNombresSrv.get(r.servicioSlug) || r.servicioSlug || 'General';
      const fecha = formatearFechaHora(r.creado) || r.creado || '';

      return `
        <article class="rev-card ${oc ? 'is-hidden' : ''}" data-rev-id="${esc(r.id)}">
          <div class="rev-card-head">
            <div class="rev-author">
              <span class="rev-avatar">${esc((r.nombre || 'P').charAt(0).toUpperCase())}</span>
              <div>
                <div class="rev-name-row">
                  <strong>${esc(r.nombre || 'Paciente')}</strong>
                  ${ver ? `<span class="rev-pill is-verified"><i class="fa-solid fa-circle-check"></i> Verificada</span>` : ''}
                  <span class="rev-pill ${oc ? 'is-off' : 'is-live'}">${oc ? 'Oculta' : 'Publicada'}</span>
                </div>
                <div class="rev-meta-row">
                  <span class="rev-stars">${stars}</span>
                  <span class="rev-srv-chip">${esc(nomSrv)}</span>
                  <span class="rev-date">${esc(fecha)}</span>
                </div>
              </div>
            </div>

            <div class="rev-card-btns">
              <button type="button" class="rev-act-btn ${ver ? 'active' : ''}" data-action="verify" data-id="${esc(r.id)}" title="${ver ? 'Quitar verificado' : 'Marcar como verificado'}">
                <i class="fa-solid fa-certificate"></i> ${ver ? 'Verificada' : 'Verificar'}
              </button>
              <button type="button" class="rev-act-btn ${oc ? 'is-warn' : ''}" data-action="toggle" data-id="${esc(r.id)}">
                <i class="fa-regular ${oc ? 'fa-eye' : 'fa-eye-slash'}"></i> ${oc ? 'Publicar' : 'Ocultar'}
              </button>
              <button type="button" class="rev-act-btn is-del" data-action="delete" data-id="${esc(r.id)}" title="Eliminar reseña">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </div>

          <p class="rev-comment">"${esc(r.comentario || '')}"</p>

          <form class="rev-reply-box" data-reply-id="${esc(r.id)}">
            <input type="text" class="rev-reply-input" value="${esc(r.respuesta || '')}" placeholder="Escribe una respuesta pública oficial de la Lic. Sofía..." />
            <button type="submit" class="rev-reply-save">
              <i class="fa-solid fa-reply"></i> Responder
            </button>
          </form>
        </article>`;
    }).join('');
  }

  async function cargarResenas(force = false) {
    if (_cargado && !force) return;
    poblarServicios();
    const stop = btnSync ? wiSpin(btnSync, true, '<i class="fa-solid fa-rotate fa-spin"></i>') : null;
    try {
      const headers = await obtenerHeadersGestor(true);
      const res = await fetch('/api/gestor/reviews', { headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Error al cargar reseñas');
      _reviews = Array.isArray(data.items) ? data.items : [];
      _cargado = true;
      renderLista();
    } catch (err) {
      if (elList) {
        elList.innerHTML = `<div class="rev-empty"><i class="fa-solid fa-triangle-exclamation"></i><p>${esc(err?.message || 'No se pudo cargar /api/gestor/reviews')}</p></div>`;
      }
    } finally {
      stop?.();
    }
  }

  async function actualizarReview(rev) {
    const headers = await obtenerHeadersGestor(true);
    const res = await fetch('/api/gestor/reviews', {
      method: 'POST',
      headers,
      body: JSON.stringify({ datos: rev })
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out?.ok) throw new Error(out?.error || 'No se pudo actualizar');
    return out.datos || rev;
  }

  selSrv?.addEventListener('change', renderLista);
  selEst?.addEventListener('change', renderLista);
  inSearch?.addEventListener('input', renderLista);
  btnSync?.addEventListener('click', () => cargarResenas(true));

  elList?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action][data-id]');
    if (!btn) return;
    const id = String(btn.dataset.id || '');
    const action = btn.dataset.action;
    const item = _reviews.find((x) => String(x.id) === id);
    if (!item) return;

    try {
      if (action === 'verify') {
        const act = await actualizarReview({ ...item, verificada: !item.verificada });
        Object.assign(item, act);
        renderLista();
        Notificacion(item.verificada ? 'Reseña marcada como verificada.' : 'Verificación retirada.', 'success');
      } else if (action === 'toggle') {
        const nuevoEst = item.estado === 'oculta' ? 'aprobada' : 'oculta';
        const act = await actualizarReview({ ...item, estado: nuevoEst });
        Object.assign(item, act);
        renderLista();
        Notificacion(nuevoEst === 'oculta' ? 'Reseña ocultada de la web.' : 'Reseña publicada en vivo.', 'info');
      } else if (action === 'delete') {
        const ok = await wiConfirmar(`¿Eliminar permanentemente la reseña de "${item.nombre}"?`, {
          titulo: 'Eliminar Reseña',
          tipo: 'danger',
          siTexto: 'Eliminar'
        });
        if (!ok) return;
        const headers = await obtenerHeadersGestor(true);
        const res = await fetch(`/api/gestor/reviews?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers });
        if (!res.ok) throw new Error('Error al eliminar reseña');
        _reviews = _reviews.filter((x) => String(x.id) !== id);
        renderLista();
        Notificacion('Reseña eliminada.', 'success');
      }
    } catch (err) {
      Notificacion(err?.message || 'Error procesando la reseña', 'error');
    }
  });

  elList?.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-reply-id]');
    if (!form) return;
    e.preventDefault();
    const id = String(form.dataset.replyId || '');
    const item = _reviews.find((x) => String(x.id) === id);
    const inp = form.querySelector('.rev-reply-input');
    if (!item || !inp) return;
    const btn = form.querySelector('.rev-reply-save');
    const stop = wiSpin(btn, true, '...');
    try {
      const act = await actualizarReview({ ...item, respuesta: inp.value.trim() });
      Object.assign(item, act);
      renderLista();
      Notificacion('Respuesta pública guardada en D1.', 'success');
    } catch (err) {
      Notificacion(err?.message || 'No se pudo guardar la respuesta', 'error');
    } finally {
      stop?.();
    }
  });

  return { cargarResenas };
}

export default { initResenas };
