// src/feature/personal/modulos/clientes/tabs/citas/citas.js
// Controlador del Tab Citas & Agenda Web (Con Registro | Sin Registro + D1 Solicitudes)

import { Notificacion } from '@widev/mensajes.js';
import { wiSpin } from '@widev/spin.js';
import { wiConfirmar } from '@widev/confirmar.js';
import { obtenerHeadersGestor } from '@core/servicios/firebase.js';
import { enviarCorreo } from '../../../correo/dataCorreo.js';
import {
  obtenerClientes,
  guardarCitaEnCliente,
  cambiarEstadoCitaCliente,
  eliminarCitaCliente,
  obtenerCitasConsolidadasLocal,
  exportarCitasCSV,
  normalizarModalidadCita,
  obtenerAjustesClientesLocal,
  obtenerPlantillasClientesLocal,
  generarSiguienteCodigoCita
} from '../../dataClientes.js';
import {
  construirLoginLinkPaciente,
  construirCorreoCita,
  abrirModalPreviewCorreo,
  enlazarModalidadCita,
  leerDestinoCita,
  prepararCorreoCita,
  enviarCitaPorCorreo,
  setupBuscadorPaciente
} from '../shared.js';

export function initCitas(ctx = {}) {
  const formPro = document.getElementById('ctFormProgramarPro');
  const modalidadPro = document.getElementById('ctProModalidad');
  const enlacePro = document.getElementById('ctProMeet');
  const direccionPro = document.getElementById('ctProDireccion');
  const actualizarModalidad = enlazarModalidadCita(modalidadPro, enlacePro, direccionPro);
  formPro.addEventListener('input', e => {
    if ([modalidadPro, enlacePro, direccionPro].includes(e.target)) modalidadPro.dataset.editada = 'true';
  });
  let filtroCitas = 'todas';
  let busquedaCitas = '';
  let modoDestinatarioCita = 'registrado';
  let pacienteParaCita = null;

  const composerWrap = document.getElementById('ctComposerWrap');
  function toggleComposerCita(abrir = true) {
    if (!composerWrap) return;
    composerWrap.classList.toggle('is-collapsed', !abrir);
  }

  document.getElementById('ctBtnToggleComposer')?.addEventListener('click', () => {
    const cerrado = composerWrap?.classList.contains('is-collapsed');
    toggleComposerCita(Boolean(cerrado));
    if (cerrado) setTimeout(() => document.getElementById('ctPacienteSearch')?.focus(), 40);
  });
  document.getElementById('ctBtnCerrarComposer')?.addEventListener('click', () => toggleComposerCita(false));

  function setModoDestinatario(modo) {
    modoDestinatarioCita = modo;
    document.querySelectorAll('#ctModoToggle .ct-mode-btn').forEach(b => {
      b.classList.toggle('is-active', b.getAttribute('data-modo') === modo);
    });
    const boxReg = document.getElementById('ctBoxConRegistro');
    const boxInv = document.getElementById('ctBoxSinRegistro');
    if (boxReg) boxReg.style.display = modo === 'registrado' ? 'block' : 'none';
    if (boxInv) boxInv.style.display = modo === 'invitado' ? 'flex' : 'none';
  }

  document.querySelectorAll('#ctModoToggle .ct-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => setModoDestinatario(btn.getAttribute('data-modo')));
  });

  function actualizarLoginLinkEnCompositor(forzar = false) {
    const box = document.getElementById('ctRegLoginBox');
    const inp = document.getElementById('ctRegLoginLink');
    const badge = document.getElementById('ctRegLoginTipo');
    if (!box || !inp) return;

    if (!pacienteParaCita || modoDestinatarioCita !== 'registrado') {
      box.style.display = 'none';
      return;
    }

    box.style.display = 'block';
    if (badge) {
      badge.textContent = pacienteParaCita.estado === 'sin-password' ? 'Activación ?nuevo=' : 'Portal /cliente';
    }
    if (forzar || inp.dataset.manual !== 'true') {
      inp.value = construirLoginLinkPaciente(pacienteParaCita, {
        fecha: document.getElementById('ctProFecha')?.value || '',
        hora: document.getElementById('ctProHora')?.value || '19:30',
        servicio: document.getElementById('ctProServicio')?.value || 'Psicoterapia Individual (TCC)',
        modalidad: modalidadPro.value,
        ...leerDestinoCita(modalidadPro.value, enlacePro.value, direccionPro.value)
      });
      if (forzar) inp.dataset.manual = 'false';
    }
  }

  function seleccionarPacienteParaCita(c) {
    pacienteParaCita = c;
    const acWrap = document.getElementById('ctAcWrap');
    const chip = document.getElementById('ctSelectedChip');
    const inpSearch = document.getElementById('ctPacienteSearch');
    if (acWrap) acWrap.style.display = 'none';
    if (chip) chip.style.display = 'flex';
    if (inpSearch) inpSearch.value = '';

    document.getElementById('ctSelAvatar').textContent = c.iniciales || (c.nombre || 'P').charAt(0).toUpperCase();
    document.getElementById('ctSelNombre').textContent = `${c.nombre} ${c.apellidos || ''} (${c.smileId || '-'})`.trim();
    document.getElementById('ctSelMeta').textContent = `${c.email || 'Sin correo'} · @${c.usuario || '-'} · Cel: ${c.celular || 'S/N'}`;

    const selServ = document.getElementById('ctProServicio');
    const inpMonto = document.getElementById('ctProMonto');
    if (selServ && c.motivoConsulta) selServ.value = c.motivoConsulta;
    modalidadPro.dataset.editada = 'true';
    actualizarModalidad({ modalidad: c.modalidad || obtenerAjustesClientesLocal().modalidadDefecto });
    if (inpMonto && c.honorarioPEN) inpMonto.value = Number(c.honorarioPEN).toFixed(2);
    actualizarLoginLinkEnCompositor(true);
  }

  document.getElementById('ctBtnCambiarPac')?.addEventListener('click', () => {
    pacienteParaCita = null;
    const acWrap = document.getElementById('ctAcWrap');
    const chip = document.getElementById('ctSelectedChip');
    const loginBox = document.getElementById('ctRegLoginBox');
    const loginInp = document.getElementById('ctRegLoginLink');
    if (chip) chip.style.display = 'none';
    if (loginBox) loginBox.style.display = 'none';
    if (loginInp) { loginInp.value = ''; loginInp.dataset.manual = 'false'; }
    if (acWrap) acWrap.style.display = 'block';
    document.getElementById('ctPacienteSearch')?.focus();
  });

  document.getElementById('ctRegLoginLink')?.addEventListener('input', (e) => {
    e.target.dataset.manual = 'true';
  });
  document.getElementById('ctBtnCopyLoginLink')?.addEventListener('click', async () => {
    const val = document.getElementById('ctRegLoginLink')?.value?.trim();
    if (!val) return;
    await navigator.clipboard?.writeText(val).catch(() => {});
    Notificacion('Login Link copiado al portapapeles.', 'success', 2200);
  });
  document.getElementById('ctBtnSyncLoginLink')?.addEventListener('click', () => {
    actualizarLoginLinkEnCompositor(true);
    Notificacion('Login Link actualizado con los datos actuales de la cita.', 'success', 2000);
  });
  ['ctProServicio', 'ctProFecha', 'ctProHora', 'ctProModalidad', 'ctProMeet'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => actualizarLoginLinkEnCompositor(false));
    document.getElementById(id)?.addEventListener('change', () => actualizarLoginLinkEnCompositor(false));
  });

  document.getElementById('ctBtnIrNuevoPaciente')?.addEventListener('click', () => ctx.abrirRegistrarInline?.());
  setupBuscadorPaciente('ctPacienteSearch', 'ctAcList', seleccionarPacienteParaCita);

  function obtenerDatosFormularioCita() {
    const valor = id => document.getElementById(id)?.value.trim() || '';
    const esInvitado = modoDestinatarioCita === 'invitado';
    const p = esInvitado ? null : pacienteParaCita;
    const modalidad = valor('ctProModalidad');
    const cita = {
      esInvitado,
      estadoInicial: document.getElementById('ctProEsperarConfirmacion').checked ? 'pendiente' : 'confirmada',
      codigo: generarSiguienteCodigoCita(),
      targetDoc: esInvitado ? 'invitados' : p?.uid,
      nombre: esInvitado ? valor('ctInvNombre') : p ? `${p.nombre} ${p.apellidos || ''}`.trim() : '',
      email: esInvitado ? valor('ctInvEmail') : p?.email || '',
      celular: esInvitado ? valor('ctInvCelular') : p?.celular || '',
      idioma: p?.idiomaPreferido,
      esNuevoAcceso: p?.estado === 'sin-password',
      servicio: valor('ctProServicio'),
      honorarioPEN: Number(valor('ctProMonto')),
      fecha: valor('ctProFecha'),
      hora: valor('ctProHora'),
      modalidad,
      ...leerDestinoCita(modalidad, valor('ctProMeet'), valor('ctProDireccion')),
      notas: valor('ctProNota'),
      plantillas: obtenerPlantillasClientesLocal()
    };
    cita.linkPortal = p ? valor('ctRegLoginLink') || construirLoginLinkPaciente(p, cita) : '';
    return cita;
  }

  document.getElementById('ctBtnPreviewMail')?.addEventListener('click', () => {
    if (formPro.reportValidity()) abrirModalPreviewCorreo(prepararCorreoCita(obtenerDatosFormularioCita(), formPro));
  });

  formPro?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = prepararCorreoCita(obtenerDatosFormularioCita(), formPro);

    if (d.esInvitado) {
      if (!d.nombre || !d.email) {
        Notificacion('Completa nombre y correo del paciente invitado.', 'warning', 3000);
        return;
      }
    } else if (!d.targetDoc) {
      Notificacion('Busca y selecciona un paciente registrado, o cambia a Sin Registro.', 'warning', 3000);
      document.getElementById('ctPacienteSearch')?.focus();
      return;
    }

    const btn = document.getElementById('ctBtnGuardarPro');
    if (wiSpin) wiSpin(btn, true, 'Guardando...');

    try {
      const cita = await guardarCitaEnCliente(d.targetDoc, {
        codigo: d.codigo,
        tipoRegistro: d.esInvitado ? 'invitado' : 'registrado',
        servicio: d.servicio,
        honorarioPEN: d.honorarioPEN,
        fecha: d.fecha,
        hora: d.hora,
        modalidad: d.modalidad,
        enlaceMeet: d.enlaceMeet,
        enlaceMapa: d.enlaceMapa,
        direccion: d.direccion,
        idioma: d.idioma,
        notas: d.notas,
        estado: d.estadoInicial || 'confirmada',
        confirmadaPorPaciente: false,
        origen: 'consultorio',
        pacienteNombre: d.nombre,
        pacienteEmail: d.email,
        pacienteCelular: d.celular
      }, { nombre: d.nombre, email: d.email, celular: d.celular });

      const correoError = await enviarCitaPorCorreo(d, cita).then(() => '', err => err.message || 'Error al enviar correo');

      document.getElementById('ctProNota').value = '';
      const montoInp = document.getElementById('ctProMonto');
      if (montoInp) montoInp.value = '';
      const regLoginInp = document.getElementById('ctRegLoginLink');
      if (regLoginInp) regLoginInp.dataset.manual = 'false';
      actualizarLoginLinkEnCompositor(true);
      if (d.esInvitado) {
        document.getElementById('ctInvNombre').value = '';
        document.getElementById('ctInvEmail').value = '';
        document.getElementById('ctInvCelular').value = '';
      }
      actualizarModalidad();
      renderizarTablaCitas();
      if (correoError) {
        Notificacion(`Cita #${cita.codigo} guardada, pero falló el correo: ${correoError}`, 'warning', 4500);
      } else {
        Notificacion(
          d.email
            ? `Cita #${cita.codigo} guardada y correo enviado.`
            : `Cita #${cita.codigo} guardada.`,
          'success',
          3200
        );
      }
    } catch (err) {
      Notificacion('Error al programar cita: ' + (err?.message || err), 'error', 3500);
    } finally {
      delete formPro.dataset.tokenConfirmacion;
      if (wiSpin) wiSpin(btn, false);
    }
  });

  document.getElementById('ctBtnWsPro')?.addEventListener('click', () => {
    const d = obtenerDatosFormularioCita();
    if (!d.nombre) {
      Notificacion('Selecciona un paciente o ingresa un nombre en Sin Registro.', 'warning', 2500);
      return;
    }
    const tpl = d.plantillas.whatsappCita || 'Hola {nombre}, confirmamos tu cita psicológica para el {fecha} a las {hora}.{meet}';
    const texto = tpl
      .replace(/\{nombre\}/g, d.nombre)
      .replace(/\{fecha\}/g, d.fecha)
      .replace(/\{hora\}/g, d.hora)
      .replace(/\{meet\}/g, d.enlaceMeet ? ` Enlace de sala: ${d.enlaceMeet}` : d.enlaceMapa ? ` Ubicación: ${d.enlaceMapa}` : '')
      .replace(/\{link\}/g, d.linkPortal || 'https://consultorioamerica.com')
      .replace(/\{clave\}/g, d.claveTemporal || 'N/A');

    const cel = (d.celular || '').replace(/\D/g, '');
    window.open(cel ? `https://wa.me/51${cel}?text=${encodeURIComponent(texto)}` : `https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank');
  });

  const ctTableBody = document.getElementById('ctTableBody');
  const ctSearchInput = document.getElementById('ctSearchInput');
  const ctTabsWrap = document.getElementById('ctTabsWrap');

  function renderizarTablaCitas() {
    const todas = obtenerCitasConsolidadasLocal();
    const hoyStr = new Date().toISOString().slice(0, 10);

    const kpiPend = document.getElementById('ctKpiPendientes');
    const kpiHoy = document.getElementById('ctKpiHoy');
    const kpiConf = document.getElementById('ctKpiConfirmadas');
    const kpiTot = document.getElementById('ctKpiTotal');

    if (kpiPend) kpiPend.textContent = todas.filter(c => c.estado === 'pendiente').length;
    if (kpiHoy) kpiHoy.textContent = todas.filter(c => c.fecha === hoyStr).length;
    if (kpiConf) kpiConf.textContent = todas.filter(c => c.estado === 'confirmada').length;
    if (kpiTot) kpiTot.textContent = todas.length;

    let filtradas = todas;
    if (filtroCitas === 'pendiente') filtradas = filtradas.filter(c => c.estado === 'pendiente');
    else if (filtroCitas === 'hoy') filtradas = filtradas.filter(c => c.fecha === hoyStr);
    else if (filtroCitas === 'confirmada') filtradas = filtradas.filter(c => c.estado === 'confirmada');

    if (busquedaCitas.trim()) {
      const q = busquedaCitas.toLowerCase().trim();
      filtradas = filtradas.filter(c =>
        (c.codigo || '').toLowerCase().includes(q) ||
        (c.pacienteNombre || '').toLowerCase().includes(q) ||
        (c.pacienteCelular || '').includes(q) ||
        (c.pacienteEmail || '').toLowerCase().includes(q)
      );
    }

    if (!ctTableBody) return;
    if (!filtradas.length) {
      ctTableBody.innerHTML = `<tr><td colspan="7"><div class="ct-empty-state"><i class="fa-solid fa-calendar-xmark ct-empty-icon"></i><p>No hay citas registradas en este filtro.</p></div></td></tr>`;
      return;
    }

    ctTableBody.innerHTML = filtradas.map(c => {
      const docRef = c.userId || c.uid || 'invitados';
      return `
      <tr data-uid="${docRef}" data-cid="${c.id}">
        <td>
          <span class="ct-badge-code">${c.codigo || 'CITA'}</span>
          ${c.tipoRegistro === 'invitado' ? '<div style="font-size:10px; color:var(--tx2); margin-top:2px;">Sin registro</div>' : ''}
        </td>
        <td>
          <div style="font-weight:700;">${c.fecha || '-'}</div>
          <div style="font-size:0.8rem; color:var(--tx2);">${c.hora || '-'}</div>
        </td>
        <td>
          <div style="font-weight:700;">${c.pacienteNombre || 'Paciente'}</div>
          <div style="font-size:0.78rem; color:var(--tx2);">${c.pacienteCelular || '-'} · ${c.pacienteEmail || ''}</div>
        </td>
        <td>
          <div style="font-weight:600; color:var(--mco);">${c.servicio || 'Sesión'}</div>
          <div style="font-size:0.78rem; color:var(--tx2);">${c.modalidad || 'Virtual'} ${c.enlaceMeet ? `· <a href="${c.enlaceMeet}" target="_blank" style="color:#2563eb;">Meet</a>` : ''}</div>
        </td>
        <td>
          <span class="ct-badge-status ${c.estado || 'pendiente'}">${c.estado || 'pendiente'}</span>
          ${c.confirmadaPorPaciente ? '<div style="font-size:10px; color:var(--mco); font-weight:700; margin-top:3px;">Confirmada por paciente</div>' : ''}
        </td>
        <td style="font-weight:700;">${Number(c.honorarioPEN) > 0 ? `S/ ${Number(c.honorarioPEN).toFixed(2)}` : '<span style="color:var(--tx2);font-weight:500;">Por WhatsApp</span>'}</td>
        <td>
          <div class="ct-row-actions">
            ${c.estado === 'pendiente' ? `<button type="button" class="ct-btn-action ct-act-confirmar" title="Confirmar y Enviar Correo"><i class="fa-solid fa-check"></i></button>` : ''}
            ${c.estado === 'confirmada' ? `<button type="button" class="ct-btn-action ct-act-atender" title="Marcar Atendida"><i class="fa-solid fa-user-check"></i></button>` : ''}
            <button type="button" class="ct-btn-action ws ct-act-ws" title="WhatsApp"><i class="fa-brands fa-whatsapp"></i></button>
            <button type="button" class="ct-btn-action cert ct-act-cert" title="Emitir Certificado"><i class="fa-solid fa-certificate"></i></button>
            <button type="button" class="ct-btn-action ct-act-del" title="Eliminar"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>`;
    }).join('');

    ctTableBody.querySelectorAll('.ct-act-confirmar').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tr = btn.closest('tr');
        const uid = tr?.dataset.uid;
        const cid = tr?.dataset.cid;
        const cita = await cambiarEstadoCitaCliente(uid, cid, 'confirmada');
        let mailOk = true;
        let mailErrMsg = '';
        if (cita && cita.pacienteEmail) {
          const esInv = uid === 'invitados';
          const montoCita = Number(cita.honorarioPEN || 0);
          const pacObj = esInv ? null : obtenerClientes().find(x => x.uid === uid);
          const mailObj = construirCorreoCita({
            nombre: cita.pacienteNombre,
            servicio: cita.servicio,
            fecha: cita.fecha,
            hora: cita.hora,
            modalidad: cita.modalidad,
            enlaceMeet: cita.enlaceMeet,
            enlaceMapa: cita.enlaceMapa,
            direccion: cita.direccion,
            idioma: cita.idioma || pacObj?.idiomaPreferido,
            linkPortal: esInv ? '' : construirLoginLinkPaciente(pacObj || { uid, email: cita.pacienteEmail, celular: cita.pacienteCelular, nombre: cita.pacienteNombre, estado: 'activo' }, { codigo: cita.codigo, fecha: cita.fecha, hora: cita.hora, servicio: cita.servicio, modalidad: cita.modalidad, enlaceMeet: cita.enlaceMeet }),
            estadoInicial: 'confirmada',
            esNuevoAcceso: pacObj?.estado === 'sin-password',
            usuario: pacObj?.usuario || '',
            honorarioPEN: montoCita,
            notas: '',
            plantillas: obtenerPlantillasClientesLocal()
          }, cita.codigo);
          try {
            await enviarCorreo({
              para: cita.pacienteEmail,
              nombre: cita.pacienteNombre,
              asunto: mailObj.asunto,
              html: mailObj.html,
              tipo: 'citas'
            });
          } catch (mailErr) {
            mailOk = false;
            mailErrMsg = mailErr?.message || 'Error al enviar correo';
          }
        }
        renderizarTablaCitas();
        if (!mailOk) {
          Notificacion(`Cita confirmada, pero falló el correo: ${mailErrMsg}`, 'warning', 4500);
        } else {
          Notificacion(
            cita?.pacienteEmail ? 'Cita confirmada y notificación enviada.' : 'Cita confirmada.',
            'success',
            2500
          );
        }
      });
    });

    ctTableBody.querySelectorAll('.ct-act-atender').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tr = btn.closest('tr');
        await cambiarEstadoCitaCliente(tr?.dataset.uid, tr?.dataset.cid, 'atendida');
        renderizarTablaCitas();
        Notificacion('Cita marcada como atendida.', 'success', 2000);
      });
    });

    ctTableBody.querySelectorAll('.ct-act-ws').forEach(btn => {
      btn.addEventListener('click', () => {
        const tr = btn.closest('tr');
        const item = obtenerCitasConsolidadasLocal().find(x => (x.userId || x.uid) === tr?.dataset.uid && x.id === tr?.dataset.cid);
        if (!item) return;
        const cel = (item.pacienteCelular || '').replace(/\D/g, '');
        const enlace = item.enlaceMapa || item.enlaceMeet;
        const txt = `Hola ${item.pacienteNombre}, confirmamos tu cita (${item.fecha} ${item.hora}).${enlace ? ' Enlace: ' + enlace : ''}`;
        window.open(cel ? `https://wa.me/51${cel}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
      });
    });

    ctTableBody.querySelectorAll('.ct-act-cert').forEach(btn => {
      btn.addEventListener('click', () => {
        const tr = btn.closest('tr');
        const pac = obtenerClientes().find(x => x.uid === tr?.dataset.uid);
        if (pac) ctx.autocompletarCertificado?.(pac);
        else {
          const item = obtenerCitasConsolidadasLocal().find(x => (x.userId || x.uid) === tr?.dataset.uid && x.id === tr?.dataset.cid);
          if (item) {
            const inp = document.getElementById('cePacienteNombre');
            if (inp) inp.value = item.pacienteNombre || '';
          }
        }
        ctx.cambiarTab?.('certificados');
      });
    });

    ctTableBody.querySelectorAll('.ct-act-del').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tr = btn.closest('tr');
        const conf = await wiConfirmar('¿Eliminar esta cita del historial?', { titulo: 'Eliminar Cita', tipo: 'danger' });
        if (!conf || !tr) return;
        try {
          const { uid: clienteUid, cid: citaOficialId } = tr.dataset;
          const headers = await obtenerHeadersGestor();
          if (!headers) throw new Error('Vuelve a iniciar sesión.');
          const res = await fetch(`/api/gestor/citas?${new URLSearchParams({ clienteUid, citaOficialId })}`, { method: 'DELETE', headers });
          if (!res.ok) throw new Error('No se pudo desactivar el enlace.');
          await eliminarCitaCliente(clienteUid, citaOficialId);
          renderizarTablaCitas();
        } catch (err) {
          Notificacion('No se completó la eliminación. ' + err.message, 'error');
        }
      });
    });
  }

  ctTabsWrap?.querySelectorAll('.ct-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      ctTabsWrap.querySelectorAll('.ct-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filtroCitas = btn.getAttribute('data-filtro') || 'todas';
      renderizarTablaCitas();
    });
  });

  ctSearchInput?.addEventListener('input', (e) => {
    busquedaCitas = e.target.value;
    renderizarTablaCitas();
  });

  document.getElementById('ctBtnExport')?.addEventListener('click', () => {
    exportarCitasCSV(obtenerCitasConsolidadasLocal());
    Notificacion('Citas exportadas a Excel (CSV).', 'success', 2000);
  });

  // ── BANDEJA D1 /api/gestor/citas ──
  const ctSolBox = document.getElementById('ctSolicitudesWebBox');
  const ctSolList = document.getElementById('ctSolicitudesWebList');
  const ctSolBadge = document.getElementById('ctSolBadgeCount');

  async function cargarSolicitudesWebD1() {
    if (!ctSolBox || !ctSolList) return;
    try {
      const hdrs = await obtenerHeadersGestor(false);
      if (!hdrs) return;
      // Sincronizar confirmaciones 1-clic hechas por pacientes desde /citas?cita=...
      const resConf = await fetch('/api/gestor/citas?estado=confirmada_paciente', { headers: hdrs }).catch(() => null);
      if (resConf?.ok) {
        const dataConf = await resConf.json().catch(() => ({}));
        const confs = Array.isArray(dataConf?.solicitudes) ? dataConf.solicitudes : [];
        for (const cf of confs) {
          const match = obtenerCitasConsolidadasLocal().find(x => (x.userId || x.uid) === cf.clienteUid &&
            (cf.citaOficialId ? x.id === cf.citaOficialId : String(x.codigo) === String(cf.codigo)));
          if (!match) continue;
          if (['pendiente', 'confirmada'].includes(match.estado) && !match.confirmadoEn) {
            await cambiarEstadoCitaCliente(cf.clienteUid, match.id, 'confirmada', cf.actualizado);
          }
          const postHdrs = await obtenerHeadersGestor(true);
          if (postHdrs) {
            await fetch('/api/gestor/citas', {
              method: 'POST',
              headers: postHdrs,
              body: JSON.stringify({ id: cf.id, estado: 'confirmada' })
            }).catch(() => {});
          }
        }
        if (confs.length) renderizarTablaCitas();
      }
      const res = await fetch('/api/gestor/citas?estado=pendiente', { headers: hdrs });
      if (!res.ok) return;
      const data = await res.json();
      const sols = Array.isArray(data?.solicitudes) ? data.solicitudes : [];
      if (ctSolBadge) ctSolBadge.textContent = String(sols.length);
      if (!sols.length) {
        ctSolBox.style.display = 'none';
        ctSolList.innerHTML = '';
        return;
      }
      ctSolBox.style.display = 'block';
      ctSolList.innerHTML = sols.map((s) => `
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--brd);border-radius:10px;background:var(--bg3, rgba(0,0,0,0.02));">
          <div style="min-width:220px;">
            <div style="font-weight:700;font-size:0.9rem;color:var(--tx);">
              <span class="ct-badge-code" style="margin-right:6px;">${s.codigo || 'CITA'}</span>
              ${s.nombre} <span style="font-weight:500;color:var(--tx2);font-size:0.8rem;">· ${s.telefono || ''} ${s.email ? `· ${s.email}` : ''}</span>
            </div>
            <div style="font-size:0.8rem;color:var(--tx2);margin-top:3px;">
              <strong>${s.fechaCita} ${s.horaCita}</strong> · ${s.servicioNombre || 'Consulta'} · ${s.modalidad || ''}
              ${s.motivo ? `<div style="font-style:italic;margin-top:2px;">"${s.motivo}"</div>` : ''}
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="ps-btn ps-btn-primary ct-sol-aprobar" data-sol-id="${s.id}" style="padding:6px 12px;font-size:12px;">
              <i class="fa-solid fa-check"></i> Aprobar Cita
            </button>
            <button type="button" class="cl-btn-outline ct-sol-editar" data-sol-id="${s.id}" style="padding:6px 10px;font-size:12px;">
              <i class="fa-solid fa-pen"></i> Cargar al Formulario
            </button>
            <button type="button" class="cl-btn-outline ct-sol-descartar" data-sol-id="${s.id}" style="padding:6px 10px;font-size:12px;color:#ef4444;">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
      `).join('');

      ctSolList.querySelectorAll('.ct-sol-editar').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = sols.find((x) => x.id === btn.getAttribute('data-sol-id'));
          if (!s) return;
          setModoDestinatario('invitado');
          toggleComposerCita(true);
          const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
          setV('ctInvNombre', s.nombre);
          setV('ctInvEmail', s.email);
          setV('ctInvCelular', s.telefono);
          setV('ctProServicio', s.servicioNombre);
          setV('ctProFecha', s.fechaCita);
          setV('ctProHora', s.horaCita);
          modalidadPro.dataset.editada = 'true';
          actualizarModalidad({ modalidad: s.modalidad || obtenerAjustesClientesLocal().modalidadDefecto });
          setV('ctProNota', s.motivo);
          Notificacion(`Solicitud ${s.codigo} cargada. Revisa la modalidad y guarda.`, 'info', 3000);
        });
      });

      ctSolList.querySelectorAll('.ct-sol-aprobar').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const s = sols.find((x) => x.id === btn.getAttribute('data-sol-id'));
          if (!s) return;
          const targetDoc = s.clienteUid || 'invitados';
          const codigoOficial = generarSiguienteCodigoCita();
          const ajustes = obtenerAjustesClientesLocal();
          const modalidad = normalizarModalidadCita(s.modalidad || ajustes.modalidadDefecto);
          const destino = leerDestinoCita(modalidad, modalidad === 'Online' ? ajustes.meetBase : ajustes.mapaBase, ajustes.direccionBase);
          const citaGuardada = await guardarCitaEnCliente(targetDoc, {
            codigo: codigoOficial,
            tipoRegistro: s.clienteUid ? 'registrado' : 'invitado',
            servicio: s.servicioNombre || 'Psicoterapia Individual (TCC)',
            honorarioPEN: 0,
            fecha: s.fechaCita,
            hora: s.horaCita,
            modalidad,
            ...destino,
            notas: s.motivo || '',
            estado: 'confirmada',
            confirmadaPorPaciente: false,
            origen: 'web-cita-d1',
            pacienteNombre: s.nombre,
            pacienteEmail: s.email,
            pacienteCelular: s.telefono
          }, { nombre: s.nombre, email: s.email, celular: s.telefono });

          const postHdrs = await obtenerHeadersGestor(true);
          if (postHdrs) {
            await fetch('/api/gestor/citas', {
              method: 'POST',
              headers: postHdrs,
              body: JSON.stringify({ id: s.id, estado: 'confirmada', citaOficialId: citaGuardada?.id || codigoOficial })
            });
          }

          if (s.email) {
            const mailObj = construirCorreoCita({
              nombre: s.nombre,
              servicio: s.servicioNombre,
              fecha: s.fechaCita,
              hora: s.horaCita,
              modalidad,
              ...destino,
              linkPortal: '',
              estadoInicial: 'confirmada',
              esNuevoAcceso: false,
              usuario: '',
              honorarioPEN: 0,
              notas: s.motivo || '',
              plantillas: obtenerPlantillasClientesLocal()
            }, codigoOficial);
            await enviarCorreo({
              para: s.email,
              asunto: mailObj.asunto,
              html: mailObj.html,
              nombre: s.nombre,
              tipo: 'citas'
            }).catch(() => {});
          }

          Notificacion(`Solicitud aprobada -> Cita oficial #${codigoOficial}`, 'success', 3000);
          renderizarTablaCitas();
          cargarSolicitudesWebD1();
        });
      });

      ctSolList.querySelectorAll('.ct-sol-descartar').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-sol-id');
          if (!id) return;
          const delHdrs = await obtenerHeadersGestor(true);
          if (delHdrs) {
            await fetch('/api/gestor/citas', {
              method: 'POST',
              headers: delHdrs,
              body: JSON.stringify({ id, estado: 'descartada' })
            });
          }
          Notificacion('Solicitud descartada.', 'info', 2000);
          cargarSolicitudesWebD1();
        });
      });
    } catch {}
  }

  document.getElementById('ctBtnRefrescarSol')?.addEventListener('click', cargarSolicitudesWebD1);

  return {
    renderizarTablaCitas,
    cargarSolicitudesWebD1,
    abrirCitaConPaciente(c) {
      setModoDestinatario('registrado');
      seleccionarPacienteParaCita(c);
      toggleComposerCita(true);
    }
  };
}
