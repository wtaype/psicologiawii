// src/feature/personal/modulos/blogs/dataBlogs.js
// 🎯 Gestor Canónico Local-First para Módulo Blogs (100% camelCase · UUID id + postId 10001+ · 0 HTML duplicado)
import { getls, savels } from '@widev/storage.js';
import { ahoraUtc, toIsoUtc, hoySlash } from '@widev/fecha.js';
import blogsSemilla from '@semillas/blogs.js';
import { slugify, countWords } from '../../../blogs/lib/procesarmd.js';
import { actualizarCentral, eliminarCentral } from '@core/servicios/actualizar.js';
import { datosNegocio, resolverUrlCompleta, arrayizarBlogs, cleanUid, STORAGE_KEY_BLOGS, STORAGE_KEY_PRODUCTOS } from '@/negocio.js';

export { resolverUrlCompleta, arrayizarBlogs };

export const STORAGE_KEY = STORAGE_KEY_BLOGS;
export const SEED_FP_KEY = 'wi_blogs_seed_fp_v10';
export const BASE_POST_ID = 10001;

let _memoriaBlogs = null;

const toArrayPipeOrComma = (val) => {
  if (Array.isArray(val)) return val.map((x) => String(x || '').trim()).filter(Boolean);
  if (typeof val === 'string' && val.trim()) {
    const sep = val.includes('|') ? '|' : ',';
    return val.split(sep).map((x) => x.trim()).filter(Boolean);
  }
  return [];
};

export function normalizarIdPost(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    if (!isNaN(n) && n > 0 && n < BASE_POST_ID && /^0+\d+$/.test(s)) return String(BASE_POST_ID + n - 1);
    return String(n);
  }
  return s;
}

export function generarClusterUid() {
  return `cl_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`;
}

export function generarSiguientePostId(blogs = []) {
  const lista = (blogs && blogs.length) ? blogs : (obtenerBlogs() || []);
  const nums = lista.map((b) => parseInt(b.postId || b.id, 10)).filter((n) => !isNaN(n) && n >= BASE_POST_ID);
  return String((nums.length ? Math.max(...nums) : BASE_POST_ID - 1) + 1);
}
export const generarSiguienteBlogId = generarSiguientePostId;

export function validarDisponibilidadPostId(candidateId = '', actualUuidOrPostId = '') {
  const limpia = String(candidateId || '').trim();
  if (!limpia) return { disponible: false, idNormalizado: '', mensaje: 'El ID no puede estar vacío.' };
  if (!/^\d{1,8}$/.test(limpia)) return { disponible: false, idNormalizado: limpia, mensaje: 'El ID debe contener solo dígitos numéricos (ej: 10001).' };
  if (/^0/.test(limpia) || Number(limpia) < BASE_POST_ID) {
    return { disponible: false, idNormalizado: limpia, mensaje: `El ID debe comenzar desde ${BASE_POST_ID} sin ceros a la izquierda.` };
  }

  const idNormalizado = String(parseInt(limpia, 10));
  const actualKey = String(actualUuidOrPostId || '').trim();
  const esUuid = Boolean(actualKey && !/^\d+$/.test(actualKey));
  const ocupado = obtenerBlogs().find((b) => {
    const bPostId = normalizarIdPost(b.postId);
    if (bPostId !== idNormalizado) return false;
    return esUuid ? b.id !== actualKey : bPostId !== normalizarIdPost(actualKey);
  });

  if (ocupado) {
    return {
      disponible: false,
      idNormalizado,
      mensaje: `El ID ${idNormalizado} ya está en uso por: "${ocupado.titulo}" ([${(ocupado.lang || 'es').toUpperCase()}])`,
      postExistente: ocupado
    };
  }
  return { disponible: true, idNormalizado, mensaje: `✓ ID ${idNormalizado} disponible.` };
}

/**
 * Normaliza un artículo a las 24 columnas camelCase exactas de TABLA_BLOGS (0 HTML duplicado)
 */
