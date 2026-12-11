// src/feature/personal/modulos/clientes/tabs/general/general.js
// Controlador del Tab General: Directorio CRM + Registro Inline + Enviar Cita Rápida
import { Notificacion } from '@widev/mensajes.js';
import { wiSpin } from '@widev/spin.js';
import { wiConfirmar } from '@widev/confirmar.js';
import { crearUsuarioPacienteSilencioso } from '@core/servicios/firebase.js';
import { enviarCorreo } from '../../../correo/dataCorreo.js';
import {
  obtenerClientes,
  guardarCliente,
  eliminarCliente,
  calcularMetricasClientes,
  guardarCitaEnCliente,
  obtenerAjustesClientesLocal,
  obtenerPlantillasClientesLocal,
  generarUsername,
  generarSiguienteCodigoCita,
  generarTokenNuevo
} from '../../dataClientes.js';
import {
  generarLinkPortal,
  abrirWhatsAppCliente,
  construirLoginLinkPaciente,
  construirCorreoCita,
  abrirModalPreviewCorreo
} from '../shared.js';

export function initGeneral(ctx = {}) {
  let filtroActual = 'todos';
  let busquedaActual = '';
  let clienteSeleccionadoId = null;
  let ultimoPacienteRegistrado = null;

  const regInlineWrap = document.getElementById('clTabRegistrar');
  const kpiTotal = document.getElementById('clKpiTotal');
  const kpiMype = document.getElementById('clKpiMype');
  const kpiIndependientes = document.getElementById('clKpiIndependientes');
  const kpiFacturacion = document.getElementById('clKpiFacturacion');
  const filtersWrap = document.getElementById('clFiltersWrap');
  const searchInput = document.getElementById('clSearchInput');
  const tableBody = document.getElementById('clTableBody');

  function actualizarPreviewSiguienteSmileId() {
    const el = document.getElementById('regPreviewSmileId');
    if (!el) return;
    const nums = obtenerClientes()
      .map((c) => parseInt(String(c.smileId || '0'), 10))
      .filter((n) => !isNaN(n) && n >= 70000011);
    el.textContent = String(nums.length ? Math.max(...nums) + 1 : 70000011);
  }

  function toggleRegistrarPanel(abrir = true) {
    if (!regInlineWrap) return;
    regInlineWrap.classList.toggle('is-collapsed', !abrir);
    if (abrir) actualizarPreviewSiguienteSmileId();
  }

  function actualizarKpis() {
    const metricas = calcularMetricasClientes(obtenerClientes());
    if (kpiTotal) kpiTotal.textContent = String(metricas.total);
    if (kpiMype) kpiMype.textContent = String(metricas.mype);
    if (kpiIndependientes) kpiIndependientes.textContent = String(metricas.independientes);
    if (kpiFacturacion) kpiFacturacion.textContent = `S/ ${metricas.facturacionMensual}`;
  }

  function getClientesFiltrados() {
    let res = obtenerClientes();
    if (filtroActual !== 'todos') {
      res = res.filter((c) => (c.motivoConsulta || '').toLowerCase().includes(filtroActual) || c.categoria === filtroActual);
    }
    if (busquedaActual.trim()) {
      const q = busquedaActual.toLowerCase().trim();
      res = res.filter((c) =>
        `${c.nombre} ${c.apellidos || ''}`.toLowerCase().includes(q) ||
        (c.smileId && c.smileId.includes(q)) ||
        (c.celular && c.celular.includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q))
      );
    }
    return res;
  }

  function renderizarFichaCrm(c) {
    if (!c) return;
    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const img = document.getElementById('clCrmAvatarImg');
    const ltr = document.getElementById('clCrmAvatarLetter');
    const ini = c.iniciales || (c.nombre || 'P').trim().charAt(0).toUpperCase();
    if (ltr) ltr.textContent = ini;
    if (img && ltr) {
      if (c.avatar) {
        img.onerror = () => { img.style.display = 'none'; ltr.style.display = 'flex'; };
        img.src = c.avatar;
        img.style.display = 'block';
        ltr.style.display = 'none';
      } else {
        img.style.display = 'none';
        ltr.style.display = 'flex';
      }
    }
    setTxt('clCrmNombre', `${c.nombre} ${c.apellidos || ''}`.trim());
    setTxt('clCrmDoc', `SmileID: ${c.smileId || '-'} · ${c.email || 'Sin correo'}`);
    setTxt('clCrmRegimen', c.modalidad || 'Virtual');
    setTxt('clCrmHonorario', `S/ ${(parseFloat(c.honorarioPEN) || 85).toFixed(2)}`);

    const setVal = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined) el.value = val; };
    const aj = obtenerAjustesClientesLocal();
    setVal('crmCitaServicio', c.motivoConsulta || 'Psicoterapia Individual (TCC)');
    setVal('crmCitaModalidad', c.modalidad || aj.modalidadDefecto || 'Virtual Vía Google Meet');
    setVal('crmCitaMonto', c.honorarioPEN > 0 ? Number(c.honorarioPEN).toFixed(2) : '');
    setVal('crmRecNombre', `${c.nombre || ''} ${c.apellidos || ''}`.trim());
    setVal('crmRecEmail', c.email || '');
    setVal('crmRecModalidad', c.modalidad || aj.modalidadDefecto || 'Virtual Vía Google Meet');
    const meetEl = document.getElementById('crmCitaMeet');
    if (meetEl && !meetEl.value && aj.meetBase) meetEl.value = aj.meetBase;
    const recMeetEl = document.getElementById('crmRecMeet');
    if (recMeetEl && !recMeetEl.value && aj.meetBase) recMeetEl.value = aj.meetBase;
  }

  function renderizarTabla() {
    if (!tableBody) return;
    const filtrados = getClientesFiltrados();

    if (filtrados.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; padding:34px 16px; color:var(--tx2);">
            <i class="fa-solid fa-user-plus" style="font-size:26px; margin-bottom:8px; display:block; opacity:0.6;"></i>
            <p style="margin:0 0 12px;">Aún no hay pacientes en esta vista. Registra el primero al instante.</p>
            <button type="button" class="cl-quick-cta cl-quick-cta--primary" id="clBtnEmptyRegistrar">
              <i class="fa-solid fa-user-plus"></i> Registrar Primer Paciente
            </button>
          </td>
        </tr>
      `;
      document.getElementById('clBtnEmptyRegistrar')?.addEventListener('click', () => {
        toggleRegistrarPanel(true);
        setTimeout(() => document.getElementById('regTabNombre')?.focus(), 40);
      });
      return;
    }

    if (!clienteSeleccionadoId || !filtrados.some((c) => c.id === clienteSeleccionadoId)) {
      clienteSeleccionadoId = filtrados[0].id;
    }

    tableBody.innerHTML = filtrados.map((c) => {
      const isSelected = c.id === clienteSeleccionadoId;
      const honorario = (parseFloat(c.honorarioPEN) || 85).toFixed(2);
      const avatarHtml = c.avatar
        ? `<img src="${c.avatar}" alt="${c.nombre}" class="cl-user-avatar" onerror="this.src='/smile.avif'" />`
        : `<div class="cl-user-avatar-tag">${c.iniciales || c.nombre.charAt(0).toUpperCase()}</div>`;

      return `
        <tr class="cl-row ${isSelected ? 'selected' : ''}" data-id="${c.id}">
          <td>
            <div class="cl-user-cell">
              ${avatarHtml}
              <div class="cl-user-meta">
                <span class="cl-user-name">${c.nombre} ${c.apellidos || ''}</span>
                <span class="cl-user-doc"><span class="cl-smile-pill"><i class="fa-solid fa-id-badge"></i> ${c.smileId || c.uid.slice(0, 8)}</span> ${c.motivoConsulta}</span>
              </div>
            </div>
          </td>
          <td>
            <div style="font-weight:600; color:var(--mco); font-size:12px;">${c.celular || 'S/N'}</div>
            <div style="font-size:11px; color:var(--tx2);">${c.email || '-'}</div>
          </td>
          <td style="font-size:12px; color:var(--tx);">${c.modalidad}</td>
          <td style="text-align:center;">
            <span class="cl-status-tag ${c.estado === 'activo' ? 'al_dia' : 'pendiente'}">${c.estado}</span>
          </td>
          <td class="cl-tarifa-cell">S/ ${honorario}</td>
          <td>
            <div class="cl-row-actions">
              <button type="button" class="cl-action-btn cita cl-btn-row-cita" data-id="${c.id}" title="Programar y Enviar Cita">
                <i class="fa-solid fa-calendar-plus"></i>
              </button>
              <button type="button" class="cl-action-btn ws cl-btn-row-ws" data-id="${c.id}" title="WhatsApp">
                <i class="fa-brands fa-whatsapp"></i>
              </button>
              <button type="button" class="cl-action-btn cl-btn-row-del" data-id="${c.id}" title="Eliminar">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    const seleccionado = filtrados.find((c) => c.id === clienteSeleccionadoId) || filtrados[0];
    if (seleccionado) renderizarFichaCrm(seleccionado);

    tableBody.querySelectorAll('.cl-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('.cl-action-btn')) return;
        const id = row.getAttribute('data-id');
        clienteSeleccionadoId = id;
        tableBody.querySelectorAll('.cl-row').forEach((r) => r.classList.remove('selected'));
        row.classList.add('selected');
        const c = obtenerClientes().find((x) => x.id === id);
        if (c) renderizarFichaCrm(c);
      });
    });

    tableBody.querySelectorAll('.cl-btn-row-cita').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = obtenerClientes().find((x) => x.id === btn.getAttribute('data-id'));
        if (c) ctx.abrirCitaConPaciente?.(c);
      });
    });

    tableBody.querySelectorAll('.cl-btn-row-ws').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = obtenerClientes().find((x) => x.id === btn.getAttribute('data-id'));
        if (c) abrirWhatsAppCliente(c);
      });
    });

    tableBody.querySelectorAll('.cl-btn-row-del').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        const c = obtenerClientes().find((x) => x.id === id);
        if (!c) return;
        const conf = await wiConfirmar(`¿Deseas retirar a ${c.nombre} del directorio?`, {
          titulo: 'Eliminar Paciente',
          tipo: 'danger',
          siTexto: 'Sí, Retirar'
        });
        if (conf) {
          await eliminarCliente(id);
          actualizarKpis();
          renderizarTabla();
          Notificacion(`Paciente ${c.nombre} retirado.`, 'info', 2500);
        }
      });
    });
  }

  // Botones CRM + Enviar Cita Rápida
  document.getElementById('btnCrmMail')?.addEventListener('click', () => {
    const c = obtenerClientes().find((x) => x.id === clienteSeleccionadoId);
    if (!c?.email) {
      Notificacion('Este paciente no tiene correo registrado.', 'warning', 2200);
      return;
    }
    window.open(`mailto:${encodeURIComponent(c.email)}`, '_blank');
  });

  document.getElementById('btnCrmWs')?.addEventListener('click', () => {
    const c = obtenerClientes().find((x) => x.id === clienteSeleccionadoId);
    if (c) abrirWhatsAppCliente(c);
  });

  function leerCrmCitaData(c) {
    const codigo = generarSiguienteCodigoCita();
    const servicio = document.getElementById('crmCitaServicio')?.value || c.motivoConsulta || 'Psicoterapia Individual (TCC)';
    const fecha = document.getElementById('crmCitaFecha')?.value || new Date().toISOString().slice(0, 10);
    const hora = document.getElementById('crmCitaHora')?.value || '19:30';
    const modalidad = document.getElementById('crmCitaModalidad')?.value || 'Virtual Vía Google Meet';
    const enlaceMeet = document.getElementById('crmCitaMeet')?.value?.trim() || '';
    const notas = document.getElementById('crmCitaNota')?.value?.trim() || '';
    const rawMonto = document.getElementById('crmCitaMonto')?.value?.trim() || '';
    const honorarioPEN = rawMonto !== '' && !isNaN(parseFloat(rawMonto)) ? parseFloat(rawMonto) : 0;
    const linkPortal = construirLoginLinkPaciente(c, { codigo, fecha, hora, servicio, modalidad, enlaceMeet, modoPublico: true });
    return {
      esInvitado: false,
      esNuevoAcceso: c.estado === 'sin-password',
      estadoInicial: 'pendiente',
      codigo,
      targetDoc: c.uid,
      nombre: `${c.nombre} ${c.apellidos || ''}`.trim(),
      usuario: c.usuario || '',
      email: c.email || '',
      celular: c.celular || '',
      linkPortal,
      servicio,
      honorarioPEN,
      fecha,
      hora,
      modalidad,
      enlaceMeet,
      notas,
      plantillas: obtenerPlantillasClientesLocal()
    };
  }

  // Tabs Recordatorio | Confirmar cita en ficha CRM
  const formRec = document.getElementById('crmFormRecordatorio');
  const formCita = document.getElementById('crmFormEnviarCita');
  document.querySelectorAll('#clCrmTabs .cl-crm-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-crm-tab');
      document.querySelectorAll('#clCrmTabs .cl-crm-tab-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      if (formRec) formRec.style.display = tab === 'recordatorio' ? 'flex' : 'none';
      if (formCita) formCita.style.display = tab === 'confirmar' ? 'flex' : 'none';
    });
  });

  document.getElementById('crmRecLimpiarSinCuenta')?.addEventListener('click', () => {
    const nom = document.getElementById('crmRecNombre');
    const mail = document.getElementById('crmRecEmail');
    if (nom) nom.value = '';
    if (mail) mail.value = '';
    nom?.focus();
  });

  function leerCrmRecordatorioData(c = null) {
    const nombre = document.getElementById('crmRecNombre')?.value?.trim() || (c ? `${c.nombre} ${c.apellidos || ''}`.trim() : 'Paciente');
    const email = document.getElementById('crmRecEmail')?.value?.trim() || c?.email || '';
    const fecha = document.getElementById('crmRecFecha')?.value || new Date().toISOString().slice(0, 10);
    const hora = document.getElementById('crmRecHora')?.value || '19:30';
    const modalidad = document.getElementById('crmRecModalidad')?.value || 'Virtual Vía Google Meet';
    const enlaceMeet = document.getElementById('crmRecMeet')?.value?.trim() || '';
    const notas = document.getElementById('crmRecNota')?.value?.trim() || '';
    const asuntoCustom = document.getElementById('crmRecAsunto')?.value?.trim() || 'Recordatorio de tu sesión psicológica';
    const pacMatch = c && c.email && c.email.toLowerCase() === email.toLowerCase() ? c : null;
    const servicio = pacMatch?.motivoConsulta || 'Psicoterapia Individual (TCC)';
    const codigo = generarSiguienteCodigoCita();
    return {
      esInvitado: !pacMatch,
      esNuevoAcceso: false,
      estadoInicial: 'confirmada',
      asuntoCustom,
      codigo,
      targetDoc: pacMatch?.uid || 'invitados',
      nombre,
      usuario: pacMatch?.usuario || '',
      email,
      celular: pacMatch?.celular || '',
      linkPortal: pacMatch ? construirLoginLinkPaciente(pacMatch, { codigo, fecha, hora, servicio, modalidad, enlaceMeet, modoPublico: true }) : '',
      servicio,
      honorarioPEN: 0,
      fecha,
      hora,
      modalidad,
      enlaceMeet,
      notas,
      plantillas: obtenerPlantillasClientesLocal()
    };
  }

  document.getElementById('crmRecPreviewMail')?.addEventListener('click', () => {
    const c = obtenerClientes().find((x) => x.id === clienteSeleccionadoId) || null;
    abrirModalPreviewCorreo(leerCrmRecordatorioData(c));
  });

  formRec?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const c = obtenerClientes().find((x) => x.id === clienteSeleccionadoId) || null;
    const d = leerCrmRecordatorioData(c);
    if (!d.nombre || !d.email) {
      Notificacion('Ingresa el nombre y el correo del destinatario.', 'warning', 2500);
      return;
    }
    const btn = document.getElementById('crmBtnEnviarRec');
    if (wiSpin) wiSpin(btn, true, 'Enviando...');
    try {
      const mailObj = construirCorreoCita(d, d.codigo);
      await enviarCorreo({
        para: d.email,
        asunto: mailObj.asunto,
        html: mailObj.html,
        nombre: d.nombre,
        tipo: 'citas'
      });
      const notaEl = document.getElementById('crmRecNota');
      if (notaEl) notaEl.value = '';
      Notificacion(`Recordatorio enviado a ${d.email}.`, 'success', 3000);
    } catch (err) {
      Notificacion('Error al enviar recordatorio: ' + (err?.message || err), 'error', 3500);
    } finally {
      if (wiSpin) wiSpin(btn, false);
    }
  });

  document.getElementById('crmBtnPreviewMail')?.addEventListener('click', () => {
    const c = obtenerClientes().find((x) => x.id === clienteSeleccionadoId);
    if (!c) { Notificacion('Selecciona un paciente primero.', 'warning', 2200); return; }
    abrirModalPreviewCorreo(leerCrmCitaData(c));
  });

  document.getElementById('crmFormEnviarCita')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const c = obtenerClientes().find((x) => x.id === clienteSeleccionadoId);
    if (!c) { Notificacion('Selecciona un paciente de la tabla.', 'warning', 2200); return; }
    const d = leerCrmCitaData(c);
    const btn = document.getElementById('crmBtnEnviarCita');
    if (wiSpin) wiSpin(btn, true, 'Enviando...');
    try {
      const cita = await guardarCitaEnCliente(d.targetDoc, {
        codigo: d.codigo,
        tipoRegistro: 'registrado',
        servicio: d.servicio,
        honorarioPEN: d.honorarioPEN,
        fecha: d.fecha,
        hora: d.hora,
        modalidad: d.modalidad,
        enlaceMeet: d.enlaceMeet,
        notas: d.notas,
        estado: 'pendiente',
        confirmadaPorPaciente: false,
        origen: 'consultorio-crm',
        pacienteNombre: d.nombre,
        pacienteEmail: d.email,
        pacienteCelular: d.celular
      }, { nombre: d.nombre, email: d.email, celular: d.celular });

      if (d.email) {
        const mailObj = construirCorreoCita(d, cita.codigo);
        await enviarCorreo({
          para: d.email,
          asunto: mailObj.asunto,
          html: mailObj.html,
          nombre: d.nombre,
          tipo: 'citas'
        });
      }
      const notaEl = document.getElementById('crmCitaNota');
      if (notaEl) notaEl.value = '';
      ctx.onCitasActualizadas?.();
      Notificacion(d.email ? `Cita #${cita.codigo} enviada a ${d.email}.` : `Cita #${cita.codigo} guardada.`, 'success', 3000);
    } catch (err) {
      Notificacion('Error al enviar cita: ' + (err?.message || err), 'error', 3500);
    } finally {
      if (wiSpin) wiSpin(btn, false);
    }
  });

  filtersWrap?.querySelectorAll('.cl-filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      filtersWrap.querySelectorAll('.cl-filter-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      filtroActual = pill.getAttribute('data-filter') || 'todos';
      renderizarTabla();
    });
  });

  searchInput?.addEventListener('input', (e) => {
    busquedaActual = e.target.value;
    renderizarTabla();
  });

  // Registro Inline dentro de General
  const formRegTab = document.getElementById('clFormRegistrarTab');
  const boxSuccessReg = document.getElementById('regTabSuccessBox');
  document.getElementById('regBtnCerrarInline')?.addEventListener('click', () => toggleRegistrarPanel(false));

  formRegTab?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombre = document.getElementById('regTabNombre')?.value?.trim();
    const apellidos = document.getElementById('regTabApellidos')?.value?.trim() || '';
    const email = document.getElementById('regTabEmail')?.value?.trim();
    const celular = document.getElementById('regTabCelular')?.value?.trim();
    const usuarioCustom = document.getElementById('regTabUsuario')?.value?.trim();
    const idiomaPreferido = document.getElementById('regTabIdioma')?.value || 'es';
    const documentoTipo = document.getElementById('regTabDocTipo')?.value || 'DNI';
    const documento = document.getElementById('regTabDocNum')?.value?.trim() || '';
    const pais = document.getElementById('regTabPais')?.value?.trim() || 'Perú';
    const ciudad = document.getElementById('regTabCiudad')?.value?.trim() || '';
    const motivoConsulta = document.getElementById('regTabMotivo')?.value || 'Psicoterapia Individual (TCC)';
    const modalidad = document.getElementById('regTabModalidad')?.value || 'Virtual Vía Google Meet';
    const honorarioPEN = parseFloat(document.getElementById('regTabHonorario')?.value) || 0;
    const gustos = document.getElementById('regTabGustos')?.value?.trim() || '';

    if (!nombre || !email || !celular || celular.length < 6) {
      Notificacion('Completa nombre, correo válido y celular (mín. 6 dígitos).', 'warning', 3000);
      return;
    }

    const btn = document.getElementById('regTabBtnSubmit');
    if (wiSpin) wiSpin(btn, true, 'Registrando...');

    try {
      const existente = obtenerClientes().find((x) => x.email && x.email.toLowerCase() === email.toLowerCase());
      let uid = existente?.uid || null;
      const smileId = existente?.smileId || '';

      if (!uid) {
        const authRes = await crearUsuarioPacienteSilencioso(email, celular);
        uid = authRes.uid || `pac_${Date.now()}`;
      }

      const usuario = usuarioCustom || existente?.usuario || generarUsername(nombre, apellidos, email);

      const pacGuardado = await guardarCliente({
        uid,
        smileId,
        usuario,
        nombre,
        apellidos,
        email,
        celular,
        estado: existente ? existente.estado : 'sin-password',
        documentoTipo,
        documento,
        pais,
        ciudad,
        idiomaPreferido,
        motivoConsulta,
        modalidad,
        honorarioPEN,
        gustos
      });

      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://consultorioamerica.com';
      const tokenNuevo = generarTokenNuevo({
        u: pacGuardado.uid,
        sid: pacGuardado.smileId || '',
        usr: pacGuardado.usuario || '',
        n: pacGuardado.contacto,
        e: pacGuardado.email,
        c: pacGuardado.celular
      });
      const linkAcceso = `${origin}/login?nuevo=${tokenNuevo}`;
      ultimoPacienteRegistrado = { ...pacGuardado, linkActivacion: linkAcceso };

      document.getElementById('regResSmileId').textContent = pacGuardado.smileId || '-';
      document.getElementById('regResUsuario').textContent = `@${pacGuardado.usuario}`;
      document.getElementById('regResUid').textContent = pacGuardado.uid;
      document.getElementById('regResEmail').textContent = email;
      document.getElementById('regResLinkPreview').textContent = linkAcceso;
      if (boxSuccessReg) boxSuccessReg.style.display = 'flex';

      clienteSeleccionadoId = pacGuardado.uid;
      actualizarKpis();
      renderizarTabla();
      actualizarPreviewSiguienteSmileId();
      Notificacion(`Paciente ${nombre} (${pacGuardado.smileId}) registrado.`, 'success', 3000);
    } catch (err) {
      Notificacion('Error al crear usuario: ' + (err?.message || err), 'error', 3500);
    } finally {
      if (wiSpin) wiSpin(btn, false);
    }
  });

  document.getElementById('regBtnCopyAcceso')?.addEventListener('click', async () => {
    if (!ultimoPacienteRegistrado) return;
    const p = ultimoPacienteRegistrado;
    const link = p.linkActivacion || generarLinkPortal(p.uid, p.email);
    await navigator.clipboard?.writeText(`Activa tu Portal de Paciente aquí:\n${link}`).catch(() => {});
    Notificacion('Enlace de activación ?nuevo= copiado.', 'success', 2500);
  });

  document.getElementById('regBtnWsAcceso')?.addEventListener('click', () => {
    if (ultimoPacienteRegistrado) abrirWhatsAppCliente(ultimoPacienteRegistrado);
  });

  document.getElementById('regBtnIrProgramarCita')?.addEventListener('click', () => {
    if (ultimoPacienteRegistrado) ctx.abrirCitaConPaciente?.(ultimoPacienteRegistrado);
  });

  return {
    actualizarKpis,
    renderizarTabla,
    renderizarFichaCrm,
    toggleRegistrarPanel,
    actualizarPreviewSiguienteSmileId,
    seleccionarPacientePorId(id) { clienteSeleccionadoId = id; renderizarTabla(); },
    estaRegistrarAbierto() { return !regInlineWrap?.classList.contains('is-collapsed'); }
  };
}
