// src/feature/personal/modulos/productos/productos.js
// Controlador del Módulo Servicios & Talleres (Opción B limpia · 50001+ · Caché + DOM O(1))
import { Notificacion } from '@widev/mensajes.js';
import { wiSpin } from '@widev/spin.js';
import { wiConfirmar } from '@widev/confirmar.js';
import {
  obtenerProductosLocal,
  sincronizarProductosFirestore,
  cambiarEstadoProducto,
  guardarProductoFirestore,
  eliminarProductoFirestore,
  esServicioPublicado
} from './dataProductos.js';
import { inicializarModalProducto, abrirModalProducto } from './modales/modalProducto.js';

const esc = (v = '') =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const calcSearchText = (p) => {
  const enf = typeof p.enfoque === 'object' ? `${p.enfoque?.es || ''} ${p.enfoque?.en || ''}` : (p.enfoque || '');
  return `${p.nombre?.es || ''} ${p.nombre?.en || ''} ${enf} ${p.servicioId || ''} ${p.id || ''}`.toLowerCase();
};

export function inicializarProductos() {
  const panel = document.getElementById('panel-productos');
  if (!panel || panel.dataset.productosInit === 'true') return;
  panel.dataset.productosInit = 'true';

  inicializarModalProducto();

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
  let busquedaTexto = '';
  let _cacheLista = [];
  let _renderedOrderKey = '';
  const _cardsMap = new Map();
  let _noMatchEl = null;

  const ensureNoMatchEl = () => {
    if (_noMatchEl || !prGrid) return _noMatchEl;
    _noMatchEl = document.createElement('div');
    _noMatchEl.id = 'prNoMatchState';
    _noMatchEl.className = 'pr-empty-search';
    _noMatchEl.hidden = true;
    _noMatchEl.innerHTML = `
      <i class="fa-solid fa-magnifying-glass"></i>
      <span>No se encontraron servicios ni talleres que coincidan con la búsqueda.</span>`;
    prGrid.after(_noMatchEl);
    return _noMatchEl;
  };

  function actualizarMetricas(lista = _cacheLista) {
    const total = lista.length;
    let totalTalleres = 0;
    for (const p of lista) if (p.tipo === 'taller') totalTalleres++;
    if (prStatTotal) prStatTotal.textContent = String(total);
    if (prStatServicios) prStatServicios.textContent = String(total - totalTalleres);
    if (prStatAsesorias) prStatAsesorias.textContent = String(totalTalleres);
  }

  function crearCardRef(p) {
    const publicado = esServicioPublicado(p);
    const nombreEs = p.nombre?.es || 'Sin título';
    const nombreEn = p.nombre?.en || '';
    const duracionEs = p.duracion?.es || '45 - 60 min';
    const modalidadEs = p.modalidad?.es || 'Presencial y Online';
    const publicoEs = p.publico?.es || 'Adolescentes y Adultos';
    const badgeEs = p.badge?.es || 'Servicio';
    const codeTag = p.servicioId ? `#${p.servicioId}` : '';
    const imgUrl = p.imagen || '/imgwii/servicios/psicoterapia-individual.webp';

    const el = document.createElement('article');
    el.className = `pr-card${publicado ? '' : ' pausado'}`;
    el.dataset.id = p.id;
    el.innerHTML = `
      <header class="pr-card-header">
        <span class="pr-badge-tag ${esc(p.tagClase || 'badge-serenidad')}">
          <i class="${esc(p.badgeIcon || (p.tipo === 'taller' ? 'fa-solid fa-users' : 'fa-solid fa-star'))}"></i>
          <span class="pr-badge-txt">${esc(badgeEs)}${codeTag ? ` · ${esc(codeTag)}` : ''}</span>
        </span>
        <label class="pr-switch-wrap" title="Publicar o pasar a borrador">
          <span class="pr-switch-label ${publicado ? 'activo' : ''}">${publicado ? 'Publicado' : 'Borrador'}</span>
          <span class="pr-switch">
            <input type="checkbox" class="pr-input-switch" data-id="${esc(p.id)}" ${publicado ? 'checked' : ''} />
            <span class="pr-slider"></span>
          </span>
        </label>
      </header>
      <div class="pr-card-media">
        <img src="${esc(imgUrl)}" alt="${esc(nombreEs)}" class="pr-card-img" loading="lazy" />
      </div>
      <div class="pr-card-body">
        <h3 class="pr-card-title">${esc(nombreEs)}</h3>
        <div class="pr-card-sub-en"${nombreEn ? '' : ' hidden'}>${esc(nombreEn)}</div>
        <div class="pr-card-specs">
          <span class="pr-spec-chip pr-spec-dur"><i class="fa-solid fa-clock"></i> <span>${esc(duracionEs)}</span></span>
          <span class="pr-spec-chip pr-spec-mod"><i class="fa-solid fa-location-dot"></i> <span>${esc(modalidadEs)}</span></span>
          <span class="pr-spec-chip pr-spec-pub"><i class="fa-solid fa-user-tag"></i> <span>${esc(publicoEs)}</span></span>
        </div>
        <div class="pr-quick-edit-row">
          <div class="pr-quick-field">
            <span class="pr-quick-label">Precio Oficial</span>
            <div class="pr-quick-input-wrap">
              <span class="pr-quick-prefix">S/</span>
              <input type="text" inputmode="decimal" class="pr-quick-input pr-quick-precio" data-id="${esc(p.id)}" value="${Number(p.precioPEN ?? 85)}" title="Modificar precio oficial" />
            </div>
          </div>
          <div class="pr-quick-field">
            <span class="pr-quick-label">Duración</span>
            <div class="pr-quick-input-wrap">
              <span class="pr-quick-prefix"><i class="fa-solid fa-clock"></i></span>
              <input type="text" class="pr-quick-input pr-quick-duracion" data-id="${esc(p.id)}" value="${esc(duracionEs)}" title="Modificar duración oficial" />
            </div>
          </div>
        </div>
        <footer class="pr-card-footer">
          <button type="button" class="pr-btn-edit" data-id="${esc(p.id)}">
            <i class="fa-solid fa-pen-to-square"></i> Editar Ficha
          </button>
          <button type="button" class="pr-btn-del" data-id="${esc(p.id)}" title="Eliminar servicio">
            <i class="fa-solid fa-trash"></i>
          </button>
        </footer>
      </div>`;

    return {
      id: p.id,
      el,
      imgUrl,
      cat: p.tipo === 'taller' ? 'taller' : 'psicologia',
      search: calcSearchText(p),
      badgeEl: el.querySelector('.pr-badge-tag'),
      badgeIconEl: el.querySelector('.pr-badge-tag i'),
      badgeTxtEl: el.querySelector('.pr-badge-txt'),
      switchEl: el.querySelector('.pr-input-switch'),
      switchLbl: el.querySelector('.pr-switch-label'),
      imgEl: el.querySelector('.pr-card-img'),
      titleEl: el.querySelector('.pr-card-title'),
      subEl: el.querySelector('.pr-card-sub-en'),
      durChipEl: el.querySelector('.pr-spec-dur span'),
      modChipEl: el.querySelector('.pr-spec-mod span'),
      pubChipEl: el.querySelector('.pr-spec-pub span'),
      precioEl: el.querySelector('.pr-quick-precio'),
      durEl: el.querySelector('.pr-quick-duracion')
    };
  }

  function actualizarCardO1(p) {
    const ref = _cardsMap.get(p?.id);
    if (!ref) return false;
    const publicado = esServicioPublicado(p);
    const nombreEs = p.nombre?.es || 'Sin título';
    const nombreEn = p.nombre?.en || '';
    const duracionEs = p.duracion?.es || '45 - 60 min';
    const modalidadEs = p.modalidad?.es || 'Presencial y Online';
    const publicoEs = p.publico?.es || 'Adolescentes y Adultos';
    const badgeEs = p.badge?.es || 'Servicio';
    const codeTag = p.servicioId ? `#${p.servicioId}` : '';
    const imgUrl = p.imagen || '/imgwii/servicios/psicoterapia-individual.webp';

    ref.cat = p.tipo === 'taller' ? 'taller' : 'psicologia';
    ref.search = calcSearchText(p);
    ref.el.classList.toggle('pausado', !publicado);
    if (ref.badgeEl) ref.badgeEl.className = `pr-badge-tag ${p.tagClase || 'badge-serenidad'}`;
    if (ref.badgeIconEl) ref.badgeIconEl.className = p.badgeIcon || (p.tipo === 'taller' ? 'fa-solid fa-users' : 'fa-solid fa-star');
    if (ref.badgeTxtEl) ref.badgeTxtEl.textContent = `${badgeEs}${codeTag ? ` · ${codeTag}` : ''}`;
    if (ref.switchEl) ref.switchEl.checked = publicado;
    if (ref.switchLbl) {
      ref.switchLbl.textContent = publicado ? 'Publicado' : 'Borrador';
      ref.switchLbl.classList.toggle('activo', publicado);
    }
    if (ref.imgEl && ref.imgUrl !== imgUrl) {
      ref.imgUrl = imgUrl;
      ref.imgEl.src = imgUrl;
    }
    if (ref.imgEl) ref.imgEl.alt = nombreEs;
    if (ref.titleEl) ref.titleEl.textContent = nombreEs;
    if (ref.subEl) {
      ref.subEl.textContent = nombreEn;
      ref.subEl.hidden = !nombreEn;
    }
    if (ref.durChipEl) ref.durChipEl.textContent = duracionEs;
    if (ref.modChipEl) ref.modChipEl.textContent = modalidadEs;
    if (ref.pubChipEl) ref.pubChipEl.textContent = publicoEs;
    if (ref.precioEl && document.activeElement !== ref.precioEl) {
      ref.precioEl.value = String(Number(p.precioPEN ?? 85));
    }
    if (ref.durEl && document.activeElement !== ref.durEl) {
      ref.durEl.value = duracionEs;
    }
    return true;
  }

  function aplicarFiltrosO1() {
    if (!prGrid || _cacheLista.length === 0) return;
    const texto = busquedaTexto.toLowerCase().trim();
    let visibles = 0;
    for (const ref of _cardsMap.values()) {
      const ok = (categoriaFiltro === 'todos' || ref.cat === categoriaFiltro) &&
                 (!texto || ref.search.includes(texto));
      ref.el.hidden = !ok;
      if (ok) visibles++;
    }
    const noMatch = ensureNoMatchEl();
    if (noMatch) noMatch.hidden = visibles > 0;
  }

  function flashInput(el) {
    if (!el) return;
    el.classList.add('pr-input-saved');
    setTimeout(() => el.classList.remove('pr-input-saved'), 1000);
  }

  function renderizar(productos) {
    _cacheLista = Array.isArray(productos) && productos.length > 0 ? productos : obtenerProductosLocal();
    actualizarMetricas(_cacheLista);

    if (_cacheLista.length === 0) {
      if (prGrid) prGrid.replaceChildren();
      _cardsMap.clear();
      _renderedOrderKey = '';
      if (_noMatchEl) _noMatchEl.hidden = true;
      if (prEmpty) prEmpty.style.display = 'flex';
      return;
    }
    if (prEmpty) prEmpty.style.display = 'none';
    if (!prGrid) return;

    const orderKey = _cacheLista.map((p) => p.id).join('|');
    if (orderKey === _renderedOrderKey && _cardsMap.size === _cacheLista.length) {
      for (const p of _cacheLista) actualizarCardO1(p);
      aplicarFiltrosO1();
      return;
    }

    const frag = document.createDocumentFragment();
    _cardsMap.clear();
    for (const p of _cacheLista) {
      const ref = crearCardRef(p);
      _cardsMap.set(p.id, ref);
      frag.appendChild(ref.el);
    }
    prGrid.replaceChildren(frag);
    _renderedOrderKey = orderKey;
    aplicarFiltrosO1();
  }

  prBtnNuevo?.addEventListener('click', () => abrirModalProducto(null));
  prBtnCrearPrimero?.addEventListener('click', () => abrirModalProducto(null));

  prFiltrosGroup?.addEventListener('click', (e) => {
    const btn = e.target.closest('.pr-filter-pill');
    if (!btn) return;
    prFiltrosGroup.querySelectorAll('.pr-filter-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    categoriaFiltro = btn.getAttribute('data-categoria') || 'todos';
    aplicarFiltrosO1();
  });

  prInputBuscar?.addEventListener('input', (e) => {
    busquedaTexto = e.target.value;
    aplicarFiltrosO1();
  });

  prBtnSincronizar?.addEventListener('click', async () => {
    prBtnSincronizar.disabled = true;
    wiSpin(prBtnSincronizar, true);
    try {
      const res = await sincronizarProductosFirestore({ forzarSemilla: false });
      renderizar(res.datos || obtenerProductosLocal());
      const msg = res.origen === 'd1_autosembrado'
        ? 'Tabla D1 sembrada desde cero (50001+).'
        : 'Catálogo sincronizado exitosamente con D1.';
      Notificacion(msg, 'success', 3200);
    } catch {
      Notificacion('Error al sincronizar con D1.', 'error', 3500);
    } finally {
      wiSpin(prBtnSincronizar, false);
      prBtnSincronizar.disabled = false;
    }
  });

  if (prGrid) {
    prGrid.addEventListener('change', async (e) => {
      const id = e.target.getAttribute('data-id');
      if (!id) return;

      if (e.target.classList.contains('pr-input-switch')) {
        const nuevoEstado = e.target.checked ? 'publicado' : 'borrador';
        const ref = _cardsMap.get(id);
        if (ref) {
          ref.el.classList.toggle('pausado', !e.target.checked);
          if (ref.switchLbl) {
            ref.switchLbl.textContent = e.target.checked ? 'Publicado' : 'Borrador';
            ref.switchLbl.classList.toggle('activo', e.target.checked);
          }
        }
        await cambiarEstadoProducto(id, nuevoEstado);
        Notificacion(`Estado actualizado a ${nuevoEstado}.`, 'info', 2000);
        return;
      }

      const item = obtenerProductosLocal().find((p) => p.id === id);
      if (!item) return;

      if (e.target.classList.contains('pr-quick-precio')) {
        const nuevoPrecio = parseFloat(String(e.target.value).replace(/[^0-9.]/g, '')) || 0;
        e.target.value = String(nuevoPrecio);
        item.precioPEN = nuevoPrecio;
        flashInput(e.target);
        await guardarProductoFirestore(item);
      } else if (e.target.classList.contains('pr-quick-duracion')) {
        const nuevaDuracion = e.target.value.trim() || '45 - 60 min';
        e.target.value = nuevaDuracion;
        item.duracion = {
          es: nuevaDuracion,
          en: item.duracion?.en || (nuevaDuracion.includes('min') ? nuevaDuracion.replace('min', 'mins') : nuevaDuracion)
        };
        const ref = _cardsMap.get(id);
        if (ref?.durChipEl) ref.durChipEl.textContent = nuevaDuracion;
        flashInput(e.target);
        await guardarProductoFirestore(item);
      }
    });

    prGrid.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.target.classList.contains('pr-quick-precio') || e.target.classList.contains('pr-quick-duracion'))) {
        e.preventDefault();
        e.target.blur();
      }
    });

    prGrid.addEventListener('click', (e) => {
      const btnEdit = e.target.closest('.pr-btn-edit');
      if (btnEdit) {
        const id = btnEdit.getAttribute('data-id');
        const item = obtenerProductosLocal().find((p) => p.id === id);
        if (item) abrirModalProducto(item);
        return;
      }

      const btnDel = e.target.closest('.pr-btn-del');
      if (btnDel) {
        const id = btnDel.getAttribute('data-id');
        const item = obtenerProductosLocal().find((p) => p.id === id);
        const nombre = item?.nombre?.es || id;

        wiConfirmar({
          titulo: '¿Eliminar servicio?',
          mensaje: `¿Estás seguro de que deseas eliminar permanentemente "${nombre}" del catálogo?`,
          textoConfirmar: 'Sí, eliminar',
          tipo: 'danger'
        }).then(async (confirmado) => {
          if (confirmado) {
            const ref = _cardsMap.get(id);
            if (ref) {
              ref.el.remove();
              _cardsMap.delete(id);
            }
            await eliminarProductoFirestore(id);
            renderizar();
            Notificacion(`Servicio "${nombre}" eliminado.`, 'info', 3000);
          }
        });
      }
    });
  }

  let _renderTimer = null;
  const actualizarConRaf = (fn) => {
    if (_renderTimer) cancelAnimationFrame(_renderTimer);
    _renderTimer = requestAnimationFrame(fn);
  };

  window.addEventListener('producto-guardado', (e) => {
    actualizarConRaf(() => {
      const p = e.detail;
      if (p?.id && _cardsMap.has(p.id)) {
        _cacheLista = obtenerProductosLocal();
        const orderKey = _cacheLista.map((x) => x.id).join('|');
        if (orderKey === _renderedOrderKey) {
          actualizarMetricas(_cacheLista);
          actualizarCardO1(p);
          aplicarFiltrosO1();
          return;
        }
      }
      renderizar();
    });
  });

  window.addEventListener('wi:servicios-actualizado', (e) => {
    const lista = Array.isArray(e.detail) && e.detail.length > 0 ? e.detail : undefined;
    actualizarConRaf(() => renderizar(lista));
  });

  renderizar();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicializarProductos);
  else inicializarProductos();
  document.addEventListener('astro:page-load', inicializarProductos);
}

export default { inicializarProductos };
