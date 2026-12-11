// src/feature/personal/modulos/clientes/tabs/shared.js
// Helpers compartidos entre todos los tabs del módulo Clientes (0 código duplicado)
import { datosNegocio } from '@/negocio.js';
import { generarPlantillaCita } from '../../correo/plantillas/citas.js';
import {
  obtenerClientes,
  obtenerPlantillasClientesLocal,
  generarSiguienteCodigoCita,
  generarTokenNuevo
} from '../dataClientes.js';

export function generarLinkPortal(uid, email) {
  const base = typeof window !== 'undefined' ? window.location.origin : 'https://consultorioamerica.com';
  const params = new URLSearchParams();
  if (uid) params.set('uid', uid);
  if (email) params.set('email', email);
  return `${base}/login?${params.toString()}`;
}

export function abrirWhatsAppCliente(c) {
  const cel = (c.celular || '').replace(/\D/g, '');
  const link = generarLinkPortal(c.uid, c.email);
  const texto = `Hola ${c.nombre}, te saluda la Lic. Sofia Reynaga (Consultorio Psicológico América). Enlace de acceso a tu Portal de Paciente: ${link} (Correo: ${c.email}, Clave inicial: ${c.celular}).`;
  const url = cel ? `https://wa.me/51${cel}?text=${encodeURIComponent(texto)}` : `https://wa.me/?text=${encodeURIComponent(texto)}`;
  window.open(url, '_blank');
}

export function construirLoginLinkPaciente(p, extras = {}) {
  if (!p) return '';
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://consultorioamerica.com';
  const codigo = extras.codigo || generarSiguienteCodigoCita();
  if (extras.modoPublico) {
    const primerNombre = String(p.nombre || '').trim().split(/\s+/)[0] || '';
    const tokenConf = generarTokenNuevo({
      u: p.uid,
      fn: primerNombre,
      cid: extras.citaId || '',
      cod: codigo,
      f: extras.fecha || '',
      h: extras.hora || '19:30',
      s: extras.servicio || 'Psicoterapia Individual (TCC)',
      mod: extras.modalidad || 'Virtual Vía Google Meet'
    });
    return `${origin}/citas?cita=${encodeURIComponent(codigo)}&t=${tokenConf}`;
  }
  if (p.estado === 'sin-password') {
    const tokenPac = generarTokenNuevo({
      u: p.uid,
      sid: p.smileId || '',
      usr: p.usuario || '',
      n: `${p.nombre} ${p.apellidos || ''}`.trim(),
      e: p.email || '',
      c: p.celular || '',
      cod: codigo,
      f: extras.fecha ?? (document.getElementById('ctProFecha')?.value || ''),
      h: extras.hora ?? (document.getElementById('ctProHora')?.value || '19:30'),
      s: extras.servicio ?? (document.getElementById('ctProServicio')?.value || 'Psicoterapia Individual (TCC)'),
      mod: extras.modalidad ?? (document.getElementById('ctProModalidad')?.value || 'Virtual Vía Google Meet'),
      meet: extras.enlaceMeet ?? (document.getElementById('ctProMeet')?.value?.trim() || '')
    });
    return `${origin}/login?nuevo=${tokenPac}`;
  }
  return `${origin}/cliente?confirmar=${encodeURIComponent(codigo)}`;
}

export function resolverNombreNegocio() {
  return (
    datosNegocio?.nombreComercial ||
    (typeof datosNegocio?.identidad?.nombre === 'object' ? datosNegocio.identidad.nombre.es : datosNegocio?.identidad?.nombre) ||
    datosNegocio?.nombre ||
    'Consultorio Psicológico América'
  );
}

export function construirCorreoCita(d, citaCodigo) {
  const nombreNegocio = resolverNombreNegocio();
  const codigoFinal = citaCodigo || d.codigo || '200101';
  const plantillas = d.plantillas || obtenerPlantillasClientesLocal();
  const asuntoBase = plantillas?.correoAsunto?.trim() || `Confirmación de citas en ${nombreNegocio}`;
  const asunto = d.asuntoCustom?.trim() || `${asuntoBase} (#${codigoFinal})`;
  const res = generarPlantillaCita({
    cliente: d.nombre || 'Paciente',
    citaId: codigoFinal,
    servicio: d.servicio,
    fechaHora: `${d.fecha} · ${d.hora}`,
    modalidad: d.modalidad,
    enlaceMeet: d.enlaceMeet,
    linkPortal: d.linkPortal,
    estadoCita: d.estadoInicial || 'confirmada',
    esNuevoAcceso: Boolean(d.esNuevoAcceso),
    usuario: d.usuario || '',
    precio: d.honorarioPEN > 0 ? d.honorarioPEN.toFixed(2) : '',
    mensajeMarkdown: d.notas,
    plantillaPersonalizada: plantillas,
    negocio: datosNegocio
  });
  const html = typeof res === 'string' ? res : (res?.html || '');
  return { html, asunto };
}

