// src/feature/personal/modulos/clientes/tabs/certificados/certificados.js
// Controlador del Tab Certificados Clínicos

import { Notificacion } from '@widev/mensajes.js';
import { guardarCertificadoEnCliente } from '../../dataClientes.js';
import { setupBuscadorPaciente } from '../shared.js';

const CERT_I18N = {
  es: {
    phPaciente: '[Nombre Completo del Paciente]',
    defDiag: 'F41.1 Trastorno de Ansiedad Generalizada',
    defFund: 'El/la paciente presenta sintomatología vinculada a episodios de ansiedad y desregulación emocional, siendo fundamental la compañía de su ejemplar de apoyo emocional.',
    titMascota: 'Certificado Clínico de Animal de Apoyo Emocional (ESA)',
    titAptitud: 'Certificado de Aptitud Psicológica y Salud Mental',
    certifica: (nom, doc) => `La que suscribe, <strong>Lic. Sofia Reynaga Pachas</strong> (C.Ps.P. 49425), certifica que <strong>${nom}</strong> (${doc}) se encuentra bajo acompañamiento psicológico.`,
    lblDiag: 'Diagnóstico Clínico:',
    lblMascota: 'Ejemplar de Apoyo:'
  },
  en: {
    phPaciente: '[Patient Full Name]',
    defDiag: 'F41.1 Generalized Anxiety Disorder',
    defFund: 'The patient exhibits clinical indicators of anxiety and stress dysregulation. The companionship of their emotional support animal is therapeutically essential.',
    titMascota: 'Emotional Support Animal (ESA) Clinical Certificate',
    titAptitud: 'Clinical Psychological Aptitude Certificate',
    certifica: (nom, doc) => `I, <strong>Lic. Sofia Reynaga Pachas</strong> (C.Ps.P. 49425), hereby certify that <strong>${nom}</strong> (${doc}) is under active psychological evaluation.`,
    lblDiag: 'Diagnosis:',
    lblMascota: 'Support Animal:'
  }
};

