import { linkweb } from '@wii';
import { formatearHorarioLocal } from '@widev/fecha.js';
import { enviarCorreo } from '../../correo/enviar.js';
import { wicopy } from '@widev/copy.js';
// src/feature/personal/modulos/clientes/tabs/general/general.js
// Controlador del Tab General: Directorio CRM + Registro Inline + Enviar Cita Rápida
import { Notificacion } from '@widev/mensajes.js';
import { wiModal } from '@widev/modales.js';
import { wiSpin } from '@widev/spin.js';
import { wiConfirmar } from '@widev/confirmar.js';
import { crearUsuarioPacienteSilencioso } from '@core/servicios/firebase.js';
import {
  obtenerClientes,
  guardarCliente,
  eliminarCliente,
  calcularMetricasClientes,
  tarifaCliente,
  guardarCitaEnCliente,
  obtenerCitasConsolidadasLocal,
  obtenerAjustesClientesLocal,
  generarUsername,
  generarSiguienteCodigoCita,
  generarTokenNuevo
} from '../../dataClientes.js';
import {
  generarLinkPortal,
  abrirWhatsAppCliente,
  enlazarModalidadCita,
  leerDestinoCita,
  prepararCorreoCita,
  enviarCitaPorCorreo,
  abrirModalPreviewCorreo,
  correoGracias,
  paraHtml,
  urlAgendar,
  mensajeAgendar
} from '../shared.js';

