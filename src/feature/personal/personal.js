// src/feature/personal/personal.js
// Controlador de cliente unificado para Feature Personal (ClientRouter modular)
import { navigate } from 'astro:transitions/client';
import { Notificacion } from '@widev/mensajes.js';
import { wiConfirmar } from '@widev/confirmar.js';
import { wiTema } from '@widev/tema.js';
import { getls, savels } from '@widev/storage.js';
import { salir } from '@/feature/auth/sesion.js';
import { moduloDefecto, esModuloValido } from './modulos.js';

let _globalPersonalBound = false;

function closeDropdown() {
  document.getElementById('userDropdownMenu')?.classList.remove('active');
  document.getElementById('btnUserDropdownTrigger')?.classList.remove('open');
}

function openMobileSidebar() {
  document.getElementById('sidebarMenu')?.classList.add('mobile-open');
  document.getElementById('sidebarBackdrop')?.classList.add('active');
  document.body.classList.add('ps-locked-scroll');
}

function closeMobileSidebar() {
  document.getElementById('sidebarMenu')?.classList.remove('mobile-open');
  document.getElementById('sidebarBackdrop')?.classList.remove('active');
  document.body.classList.remove('ps-locked-scroll');
}

function ejecutarGuardadoUniversal() {
  const modalAbierto = document.querySelector('.modal-overlay.open, .modal-overlay.active, .modal.open, .modal.active');
  if (modalAbierto) {
    const btnGuardarModal = modalAbierto.querySelector('#prBtnGuardarModal, [id*="GuardarModal"], [id*="guardarModal"], [type="submit"]');
    if (btnGuardarModal && !btnGuardarModal.disabled) { btnGuardarModal.click(); return; }
  }

  const panelActivo = document.querySelector('.ps-panel.active') || document.querySelector('.ps-panel');
  const panelId = panelActivo?.id || '';

  if (panelId === 'panel-negocio') {
    const btn = document.getElementById('btnGuardarNegocio');
    if (btn && !btn.disabled) { btn.click(); return; }
  }
  if (panelId === 'panel-productos') {
    Notificacion('Todos los productos y precios están guardados y actualizados.', 'info', 2000);
    return;
  }
  if (panelId === 'panel-notepad') {
    const btnNote = document.getElementById('btnSaveNotepadFull') || panelActivo.querySelector('button[type="submit"]');
    if (btnNote && !btnNote.disabled) { btnNote.click(); return; }
  }

  const btnFallback = panelActivo?.querySelector('button[id*="Guardar"], button[id*="guardar"], button[type="submit"], .ps-btn-primary');
  if (btnFallback && !btnFallback.disabled) { btnFallback.click(); return; }

  Notificacion('No hay cambios pendientes por guardar en este módulo.', 'info', 2000);
}