export function initCertificados() {
  let clienteUid = '';

  const selCertTipo = document.getElementById('ceTipo');
  const selCertIdioma = document.getElementById('ceIdioma');
  const inpCertNom = document.getElementById('cePacienteNombre');
  const selCertDocTipo = document.getElementById('cePacienteDocTipo');
  const inpCertDocNum = document.getElementById('cePacienteDocNum');
  const inpCertCiudad = document.getElementById('cePacienteCiudad');
  const wrapMascota = document.getElementById('ceMascotaGroup');
  const inpMascotaNom = document.getElementById('ceMascotaNombre');
  const selMascotaEsp = document.getElementById('ceMascotaEspecie');
  const inpMascotaRaza = document.getElementById('ceMascotaRaza');
  const inpMascotaEdad = document.getElementById('ceMascotaEdad');
  const inpDiag = document.getElementById('ceDiagnostico');
  const txtFundam = document.getElementById('ceFundamentacion');

  function actualizarVistaPreviaCert() {
    const lc = CERT_I18N[selCertIdioma?.value] || CERT_I18N.es;
    const esMascota = selCertTipo?.value === 'apoyo_emocional_mascota';
    if (wrapMascota) wrapMascota.style.display = esMascota ? 'block' : 'none';

    const pacNom = inpCertNom?.value?.trim() || lc.phPaciente;
    const pacDoc = `${selCertDocTipo?.value || 'DNI'} ${inpCertDocNum?.value?.trim() || '-------'}`;
    const diag = inpDiag?.value?.trim() || lc.defDiag;
    const fund = txtFundam?.value?.trim() || lc.defFund;

    const prevTitulo = document.getElementById('cePrevTitulo');
    const prevBody = document.getElementById('cePrevBody');
    const prevMascBox = document.getElementById('cePrevMascotaBox');
    const prevMascTxt = document.getElementById('cePrevMascotaTexto');

    if (prevTitulo) {
      prevTitulo.textContent = esMascota ? lc.titMascota : lc.titAptitud;
    }

    if (prevBody) {
      prevBody.innerHTML = `
        <p>${lc.certifica(pacNom, pacDoc)}</p>
        <p><strong>${lc.lblDiag}</strong> ${diag}</p>
        <p>${fund}</p>
      `;
    }

    if (prevMascBox && prevMascTxt) {
      if (esMascota) {
        prevMascBox.style.display = 'block';
        prevMascTxt.innerHTML = `<strong>${lc.lblMascota}</strong> ${inpMascotaNom?.value || '[Nombre]'} · ${selMascotaEsp?.value || 'Canino'} · ${inpMascotaRaza?.value || '[Raza]'} (${inpMascotaEdad?.value || '-'})`;
      } else {
        prevMascBox.style.display = 'none';
      }
    }
  }

  function autocompletarCertificado(c) {
    if (!c) return;
    clienteUid = c.uid || '';
    if (inpCertNom) inpCertNom.value = `${c.nombre} ${c.apellidos || ''}`.trim();
    if (selCertDocTipo && c.documentoTipo) selCertDocTipo.value = c.documentoTipo;
    if (inpCertDocNum && c.documento) inpCertDocNum.value = c.documento;
    if (inpCertCiudad) inpCertCiudad.value = [c.ciudad, c.pais].filter(Boolean).join(', ') || 'Lima, Perú';
    if (selCertIdioma && c.idiomaPreferido) selCertIdioma.value = c.idiomaPreferido;
    const searchEl = document.getElementById('cePacienteSearch');
    if (searchEl) searchEl.value = `${c.nombre} (${c.smileId || ''})`;
    actualizarVistaPreviaCert();
  }

  setupBuscadorPaciente('cePacienteSearch', 'ceAcList', autocompletarCertificado);
  // Un cambio manual de destinatario invalida la selección anterior.
  for (const input of [inpCertNom, document.getElementById('cePacienteSearch')]) {
    input?.addEventListener('input', () => { clienteUid = ''; });
  }

  [selCertTipo, selCertIdioma, inpCertNom, selCertDocTipo, inpCertDocNum, inpCertCiudad, inpMascotaNom, selMascotaEsp, inpMascotaRaza, inpMascotaEdad, inpDiag, txtFundam].forEach(el => {
    el?.addEventListener('input', actualizarVistaPreviaCert);
    el?.addEventListener('change', actualizarVistaPreviaCert);
  });

  document.getElementById('ceBtnGuardar')?.addEventListener('click', async () => {
    const pacNom = inpCertNom?.value?.trim();
    if (!pacNom) {
      Notificacion('Ingresa o busca un paciente antes de emitir el certificado.', 'warning', 2500);
      return;
    }
    const token = `ESA-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const prevToken = document.getElementById('cePrevToken');
    if (prevToken) prevToken.textContent = token;

    await guardarCertificadoEnCliente(clienteUid || 'invitados', {
      tipo: selCertTipo?.value || 'apoyo_emocional_mascota',
      idioma: selCertIdioma?.value || 'es',
      pacienteNombre: pacNom,
      documento: `${selCertDocTipo?.value || 'DNI'} ${inpCertDocNum?.value || ''}`.trim(),
      ciudad: inpCertCiudad?.value || 'Lima, Perú',
      mascota: selCertTipo?.value === 'apoyo_emocional_mascota' ? {
        nombre: inpMascotaNom?.value || '',
        especie: selMascotaEsp?.value || 'Canino',
        raza: inpMascotaRaza?.value || '',
        edad: inpMascotaEdad?.value || ''
      } : null,
      diagnostico: inpDiag?.value || '',
      fundamentacion: txtFundam?.value || '',
      codigo: token,
      fechaEmision: new Date().toISOString().slice(0, 10)
    });
    Notificacion('Certificado guardado en el expediente del paciente.', 'success', 3000);
  });

  document.getElementById('ceBtnPrint')?.addEventListener('click', () => window.print());
  document.getElementById('ceBtnCompartirWs')?.addEventListener('click', () => {
    const pacNom = inpCertNom?.value?.trim() || 'Paciente';
    const token = document.getElementById('cePrevToken')?.textContent || '';
    const msg = `Hola ${pacNom}, adjuntamos tu Certificado Clínico Oficial emitido por Lic. Sofía Reynaga (C.Ps.P. 49425). Código de verificación: ${token}.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  });

  return {
    actualizarVistaPreviaCert,
    autocompletarCertificado
  };
}