export function normalizarBlog(p = {}) {
  const md = String(p.contenidoMD || '').trim();
  const { min } = countWords(md);
  const nowIso = ahoraUtc();

  const rawPostId = p.postId || (/^\d+$/.test(String(p.id || '')) ? p.id : '');
  const postId = rawPostId
    ? normalizarIdPost(rawPostId)
    : generarSiguientePostId(_memoriaBlogs || arrayizarBlogs(blogsSemilla) || []);

  const rawId = String(p.id || '').trim();
  const seedMatch = blogsSemilla?.[postId];
  const id = (rawId && rawId !== postId && !/^\d+$/.test(rawId))
    ? rawId
    : (seedMatch?.id && seedMatch.id !== postId ? seedMatch.id : crypto.randomUUID());

  const tags = toArrayPipeOrComma(p.tags);
  const kwParsed = toArrayPipeOrComma(p.keywords?.length ? p.keywords : p.metaSEO?.keywords);
  const estado = (p.estado === 'borrador' || p.activo === false) ? 'borrador' : 'publicado';

  return {
    id,
    postId: String(postId),
    likes: Number(p.likes || 0),
    pin: Boolean(p.pin),
    vistas: Number(p.vistas || 0),
    estado,
    lang: String(p.lang || 'es').trim(),
    langId: String(p.langId || '').trim() || generarClusterUid(),
    slug: slugify(p.slug || p.titulo || 'articulo'),
    titulo: String(p.titulo || 'Sin Título').trim(),
    categoria: String(p.categoria || 'General').trim(),
    autor: String(p.autor || datosNegocio.especialista || datosNegocio.nombre || 'Autor').trim(),
    descripcion: String(p.descripcion || '').trim(),
    contenidoMD: md,
    imagen: p.imagen || '/smile.avif',
    imagenTop: p.imagenTop || p.imagen || '/smile.avif',
    tags,
    keywords: kwParsed.length ? kwParsed : [...tags],
    lecturaTM: p.lecturaTM || `${min} min`,
    publicado: String(p.publicado || hoySlash()).replace(/-/g, '/'),
    userId: cleanUid(p.userId),
    creado: toIsoUtc(p.creado, nowIso),
    actualizado: toIsoUtc(p.actualizado, nowIso)
  };
}

function calcularSeedFingerprint() {
  try {
    return Object.keys(blogsSemilla || {}).sort()
      .map((k) => `${k}:${blogsSemilla[k]?.id || ''}:${blogsSemilla[k]?.actualizado || ''}:${blogsSemilla[k]?.estado}`)
      .join('|');
  } catch {
    return 'seed_v10';
  }
}

export function obtenerBlogs(force = false) {
  if (_memoriaBlogs && !force) return _memoriaBlogs;

  const currentSeedFp = calcularSeedFingerprint();
  const semillas = arrayizarBlogs(blogsSemilla).map(normalizarBlog);
  const seedPostIds = new Set(semillas.map((s) => s.postId));

  if (!force) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem('wi_blogs_data_v8');
      const storedFp = getls(SEED_FP_KEY);
      const listaLocal = arrayizarBlogs(getls(STORAGE_KEY));

      if (listaLocal.length > 0) {
        if (storedFp === currentSeedFp) {
          _memoriaBlogs = listaLocal.map(normalizarBlog);
          return _memoriaBlogs;
        }
        const reconciliada = semillas.map((s) => {
          const hit = listaLocal.find((l) => l.id === s.id || normalizarIdPost(l.postId || l.id) === s.postId);
          return hit ? normalizarBlog({ ...s, id: hit.id && !/^\d+$/.test(String(hit.id)) ? hit.id : s.id, vistas: hit.vistas ?? s.vistas, likes: hit.likes ?? s.likes }) : s;
        });
        listaLocal.forEach((l) => {
          const pId = normalizarIdPost(l.postId || l.id || '');
          if (!seedPostIds.has(pId)) reconciliada.push(normalizarBlog(l));
        });
        _memoriaBlogs = reconciliada;
        savels(STORAGE_KEY, _memoriaBlogs);
        savels(SEED_FP_KEY, currentSeedFp);
        return _memoriaBlogs;
      }
    } catch {}
  }

  _memoriaBlogs = semillas;
  savels(STORAGE_KEY, _memoriaBlogs);
  savels(SEED_FP_KEY, currentSeedFp);
  return _memoriaBlogs;
}

export const sincronizarConSemilla = () => obtenerBlogs(true);

export function reconciliarBlogsDesdeD1(itemsD1 = []) {
  if (!Array.isArray(itemsD1) || itemsD1.length === 0) return obtenerBlogs();
  const limpios = itemsD1.filter(Boolean).map(normalizarBlog);
  if (!limpios.length) return obtenerBlogs();
  _memoriaBlogs = limpios;
  savels(STORAGE_KEY, _memoriaBlogs);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wi:blogs-actualizado', { detail: _memoriaBlogs }));
  }
  return _memoriaBlogs;
}

const findPostIdx = (blogs, keyId = '', postId = '') =>
  blogs.findIndex((b) => (keyId && b.id === keyId) || (postId && b.postId === postId && (!keyId || /^\d+$/.test(keyId))));

export async function guardarBlog(blogData = {}, { forzarWrite = true } = {}) {
  const blogs = [...obtenerBlogs()];
  const candidatePostId = normalizarIdPost(blogData.postId || (/^\d+$/.test(String(blogData.id || '')) ? blogData.id : ''));
  const idx = findPostIdx(blogs, String(blogData.id || ''), candidatePostId);
  const prev = idx >= 0 ? blogs[idx] : null;

  const normalizado = normalizarBlog({
    ...prev,
    ...blogData,
    id: (prev?.id && !/^\d+$/.test(prev.id)) ? prev.id : blogData.id,
    postId: candidatePostId || prev?.postId,
    vistas: blogData.vistas ?? prev?.vistas ?? 0,
    likes: blogData.likes ?? prev?.likes ?? 0,
    publicado: blogData.publicado || prev?.publicado || hoySlash(),
    creado: prev?.creado || blogData.creado || ahoraUtc(),
    actualizado: ahoraUtc()
  });

  if (idx >= 0) blogs[idx] = normalizado;
  else blogs.unshift(normalizado);
  _memoriaBlogs = blogs;

  await actualizarCentral({
    modulo: 'blogs',
    coleccion: 'blogs',
    docId: normalizado.id,
    storageKey: STORAGE_KEY,
    evento: 'wi:blogs-actualizado',
    datos: normalizado,
    listaStorage: blogs,
    redeploy: true,
    forzarWrite: Boolean(forzarWrite),
    mensajeExito: `Artículo "${normalizado.titulo}" ${normalizado.estado === 'publicado' ? 'publicado' : 'guardado'} con éxito`
  });

  return normalizado;
}

