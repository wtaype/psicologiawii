// src/core/widev/spin.js
// spin v10.5: Animación de estados de carga con stop() retornable y prevención de spinner duplicado

export const wiSpin = (btn, act = true, txt = '') => {
  const noop = () => {};
  noop.stop = noop;
  if (typeof document === 'undefined') return noop;

  let el = typeof btn === 'string' ? document.querySelector(btn) : btn;
  if (el && el.jquery) el = el[0];
  if (!el) return noop;

  if (act) {
    if (!el.getAttribute('data-txt')) {
      el.setAttribute('data-txt', el.innerHTML);
    }
    el.disabled = true;
    const loadingText = String(txt || 'Cargando...').trim();
    const tieneIcono = /fa-spin(?:ner)?/i.test(loadingText);
    el.innerHTML = tieneIcono
      ? loadingText
      : `${loadingText} <i class="fa-solid fa-spinner fa-spin spin_icon_margin"></i>`;

    const stop = () => wiSpin(el, false);
    stop.stop = stop;
    return stop;
  }

  el.disabled = false;
  const originalHTML = el.getAttribute('data-txt');
  if (originalHTML !== null) {
    el.innerHTML = originalHTML;
  } else if (txt) {
    el.textContent = txt;
  } else if (!el.innerHTML.trim()) {
    el.textContent = 'Continuar';
  }
  el.removeAttribute('data-txt');
  return noop;
};
