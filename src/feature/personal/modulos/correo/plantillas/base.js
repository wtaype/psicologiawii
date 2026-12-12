// src/feature/personal/modulos/correo/plantillas/base.js
// Envoltorio HTML base clínico con paleta oficial witema.css (#104356 / #1e5e75 / #f4f8fb)
// Sin imágenes externas rotas ni etiquetas partidas para máxima entregabilidad (Inbox)

export function envoltorioBase({ contenidoHtml, asunto, vistaPreviaTexto = '', negocio = {}, compacto = false, idioma = 'es', whatsappTexto = 'WhatsApp del consultorio', webUrl = '', webTexto = '' }) {
  const nombreComercial =
    negocio?.nombreComercial ||
    (typeof negocio?.identidad?.nombre === 'object' ? negocio.identidad.nombre.es : negocio?.identidad?.nombre) ||
    negocio?.nombre ||
    'Consultorio Psicológico América';

  const telefono = negocio?.telefono || negocio?.whatsapp || '+51 960 332 958';
  const especialista = negocio?.especialista || negocio?.identidad?.especialista || 'Lic. Sofia Reynaga Pachas (C.Ps.P. 49425)';
  const colorMarca = '#104356'; // --mco / --primary de witema.css
  const colorSecundario = '#1e5e75'; // --brand-blue de witema.css
  const pieDescripcion = negocio?.descripcionCorta || 'Atención psicológica presencial y virtual vía Google Meet.';
  const whatsapp = String(negocio?.whatsappLimpio || telefono).replace(/\D/g, '');

  return `
<!DOCTYPE html>
<html lang="${idioma}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${asunto}</title>
  <style>
    body { margin: 0; padding: 0; background-color: #f4f8fb; font-family: 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f2735; -webkit-font-smoothing: antialiased; }
    table { border-collapse: collapse; }
    .card-wrap { max-width: 600px; margin: 24px auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #dceaf2; }
    .email-header { background: #ffffff; padding: 22px 28px; border-bottom: 3px solid ${colorMarca}; text-align: left; }
    .email-body { padding: 28px; line-height: 1.6; color: #0f2735; }
    .email-footer { background: #f4f8fb; padding: 20px 28px; border-top: 1px solid #dceaf2; font-size: 12px; color: #486576; line-height: 1.5; text-align: center; }
    @media only screen and (max-width: 620px) {
      .card-wrap { margin: 10px auto !important; border-radius: 8px !important; }
      .email-body { padding: 20px 16px !important; }
      .email-header { padding: 18px 16px !important; }
    }
  </style>
</head>
<body>
  <span style="display:none;font-size:1px;color:#f4f8fb;max-height:0;overflow:hidden;">${vistaPreviaTexto}</span>
  <div class="card-wrap"${compacto ? ' style="max-width:520px;margin:12px auto;border:1px solid #dceaf2;border-radius:12px;background:#fff;"' : ''}>
    <div class="email-header"${compacto ? ' style="padding:14px 16px;border-bottom:1px solid #dceaf2;"' : ''}>
      <div style="font-size:18px;font-weight:800;color:${colorMarca};letter-spacing:0.01em;">
        ${nombreComercial}
      </div>
      ${compacto ? '' : `<div style="font-size:12px;font-weight:600;color:${colorSecundario};margin-top:2px;">
        ${especialista}
      </div>`}
    </div>

    <div class="email-body"${compacto ? ' style="padding:16px;font:16px/1.5 Arial,sans-serif;color:#0f2735;"' : ''}>
      ${contenidoHtml}
    </div>

    <div class="email-footer"${compacto ? ' style="padding:12px 16px;background:#f4f8fb;color:#486576;font:13px/1.5 Arial,sans-serif;text-align:center;"' : ''}>
      ${compacto ? `<strong>${especialista}</strong><br>
      ${whatsapp ? `<a href="https://wa.me/${whatsapp}" style="color:#104356;display:inline-block;padding:6px 8px;">${whatsappTexto}</a>` : ''}
      ${webUrl ? `<a href="${webUrl}" style="color:#104356;display:inline-block;padding:6px 8px;">${webTexto}</a>` : ''}` : `<p style="margin:0 0 4px 0;color:#0f2735;"><strong>${nombreComercial}</strong></p>
      <p style="margin:0 0 6px 0;">${especialista}${telefono ? ` · WhatsApp: <strong>${telefono}</strong>` : ''}</p>
      <p style="margin:0;font-size:11px;color:#486576;">${pieDescripcion}</p>`}
    </div>
  </div>
</body>
</html>
  `.trim();
}
