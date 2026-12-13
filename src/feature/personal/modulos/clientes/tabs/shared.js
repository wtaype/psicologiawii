import { linkweb } from '@wii';
import { Saludar } from '@widev/saludo.js';
// src/feature/personal/modulos/clientes/tabs/shared.js
// Helpers compartidos entre todos los tabs del módulo Clientes (0 código duplicado)
import { formatearHorarioLocal } from '@widev/fecha.js';
import { getNombre } from '@widev/nombre.js';
import { datosNegocio } from '@/negocio.js';
import { buildRuta, getCoreLang } from '@idioma';
import { wiPath } from '@widev/navegador.js';
import { enviarCorreo } from '../correo/enviar.js';
import { generarPlantillaCita, escapar } from '../correo/citas.js';
import {
  obtenerClientes,
  obtenerAjustesClientesLocal,
  normalizarModalidadCita,
  obtenerPlantillasClientesLocal,
  PLANTILLAS_DEFAULT,
  generarSiguienteCodigoCita,
  generarTokenNuevo
} from '../dataClientes.js';

import { envoltorioBase, boton } from '../correo/base.js';

export function paraHtml(datos) {
  const copia = { ...datos };
  for (const [campo, valor] of Object.entries(datos)) {
    if (typeof valor === 'string') copia[campo] = escapar(valor);
  }
  return copia;
}

export function generarLinkPortal(uid, email) {
  const base = new URL(linkweb).origin;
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
  const origin = new URL(linkweb).origin;
  const codigo = extras.codigo || generarSiguienteCodigoCita();
  if (p.estado === 'sin-password') {
    const tokenPac = generarTokenNuevo({
      u: p.uid,
      sid: p.smileId || '',
      usr: p.usuario || '',
      n: `${p.nombre} ${p.apellidos || ''}`.trim(),
      e: p.email || '',
      c: p.celular || ''
    });
    return `${origin}/login?nuevo=${tokenPac}`;
  }
  return `${origin}/cliente?confirmar=${encodeURIComponent(codigo)}`;
}

export function leerDestinoCita(modalidad, valor, direccion = '') {
  const url = wiPath.https(valor);
  return { enlace: url, direccion: normalizarModalidadCita(modalidad) === 'Online' ? '' : direccion };
}

export function enlazarModalidadCita(select, input, direccion) {
  const label = input.labels[0];
  const validar = () => input.setCustomValidity(input.value && !wiPath.https(input.value) ? 'Pega un enlace https:// válido.' : '');
  function actualizar(cita) {
    const ajustes = obtenerAjustesClientesLocal();
    if (cita?.modalidad) select.value = normalizarModalidadCita(cita.modalidad);
    const virtual = select.value === 'Online';
    input.value = wiPath.https(cita?.enlace ?? (virtual ? ajustes.meetBase : ajustes.mapaBase));
    direccion.value = virtual ? '' : cita?.direccion ?? ajustes.direccionBase;
    direccion.closest('.sn-form-group').style.display = virtual ? 'none' : '';
    label.textContent = virtual ? 'Enlace de Google Meet' : 'Enlace del mapa';
    input.placeholder = virtual ? 'https://meet.google.com/…' : 'Pega el enlace de Google Maps';
    validar();
  }
  select.addEventListener('change', () => actualizar());
  input.addEventListener('input', validar);
  actualizar();
  return actualizar;
}

export function prepararCorreoCita(d) {
  if (d.confirmadaPorPaciente || (!d.recordatorio && d.estadoInicial !== 'pendiente')) return d;
  return { ...d, token: d.existente?.id || d.id || 's1d2pk7' };
}

