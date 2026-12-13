import { datosNegocio } from '@/negocio.js';
import { linkweb } from '@wii';
import { getCoreLang, getIdiomaMeta } from '@idioma';
import { formatearHorarioLocal } from '@widev/fecha.js';
import { wiPath } from '@widev/navegador.js';
import { getNombre } from '@widev/nombre.js';
import { Saludar } from '@widev/saludo.js';
import { Capi } from '@widev/texto.js';
import { envoltorioBase } from './base.js';
import { mdToEmailHtml } from './parser.js';

export const escapar = valor => String(valor ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

export function generarPlantillaCita({
  cliente = '', citaId = '', idioma = 'es',
  fechaHora = '', fecha, hora, modalidad = 'Virtual Vía Google Meet',
  enlaceMeet, enlaceMapa, direccion, linkConfirmacion, linkPortal, esNuevoAcceso, estadoCita,
  asunto, recordatorio, precio, mensajeMarkdown = '', notaPaciente,
  plantillaPersonalizada = {}, negocio = {}
} = {}) {
  const { correo: t, confirmacion: ficha } = getCoreLang(idioma).citas;
  const nombre = getNombre(String(cliente || '').trim()) || t.paciente;
  const saludo = Saludar(nombre, idioma, { timeZone: 'America/Lima' });
  const confirmar = wiPath.https(linkConfirmacion, { local: true }) ||
    (estadoCita === 'pendiente' ? wiPath.https(linkPortal) : '');
  const virtual = /virtual|online|meet/i.test(modalidad);
  const destino = wiPath.https(virtual ? enlaceMeet : enlaceMapa);
  const destinoTexto = virtual ? ficha.meet : ficha.mapa;
  const titulo = recordatorio ? t.recordatorio : confirmar ? t.solicitud : t.confirmada;
  const horario = fecha ? formatearHorarioLocal(fecha, hora, idioma) : { fecha: fechaHora };
  const clinica = { ...datosNegocio, ...negocio };
  const especialista = clinica.especialista || 'Lic. Sofia Reynaga Pachas';
  const mensaje = (confirmar ? t.invitar : t.recordar).replace('{especialista}', () => especialista);
  const activacion = esNuevoAcceso ? wiPath.https(linkPortal) : '';
  const monto = Number.parseFloat(precio);
  const boton = (url, texto, secundario = false) => url
    ? `<a href="${escapar(url)}" style="display:inline-block;padding:11px 14px;margin:0 8px 8px 0;border-radius:8px;text-align:center;text-decoration:none;font-size:16px;font-weight:bold;border:1px solid #104356;background:${secundario ? '#fff' : '#104356'};color:${secundario ? '#104356' : '#fff'};">${texto}</a>`
    : '';
  const nota = notaPaciente
    ? `<p style="margin:16px 0 10px;"><strong>${t.nota}</strong><br>${escapar(notaPaciente).replace(/\r?\n/g, '<br>')}</p>`
    : mdToEmailHtml(mensajeMarkdown);

  return envoltorioBase({
    compacto: true,
    idioma: getIdiomaMeta(idioma).htmlLang,
    whatsappTexto: t.whatsapp,
    webUrl: escapar(wiPath.https(linkweb)),
    webTexto: t.web,
    asunto: escapar(asunto || titulo),
    vistaPreviaTexto: escapar([Capi(horario.fecha), horario.hora, virtual ? ficha.virtual : ficha.presencial].filter(Boolean).join(' · ')),
    negocio: clinica,
    contenidoHtml: `
      <h1 style="font-size:24px;line-height:1.2;color:#104356;margin:0 0 9px;">${escapar(titulo)}${citaId ? ` <span style="color:#486576;white-space:nowrap;">#${escapar(citaId)}</span>` : ''}</h1>
      <p style="margin:0 0 6px;"><strong>${escapar(saludo)}.</strong></p>
      <p style="margin:0 0 14px;">${escapar(mensaje)}</p>
      <table role="presentation" width="100%" style="background:#edf5f7;border-radius:10px;">
        <tr><td style="padding:13px 15px;line-height:1.45;">
          <strong style="font-size:18px;">${escapar(Capi(horario.fecha))}</strong><br>
          ${horario.hora ? `<strong style="font-size:18px;">${escapar(horario.hora)}</strong> · <small>${ficha.horaLima}</small><br>` : ''}
          <strong>${virtual ? `${t.online} · ${ficha.virtual}` : ficha.presencial}</strong>
          ${!virtual && direccion ? `<br>${escapar(direccion)}` : ''}
        </td></tr>
      </table>
      ${nota}
      ${plantillaPersonalizada.correoRecordatorio ? `<p style="font-size:13px;color:#486576;">${escapar(plantillaPersonalizada.correoRecordatorio)}</p>` : ''}
      ${confirmar || destino ? `<div style="margin:14px 0 0;">${boton(confirmar, ficha.confirmar)}${boton(destino, destinoTexto, Boolean(confirmar))}</div>` : ''}
      ${monto > 0 ? `<p style="margin:12px 0 0;color:#486576;font-size:13px;">S/ ${monto.toFixed(2)}</p>` : ''}
      ${activacion && activacion !== confirmar ? `<p style="margin:12px 0 0;font-size:13px;"><a href="${escapar(activacion)}" style="color:#104356;">${t.portal}</a></p>` : ''}
    `
  });
}
