import { buildRuta, getCoreLang } from '@idioma';
import { formatearHorarioLocal } from '@widev/fecha.js';
import { wiPath } from '@widev/navegador.js';
import { getNombre } from '@widev/nombre.js';
import { Saludar } from '@widev/saludo.js';
import { wiSpin } from '@widev/spin.js';
import { getls } from '@widev/storage.js';
import { Capi } from '@widev/texto.js';

async function tokenPaciente() {
  try {
    const { auth } = await import('@servicios/firebase.js');
    await auth.authStateReady?.();
    return await auth.currentUser?.getIdToken();
  } catch {
    return '';
  }
}

export function initConfirmarCita() {
  const shell = document.getElementById('citasWizardShell');
  const vista = document.getElementById('ccConfirmView');
  if (!shell || !vista) return false;
  if (vista.dataset.bound) return true;

  let codigo = wiPath.params().cita;
  let invitacion = new URLSearchParams(location.hash.slice(1)).get('confirmar');
  shell.toggleAttribute('data-vista-cita', codigo != null || Boolean(invitacion));
  if (codigo == null && !invitacion) return false;
  vista.dataset.bound = '1';

  const lang = shell.dataset.lang;
  const t = getCoreLang(lang).citas.confirmacion;
  const el = id => vista.querySelector('#' + id);
  const btn = el('citasConfirmBtn');
  const estado = el('ccEstado');
  const destino = el('ccDestino');
  let cita = null;
  let pasando = false;
  let token = '';

  function actualizarIdiomas() {
    document.querySelectorAll('.header-pill-btn[data-lang]').forEach(link => {
      const url = new URL(buildRuta('/citas', link.dataset.lang), location.origin);
      if (codigo != null) url.searchParams.set('cita', codigo);
      if (invitacion) url.hash = location.hash;
      link.href = url.href;
    });
  }

  actualizarIdiomas();

  function mostrar(citaServidor) {
    cita = citaServidor;
    const horario = formatearHorarioLocal(cita.fecha, cita.hora, lang);
    const nombre = getNombre(cita.nombre || '');
    el('ccNombre').textContent = nombre ? `${Saludar(nombre, lang, { timeZone: 'America/Lima' })}.` : '';
    el('ccNombre').hidden = !nombre;
    el('ccFecha').textContent = Capi(horario.fecha);
    el('ccHora').textContent = horario.hora;
    const virtual = /virtual|online|meet/i.test(cita.modalidad);
    el('ccModalidad').textContent = virtual ? t.virtual : t.presencial;
    el('ccDireccion').textContent = cita.direccion || '';
    el('ccDireccion').hidden = virtual || !cita.direccion;
    el('ccPreparacion').textContent = virtual ? t.prepararVirtual : t.prepararPresencial;
    el('ccPreparacion').hidden = false;
    el('ccDetalles').hidden = false;
    estado.hidden = true;
    btn.hidden = cita.confirmada;
    el('ccConfirmada').hidden = !cita.confirmada;
    const enlace = cita.confirmada && wiPath.https(cita.enlaceMapa || cita.enlaceMeet);
    destino.hidden = !enlace;
    if (enlace) {
      destino.href = enlace;
      destino.textContent = cita.enlaceMapa ? t.mapa : t.meet;
    }
  }

  function mostrarErrorDeAcceso(mensaje) {
    cita = null;
    for (const id of ['ccDetalles', 'ccConfirmada', 'ccDestino', 'ccPreparacion', 'citasConfirmBtn']) el(id).hidden = true;
    estado.hidden = false;
    estado.textContent = mensaje;
  }

  function avisarConfirmacion() {
    fetch(shell.dataset.worker || 'https://correo.consultorioamerica.com', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'confirmacion-cita', nombre: cita.nombre,
        asunto: `Asistencia confirmada · Cita #${cita.codigo}`,
        mensaje: `El paciente confirmó la cita #${cita.codigo} para el ${cita.fecha} a las ${cita.hora}.`
      })
    }).catch(() => {});
  }

  function pedirServidor(peticion) {
    const headers = new Headers();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (peticion) headers.set('Content-Type', 'application/json');
    const parametros = new URLSearchParams();
    if (codigo != null) parametros.set('cita', codigo);
    return fetch(`/api/public/citas/confirmacion?${parametros}`, {
      method: peticion ? 'POST' : 'GET', headers,
      ...(peticion ? { body: JSON.stringify(peticion) } : {})
    });
  }

  async function consultar(confirmar = false) {
    if (pasando) return;
    pasando = true;
    const peticion = confirmar ? { accion: 'confirmar' } : invitacion ? { accion: 'acceder', invitacion } : undefined;
    if (confirmar) wiSpin(btn, true, t.enviando);
    let fallo = false;
    try {
      let res = await pedirServidor(peticion);
      if (res.status === 401 && !peticion && !token && getls('wiSmile')?.uid) {
        token = await tokenPaciente();
        if (token) res = await pedirServidor();
      }

      if (res.status === 401 || res.status === 404) {
        mostrarErrorDeAcceso(res.status === 404 ? t.vencida : t.abrirCorreo);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.cita) throw new Error();
      if (invitacion) {
        codigo = data.cita.codigo;
        invitacion = null;
        const url = new URL(location.href);
        url.hash = '';
        url.searchParams.set('cita', codigo);
        history.replaceState(history.state, '', url);
        actualizarIdiomas();
      }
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
