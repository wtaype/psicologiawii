// src/core/widev/gestos.js
// Motor de gestos moviles agnostico (widev) · Zero dependencias salvo ClientRouter de Astro.
// Todo se autodescubre del DOM: el dock (.dock a.dock-item) manda el orden, el swipe y el estado activo.
//  · Swipe izquierda/derecha  -> siguiente/anterior acceso del dock (ancla = scroll suave, ruta = navigate)
//  · Scroll-spy automatico (IntersectionObserver) -> marca is-active segun la seccion visible
//  · Auto-ocultar dock al bajar y mostrar al subir
//  · Haptica (navigator.vibrate) respetando prefers-reduced-motion

import { navigate } from 'astro:transitions/client';

const SEL_DOCK = '#dock';
const SEL_ITEMS = '#dock a.dock-item:not(.is-wa)';
const EXCLUIR = 'input, textarea, select, iframe, .no-swipe, [data-no-swipe]';

let estado = { x: 0, y: 0, t: 0, ok: false };
let io = null;

const reducir = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const items = () => Array.from(document.querySelectorAll(SEL_ITEMS));
const norm = (p) => (p || '/').replace(/\/$/, '') || '/';

function vibrar(ms = 12) {
  try { if (ms > 0 && !reducir()) navigator.vibrate?.(ms); } catch {}
}

function marcar(el) {
  items().forEach((a) => {
    const on = a === el;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  el?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: reducir() ? 'auto' : 'smooth' });
}

function indiceActual(lista) {
  const i = lista.findIndex((a) => a.classList.contains('is-active'));
  return i >= 0 ? i : 0;
}

/** Ir a un acceso del dock: ancla en home = scroll suave; resto = navegacion SPA */
export function irA(el) {
  if (!el) return;
  vibrar();
  const ancla = el.dataset.dockAncla;
  const enHome = !!ancla && norm(new URL(el.href, location.href).pathname) === norm(location.pathname);
  if (enHome) {
    const sec = document.querySelector(ancla);
    sec?.scrollIntoView({ behavior: reducir() ? 'auto' : 'smooth', block: 'start' });
    marcar(el);
    history.replaceState(null, '', ancla);
  } else {
    navigate(el.getAttribute('href'));
  }
}

function scrollSpy() {
  io?.disconnect();
  const lista = items().filter((a) => a.dataset.dockAncla);
  const secciones = lista.map((a) => document.querySelector(a.dataset.dockAncla)).filter(Boolean);
  if (!secciones.length || !('IntersectionObserver' in window)) return;
  io = new IntersectionObserver((entradas) => {
    entradas.forEach((en) => {
      if (!en.isIntersecting) return;
      marcar(lista.find((a) => a.dataset.dockAncla === `#${en.target.id}`));
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  secciones.forEach((s) => io.observe(s));
}

function autoOcultar() {
  if (window.__wiDockScroll) return;
  window.__wiDockScroll = true;
  let ultimo = window.scrollY;
  let pendiente = false;
  window.addEventListener('scroll', () => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false;
      const y = window.scrollY;
      const dock = document.querySelector(SEL_DOCK);
      if (dock && Math.abs(y - ultimo) > 8) dock.classList.toggle('dock-hide', y > ultimo && y > 120);
      ultimo = y;
    });
  }, { passive: true });
}

/** Un contenedor con scroll horizontal propio (carruseles, chips) no debe disparar swipe de pagina */
function enScrollHorizontal(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 4) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
  }
  return false;
}

export function iniciarGestosSwipe({ umbral = 60, borde = 24, vibracion = 12 } = {}) {
  if (typeof window === 'undefined') return;
  scrollSpy();
  document.addEventListener('astro:page-load', scrollSpy);
  autoOcultar();

  if (window.__wiGestosIniciados) return;
  window.__wiGestosIniciados = true;

  window.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    const bloqueado = e.touches.length !== 1 || e.target.closest?.(EXCLUIR) || enScrollHorizontal(e.target)
      || t.clientX < borde || t.clientX > window.innerWidth - borde; // respeta gesto "atras" del sistema
    estado = { x: t.clientX, y: t.clientY, t: Date.now(), ok: !bloqueado };
  }, { passive: true });

  window.addEventListener('touchend', (e) => {
    if (!estado.ok) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - estado.x;
    const dy = t.clientY - estado.y;
    estado.ok = false;
    if (Math.abs(dx) < umbral || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - estado.t > 500) return;

    const lista = items();
    if (!lista.length) return;
    const i = indiceActual(lista);
    const destino = lista[dx < 0 ? i + 1 : i - 1];
    if (destino) irA(destino);
  }, { passive: true });

  // Tap en el dock: misma logica (scroll suave en anclas + haptica) sin recargar
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('#dock a.dock-item');
    if (!a) return;
    if (a.dataset.dockAncla && norm(new URL(a.href, location.href).pathname) === norm(location.pathname)) {
      e.preventDefault();
      irA(a);
    } else vibrar(8);
  });
}
