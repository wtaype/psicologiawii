// src/feature/citas/components/confirmar/confirmarCita.js
import { buildRuta, getCoreLang } from '@idioma';
import { formatearHorarioLocal } from '@widev/fecha.js';
import { wiPath } from '@widev/navegador.js';
import { getNombre } from '@widev/nombre.js';
import { Saludar } from '@widev/saludo.js';
import { wiSpin } from '@widev/spin.js';
import { Capi } from '@widev/texto.js';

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
  let cita = null;
  let pasando = false;

  document.querySelectorAll('.header-pill-btn[data-lang]').forEach(link => {
    const url = new URL(buildRuta('/citas', link.dataset.lang), location.origin);
    url.searchParams.set('cita', codigo);
    link.href = url.href;
  });

  function mostrar(citaServidor) {
    cita = citaServidor;
    const horario = formatearHorarioLocal(cita.fecha, cita.hora, lang);
    const nombre = getNombre(cita.nombre || '');
    el('ccTitulo').textContent = nombre ? `${Saludar(nombre, lang, { timeZone: 'America/Lima' })}.` : t.titulo;
    el('ccNombre').textContent = cita.confirmada
      ? (lang === 'en' ? 'Here are your confirmed appointment details.' : 'Aquí tienes los detalles de tu cita confirmada.')
      : (lang === 'en' ? 'Here are your appointment details, please confirm your attendance.' : 'Aquí tienes los detalles de tu cita, por favor confirma tu asistencia.');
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

  function mostrarError(mensaje) {
    cita = null;
    el('ccTitulo').textContent = t.titulo;
    for (const id of ['ccDetalles', 'ccConfirmada', 'ccDestino', 'ccMapaLink', 'ccPreparacion', 'citasConfirmBtn']) el(id).hidden = true;
    estado.hidden = false;
    estado.textContent = mensaje;
  }

  function avisarConfirmacion() {
    fetch(shell.dataset.worker || 'https://correo.consultorioamerica.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'confirmacion-cita',
        nombre: cita.nombre,
        asunto: `Asistencia confirmada · Cita #${cita.codigo}`,
        mensaje: `El paciente confirmó la cita #${cita.codigo} para el ${cita.fecha} a las ${cita.hora}.`
      })
    }).catch(() => {});
  }

  async function consultar(confirmar = false) {
    if (pasando) return;
    pasando = true;
    if (confirmar) wiSpin(btn, true, t.enviando);
    let fallo = false;
    try {
      const res = await fetch(`/api/public/citas/confirmacion?${new URLSearchParams({ cita: codigo })}`, {
        method: confirmar ? 'POST' : 'GET',
        ...(confirmar ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion: 'confirmar' }) } : {})
      });
      if (res.status === 404) {
        mostrarError(t.vencida);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.cita) throw new Error();
      mostrar(data.cita);
      if (confirmar && cita.registrada) avisarConfirmacion();
    } catch {
      estado.textContent = t.error;
      estado.hidden = false;
      fallo = true;
      btn.hidden = false;
    } finally {
      pasando = false;
      if (confirmar) wiSpin(btn, false);
      btn.textContent = fallo ? t.reintentar : t.confirmar;
    }
  }

  btn.addEventListener('click', () => consultar(Boolean(cita)));
  consultar();
  return true;
}
