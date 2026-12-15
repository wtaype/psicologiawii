// src/feature/personal/modulos/productos/productos.js
// Controlador del Módulo Productos (Catálogo D1 + Quick Edit + Pin + Slug + Tab Ajustes)

import { Notificacion } from '@widev/mensajes.js';
import { wiSpin } from '@widev/spin.js';
import { wiConfirmar } from '@widev/confirmar.js';
import { wicopy } from '@widev/copy.js';
import { wiTip } from '@widev/witip.js';
import { resolverUrlCompleta } from '@/negocio.js';
import {
  obtenerProductosLocal,
  sincronizarServiciosD1,
  guardarServicioD1,
  cambiarEstadoServicioD1,
  eliminarServicioD1,
  normalizarProducto
} from './dataProductos.js';
import { inicializarModalProducto, abrirModalProducto } from './modales/modalProducto.js';
import { inicializarAjustesServicios } from './tabs/ajustes/ajustes.js';

const esc = (s = '') => String(s || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export function inicializarProductos() {
  const panel = document.getElementById('panel-productos');
  if (!panel || panel.dataset.productosInit === 'true') return;
  panel.dataset.productosInit = 'true';

  const prTabsBar = document.getElementById('prTabsBar');
  const prTabCatalogo = document.getElementById('prTabCatalogo');
  const prTabAjustes = document.getElementById('prTabAjustes');
  const prTabBadgeTotal = document.getElementById('prTabBadgeTotal');

  const prGrid = document.getElementById('prGridProductos');
  const prEmpty = document.getElementById('prEmptyState');
  const prStatTotal = document.getElementById('prStatTotal');
  const prStatServicios = document.getElementById('prStatServicios');
  const prStatAsesorias = document.getElementById('prStatAsesorias');
  const prFiltrosGroup = document.getElementById('prFiltrosGroup');
  const prInputBuscar = document.getElementById('prInputBuscar');
  const prBtnNuevo = document.getElementById('prBtnNuevo');
  const prBtnCrearPrimero = document.getElementById('prBtnCrearPrimero');
  const prBtnSincronizar = document.getElementById('prBtnSincronizar');

  let categoriaFiltro = 'todos';
  let textoBusqueda = '';
  let productosCache = [];
  const cardMap = new Map();
  let _noMatchEl = null;

  function cambiarTabPrincipal(tab = 'catalogo') {
    const esAj = tab === 'ajustes';
    prTabsBar?.querySelectorAll('.pr-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.prTab === tab);
    });
    if (prTabCatalogo) prTabCatalogo.hidden = esAj;
    if (prTabAjustes) prTabAjustes.hidden = !esAj;
    if (esAj) inicializarAjustesServicios();
  }

  prTabsBar?.addEventListener('click', (e) => {
    const btn = e.target.closest('.pr-tab-btn[data-pr-tab]');
    if (btn) cambiarTabPrincipal(btn.dataset.prTab);
  });

  function ensureNoMatchEl() {
    if (_noMatchEl) return _noMatchEl;
    _noMatchEl = document.createElement('div');
    _noMatchEl.className = 'pr-empty-search';
    _noMatchEl.hidden = true;
    _noMatchEl.innerHTML = `<i class="fa-solid fa-magnifying-glass"></i><p>No se encontraron servicios con ese filtro.</p>`;
    return _noMatchEl;
  }

  function actualizarMetricas() {
    const total = productosCache.length;
    const psic = productosCache.filter((p) => p.tipo !== 'taller').length;
    const tall = productosCache.filter((p) => p.tipo === 'taller').length;
    if (prStatTotal) prStatTotal.textContent = String(total);
    if (prStatServicios) prStatServicios.textContent = String(psic);
    if (prStatAsesorias) prStatAsesorias.textContent = String(tall);
    if (prTabBadgeTotal) prTabBadgeTotal.textContent = String(total);
  }

  function crearTarjetaDOM(rawP) {
    const p = normalizarProducto(rawP);
    const el = document.createElement('article');
    el.className = `pr-card${p.estado === 'publicado' ? '' : ' pausado'}`;
    el.dataset.id = p.id;

    const nomEs = p.nombre?.es || p.slug;
    const nomEn = p.nombre?.en || '';
    const durEs = p.duracion?.es || '45 - 60 min';
    const modEs = p.modalidad?.es || 'Presencial y Online';
    const badgeEs = p.badge?.es || (p.tipo === 'taller' ? 'Taller' : 'Servicio');
    const tagClase = p.tagClase || 'badge-serenidad';
    const slugRuta = `/${p.slug}`;
    const publicado = p.estado === 'publicado';

    el.innerHTML = `
      <div class="pr-card-header">
        <div class="pr-card-badges">
          <span class="pr-code-chip">#${esc(p.servicioId || '50001')}</span>
          <span class="pr-badge-tag ${esc(tagClase)}">
            <i class="${esc(p.badgeIcon || 'fa-solid fa-star')}"></i>
            <span>${esc(badgeEs)}</span>
          </span>
        </div>
        <div class="pr-header-right">
          <button type="button" class="pr-btn-pin ${p.pin ? 'is-pinned' : ''}" data-pin-id="${esc(p.id)}" data-witip="${p.pin ? 'Quitar de portada (Pin)' : 'Fijar en primeros lugares'}" data-wtipo="top">
            <i class="fa-solid fa-thumbtack"></i>
          </button>
          <label class="pr-switch-wrap">
            <span class="pr-switch-label ${publicado ? 'activo' : ''}">${publicado ? 'Activo' : 'Borrador'}</span>
            <span class="pr-switch">
              <input type="checkbox" class="pr-input-switch" data-id="${esc(p.id)}" ${publicado ? 'checked' : ''} />
              <span class="pr-slider"></span>
            </span>
          </label>
        </div>
      </div>

      <div class="pr-card-media">
        <img class="pr-card-img" src="${esc(resolverUrlCompleta(p.imagen))}" alt="${esc(nomEs)}" loading="lazy" />
        <div class="pr-media-overlay">
          <span class="pr-rating-pill"><i class="fa-solid fa-star"></i> ${Number(p.rating ?? 5).toFixed(1)}</span>
          ${p.galeria?.length ? `<span class="pr-pack-pill pr-galeria-pill"><i class="fa-regular fa-images"></i> ${p.galeria.length} fotos</span>` : ''}
        </div>
      </div>

      <div class="pr-card-body">
        <h3 class="pr-card-title">${esc(nomEs)}</h3>
        ${nomEn ? `<div class="pr-card-sub-en">${esc(nomEn)}</div>` : ''}

        <div class="pr-slug-row">
          <a href="${esc(slugRuta)}" target="_blank" rel="noopener" class="pr-slug-link" data-witip="Abrir página SEO pública ${esc(slugRuta)}" data-wtipo="top">
            <i class="fa-solid fa-link"></i>
            <span>${esc(slugRuta)}</span>
            <i class="fa-solid fa-arrow-up-right-from-square pr-ext-ico"></i>
          </a>
          <button type="button" class="pr-btn-copy-slug" data-copy-slug="${esc(slugRuta)}" data-witip="Copiar ruta ${esc(slugRuta)}" data-wtipo="top">
            <i class="fa-regular fa-copy"></i>
          </button>
        </div>

        <div class="pr-card-specs">
          <span class="pr-spec-chip"><i class="fa-regular fa-clock"></i> <span class="pr-chip-dur">${esc(durEs)}</span></span>
          <span class="pr-spec-chip"><i class="fa-solid fa-video"></i> <span class="pr-chip-mod">${esc(modEs)}</span></span>
        </div>

        <div class="pr-quick-edit-row">
          <div class="pr-quick-field">
            <span class="pr-quick-label">Precio (S/)</span>
            <div class="pr-quick-input-wrap">
              <span class="pr-quick-prefix">S/</span>
              <input type="text" inputmode="decimal" class="pr-quick-input pr-quick-precio" data-id="${esc(p.id)}" value="${Number(p.precioPEN ?? 85)}" title="Modificar precio oficial" />
            </div>
          </div>
          <div class="pr-quick-field">
            <span class="pr-quick-label">Duración (ES)</span>
            <input type="text" class="pr-quick-input pr-quick-duracion" data-id="${esc(p.id)}" value="${esc(durEs)}" title="Modificar duración oficial" />
          </div>
        </div>

        <div class="pr-card-footer">
          <button type="button" class="pr-btn-edit" data-id="${esc(p.id)}">
            <i class="fa-solid fa-pen-to-square"></i> Editar Completo
          </button>
          <button type="button" class="pr-btn-del" data-id="${esc(p.id)}" title="Eliminar servicio">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </div>
    `;

    cardMap.set(p.id, {
      el,
      data: p,
      imgEl: el.querySelector('.pr-card-img'),
      titleEl: el.querySelector('.pr-card-title'),
      subEl: el.querySelector('.pr-card-sub-en'),
      switchEl: el.querySelector('.pr-input-switch'),
      switchLabelEl: el.querySelector('.pr-switch-label'),
      pinEl: el.querySelector('.pr-btn-pin'),
      precioEl: el.querySelector('.pr-quick-precio'),
      durEl: el.querySelector('.pr-quick-duracion'),
      chipDurEl: el.querySelector('.pr-chip-dur'),
      galPillEl: el.querySelector('.pr-galeria-pill')
    });
    return el;
  }

  function actualizarDOMTarjeta(ref, rawP) {
    const p = normalizarProducto(rawP);
    ref.data = p;
    const publicado = p.estado === 'publicado';
    ref.el.classList.toggle('pausado', !publicado);
    if (ref.switchEl) ref.switchEl.checked = publicado;
    if (ref.switchLabelEl) {
      ref.switchLabelEl.textContent = publicado ? 'Activo' : 'Borrador';
      ref.switchLabelEl.classList.toggle('activo', publicado);
    }
    if (ref.pinEl) ref.pinEl.classList.toggle('is-pinned', Boolean(p.pin));
    const urlImg = resolverUrlCompleta(p.imagen);
    if (ref.imgEl && ref.imgEl.getAttribute('src') !== urlImg) ref.imgEl.src = urlImg;
    if (ref.titleEl) ref.titleEl.textContent = p.nombre?.es || p.slug;
    if (ref.subEl) ref.subEl.textContent = p.nombre?.en || '';
    if (ref.precioEl && document.activeElement !== ref.precioEl) ref.precioEl.value = String(p.precioPEN ?? 85);
    if (ref.durEl && document.activeElement !== ref.durEl) ref.durEl.value = p.duracion?.es || '45 - 60 min';
    if (ref.chipDurEl) ref.chipDurEl.textContent = p.duracion?.es || '45 - 60 min';
    if (ref.galPillEl && p.galeria?.length) {
      ref.galPillEl.innerHTML = `<i class="fa-regular fa-images"></i> ${p.galeria.length} fotos`;
    }
  }

  function aplicarFiltros() {
    if (!prGrid || !prEmpty) return;
    if (!productosCache.length) {
      prEmpty.hidden = false;
      prGrid.hidden = true;
      ensureNoMatchEl().hidden = true;
      return;
    }

    prEmpty.hidden = true;
    prGrid.hidden = false;

    const q = textoBusqueda.toLowerCase().trim();
    let visibles = 0;

    productosCache.forEach((raw) => {
      const p = normalizarProducto(raw);
      const ref = cardMap.get(p.id);
      if (!ref) return;
      const matchTipo =
        categoriaFiltro === 'todos' ||
        (categoriaFiltro === 'pin' ? Boolean(p.pin) : p.tipo === categoriaFiltro);
      const blob = `${p.nombre?.es || ''} ${p.nombre?.en || ''} ${p.slug || ''} ${p.servicioId || ''} ${p.enfoque?.es || ''}`.toLowerCase();
      const matchTexto = !q || blob.includes(q);
      const mostrar = matchTipo && matchTexto;
      ref.el.hidden = !mostrar;
      if (mostrar) visibles++;
    });

    ensureNoMatchEl().hidden = visibles > 0;
  }

  function limpiarSkeletons() {
    prGrid?.querySelectorAll('.pr-skeleton-card').forEach((n) => n.remove());
  }

  function renderCatalogo() {
    if (!prGrid) return;
    limpiarSkeletons();
    actualizarMetricas();

    const listaOrdenada = [...productosCache].map(normalizarProducto).sort((a, b) => (a.orden || 999) - (b.orden || 999));
    const idsPresentes = new Set(listaOrdenada.map((p) => p.id));

    for (const [id, ref] of cardMap.entries()) {
      if (!idsPresentes.has(id)) {
        ref.el.remove();
        cardMap.delete(id);
      }
    }

    const frag = document.createDocumentFragment();
    listaOrdenada.forEach((p) => {
      let ref = cardMap.get(p.id);
      if (ref) {
        actualizarDOMTarjeta(ref, p);
      } else {
        crearTarjetaDOM(p);
        ref = cardMap.get(p.id);
      }
      frag.appendChild(ref.el);
    });
    frag.appendChild(ensureNoMatchEl());
    prGrid.appendChild(frag);
    aplicarFiltros();
    wiTip();
  }

  inicializarModalProducto();
  productosCache = obtenerProductosLocal();
  renderCatalogo();

  prBtnNuevo?.addEventListener('click', () => abrirModalProducto(null));
  prBtnCrearPrimero?.addEventListener('click', () => abrirModalProducto(null));

  prFiltrosGroup?.addEventListener('click', (e) => {
    const btn = e.target.closest('.pr-filter-pill[data-categoria]');
    if (!btn) return;
    prFiltrosGroup.querySelectorAll('.pr-filter-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    categoriaFiltro = btn.dataset.categoria || 'todos';
    aplicarFiltros();
  });

  prInputBuscar?.addEventListener('input', (e) => {
    textoBusqueda = e.target.value || '';
    aplicarFiltros();
  });

  prBtnSincronizar?.addEventListener('click', async () => {
    const stop = wiSpin(prBtnSincronizar, true, 'Sincronizando...');
    try {
      const res = await sincronizarServiciosD1();
      productosCache = res.datos || [];
      renderCatalogo();
      Notificacion('Catálogo sincronizado desde Cloudflare D1.', 'success');
    } catch (err) {
      Notificacion(err?.message || 'Error al sincronizar', 'error');
    } finally {
      stop?.();
    }
  });

  // Delegación en Grid: Switch Estado, Pin, Copy Slug, Quick Precio/Duración, Editar, Eliminar
  prGrid?.addEventListener('change', async (e) => {
    const sw = e.target.closest('.pr-input-switch');
    if (sw) {
      const id = sw.dataset.id;
      await cambiarEstadoServicioD1(id, sw.checked ? 'publicado' : 'borrador');
      productosCache = obtenerProductosLocal();
      renderCatalogo();
      return;
    }

    const qPrecio = e.target.closest('.pr-quick-precio');
    if (qPrecio) {
      const id = qPrecio.dataset.id;
      const item = obtenerProductosLocal().find((x) => x.id === id);
      const val = parseFloat(String(qPrecio.value || '').replace(',', '.'));
      if (!item || isNaN(val) || val < 0) return;
      item.precioPEN = val;
      void guardarServicioD1(item, { background: true });
      qPrecio.classList.add('pr-input-saved');
      setTimeout(() => qPrecio.classList.remove('pr-input-saved'), 900);
      return;
    }

    const qDur = e.target.closest('.pr-quick-duracion');
    if (qDur) {
      const id = qDur.dataset.id;
      const item = obtenerProductosLocal().find((x) => x.id === id);
      const val = qDur.value.trim();
      if (!item || !val) return;
      item.duracion = { ...(typeof item.duracion === 'object' ? item.duracion : {}), es: val };
      void guardarServicioD1(item, { background: true });
      qDur.classList.add('pr-input-saved');
      setTimeout(() => qDur.classList.remove('pr-input-saved'), 900);
    }
  });

  prGrid?.addEventListener('click', async (e) => {
    const btnEdit = e.target.closest('.pr-btn-edit');
    if (btnEdit) {
      const item = obtenerProductosLocal().find((x) => x.id === btnEdit.dataset.id);
      if (item) abrirModalProducto(item);
      return;
    }

    const btnPin = e.target.closest('.pr-btn-pin');
    if (btnPin) {
      const item = obtenerProductosLocal().find((x) => x.id === btnPin.dataset.pinId);
      if (!item) return;
      item.pin = !item.pin;
      void guardarServicioD1(item, { background: true });
      productosCache = obtenerProductosLocal();
      renderCatalogo();
      return;
    }

    const btnCopy = e.target.closest('.pr-btn-copy-slug');
    if (btnCopy) {
      const path = btnCopy.dataset.copySlug || '/';
      wicopy(`${window.location.origin}${path}`, btnCopy);
      return;
    }

    const btnDel = e.target.closest('.pr-btn-del');
    if (btnDel) {
      const id = btnDel.dataset.id;
      const item = obtenerProductosLocal().find((x) => x.id === id);
      const ok = await wiConfirmar(`¿Eliminar permanentemente "${item?.nombre?.es || id}" de Cloudflare D1?`, {
        titulo: 'Eliminar Servicio',
        tipo: 'danger',
        siTexto: 'Sí, eliminar'
      });
      if (!ok) return;
      await eliminarServicioD1(id);
      productosCache = obtenerProductosLocal();
      renderCatalogo();
    }
  });

  window.addEventListener('producto-guardado', () => {
    productosCache = obtenerProductosLocal();
    renderCatalogo();
  });

  window.addEventListener('wi:servicios-actualizado', (e) => {
    productosCache = Array.isArray(e.detail) ? e.detail : obtenerProductosLocal();
    renderCatalogo();
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicializarProductos);
  else inicializarProductos();
  document.addEventListener('astro:page-load', inicializarProductos);
}

export default { inicializarProductos };
