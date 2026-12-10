// src/feature/personal/modulos/productos/modales/modalProducto.js
// Controlador del Modal de Servicios & Talleres (Opción B limpia · 50001+ · 0 datos residuales)
import { wiModal } from '@widev/modales.js';
import { Notificacion } from '@widev/mensajes.js';
import { wiSpin } from '@widev/spin.js';
import { resolverUrlCompleta } from '@/negocio.js';
import {
  guardarProductoFirestore,
  generarSlug,
  generarSiguienteServicioId,
  obtenerProductosLocal,
  esServicioPublicado,
  GARANTIAS_DEFAULT
} from '../dataProductos.js';

export { resolverUrlCompleta };
export const MODAL_ID = 'prModalBackdrop';

const getEl = (id) => document.getElementById(id);

function pintarPreviewImg(urlRaw = '') {
  const previewImg = getEl('prModalPreviewImg');
  const previewEmpty = getEl('prModalPreviewEmpty');
  const fullUrl = resolverUrlCompleta(String(urlRaw || '').trim());
  if (fullUrl && previewImg) {
    previewImg.src = fullUrl;
    previewImg.style.display = 'block';
    if (previewEmpty) previewEmpty.style.display = 'none';
    previewImg.onerror = () => {
      previewImg.style.display = 'none';
      if (previewEmpty) previewEmpty.style.display = 'flex';
    };
  } else {
    if (previewImg) previewImg.style.display = 'none';
    if (previewEmpty) previewEmpty.style.display = 'flex';
  }
}

export function normalizarUrlParaGuardar(urlRaw = '') {
  const u = (urlRaw || '').trim();
  if (!u) return '';
  if (typeof window !== 'undefined' && window.location.origin && u.startsWith(window.location.origin)) {
    return u.replace(window.location.origin, '');
  }
  return u;
}