export function abrirModalPreviewCorreo(d) {
  const modal = document.getElementById('ctMailPreviewModal');
  const res = construirCorreoCita(d, d.codigo);
  const asuntoEl = document.getElementById('ctMailModalAsunto');
  if (asuntoEl) asuntoEl.textContent = `Asunto: ${res.asunto || `Confirmación de Cita (${d.fecha} · ${d.hora})`}`;
  const bodyEl = document.getElementById('ctMailModalBody');
  if (bodyEl) {
    bodyEl.innerHTML = '<iframe class="cl-mail-modal-iframe" title="Vista previa del correo"></iframe>';
    const iframe = bodyEl.querySelector('iframe');
    if (iframe) iframe.srcdoc = res.html;
  }
  modal?.classList.add('open');
}

export function setupBuscadorPaciente(inputId, listId, onSelect) {
  const inp = document.getElementById(inputId);
  const list = document.getElementById(listId);
  if (!inp || !list) return;

  function filtrarYMostrar(term) {
    const q = (term || '').toLowerCase().trim();
    const todos = obtenerClientes();
    const matches = q
      ? todos.filter((c) =>
          `${c.nombre} ${c.apellidos || ''}`.toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.smileId || '').includes(q) ||
          (c.celular || '').includes(q)
        )
      : todos.slice(0, 8);

    if (!matches.length) {
      list.innerHTML = `<div class="cl-ac-item"><span style="color:var(--tx2);">Sin coincidencias en el directorio</span></div>`;
    } else {
      list.innerHTML = matches.slice(0, 10).map((c) => `
        <div class="cl-ac-item" data-uid="${c.uid}">
          <div class="cl-ac-item-meta">
            <strong>${c.nombre} ${c.apellidos || ''}</strong>
            <span>${c.email || 'Sin correo'} · ${c.celular || 'S/N'}</span>
          </div>
          <span class="cl-ac-smile">${c.smileId || c.uid.slice(0, 8)}</span>
        </div>
      `).join('');

      list.querySelectorAll('.cl-ac-item[data-uid]').forEach((item) => {
        item.addEventListener('click', () => {
          const c = obtenerClientes().find((x) => x.uid === item.getAttribute('data-uid'));
          if (c) onSelect(c);
          list.classList.remove('open');
        });
      });
    }
    list.classList.add('open');
  }

  inp.addEventListener('focus', () => filtrarYMostrar(inp.value));
  inp.addEventListener('input', (e) => filtrarYMostrar(e.target.value));
  document.addEventListener('click', (e) => {
    if (!e.target.closest(`#${inputId}`) && !e.target.closest(`#${listId}`)) {
      list.classList.remove('open');
    }
  });
}

export function renderSkeletonTabla(tbody, cols = 6, rows = 4) {
  if (!tbody) return;
  tbody.innerHTML = Array.from({ length: rows }, () => `
    <tr>
      <td>
        <div class="cl-user-cell">
          <span class="cl-sk-block cl-sk-avatar"></span>
          <div style="flex:1; display:flex; flex-direction:column; gap:6px;">
            <span class="cl-sk-block cl-sk-line md"></span>
            <span class="cl-sk-block cl-sk-line sm"></span>
          </div>
        </div>
      </td>
      ${Array.from({ length: cols - 2 }, () => `<td><span class="cl-sk-block cl-sk-line md"></span></td>`).join('')}
      <td style="text-align:right;"><span class="cl-sk-block cl-sk-pill"></span></td>
    </tr>
  `).join('');
}

export function mostrarSkeletonsCarga() {
  ['clKpiTotal', 'clKpiMype', 'clKpiIndependientes', 'clKpiFacturacion', 'ctKpiPendientes', 'ctKpiHoy', 'ctKpiConfirmadas', 'ctKpiTotal']
    .forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<span class="cl-sk-block cl-sk-pill" style="height:22px; width:46px;"></span>';
    });
  renderSkeletonTabla(document.getElementById('clTableBody'), 6, 4);
  renderSkeletonTabla(document.getElementById('ctTableBody'), 7, 4);
}
