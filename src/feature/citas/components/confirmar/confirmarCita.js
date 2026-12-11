// src/feature/citas/components/confirmar/confirmarCita.js
// Controlador exclusivo para Confirmación de Cita sin login (?cita=...&t=...)

function formatearFechaAmigable(iso = '', lang = 'es') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '-';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (isNaN(dt.getTime())) return iso;
  const txt = new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(dt);
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

function formatearHoraAmigable(hm = '') {
  const m = String(hm || '').match(/^(\d{1,2}):(\d{2})/);
  if (!m) return hm || '-';
  let h = parseInt(m[1], 10);
  const min = m[2];
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${min} ${ampm}`;
}

function formatearFechaHoraConfirmacion(val, lang = 'es') {
  const d = val ? new Date(val) : new Date();
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(d);
}

function construirGoogleCalendarUrl({ cod, servicio, fecha, hora, modalidad }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return 'https://calendar.google.com/';
  const hm = String(hora || '19:30').match(/^(\d{1,2}):(\d{2})/);
  const hh = hm ? Number(hm[1]) : 19;
  const mm = hm ? Number(hm[2]) : 30;
  const [y, mo, da] = fecha.split('-').map(Number);
  const start = new Date(y, mo - 1, da, hh, mm);
  const end = new Date(start.getTime() + 50 * 60000);
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (dt) =>
    `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${servicio || 'Sesión Psicológica'} · Consultorio América (#${cod})`,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: `Sesión confirmada #${cod} (${modalidad || 'Virtual'}). Revisa tu correo para el enlace de acceso.`,
    location: modalidad || 'Consultorio Psicológico América'
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function decodificarTokenCita(t = '') {
  if (!t) return null;
  try {
    const b64 = t.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.padEnd(Math.ceil(b64.length / 4) * 4, '=');
    return JSON.parse(decodeURIComponent(escape(atob(pad))));
  } catch {
    return null;
  }
}

export function initConfirmarCita() {
  const shell = document.getElementById('citasWizardShell');
  const view = document.getElementById('ccConfirmView');
  if (!shell || !view || view.dataset.bound === '1') return false;

  const params = new URLSearchParams(window.location.search);
  const codigoUrl = (params.get('cita') || '').trim();
  const tokenUrl = (params.get('t') || '').trim();
  if (!codigoUrl || !tokenUrl) {
    shell.classList.remove('is-confirm-only');
    return false;
  }

  const info = decodificarTokenCita(tokenUrl);
  if (!info?.u) {
    shell.classList.remove('is-confirm-only');
    return false;
  }

  view.dataset.bound = '1';
  shell.classList.add('is-confirm-only');

  const lang = shell.dataset.lang || 'es';
  const workerUrl = shell.dataset.worker || 'https://correo.consultorioamerica.com';
  const wsNum = shell.dataset.ws || '51960332958';

  const cod = String(info.cod || codigoUrl);
  const primerNombre = String(info.fn || '').trim().split(/\s+/)[0] || '';
  const servicio = info.s || (lang === 'en' ? 'Psychological Session' : 'Sesión Psicológica');
  const fechaIso = info.f || '';
  const horaRaw = info.h || '19:30';
  const modalidad = info.mod || (lang === 'en' ? 'Online via Google Meet' : 'Virtual Vía Google Meet');

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  if (primerNombre) {
    setTxt(
      'ccHeroTitle',
      lang === 'en'
        ? `Hello ${primerNombre}! Your therapeutic space awaits`
        : `¡Hola ${primerNombre}! Qué alegría acompañarte`
    );
  }

  setTxt('ccCodigo', `#${cod}`);
  setTxt('ccServicio', servicio);
  setTxt('ccFecha', formatearFechaAmigable(fechaIso, lang));
  setTxt('ccHora', formatearHoraAmigable(horaRaw));
  setTxt('ccModalidad', modalidad);

  const gcalBtn = document.getElementById('ccBtnGcal');
  if (gcalBtn) {
    gcalBtn.setAttribute('href', construirGoogleCalendarUrl({ cod, servicio, fecha: fechaIso, hora: horaRaw, modalidad }));
  }

  const wsBtn = document.getElementById('ccBtnWs');
  if (wsBtn) {
    const msgWs = lang === 'en'
      ? `Hello Lic. Sofía, I confirmed my appointment #${cod} (${servicio}) for ${fechaIso} at ${horaRaw}. Thank you!`
      : `Hola Lic. Sofía, confirmé mi asistencia a la cita #${cod} (${servicio}) para el ${fechaIso} a las ${formatearHoraAmigable(horaRaw)}. ¡Muchas gracias!`;
    wsBtn.setAttribute('href', `https://wa.me/${wsNum}?text=${encodeURIComponent(msgWs)}`);
  }

  const btnConfirm = document.getElementById('citasConfirmBtn');
  const ctaPending = document.getElementById('ccCtaPending');
  const successBox = document.getElementById('ccSuccessBox');
  const stampEl = document.getElementById('ccConfirmStamp');
  const lblConfirming = view.dataset.confirming || 'Confirmando tu espacio...';
  const lblRetry = view.dataset.retry || 'Reintentar Confirmación';
  const lsKey = `wi_cita_conf_${info.u}_${cod}`;

  function mostrarConfirmada(fechaIsoConf = '') {
    if (ctaPending) ctaPending.style.display = 'none';
    const textoFH = formatearFechaHoraConfirmacion(fechaIsoConf, lang);
    if (stampEl && textoFH) {
      stampEl.textContent = lang === 'en'
        ? `Confirmed on ${textoFH}. Check your email for the access link.`
        : `Confirmada el ${textoFH}. Revisa tu correo para ver tu enlace de acceso.`;
    }
    successBox?.classList.add('is-visible');
  }

  try {
    const prev = localStorage.getItem(lsKey);
    if (prev) mostrarConfirmada(prev);
  } catch {}

  fetch(`/api/public/citas?cita=${encodeURIComponent(cod)}&u=${encodeURIComponent(info.u)}`)
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (data?.confirmada) {
        const ts = data.confirmadaEn || new Date().toISOString();
        try { localStorage.setItem(lsKey, ts); } catch {}
        mostrarConfirmada(ts);
      }
    })
    .catch(() => {});

  btnConfirm?.addEventListener('click', async () => {
    btnConfirm.disabled = true;
    btnConfirm.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>${lblConfirming}</span>`;
    try {
      const r = await fetch('/api/public/citas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accion: 'confirmar_paciente',
          codigo: cod,
          clienteUid: info.u,
          fechaCita: fechaIso,
          horaCita: horaRaw,
          servicioNombre: servicio,
          modalidad
        })
      });
      if (!r.ok) throw new Error('Confirm error');

      const ahoraIso = new Date().toISOString();
      try { localStorage.setItem(lsKey, ahoraIso); } catch {}

      fetch(workerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'confirmacion-cita',
          app: 'Consultorio Psicológico América',
          nombre: primerNombre || 'Paciente',
          asunto: `Cita #${cod} Confirmada por Paciente`,
          servicio,
          fecha: fechaIso,
          hora: horaRaw,
          modalidad,
          mensaje: `${primerNombre || 'El paciente'} confirmó su asistencia a la cita #${cod} (${servicio}) para el ${fechaIso} a las ${horaRaw}.`
        })
      }).catch(() => {});

      mostrarConfirmada(ahoraIso);
    } catch {
      btnConfirm.disabled = false;
      btnConfirm.innerHTML = `<i class="fa-solid fa-circle-check"></i> <span>${lblRetry}</span>`;
    }
  });

  return true;
}