export function eliminarBlog(idOrPostId) {
  const blogs = obtenerBlogs();
  const target = blogs.find((b) => b.id === idOrPostId || b.postId === idOrPostId);
  const docId = target?.id || idOrPostId;
  const filtrados = blogs.filter((b) => b.id !== docId);
  _memoriaBlogs = filtrados;

  eliminarCentral({
    modulo: 'blogs',
    coleccion: 'blogs',
    docId,
    storageKey: STORAGE_KEY,
    evento: 'wi:blogs-actualizado',
    listaActualizada: filtrados,
    listaStorage: filtrados,
    redeploy: true,
    mensajeExito: 'Artículo eliminado correctamente'
  });

  return filtrados;
}

export function toggleEstadoBlog(id) {
  const post = obtenerBlogs().find((b) => b.id === id || b.postId === id);
  if (!post) return null;
  return guardarBlog({ ...post, estado: post.estado === 'publicado' ? 'borrador' : 'publicado' });
}
export const toggleActivoBlog = toggleEstadoBlog;

export function togglePinBlog(id) {
  const post = obtenerBlogs().find((b) => b.id === id || b.postId === id);
  return post ? guardarBlog({ ...post, pin: !post.pin }) : null;
}

export async function vincularPostsCluster(postAId, postBId) {
  const blogs = obtenerBlogs();
  const postA = blogs.find((b) => b.id === postAId || b.postId === postAId);
  const postB = blogs.find((b) => b.id === postBId || b.postId === postBId);
  if (!postA || !postB) return '';

  const clusterUid = postA.langId?.startsWith('cl_')
    ? postA.langId
    : (postB.langId?.startsWith('cl_') ? postB.langId : generarClusterUid());

  await guardarBlog({ ...postA, langId: clusterUid });
  await guardarBlog({ ...postB, langId: clusterUid });
  return clusterUid;
}

export async function desvincularPostCluster(postId) {
  const post = obtenerBlogs().find((b) => b.id === postId || b.postId === postId);
  if (!post) return null;
  const nuevo = generarClusterUid();
  await guardarBlog({ ...post, langId: nuevo });
  return nuevo;
}

export const obtenerPostsOpuestos = (langActual = 'es') =>
  obtenerBlogs().filter((b) => (b.lang || 'es') !== langActual);

export const exportarBlogsMap = () =>
  Object.fromEntries(obtenerBlogs().map((b) => [b.id, b]));

export function validarSlugBlog(rawSlug = '', lang = 'es', actualUuid = '') {
  const slug = slugify(rawSlug);
  if (!slug || slug.length < 2) {
    return { disponible: false, slug, mensaje: 'Ingresa un slug válido (mín. 2 caracteres).' };
  }
  const langNorm = String(lang || 'es').toLowerCase();
  const actualKey = String(actualUuid || '').trim();
  const blogs = obtenerBlogs();
  const hitBlog = blogs.find((b) =>
    b.slug === slug && (b.lang || 'es').toLowerCase() === langNorm && b.id !== actualKey && b.postId !== actualKey
  );
  if (hitBlog) {
    return {
      disponible: false,
      slug,
      colision: 'blog',
      mensaje: `Ya existe un artículo [${langNorm.toUpperCase()}] con "/${slug}" (#${hitBlog.postId || hitBlog.id}).`
    };
  }
  let servicios = [];
  try {
    const lsSrv = getls(STORAGE_KEY_PRODUCTOS);
    servicios = Array.isArray(lsSrv) && lsSrv.length ? lsSrv : (Array.isArray(datosNegocio?.productos) ? datosNegocio.productos : []);
  } catch {}
  const hitSrv = servicios.find((s) => String(s?.slug || s?.id || '').trim().toLowerCase() === slug);
  if (hitSrv) {
    const nom = typeof hitSrv.nombre === 'object' ? (hitSrv.nombre[langNorm] || hitSrv.nombre.es || hitSrv.slug) : hitSrv.nombre;
    return {
      disponible: false,
      slug,
      colision: 'servicio',
      mensaje: `Colisión con servicio: "${nom || slug}" (#${hitSrv.servicioId || hitSrv.id}).`
    };
  }
  const prefijo = langNorm === 'es' ? '' : `/${langNorm}`;
  return { disponible: true, slug, mensaje: `Disponible: ${prefijo}/${slug}/` };
}
