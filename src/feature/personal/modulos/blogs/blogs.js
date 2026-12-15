// src/feature/personal/modulos/blogs/blogs.js
// 🎯 Controlador Admin de Blogs (UUID id + postId 10001+ · 0 HTML duplicado · Delegación O(1) · Fechas Locales PC)
import { consultarJsonGemini, SCHEMA_BLOG_TRADUCCION } from '@servicios/gemini.js';
import { Notificacion as showNotificacion } from '@widev/mensajes.js';
import { wiSelect } from '@widev/wiselect.js';
import { wiTip } from '@widev/witip.js';
import { wicopy } from '@widev/copy.js';
import { wiInit } from '@widev/wiinit.js';
import { hoySlash } from '@widev/fecha.js';
import { datosNegocio } from '@/negocio.js';
import { leerD1 } from '@core/servicios/actualizar.js';
import { getUsuarioActivo } from '@servicios/firebase.js';
import {
  obtenerBlogs,
  guardarBlog,
  eliminarBlog,
  togglePinBlog,
  toggleEstadoBlog,
  obtenerPostsOpuestos,
  sincronizarConSemilla,
  reconciliarBlogsDesdeD1,
  generarSiguientePostId,
  validarDisponibilidadPostId,
  generarClusterUid,
  vincularPostsCluster,
  desvincularPostCluster,
  exportarBlogsMap,
  validarSlugBlog,
  resolverUrlCompleta
} from './dataBlogs.js';
import { mdToHtml, wiSanihtml, slugify, countWords } from '../../../blogs/lib/procesarmd.js';

let _lastNotifTxt = '', _lastNotifTs = 0;
function Notificacion(msg, tipo = 'info') {
  const now = Date.now();
  if (msg === _lastNotifTxt && now - _lastNotifTs < 1500) return;
  _lastNotifTxt = msg;
  _lastNotifTs = now;
  showNotificacion(msg, tipo);
}

const truncar = (txt = '', max = 30) => {
  const s = String(txt || '').trim();
  return s.length <= max ? s : `${s.slice(0, max).trimEnd()}...`;
};

const getAutorDefault = () => datosNegocio?.especialista || datosNegocio?.nombre || 'Autor';

const horaLocalSeg = (ts) => {
  const d = ts ? new Date(ts) : new Date();
  return Number.isFinite(d.getTime())
    ? d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
    : '—';
};

const MD_SNIPPETS = {
  bold: (s) => `**${s || 'texto en negrita'}**`,
  italic: (s) => `*${s || 'texto en cursiva'}*`,
  h2: (s) => `\n## ${s || 'Título de Sección'}\n`,
  h3: (s) => `\n### ${s || 'Subtítulo Clínico'}\n`,
  link: (s) => `[${s || 'texto del enlace'}](https://)`,
  quote: (s) => `\n> ${s || 'Cita clínica o reflexión'}\n`,
  code: (s) => `\`${s || 'código'}\``,
  table: () => `\n| Concepto | Detalle Clínico |\n| --- | --- |\n| Aspecto A | Explicación |\n| Aspecto B | Explicación |\n`,
  img: () => `\n![Descripción de la imagen](/imgwii/servicios/psicoterapia-pareja.webp)\n`,
  note: (s) => `\n> [!NOTE]\n> **Nota Clínica:** ${s || 'Escribe aquí la recomendación o apunte clínico.'}\n`,
  tip: (s) => `\n> [!TIP]\n> **Consejo Práctico:** ${s || 'Pauta para aplicar en el día a día.'}\n`,
  warning: (s) => `\n> [!WARNING]\n> **Advertencia:** ${s || 'Pauta de cuidado o alerta clínica.'}\n`
};

