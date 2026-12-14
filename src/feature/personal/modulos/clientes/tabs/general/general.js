import { formatearHorarioLocal } from '@widev/fecha.js';
import { enviarCorreo } from '../../correo/enviar.js';
import { wicopy } from '@widev/copy.js';
// src/feature/personal/modulos/clientes/tabs/general/general.js
// Controlador del Tab General: Directorio CRM + Registro Inline + Enviar Cita Rápida
import { Notificacion } from '@widev/mensajes.js';
import { wiModal } from '@widev/modales.js';
import { wiSpin } from '@widev/spin.js';
import { wiConfirmar } from '@widev/confirmar.js';
import {
  obtenerClientes,
  guardarCliente,
  siguientePacienteId,
  eliminarCliente,
  ultimaSincronizacion,
  tarifaCliente,
  guardarCitaEnCliente,
  obtenerCitasConsolidadasLocal,
  obtenerAjustesClientesLocal,
  marcarInvitacion,
  generarSiguienteCodigoCita
} from '../../dataClientes.js';
import {
  enlaceWhatsApp,
  buscarPacientes,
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
  let enviando = false;

  const regInlineWrap = document.getElementById('clTabRegistrar');
  let fuente = 'todos';
  const fuentes = document.querySelectorAll('#clFuentes button');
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
    el('grResultado').hidden = true;
    if (form.hidden) return nuevaFicha();
    el('grInvitar').checked = false;
    const gracias = tipo === 'agradecer';
    el('crmAccion').textContent = titulos[tipo];
    el('crmHorario').disabled = el('crmHorario').hidden = gracias;
    el('crmServicioGrupo').hidden = gracias;
    el('crmAsuntoGrupo').classList.toggle('cl-crm-full', gracias);
    el('crmGraciasInfo').hidden = !gracias;
    el('crmMontoGrupo').hidden = tipo !== 'confirmar';
    campo('Monto').disabled = tipo !== 'confirmar';
    campo('Asunto').placeholder = titulos[tipo];
    campo('Nota').placeholder = gracias ? 'Escribe un mensaje personal…' : 'Ej. Te esperamos 5 minutos antes de tu sesión…';
    actualizarBoton();
  }

  function actualizarBoton() {
    const gracias = accion === 'agradecer';
    const correo = gracias && el('grEmail').checked;
    const whatsapp = gracias && el('grWhatsApp').checked;
    const paciente = obtenerClientes().find(c => c.id === clienteSeleccionadoId);
    const invitar = el('grInvitar');
    invitar.disabled = !paciente || paciente.estado === 'suspendido';
    if (invitar.disabled) invitar.checked = false;
    el('grIndicacion').textContent = invitar.disabled ? 'Selecciona una ficha habilitada para incluir el acceso.' :
      paciente.estado === 'activo' ? 'Ya tiene cuenta. Puedes incluir el enlace de acceso.' :
      'El paciente elige su contraseña. WhatsApp se comparte manualmente.';
    campo('Email').required = correo;
    campo('Email').disabled = gracias && !correo;
    el('crmEmailLabel').textContent = correo ? 'Correo *' : 'Correo (opcional)';
    el('crmAsuntoGrupo').hidden = gracias && !correo;
    campo('PreviewMail').disabled = gracias && !correo && !whatsapp;
    el('crmBtnEnviarRec').disabled = enviando || campo('PreviewMail').disabled;
    if (enviando) return;
    el('crmEnviarLabel').textContent = gracias ? (correo ? 'Enviar agradecimiento' : 'Preparar WhatsApp') :
      !valor('Email') ? 'Guardar y compartir' : accion === 'confirmar' ? 'Enviar confirmación' : 'Enviar recordatorio';
  }

  form.oninput = () => {
    el('grResultado').hidden = true;
    actualizarBoton();
  };
  el('grCopiar').onclick = e => wicopy(el('grMensaje').textContent, e.currentTarget);

  function mostrarGracias(datos, mensaje, estado) {
    el('grResultado').hidden = false;
    el('grEstado').textContent = estado;
    el('grCompartir').hidden = !datos.whatsapp;
    el('grMensaje').textContent = datos.whatsapp ? mensaje : '';
    if (datos.whatsapp) el('grAbrir').href = enlaceWhatsApp(datos.paciente?.whatsapp, mensaje);
    else el('grAbrir').removeAttribute('href');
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
      (cliente ? [targetDoc, cliente.id].includes(c.userId || c.uid) : (c.pacienteNombre?.toLowerCase() === nombre.toLowerCase() &&
        (!c.pacienteEmail || c.pacienteEmail.toLowerCase() === email.toLowerCase()))));
    return { cliente, email, nombre, targetDoc: cliente && existente ? existente.userId : targetDoc, fecha, hora, existente };
  }

  function autocompletarCita(reiniciar = false) {
    const { cliente, existente } = citaDelFormulario();
    if (!reiniciar && existente?.id === citaCargada) return;
    if (reiniciar || citaCargada || existente) campo('Servicio').value = existente?.servicio || '';
    citaCargada = existente?.id;
    actualizarModalidad(existente || { modalidad: cliente?.modalidad || obtenerAjustesClientesLocal().modalidadDefecto });
  }

  function actualizarKpis() {
    asignarId();
    const lista = obtenerClientes();
    const badge = el('navBadge_clientes');
    if (badge) badge.textContent = String(lista.length);
    el('clKpiTotal').textContent = lista.length;
    el('clKpiFichas').textContent = lista.filter(c => c.pacienteId).length;
    el('clKpiSmiles').textContent = lista.filter(c => c.smileId).length;
  }

  function cambiarFuente(valor) {
    fuente = valor;
    for (const btn of fuentes) btn.setAttribute('aria-pressed', String(btn.dataset.fuente === fuente));
    irAPagina(1);
  }
  for (const btn of fuentes) btn.onclick = () => cambiarFuente(btn.dataset.fuente);

  function seleccionar(c) {
    clienteSeleccionadoId = c?.id || null;
    if (accion === 'agregar') mostrarAccion('recordatorio');
    form.reset();
    el('grResultado').hidden = true;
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

  const estados = { 'sin-password': 'Por activar', 'sin-cuenta': 'Sin cuenta', invitado: 'Invitado', activo: 'Activa', suspendido: 'Suspendida' };
  function contacto(campo, valor, icono, etiqueta) {
    if (!valor) return '';
    return `<button type="button" class="cl-copiar" data-copiar="${campo}" title="Copiar ${etiqueta} · ${valor}" aria-label="Copiar ${etiqueta} ${valor}">
      <i class="${icono}"></i><span>${valor}</span><i class="fa-regular fa-copy"></i>
    </button>`;
  }

  function renderizarTabla(error = false) {
    if (clienteSeleccionadoId && !obtenerClientes().some(c => c.id === clienteSeleccionadoId)) seleccionar(null);
    const filtrados = paginar(buscarPacientes(searchInput.value, fuente, filtro.value));
    if (!filtrados.length) {
      const fallo = !ultimaSincronizacion() && (error || !el('btnActualizarClientes')?.disabled);
      const buscar = obtenerClientes().length > 0;
      const texto = fallo ? 'No se pudo cargar el directorio.' : buscar ? 'Sin resultados para esta búsqueda.' : 'Aún no hay pacientes ni cuentas de clientes.';
      tableBody.innerHTML = `<tr><td colspan="5" class="cl-vacio">
        <i class="fa-solid fa-${fallo ? 'rotate' : buscar ? 'magnifying-glass' : 'user-plus'}"></i>
        <p>${texto}</p>
        <button type="button" class="cl-crm-btn cl-crm-btn--soft">${fallo ? 'Reintentar' : buscar ? 'Limpiar filtros' : 'Agregar paciente'}</button>
      </td></tr>`;
      tableBody.querySelector('button').onclick = () => {
        if (fallo) return el('btnActualizarClientes').click();
        if (buscar) return limpiarFiltros();
        toggleRegistrarPanel(true);
        el('regTabNombre').focus();
      };
      return;
    }

    tableBody.innerHTML = filtrados.map(paciente => {
      const c = paraHtml(paciente);
      const contactos = contacto('email', c.email, 'fa-regular fa-envelope', 'correo') +
        contacto('whatsapp', c.whatsapp, 'fa-brands fa-whatsapp', 'WhatsApp') +
        contacto('celular', c.celular, 'fa-solid fa-mobile-screen', 'celular');
      return `<tr class="cl-row ${c.id === clienteSeleccionadoId ? 'selected' : ''}" data-id="${c.id}">
        <td class="cl-id-paciente"><span>${c.pacienteId || '—'}</span></td>
        <td>
          <div class="cl-user-cell">
            <span class="cl-user-avatar-tag" aria-hidden="true">${c.iniciales || c.nombre.charAt(0)}</span>
            <div class="cl-user-meta">
              <button type="button" class="cl-user-name">${c.contacto || c.usuario || 'Sin nombre'}</button>
              <div class="cl-user-doc">
                ${c.smileId ? '<span>SmileID ' + c.smileId + '</span>' : ''}
              </div>
              ${c.notasInternas ? '<details class="cl-notas"><summary>Notas internas</summary><p>' + c.notasInternas + '</p></details>' : ''}
            </div>
          </div>
        </td>
        <td>${contactos || 'Sin contacto'}</td>
        <td>
          <div class="cl-modalidad">${c.modalidad || 'Sin definir'}</div>
          <span class="cl-status-tag ${c.estado}">${estados[c.estado]}</span>
        </td>
        <td><div class="cl-row-actions">
          <button type="button" data-accion="cita" title="Programar cita" aria-label="Programar cita"><i class="fa-solid fa-calendar-plus"></i></button>
          ${c.email ? '<a href="mailto:' + encodeURIComponent(paciente.email).replace('%40','@') + '" title="Escribir correo" aria-label="Escribir correo"><i class="fa-regular fa-envelope"></i></a>' : ''}
          ${c.whatsapp ? '<button type="button" data-accion="whatsapp" title="Escribir por WhatsApp" aria-label="Escribir por WhatsApp"><i class="fa-brands fa-whatsapp"></i></button>' : ''}
          <button type="button" data-accion="retirar" title="Retirar del directorio" aria-label="Retirar del directorio"><i class="fa-regular fa-trash-can"></i></button>
        </div></td>
      </tr>`;
    }).join('');
  }

  tableBody.onclick = async event => {
    const fila = event.target.closest('.cl-row');
    if (!fila || event.target.closest('a, details')) return;
    const c = obtenerClientes().find(x => x.id === fila.dataset.id);
    if (!c) return;
    const btn = event.target.closest('button');
    if (btn?.dataset.copiar) return wicopy(btn.querySelector('span'), btn);
    const accionFila = btn?.dataset.accion;
    if (accionFila === 'cita') return ctx.abrirCitaConPaciente?.(c);
    if (accionFila === 'whatsapp') return abrirWhatsAppCliente(c);
    if (accionFila !== 'retirar') return seleccionar(c);
    if (await wiConfirmar(`¿Deseas retirar a ${c.nombre} del directorio?`, {
      titulo: 'Retirar paciente', tipo: 'danger', siTexto: 'Sí, retirar'
    })) {
      await eliminarCliente(c.id);
      actualizarKpis();
      renderizarTabla();
      Notificacion('Paciente retirado.', 'info', 2500);
    }
  };

  function limpiarFiltros() {
    filtro.value = 'todos';
    searchInput.value = '';
    cambiarFuente('todos');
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
      campo('Servicio').value = '';
    }
    actualizarBoton();
  };
  for (const field of ['Nombre', 'Email', 'Fecha', 'Hora']) campo(field).onchange = () => autocompletarCita();

  function datosCorreo() {
    const { cliente, existente, email, nombre, fecha, hora, targetDoc } = citaDelFormulario();
    if (accion === 'agradecer') return {
      agradecer: true, paciente: cliente, nombre, email, idioma: cliente?.idiomaPreferido || 'es',
      correo: el('grEmail').checked, whatsapp: el('grWhatsApp').checked, invitar: el('grInvitar').checked,
      asuntoCustom: valor('Asunto'), notas: valor('Nota')
    };
    const modalidad = valor('Modalidad');
    const recordatorio = accion === 'recordatorio';
    return {
      recordatorio, estadoInicial: 'pendiente',
      nombre, email, fecha, hora, targetDoc, existente, modalidad,
      celular: cliente?.celular || existente?.pacienteCelular || '',
      idioma: cliente?.idiomaPreferido || 'es', asuntoCustom: valor('Asunto'), notas: valor('Nota'),
      codigo: existente?.citaId || generarSiguienteCodigoCita(),
      confirmadaPorPaciente: existente?.confirmadaPorPaciente,
      servicio: valor('Servicio'),
      honorarioPEN: recordatorio ? existente?.honorarioPEN : valor('Monto') ? Number(valor('Monto')) : undefined,
      ...leerDestinoCita(modalidad, valor('Meet'), valor('Direccion'))
    };
  }

  campo('PreviewMail').onclick = () => {
    if (!form.reportValidity()) return;
    const d = datosCorreo();
    if (d.agradecer && !d.correo) return mostrarGracias(d, correoGracias(d).mensaje, 'Vista previa de WhatsApp');
    abrirModalPreviewCorreo(prepararCorreoCita(d));
  };

  form.onsubmit = async e => {
    e.preventDefault();
    const d = datosCorreo();
    if (d.agradecer) el('grResultado').hidden = true;
    if (!d.nombre) return campo('Nombre').focus();
    const btn = el('crmBtnEnviarRec');
    if (btn.disabled) return;
    enviando = true;
    wiSpin(btn, true, d.agradecer && !d.correo ? 'Preparando…' : d.email ? 'Enviando…' : 'Guardando…');
    let cita;
    try {
      if (d.agradecer) {
        const { asunto, html, mensaje } = correoGracias(d);
        let estado = 'Mensaje listo para compartir';
        if (d.correo) {
          await enviarCorreo({ para: d.email, asunto, html });
          estado = 'Correo enviado a ' + d.email;
          if (d.invitar && ['sin-cuenta', 'invitado'].includes(d.paciente?.estado)) {
            try {
              await marcarInvitacion(d.paciente);
              renderizarTabla();
            } catch { estado += '. No se pudo actualizar el estado de la ficha.'; }
          }
        }
        if (accion === 'agradecer' && valor('Email') === d.email && valor('Nombre') === d.nombre) mostrarGracias(d, mensaje, estado);
        else Notificacion(estado, 'success');
        return;
      } else {
        cita = await guardarCitaEnCliente(d.targetDoc, {
          ...d.existente, ...d, estado: d.existente?.estado || 'pendiente',
          notas: d.recordatorio ? d.existente?.notas : d.notas
        }, { nombre: d.nombre, email: d.email, celular: d.celular });
        ctx.onCitasActualizadas?.();
        enlace = urlAgendar(cita, d.idioma);
        mensaje.textContent = mensajeAgendar(cita, d.idioma);
        el('crmResultado').textContent = 'Cita #' + cita.citaId + ' guardada';
        const horario = formatearHorarioLocal(cita.fecha, cita.hora, 'es');
        el('crmPaciente').textContent = cita.pacienteNombre;
        el('crmFechaCita').textContent = horario.fecha;
        el('crmHoraCita').textContent = horario.hora + ' · Hora de Lima · ' + cita.duracion + ' min';
        el('crmServicioCita').hidden = !cita.servicio;
        el('crmServicioCita').textContent = cita.servicio ? 'Servicio · ' + cita.servicio : '';
        el('crmLugarCita').textContent = [cita.modalidad, cita.direccion || (cita.modalidad === 'Online' && cita.enlace && 'Google Meet')].filter(Boolean).join(' · ');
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
      enviando = false;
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

  const registro = el('clFormRegistrarTab');
  const nombre = el('regTabNombre');
  function asignarId() {
    el('regTitulo').textContent = 'Paciente #' + siguientePacienteId();
  }
  registro.oninput = () => {
    const nombres = [nombre.value, registro.elements.apellidos.value].map(v => v.trim()).filter(Boolean);
    const iniciales = el('regIniciales');
    iniciales.textContent = nombres.map(v => v[0]).join('').toUpperCase();
    if (!nombres.length) iniciales.innerHTML = '<i class="fa-solid fa-user-plus"></i>';
    nombre.setCustomValidity('');
  };
  registro.onreset = () => {
    asignarId();
    registro.querySelector('details').open = false;
    queueMicrotask(() => registro.oninput());
  };
  registro.onsubmit = async e => {
    e.preventDefault();
    const btn = registro.querySelector('[type=submit]');
    if (btn.disabled) return;
    const datos = Object.fromEntries(Array.from(new FormData(registro), ([k, v]) => [k, v.trim()]));
    if (!datos.nombre) {
      nombre.setCustomValidity('Indica el nombre.');
      return nombre.reportValidity();
    }
    wiSpin(btn, true, 'Guardando…');
    try {
      const paciente = await guardarCliente(datos);
      registro.reset();
      registro.hidden = true;
      el('regExito').hidden = false;
      el('regPaciente').textContent = paciente.contacto + ' · #' + paciente.pacienteId;
      actualizarKpis();
      limpiarFiltros();
      el('regGracias').onclick = () => { nuevaFicha(); mostrarAccion('agradecer'); seleccionar(paciente); };
      el('regCita').onclick = () => { nuevaFicha(); ctx.abrirCitaConPaciente(paciente); };
    } catch (error) {
      Notificacion(error.message, 'error', 4000);
    } finally { wiSpin(btn, false); }
  };
  function nuevaFicha() {
    asignarId();
    registro.hidden = false;
    el('regExito').hidden = true;
    registro.oninput();
  }
  el('regOtro').onclick = () => { nuevaFicha(); nombre.focus(); };
  return {
    autocompletarCita,
    actualizarKpis,
    renderizarTabla,
    toggleRegistrarPanel
  };
}
