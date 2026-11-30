// src/feature/personal/modulos/correo/plantillas/citas.js
// Plantilla Oficial: Confirmación de Cita Psicológica (100% Profesional, Cero Emojis)
// Soporta personalización desde 'cliente/plantillas' y omite credenciales cuando es Sin Registro

import { envoltorioBase } from './base.js';
import { mdToEmailHtml } from './parser.js';
import { datosNegocio } from '@/negocio.js';

export function generarPlantillaCita({
  cliente = 'Estimado/a consultante',
  citaId = 'CITA-101',
  servicio = 'Psicoterapia Individual (TCC)',
  fechaHora = 'Mañana, 7:30 pm',
  modalidad = 'Virtual Vía Google Meet',
  enlaceMeet = '',
  linkPortal = '',
  emailPaciente = '',
  claveTemporal = '',
  precio = '',
  mensajeMarkdown = '',
  plantillaPersonalizada = {},
  negocio = {}
} = {}) {
  const neg = { ...datosNegocio, ...negocio };
  const nombreEmpresa = neg?.nombreCorto || neg?.nombre || 'Consultorio Psicológico América';
  const especialista = neg?.especialista || 'Lic. Sofia Reynaga (C.Ps.P. 49425)';
  const colorMarca = neg?.colorPrimario || '#267a57';
  const contenidoExtraHtml = mensajeMarkdown ? mdToEmailHtml(mensajeMarkdown) : '';
  const dirSede = neg?.direccionSede || 'Villa El Salvador / Miraflores, Lima';
  const wsNum = neg?.whatsappLimpio || '51960332958';
  const esVirtual = modalidad.toLowerCase().includes('virtual') || modalidad.toLowerCase().includes('meet') || modalidad.toLowerCase().includes('online');
  const montoNum = parseFloat(String(precio ?? '').replace(/[^0-9.]/g, ''));
  const tienePrecio = !isNaN(montoNum) && montoNum > 0;

  const saludoIntro = plantillaPersonalizada.correoSaludo || `Confirmamos con éxito tu sesión terapéutica en ${nombreEmpresa} con la especialista ${especialista}.`;
  const textoRecordatorio = plantillaPersonalizada.correoRecordatorio || 'Tu espacio terapéutico está protegido bajo estricto secreto profesional. Recuerda escribirnos por WhatsApp ante cualquier consulta o reprogramación.';
  const asuntoFinal = plantillaPersonalizada.correoAsunto
    ? `${plantillaPersonalizada.correoAsunto} (${fechaHora})`
    : `Confirmación de Cita (${fechaHora}) · ${nombreEmpresa}`;

  const bloquePortal = linkPortal ? `
    <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 16px; margin: 18px 0;">
      <p style="margin: 0 0 8px 0; font-size: 14px; font-weight: 800; color: #1e40af;">
        Acceso a tu Espacio Terapéutico en Línea
      </p>
      <p style="margin: 0 0 10px 0; font-size: 13px; color: #334155;">
        Para ver los detalles de tu cita, acceder al enlace de videollamada y actualizar tu perfil, ingresa a nuestro portal web:
      </p>
      ${emailPaciente ? `<p style="margin: 4px 0; font-size: 13px; color: #0f172a;"><strong>Correo:</strong> ${emailPaciente}</p>` : ''}
      ${claveTemporal ? `<p style="margin: 4px 0 12px 0; font-size: 13px; color: #0f172a;"><strong>Contraseña inicial:</strong> ${claveTemporal} <span style="color:#64748b;">(por seguridad, podrás cambiarla al ingresar)</span></p>` : ''}
      <a href="${linkPortal}" style="display:inline-block; background:#2563eb; color:#ffffff; padding:10px 18px; border-radius:6px; text-decoration:none; font-weight:700; font-size:13px;">
        Ingresar al Portal del Paciente
      </a>
    </div>
  ` : '';

  const contenidoHtml = `
    <h2 style="color: ${colorMarca}; margin-top: 0; font-size: 20px; font-weight: 800;">Confirmación de Cita Psicológica</h2>
    <p style="font-size: 15px;">Hola <strong>${cliente}</strong>,</p>
    <p style="color: #475569; font-size: 14px; margin-bottom: 18px;">
      ${saludoIntro}
    </p>

    <div style="background: #f4fbf7; border: 1px solid #ccebdc; border-radius: 8px; padding: 18px; margin: 18px 0;">
      <table style="width: 100%; font-size: 14px;">
        <tr>
          <td style="padding: 6px 0; color: #64748b; width: 40%;"><strong>Código de Cita:</strong></td>
          <td style="padding: 6px 0; font-weight: 700; color: #0f172a;">#${citaId}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b;"><strong>Especialidad:</strong></td>
          <td style="padding: 6px 0; font-weight: 700; color: ${colorMarca};">${servicio}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b;"><strong>Fecha y Hora:</strong></td>
          <td style="padding: 6px 0; font-weight: 700; color: #0f172a;">${fechaHora}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b;"><strong>Modalidad:</strong></td>
          <td style="padding: 6px 0; font-weight: 600; color: #334155;">${modalidad}</td>
        </tr>
        ${esVirtual ? `
        <tr>
          <td style="padding: 6px 0; color: #64748b;"><strong>Enlace de Videollamada:</strong></td>
          <td style="padding: 6px 0;">
            ${enlaceMeet
              ? `<a href="${enlaceMeet}" style="color:#2563eb; font-weight:700;">Ingresar a Google Meet</a>`
              : `<span style="color:#2563eb;">Escríbenos a WhatsApp para enviarte el enlace de sala</span>`
            }
          </td>
        </tr>
        ` : `
        <tr>
          <td style="padding: 6px 0; color: #64748b;"><strong>Ubicación de Sede:</strong></td>
          <td style="padding: 6px 0; color: #334155;">${dirSede}</td>
        </tr>
        `}
        ${tienePrecio ? `
        <tr>
          <td style="padding: 6px 0; color: #64748b;"><strong>Inversión por Sesión:</strong></td>
          <td style="padding: 6px 0; font-size: 16px; font-weight: 800; color: ${colorMarca};">S/ ${montoNum.toFixed(2)}</td>
        </tr>
        ` : ''}
      </table>
    </div>

    ${bloquePortal}

    <div style="background: #ffffff; border-left: 4px solid ${colorMarca}; padding: 12px 16px; margin: 16px 0; font-size: 13px; color: #475569;">
      <strong>Ética y Confidencialidad:</strong> ${textoRecordatorio}
    </div>

    ${contenidoExtraHtml}

    <p style="margin-top: 24px; text-align: center;">
      <a href="https://wa.me/${wsNum}?text=${encodeURIComponent('Hola Lic. Sofía, confirmo mi asistencia a la cita #' + citaId)}" style="display:inline-block; background:#25d366; color:#fff; padding:10px 20px; border-radius:6px; text-decoration:none; font-weight:700;">
        Coordinar por WhatsApp
      </a>
    </p>
  `;

  const vistaPreviaTexto = `Confirmamos tu sesión psicológica para el ${fechaHora}.`;
  return {
    asunto: asuntoFinal,
    html: envoltorioBase({
      contenidoHtml,
      asunto: asuntoFinal,
      vistaPreviaTexto,
      negocio: neg
    }),
    resumen: vistaPreviaTexto
  };
}