export function inicializarBlogs() {
  const root = document.getElementById('panel-blogs');
  if (!root) return;
  wiTip();

  const $ = (id) => document.getElementById(id);
  const btnTabRedactor = $('blBtnTabRedactor'), btnTabPublicaciones = $('blBtnTabPublicaciones');
  const viewRedactor = $('blViewRedactor'), viewPublicaciones = $('blViewPublicaciones');
  const formEditor = $('blFormEditor'), inId = $('blInputId'), inPostId = $('blInputPostId');
  const idStatusIndicator = $('blIdStatusIndicator');
  const inTitulo = $('blInputTitulo'), inSlug = $('blInputSlug'), inResumen = $('blInputResumen');
  const btnSlugAuto = $('blBtnSlugAuto'), slugStatusIndicator = $('blSlugStatusIndicator'), slugCounter = $('blSlugCounter');
  const inKeywords = $('blInputKeywords'), inContenido = $('blInputContenido');
  const inCategoria = $('blInputCategoria'), inAutor = $('blInputAutor');
  const inTagsInput = $('blInputTagsText'), boxTags = $('blBoxTagsChips');
  const inImagen = $('blInputImagen'), inImagenTop = $('blInputImagenTop');
  const inLang = $('blSelectLang'), inLangId = $('blSelectLangId');
  const inActivo = $('blCheckActivo'), inPin = $('blCheckPin');
  const btnSubmitPost = $('blBtnSubmitPost'), btnSubmitText = $('blBtnSubmitText'), btnSubmitIcon = $('blBtnSubmitIcon');
  const btnNuevoPost = $('blBtnNuevoPost'), btnSoloVincular = $('blBtnSoloVincular'), btnTraducirIA = $('blBtnTraducirIA');
  const langStatusBadge = $('blLangStatusBadge');
  const previewThumb = $('blPreviewThumb'), previewThumbTop = $('blPreviewThumbTop');
  const linkVerImagen = $('blLinkVerImagen'), linkVerImagenTop = $('blLinkVerImagenTop');
  const btnCopyImgThumb = $('blBtnCopyImgThumb'), btnCopyImgTop = $('blBtnCopyImgTop');
  const cntTitulo = $('blCntTitulo'), cntResumen = $('blCntResumen'), cntKeywords = $('blCntKeywords');
  const livePalabras = $('blLivePalabras'), liveLectura = $('blLiveLectura');
  const btnSubtabWrite = $('blSubtabWrite'), btnSubtabPreview = $('blSubtabPreview');
  const panelWrite = $('blPanelWrite'), panelPreview = $('blPanelPreview'), previewBody = $('blPreviewBody');
  const inSearch = $('blSearchInput'), selectCat = $('blSelectCategoriaFilter');
  const tableBody = $('blTablePublicacionesBody'), tableTotalBadge = $('blTableTotalBadge');
  const btnSyncSemillas = $('blBtnSyncSemillas'), btnExportarJson = $('blBtnExportarJson');
  const pillsLang = root.querySelectorAll('.bl-pill-btn[data-filter-lang]');

  if (root.dataset.blInitialized === 'true') return;
  root.dataset.blInitialized = 'true';

  let instSelectLang = null, instSelectLangId = null;
  let currentTags = [], isEditing = false, activeLangFilter = 'todos';
  let currentEditingUuid = '', currentClusterUid = '';

  function syncUrlParams(refId = '', tab = 'redactor') {
    const url = new URL(window.location.href);
    tab ? url.searchParams.set('tab', tab) : url.searchParams.delete('tab');
    refId ? url.searchParams.set('id', refId) : url.searchParams.delete('id');
    window.history.replaceState({}, '', url.toString());
  }

  function activarTab(tab = 'redactor', updateUrl = true) {
    const esRed = tab === 'redactor';
    btnTabRedactor?.classList.toggle('active', esRed);
    btnTabPublicaciones?.classList.toggle('active', !esRed);
    if (viewRedactor) viewRedactor.style.display = esRed ? 'block' : 'none';
    if (viewPublicaciones) viewPublicaciones.style.display = esRed ? 'none' : 'block';
    if (!esRed) renderizarPublicaciones();
    if (updateUrl) syncUrlParams(esRed ? (inPostId?.value || currentEditingUuid) : '', tab);
    wiTip();
  }

  btnTabRedactor?.addEventListener('click', () => activarTab('redactor', true));
  btnTabPublicaciones?.addEventListener('click', () => activarTab('publicaciones', true));

  // Validación del postId numérico (10001+) sin pisar jamás el UUID en inId
  function validarIdEnTiempoReal() {
    if (!inPostId) return true;
    const rawVal = inPostId.value.replace(/\D/g, '');
    inPostId.value = rawVal;
    const res = validarDisponibilidadPostId(rawVal, currentEditingUuid);
    if (idStatusIndicator) {
      idStatusIndicator.innerHTML = res.disponible
        ? '<i class="fa-solid fa-circle-check bl-id-icon is-available"></i>'
        : '<i class="fa-solid fa-circle-xmark bl-id-icon is-taken"></i>';
      idStatusIndicator.setAttribute('data-witip', res.disponible ? 'ID disponible' : res.mensaje);
    }
    wiTip();
    return res.disponible;
  }

  inPostId?.addEventListener('input', validarIdEnTiempoReal);
  inPostId?.addEventListener('blur', () => {
    inPostId.value = inPostId.value.trim().replace(/^0+/, '');
    if (inPostId.value) validarIdEnTiempoReal();
  });

  function validarSlugEnTiempoReal() {
    if (!inSlug) return true;
    const val = inSlug.value.trim();
    if (slugCounter) slugCounter.textContent = `${val.length}/70`;
    if (!val) {
      if (slugStatusIndicator) {
        slugStatusIndicator.className = 'bl-slug-status';
        slugStatusIndicator.innerHTML = '<i class="fa-regular fa-circle"></i>';
        slugStatusIndicator.setAttribute('data-witip', 'Escribe o genera un slug para validar disponibilidad');
      }
      wiTip();
      return false;
    }
    const res = validarSlugBlog(val, inLang?.value || 'es', currentEditingUuid);
    if (slugStatusIndicator) {
      slugStatusIndicator.className = `bl-slug-status ${res.disponible ? 'is-available' : 'is-taken'}`;
      slugStatusIndicator.innerHTML = res.disponible
        ? '<i class="fa-solid fa-circle-check"></i>'
        : '<i class="fa-solid fa-circle-xmark"></i>';
      slugStatusIndicator.setAttribute('data-witip', res.mensaje);
    }
    wiTip();
    return res.disponible;
  }

  btnSlugAuto?.addEventListener('click', () => {
    if (!inSlug) return;
    inSlug.dataset.manualEdited = 'false';
    inSlug.value = slugify(inTitulo?.value || '');
    validarSlugEnTiempoReal();
  });
  window.addEventListener('wi:servicios-actualizado', validarSlugEnTiempoReal);

  function actualizarEstadoVinculacion(post) {
    if (btnTraducirIA) {
      btnTraducirIA.disabled = false;
      btnTraducirIA.classList.add('is-ready');
    }
    if (!post?.id) {
      btnTraducirIA?.setAttribute('data-witip', 'Auto-guardará el borrador y traducirá con Gemini IA');
      if (langStatusBadge) { langStatusBadge.style.display = 'none'; langStatusBadge.innerHTML = ''; }
      wiTip();
      return;
    }

    currentClusterUid = post.langId || '';
    const hermano = currentClusterUid
      ? obtenerBlogs().find((b) => b.langId === currentClusterUid && b.id !== post.id)
      : null;
    const targetLang = (post.lang || 'es') === 'es' ? 'en' : 'es';

    if (hermano) {
      btnTraducirIA?.setAttribute('data-witip', `Actualizar traducción existente con Gemini IA (ID: ${hermano.postId})`);
      if (langStatusBadge) {
        langStatusBadge.style.display = 'flex';
        langStatusBadge.className = 'bl-lang-status-wrap is-linked';
        langStatusBadge.innerHTML = `<i class="fa-solid fa-circle-check"></i><span>Vinculado con [${(hermano.lang || 'en').toUpperCase()}] ID: <strong>${hermano.postId}</strong></span>`;
      }
    } else {
      btnTraducirIA?.setAttribute('data-witip', `Traducir al ${targetLang === 'en' ? 'inglés' : 'español'} y vincular con IA`);
      if (langStatusBadge) {
        langStatusBadge.style.display = 'flex';
        langStatusBadge.className = 'bl-lang-status-wrap is-unlinked';
        langStatusBadge.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i><span>Sin versión en ${targetLang === 'en' ? 'inglés' : 'español'}. Usa "Traducir" o vincula una existente.</span>`;
      }
    }
    wiTip();
  }

  function actualizarSelectorLangId(selectedLang = 'es', clusterUid = '') {
    if (!inLangId) return;
    instSelectLangId?.destroy?.();
    instSelectLangId = null;

    const opuestos = obtenerPostsOpuestos(selectedLang);
    inLangId.innerHTML = `<option value="">-- Sin vincular (Base original) --</option>`;
    let preselectedId = '';

    for (const p of opuestos) {
      const opt = document.createElement('option');
      opt.value = p.id;
      const linked = Boolean(clusterUid && p.langId === clusterUid);
      if (linked) { opt.selected = true; preselectedId = p.id; }
      opt.textContent = `${p.postId} - [${(p.lang || 'en').toUpperCase()}] ${p.titulo}${linked ? ' (Vinculado)' : ''}`;
      inLangId.appendChild(opt);
    }

    if (wiSelect) {
      instSelectLangId = wiSelect(inLangId, {
        placeholder: '-- Sin vincular (Base original) --',
        searchPlaceholder: 'Buscar por ID (ej: 10002) o título...'
      });
      if (preselectedId) instSelectLangId?.setValue(preselectedId);
    }
  }

  if (inLang && wiSelect) {
    instSelectLang = wiSelect(inLang, {
      placeholder: 'Selecciona idioma...',
      searchPlaceholder: 'Buscar idioma...',
      onChange: (val) => {
        actualizarSelectorLangId(val, currentClusterUid || '');
        validarSlugEnTiempoReal();
        if (btnSubtabPreview?.classList.contains('active')) switchSubtab('preview');
      }
    });
  }

  btnSoloVincular?.addEventListener('click', async () => {
    if (!currentEditingUuid) {
      Notificacion('Guarda o publica primero el artículo antes de vincular.', 'warning');
      return;
    }
    const partnerId = inLangId?.value;
    if (!partnerId) {
      await desvincularPostCluster(currentEditingUuid);
      const act = obtenerBlogs().find((b) => b.id === currentEditingUuid);
      actualizarEstadoVinculacion(act);
      actualizarSelectorLangId(act?.lang || 'es', act?.langId || '');
      Notificacion('Vínculo desasociado en local y D1.', 'info');
      return;
    }
    const partnerPost = obtenerBlogs().find((b) => b.id === partnerId || b.postId === partnerId);
    if (!partnerPost) return Notificacion('No se encontró el artículo seleccionado.', 'error');

    const clusterUid = await vincularPostsCluster(currentEditingUuid, partnerPost.id);
    const act = obtenerBlogs().find((b) => b.id === currentEditingUuid);
    actualizarEstadoVinculacion(act);
    actualizarSelectorLangId(act?.lang || 'es', clusterUid);
    renderizarPublicaciones();
    Notificacion(`¡Artículo vinculado con "${partnerPost.titulo}"!`, 'success');
  });

  function setEstadoBotonSubmit(esActualizar, tip = '') {
    if (btnSubmitText) btnSubmitText.textContent = esActualizar ? 'Actualizar' : 'Publicar';
    if (btnSubmitIcon) btnSubmitIcon.className = esActualizar ? 'fa-solid fa-floppy-disk' : 'fa-solid fa-paper-plane';
    btnSubmitPost?.setAttribute('data-witip', tip || (esActualizar ? 'Guardar cambios del artículo' : 'Publicar artículo en vivo y en D1'));
  }

  // Construye payload limpio 100% camelCase (23 columnas, 0 activo redundante, 0 HTML)
  function leerPayloadFormulario({ postId, clusterUid, estado }) {
    const tituloVal = inTitulo?.value.trim() || '';
    const kwRaw = inKeywords?.value.trim() || '';
    const contenidoMD = inContenido?.value.trim() || '';
    const imagen = inImagen?.value.trim() || '/smile.avif';
    return {
      id: currentEditingUuid || '',
      postId,
      slug: slugify(inSlug?.value.trim() || tituloVal),
      lang: inLang?.value || 'es',
      langId: clusterUid,
      estado,
      pin: Boolean(inPin?.checked),
      userId: getUsuarioActivo()?.uid || '',
      autor: inAutor?.value.trim() || getAutorDefault(),
      titulo: tituloVal,
      descripcion: inResumen?.value.trim() || '',
      categoria: inCategoria?.value.trim() || 'General',
      imagen,
      imagenTop: inImagenTop?.value.trim() || imagen,
      tags: [...currentTags],
      keywords: kwRaw ? kwRaw.split(',').map((s) => s.trim()).filter(Boolean) : [...currentTags],
      contenidoMD
    };
  }

  async function traducirArticuloConIA() {
    const tituloCheck = inTitulo?.value.trim() || '';
    const mdCheck = inContenido?.value.trim() || '';
    if (tituloCheck.length < 5 || mdCheck.length < 20) {
      return Notificacion('Completa un título (5+ chars) y contenido Markdown (20+ chars) antes de traducir.', 'warning');
    }

    let blogs = obtenerBlogs();
    let currentPost = currentEditingUuid ? blogs.find((b) => b.id === currentEditingUuid) : null;

    if (!currentPost) {
      if (!validarIdEnTiempoReal()) return Notificacion('Verifica el ID de publicación antes de traducir.', 'error');
      currentClusterUid = currentClusterUid || generarClusterUid();
      currentPost = await guardarBlog(leerPayloadFormulario({
        postId: (inPostId?.value || generarSiguientePostId(blogs)).trim(),
        clusterUid: currentClusterUid,
        estado: 'borrador'
      }), { forzarWrite: true });
      isEditing = true;
      currentEditingUuid = currentPost.id;
      if (inId) inId.value = currentPost.id;
      if (inPostId) inPostId.value = currentPost.postId;
      blogs = obtenerBlogs();
    }

    const curLang = inLang?.value || currentPost.lang || 'es';
    const targetLang = curLang === 'es' ? 'en' : 'es';
    const targetLangName = targetLang === 'en' ? 'Inglés' : 'Español';

    if (btnTraducirIA) {
      btnTraducirIA.disabled = true;
      btnTraducirIA.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>Traduciendo...</span>`;
    }
    Notificacion(`Traduciendo artículo al ${targetLangName} con Gemini IA...`, 'info');

    const liveForm = leerPayloadFormulario({
      postId: currentPost.postId,
      clusterUid: currentPost.langId || currentClusterUid || generarClusterUid(),
      estado: currentPost.estado
    });

    const promptTraduccion = `Traduce este artículo clínico de ${curLang.toUpperCase()} a ${targetLang.toUpperCase()} (${targetLangName}).
Mantén intacta toda la sintaxis Markdown (##, ###, **, listas, tablas, URLs de imágenes ![alt](url), bloques > [!NOTE], > [!TIP], > [!WARNING]) y el tono profesional empático.
Adapta titulo (<= 60 chars), slug SEO limpio ASCII (solo minúsculas y guiones), resumen (<= 200 chars), keywords y tags al idioma destino.

JSON Origen (${curLang}):
${JSON.stringify({
  titulo: liveForm.titulo,
  slug: liveForm.slug,
  resumen: liveForm.descripcion,
  keywords: liveForm.keywords,
  categoria: liveForm.categoria,
  tags: liveForm.tags,
  contenido: liveForm.contenidoMD
})}`;

    try {
      const data = await consultarJsonGemini({
        prompt: promptTraduccion,
        systemInstruction: 'Eres psicólogo clínico y redactor SEO bilingüe (ES/EN). Devuelve EXCLUSIVAMENTE JSON válido respetando el esquema.',
        responseSchema: SCHEMA_BLOG_TRADUCCION,
        thinkingLevel: 'LOW',
        timeoutMs: 55000
      });
      if (!data?.titulo) throw new Error('La respuesta de Gemini no contiene los campos requeridos');

      const clusterUid = currentPost.langId || liveForm.langId;
      let counterpart = blogs.find((b) => b.langId === clusterUid && b.lang === targetLang && b.id !== currentPost.id);
      const kwList = typeof data.keywords === 'string'
        ? data.keywords.split(',').map((s) => s.trim()).filter(Boolean)
        : (Array.isArray(data.keywords) ? data.keywords : []);

      const baseTraducida = {
        slug: slugify(data.slug || data.titulo),
        lang: targetLang,
        langId: clusterUid,
        titulo: data.titulo,
        descripcion: data.resumen || '',
        categoria: data.categoria || liveForm.categoria,
        imagen: liveForm.imagen,
        imagenTop: liveForm.imagenTop,
        tags: Array.isArray(data.tags) ? data.tags : liveForm.tags,
        keywords: kwList,
        contenidoMD: data.contenido || ''
      };

      counterpart = counterpart
        ? await guardarBlog({ ...counterpart, ...baseTraducida }, { forzarWrite: true })
        : await guardarBlog({
            ...baseTraducida,
            id: crypto.randomUUID(),
            postId: generarSiguientePostId(blogs),
            estado: 'borrador',
            pin: Boolean(currentPost.pin),
            userId: getUsuarioActivo()?.uid || '',
            autor: liveForm.autor
          }, { forzarWrite: true });

      cargarParaEditar(counterpart.id, { silent: false });
      renderizarPublicaciones();
      Notificacion(`✨ ¡Traducción creada en Borrador (ID: ${counterpart.postId})!`, 'success');
    } catch (err) {
      Notificacion('Error al traducir: ' + (err.message || 'Consulta fallida'), 'error');
    } finally {
      if (btnTraducirIA) {
        btnTraducirIA.disabled = false;
        btnTraducirIA.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> <span>Traducir</span>';
      }
      wiTip();
    }
  }

  btnTraducirIA?.addEventListener('click', traducirArticuloConIA);

  function actualizarContadores() {
    if (inTitulo && cntTitulo) cntTitulo.textContent = `${inTitulo.value.length}/60`;
    if (inResumen && cntResumen) cntResumen.textContent = `${inResumen.value.length}/200`;
    if (inKeywords && cntKeywords) cntKeywords.textContent = `${inKeywords.value.length}/160`;
    if (inContenido) {
      const { words, min } = countWords(inContenido.value);
      if (livePalabras) livePalabras.textContent = `${words} palabras`;
      if (liveLectura) liveLectura.textContent = `${min} min de lectura`;
    }
  }

  inTitulo?.addEventListener('input', () => {
    if (inSlug && inSlug.dataset.manualEdited !== 'true') {
      inSlug.value = slugify(inTitulo.value);
      validarSlugEnTiempoReal();
    }
    actualizarContadores();
  });
  inSlug?.addEventListener('input', () => {
    if (inSlug) inSlug.dataset.manualEdited = 'true';
    validarSlugEnTiempoReal();
  });
  inResumen?.addEventListener('input', actualizarContadores);
  inKeywords?.addEventListener('input', actualizarContadores);
  inContenido?.addEventListener('input', actualizarContadores);

  function switchSubtab(sub = 'write') {
    const esPrev = sub === 'preview';
    btnSubtabWrite?.classList.toggle('active', !esPrev);
    btnSubtabPreview?.classList.toggle('active', esPrev);
    if (panelWrite) panelWrite.style.display = esPrev ? 'none' : 'block';
    if (panelPreview) panelPreview.style.display = esPrev ? 'block' : 'none';
    if (esPrev && previewBody && inContenido) {
      previewBody.innerHTML = wiSanihtml(mdToHtml(inContenido.value, inLang?.value || 'es'));
    }
  }

  btnSubtabWrite?.addEventListener('click', () => switchSubtab('write'));
  btnSubtabPreview?.addEventListener('click', () => switchSubtab('preview'));

  // Barra Markdown delegada en 1 solo listener
  root.addEventListener('click', (e) => {
    const tool = e.target.closest('.bl-tool[data-cmd]');
    if (!tool || !inContenido) return;
    const fn = MD_SNIPPETS[tool.dataset.cmd];
    if (!fn) return;
    const { selectionStart: s, selectionEnd: end, value } = inContenido;
    inContenido.setRangeText(fn(value.substring(s, end)), s, end, 'end');
    inContenido.focus();
    actualizarContadores();
  });

  function renderTags() {
    if (!boxTags) return;
    if (!currentTags.length) {
      boxTags.innerHTML = `<span class="bl-tags-empty"><i class="fa-solid fa-tags"></i> Sin etiquetas asignadas</span>`;
      return;
    }
    boxTags.innerHTML = currentTags.map((tag, idx) => `
      <span class="bl-tag-chip">
        <span class="bl-tag-hash">#</span><span class="bl-tag-text">${tag}</span>
        <button type="button" class="bl-tag-del" data-tag-idx="${idx}" title="Eliminar #${tag}">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </span>`).join('');
  }

  boxTags?.addEventListener('click', (e) => {
    const del = e.target.closest('[data-tag-idx]');
    if (!del) return;
    const i = parseInt(del.dataset.tagIdx, 10);
    if (!isNaN(i)) { currentTags.splice(i, 1); renderTags(); }
  });

  inTagsInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const val = inTagsInput.value.replace(/#/g, '').trim().toLowerCase();
      if (val && !currentTags.includes(val)) { currentTags.push(val); renderTags(); }
      inTagsInput.value = '';
    }
  });

  function actualizarPrevisualizacionImagenes() {
    const urlMin = inImagen?.value.trim() || '/smile.avif';
    const urlTop = inImagenTop?.value.trim() || urlMin;
    if (previewThumb) previewThumb.src = urlMin;
    if (previewThumbTop) previewThumbTop.src = urlTop;
    if (linkVerImagen) linkVerImagen.href = resolverUrlCompleta(urlMin);
    if (linkVerImagenTop) linkVerImagenTop.href = resolverUrlCompleta(urlTop);
  }

  inImagen?.addEventListener('input', actualizarPrevisualizacionImagenes);
  inImagenTop?.addEventListener('input', actualizarPrevisualizacionImagenes);
  inActivo?.addEventListener('change', () => setEstadoBotonSubmit(inActivo.checked && isEditing));

  btnCopyImgThumb?.addEventListener('click', () =>
    wicopy(resolverUrlCompleta(inImagen?.value.trim() || '/smile.avif'), btnCopyImgThumb)
  );
  btnCopyImgTop?.addEventListener('click', () =>
    wicopy(resolverUrlCompleta(inImagenTop?.value.trim() || inImagen?.value.trim() || '/smile.avif'), btnCopyImgTop)
  );

  btnNuevoPost?.addEventListener('click', () => {
    if ((inTitulo?.value.trim() || inContenido?.value.trim()) && !confirm('¿Descartar los cambios actuales e iniciar una nueva publicación?')) return;
    limpiarFormulario();
    Notificacion('Nuevo borrador listo para redactar.', 'info');
  });

  function limpiarFormulario() {
    isEditing = false;
    currentEditingUuid = '';
    const nextPostId = generarSiguientePostId(obtenerBlogs());
    currentClusterUid = generarClusterUid();

    if (inId) inId.value = '';
    if (inPostId) inPostId.value = nextPostId;
    validarIdEnTiempoReal();

    if (inTitulo) inTitulo.value = '';
    if (inSlug) { inSlug.value = ''; inSlug.dataset.manualEdited = 'false'; }
    validarSlugEnTiempoReal();
    if (inResumen) inResumen.value = '';
    if (inKeywords) inKeywords.value = '';
    if (inContenido) inContenido.value = '';
    if (inCategoria) inCategoria.value = 'General';
    if (inAutor) inAutor.value = getAutorDefault();
    if (inImagen) inImagen.value = resolverUrlCompleta('/smile.avif');
    if (inImagenTop) inImagenTop.value = resolverUrlCompleta('/smile.avif');
    if (inActivo) inActivo.checked = false;
    if (inPin) inPin.checked = false;

    setEstadoBotonSubmit(false, 'Publicar artículo en vivo y en D1');
    instSelectLang ? instSelectLang.setValue('es') : (inLang && (inLang.value = 'es'));

    currentTags = [];
    renderTags();
    actualizarPrevisualizacionImagenes();
    actualizarSelectorLangId('es', currentClusterUid);
    actualizarContadores();
    actualizarEstadoVinculacion(null);
  }

  formEditor?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validarIdEnTiempoReal()) {
      inPostId?.focus();
      return Notificacion('El ID ingresado ya está en uso o no es válido.', 'error');
    }
    if (!validarSlugEnTiempoReal()) {
      inSlug?.focus();
      return Notificacion(slugStatusIndicator?.getAttribute('data-witip') || 'El slug ya está en uso en otro artículo o servicio.', 'error');
    }
    if (!inTitulo?.value.trim() || !inContenido?.value.trim()) {
      return Notificacion('Debes completar el título y el contenido del artículo.', 'warning');
    }

    const candidatePostId = (inPostId?.value || '').trim();
    const clusterUid = currentClusterUid || generarClusterUid();
    const esPublicado = btnSubmitText?.textContent === 'Publicar' ? true : Boolean(inActivo?.checked ?? true);
    if (inActivo) inActivo.checked = esPublicado;

    const guardado = await guardarBlog(leerPayloadFormulario({
      postId: candidatePostId,
      clusterUid,
      estado: esPublicado ? 'publicado' : 'borrador'
    }), { forzarWrite: true });

    isEditing = true;
    currentEditingUuid = guardado.id;
    if (inId) inId.value = guardado.id;
    if (inPostId) inPostId.value = guardado.postId;

    if (inLangId?.value) await vincularPostsCluster(guardado.id, inLangId.value);

    validarIdEnTiempoReal();
    setEstadoBotonSubmit(esPublicado, 'Guardar cambios del artículo');
    syncUrlParams(guardado.postId || guardado.id, 'redactor');
    actualizarEstadoVinculacion(guardado);
    actualizarSelectorLangId(guardado.lang, guardado.langId);
    renderizarPublicaciones();
  });

  function cargarParaEditar(idOrPostId, { silent = false } = {}) {
    const idRaw = String(idOrPostId || '').trim();
    const idNum = /^\d+$/.test(idRaw) ? String(parseInt(idRaw, 10)) : idRaw;
    const post = obtenerBlogs().find((b) =>
      b.id === idRaw || b.postId === idRaw || b.postId === idNum || (idNum === '1' && b.postId === '10001')
    );
    if (!post) return;

    isEditing = true;
    currentEditingUuid = post.id;
    activarTab('redactor', false);

    if (inId) inId.value = post.id;
    if (inPostId) inPostId.value = post.postId;
    validarIdEnTiempoReal();

    if (inTitulo) inTitulo.value = post.titulo;
    if (inSlug) { inSlug.value = post.slug; inSlug.dataset.manualEdited = 'true'; }
    validarSlugEnTiempoReal();
    if (inResumen) inResumen.value = post.descripcion || '';
    if (inKeywords) inKeywords.value = Array.isArray(post.keywords) ? post.keywords.join(', ') : '';
    if (inContenido) inContenido.value = post.contenidoMD || '';
    if (inCategoria) inCategoria.value = post.categoria || 'General';
    if (inAutor) inAutor.value = post.autor || getAutorDefault();
    if (inImagen) inImagen.value = resolverUrlCompleta(post.imagen || '/smile.avif');
    if (inImagenTop) inImagenTop.value = resolverUrlCompleta(post.imagenTop || post.imagen || '/smile.avif');

    const esBorrador = post.estado !== 'publicado';
    if (inActivo) inActivo.checked = !esBorrador;
    if (inPin) inPin.checked = Boolean(post.pin);
    setEstadoBotonSubmit(!esBorrador, esBorrador ? 'Publicar este borrador en vivo y en D1' : 'Guardar cambios del artículo publicado');

    instSelectLang ? instSelectLang.setValue(post.lang || 'es') : (inLang && (inLang.value = post.lang || 'es'));

    currentTags = Array.isArray(post.tags) ? [...post.tags] : [];
    renderTags();
    actualizarPrevisualizacionImagenes();
    actualizarSelectorLangId(post.lang || 'es', post.langId || '');
    actualizarContadores();
    actualizarEstadoVinculacion(post);
    syncUrlParams(post.postId || post.id, 'redactor');
    switchSubtab('write');

    if (!silent) Notificacion(`Editando: "${post.titulo}" (#${post.postId})`, 'info');
  }

  function renderizarPublicaciones() {
    const blogs = obtenerBlogs();
    const query = (inSearch?.value || '').toLowerCase().trim();
    const cat = selectCat?.value || 'todas';

    const filtrados = blogs.filter((b) => {
      const matchLang = activeLangFilter === 'todos' || b.lang === activeLangFilter;
      const matchCat = cat === 'todas' || b.categoria === cat;
      const matchQuery = !query ||
        b.id?.toLowerCase().includes(query) ||
        b.postId?.includes(query) ||
        b.titulo.toLowerCase().includes(query) ||
        b.slug.toLowerCase().includes(query) ||
        b.descripcion.toLowerCase().includes(query);
      return matchLang && matchCat && matchQuery;
    });

    if (tableTotalBadge) {
      tableTotalBadge.textContent = `${filtrados.length} ${filtrados.length === 1 ? 'publicación' : 'publicaciones'}`;
    }
    if (!tableBody) return;

    if (!filtrados.length) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center; padding:48px 20px;">
            <i class="fa-solid fa-folder-open" style="font-size:2.2rem; color:var(--muted); margin-bottom:10px; display:block;"></i>
            <strong style="color:var(--ink); font-size:14.5px;">No se encontraron publicaciones</strong>
            <p style="color:var(--muted); font-size:12.5px; margin:4px 0 14px 0;">Intenta con otro término o crea una nueva publicación.</p>
            <button type="button" class="bl-btn-sec" data-table-action="new">
              <i class="fa-solid fa-plus"></i> Redactar Nueva Publicación
            </button>
          </td>
        </tr>`;
      return;
    }

    tableBody.innerHTML = filtrados.map((b) => {
      const publicUrl = b.lang && b.lang !== 'es' ? `/${b.lang}/${b.slug}` : `/${b.slug}`;
      const tituloTruncado = truncar(b.titulo, 30);
      const slugTruncado = truncar(publicUrl, 28);
      const fechaFmt = b.publicado || hoySlash(new Date(b.creado || Date.now()));
      const horaFmt = horaLocalSeg(b.actualizado || b.creado);

      const esPub = b.estado === 'publicado';
      const partner = b.langId ? blogs.find((x) => x.langId === b.langId && x.id !== b.id) : null;
      const partnerPub = partner?.estado === 'publicado';
      const partnerUrl = partner ? (partner.lang !== 'es' ? `/${partner.lang}/${partner.slug}` : `/${partner.slug}`) : '';

      const partnerInfo = partner
        ? `<div class="bl-partner-pill-group">
             <button type="button" class="bl-badge-linked-btn" data-edit-id="${partner.id}" data-witip="Editar versión [${(partner.lang || 'en').toUpperCase()}]: ${partner.titulo}" data-wtipo="top">
               <span class="bl-partner-tag">${(partner.lang || 'en').toUpperCase()}</span>
               <span class="bl-partner-id-text">#${partner.postId}</span>
               <i class="fa-solid fa-pen-to-square bl-partner-edit-icon"></i>
             </button>
             ${partnerPub ? `<a href="${partnerUrl}" target="_blank" rel="noopener noreferrer" data-astro-prefetch="false" class="bl-link-partner-web" data-witip="Abrir versión [${(partner.lang || 'en').toUpperCase()}]" data-wtipo="top"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>` : ''}
           </div>`
        : `<button type="button" class="bl-badge-action-vincular" data-vincular-id="${b.id}" data-witip="Vincular o traducir versión en otro idioma" data-wtipo="top">
             <i class="fa-solid fa-link-slash"></i><span>Sin versión</span><span class="bl-vincular-cta">+ Vincular</span>
           </button>`;

      const thumbEl = esPub
        ? `<a href="${publicUrl}" target="_blank" rel="noopener noreferrer" data-astro-prefetch="false" class="bl-table-thumb-link" data-witip="Abrir artículo" data-wtipo="top"><img src="${b.imagen || '/smile.avif'}" alt="${b.titulo}" class="bl-table-thumb" loading="lazy" /></a>`
        : `<span role="button" class="bl-table-thumb-link" data-edit-id="${b.id}" data-witip="Borrador — clic para editar" data-wtipo="top"><img src="${b.imagen || '/smile.avif'}" alt="${b.titulo}" class="bl-table-thumb" loading="lazy" /></span>`;
      const titleEl = esPub
        ? `<a href="${publicUrl}" target="_blank" rel="noopener noreferrer" data-astro-prefetch="false" class="bl-table-title-link" title="${b.titulo}" data-witip="${b.titulo}" data-wtipo="top"><strong class="bl-table-title">${tituloTruncado}</strong></a>`
        : `<span role="button" class="bl-table-title-link" data-edit-id="${b.id}" title="${b.titulo}" data-witip="${b.titulo} (Borrador)" data-wtipo="top"><strong class="bl-table-title">${tituloTruncado}</strong></span>`;
      const slugEl = esPub
        ? `<a href="${publicUrl}" target="_blank" rel="noopener noreferrer" data-astro-prefetch="false" class="bl-table-slug-link" title="${publicUrl}" data-witip="Abrir: ${publicUrl}" data-wtipo="top"><span class="bl-table-id-badge">ID: ${b.postId}</span><span class="bl-table-slug-text">· ${slugTruncado}</span><i class="fa-solid fa-arrow-up-right-from-square bl-slug-open-icon"></i></a>`
        : `<span role="button" class="bl-table-slug-link" data-edit-id="${b.id}" data-witip="UUID: ${b.id}" data-wtipo="top"><span class="bl-table-id-badge">ID: ${b.postId}</span><span class="bl-table-slug-text">· ${slugTruncado}</span></span>`;

      return `
        <tr data-post-id="${b.id}">
          <td><div class="bl-table-post-cell">${thumbEl}<div class="bl-table-info">${titleEl}${slugEl}</div></div></td>
          <td>
            <div class="bl-table-lang-stack">
              <span class="bl-badge-primary-lang ${b.lang === 'en' ? 'is-en' : 'is-es'}"><i class="fa-solid fa-globe"></i><span>${b.lang === 'en' ? 'English (EN)' : 'Español (ES)'}</span></span>
              ${partnerInfo}
            </div>
          </td>
          <td>
            <div class="bl-table-date-col">
              <span class="bl-table-date-text" title="Fecha local de publicación"><i class="fa-regular fa-calendar"></i>${fechaFmt}</span>
              <span class="bl-table-time-text" title="Hora local de tu PC"><i class="fa-regular fa-clock"></i>${horaFmt}</span>
            </div>
          </td>
          <td><span class="bl-metric-single views"><i class="fa-regular fa-eye"></i> <span>${(b.vistas || 0).toLocaleString()}</span></span></td>
          <td><span class="bl-metric-single likes"><i class="fa-solid fa-heart"></i> <span>${(b.likes || 0).toLocaleString()}</span></span></td>
          <td>
            <div style="display:flex; align-items:center;">
              <button type="button" class="bl-badge-status ${esPub ? 'bl-badge-active' : 'bl-badge-draft'}" data-toggle-id="${b.id}" data-witip="Cambiar entre Borrador y Publicado" data-wtipo="top">${esPub ? 'Publicado' : 'Borrador'}</button>
              ${b.pin ? '<span class="bl-badge-pin" data-witip="Fijado en portada" data-wtipo="top"><i class="fa-solid fa-thumbtack"></i></span>' : ''}
            </div>
          </td>
          <td style="text-align:right;">
            <div class="bl-table-actions">
              <button type="button" class="bl-action-btn" data-edit-id="${b.id}" data-witip="Editar artículo" data-wtipo="top"><i class="fa-solid fa-pen-to-square"></i> Editar</button>
              <button type="button" class="bl-action-btn" data-pin-id="${b.id}" data-witip="${b.pin ? 'Quitar Pin' : 'Fijar en Portada'}" data-wtipo="top"><i class="fa-solid fa-thumbtack" style="${b.pin ? 'color:var(--brand-primary, #104356);' : ''}"></i></button>
              <button type="button" class="bl-action-btn btn-del" data-del-id="${b.id}" data-witip="Eliminar publicación" data-wtipo="top"><i class="fa-solid fa-trash-can"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');

    wiTip();
  }

  // Delegación O(1) para toda la tabla de publicaciones (0 listeners recreados en cada búsqueda)
  tableBody?.addEventListener('click', async (e) => {
    const newBtn = e.target.closest('[data-table-action="new"]');
    if (newBtn) { limpiarFormulario(); activarTab('redactor', true); return; }

    const vincBtn = e.target.closest('[data-vincular-id]');
    if (vincBtn) {
      cargarParaEditar(vincBtn.dataset.vincularId, { silent: false });
      activarTab('redactor', true);
      setTimeout(() => {
        const card = $('blSelectLangId')?.closest('.bl-card');
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.classList.add('bl-highlight-pulse');
          setTimeout(() => card.classList.remove('bl-highlight-pulse'), 2500);
        }
        Notificacion('Selecciona un artículo en "Vincular Artículo" o pulsa "Traducir".', 'info');
      }, 150);
      return;
    }

    const editBtn = e.target.closest('[data-edit-id]');
    if (editBtn) { cargarParaEditar(editBtn.dataset.editId, { silent: false }); activarTab('redactor', true); return; }

    const toggleBtn = e.target.closest('[data-toggle-id]');
    if (toggleBtn) { await toggleEstadoBlog(toggleBtn.dataset.toggleId); renderizarPublicaciones(); return; }

    const pinBtn = e.target.closest('[data-pin-id]');
    if (pinBtn) {
      const act = await togglePinBlog(pinBtn.dataset.pinId);
      Notificacion(act?.pin ? 'Artículo fijado en portada.' : 'Artículo desanclado de portada.', 'info');
      renderizarPublicaciones();
      return;
    }

    const delBtn = e.target.closest('[data-del-id]');
    if (delBtn) {
      const id = delBtn.dataset.delId;
      const target = obtenerBlogs().find((b) => b.id === id);
      if (id && confirm(`¿Eliminar permanentemente "${target?.titulo || id}" (#${target?.postId || id})?`)) {
        eliminarBlog(id);
        Notificacion('Publicación eliminada con éxito.', 'warning');
        renderizarPublicaciones();
      }
    }
  });

  inSearch?.addEventListener('input', renderizarPublicaciones);
  selectCat?.addEventListener('change', renderizarPublicaciones);

  pillsLang.forEach((pill) => {
    pill.addEventListener('click', () => {
      pillsLang.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      activeLangFilter = pill.getAttribute('data-filter-lang') || 'todos';
      renderizarPublicaciones();
    });
  });

  btnSyncSemillas?.addEventListener('click', () => {
    sincronizarConSemilla();
    renderizarPublicaciones();
    Notificacion('¡Artículos sincronizados desde semillas!', 'success');
  });

  btnExportarJson?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(exportarBlogsMap(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: 'blogs.json' });
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    Notificacion('¡Archivo blogs.json descargado!', 'success');
  });

  const params = new URLSearchParams(window.location.search);
  const idParam = params.get('id');
  const tabParam = params.get('tab');

  if (idParam) cargarParaEditar(idParam, { silent: true });
  else if (tabParam === 'publicaciones') activarTab('publicaciones', false);
  else { limpiarFormulario(); activarTab('redactor', false); }

  leerD1('blogs').then((items) => {
    if (!Array.isArray(items) || !items.length) return;
    const reconciliados = reconciliarBlogsDesdeD1(items);
    if (isEditing && inPostId?.value) {
      const match = reconciliados.find((b) => b.id === currentEditingUuid || b.postId === inPostId.value);
      if (match) { currentEditingUuid = match.id; if (inId) inId.value = match.id; }
    }
    renderizarPublicaciones();
  }).catch(() => {});
}

wiInit(inicializarBlogs);
