import { consultarInvitacion, limiteCita } from '../../citas.js';
import { buildRuta, getCoreLang } from '@idioma';
import { formatearHorarioLocal } from '@widev/fecha.js';
import { wiPath } from '@widev/navegador.js';
import { wiSpin } from '@widev/spin.js';
import { getls, savels } from '@widev/storage.js';
import { Capi } from '@widev/texto.js';

const CACHE_HORAS = 5 / 60;

export function initConfirmarCita() {
  const shell = document.getElementById('citasWizardShell');
  const vista = document.getElementById('ccConfirmView');
  if (!shell || !vista) return false;
  if (vista.dataset.bound) return true;

  const codigo = wiPath.params().cita;
  shell.toggleAttribute('data-vista-cita', codigo != null);
  if (codigo == null) return false;
  vista.dataset.bound = '1';

  const lang = shell.dataset.lang;
  const t = getCoreLang(lang).citas.confirmacion;
  const el = id => vista.querySelector('#' + id);
  const btn = el('citasConfirmBtn');
  const estado = el('ccEstado');
  const destino = el('ccDestino');
  let temporizador;

  document.querySelectorAll('.header-pill-btn[data-lang]').forEach(link => {
    const url = new URL(buildRuta('/agendar', link.dataset.lang), location.origin);
    url.searchParams.set('cita', codigo);
    link.href = url.href;
  });

  function cerrarFicha() {
    el('ccSkeleton').hidden = true;
    for (const id of ['ccDetalles', 'ccPreparacion', 'ccConfirmada', 'citasConfirmBtn', 'ccDestino']) el(id).hidden = true;
    destino.removeAttribute('href');
    el('ccMapaLink').removeAttribute('href');
    estado.textContent = t.accesoInvalido;
    estado.hidden = false;
    el('ccAyuda').hidden = false;
  }

  function mostrar(cita) {
    el('ccSkeleton').hidden = true;
    clearTimeout(temporizador);
    const restante = limiteCita(cita) - Date.now();
    if (restante <= 0) return cerrarFicha();
    temporizador = setTimeout(() => mostrar(cita), Math.min(restante, 2147483647));
    el('ccAyuda').hidden = true;
    const horario = formatearHorarioLocal(cita.fecha, cita.hora, lang);
    el('ccNombre').textContent = cita.confirmada ? t.detalleConfirmada : t.detallePendiente;
    el('ccNombre').hidden = false;
    el('ccFecha').textContent = Capi(horario.fecha);
    el('ccHora').textContent = horario.hora;
    const virtual = /virtual|online|meet/i.test(cita.modalidad);
    el('ccModalidad').textContent = virtual ? t.virtual : t.presencial;
    el('ccDireccion').textContent = cita.direccion || '';
    el('ccDireccion').hidden = virtual || !cita.direccion;
    const mapaUrl = !virtual && wiPath.https(cita.enlaceMapa);
    const mapaLink = el('ccMapaLink');
    if (mapaLink) {
      mapaLink.hidden = !mapaUrl;
      if (mapaUrl) mapaLink.href = mapaUrl;
    }
    el('ccPreparacion').textContent = virtual ? t.prepararVirtual : t.prepararPresencial;
    el('ccPreparacion').hidden = false;
    el('ccDetalles').hidden = false;
    estado.hidden = true;
    btn.hidden = cita.confirmada;
    el('ccConfirmada').hidden = !cita.confirmada;
    const enlace = virtual && cita.confirmada && wiPath.https(cita.enlaceMeet);
    destino.hidden = !enlace;
    if (enlace) {
      destino.href = enlace;
      destino.textContent = t.meet;
    }
  }

  async function consultar(confirmar = false) {
    const cacheKey = 'wi_cita_' + codigo;
    if (!confirmar) {
      const cached = getls(cacheKey);
      if (cached && Date.now() < limiteCita(cached)) return mostrar(cached);
    }
    if (confirmar) wiSpin(btn, true, t.cargando);
    try {
      const res = await consultarInvitacion(codigo, confirmar);
      savels(cacheKey, { ...res, inicio: null }, CACHE_HORAS);
      mostrar(res);
    } catch (error) {
      el('ccSkeleton').hidden = true;
      const invalida = ['permission-denied', 'not-found'].includes(error.code) || error.message === 'citaNoDisponible';
      if (invalida) return cerrarFicha();
      estado.textContent = t.error;
      estado.hidden = false;
    } finally {
      if (confirmar) wiSpin(btn, false);
    }
  }

  btn.addEventListener('click', () => consultar(true));
  consultar();
  return true;
}
