// src/feature/personal/modulos/clientes/tabs.js
// Orquestador Maestro del Módulo Pacientes (4 Tabs + Omnibox Salesforce + Skeletons + Puente entre Tabs)
import { Notificacion } from '@widev/mensajes.js';
import { wiTip } from '@widev/witip.js';
import { obtenerClientes, sincronizarClientesDesdeFirestore } from './dataClientes.js';
import { mostrarSkeletonsCarga } from './tabs/shared.js';
import { initGeneral } from './tabs/general/general.js';
import { initCitas } from './tabs/citas/citas.js';
import { initCertificados } from './tabs/certificados/certificados.js';
import { initAjustes } from './tabs/ajustes/ajustes.js';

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
    ajustes: document.getElementById('clTabAjustes')
  };

  let _ultimaSincFocus = Date.now();
  let generalCtrl = null;
  let citasCtrl = null;
  let certsCtrl = null;
  let ajustesCtrl = null;

  const ctx = {
    cambiarTab: (tabName) => cambiarTabPrincipal(tabName),
    abrirRegistrarInline: (prefill = '') => {
      cambiarTabPrincipal('directorio');
      generalCtrl?.toggleRegistrarPanel(true);
      const nomEl = document.getElementById('regTabNombre');
      if (nomEl && prefill && !nomEl.value) nomEl.value = prefill;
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

  function refrescarTodoUI(incluirExtras = true) {
    generalCtrl?.actualizarKpis();
    generalCtrl?.renderizarTabla();
    citasCtrl?.renderizarTablaCitas();
    if (!incluirExtras) return;
    generalCtrl?.actualizarPreviewSiguienteSmileId();
    ajustesCtrl?.cargarFormulariosAjustesYPlantillas();
    citasCtrl?.cargarSolicitudesWebD1();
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
    if (tabName === 'citas') {
      citasCtrl?.renderizarTablaCitas();
      if (Date.now() - _ultimaSincFocus > 20000) {
        _ultimaSincFocus = Date.now();
        sincronizarClientesDesdeFirestore(true).then(() => {
          generalCtrl?.actualizarKpis();
          citasCtrl?.renderizarTablaCitas();
        });
      }
    }
    if (tabName === 'certificados') certsCtrl?.actualizarVistaPreviaCert();
    if (tabName === 'ajustes') ajustesCtrl?.cargarFormulariosAjustesYPlantillas();
  }

  tabsBar?.querySelectorAll('.cl-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => cambiarTabPrincipal(btn.getAttribute('data-cl-tab')));
  });

  window.addEventListener('focus', () => {
    if (Date.now() - _ultimaSincFocus > 25000) {
      _ultimaSincFocus = Date.now();
      sincronizarClientesDesdeFirestore(true).then(() => refrescarTodoUI(false));
    }
  });

  const btnActualizar = document.getElementById('btnActualizarClientes');
  btnActualizar?.addEventListener('click', async () => {
    const icon = btnActualizar.querySelector('i');
    if (icon) icon.classList.add('fa-spin');
    btnActualizar.disabled = true;
    mostrarSkeletonsCarga();
    try {
      await sincronizarClientesDesdeFirestore(true);
      refrescarTodoUI(true);
      Notificacion('Datos actualizados desde la base en vivo.', 'success', 2200);
    } finally {
      if (icon) icon.classList.remove('fa-spin');
      btnActualizar.disabled = false;
    }
  });

  // ── OMNIBOX GLOBAL TIPO SALESFORCE + CTAs RÁPIDOS ──
  const omniSearch = document.getElementById('clOmniSearch');
  const omniClear = document.getElementById('clOmniClear');
  const omniList = document.getElementById('clOmniList');

  function renderOmniDropdown(term = '') {
    if (!omniList) return;
    const q = term.toLowerCase().trim();
    const todos = obtenerClientes();
    const matches = q
      ? todos.filter((c) =>
          `${c.nombre} ${c.apellidos || ''}`.toLowerCase().includes(q) ||
          (c.smileId || '').includes(q) ||
          (c.usuario || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.celular || '').includes(q)
        )
      : todos.slice(0, 6);

    if (!matches.length) {
      omniList.innerHTML = `
        <div class="cl-omni-item">
          <span style="color:var(--tx2); font-size:12.5px;">Sin coincidencias para "<strong>${term}</strong>"</span>
          <button type="button" class="cl-omni-btn cita" id="clOmniQuickReg"><i class="fa-solid fa-user-plus"></i> Registrar "${term}"</button>
        </div>`;
      document.getElementById('clOmniQuickReg')?.addEventListener('click', () => {
        omniList.classList.remove('open');
        ctx.abrirRegistrarInline(term);
      });
    } else {
      omniList.innerHTML = matches.slice(0, 8).map((c) => `
        <div class="cl-omni-item" data-uid="${c.uid}">
          <div class="cl-omni-left">
            <div class="cl-omni-avatar">
              ${c.avatar ? `<img src="${c.avatar}" alt="${c.nombre}" onerror="this.remove()" />` : (c.iniciales || (c.nombre || 'P').charAt(0).toUpperCase())}
            </div>
            <div class="cl-omni-meta">
              <strong>${c.nombre} ${c.apellidos || ''} <span class="cl-smile-pill">${c.smileId || c.uid.slice(0, 8)}</span></strong>
              <span>${c.email || 'Sin correo'} · ${c.celular || 'S/N'} · @${c.usuario || '-'}</span>
            </div>
          </div>
          <div class="cl-omni-actions">
            <button type="button" class="cl-omni-btn cl-omni-ficha" data-uid="${c.uid}"><i class="fa-solid fa-id-card"></i> Ficha</button>
            <button type="button" class="cl-omni-btn cita cl-omni-cita" data-uid="${c.uid}"><i class="fa-solid fa-paper-plane"></i> Enviar Cita</button>
          </div>
        </div>
      `).join('');

      const buscarPac = (uid) => obtenerClientes().find((x) => x.uid === uid);
      omniList.querySelectorAll('.cl-omni-ficha').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const p = buscarPac(btn.getAttribute('data-uid'));
          if (!p) return;
          cambiarTabPrincipal('directorio');
          generalCtrl?.seleccionarPacientePorId(p.id);
          omniList.classList.remove('open');
        });
      });
      omniList.querySelectorAll('.cl-omni-cita').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const p = buscarPac(btn.getAttribute('data-uid'));
          if (p) ctx.abrirCitaConPaciente(p);
          omniList.classList.remove('open');
        });
      });
      omniList.querySelectorAll('.cl-omni-item[data-uid]').forEach((row) => {
        row.addEventListener('click', () => {
          const p = buscarPac(row.getAttribute('data-uid'));
          if (!p) return;
          cambiarTabPrincipal('directorio');
          generalCtrl?.seleccionarPacientePorId(p.id);
          omniList.classList.remove('open');
        });
      });
    }
    omniList.classList.add('open');
  }

  omniSearch?.addEventListener('focus', () => renderOmniDropdown(omniSearch.value));
  omniSearch?.addEventListener('input', () => {
    if (omniClear) omniClear.style.display = omniSearch.value ? 'inline-flex' : 'none';
    renderOmniDropdown(omniSearch.value);
  });
  omniClear?.addEventListener('click', () => {
    if (omniSearch) omniSearch.value = '';
    omniClear.style.display = 'none';
    renderOmniDropdown('');
    omniSearch?.focus();
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#clOmniWrap')) omniList?.classList.remove('open');
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && panel?.classList.contains('active')) {
      e.preventDefault();
      omniSearch?.focus();
    }
  });

  document.getElementById('clQuickNuevoBtn')?.addEventListener('click', () => {
    const abierto = generalCtrl?.estaRegistrarAbierto();
    cambiarTabPrincipal('directorio');
    generalCtrl?.toggleRegistrarPanel(!abierto);
    if (!abierto) setTimeout(() => document.getElementById('regTabNombre')?.focus(), 40);
  });
  document.getElementById('clQuickCitaBtn')?.addEventListener('click', () => cambiarTabPrincipal('citas'));

  // ── INICIALIZACIÓN CON SKELETONS SI NO HAY CACHÉ LOCAL ──
  const tieneCache = Boolean(typeof localStorage !== 'undefined' && localStorage.getItem('wi_clientes_crm'));
  if (tieneCache) {
    refrescarTodoUI(false);
  } else {
    mostrarSkeletonsCarga();
  }
  generalCtrl?.actualizarPreviewSiguienteSmileId();
  certsCtrl?.actualizarVistaPreviaCert();
  ajustesCtrl?.cargarFormulariosAjustesYPlantillas();
  citasCtrl?.cargarSolicitudesWebD1();

  sincronizarClientesDesdeFirestore().then(() => refrescarTodoUI(true));
}