export function inicializarModalProducto() {
  const modalEl = getEl(MODAL_ID);
  if (!modalEl || modalEl.dataset.modalInit === 'true') return;
  modalEl.dataset.modalInit = 'true';

  const form = getEl('prFormProducto');
  const inputImagen = getEl('prFormImagen');
  const inputBadgeIcon = getEl('prFormBadgeIcon');
  const previewBadgeIcon = getEl('prBadgeIconPreview');
  const btnGuardar = getEl('prBtnGuardarModal');

  getEl('prBtnCerrarModal')?.addEventListener('click', (e) => { e.preventDefault(); cerrarModalProducto(); });
  getEl('prBtnCancelarModal')?.addEventListener('click', (e) => { e.preventDefault(); cerrarModalProducto(); });
  modalEl.addEventListener('click', (e) => { if (e.target === modalEl) cerrarModalProducto(); });

  const actualizarPreview = () => pintarPreviewImg(inputImagen?.value || '');

  inputImagen?.addEventListener('input', actualizarPreview);
  inputImagen?.addEventListener('change', actualizarPreview);
  inputBadgeIcon?.addEventListener('input', () => {
    if (previewBadgeIcon) previewBadgeIcon.innerHTML = `<i class="${inputBadgeIcon.value.trim() || 'fa-solid fa-star'}"></i>`;
  });

  document.querySelectorAll('.pr-modal-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.pr-modal-tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.pr-lang-pane').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      getEl(btn.getAttribute('data-target'))?.classList.add('active');
    });
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombreEs = getEl('prFormNombreEs')?.value.trim() || '';
    if (!nombreEs) {
      Notificacion('El nombre del servicio es requerido.', 'warning', 3000);
      return;
    }

    const idExistente = getEl('prFormId')?.value.trim() || '';
    const previo = idExistente ? obtenerProductosLocal().find((x) => x.id === idExistente) : null;
    const slug = previo?.slug || idExistente || generarSlug(nombreEs);
    const tipo = getEl('prFormCategoria')?.value === 'taller' ? 'taller' : 'psicologia';
    const precioPEN = parseFloat(String(getEl('prFormPrecio')?.value || '').replace(/[^0-9.]/g, '')) || (tipo === 'taller' ? 50 : 85);
    const orden = parseInt(String(getEl('prFormOrden')?.value || '').replace(/[^0-9]/g, ''), 10) || 1;
    const servicioId = getEl('prFormServicioId')?.value.trim() || previo?.servicioId || generarSiguienteServicioId();

    const durEs = getEl('prFormDuracionEs')?.value.trim() || '45 - 60 min';
    const durEn = getEl('prFormDuracionEn')?.value.trim() || previo?.duracion?.en || (durEs.includes('min') ? durEs.replace('min', 'mins') : durEs);
    const modEs = getEl('prFormModalidadEs')?.value.trim() || 'Presencial y Online';
    const modEn = getEl('prFormModalidadEn')?.value.trim() || (modEs === 'Presencial y Online' ? 'In-Person & Online' : modEs);
    const pubEs = getEl('prFormPublicoEs')?.value.trim() || 'Adolescentes y Adultos';
    const pubEn = getEl('prFormPublicoEn')?.value.trim() || 'Teens and Adults';
    const badgeEs = getEl('prFormBadgeTexto')?.value.trim() || 'Más Solicitado';
    const badgeEn = getEl('prFormBadgeTextoEn')?.value.trim() || (badgeEs === 'Más Solicitado' ? 'Most Requested' : badgeEs);
    const enfEs = getEl('prFormEnfoque')?.value.trim() || previo?.enfoque?.es || 'Cognitivo Conductual / ACT';
    const enfEn = getEl('prFormEnfoqueEn')?.value.trim() || previo?.enfoque?.en || (enfEs === 'Cognitivo Conductual / ACT' ? 'Cognitive Behavioral / ACT' : enfEs);

    const parseLines = (v = '') => v.split('\n').map((s) => s.trim()).filter(Boolean);
    const garEs = parseLines(getEl('prFormGarantiasEs')?.value || '');
    const garEn = parseLines(getEl('prFormGarantiasEn')?.value || '');

    const payload = {
      ...(previo || {}),
      id: slug,
      slug,
      servicioId,
      langId: previo?.langId || `srv_${slug}`,
      tipo,
      orden,
      pin: getEl('prFormPin')?.value === '1',
      estado: getEl('prFormEstado')?.value === 'borrador' ? 'borrador' : 'publicado',
      precioPEN,
      enfoque: { ...(typeof previo?.enfoque === 'object' && previo.enfoque ? previo.enfoque : {}), es: enfEs, en: enfEn },
      imagen: normalizarUrlParaGuardar(inputImagen?.value || '/imgwii/servicios/psicoterapia-individual.webp'),
      badgeIcon: (inputBadgeIcon?.value || '').trim() || 'fa-solid fa-star',
      tagClase: getEl('prFormTagClase')?.value || 'badge-serenidad',
      duracion: { es: durEs, en: durEn },
      modalidad: { es: modEs, en: modEn },
      publico: { es: pubEs, en: pubEn },
      badge: { es: badgeEs, en: badgeEn },
      nombre: { es: nombreEs, en: getEl('prFormNombreEn')?.value.trim() || '' },
      descripcion: { es: getEl('prFormDescEs')?.value.trim() || '', en: getEl('prFormDescEn')?.value.trim() || '' },
      garantias: {
        es: garEs.length ? garEs : GARANTIAS_DEFAULT.es,
        en: garEn.length ? garEn : GARANTIAS_DEFAULT.en
      }
    };

    if (btnGuardar) { btnGuardar.disabled = true; wiSpin(btnGuardar, true); }
    try {
      await guardarProductoFirestore(payload);
      cerrarModalProducto();
      Notificacion(idExistente ? `Servicio "${nombreEs}" actualizado con éxito.` : `Servicio "${nombreEs}" registrado (#${servicioId}).`, 'success', 3200);
      window.dispatchEvent(new CustomEvent('producto-guardado', { detail: payload }));
    } catch {
      Notificacion('Error al guardar en D1.', 'error', 4000);
    } finally {
      if (btnGuardar) { wiSpin(btnGuardar, false); btnGuardar.disabled = false; }
    }
  });
}

