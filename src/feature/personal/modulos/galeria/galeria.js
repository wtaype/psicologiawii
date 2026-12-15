// src/feature/personal/modulos/galeria/galeria.js
// 🖼️ Orquestador /personal/galeria — Estilo tourswii-web (Dropzone Ctrl+V, Edición Inline, wiGaleria, R2 + D1)
import { Notificacion } from '@widev/mensajes.js';
import { wiConfirmar } from '@widev/confirmar.js';
import { wiGaleria } from '@widev/galeria.js';
import { wiSpin } from '@widev/spin.js';
import '@widev/witip.js';
import {
  CATEGORIAS_GALERIA,
  EVENTO_GALERIA_ACTUALIZADA,
  actualizarImagenCompleta,
  eliminarImagenGaleria,
  obtenerImagenesGaleria,
  sincronizarGaleriaD1,
  subirImagenGaleria
} from './dataGaleria.js';

const $ = (id) => document.getElementById(id);
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let _visorActivo = null;

export function inicializarGaleria() {
  const root = $('panel-galeria');
  if (!root || root.dataset.galeriaInit === 'true') return;
  root.dataset.galeriaInit = 'true';

  const qs = new URLSearchParams(location.search);
  let filtro = qs.get('cat') || 'todas';
  let lista = obtenerImagenesGaleria();

  const renderFiltros = () => {
    const wrap = $('glFiltros');
    if (!wrap) return;
    const cats = [...new Set([...CATEGORIAS_GALERIA, ...lista.map((i) => i.categoria).filter(Boolean)])];
    const r2Cnt = lista.filter((i) => i.origen === 'r2').length;
    const pills = [
      { key: 'todas', label: `Todas (${lista.length})` },
      ...(r2Cnt ? [{ key: '__r2__', label: `R2 Nube (${r2Cnt})` }] : []),
      ...cats.map((c) => ({ key: c, label: c.charAt(0).toUpperCase() + c.slice(1) })).filter((p) => lista.some((i) => i.categoria === p.key))
    ];
    wrap.innerHTML = pills
      .map((p) => `<button type="button" class="gl-pill ${filtro === p.key ? 'is-on' : ''}" data-gl-f="${esc(p.key)}">${esc(p.label)}</button>`)
      .join('');
  };

  const renderGrid = () => {
    renderFiltros();
    const grid = $('glGrid');
    if (!grid) return;

    const q = ($('glSearch') instanceof HTMLInputElement ? $('glSearch').value : '').trim().toLowerCase();
    const visibles = lista.filter((item) => {
      if (filtro === '__r2__' && item.origen !== 'r2') return false;
      if (filtro !== 'todas' && filtro !== '__r2__' && item.categoria !== filtro) return false;
      if (q && !`${item.titulo} ${item.alt} ${item.nombre} ${item.categoria} ${item.url}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if ($('glStatsBadge')) {
      $('glStatsBadge').textContent = `${visibles.length} ${visibles.length === 1 ? 'archivo' : 'archivos'}`;
    }

    if (!visibles.length) {
      grid.innerHTML = `<div class="gl-empty"><i class="fa-regular fa-images"></i><b>Sin imágenes en este filtro</b><small>Sube o pega imágenes nuevas (Ctrl+V) o cambia de categoría.</small></div>`;
      return;
    }

    grid.innerHTML = visibles.map((img) => {
      const esR2 = img.origen === 'r2';
      const labelCard = img.titulo || img.alt || img.nombre;
      return `<article class="gl-card ${img.pin ? 'is-pin' : ''}" data-id="${esc(img.id)}">
        <div class="gl-thumb-box">
          <img src="${esc(img.url)}" alt="${esc(img.alt || labelCard)}" title="${esc(labelCard)}" class="gl-thumb wi_img_clickable" loading="lazy" />
          <span class="gl-tag-cat">${esc(img.categoria)}</span>
          <span class="gl-tag-src ${esR2 ? 'is-r2' : ''}">${esR2 ? 'R2' : 'Repo'}</span>
          <span class="gl-tag-kb">${img.pesoKb} KB</span>
        </div>
        <div class="gl-body">
          <div>
            <h4 class="gl-tit-card" title="${esc(labelCard)}">${esc(labelCard)}</h4>
            <div class="gl-edit-box" hidden>
              <input type="text" class="gl-in-edit" data-in="alt" value="${esc(img.alt || labelCard)}" placeholder="Título / Alt SEO..." />
              <div class="gl-edit-row">
                <input type="text" class="gl-in-edit" data-in="cat" value="${esc(img.categoria)}" placeholder="Categoría..." />
                <button type="button" class="gl-ico-btn" data-act="save" data-id="${esc(img.id)}" data-witip="Guardar"><i class="fa-solid fa-check"></i></button>
                <button type="button" class="gl-ico-btn" data-act="cancel" data-witip="Cancelar"><i class="fa-solid fa-xmark"></i></button>
              </div>
            </div>
          </div>
          <div class="gl-meta"><span>${esc(img.dimensiones)}</span><span>${esc(img.fecha)}</span></div>
          <div class="gl-acts">
            <button type="button" class="gl-btn-copy" data-act="copy" data-url="${esc(img.url)}" data-witip="Copiar link con dominio actual">
              <i class="fa-regular fa-copy"></i> <span>Copiar URL</span>
            </button>
            <button type="button" class="gl-ico-btn" data-act="md" data-url="${esc(img.url)}" data-alt="${esc(img.alt || labelCard)}" data-witip="Copiar Markdown ![alt](url)">MD</button>
            <button type="button" class="gl-ico-btn ${img.pin ? 'is-pin' : ''}" data-act="pin" data-id="${esc(img.id)}" data-witip="${img.pin ? 'Desfijar' : 'Fijar arriba'}"><i class="fa-solid fa-thumbtack"></i></button>
            <button type="button" class="gl-ico-btn" data-act="edit" data-witip="Editar Alt y Categoría"><i class="fa-solid fa-pen"></i></button>
            <button type="button" class="gl-ico-btn ${esR2 ? 'is-del' : 'is-lock'}" data-act="del" data-id="${esc(img.id)}" data-witip="${esR2 ? 'Eliminar de R2 y D1' : 'Imagen fija del repositorio (/imgwii/)'}">
              <i class="fa-solid ${esR2 ? 'fa-trash' : 'fa-lock'}"></i>
            </button>
          </div>
        </div>
      </article>`;
    }).join('');
  };

  const urlAbsoluta = (u = '') => (/^https?:\/\//i.test(u) ? u : `${location.origin}${u.startsWith('/') ? '' : '/'}${u}`);

  const copiarTexto = async (txt, msg = 'Copiado al portapapeles.') => {
    try {
      await navigator.clipboard.writeText(txt);
      Notificacion(msg, 'success');
      return true;
    } catch {
      Notificacion('No se pudo copiar automáticamente.', 'warning');
      return false;
    }
  };

  const subirLote = async (files) => {
    const validos = [...(files || [])].filter((f) => f && f.type?.startsWith('image/'));
    if (!validos.length) return Notificacion('Selecciona o pega archivos de imagen válidos.', 'warning');

    const cat = ($('glUpCat') instanceof HTMLInputElement ? $('glUpCat').value : '').trim() || 'consultorio';
    const prog = $('glProgWrap');
    const fill = $('glProgFill');
    const txt = $('glProgTxt');
    if (prog) prog.hidden = false;

    let okCount = 0;
    let ultimoUrl = '';
    for (let i = 0; i < validos.length; i++) {
      if (txt) txt.textContent = `Optimizando WebP y subiendo ${i + 1}/${validos.length}...`;
      if (fill) fill.style.width = `${Math.round(((i + 0.5) / validos.length) * 100)}%`;
      try {
        const subido = await subirImagenGaleria(validos[i], cat);
        okCount++;
        ultimoUrl = subido.url;
      } catch (err) {
        Notificacion(err?.message || `Error subiendo ${validos[i].name}`, 'error');
      }
      if (fill) fill.style.width = `${Math.round(((i + 1) / validos.length) * 100)}%`;
    }

    if (prog) setTimeout(() => { prog.hidden = true; if (fill) fill.style.width = '0%'; }, 450);
    if ($('glFileInp') instanceof HTMLInputElement) $('glFileInp').value = '';
    lista = obtenerImagenesGaleria();
    renderGrid();

    if (okCount && ultimoUrl) {
      await copiarTexto(urlAbsoluta(ultimoUrl), `${okCount === 1 ? 'Imagen subida' : `${okCount} imágenes subidas`} y link copiado.`);
    }
  };

  $('glBtnSubir')?.addEventListener('click', () => $('glFileInp')?.click());
  $('glFileInp')?.addEventListener('change', (e) => e.target instanceof HTMLInputElement && subirLote(e.target.files));
  $('glSearch')?.addEventListener('input', renderGrid);

  $('glFiltros')?.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-gl-f]') : null;
    if (!b) return;
    filtro = b.getAttribute('data-gl-f') || 'todas';
    const url = filtro === 'todas' ? location.pathname : `${location.pathname}?cat=${encodeURIComponent(filtro)}`;
    history.replaceState(null, '', url);
    renderGrid();
  });

  const drop = $('glDropzone');
  drop?.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('.gl-drop-cat')) return;
    $('glFileInp')?.click();
  });
  drop?.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('is-over'); });
  drop?.addEventListener('dragleave', () => drop.classList.remove('is-over'));
  drop?.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('is-over');
    subirLote(e.dataTransfer?.files);
  });

  const onPaste = (e) => {
    if (!root.isConnected || root.closest('[hidden]')) return;
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) {
      e.preventDefault();
      subirLote(files);
    }
  };
  document.addEventListener('paste', onPaste);

  $('glGrid')?.addEventListener('click', async (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-act]') : null;
    if (!btn) return;
    const act = btn.getAttribute('data-act');
    const card = btn.closest('.gl-card');
    const id = btn.getAttribute('data-id') || card?.getAttribute('data-id') || '';

    if (act === 'copy') {
      const ok = await copiarTexto(urlAbsoluta(btn.getAttribute('data-url') || ''), 'Link completo copiado.');
      if (ok) {
        btn.classList.add('is-copied');
        const sp = btn.querySelector('span');
        if (sp) sp.textContent = '¡Copiado!';
        setTimeout(() => { btn.classList.remove('is-copied'); if (sp) sp.textContent = 'Copiar URL'; }, 1500);
      }
      return;
    }

    if (act === 'md') {
      const urlMd = urlAbsoluta(btn.getAttribute('data-url') || '');
      await copiarTexto(`![${btn.getAttribute('data-alt') || 'Consultorio América Perú'}](${urlMd})`, 'Etiqueta Markdown ![alt](url) copiada.');
      return;
    }

    if (act === 'edit') {
      const tit = card?.querySelector('.gl-tit-card');
      const box = card?.querySelector('.gl-edit-box');
      if (tit && box) { tit.hidden = true; box.hidden = false; box.querySelector('input')?.focus(); }
      return;
    }

    if (act === 'cancel') {
      const tit = card?.querySelector('.gl-tit-card');
      const box = card?.querySelector('.gl-edit-box');
      if (tit && box) { box.hidden = true; tit.hidden = false; }
      return;
    }

    if (act === 'save') {
      const alt = card?.querySelector('[data-in="alt"]')?.value?.trim();
      const cat = card?.querySelector('[data-in="cat"]')?.value?.trim();
      if (!alt) return Notificacion('Escribe un título o Alt descriptivo.', 'warning');
      await actualizarImagenCompleta(id, { titulo: alt, alt, categoria: (cat || 'otros').toLowerCase() });
      lista = obtenerImagenesGaleria();
      renderGrid();
      Notificacion('Metadatos actualizados.', 'success');
      return;
    }

    if (act === 'pin') {
      const item = lista.find((x) => x.id === id);
      if (!item) return;
      await actualizarImagenCompleta(id, { pin: !item.pin });
      lista = obtenerImagenesGaleria();
      renderGrid();
      return;
    }

    if (act === 'del') {
      const item = lista.find((x) => x.id === id);
      if (!item) return;
      if (item.origen !== 'r2') {
        return Notificacion('Las imágenes base de /imgwii/ están protegidas del borrado.', 'info');
      }
      const ok = await wiConfirmar(`¿Eliminar "${item.alt}" físicamente de Cloudflare R2 y D1?`, {
        titulo: 'Eliminar imagen R2', tipo: 'danger', siTexto: 'Sí, eliminar', noTexto: 'Cancelar'
      });
      if (ok) {
        await eliminarImagenGaleria(id);
        lista = obtenerImagenesGaleria();
        renderGrid();
        Notificacion('Imagen eliminada de R2 y D1.', 'success');
      }
    }
  });

  $('glGrid')?.addEventListener('keydown', (e) => {
    if (!(e.target instanceof HTMLInputElement) || !e.target.classList.contains('gl-in-edit')) return;
    const card = e.target.closest('.gl-card');
    if (e.key === 'Enter') { e.preventDefault(); card?.querySelector('[data-act="save"]')?.click(); }
    else if (e.key === 'Escape') { e.preventDefault(); card?.querySelector('[data-act="cancel"]')?.click(); }
  });

  $('glBtnSync')?.addEventListener('click', async () => {
    const btn = $('glBtnSync');
    const stop = wiSpin(btn, true, 'Sincronizando...');
    try {
      lista = await sincronizarGaleriaD1(true);
      renderGrid();
      Notificacion('Galería sincronizada con Cloudflare R2 y D1.', 'success');
    } catch {
      Notificacion('Error sincronizando galería.', 'error');
    } finally {
      stop?.();
    }
  });

  $('glUpCat')?.addEventListener('focus', async () => {
    const inp = $('glUpCat');
    if (!(inp instanceof HTMLInputElement) || inp.dataset.sug === '1') return;
    inp.dataset.sug = '1';
    try {
      const { wiSugerencias } = await import('@widev/sugerencias.js');
      wiSugerencias(inp, {
        sugerencias: () => [...new Set([...CATEGORIAS_GALERIA, ...lista.map((i) => i.categoria).filter(Boolean)])],
        maxResultados: 8
      });
    } catch {}
  }, { once: true });

  const onSyncEv = () => {
    lista = obtenerImagenesGaleria();
    renderGrid();
  };
  window.addEventListener(EVENTO_GALERIA_ACTUALIZADA, onSyncEv);

  _visorActivo?.destroy?.();
  _visorActivo = wiGaleria('#glGrid img.wi_img_clickable', { altFallback: 'Consultorio América Perú' });

  document.addEventListener('astro:before-swap', () => {
    _visorActivo?.destroy?.();
    _visorActivo = null;
    document.removeEventListener('paste', onPaste);
    window.removeEventListener(EVENTO_GALERIA_ACTUALIZADA, onSyncEv);
  }, { once: true });

  renderGrid();
  sincronizarGaleriaD1(false).then((l) => { lista = l; renderGrid(); }).catch(() => {});
}

export default inicializarGaleria;