export function construirCorreoCita(d, citaCodigo) {
  const codigoFinal = citaCodigo || d.codigo || '';
  const plantillas = d.plantillas || obtenerPlantillasClientesLocal();
  const t = getCoreLang(d.idioma).citas.correo;
  const linkConfirmacion = d.token ? urlAgendar({ id: d.token }, d.idioma) : '';
  const asuntoConfigurado = plantillas.correoAsunto !== PLANTILLAS_DEFAULT.correoAsunto ? plantillas.correoAsunto : '';
  const titulo = d.recordatorio ? t.recordatorio : linkConfirmacion ? t.solicitud : t.confirmada;
  const asunto = (d.asuntoCustom?.trim() || (!d.recordatorio && !linkConfirmacion && asuntoConfigurado) ||
    `${titulo} · ${datosNegocio.nombre}`).replace(/[\r\n]+/g, ' ');
  const res = generarPlantillaCita({
    cliente: d.nombre,
    idioma: d.idioma,
    citaId: codigoFinal,
    fecha: d.fecha,
    hora: d.hora,
    duracion: d.duracion ?? obtenerAjustesClientesLocal().duracionMin,
    modalidad: d.modalidad,
    enlace: d.enlace,
    direccion: d.direccion,
    linkConfirmacion,
    linkPortal: d.linkPortal,
    estadoCita: d.estadoInicial || 'confirmada',
    esNuevoAcceso: Boolean(d.esNuevoAcceso),
    recordatorio: d.recordatorio,
    asunto,
    precio: d.honorarioPEN > 0 ? d.honorarioPEN.toFixed(2) : '',
    servicio: d.servicio,
    notaPaciente: d.notas,
    plantillaPersonalizada: {
      ...plantillas,
      correoRecordatorio: plantillas.correoRecordatorio === PLANTILLAS_DEFAULT.correoRecordatorio ? '' : plantillas.correoRecordatorio
    },
    negocio: datosNegocio
  });
  return { html: res, asunto };
}

export function urlAgendar(cita, idioma) {
  const ref = typeof cita === 'string' ? cita : cita.id;
  return new URL(buildRuta("/agendar", idioma) + "?" + new URLSearchParams({ cita: ref }), linkweb).href;
}

export function mensajeAgendar(cita, idioma, enviado = false) {
  const link = urlAgendar(cita, idioma);
  const plantilla = obtenerPlantillasClientesLocal().whatsappCita;
  const texto = plantilla && !plantilla.includes('{clave}') ? plantilla : PLANTILLAS_DEFAULT.whatsappCita;
  const nombre = getNombre(cita.pacienteNombre);
  const campos = {
    saludo: Saludar(nombre, idioma, { timeZone: 'America/Lima' }),
    aviso: enviado ? 'Te enviamos los detalles por correo. ' : '',
    ...formatearHorarioLocal(cita.fecha, cita.hora, idioma),
    nombre, meet: cita.modalidad === 'Online' ? cita.enlace || '' : '', link };
  if (cita.confirmadaPorPaciente && texto === PLANTILLAS_DEFAULT.whatsappCita) return campos.saludo + ". Tu cita está confirmada. Consulta los detalles aquí: " + link;
  const mensaje = texto.replace(/{(saludo|aviso|nombre|fecha|hora|meet|link)}/g, (_, campo) => campos[campo]);
  return mensaje.includes(link) ? mensaje : mensaje + '\n' + link;
}

export async function enviarCitaPorCorreo(d, cita) {
  if (!d.email) return;
  const mensaje = { ...d, duracion: cita.duracion, token: cita.confirmadaPorPaciente ? null : cita.id };
  await enviarCorreo({ para: d.email, cita, ...construirCorreoCita(mensaje, cita.citaId) });
}

export function correoGracias(d) {
  const t = getCoreLang(d.idioma).citas.correo;
  const asunto = (d.asuntoCustom || t.gracias).replace(/[\r\n]+/g, ' ');
  const link = new URL(buildRuta('/login', d.idioma), linkweb).href;
  const contenidoHtml = `<h2>${escapar(t.gracias)}, ${escapar(getNombre(d.nombre))}</h2>
    ${d.notas ? '<p>' + escapar(d.notas).replace(/\n/g, '<br>') + '</p>' : ''}
    <p>${escapar(t.invitacionPortal)}</p>
    ${boton(link, t.abrirPortal)}`;
  return { asunto, html: envoltorioBase({ asunto: escapar(asunto), contenidoHtml, idioma: d.idioma, whatsappTexto: t.whatsapp, webTexto: t.web, negocio: datosNegocio }) };
}

export function abrirModalPreviewCorreo(d) {
  const modal = document.getElementById('ctMailPreviewModal');
  const res = d.agradecer ? correoGracias(d) : construirCorreoCita(d, d.codigo);
  const asuntoEl = document.getElementById('ctMailModalAsunto');
  if (asuntoEl) asuntoEl.textContent = `Asunto: ${res.asunto || `Confirmación de Cita (${d.fecha} · ${d.hora})`}`;
  const bodyEl = document.getElementById('ctMailModalBody');
  if (bodyEl) {
    bodyEl.innerHTML = '<iframe sandbox class="cl-mail-modal-iframe" title="Vista previa del correo"></iframe>';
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
      list.innerHTML = matches.slice(0, 10).map(paraHtml).map((c) => `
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
