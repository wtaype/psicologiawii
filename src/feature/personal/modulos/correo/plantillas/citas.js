// src/feature/personal/modulos/correo/plantillas/citas.js
// Plantilla Oficial: Confirmación de Cita Psicológica (Paleta witema.css · Cero Emojis)
// - Con Registro / Nuevo: CTA "Confirmar mi Cita" -> /login?nuevo=<token>
// - Sin Registro (Invitado): Sin login ni credenciales, solo enlace Google Meet si aplica

import { envoltorioBase } from './base.js';
import { mdToEmailHtml } from './parser.js';
import { datosNegocio } from '@/negocio.js';

export function generarPlantillaCita({
  cliente = 'Estimado/a consultante',
  citaId = '200101',
  servicio = 'Psicoterapia Individual (TCC)',
  fechaHora = 'Mañana, 7:30 pm',
  modalidad = 'Virtual Vía Google Meet',
  enlaceMeet = '',
  linkPortal = '',
  estadoCita = 'confirmada',
  esNuevoAcceso = false,
  usuario = '',
  precio = '',
  mensajeMarkdown = '',
  plantillaPersonalizada = {},
  negocio = {}
} = {}) {
  const neg = { ...datosNegocio, ...negocio };
  const nombreEmpresa =
    neg?.nombreComercial ||
    (typeof neg?.identidad?.nombre === 'object' ? neg.identidad.nombre.es : neg?.identidad?.nombre) ||
    neg?.nombre ||
    'Consultorio Psicológico América';
  const especialista = neg?.especialista || neg?.identidad?.especialista || 'Lic. Sofia Reynaga Pachas (C.Ps.P. 49425)';
  const colorMarca = '#104356';
  const colorSecundario = '#1e5e75';
  const bgSuave = '#f4f8fb';
  const bordeSuave = '#dceaf2';
  const contenidoExtraHtml = mensajeMarkdown ? mdToEmailHtml(mensajeMarkdown) : '';
  const esVirtual = modalidad.toLowerCase().includes('virtual') || modalidad.toLowerCase().includes('meet') || modalidad.toLowerCase().includes('online');
  const montoNum = parseFloat(precio);
  const mostrarPrecio = !isNaN(montoNum) && montoNum > 0;
  const requiereConfirmacionWeb = Boolean(linkPortal) && (estadoCita === 'pendiente' || esNuevoAcceso);

  const saludoDefault = requiereConfirmacionWeb
    ? `Hemos reservado tu sesión terapéutica en ${nombreEmpresa} con ${especialista}. Para completar tu acceso web y confirmar tu asistencia en el portal, utiliza el botón de acceso al final de este correo.`
    : `Confirmamos con éxito tu sesión terapéutica en ${nombreEmpresa} con ${especialista}.`;
  const saludoIntro = plantillaPersonalizada.correoSaludo && !requiereConfirmacionWeb
    ? plantillaPersonalizada.correoSaludo
    : saludoDefault;
  const textoRecordatorio = plantillaPersonalizada.correoRecordatorio || 'Tu espacio terapéutico está protegido bajo estricto secreto profesional. Te recomendamos conectarte o presentarte 5 minutos antes.';
  const tituloCorreo = requiereConfirmacionWeb ? 'Reserva de Cita Psicológica' : 'Confirmación de Cita Psicológica';
  const asuntoBase = plantillaPersonalizada.correoAsunto || `Confirmación de citas en ${nombreEmpresa}`;
  const asuntoFinal = `${asuntoBase} (#${citaId})`;

  // CTA Principal:
  // 1) Si tiene linkPortal (Con Registro / ?nuevo= o /cliente) -> activar acceso / confirmar cita
  // 2) Si existe enlaceMeet -> acceso secundario directo a Google Meet (o principal en Sin Registro)
  let ctaHtml = '';
  if (linkPortal) {
    const ctaTexto = esNuevoAcceso ? 'Activar Cuenta y Confirmar Cita' : 'Confirmar mi Cita en el Portal';
    const ctaNota = esNuevoAcceso
      ? `Al ingresar podrás validar tu usuario${usuario ? ` (@${usuario})` : ''}, crear tu contraseña personal y confirmar tu sesión.`
      : 'Ingresa a tu Portal de Paciente para confirmar tu asistencia y revisar los detalles de tu sesión.';
    ctaHtml = `
      <div style="margin-top: 24px; text-align: center;">
        <a href="${linkPortal}" style="display:inline-block; background:${colorMarca}; color:#ffffff; padding:13px 28px; border-radius:8px; text-decoration:none; font-weight:700; font-size:14px;">
          ${ctaTexto}
        </a>
        ${esVirtual && enlaceMeet ? `
        <div style="margin-top:10px;">
          <a href="${enlaceMeet}" style="display:inline-block; background:#ffffff; color:${colorMarca}; border:1px solid ${colorMarca}; padding:9px 20px; border-radius:8px; text-decoration:none; font-weight:700; font-size:13px;">
            Ingresar a Google Meet
          </a>
        </div>` : ''}
        <p style="margin:12px auto 0; max-width:440px; font-size:12px; color:#486576; line-height:1.5;">
          ${ctaNota}
        </p>
      </div>`;
  } else if (esVirtual && enlaceMeet) {
    ctaHtml = `
      <p style="margin-top: 24px; text-align: center;">
        <a href="${enlaceMeet}" style="display:inline-block; background:${colorMarca}; color:#ffffff; padding:12px 28px; border-radius:8px; text-decoration:none; font-weight:700; font-size:14px;">
          Ingresar a Google Meet
        </a>
      </p>`;
  }

  const contenidoHtml = `
    <h2 style="color: ${colorMarca}; margin-top: 0; font-size: 20px; font-weight: 800;">${tituloCorreo}</h2>
    <p style="font-size: 15px; color: #0f2735;">Hola <strong>${cliente}</strong>,</p>
    <p style="color: #486576; font-size: 14px; margin-bottom: 18px;">
      ${saludoIntro}
    </p>

    <div style="background: ${bgSuave}; border: 1px solid ${bordeSuave}; border-radius: 8px; padding: 18px; margin: 18px 0;">
      <table style="width: 100%; font-size: 14px;">
        <tr>
          <td style="padding: 6px 0; color: #486576; width: 40%;"><strong>Código de Cita:</strong></td>
          <td style="padding: 6px 0; font-weight: 800; color: #0f2735;">#${citaId}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #486576;"><strong>Especialidad:</strong></td>
          <td style="padding: 6px 0; font-weight: 700; color: ${colorMarca};">${servicio}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #486576;"><strong>Fecha y Hora:</strong></td>
          <td style="padding: 6px 0; font-weight: 700; color: #0f2735;">${fechaHora}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #486576;"><strong>Modalidad:</strong></td>
          <td style="padding: 6px 0; font-weight: 600; color: #0f2735;">${modalidad}</td>
        </tr>
        ${esVirtual && enlaceMeet ? `
        <tr>
          <td style="padding: 6px 0; color: #486576;"><strong>Sala Virtual:</strong></td>
          <td style="padding: 6px 0;">
            <a href="${enlaceMeet}" style="color:${colorSecundario}; font-weight:700;">Ingresar a Google Meet</a>
          </td>
        </tr>
        ` : ''}
        ${mostrarPrecio ? `
        <tr>
          <td style="padding: 6px 0; color: #486576;"><strong>Inversión por Sesión:</strong></td>
          <td style="padding: 6px 0; font-size: 16px; font-weight: 800; color: ${colorMarca};">S/ ${montoNum.toFixed(2)}</td>
        </tr>
        ` : ''}
      </table>
    </div>

    <div style="background: #ffffff; border-left: 4px solid ${colorMarca}; padding: 12px 16px; margin: 16px 0; font-size: 13px; color: #486576;">
      <strong style="color:#0f2735;">Ética y Confidencialidad:</strong> ${textoRecordatorio}
    </div>

    ${contenidoExtraHtml}
    ${ctaHtml}
  `;

  return envoltorioBase({
    contenidoHtml,
    asunto: asuntoFinal,
    vistaPreviaTexto: `Confirmación de cita #${citaId} para el ${fechaHora}.`,
    negocio: neg
  });
}
