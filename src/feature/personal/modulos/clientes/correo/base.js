import { linkweb } from '@wii';

export const escapar = valor => String(valor ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

function marco(contenido, pie, web, idioma = 'es', previa = '') {
  const subtitulo = idioma.startsWith('en') ? 'Psychological care and psychotherapy' : 'Atención Psicológica y Psicoterapia Integral';
  return `<!doctype html><html lang="${idioma}"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <style>@media(max-width:510px){.pad{padding:20px 16px!important}.marca{font-size:16px!important}.accion{display:block!important;margin:8px 0!important}}</style></head>
  <body style="margin:0;background:#f4f8fb;color:#0f2735;font:16px/1.5 Arial,sans-serif">
  <div style="display:none;max-height:0;overflow:hidden">${previa}</div>
  <div style="padding:18px 8px">
  <table role="presentation" align="center" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:auto;border:1px solid #dceaf2;border-radius:16px;background:#fff;overflow:hidden;border-spacing:0;font:16px/1.5 Arial,sans-serif;color:#0f2735">
    <tr><td style="height:6px;background:#0d9488;background-image:linear-gradient(90deg,#104356,#38bdf8,#0d9488);font-size:1px">&nbsp;</td></tr>
    <tr><td class="pad" style="padding:21px 28px;border-bottom:1px solid #dceaf2">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>
        <td width="60"><img src="${web}imgwii/logo.webp" width="48" height="48" alt="" style="display:block;border:0"></td>
        <td style="font:13px/1.4 Arial,sans-serif;color:#486576"><strong class="marca" style="font-size:19px;color:#104356">Consultorio <span style="color:#087da6">Psicológico América</span></strong><br>${subtitulo}</td>
      </tr></table>
    </td></tr>
    <tr><td class="pad" style="padding:24px 28px;overflow-wrap:anywhere;word-break:break-word">${contenido}</td></tr>
    <tr><td style="background:#f4f8fb;border-top:1px solid #dceaf2;text-align:center;padding:17px;color:#486576;font-size:13px;line-height:1.7">${pie}</td></tr>
  </table></div></body></html>`;
}

export function boton(url, texto, secundario = false) {
  return url ? `<a class="accion" href="${escapar(url)}" style="display:inline-block;margin:6px 8px 0 0;border:1px solid #104356;border-radius:10px;padding:11px 18px;text-align:center;font-weight:bold;text-decoration:none;background:${secundario ? '#fff' : '#104356'};color:${secundario ? '#104356' : '#fff'}">${escapar(texto)}</a>` : '';
}

export function destacado(etiqueta, valor, detalle) {
  return `<div style="margin:18px 0;padding:18px 12px;text-align:center;background:#eaf5fa;border:1px solid #d1e8ef;border-radius:14px;color:#104356">
    <strong style="font-size:16px">${escapar(etiqueta)}</strong>
    <div style="font-size:34px;line-height:1.3;font-weight:800;margin:4px 0;font-variant-numeric:tabular-nums">${escapar(valor)}</div>
    <div style="font-size:14px;color:#375c70">${escapar(detalle)}</div></div>`;
}

export function envoltorioBase({ contenidoHtml, vistaPreviaTexto = '', negocio = {}, idioma = 'es', whatsappTexto = 'WhatsApp', webTexto = 'Sitio web' }) {
  const telefono = String(negocio.whatsappLimpio || negocio.telefono || '').replace(/\D/g, '');
  const especialista = negocio.especialista || 'Lic. Sofia Reynaga Pachas';
  const pie = `<strong>${escapar(especialista)}</strong><br>
    ${telefono ? `<a href="https://wa.me/${telefono}" style="color:#104356">${escapar(whatsappTexto)}</a> &nbsp; · &nbsp; ` : ''}
    <a href="${linkweb}" style="color:#104356">${escapar(webTexto)}</a>`;
  return marco(contenidoHtml, pie, linkweb, idioma, vistaPreviaTexto);
}