export function initGeneral(ctx = {}) {
  const filtro = document.getElementById('clFiltro');
  let pagina = 1;
  const porPagina = 10;
  let clienteSeleccionadoId = null;
  let accion = 'recordatorio';
  let ultimoPacienteRegistrado = null;

  const regInlineWrap = document.getElementById('clTabRegistrar');
  const kpiTotal = document.getElementById('clKpiTotal');
  const kpiMype = document.getElementById('clKpiMype');
  const kpiIndependientes = document.getElementById('clKpiIndependientes');
  const kpiFacturacion = document.getElementById('clKpiFacturacion');
  const el = id => document.getElementById(id);
  const campo = nombre => el('crmRec' + nombre);
  const valor = nombre => campo(nombre).value.trim();
  const form = el('crmFormRecordatorio');
  const tableBody = el('clTableBody');
  const searchInput = el('clSearchInput');
  const paginacion = el('clPaginacion');
  const actualizarModalidad = enlazarModalidadCita(campo('Modalidad'), campo('Meet'), campo('Direccion'));
  const compartir = campo('Compartir');
  const mensaje = campo('Mensaje');
  const tabs = el('clCrmTabs').querySelectorAll('button');
  const titulos = { recordatorio: 'Recordatorio de cita', confirmar: 'Confirmación de cita', agradecer: 'Gracias por tu visita' };
  let enlace = '';
  let citaCargada;
  campo('Copiar').onclick = e => wicopy(mensaje, e.currentTarget);
  el('crmCopiarEnlace').onclick = e => wicopy(enlace, e.currentTarget);

  function mostrarAccion(tipo) {
    accion = tipo;
    for (const btn of tabs) btn.setAttribute('aria-pressed', String(btn.dataset.crmTab === tipo));
    form.hidden = tipo === 'agregar';
    regInlineWrap.classList.toggle('is-collapsed', !form.hidden);
    if (form.hidden) return actualizarPreviewSiguienteSmileId();
    const gracias = tipo === 'agradecer';
    el('crmAccion').textContent = titulos[tipo];
    el('crmHorario').disabled = el('crmHorario').hidden = gracias;
    el('crmTemaGrupo').hidden = gracias;
    el('crmAsuntoGrupo').classList.toggle('cl-crm-full', gracias);
    el('crmGraciasInfo').hidden = !gracias;
    el('crmServicioGrupo').hidden = el('crmMontoGrupo').hidden = tipo !== 'confirmar';
    campo('Monto').disabled = tipo !== 'confirmar';
    campo('Email').required = gracias;
    el('crmEmailLabel').textContent = gracias ? 'Correo *' : 'Correo (opcional)';
    campo('Asunto').placeholder = titulos[tipo];
    campo('Nota').placeholder = gracias ? 'Escribe un mensaje personal…' : 'Ej. Te esperamos 5 minutos antes de tu sesión…';
    actualizarBoton();
  }

  function actualizarBoton() {
    el('crmEnviarLabel').textContent = accion === 'agradecer' ? 'Enviar agradecimiento' :
      !valor('Email') ? 'Guardar y compartir' : accion === 'confirmar' ? 'Enviar confirmación' : 'Enviar recordatorio';
  }

  for (const btn of tabs) btn.onclick = () => {
    if (accion !== btn.dataset.crmTab) {
      campo('Nota').value = campo('Asunto').value = '';
      mostrarAccion(btn.dataset.crmTab);
    }
  };
  function toggleRegistrarPanel(abrir = true) {
    mostrarAccion(abrir ? 'agregar' : 'recordatorio');
  }

  function citaDelFormulario() {
    const cliente = obtenerClientes().find(c => c.id === clienteSeleccionadoId);
    const email = valor('Email');
    const nombre = valor('Nombre');
    const targetDoc = cliente?.uid || null;
    const fecha = valor('Fecha');
    const hora = valor('Hora');
    const existente = obtenerCitasConsolidadasLocal().find(c =>
      c.fecha === fecha && c.hora === hora && ['pendiente', 'confirmada'].includes(c.estado) &&
      (cliente ? (c.userId || c.uid) === targetDoc : (c.pacienteNombre?.toLowerCase() === nombre.toLowerCase() &&
        (!c.pacienteEmail || c.pacienteEmail.toLowerCase() === email.toLowerCase()))));
    return { cliente, email, nombre, targetDoc, fecha, hora, existente };
  }

  function autocompletarCita(reiniciar = false) {
    const { cliente, existente } = citaDelFormulario();
    if (!reiniciar && existente?.id === citaCargada) return;
    if (reiniciar || citaCargada || existente) campo('Tema').value = existente?.tema || '';
    citaCargada = existente?.id;
    actualizarModalidad(existente || { modalidad: cliente?.modalidad || obtenerAjustesClientesLocal().modalidadDefecto });
  }

  function actualizarPreviewSiguienteSmileId() {
    const el = document.getElementById('regPreviewSmileId');
    if (!el) return;
    const nums = obtenerClientes()
      .map((c) => parseInt(String(c.smileId || '0'), 10))
      .filter((n) => !isNaN(n) && n >= 70000011);
    el.textContent = String(nums.length ? Math.max(...nums) + 1 : 70000011);
  }

  function actualizarKpis() {
    const metricas = calcularMetricasClientes(obtenerClientes());
    const badge = document.getElementById('navBadge_clientes');
    if (badge) badge.textContent = String(metricas.total);
    if (kpiTotal) kpiTotal.textContent = String(metricas.total);
    if (kpiMype) kpiMype.textContent = String(metricas.mype);
    if (kpiIndependientes) kpiIndependientes.textContent = String(metricas.independientes);
    if (kpiFacturacion) kpiFacturacion.textContent = `S/ ${metricas.facturacionMensual}`;
  }

  function getClientesFiltrados() {
    const filtroActual = filtro.value;
    let res = obtenerClientes();
    if (filtroActual !== 'todos') {
      res = res.filter((c) => (c.motivoConsulta || '').toLowerCase().includes(filtroActual) || c.categoria === filtroActual);
    }
    const q = searchInput.value.trim().toLowerCase();
    if (q) {
      res = res.filter((c) =>
        `${c.nombre} ${c.apellidos || ''}`.toLowerCase().includes(q) ||
        (c.smileId && c.smileId.includes(q)) ||
        (c.celular && c.celular.includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q))
      );
    }
    return res;
  }

  function seleccionar(c) {
    clienteSeleccionadoId = c?.id || null;
    if (accion === 'agregar') mostrarAccion('recordatorio');
    form.reset();
    delete form.dataset.tokenConfirmacion;
    campo('Nombre').value = c ? [c.nombre, c.apellidos].filter(Boolean).join(' ') : '';
    campo('Email').value = c?.email || '';
    campo('Servicio').value = '';
    campo('Monto').value = c ? tarifaCliente(c) : '';
    tableBody.querySelectorAll('.cl-row').forEach(r => r.classList.toggle('selected', r.dataset.id === clienteSeleccionadoId));
    autocompletarCita(true);
    actualizarBoton();
    if (c && matchMedia('(max-width: 992px)').matches) el('clCrmTabs').scrollIntoView({ block: 'center' });
  }

  function paginar(lista) {
    const total = lista.length;
    const ultima = Math.ceil(total / porPagina);
    paginacion.hidden = ultima <= 1;
    pagina = Math.min(pagina, ultima || 1);
    if (paginacion.hidden) return lista;

    const inicio = (pagina - 1) * porPagina;
    const boton = (n, texto, etiqueta) =>
      `<button type="button" data-pagina="${n}" aria-label="${etiqueta}" ${n === pagina ? 'disabled' : ''}>${texto}</button>`;
    const numeros = [...new Set([1, pagina - 1, pagina, pagina + 1, ultima])].filter(n => n >= 1 && n <= ultima);
    paginacion.innerHTML = `
      <span aria-live="polite">${inicio + 1}–${Math.min(inicio + porPagina, total)} de ${total} pacientes</span>
      <div>
        ${boton(1, '«', 'Primera página')}
        ${boton(Math.max(1, pagina - 1), '‹', 'Anterior')}
        ${numeros.map((n, i) => (n - numeros[i - 1] > 1 ? '…' : '') +
          (n === pagina ? `<strong tabindex="-1" aria-current="page">${n}</strong>` : boton(n, n, 'Página ' + n))).join('')}
        ${boton(Math.min(ultima, pagina + 1), '›', 'Siguiente')}
        ${boton(ultima, '»', 'Última página')}
      </div>`;
    return lista.slice(inicio, inicio + porPagina);
  }

  function renderizarTabla() {
    if (!tableBody) return;
    if (clienteSeleccionadoId && !obtenerClientes().some(c => c.id === clienteSeleccionadoId)) seleccionar(null);
    const filtrados = paginar(getClientesFiltrados());

    if (filtrados.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" class="cl-vacio">
            <i class="fa-solid fa-user-plus"></i>
            <p>No hay pacientes en esta vista.</p>
            <button type="button" class="ps-btn ps-btn-primary" id="clBtnEmptyRegistrar">
              <i class="fa-solid fa-user-plus"></i> Agregar paciente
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

    tableBody.innerHTML = filtrados.map(paraHtml).map((c) => {
      const isSelected = c.id === clienteSeleccionadoId;
      const honorario = tarifaCliente(c).toFixed(2);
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
            <div class="cl-telefono">${c.celular || 'S/N'}</div>
            <div class="cl-email" title="${c.email || ''}">${c.email || '-'}</div>
          </td>
          <td>${c.modalidad}</td>
          <td class="sn-text-center">
            <span class="cl-status-tag ${c.estado === 'activo' ? 'al_dia' : 'pendiente'}">${c.estado === 'sin-password' ? 'Sin clave' : c.estado}</span>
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
    tableBody.querySelectorAll('.cl-row').forEach(row => {
      row.onclick = event => {
        if (event.target.closest('button, a')) return;
        seleccionar(obtenerClientes().find(c => c.id === row.dataset.id));
      };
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

  campo('LimpiarSinCuenta').onclick = () => {
    seleccionar(null);
    campo('Nombre').focus();
  };
  for (const field of ['Nombre', 'Email']) campo(field).oninput = () => {
    if (clienteSeleccionadoId) {
      clienteSeleccionadoId = null;
      tableBody.querySelector('.selected')?.classList.remove('selected');
      campo('Monto').value = campo('Nota').value = campo('Asunto').value = '';
      if (field === 'Nombre') campo('Email').value = '';
      campo('Tema').value = campo('Servicio').value = '';
    }
    actualizarBoton();
  };
  for (const field of ['Nombre', 'Email', 'Fecha', 'Hora']) campo(field).onchange = () => autocompletarCita();

  function datosCorreo() {
    const { cliente, existente, email, nombre, fecha, hora, targetDoc } = citaDelFormulario();
    const modalidad = valor('Modalidad');
    const recordatorio = accion === 'recordatorio';
    return {
      recordatorio, agradecer: accion === 'agradecer', estadoInicial: 'pendiente',
      nombre, email, fecha, hora, targetDoc, existente, modalidad,
      celular: cliente?.celular || existente?.pacienteCelular || '',
      idioma: cliente?.idiomaPreferido || 'es', asuntoCustom: valor('Asunto'), notas: valor('Nota'),
      codigo: existente?.codigo || generarSiguienteCodigoCita(),
      confirmadaPorPaciente: existente?.confirmadaPorPaciente,
      tema: valor('Tema'),
      servicio: (!recordatorio && valor('Servicio')) || existente?.servicio || '',
      honorarioPEN: recordatorio ? existente?.honorarioPEN || 0 : Number(valor('Monto')),
      ...leerDestinoCita(modalidad, valor('Meet'), valor('Direccion'))
    };
  }

  campo('PreviewMail').onclick = () => {
    if (form.reportValidity()) abrirModalPreviewCorreo(prepararCorreoCita(datosCorreo(), form));
  };

  form.onsubmit = async e => {
    e.preventDefault();
    const d = datosCorreo();
    if (!d.nombre) return campo('Nombre').focus();
    const btn = el('crmBtnEnviarRec');
    if (btn.disabled) return;
    wiSpin(btn, true, d.email ? 'Enviando…' : 'Guardando…');
    let cita;
    try {
      if (d.agradecer) {
        await enviarCorreo({ para: d.email, ...correoGracias(d) });
        Notificacion('Agradecimiento enviado.', 'success');
      } else {
        cita = await guardarCitaEnCliente(d.targetDoc, {
          ...d.existente, ...d, estado: d.existente?.estado || 'pendiente',
          notas: d.recordatorio ? d.existente?.notas : d.notas
        }, { nombre: d.nombre, email: d.email, celular: d.celular });
        ctx.onCitasActualizadas?.();
        enlace = urlAgendar(cita, d.idioma);
        mensaje.textContent = mensajeAgendar(cita, d.idioma);
        el('crmResultado').textContent = 'Cita #' + cita.codigo + ' guardada';
        const horario = formatearHorarioLocal(cita.fecha, cita.hora, 'es');
        el('crmPaciente').textContent = cita.pacienteNombre;
        el('crmFechaCita').textContent = horario.fecha;
        el('crmHoraCita').textContent = horario.hora + ' · Hora de Lima · ' + cita.duracion + ' min';
        el('crmTemaCita').hidden = !cita.tema;
        el('crmTemaCita').textContent = cita.tema ? 'Tema · ' + cita.tema : '';
        el('crmLugarCita').textContent = [cita.modalidad, cita.direccion || (cita.enlaceMeet && 'Google Meet')].filter(Boolean).join(' · ');
        el('crmEstadoCorreo').textContent = d.email ? 'Enviando correo…' : 'El mensaje está listo para compartir.';
        wiModal.open('crmRecCompartir');
        if (d.email) {
          await enviarCitaPorCorreo(d, cita);
          mensaje.textContent = mensajeAgendar(cita, d.idioma, true);
          el('crmEstadoCorreo').textContent = 'Correo enviado a ' + d.email;
        }
      }
      campo('Nota').value = '';
    } catch (error) {
      const aviso = cita ? 'Cita guardada. Falló el correo. Puedes compartir el enlace.' :
        error.message === 'horarioOcupado' ? 'Horario ocupado. Elige otra hora.' :
        error.message === 'datosInvalidos' ? 'Elige una fecha y hora futuras.' : error.message;
      if (cita) el('crmEstadoCorreo').textContent = aviso;
      if (!compartir?.classList.contains('open')) Notificacion(aviso, 'error', 4000);
    } finally {
      wiSpin(btn, false);
      actualizarBoton();
    }
  };
  mostrarAccion('recordatorio');
  function irAPagina(n) {
    pagina = n;
    tableBody.closest('.cl-table-responsive').scrollTop = 0;
    renderizarTabla();
  }
  filtro.onchange = searchInput.oninput = () => irAPagina(1);
  paginacion.addEventListener('click', e => {
    if (!e.target.dataset.pagina) return;
    irAPagina(Number(e.target.dataset.pagina));
    paginacion.querySelector('[aria-current]')?.focus({ preventScroll: true });
  });

  // Registro Inline dentro de General
  const formRegTab = document.getElementById('clFormRegistrarTab');
  const boxSuccessReg = document.getElementById('regTabSuccessBox');
  document.getElementById('regBtnCerrarInline')?.addEventListener('click', () => toggleRegistrarPanel(false));

  function limpiarResultadoRegistro() {
    boxSuccessReg.hidden = true;
    ultimoPacienteRegistrado = null;
    el('regResLinkPreview').textContent = '';
  }
  formRegTab.addEventListener('reset', limpiarResultadoRegistro);
  formRegTab.addEventListener('input', limpiarResultadoRegistro);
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
    const modalidad = document.getElementById('regTabModalidad')?.value || 'Online';
    const honorarioPEN = el('regTabHonorario').value;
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
        honorarioPEN: honorarioPEN === '' ? existente?.honorarioPEN : Number(honorarioPEN),
        gustos
      });

      const origin = new URL(linkweb).origin;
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
      boxSuccessReg.hidden = false;

      seleccionar(pacGuardado);
      mostrarAccion("agregar");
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
    wicopy(p.linkActivacion || generarLinkPortal(p.uid, p.email), el('regBtnCopyAcceso'));
  });

  document.getElementById('regBtnWsAcceso')?.addEventListener('click', () => {
    if (ultimoPacienteRegistrado) abrirWhatsAppCliente(ultimoPacienteRegistrado);
  });

  document.getElementById('regBtnIrProgramarCita')?.addEventListener('click', () => {
    if (ultimoPacienteRegistrado) ctx.abrirCitaConPaciente?.(ultimoPacienteRegistrado);
  });

  return {
    autocompletarCita,
    actualizarKpis,
    renderizarTabla,
    toggleRegistrarPanel,
    actualizarPreviewSiguienteSmileId,
  };
}
