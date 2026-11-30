// src/feature/personal/modulos/clientes/clientes.js
// Controlador Unificado de Pacientes (5 Tabs · Cero Emojis · Colección única 'cliente')
// Soporta modo Con Registro (cliente/{uid}) y Sin Registro (cliente/invitados)

import { Notificacion, wiSpin, wiConfirmar, wiTip } from '@widev';
import { crearUsuarioPacienteSilencioso } from '@core/servicios/firebase.js';
import { enviarCorreo } from '../correo/dataCorreo.js';
import { generarPlantillaCita } from '../correo/plantillas/citas.js';
import { datosNegocio } from '@/negocio.js';
import {
  obtenerClientes,
  guardarCliente,
  eliminarCliente,
  calcularMetricasClientes,
  sincronizarClientesDesdeFirestore,
  guardarCitaEnCliente,
  cambiarEstadoCitaCliente,
  eliminarCitaCliente,
  obtenerCitasConsolidadasLocal,
  guardarCertificadoEnCliente,
  exportarCitasCSV,
  obtenerAjustesClientesLocal,
  guardarAjustesClientes,
  obtenerPlantillasClientesLocal,
  guardarPlantillasClientes,
  generarUsername,
  generarSiguienteCodigoCita,
  generarTokenNuevo
} from './dataClientes.js';

