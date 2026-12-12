// src/feature/cliente/modulos/citas/citas.js
// Controlador Real del Portal Principal del Paciente (Citas + Cambio de Clave + Link Meet)

import { Saludar } from '@widev/saludo.js';
import { getls } from '@widev/storage.js';
import { Notificacion } from '@widev/mensajes.js';
import { wiSpin } from '@widev/spin.js';
import { wiPath } from '@widev/navegador.js';
import { cargarPortalCliente, solicitarCitaCliente, actualizarPasswordInicial, confirmarCitaPaciente } from '../../dataCliente.js';

export async function inicializarCitasCliente(cambiarModuloFn) {
  const modulo = document.getElementById('moduloCitasCliente');
  if (!modulo) return;

  const user = getls('wiSmile') || (typeof window !== 'undefined' ? window.__WI_USER__ : null);
  const uid = user?.uid;

  // 1. Saludo y SmileID
  const saluteElem = document.getElementById('seUserSalute');
  if (saluteElem) {
    const nombre = user?.nombre || user?.usuario || 'Paciente';
    saluteElem.textContent = `¡${Saludar(nombre.trim().split(/\s+/)[0], 'es')}!`;
  }
  const smileBadge = document.getElementById('seSmileIdBadge');
  const smileWrap = document.getElementById('seSmileIdWrap');
  const aplicarSmileBadge = (sid = '') => {
    if (smileWrap) smileWrap.style.display = sid ? 'inline' : 'none';
    if (smileBadge && sid) smileBadge.textContent = sid;
  };
  aplicarSmileBadge(user?.smileId || '');

  // 2. Banner de Actualización de Contraseña Obligatoria en 1er Ingreso (estado === 'sin-password')
  const bannerPass = document.getElementById('clBannerPassword');
  if (bannerPass) {
    bannerPass.style.display = (user?.estado === 'sin-password' || user?.debeCambiarPassword) ? 'flex' : 'none';
  }

  const formPass = document.getElementById('clFormPrimerPassword');
  if (formPass && formPass.dataset.bound !== 'true') {
    formPass.dataset.bound = 'true';
    formPass.addEventListener('submit', async (e) => {
      e.preventDefault();
      const p1 = document.getElementById('clNuevaPass')?.value || '';
      const p2 = document.getElementById('clConfirmarPass')?.value || '';
      const btn = document.getElementById('clBtnGuardarPass');
      if (p1.length < 6) {
        Notificacion('La contraseña debe tener al menos 6 caracteres.', 'warning', 2500);
        return;
      }
      if (p1 !== p2) {
        Notificacion('Las contraseñas no coinciden.', 'warning', 2500);
        return;
      }
      if (wiSpin) wiSpin(btn, true, 'Guardando...');
      try {
        await actualizarPasswordInicial(p1);
        if (bannerPass) bannerPass.style.display = 'none';
        Notificacion('¡Contraseña actualizada correctamente!', 'success', 3000);
      } catch (err) {
        Notificacion(err?.message || 'Error al actualizar contraseña.', 'error', 3500);
      } finally {
        if (wiSpin) wiSpin(btn, false);
      }
    });
  }

  // 3. Navegación y Formulario Rápido de Solicitud de Cita
  const boxSolicitar = document.getElementById('clBoxSolicitarCita');
  const toggleAgendar = (open) => {
    if (boxSolicitar) boxSolicitar.style.display = open ? 'block' : 'none';
  };
  document.getElementById('btnToggleAgendarCita')?.addEventListener('click', () => {
    toggleAgendar(boxSolicitar?.style.display === 'none');
  });
  document.getElementById('btnVaciaAgendar')?.addEventListener('click', () => toggleAgendar(true));
  document.getElementById('btnCerrarSolicitarCita')?.addEventListener('click', () => toggleAgendar(false));
  document.getElementById('btnIrPerfilPaciente')?.addEventListener('click', () => cambiarModuloFn?.('perfil'));
  document.getElementById('btnIrDocumentosSesion')?.addEventListener('click', () => cambiarModuloFn?.('documentos'));

  const formCita = document.getElementById('clFormSolicitarCita');
  if (formCita && formCita.dataset.bound !== 'true') {
    formCita.dataset.bound = 'true';
    formCita.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!uid) return;
      const btn = document.getElementById('clBtnEnviarCita');
      if (wiSpin) wiSpin(btn, true, 'Enviando...');
      try {
        await solicitarCitaCliente(uid, {
          servicio: document.getElementById('clCitaServicio')?.value,
          modalidad: document.getElementById('clCitaModalidad')?.value,
          fecha: document.getElementById('clCitaFecha')?.value,
          hora: document.getElementById('clCitaHora')?.value,
          notas: document.getElementById('clCitaNotas')?.value
        });
        toggleAgendar(false);
        formCita.reset();
        Notificacion('Solicitud de cita enviada. Queda en espera de confirmación.', 'success', 3500);
        await renderizarCitasReales(true);
      } catch (err) {
        Notificacion(err?.message || 'No se pudo enviar tu solicitud.', 'error', 3000);
      } finally {
        if (wiSpin) wiSpin(btn, false);
      }
    });
  }

  let citaEnFocus = null;
  const codigoConfirmarUrl = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('confirmar')
    : '';

  // 4. Renderizar Datos Reales desde `cliente/{uid}`
  async function renderizarCitasReales(forzar = false) {
    if (!uid) return;
    const portal = await cargarPortalCliente(uid, forzar);
    if (portal?.smileId) aplicarSmileBadge(portal.smileId);
    const citasArr = Object.values(portal.citas || {}).sort((a, b) =>
      String(b.fecha || '').localeCompare(String(a.fecha || ''))
    );

    const badge = document.getElementById('seEstadoBadge');
    const estadoTxt = document.getElementById('seEstadoTexto');
    const countdownTxt = document.getElementById('seCountdownText');
    const citaContenido = document.getElementById('seCitaContenido');
    const citaVacia = document.getElementById('seCitaVacia');
    const resumenCount = document.getElementById('seResumenCount');
    const histLista = document.getElementById('seHistorialLista');
    const boxConfirmPend = document.getElementById('seBoxConfirmarPendiente');
    const boxMeetLista = document.getElementById('seBoxMeetConfirmada');
    const meetUrlTxt = document.getElementById('seMeetUrlTxt');

    if (resumenCount) resumenCount.textContent = `${citasArr.length} Cita${citasArr.length === 1 ? '' : 's'}`;

    const matchCodigo = codigoConfirmarUrl
      ? citasArr.find(c => String(c.codigo || '') === String(codigoConfirmarUrl))
      : null;
    const proxima = matchCodigo || citasArr.find(c => c.estado !== 'cancelada') || citasArr[0];
    citaEnFocus = proxima || null;

    if (proxima) {
      if (citaContenido) citaContenido.style.display = 'block';
      if (citaVacia) citaVacia.style.display = 'none';

      const esPendiente = proxima.estado === 'pendiente';
      const confirmada = proxima.estado === 'confirmada';
      const mapa = wiPath.https(proxima.enlaceMapa);
      const meet = /virtual|online|meet/i.test(proxima.modalidad || 'Virtual') ? wiPath.https(proxima.enlaceMeet) : '';
      const enlace = mapa || meet;
      if (badge) badge.classList.toggle('is-pendiente', esPendiente);
      if (estadoTxt) {
        estadoTxt.textContent = esPendiente ? 'PENDIENTE DE CONFIRMAR' : 'CITA CONFIRMADA';
      }
      if (countdownTxt) countdownTxt.textContent = `#${proxima.codigo || 'CITA'}`;

      if (boxConfirmPend) boxConfirmPend.style.display = esPendiente ? 'flex' : 'none';
      if (boxMeetLista) {
        boxMeetLista.style.display = confirmada && meet ? 'flex' : 'none';
        if (meetUrlTxt) meetUrlTxt.textContent = meet;
      }

      const parts = String(proxima.fecha || '').split('-');
      const meses = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
      const mesNum = parseInt(parts[1] || '1', 10) - 1;
      document.getElementById('seDateMes').textContent = meses[mesNum] || '-';
      document.getElementById('seDateDia').textContent = parts[2] || '-';
      document.getElementById('seDateCodigo').textContent = proxima.codigo || 'CITA';
      document.getElementById('seCitaServicio').textContent = proxima.servicio || 'Sesión Psicológica';
      document.getElementById('seCitaHora').textContent = `${proxima.fecha} · ${proxima.hora || ''}`;
      document.getElementById('seCitaModalidad').textContent = proxima.modalidad || 'Virtual';

      const btnMeet = document.getElementById('seBtnMeet');
      if (btnMeet) {
        if (confirmada && enlace) {
          btnMeet.href = enlace;
          btnMeet.querySelector('span').textContent = mapa ? 'Ver ubicación' : 'Entrar a Google Meet';
          btnMeet.querySelector('i').className = mapa ? 'fa-solid fa-location-dot' : 'fa-solid fa-video';
          btnMeet.style.display = 'inline-flex';
        } else {
          btnMeet.style.display = 'none';
        }
      }

      const btnWs = document.getElementById('seBtnWsCita');
      if (btnWs) {
        const msg = `Hola Lic. Sofía, soy ${user?.nombre || 'paciente'}. Consulto sobre mi cita #${proxima.codigo} del ${proxima.fecha} (${proxima.hora}).`;
        btnWs.href = `https://wa.me/51960332958?text=${encodeURIComponent(msg)}`;
      }
    } else {
      if (citaContenido) citaContenido.style.display = 'none';
      if (citaVacia) citaVacia.style.display = 'flex';
      if (boxConfirmPend) boxConfirmPend.style.display = 'none';
      if (boxMeetLista) boxMeetLista.style.display = 'none';
      if (estadoTxt) estadoTxt.textContent = 'SIN CITA PROGRAMADA';
    }

    if (histLista) {
      if (!citasArr.length) {
        histLista.innerHTML = `<p style="color:var(--tx2); font-size:0.9rem;">Aún no tienes citas registradas en tu expediente.</p>`;
      } else {
        histLista.innerHTML = citasArr.map(c => {
          const mapa = wiPath.https(c.enlaceMapa);
          const destino = mapa || (/virtual|online|meet/i.test(c.modalidad || 'Virtual') ? wiPath.https(c.enlaceMeet) : '');
          return `
          <div class="se-history-item">
            <div>
              <strong>#${c.codigo || 'CITA'} · ${c.servicio || 'Sesión'}</strong>
              <div style="font-size:0.8rem; color:var(--tx2);">${c.fecha} · ${c.hora} · ${c.modalidad}</div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              ${c.estado === 'confirmada' && destino ? `<a href="${destino}" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem; color:var(--mco); font-weight:700;">${mapa ? 'Ubicación' : 'Meet'}</a>` : ''}
              <span class="se-badge-pulse ${c.estado === 'pendiente' ? 'is-pendiente' : ''}">${(c.estado || 'pendiente').toUpperCase()}</span>
            </div>
          </div>
        `;
        }).join('');
      }
    }
  }
 
  const btnConfirmar = document.getElementById('seBtnConfirmarCita');
  if (btnConfirmar && btnConfirmar.dataset.bound !== 'true') {
    btnConfirmar.dataset.bound = 'true';
    btnConfirmar.addEventListener('click', async () => {
      if (!uid || !citaEnFocus?.id) return;
      if (wiSpin) wiSpin(btnConfirmar, true, 'Confirmando...');
      try {
        await confirmarCitaPaciente(uid, citaEnFocus.id, citaEnFocus);
        const workerCorreo = (import.meta.env.PUBLIC_CORREO_WORKER || 'https://correo.consultorioamerica.com').trim().replace(/\/+$/, '');
        fetch(workerCorreo, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tipo: 'confirmacion-cita',
            app: 'Consultorio Psicológico América',
            nombre: citaEnFocus.pacienteNombre || 'Paciente',
            correo: citaEnFocus.pacienteEmail || '',
            asunto: `Cita #${citaEnFocus.codigo || ''} Confirmada por Paciente`,
            servicio: citaEnFocus.servicio || 'Sesión Psicológica',
            fecha: citaEnFocus.fecha || '',
            hora: citaEnFocus.hora || '',
            modalidad: citaEnFocus.modalidad || 'Virtual',
            mensaje: `${citaEnFocus.pacienteNombre || 'El paciente'} confirmó su cita #${citaEnFocus.codigo || ''} (${citaEnFocus.fecha || ''} ${citaEnFocus.hora || ''}) desde el Portal de Paciente.`
          })
        }).catch(() => {});
        Notificacion(`¡Cita #${citaEnFocus.codigo || ''} confirmada con éxito!`, 'success', 3500);
        await renderizarCitasReales(false);
      } catch (err) {
        Notificacion(err?.message || 'No se pudo confirmar la cita.', 'error', 3500);
      } finally {
        if (wiSpin) wiSpin(btnConfirmar, false);
      }
    });
  }

  const btnCopyMeet = document.getElementById('seBtnCopyMeet');
  if (btnCopyMeet && btnCopyMeet.dataset.bound !== 'true') {
    btnCopyMeet.dataset.bound = 'true';
    btnCopyMeet.addEventListener('click', async () => {
      if (!citaEnFocus?.enlaceMeet) return;
      await navigator.clipboard?.writeText(citaEnFocus.enlaceMeet).catch(() => {});
      Notificacion('Enlace de Google Meet copiado.', 'success', 2200);
    });
  }

  await renderizarCitasReales(Boolean(codigoConfirmarUrl));
}
