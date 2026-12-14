// src/feature/cliente/cliente.js
// Controlador Maestro Compacto del Portal del Paciente
import { getls, savels } from '@widev/storage.js';
import { avatar } from '@widev/nombre.js';
import { wiTema } from '@widev/tema.js';
import { salir } from '../auth/sesion.js';
import { inicializarCitasCliente } from './modulos/citas/citas.js';
import { inicializarPerfilCliente } from './modulos/perfil/perfil.js';
import { inicializarDocumentosCliente } from './modulos/documentos/documentos.js';
import { esModuloValido, moduloDefecto, normalizarModulo } from './modulos.js';

function resolverModuloDesdeURL() {
  const parts = location.pathname.split('/').filter(Boolean);
  const cIdx = parts.indexOf('cliente');
  const param = cIdx >= 0 && parts[cIdx + 1];
  const normalizado = normalizarModulo(param);
  return (normalizado && esModuloValido(normalizado)) ? normalizado : moduloDefecto;
}

let moduloActivo = moduloDefecto;

export function cambiarModulo(nuevoModulo, updateUrl = true) {
  const modNormalizado = normalizarModulo(nuevoModulo);
  if (!esModuloValido(modNormalizado)) return;
  moduloActivo = modNormalizado;

  document.querySelectorAll('.cl-panel').forEach(panel => {
    panel.classList.toggle('active', panel.id === `panel-${modNormalizado}`);
  });

  document.querySelectorAll('.cl-nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.panelTarget === modNormalizado);
  });

  document.querySelectorAll('.cl-m-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.panelTarget === modNormalizado);
  });

  if (updateUrl && history.pushState) {
    const newPath = modNormalizado === moduloDefecto ? '/cliente' : `/cliente/${modNormalizado}`;
    if (location.pathname !== newPath) {
      history.pushState({ modulo: modNormalizado }, '', newPath);
    }
  }

  if (modNormalizado === 'citas') inicializarCitasCliente(cambiarModulo);
  else if (modNormalizado === 'perfil') inicializarPerfilCliente();
  else if (modNormalizado === 'documentos') inicializarDocumentosCliente();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function inicializarSesionUI() {
  const user = getls('wiSmile') || (typeof window !== 'undefined' ? window.__WI_USER__ : null);
  if (!user || (!user.uid && !user.usuario && !user.nombre)) {
    salir();
    return;
  }

  const nameElem = document.getElementById('topbarUserName');
  const avatarImgElem = document.getElementById('topbarAvatarImg');
  const avatarElem = document.getElementById('topbarAvatarLetter');
  const ddName = document.getElementById('dropdownUserFullName');
  const ddHandle = document.getElementById('dropdownUserHandle');

  const nombreMostrar = user.nombre || user.usuario || 'Paciente';
  const primerNombre = nombreMostrar.trim().split(/\s+/)[0] || 'Paciente';
  const avatarSrc = (!user.avatar || String(user.avatar).includes('smile.webp') || String(user.avatar).includes('dicebear'))
    ? '/smile.avif'
    : user.avatar;
  const inicialesText = user.iniciales || avatar(nombreMostrar);

  if (nameElem) nameElem.textContent = primerNombre;
  if (avatarElem) {
    avatarElem.textContent = inicialesText;
    avatarElem.style.display = 'none';
  }
  if (avatarImgElem) {
    avatarImgElem.src = avatarSrc;
    avatarImgElem.style.display = 'block';
  }
  if (ddName) ddName.textContent = `${user.nombre || ''} ${user.apellidos || ''}`.trim() || user.nombreCompleto || nombreMostrar;
  if (ddHandle) ddHandle.textContent = `@${user.usuario || 'paciente'}${user.smileId ? ` · ${user.smileId}` : ''}`;

  document.getElementById('btnLogoutSession')?.addEventListener('click', async () => {
    await salir();
  });
}

function inicializarDropdowns() {
  const btnUser = document.getElementById('btnUserChip');
  const menuUser = document.getElementById('menuUserDropdown');

  btnUser?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = menuUser?.classList.toggle('open');
    btnUser.classList.toggle('active', isOpen);
    btnUser.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.cl-user-dropdown-container')) {
      menuUser?.classList.remove('open');
      btnUser?.classList.remove('active');
      btnUser?.setAttribute('aria-expanded', 'false');
    }
  });

  document.querySelectorAll('[data-jump-to]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.jumpTo;
      if (target) {
        cambiarModulo(target);
        menuUser?.classList.remove('open');
        btnUser?.classList.remove('active');
      }
    });
  });
}

function inicializarTemaYSidebar() {
  const syncThemeIcon = () => {
    const ic = document.getElementById('clThemeIcon');
    if (ic) ic.className = document.documentElement.dataset.theme === 'luz' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
  };
  syncThemeIcon();
  document.getElementById('btnThemeToggle')?.addEventListener('click', () => {
    wiTema.toggle();
    setTimeout(syncThemeIcon, 10);
  });

  const btnCollapse = document.getElementById('btnCollapseSidebar');
  const iconCollapse = document.getElementById('iconCollapse');
  const labelCollapse = document.getElementById('labelCollapse');
  btnCollapse?.addEventListener('click', () => {
    const isCollapsed = document.documentElement.classList.toggle('is-collapsed');
    savels('wi_sidebar_collapsed', isCollapsed);
    if (iconCollapse && labelCollapse) {
      iconCollapse.className = isCollapsed ? 'fa-solid fa-angles-right' : 'fa-solid fa-angles-left';
      labelCollapse.textContent = isCollapsed ? 'Expandir' : 'Colapsar';
    }
  });
}

function inicializarNavegacion() {
  document.addEventListener('click', (e) => {
    const targetBtn = e.target.closest('[data-panel-target]');
    if (targetBtn) {
      cambiarModulo(targetBtn.dataset.panelTarget);
    }
  });

  document.addEventListener('cambiarModuloCliente', (e) => {
    if (e.detail?.modulo) cambiarModulo(e.detail.modulo);
  });

  window.addEventListener('popstate', (e) => {
    const mod = e.state?.modulo || resolverModuloDesdeURL();
    cambiarModulo(mod, false);
  });
}

async function mostrarVerificacion() {
  const { auth } = await import('@core/servicios/firebase.js');
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user || user.emailVerified) return;
  await user.reload();
  if (user.emailVerified) {
    await user.getIdToken(true);
    return;
  }
  const aviso = document.getElementById('verificarFicha');
  aviso.hidden = false;
  const btn = aviso.querySelector('button');
  const texto = aviso.querySelector('span');
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      const { sendEmailVerification } = await import('firebase/auth');
      await sendEmailVerification(user);
      texto.textContent = 'Abre el enlace de tu correo y vuelve aquí para ver tus citas.';
      btn.textContent = 'Ya verifiqué mi correo';
      btn.onclick = () => location.reload();
    } catch {
      texto.textContent = 'No se pudo enviar el enlace. Vuelve a intentarlo en unos minutos.';
    } finally { btn.disabled = false; }
  };
}

document.addEventListener('DOMContentLoaded', async () => {
  inicializarSesionUI();
  inicializarDropdowns();
  inicializarTemaYSidebar();
  inicializarNavegacion();
  await mostrarVerificacion().catch(() => console.warn('Verificación pendiente'));
  inicializarCitasCliente(cambiarModulo);
  inicializarPerfilCliente();
  inicializarDocumentosCliente();
  cambiarModulo(resolverModuloDesdeURL(), false);
});
