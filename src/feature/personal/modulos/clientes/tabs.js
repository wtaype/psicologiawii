// src/feature/personal/modulos/clientes/tabs.js
import { appCheck, auth, getDb } from '@servicios/firebase.js';
import { Notificacion } from '@widev/mensajes.js';
import { wiTip } from '@widev/witip.js';
import { formatearFechaHora } from '@widev/fecha.js';
import { sincronizarClientesDesdeFirestore, ultimaSincronizacion } from './dataClientes.js';
import { mostrarSkeletonsCarga } from './tabs/shared.js';
import { initGeneral } from './tabs/general/general.js';
import { initCitas } from './tabs/citas/citas.js';
import { initCertificados } from './tabs/certificados/certificados.js';
import { initAjustes } from './tabs/ajustes/ajustes.js';
import { initResenas } from './tabs/resenas/resenas.js';

async function diagnosticarAcceso(error) {
  if (error.code !== 'permission-denied') return 'Sin actualizar';
  if (!appCheck) return 'App Check sin inicializar';
  try {
    const { getToken } = await import('firebase/app-check');
    await getToken(appCheck);
  } catch {
    return 'App Check sin validar';
  }
  const uid = auth.currentUser?.uid;
  if (!uid) return 'Sesión vencida';
  try {
    const { doc, getDocFromServer } = await import('firebase/firestore');
    const cuenta = await getDocFromServer(doc(await getDb(), 'smiles', uid));
    if (!['personal', 'gestor', 'admin'].includes(cuenta.data()?.rol)) return 'Falta el rol de personal';
  } catch {
    return 'Acceso denegado al perfil del personal';
  }
  return 'Acceso denegado · ' + (error.origen || 'directorio');
}

export function inicializarModuloClientes() {
  const panel = document.getElementById('panel-clientes');
  if (!panel || panel.dataset.clientesInit === 'true') return;
  panel.dataset.clientesInit = 'true';
  wiTip();

  const tabsBar = document.getElementById('clTabsBar');
  const tabPanels = {
    directorio: document.getElementById('clTabDirectorio'),
    citas: document.getElementById('clTabCitas'),
    certificados: document.getElementById('clTabCertificados'),
    ajustes: document.getElementById('clTabAjustes'),
    resenas: document.getElementById('clTabResenas')
  };

  let solicitudesCargadas = false;
  let generalCtrl = null;
  let citasCtrl = null;
  let certsCtrl = null;
  let ajustesCtrl = null;
  let resenasCtrl = null;

  const ctx = {
    cambiarTab: (tabName) => cambiarTabPrincipal(tabName),
    abrirRegistrarInline: (prefill = '') => {
      cambiarTabPrincipal('directorio');
      generalCtrl?.toggleRegistrarPanel(true);
      const nomEl = document.getElementById('regTabNombre');
      if (nomEl && prefill && !nomEl.value) {
        nomEl.value = prefill;
        nomEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      setTimeout(() => nomEl?.focus(), 40);
    },
    abrirCitaConPaciente: (c) => {
      citasCtrl?.abrirCitaConPaciente(c);
      cambiarTabPrincipal('citas');
    },
    autocompletarCertificado: (c) => {
      certsCtrl?.autocompletarCertificado(c);
      cambiarTabPrincipal('certificados');
    },
    onCitasActualizadas: () => citasCtrl?.renderizarTablaCitas()
  };

  generalCtrl = initGeneral(ctx);
  citasCtrl = initCitas(ctx);
  certsCtrl = initCertificados();
  ajustesCtrl = initAjustes();
  resenasCtrl = initResenas();

  function refrescarTodoUI() {
    generalCtrl?.actualizarKpis();
    generalCtrl?.renderizarTabla();
    citasCtrl?.renderizarTablaCitas();
    ajustesCtrl?.cargarFormulariosAjustesYPlantillas();
  }

  const mailModal = document.getElementById('ctMailPreviewModal');
  document.getElementById('ctBtnCerrarMailModal')?.addEventListener('click', () => mailModal?.classList.remove('open'));
  mailModal?.addEventListener('click', (e) => {
    if (e.target === mailModal) mailModal.classList.remove('open');
  });

  function cambiarTabPrincipal(tabName) {
    if (tabName === 'registrar') {
      ctx.abrirRegistrarInline();
      return;
    }
    tabsBar?.querySelectorAll('.cl-tab-btn').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-cl-tab') === tabName);
    });
    Object.entries(tabPanels).forEach(([k, el]) => {
      if (el) el.classList.toggle('is-active', k === tabName);
    });
    if (tabName === 'directorio') {
      generalCtrl.actualizarKpis();
      generalCtrl.renderizarTabla();
    }
    if (tabName === 'citas') {
      citasCtrl?.renderizarTablaCitas();
      if (!solicitudesCargadas) {
        solicitudesCargadas = true;
        citasCtrl?.cargarSolicitudesWeb();
      }
    }
    if (tabName === 'certificados') certsCtrl?.actualizarVistaPreviaCert();
    if (tabName === 'ajustes') ajustesCtrl?.cargarFormulariosAjustesYPlantillas();
    if (tabName === 'resenas') resenasCtrl?.cargarResenas();
  }

  tabsBar?.querySelectorAll('.cl-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => cambiarTabPrincipal(btn.getAttribute('data-cl-tab')));
  });

  const btnActualizar = document.getElementById('btnActualizarClientes');
  const estado = document.getElementById('clUltimaLectura');
  async function cargar(forzar = false) {
    if (btnActualizar?.disabled) return;
    const icon = btnActualizar?.querySelector('i');
    icon?.classList.add('fa-spin');
    if (btnActualizar) btnActualizar.disabled = true;
    if (estado) estado.textContent = forzar ? 'Actualizando…' : 'Cargando…';
    const espera = forzar ? null : setTimeout(mostrarSkeletonsCarga, 350);
    try {
      await sincronizarClientesDesdeFirestore(forzar);
      refrescarTodoUI();
      clearTimeout(espera);
      if (forzar) {
        solicitudesCargadas = tabPanels.citas?.classList.contains('is-active');
        if (solicitudesCargadas) await citasCtrl?.cargarSolicitudesWeb();
      }
      if (!forzar) generalCtrl?.autocompletarCita(true);
      if (estado) estado.textContent = 'Actualizado: ' + formatearFechaHora(ultimaSincronizacion(), 'es', {
        timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      });
      if (forzar) Notificacion('Datos actualizados.', 'success', 2200);
    } catch (error) {
      clearTimeout(espera);
      if (estado) estado.textContent = await diagnosticarAcceso(error);
      generalCtrl?.actualizarKpis();
      generalCtrl?.renderizarTabla(true);
      citasCtrl?.renderizarTablaCitas();
      Notificacion('No se pudo sincronizar. Pulsa Actualizar para reintentar.', 'error', 4000);
    } finally {
      clearTimeout(espera);
      icon?.classList.remove('fa-spin');
      if (btnActualizar) btnActualizar.disabled = false;
    }
  }
  btnActualizar?.addEventListener('click', () => cargar(true));
  certsCtrl?.actualizarVistaPreviaCert();
  cargar();
}