export function inicializarModuloClientes() {
  const panel = document.getElementById('panel-clientes');
  if (!panel || panel.dataset.clientesInit === 'true') return;
  panel.dataset.clientesInit = 'true';
  wiTip();

  let filtroActual = 'todos';
  let busquedaActual = '';
  let clienteSeleccionadoId = null;

  let filtroCitas = 'todas';
  let busquedaCitas = '';
  let modoDestinatarioCita = 'registrado'; // 'registrado' | 'invitado'
  let pacienteParaCita = null;
  let ultimoPacienteRegistrado = null;

  // ── 0. NAVEGACIÓN ENTRE 5 TABS + BOTÓN ACTUALIZAR ──
  const tabsBar = document.getElementById('clTabsBar');
  const tabPanels = {
    directorio: document.getElementById('clTabDirectorio'),
    citas: document.getElementById('clTabCitas'),
    certificados: document.getElementById('clTabCertificados'),
    registrar: document.getElementById('clTabRegistrar'),
    ajustes: document.getElementById('clTabAjustes')
  };

  function cambiarTabPrincipal(tabName) {
    tabsBar?.querySelectorAll('.cl-tab-btn').forEach(b => {
      b.classList.toggle('is-active', b.getAttribute('data-cl-tab') === tabName);
    });
    Object.entries(tabPanels).forEach(([k, el]) => {
      if (el) el.classList.toggle('is-active', k === tabName);
    });
    if (tabName === 'citas') renderizarTablaCitas();
    if (tabName === 'certificados') actualizarVistaPreviaCert();
    if (tabName === 'registrar') actualizarPreviewSiguienteSmileId();
    if (tabName === 'ajustes') cargarFormulariosAjustesYPlantillas();
  }

  tabsBar?.querySelectorAll('.cl-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => cambiarTabPrincipal(btn.getAttribute('data-cl-tab')));
  });

  const btnActualizar = document.getElementById('btnActualizarClientes');
  btnActualizar?.addEventListener('click', async () => {
    const icon = btnActualizar.querySelector('i');
    if (icon) icon.classList.add('fa-spin');
    btnActualizar.disabled = true;
    try {
      await sincronizarClientesDesdeFirestore(true);
      actualizarKpis();
      renderizarTabla();
      renderizarTablaCitas();
      actualizarPreviewSiguienteSmileId();
      cargarFormulariosAjustesYPlantillas();
      Notificacion('Datos actualizados desde la base en vivo.', 'success', 2200);
    } finally {
      if (icon) icon.classList.remove('fa-spin');
      btnActualizar.disabled = false;
    }
  });

  function generarLinkPortal(uid, email) {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://consultorioamerica.com';
    const params = new URLSearchParams();
    if (uid) params.set('uid', uid);
    if (email) params.set('email', email);
    return `${base}/login?${params.toString()}`;
  }

  function actualizarPreviewSiguienteSmileId() {
    const el = document.getElementById('regPreviewSmileId');
    if (!el) return;
    const nums = obtenerClientes()
      .map(c => parseInt(String(c.smileId || '0'), 10))
      .filter(n => !isNaN(n) && n >= 70000011);
    el.textContent = String(nums.length ? Math.max(...nums) + 1 : 70000011);
  }

  function setupBuscadorPaciente(inputId, listId, onSelect) {
    const inp = document.getElementById(inputId);
    const list = document.getElementById(listId);
    if (!inp || !list) return;

    function filtrarYMostrar(term) {
      const q = (term || '').toLowerCase().trim();
      const todos = obtenerClientes();
      const matches = q
        ? todos.filter(c =>
            `${c.nombre} ${c.apellidos || ''}`.toLowerCase().includes(q) ||
            (c.email || '').toLowerCase().includes(q) ||
            (c.smileId || '').includes(q) ||
            (c.celular || '').includes(q)
          )
        : todos.slice(0, 8);

      if (!matches.length) {
        list.innerHTML = `<div class="cl-ac-item"><span style="color:var(--tx2);">Sin coincidencias en el directorio</span></div>`;
      } else {
        list.innerHTML = matches.slice(0, 10).map(c => `
          <div class="cl-ac-item" data-uid="${c.uid}">
            <div class="cl-ac-item-meta">
              <strong>${c.nombre} ${c.apellidos || ''}</strong>
              <span>${c.email || 'Sin correo'} · ${c.celular || 'S/N'}</span>
            </div>
            <span class="cl-ac-smile">${c.smileId || c.uid.slice(0, 8)}</span>
          </div>
        `).join('');

        list.querySelectorAll('.cl-ac-item[data-uid]').forEach(item => {
          item.addEventListener('click', () => {
            const c = obtenerClientes().find(x => x.uid === item.getAttribute('data-uid'));
            if (c) onSelect(c);
            list.classList.remove('open');
          });
        });
      }
      list.classList.add('open');
    }

    inp.addEventListener('focus', () => filtrarYMostrar(inp.value));
    inp.addEventListener('input', (e) => filtrarYMostrar(e.target.value));
    document.addEventListener('click', (e) => {
      if (!e.target.closest(`#${inputId}`) && !e.target.closest(`#${listId}`)) {
        list.classList.remove('open');
      }
    });
  }

  // ════════════════════════════════════════════════════════════════════
  // TAB 1: DIRECTORIO PACIENTES
  // ════════════════════════════════════════════════════════════════════
  const kpiTotal = document.getElementById('clKpiTotal');
  const kpiMype = document.getElementById('clKpiMype');
  const kpiIndependientes = document.getElementById('clKpiIndependientes');
  const kpiFacturacion = document.getElementById('clKpiFacturacion');
  const filtersWrap = document.getElementById('clFiltersWrap');
  const searchInput = document.getElementById('clSearchInput');
  const tableBody = document.getElementById('clTableBody');

  function actualizarKpis() {
    const clientes = obtenerClientes();
    const metricas = calcularMetricasClientes(clientes);
    if (kpiTotal) kpiTotal.textContent = String(metricas.total);
    if (kpiMype) kpiMype.textContent = String(metricas.mype);
    if (kpiIndependientes) kpiIndependientes.textContent = String(metricas.independientes);
    if (kpiFacturacion) kpiFacturacion.textContent = `S/ ${metricas.facturacionMensual}`;
  }

  function getClientesFiltrados() {
    let res = obtenerClientes();
    if (filtroActual !== 'todos') {
      res = res.filter(c => (c.motivoConsulta || '').toLowerCase().includes(filtroActual) || c.categoria === filtroActual);
    }
    if (busquedaActual.trim()) {
      const q = busquedaActual.toLowerCase().trim();
      res = res.filter(c =>
        `${c.nombre} ${c.apellidos || ''}`.toLowerCase().includes(q) ||
        (c.smileId && c.smileId.includes(q)) ||
        (c.celular && c.celular.includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q))
      );
    }
    return res;
  }

  function renderizarTabla() {
    if (!tableBody) return;
    const filtrados = getClientesFiltrados();

    if (filtrados.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; padding:36px 16px; color:var(--tx2);">
            <i class="fa-solid fa-user-plus" style="font-size:26px; margin-bottom:8px; display:block; opacity:0.6;"></i>
            Aún no hay pacientes registrados. Ve al tab <strong>Registrar Paciente</strong> para crear el primero.
          </td>
        </tr>
      `;
      return;
    }

    if (!clienteSeleccionadoId || !filtrados.some(c => c.id === clienteSeleccionadoId)) {
      clienteSeleccionadoId = filtrados[0].id;
    }

    tableBody.innerHTML = filtrados.map(c => {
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
                <span class="cl-user-doc"><i class="fa-solid fa-id-badge" style="font-size:10px; color:var(--brand-primary,#267a57);"></i> ${c.smileId || c.uid.slice(0, 8)} · ${c.motivoConsulta}</span>
              </div>
            </div>
          </td>
          <td>
            <div style="font-weight:600; color:var(--brand-primary,#267a57); font-size:12px;">${c.celular || 'S/N'}</div>
            <div style="font-size:11px; color:var(--tx2);">${c.email || '-'}</div>
          </td>
          <td style="font-size:12px; color:var(--tx);">${c.modalidad}</td>
          <td style="text-align:center;">
            <span class="cl-status-tag ${c.estado === 'activo' ? 'al_dia' : 'pendiente'}">${c.estado}</span>
          </td>
          <td style="text-align:right; font-weight:700;">S/ ${honorario}</td>
          <td>
            <div class="cl-row-actions">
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

    const seleccionado = filtrados.find(c => c.id === clienteSeleccionadoId) || filtrados[0];
    if (seleccionado) renderizarFichaCrm(seleccionado);

    tableBody.querySelectorAll('.cl-row').forEach(row => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('.cl-action-btn')) return;
        const id = row.getAttribute('data-id');
        clienteSeleccionadoId = id;
        tableBody.querySelectorAll('.cl-row').forEach(r => r.classList.remove('selected'));
        row.classList.add('selected');
        const c = obtenerClientes().find(x => x.id === id);
        if (c) renderizarFichaCrm(c);
      });
    });

    tableBody.querySelectorAll('.cl-btn-row-ws').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = obtenerClientes().find(x => x.id === btn.getAttribute('data-id'));
        if (c) abrirWhatsAppCliente(c);
      });
    });

    tableBody.querySelectorAll('.cl-btn-row-del').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        const c = obtenerClientes().find(x => x.id === id);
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

  function renderizarFichaCrm(c) {
    if (!c) return;
    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const img = document.getElementById('clCrmAvatarImg');
    const ltr = document.getElementById('clCrmAvatarLetter');
    if (c.avatar && img && ltr) {
      img.src = c.avatar;
      img.style.display = 'block';
      ltr.style.display = 'none';
    }
    setTxt('clCrmNombre', `${c.nombre} ${c.apellidos || ''}`.trim());
    setTxt('clCrmDoc', `SmileID: ${c.smileId || '-'} · ${c.email || 'Sin correo'}`);
    setTxt('clCrmRegimen', c.modalidad || 'Virtual');
    setTxt('clCrmHonorario', `S/ ${(parseFloat(c.honorarioPEN) || 85).toFixed(2)}`);
    setTxt('clCrmServicio', c.motivoConsulta || '-');
    setTxt('clCrmDigitoRuc', `@${c.usuario || 'paciente'}`);
    const estEl = document.getElementById('clCrmEstadoFiscal');
    if (estEl) {
      estEl.textContent = c.estado || 'activo';
      estEl.className = `cl-status-tag ${c.estado === 'activo' ? 'al_dia' : 'pendiente'}`;
    }
    setTxt('clCrmFechaInicio', `${c.pais || 'Perú'} · ${c.fechaInicio || '-'}`);
    setTxt('clCrmDireccion', generarLinkPortal(c.uid, c.email));
    setTxt('clCrmContacto', `Celular: ${c.celular || '-'} · Clave inicial: ${c.celular || '-'}`);
    setTxt('clCrmObservaciones', c.gustos ? `Preferencias: ${c.gustos}` : 'Sin preferencias personalizadas aún.');
  }

  function abrirWhatsAppCliente(c) {
    const cel = (c.celular || '').replace(/\D/g, '');
    const link = generarLinkPortal(c.uid, c.email);
    const texto = `Hola ${c.nombre}, te saluda la Lic. Sofia Reynaga (Consultorio Psicológico América). Enlace de acceso a tu Portal de Paciente: ${link} (Correo: ${c.email}, Clave inicial: ${c.celular}).`;
    const url = cel ? `https://wa.me/51${cel}?text=${encodeURIComponent(texto)}` : `https://wa.me/?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank');
  }

  document.getElementById('btnCrmWs')?.addEventListener('click', () => {
    const c = obtenerClientes().find(x => x.id === clienteSeleccionadoId);
    if (c) abrirWhatsAppCliente(c);
  });

  document.getElementById('btnCrmCopyLink')?.addEventListener('click', async () => {
    const c = obtenerClientes().find(x => x.id === clienteSeleccionadoId);
    if (!c) return;
    const link = generarLinkPortal(c.uid, c.email);
    await navigator.clipboard?.writeText(`Portal: ${link}\nCorreo: ${c.email}\nClave inicial: ${c.celular}`).catch(() => {});
    Notificacion('Link dinámico UID y credenciales copiados.', 'success', 2500);
  });

  document.getElementById('btnCrmAgendarRapido')?.addEventListener('click', () => {
    const c = obtenerClientes().find(x => x.id === clienteSeleccionadoId);
    if (!c) return;
    setModoDestinatario('registrado');
    seleccionarPacienteParaCita(c);
    cambiarTabPrincipal('citas');
  });

  document.getElementById('btnCrmCertRapido')?.addEventListener('click', () => {
    const c = obtenerClientes().find(x => x.id === clienteSeleccionadoId);
    if (!c) return;
    autocompletarCertificadoConPaciente(c);
    cambiarTabPrincipal('certificados');
  });

  document.getElementById('btnCrmSunat')?.addEventListener('click', () => {
    const c = obtenerClientes().find(x => x.id === clienteSeleccionadoId);
    if (!c) return;
    document.querySelector('[data-seccion="sunat"]')?.click();
    setTimeout(() => {
      const inpRuc = document.getElementById('snInputDoc');
      const inpRazon = document.getElementById('snInputNombre');
      if (inpRuc) inpRuc.value = c.documento || '';
      if (inpRazon) inpRazon.value = c.nombre || '';
    }, 300);
  });

  filtersWrap?.querySelectorAll('.cl-filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      filtersWrap.querySelectorAll('.cl-filter-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      filtroActual = pill.getAttribute('data-filter') || 'todos';
      renderizarTabla();
    });
  });

  searchInput?.addEventListener('input', (e) => {
    busquedaActual = e.target.value;
    renderizarTabla();
  });

  // ════════════════════════════════════════════════════════════════════
  // TAB 2: CITAS PRO (CON REGISTRO | SIN REGISTRO + VISTA PREVIA CORREO)
  // ════════════════════════════════════════════════════════════════════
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
    document.getElementById('ctSelMeta').textContent = `${c.email || 'Sin correo'} · Cel: ${c.celular || 'S/N'}`;

    const selServ = document.getElementById('ctProServicio');
    const selMod = document.getElementById('ctProModalidad');
    const inpMonto = document.getElementById('ctProMonto');
    if (selServ && c.motivoConsulta) selServ.value = c.motivoConsulta;
    if (selMod && c.modalidad) selMod.value = c.modalidad;
    if (inpMonto && c.honorarioPEN) inpMonto.value = Number(c.honorarioPEN).toFixed(2);
  }

  document.getElementById('ctBtnCambiarPac')?.addEventListener('click', () => {
    pacienteParaCita = null;
    const acWrap = document.getElementById('ctAcWrap');
    const chip = document.getElementById('ctSelectedChip');
    if (chip) chip.style.display = 'none';
    if (acWrap) acWrap.style.display = 'block';
    document.getElementById('ctPacienteSearch')?.focus();
  });

  document.getElementById('ctBtnIrNuevoPaciente')?.addEventListener('click', () => cambiarTabPrincipal('registrar'));
  setupBuscadorPaciente('ctPacienteSearch', 'ctAcList', seleccionarPacienteParaCita);

  function obtenerDatosFormularioCita() {
    const plantillas = obtenerPlantillasClientesLocal();
    const servicio = document.getElementById('ctProServicio')?.value || 'Psicoterapia Individual (TCC)';
    const rawMonto = document.getElementById('ctProMonto')?.value?.trim() || '';
    const montoNum = parseFloat(rawMonto);
    const honorarioPEN = rawMonto !== '' && !isNaN(montoNum) && montoNum > 0 ? montoNum : 0;
    const fecha = document.getElementById('ctProFecha')?.value || '';
    const hora = document.getElementById('ctProHora')?.value || '19:30';
    const modalidad = document.getElementById('ctProModalidad')?.value || 'Virtual Vía Google Meet';
    const enlaceMeet = document.getElementById('ctProMeet')?.value?.trim() || '';
    const notas = document.getElementById('ctProNota')?.value?.trim() || '';

    const codigoProximo = generarSiguienteCodigoCita();
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://consultorioamerica.com';

    if (modoDestinatarioCita === 'invitado') {
      const nombre = document.getElementById('ctInvNombre')?.value?.trim() || '';
      const email = document.getElementById('ctInvEmail')?.value?.trim() || '';
      const celular = document.getElementById('ctInvCelular')?.value?.trim() || '';
      const customLink = document.getElementById('ctInvLink')?.value?.trim() || '';
      const tokenNuevo = generarTokenNuevo({
        n: nombre, e: email, c: celular, cod: codigoProximo,
        f: fecha, h: hora, s: servicio, mod: modalidad, meet: enlaceMeet
      });
      const linkFinal = customLink || `${origin}/login?nuevo=${tokenNuevo}`;
      return {
        esInvitado: true,
        codigo: codigoProximo,
        targetDoc: 'invitados',
        nombre,
        email,
        celular,
        linkPortal: linkFinal,
        claveTemporal: '',
        servicio,
        honorarioPEN,
        fecha,
        hora,
        modalidad,
        enlaceMeet,
        notas,
        plantillas
      };
    }

    const p = pacienteParaCita;
    const tokenPac = p ? generarTokenNuevo({
      u: p.uid, n: `${p.nombre} ${p.apellidos || ''}`.trim(), e: p.email, c: p.celular,
      cod: codigoProximo, f: fecha, h: hora, s: servicio, mod: modalidad, meet: enlaceMeet
    }) : '';
    return {
      esInvitado: false,
      codigo: codigoProximo,
      targetDoc: p?.uid || '',
      nombre: p ? `${p.nombre} ${p.apellidos || ''}`.trim() : '',
      email: p?.email || '',
      celular: p?.celular || '',
      linkPortal: p ? (p.estado === 'sin-password' ? `${origin}/login?nuevo=${tokenPac}` : generarLinkPortal(p.uid, p.email)) : '',
      claveTemporal: p?.estado === 'sin-password' ? (p?.celular || '') : '',
      servicio,
      honorarioPEN,
      fecha,
      hora,
      modalidad,
      enlaceMeet,
      notas,
      plantillas
    };
  }

  // Botón Vista Previa del Correo
  const mailModal = document.getElementById('ctMailPreviewModal');
  document.getElementById('ctBtnPreviewMail')?.addEventListener('click', () => {
    const d = obtenerDatosFormularioCita();
    const res = generarPlantillaCita({
      cliente: d.nombre || 'Paciente de Prueba',
      citaId: d.codigo || '200101',
      servicio: d.servicio,
      fechaHora: `${d.fecha} · ${d.hora}`,
      modalidad: d.modalidad,
      enlaceMeet: d.enlaceMeet,
      linkPortal: d.linkPortal,
      emailPaciente: d.email,
      claveTemporal: d.claveTemporal,
      precio: d.honorarioPEN > 0 ? d.honorarioPEN.toFixed(2) : '',
      mensajeMarkdown: d.notas,
      plantillaPersonalizada: d.plantillas,
      negocio: datosNegocio
    });
    const htmlFinal = typeof res === 'string' ? res : (res?.html || '');
    const asuntoFinal = res?.asunto || `Confirmación de Cita (${d.fecha} · ${d.hora})`;
    document.getElementById('ctMailModalAsunto').textContent = `Asunto: ${asuntoFinal}`;
    const bodyEl = document.getElementById('ctMailModalBody');
    if (bodyEl) {
      bodyEl.innerHTML = '<iframe class="cl-mail-modal-iframe" title="Vista previa del correo"></iframe>';
      const iframe = bodyEl.querySelector('iframe');
      if (iframe) iframe.srcdoc = htmlFinal;
    }
    mailModal?.classList.add('open');
  });

  document.getElementById('ctBtnCerrarMailModal')?.addEventListener('click', () => mailModal?.classList.remove('open'));
  mailModal?.addEventListener('click', (e) => {
    if (e.target === mailModal) mailModal.classList.remove('open');
  });

  const formPro = document.getElementById('ctFormProgramarPro');
  formPro?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = obtenerDatosFormularioCita();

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
    const spin = wiSpin ? wiSpin(btn) : null;
    if (btn) btn.disabled = true;

    try {
      const cita = await guardarCitaEnCliente(d.targetDoc, {
        tipoRegistro: d.esInvitado ? 'invitado' : 'registrado',
        servicio: d.servicio,
        honorarioPEN: d.honorarioPEN,
        fecha: d.fecha,
        hora: d.hora,
        modalidad: d.modalidad,
        enlaceMeet: d.enlaceMeet,
        notas: d.notas,
        estado: 'confirmada',
        pacienteNombre: d.nombre,
        pacienteEmail: d.email,
        pacienteCelular: d.celular
      }, { nombre: d.nombre, email: d.email, celular: d.celular });

      let correoError = '';
      if (d.email) {
        const mailObj = generarPlantillaCita({
          cliente: d.nombre,
          citaId: cita.codigo,
          servicio: d.servicio,
          fechaHora: `${d.fecha} · ${d.hora}`,
          modalidad: d.modalidad,
          enlaceMeet: d.enlaceMeet,
          linkPortal: d.linkPortal,
          emailPaciente: d.email,
          claveTemporal: d.claveTemporal,
          precio: d.honorarioPEN > 0 ? d.honorarioPEN.toFixed(2) : '',
          mensajeMarkdown: d.notas,
          plantillaPersonalizada: d.plantillas,
          negocio: datosNegocio
        });
        try {
          await enviarCorreo({
            para: d.email,
            asunto: mailObj.asunto,
            html: mailObj.html,
            nombre: d.nombre,
            tipo: 'citas'
          });
        } catch (mailErr) {
          correoError = mailErr?.message || 'Error al enviar correo';
        }
      }

      document.getElementById('ctProNota').value = '';
      const montoInp = document.getElementById('ctProMonto');
      if (montoInp) montoInp.value = '';
      if (d.esInvitado) {
        document.getElementById('ctInvNombre').value = '';
        document.getElementById('ctInvEmail').value = '';
        document.getElementById('ctInvCelular').value = '';
        const invLinkEl = document.getElementById('ctInvLink');
        if (invLinkEl) invLinkEl.value = '';
      }
      renderizarTablaCitas();
      if (correoError) {
        Notificacion(`Cita #${cita.codigo} guardada, pero falló el correo: ${correoError}`, 'warning', 4500);
      } else {
        Notificacion(
          d.email
            ? `Cita #${cita.codigo} guardada y confirmación enviada por correo.`
            : `Cita #${cita.codigo} guardada.`,
          'success',
          3200
        );
      }
    } catch (err) {
      Notificacion('Error al programar cita: ' + (err?.message || err), 'error', 3500);
    } finally {
      if (spin) spin.stop();
      if (btn) btn.disabled = false;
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
      .replace(/\{meet\}/g, d.enlaceMeet ? ` Enlace de sala: ${d.enlaceMeet}` : '')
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
          <div style="font-weight:600; color:var(--prim);">${c.servicio || 'Sesión'}</div>
          <div style="font-size:0.78rem; color:var(--tx2);">${c.modalidad || 'Virtual'} ${c.enlaceMeet ? `· <a href="${c.enlaceMeet}" target="_blank" style="color:#2563eb;">Meet</a>` : ''}</div>
        </td>
        <td><span class="ct-badge-status ${c.estado || 'pendiente'}">${c.estado || 'pendiente'}</span></td>
        <td style="font-weight:700;">${Number(c.honorarioPEN) > 0 ? `S/ ${Number(c.honorarioPEN).toFixed(2)}` : '<span style="color:var(--tx2);font-weight:500;">Por WhatsApp</span>'}</td>
        <td>
          <div class="ct-row-actions">
            ${c.estado === 'pendiente' ? `<button type="button" class="ct-btn-action ct-act-confirmar" title="Confirmar y Enviar Correo"><i class="fa-solid fa-check"></i></button>` : ''}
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
          const mailObj = generarPlantillaCita({
            cliente: cita.pacienteNombre,
            citaId: cita.codigo,
            servicio: cita.servicio,
            fechaHora: `${cita.fecha} · ${cita.hora}`,
            modalidad: cita.modalidad,
            enlaceMeet: cita.enlaceMeet,
            linkPortal: esInv ? '' : generarLinkPortal(uid, cita.pacienteEmail),
            emailPaciente: cita.pacienteEmail,
            claveTemporal: esInv ? '' : cita.pacienteCelular,
            precio: montoCita > 0 ? montoCita.toFixed(2) : '',
            plantillaPersonalizada: obtenerPlantillasClientesLocal()
          });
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

    ctTableBody.querySelectorAll('.ct-act-ws').forEach(btn => {
      btn.addEventListener('click', () => {
        const tr = btn.closest('tr');
        const item = obtenerCitasConsolidadasLocal().find(x => (x.userId || x.uid) === tr?.dataset.uid && x.id === tr?.dataset.cid);
        if (!item) return;
        const cel = (item.pacienteCelular || '').replace(/\D/g, '');
        const txt = `Hola ${item.pacienteNombre}, confirmamos tu cita (${item.fecha} ${item.hora}).${item.enlaceMeet ? ' Link Meet: ' + item.enlaceMeet : ''}`;
        window.open(cel ? `https://wa.me/51${cel}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
      });
    });

    ctTableBody.querySelectorAll('.ct-act-cert').forEach(btn => {
      btn.addEventListener('click', () => {
        const tr = btn.closest('tr');
        const pac = obtenerClientes().find(x => x.uid === tr?.dataset.uid);
        if (pac) autocompletarCertificadoConPaciente(pac);
        else {
          const item = obtenerCitasConsolidadasLocal().find(x => (x.userId || x.uid) === tr?.dataset.uid && x.id === tr?.dataset.cid);
          if (item) document.getElementById('cePacienteNombre').value = item.pacienteNombre || '';
        }
        cambiarTabPrincipal('certificados');
      });
    });

    ctTableBody.querySelectorAll('.ct-act-del').forEach(btn => {
      btn.addEventListener('click', async () => {
        const tr = btn.closest('tr');
        const conf = await wiConfirmar('¿Eliminar esta cita del historial?', { titulo: 'Eliminar Cita', tipo: 'danger' });
        if (conf) {
          await eliminarCitaCliente(tr?.dataset.uid, tr?.dataset.cid);
          renderizarTablaCitas();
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

  // ════════════════════════════════════════════════════════════════════
  // TAB 3: CERTIFICADOS CLÍNICOS
  // ════════════════════════════════════════════════════════════════════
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

  function autocompletarCertificadoConPaciente(c) {
    if (!c) return;
    clienteSeleccionadoId = c.uid;
    if (inpCertNom) inpCertNom.value = `${c.nombre} ${c.apellidos || ''}`.trim();
    if (selCertDocTipo && c.documentoTipo) selCertDocTipo.value = c.documentoTipo;
    if (inpCertDocNum && c.documento) inpCertDocNum.value = c.documento;
    if (inpCertCiudad) inpCertCiudad.value = [c.ciudad, c.pais].filter(Boolean).join(', ') || 'Lima, Perú';
    if (selCertIdioma && c.idiomaPreferido) selCertIdioma.value = c.idiomaPreferido;
    const searchEl = document.getElementById('cePacienteSearch');
    if (searchEl) searchEl.value = `${c.nombre} (${c.smileId || ''})`;
    actualizarVistaPreviaCert();
  }

  setupBuscadorPaciente('cePacienteSearch', 'ceAcList', autocompletarCertificadoConPaciente);

  function actualizarVistaPreviaCert() {
    const esEn = selCertIdioma?.value === 'en';
    const esMascota = selCertTipo?.value === 'apoyo_emocional_mascota';
    if (wrapMascota) wrapMascota.style.display = esMascota ? 'block' : 'none';

    const pacNom = inpCertNom?.value?.trim() || (esEn ? '[Patient Full Name]' : '[Nombre Completo del Paciente]');
    const pacDoc = `${selCertDocTipo?.value || 'DNI'} ${inpCertDocNum?.value?.trim() || '-------'}`;
    const diag = inpDiag?.value?.trim() || (esEn ? 'F41.1 Generalized Anxiety Disorder' : 'F41.1 Trastorno de Ansiedad Generalizada');
    const fund = txtFundam?.value?.trim() || (
      esEn
        ? 'The patient exhibits clinical indicators of anxiety and stress dysregulation. The companionship of their emotional support animal is therapeutically essential.'
        : 'El/la paciente presenta sintomatología vinculada a episodios de ansiedad y desregulación emocional, siendo fundamental la compañía de su ejemplar de apoyo emocional.'
    );

    const prevTitulo = document.getElementById('cePrevTitulo');
    const prevBody = document.getElementById('cePrevBody');
    const prevMascBox = document.getElementById('cePrevMascotaBox');
    const prevMascTxt = document.getElementById('cePrevMascotaTexto');

    if (prevTitulo) {
      prevTitulo.textContent = esMascota
        ? (esEn ? 'Emotional Support Animal (ESA) Clinical Certificate' : 'Certificado Clínico de Animal de Apoyo Emocional (ESA)')
        : (esEn ? 'Clinical Psychological Aptitude Certificate' : 'Certificado de Aptitud Psicológica y Salud Mental');
    }

    if (prevBody) {
      prevBody.innerHTML = `
        <p>${esEn
          ? `I, <strong>Lic. Sofia Reynaga Pachas</strong> (C.Ps.P. 49425), hereby certify that <strong>${pacNom}</strong> (${pacDoc}) is under active psychological evaluation.`
          : `La que suscribe, <strong>Lic. Sofia Reynaga Pachas</strong> (C.Ps.P. 49425), certifica que <strong>${pacNom}</strong> (${pacDoc}) se encuentra bajo acompañamiento psicológico.`
        }</p>
        <p><strong>${esEn ? 'Diagnosis:' : 'Diagnóstico Clínico:'}</strong> ${diag}</p>
        <p>${fund}</p>
      `;
    }

    if (prevMascBox && prevMascTxt) {
      if (esMascota) {
        prevMascBox.style.display = 'block';
        prevMascTxt.innerHTML = `<strong>${esEn ? 'Support Animal:' : 'Ejemplar de Apoyo:'}</strong> ${inpMascotaNom?.value || '[Nombre]'} · ${selMascotaEsp?.value || 'Canino'} · ${inpMascotaRaza?.value || '[Raza]'} (${inpMascotaEdad?.value || '-'})`;
      } else {
        prevMascBox.style.display = 'none';
      }
    }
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

    await guardarCertificadoEnCliente(clienteSeleccionadoId || 'invitados', {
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

  // ════════════════════════════════════════════════════════════════════
  // TAB 4: REGISTRAR PACIENTE (smiles: usuario, iniciales, estado: sin-password)
  // ════════════════════════════════════════════════════════════════════
  const formRegTab = document.getElementById('clFormRegistrarTab');
  const boxSuccessReg = document.getElementById('regTabSuccessBox');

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
    const honorarioPEN = parseFloat(document.getElementById('regTabHonorario')?.value) || 85;
    const gustos = document.getElementById('regTabGustos')?.value?.trim() || '';

    if (!nombre || !email || !celular || celular.length < 6) {
      Notificacion('Completa nombre, correo válido y celular (mín. 6 dígitos).', 'warning', 3000);
      return;
    }

    const btn = document.getElementById('regTabBtnSubmit');
    const spin = wiSpin ? wiSpin(btn) : null;
    if (btn) btn.disabled = true;

    try {
      const existente = obtenerClientes().find(x => x.email && x.email.toLowerCase() === email.toLowerCase());
      let uid = existente?.uid || null;
      let smileId = existente?.smileId || '';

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

      const linkAcceso = generarLinkPortal(pacGuardado.uid, pacGuardado.email);
      ultimoPacienteRegistrado = pacGuardado;

      document.getElementById('regResSmileId').textContent = pacGuardado.smileId || '-';
      document.getElementById('regResUsuario').textContent = `@${pacGuardado.usuario}`;
      document.getElementById('regResUid').textContent = pacGuardado.uid;
      document.getElementById('regResEmail').textContent = email;
      document.getElementById('regResPass').textContent = celular;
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
      if (spin) spin.stop();
      if (btn) btn.disabled = false;
    }
  });

  document.getElementById('regBtnCopyAcceso')?.addEventListener('click', async () => {
    if (!ultimoPacienteRegistrado) return;
    const p = ultimoPacienteRegistrado;
    const link = generarLinkPortal(p.uid, p.email);
    await navigator.clipboard?.writeText(`Portal: ${link}\nCorreo: ${p.email}\nClave inicial: ${p.celular}`).catch(() => {});
    Notificacion('Link dinámico UID y credenciales copiados.', 'success', 2500);
  });

  document.getElementById('regBtnWsAcceso')?.addEventListener('click', () => {
    if (ultimoPacienteRegistrado) abrirWhatsAppCliente(ultimoPacienteRegistrado);
  });

  document.getElementById('regBtnIrProgramarCita')?.addEventListener('click', () => {
    if (!ultimoPacienteRegistrado) return;
    setModoDestinatario('registrado');
    seleccionarPacienteParaCita(ultimoPacienteRegistrado);
    cambiarTabPrincipal('citas');
  });

  // ════════════════════════════════════════════════════════════════════
  // TAB 5: AJUSTES & PLANTILLAS (cliente/ajustes y cliente/plantillas)
  // ════════════════════════════════════════════════════════════════════
  function cargarFormulariosAjustesYPlantillas() {
    const aj = obtenerAjustesClientesLocal();
    const pl = obtenerPlantillasClientesLocal();
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };

    setVal('ajTarifaDefecto', Number(aj.tarifaDefecto || 85).toFixed(2));
    setVal('ajDuracionMin', aj.duracionMin || 50);
    setVal('ajHoraDefecto', aj.horaDefecto || '19:30');
    setVal('ajModalidadDefecto', aj.modalidadDefecto || 'Virtual Vía Google Meet');
    setVal('ajMeetBase', aj.meetBase || '');

    setVal('plCorreoAsunto', pl.correoAsunto || '');
    setVal('plCorreoSaludo', pl.correoSaludo || '');
    setVal('plCorreoRecordatorio', pl.correoRecordatorio || '');
    setVal('plWhatsappCita', pl.whatsappCita || '');

    // Aplicar valores por defecto en el compositor de Tab Citas si están vacíos
    const ctMonto = document.getElementById('ctProMonto');
    const ctHora = document.getElementById('ctProHora');
    const ctMod = document.getElementById('ctProModalidad');
    const ctMeet = document.getElementById('ctProMeet');
    if (ctMonto && !ctMonto.dataset.edited) ctMonto.value = Number(aj.tarifaDefecto || 85).toFixed(2);
    if (ctHora && !ctHora.dataset.edited) ctHora.value = aj.horaDefecto || '19:30';
    if (ctMod && aj.modalidadDefecto) ctMod.value = aj.modalidadDefecto;
    if (ctMeet && aj.meetBase && !ctMeet.value) ctMeet.value = aj.meetBase;
  }

  document.getElementById('clFormAjustesDoc')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('ajBtnGuardar');
    const spin = wiSpin ? wiSpin(btn) : null;
    if (btn) btn.disabled = true;
    try {
      await guardarAjustesClientes({
        tarifaDefecto: parseFloat(document.getElementById('ajTarifaDefecto')?.value) || 85,
        duracionMin: parseInt(document.getElementById('ajDuracionMin')?.value, 10) || 50,
        horaDefecto: document.getElementById('ajHoraDefecto')?.value || '19:30',
        modalidadDefecto: document.getElementById('ajModalidadDefecto')?.value || 'Virtual Vía Google Meet',
        meetBase: document.getElementById('ajMeetBase')?.value?.trim() || ''
      });
      Notificacion('Ajustes guardados en cliente/ajustes.', 'success', 2500);
    } finally {
      if (spin) spin.stop();
      if (btn) btn.disabled = false;
    }
  });

  document.getElementById('clFormPlantillasDoc')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('plBtnGuardar');
    const spin = wiSpin ? wiSpin(btn) : null;
    if (btn) btn.disabled = true;
    try {
      await guardarPlantillasClientes({
        correoAsunto: document.getElementById('plCorreoAsunto')?.value?.trim() || '',
        correoSaludo: document.getElementById('plCorreoSaludo')?.value?.trim() || '',
        correoRecordatorio: document.getElementById('plCorreoRecordatorio')?.value?.trim() || '',
        whatsappCita: document.getElementById('plWhatsappCita')?.value?.trim() || ''
      });
      Notificacion('Plantillas guardadas en cliente/plantillas.', 'success', 2500);
    } finally {
      if (spin) spin.stop();
      if (btn) btn.disabled = false;
    }
  });

  // ── INICIALIZACIÓN ──
  actualizarKpis();
  renderizarTabla();
  renderizarTablaCitas();
  actualizarVistaPreviaCert();
  actualizarPreviewSiguienteSmileId();
  cargarFormulariosAjustesYPlantillas();

  sincronizarClientesDesdeFirestore().then(() => {
    actualizarKpis();
    renderizarTabla();
    renderizarTablaCitas();
    actualizarPreviewSiguienteSmileId();
    cargarFormulariosAjustesYPlantillas();
  });
}