function bindGlobalPersonalOnce() {
  if (_globalPersonalBound) return;
  _globalPersonalBound = true;

  wiTema.listen();

  document.addEventListener('click', async (e) => {
    const t = e.target;
    if (!t?.closest) return;

    if (t.closest('#btnMobileSidebarToggle')) {
      e.stopPropagation();
      document.getElementById('sidebarMenu')?.classList.contains('mobile-open')
        ? closeMobileSidebar()
        : openMobileSidebar();
      return;
    }
    if (t.closest('#btnMobileSidebarClose') || t.closest('#sidebarBackdrop') || t.closest('.ps-nav-item')) {
      closeMobileSidebar();
    }

    const jumpEl = t.closest('[data-jump-to]');
    if (jumpEl) {
      const dest = jumpEl.getAttribute('data-jump-to');
      closeDropdown();
      closeMobileSidebar();
      if (dest && esModuloValido(dest)) {
        navigate(dest === moduloDefecto ? '/personal' : `/personal/${dest}`);
      }
      return;
    }

    if (t.closest('#btnCollapseSidebar')) {
      const isCollapsed = document.documentElement.classList.toggle('is-collapsed');
      savels('wi_sidebar_collapsed', isCollapsed);
      const icon = document.getElementById('iconCollapse');
      const label = document.getElementById('labelCollapse');
      if (icon && label) {
        icon.className = isCollapsed ? 'fa-solid fa-angles-right' : 'fa-solid fa-angles-left';
        label.textContent = isCollapsed ? 'Expandir' : 'Colapsar';
      }
      return;
    }

    if (t.closest('#btnThemeToggle')) {
      wiTema.toggle();
      const tema = document.documentElement.dataset.theme;
      Notificacion(`Tema: ${tema === 'futuro' ? 'Modo Futuro' : 'Modo Luz'}`, 'info', 1800);
      return;
    }

    if (t.closest('#btnUserDropdownTrigger')) {
      e.stopPropagation();
      const menu = document.getElementById('userDropdownMenu');
      const btn = document.getElementById('btnUserDropdownTrigger');
      const open = menu?.classList.toggle('active');
      btn?.classList.toggle('open', Boolean(open));
      return;
    }

    if (t.closest('#btnLogoutSession')) {
      closeDropdown();
      const conf = await wiConfirmar('¿Estás seguro de que deseas salir de tu sesión administrativa?', {
        titulo: 'Cerrar Sesión',
        tipo: 'danger',
        siTexto: 'Sí, Salir'
      });
      if (conf) {
        Notificacion('Cerrando sesión...', 'info', 2000);
        setTimeout(salir, 600);
      }
      return;
    }

    if (!t.closest('.ps-user-container')) closeDropdown();
  });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      ejecutarGuardadoUniversal();
    }
  });
}

export function inicializarPersonal() {
  bindGlobalPersonalOnce();

  const searchInput = document.getElementById('globalSearchInput');
  if (searchInput) {
    searchInput.setAttribute('autocomplete', 'off');
    searchInput.value = '';
  }

  let user = null;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('wiSmile') : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      user = parsed?.value || parsed;
    }
  } catch {}
  if (!user) {
    try { user = getls('wiSmile'); } catch {}
  }

  const avatar = document.getElementById('topbarUserImg');
  const topName = document.getElementById('topbarUserName');
  const dropName = document.getElementById('dropdownUserName');
  const dropEmail = document.getElementById('dropdownUserEmail');
  const heroName = document.getElementById('dbHeroUserName');

  if (user && typeof user === 'object') {
    const nombreCompleto = user.nombre || user.usuario || '';
    const primerNombre = nombreCompleto ? nombreCompleto.split(' ')[0] : '';
    const userFoto = (!user.foto && !user.avatar) || (user.avatar && user.avatar.includes('smile.webp')) ? '/smile.avif' : (user.foto || user.avatar);
    if (avatar) avatar.src = userFoto;
    if (topName) topName.textContent = primerNombre || nombreCompleto;
    if (dropName) dropName.textContent = nombreCompleto;
    if (dropEmail && user.email) dropEmail.textContent = user.email;
    if (heroName && nombreCompleto) heroName.textContent = primerNombre || nombreCompleto;
  }

  const isCollapsed = document.documentElement.classList.contains('is-collapsed');
  const icon = document.getElementById('iconCollapse');
  const label = document.getElementById('labelCollapse');
  if (icon && label) {
    icon.className = isCollapsed ? 'fa-solid fa-angles-right' : 'fa-solid fa-angles-left';
    label.textContent = isCollapsed ? 'Expandir' : 'Colapsar';
  }

  document.body.classList.remove('ps-locked-scroll');
  import('@core/servicios/actualizar.js').then((m) => m.inicializarProgresoDeploy?.()).catch(() => {});
}

export function actualizarBadgesSidebar() {
  const badgeClientes = document.getElementById('navBadge_clientes') || document.querySelector('[data-badge-target="clientes"]');
  if (!badgeClientes) return;
  try {
    const clientes = getls('wi_crm_clientes');
    if (Array.isArray(clientes)) {
      badgeClientes.textContent = String(clientes.length);
      return;
    }
  } catch {}
  badgeClientes.textContent = '3';
}

inicializarPersonal();
document.addEventListener('astro:page-load', inicializarPersonal);
