// src/feature/cliente/modulos/citas/citas.js
// Controlador Real del Portal Principal del Paciente (Citas + Cambio de Clave + Link Meet)

import { Saludar, getls, Notificacion, wiSpin } from '@widev';
import { cargarPortalCliente, solicitarCitaCliente, actualizarPasswordInicial } from '../../dataCliente.js';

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
  if (smileBadge) smileBadge.textContent = user?.smileId || '-';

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
      const spin = wiSpin ? wiSpin(btn) : null;
      if (btn) btn.disabled = true;
      try {
        await actualizarPasswordInicial(p1);
        if (bannerPass) bannerPass.style.display = 'none';
        Notificacion('¡Contraseña actualizada correctamente!', 'success', 3000);
      } catch (err) {
        Notificacion(err?.message || 'Error al actualizar contraseña.', 'error', 3500);
      } finally {
        if (spin) spin.stop();
        if (btn) btn.disabled = false;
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
      const spin = wiSpin ? wiSpin(btn) : null;
      if (btn) btn.disabled = true;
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
        await renderizarCitasReales();
      } catch (err) {
        Notificacion(err?.message || 'No se pudo enviar tu solicitud.', 'error', 3000);
      } finally {
        if (spin) spin.stop();
        if (btn) btn.disabled = false;
      }
    });
  }

  // 4. Renderizar Datos Reales desde `cliente/{uid}`
  async function renderizarCitasReales() {
    if (!uid) return;
    const portal = await cargarPortalCliente(uid, false);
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

    if (resumenCount) resumenCount.textContent = `${citasArr.length} Cita${citasArr.length === 1 ? '' : 's'}`;

    const proxima = citasArr.find(c => c.estado !== 'cancelada') || citasArr[0];
    if (proxima) {
      if (citaContenido) citaContenido.style.display = 'block';
      if (citaVacia) citaVacia.style.display = 'none';

      const esPendiente = proxima.estado === 'pendiente';
      if (badge) badge.classList.toggle('is-pendiente', esPendiente);
      if (estadoTxt) {
        estadoTxt.textContent = esPendiente ? 'EN ESPERA DE CONFIRMACIÓN' : 'PRÓXIMA SESIÓN CONFIRMADA';
      }
      if (countdownTxt) countdownTxt.textContent = `#${proxima.codigo || 'CITA'}`;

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
        if (proxima.enlaceMeet) {
          btnMeet.href = proxima.enlaceMeet;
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
      if (estadoTxt) estadoTxt.textContent = 'SIN CITA PROGRAMADA';
    }

    if (histLista) {
      if (!citasArr.length) {
        histLista.innerHTML = `<p style="color:var(--tx2); font-size:0.9rem;">Aún no tienes citas registradas en tu expediente.</p>`;
      } else {
        histLista.innerHTML = citasArr.map(c => `
          <div class="se-history-item">
            <div>
              <strong>${c.servicio || 'Sesión'}</strong>
              <div style="font-size:0.8rem; color:var(--tx2);">${c.fecha} · ${c.hora} · ${c.modalidad}</div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              ${c.enlaceMeet ? `<a href="${c.enlaceMeet}" target="_blank" style="font-size:0.8rem; color:#2563eb; font-weight:700;">Meet ↗</a>` : ''}
              <span class="se-badge-pulse ${c.estado === 'pendiente' ? 'is-pendiente' : ''}">${(c.estado || 'pendiente').toUpperCase()}</span>
            </div>
          </div>
        `).join('');
      }
    }
  }

  await renderizarCitasReales();
}