export function abrirModalProducto(producto = null) {
  const modalEl = getEl(MODAL_ID);
  if (!modalEl) return;

  document.querySelectorAll('.pr-modal-tab-btn').forEach((b) => b.classList.remove('active'));
  document.querySelectorAll('.pr-lang-pane').forEach((p) => p.classList.remove('active'));
  document.querySelector('.pr-modal-tab-btn[data-target="pane-es"]')?.classList.add('active');
  getEl('pane-es')?.classList.add('active');

  const tituloEl = getEl('prModalTitle');
  const form = getEl('prFormProducto');
  const inputImagen = getEl('prFormImagen');
  const inputBadgeIcon = getEl('prFormBadgeIcon');
  const previewBadgeIcon = getEl('prBadgeIconPreview');

  const setVal = (id, v) => { const el = getEl(id); if (el) el.value = String(v ?? ''); };

  if (producto) {
    const nombreEs = producto.nombre?.es || '';
    if (tituloEl) {
      tituloEl.innerHTML = `<i class="fa-solid fa-pen-to-square"></i> `;
      tituloEl.append(`Editar: ${nombreEs || producto.id}`);
    }
    setVal('prFormId', producto.id);
    setVal('prFormPrecio', producto.precioPEN ?? 85);
    setVal('prFormServicioId', producto.servicioId || '');
    setVal('prFormOrden', producto.orden ?? 1);
    setVal('prFormDuracionEs', producto.duracion?.es || '45 - 60 min');
    setVal('prFormDuracionEn', producto.duracion?.en || '45 - 60 mins');
    setVal('prFormCategoria', producto.tipo === 'taller' ? 'taller' : 'psicologia');
    setVal('prFormEnfoque', typeof producto.enfoque === 'object' ? (producto.enfoque?.es || 'Cognitivo Conductual / ACT') : (producto.enfoque || 'Cognitivo Conductual / ACT'));
    setVal('prFormBadgeIcon', producto.badgeIcon || 'fa-solid fa-star');
    if (previewBadgeIcon) previewBadgeIcon.innerHTML = `<i class="${producto.badgeIcon || 'fa-solid fa-star'}"></i>`;
    setVal('prFormBadgeTexto', producto.badge?.es || 'Más Solicitado');
    setVal('prFormEstado', esServicioPublicado(producto) ? 'publicado' : 'borrador');
    setVal('prFormTagClase', producto.tagClase === 'badge-gold' ? 'badge-oro' : (producto.tagClase || 'badge-serenidad'));
    setVal('prFormPin', producto.pin ? '1' : '0');
    setVal('prFormImagen', resolverUrlCompleta(producto.imagen || '/imgwii/servicios/psicoterapia-individual.webp'));

    setVal('prFormNombreEs', nombreEs);
    setVal('prFormDescEs', producto.descripcion?.es || '');
    setVal('prFormModalidadEs', producto.modalidad?.es || 'Presencial y Online');
    setVal('prFormPublicoEs', producto.publico?.es || 'Adolescentes y Adultos');
    setVal('prFormGarantiasEs', (producto.garantias?.es || []).join('\n'));

    setVal('prFormNombreEn', producto.nombre?.en || '');
    setVal('prFormDescEn', producto.descripcion?.en || '');
    setVal('prFormModalidadEn', producto.modalidad?.en || 'In-Person & Online');
    setVal('prFormPublicoEn', producto.publico?.en || 'Teens and Adults');
    setVal('prFormBadgeTextoEn', producto.badge?.en || 'Most Requested');
    setVal('prFormEnfoqueEn', typeof producto.enfoque === 'object' ? (producto.enfoque?.en || '') : '');
    setVal('prFormGarantiasEn', (producto.garantias?.en || []).join('\n'));
  } else {
    if (tituloEl) tituloEl.innerHTML = `<i class="fa-solid fa-plus"></i> Registrar Nuevo Servicio en Catálogo`;
    form?.reset();
    setVal('prFormId', '');
    setVal('prFormPrecio', '85');
    setVal('prFormServicioId', generarSiguienteServicioId());
    setVal('prFormOrden', obtenerProductosLocal().length + 1);
    setVal('prFormDuracionEs', '45 - 60 min');
    setVal('prFormDuracionEn', '45 - 60 mins');
    setVal('prFormCategoria', 'psicologia');
    setVal('prFormEnfoque', 'Cognitivo Conductual / ACT');
    setVal('prFormBadgeIcon', 'fa-solid fa-star');
    if (previewBadgeIcon) previewBadgeIcon.innerHTML = `<i class="fa-solid fa-star"></i>`;
    setVal('prFormBadgeTexto', 'Más Solicitado');
    setVal('prFormEstado', 'publicado');
    setVal('prFormTagClase', 'badge-serenidad');
    setVal('prFormPin', '0');
    setVal('prFormImagen', resolverUrlCompleta('/imgwii/servicios/psicoterapia-individual.webp'));

    setVal('prFormModalidadEs', 'Presencial y Online');
    setVal('prFormPublicoEs', 'Adolescentes y Adultos');
    setVal('prFormGarantiasEs', 'Espacio seguro y 100% confidencial\nHerramientas prácticas para tu vida diaria\nAcompañamiento cálido basado en evidencia científica');

    setVal('prFormModalidadEn', 'In-Person & Online');
    setVal('prFormPublicoEn', 'Teens and Adults');
    setVal('prFormBadgeTextoEn', 'Most Requested');
    setVal('prFormEnfoqueEn', 'Cognitive Behavioral / ACT');
    setVal('prFormGarantiasEn', 'Safe and 100% confidential space\nPractical tools for daily life\nCompassionate evidence-based care');
  }

  pintarPreviewImg(inputImagen?.value || '');
  wiModal.open(MODAL_ID);
}

export function cerrarModalProducto() {
  getEl(MODAL_ID)?.classList.remove('open', 'active');
  wiModal.close(MODAL_ID);
}

export default { inicializarModalProducto, abrirModalProducto, cerrarModalProducto };
