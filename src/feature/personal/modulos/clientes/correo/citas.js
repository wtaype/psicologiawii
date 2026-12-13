import { datosNegocio } from '@/negocio.js';
import { getCoreLang, getIdiomaMeta } from '@idioma';
import { formatearHorarioLocal } from '@widev/fecha.js';
import { wiPath } from '@widev/navegador.js';
import { getNombre } from '@widev/nombre.js';
import { Saludar } from '@widev/saludo.js';
import { Capi } from '@widev/texto.js';
import { envoltorioBase, escapar, boton, destacado } from './base.js';
export { escapar };

export function generarPlantillaCita({
  cliente = '', citaId = '', idioma = 'es',
  fechaHora = '', fecha, hora, duracion, modalidad = 'Virtual Vía Google Meet',
  enlace, direccion, linkConfirmacion, linkPortal, esNuevoAcceso, estadoCita,
  asunto, recordatorio, precio, notaPaciente, servicio,
  plantillaPersonalizada = {}, negocio = {}
} = {}) {
  const { correo: t, confirmacion: ficha } = getCoreLang(idioma).citas;
  const nombre = getNombre(String(cliente || '').trim()) || t.paciente;
  const saludo = Saludar(nombre, idioma, { timeZone: 'America/Lima' });
  const confirmar = wiPath.https(linkConfirmacion, { local: true }) ||
    (estadoCita === 'pendiente' ? wiPath.https(linkPortal) : '');
  const virtual = /virtual|online|meet/i.test(modalidad);
  const destino = wiPath.https(enlace);
  const destinoTexto = virtual ? ficha.meet : ficha.mapa;
  const titulo = recordatorio ? t.recordatorio : confirmar ? t.solicitud : t.confirmada;
  const horario = fecha ? formatearHorarioLocal(fecha, hora, idioma) : { fecha: fechaHora };
  const clinica = { ...datosNegocio, ...negocio };
  const especialista = clinica.especialista || 'Lic. Sofia Reynaga Pachas';
  const mensaje = (confirmar ? t.invitar : t.recordar).replace('{especialista}', () => especialista);
  const activacion = esNuevoAcceso ? wiPath.https(linkPortal) : '';
  const monto = Number.parseFloat(precio);
  const nota = notaPaciente
    ? `<p style="margin:16px 0 10px;"><strong>${t.nota}</strong><br>${escapar(notaPaciente).replace(/\r?\n/g, '<br>')}</p>`
    : '';

  return envoltorioBase({
    idioma: getIdiomaMeta(idioma).htmlLang,
    whatsappTexto: t.whatsapp,
    webTexto: t.web,
    asunto: escapar(asunto || titulo),
    vistaPreviaTexto: escapar([Capi(horario.fecha), horario.hora, virtual ? ficha.virtual : ficha.presencial].filter(Boolean).join(' · ')),
    negocio: clinica,
    contenidoHtml: `
      <div style="color:#0b746f;font-size:13px;font-weight:bold;letter-spacing:1px;text-transform:uppercase">${escapar(ficha.titulo)} #${escapar(citaId)}</div>
      <h1 style="margin:5px 0 14px;font-size:26px;line-height:1.25;color:#104356">${escapar(titulo)}</h1>
      <strong>${escapar(saludo)}.</strong>
      <p style="margin:4px 0 0">${escapar(mensaje)}</p>
      ${destacado(Capi(horario.fecha), horario.hora, [ficha.horaLima, duracion && duracion + ' min'].filter(Boolean).join(' · '))}
      <div style="padding-left:13px;border-left:3px solid #0d9488">
        <strong>${virtual ? t.online + ' · ' + ficha.virtual : ficha.presencial}</strong>
        ${servicio ? ' · ' + escapar(servicio) : ''}
        ${!virtual && direccion ? '<br>' + escapar(direccion) : ''}
      </div>
      <div style="margin-top:14px">${boton(confirmar, ficha.confirmar)}${boton(destino, destinoTexto, Boolean(confirmar))}</div>
      ${nota || '<p style="color:#486576;font-size:14px;margin:16px 0 0">' + (virtual ? ficha.prepararVirtual : ficha.prepararPresencial) + '</p>'}
      ${plantillaPersonalizada.correoRecordatorio ? `<p style="font-size:13px;color:#486576;">${escapar(plantillaPersonalizada.correoRecordatorio)}</p>` : ''}
      ${monto > 0 ? `<p style="margin:12px 0 0;color:#486576;font-size:13px;">S/ ${monto.toFixed(2)}</p>` : ''}
      ${activacion && activacion !== confirmar ? `<p style="margin:12px 0 0;font-size:13px;"><a href="${escapar(activacion)}" style="color:#104356;">${t.portal}</a></p>` : ''}
    `
  });
}
