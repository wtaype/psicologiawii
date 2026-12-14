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
  generarSiguienteCodigoCita
} from '../dataClientes.js';

import { envoltorioBase, boton } from '../correo/base.js';

export function paraHtml(datos) {
  const copia = { ...datos };
  for (const [campo, valor] of Object.entries(datos)) {
    if (typeof valor === 'string') copia[campo] = escapar(valor);
  }
  return copia;
}

export function enlaceWhatsApp(whatsapp, texto) {
  const numero = (whatsapp || '').replace(/\D/g, '');
  return 'https://wa.me/' + (/^9\d{8}$/.test(numero) ? '51' : '') + numero + '?text=' + encodeURIComponent(texto);
}

export function abrirWhatsAppCliente(c) {
  window.open(enlaceWhatsApp(c.whatsapp, 'Hola, ' + getNombre(c.nombre) + '. Te saludamos desde el Consultorio Psicológico América.'), '_blank', 'noopener');
}

export function construirLoginLinkPaciente(p, extras = {}) {
  if (!p || ['sin-cuenta', 'invitado'].includes(p.estado)) return '';
  const origin = new URL(linkweb).origin;
  if (p.estado === 'sin-password') return origin + '/login?recuperar=1';
  return origin + '/cliente?confirmar=' + encodeURIComponent(extras.codigo || generarSiguienteCodigoCita());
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
  const en = d.idioma === 'en';
  const link = new URL(buildRuta('/login', d.idioma), linkweb);
  const acceso = d.paciente?.estado;
  const nuevo = ['sin-cuenta', 'invitado'].includes(acceso);
  const recuperar = acceso === 'sin-password';
  if (nuevo) link.searchParams.set('registro', '1');
  if (recuperar) link.searchParams.set('recuperar', '1');
  const accion = nuevo ? (en ? 'Create my account' : 'Crear mi cuenta') :
    recuperar ? (en ? 'Set my password' : 'Elegir mi contraseña') : t.abrirPortal;
  const instrucciones = nuevo ? (en ? 'Register with this email address and verify it to connect your appointments.' :
    'Usa el correo que diste al consultorio. En el portal, pulsa «Enviar enlace de verificación» para vincular tus citas.') :
    recuperar ? (en ? 'Request a password reset link.' : 'Solicita un enlace para elegir tu contraseña.') : t.invitacionPortal;
  const saludo = t.gracias + ', ' + getNombre(d.nombre);
  const nota = d.notas || (en ? 'Thank you for trusting our team.' : 'Gracias por confiar en nuestro equipo. Estamos aquí para acompañarte.');
  const contenidoHtml = `<h2>${escapar(saludo)}</h2>
    <p>${escapar(nota).replace(/\n/g, '<br>')}</p>
    ${d.invitar ? '<p>' + escapar(instrucciones) + '</p>' + boton(link.href, accion) : ''}`;
  const mensaje = [saludo, nota, d.invitar && instrucciones, d.invitar && link.href].filter(Boolean).join('\n\n');
  return { asunto, mensaje, html: envoltorioBase({ asunto: escapar(asunto), contenidoHtml, idioma: d.idioma, whatsappTexto: t.whatsapp, webTexto: t.web, negocio: datosNegocio }) };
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

const normalizar = texto => String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
export function buscarPacientes(texto, fuente = 'todos', modalidad = 'todos') {
  const q = normalizar(texto).replace(/^(?:paciente|smileid)\s*#?\s*(?=\d)|^#/, '');
  const digitos = /^[+\d ().-]+$/.test(q) ? q.replace(/\D/g, '') : '';
  return obtenerClientes().filter(c => {
    if (fuente !== 'todos' && !c[fuente]) return false;
    if (modalidad !== 'todos' && c.modalidad !== modalidad) return false;
    return !q || [c.contacto, c.email, c.usuario, c.pacienteId, c.smileId].some(v => normalizar(v).includes(q)) ||
      (digitos && [c.celular, c.whatsapp].some(v => String(v || '').replace(/\D/g, '').includes(digitos)));
  });
}

export function setupBuscadorPaciente(inputId, listId, onSelect) {
  const inp = document.getElementById(inputId);
  const list = document.getElementById(listId);
  if (!inp || !list) return;

  function filtrarYMostrar(term) {
    const matches = buscarPacientes(term);
    if (!matches.length) {
      list.innerHTML = `<div class="cl-ac-item"><span style="color:var(--tx2);">Sin coincidencias en el directorio</span></div>`;
    } else {
      list.innerHTML = matches.slice(0, 10).map(paraHtml).map((c) => `
        <div class="cl-ac-item" data-uid="${c.uid}">
          <div class="cl-ac-item-meta">
            <strong>${c.nombre} ${c.apellidos || ''}</strong>
            <span>${c.email || 'Sin correo'}${c.whatsapp ? ' · WhatsApp ' + c.whatsapp : ''}${c.celular ? ' · Cel. ' + c.celular : ''}</span>
          </div>
          <span class="cl-ac-smile">${[c.pacienteId && '#' + c.pacienteId, c.smileId && 'SmileID ' + c.smileId].filter(Boolean).join(' · ') || 'Sin cuenta'}</span>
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
  ['clKpiTotal', 'clKpiFichas', 'clKpiSmiles', 'ctKpiPendientes', 'ctKpiHoy', 'ctKpiConfirmadas', 'ctKpiTotal']
    .forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<span class="cl-sk-block cl-sk-pill" style="height:22px; width:46px;"></span>';
    });
  renderSkeletonTabla(document.getElementById('clTableBody'), 5, 4);
  renderSkeletonTabla(document.getElementById('ctTableBody'), 7, 4);
}
