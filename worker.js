// worker.js — Cloudflare Worker Edge Router (Auto-Migración D1 + Edge Cache + R2 MEDIA + Deploy Hook Selectivo)
import {
  prepararBaseD1,
  ahoraUtc,
  hoyLocalSlash,
  FORM_TIPOS,
  armarNegocioDesdeFilas,
  guardarNegocioD1,
  armarServiciosDesdeFilas,
  filaServicioADto,
  guardarServicioD1,
  guardarServiciosLoteD1,
  filaBlogAPost,
  armarNoticiasDesdeFilas,
  guardarBlogD1,
  guardarBlogsLoteD1,
  guardarNoticiaD1,
  guardarNoticiasLoteD1,
  filaGaleriaADto,
  guardarGaleriaD1,
  guardarGaleriaLoteD1,
  crearFormularioD1,
  normalizarFilaForm,
  ESTADOS_REVIEW,
  guardarServiciosAjustesD1,
  filaReviewADto,
  generarSiguienteReviewIdD1
} from './src/semillas/tablas/tablas.js';
import negocioSemilla from './src/semillas/negocio.js';
import serviciosSemilla from './src/semillas/servicios.js';
import blogsSemilla from './src/semillas/blogs.js';
import noticiasSemilla from './src/semillas/noticias.js';
import galeriaSemilla from './src/semillas/galeria.js';

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const ROLES_VALIDOS = new Set(['personal', 'gestor', 'admin']);
const ESTADOS_GESTION = new Set(['pendiente', 'confirmada', 'confirmada_paciente', 'atendido', 'resuelto', 'descartada']);
const RECURSOS_GESTOR = new Set(['negocio', 'servicios', 'servicios-ajustes', 'blogs', 'noticias', 'galeria', 'formularios', 'forms', 'reviews']);
const RECURSOS_REDEPLOY_SEO = new Set(['negocio', 'servicios', 'servicios-ajustes', 'blogs', 'noticias']);
const PUB_CACHE_CC = 'public, max-age=0, s-maxage=300, must-revalidate';
const MEDIA_CACHE_CC = 'public, max-age=31536000, immutable';
const MIME_MEDIA_OK = new Set(['image/webp', 'image/jpeg', 'image/png', 'image/avif', 'image/gif', 'image/svg+xml']);
const MAX_MEDIA_BYTES = 6 * 1024 * 1024;
const GALERIA_META_KEY = '_meta/galeria.json';

let _jwksCache = { exp: 0, keys: [] };
let _ultimoRedeployTs = 0;
const _cryptoKeyCache = new Map();
const _rolCache = new Map();

const cleanMediaKey = (raw = '') =>
  String(raw || '').replace(/^\/+/, '').replace(/\.\.+/g, '').replace(/[^a-zA-Z0-9/_.-]/g, '-').slice(0, 140);

const json = (data, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders }
  });

const esHostLocal = (h = '') => /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(h);

const sinWww = (h = '') => String(h || '').toLowerCase().replace(/^www\./, '');

function esMismoOrigen(request, url) {
  const urlHost = sinWww(url.host);
  const origin = (request.headers.get('Origin') || '').trim();
  if (origin && origin !== 'null') {
    try {
      const origHost = sinWww(new URL(origin).host);
      return origHost === urlHost || (esHostLocal(origHost) && esHostLocal(urlHost));
    } catch {
      return false;
    }
  }
  const referer = (request.headers.get('Referer') || '').trim();
  if (referer) {
    try {
      const refHost = sinWww(new URL(referer).host);
      if (refHost === urlHost || (esHostLocal(refHost) && esHostLocal(urlHost))) return true;
    } catch {}
  }
  const secSite = request.headers.get('Sec-Fetch-Site');
  return !secSite || secSite === 'same-origin' || secSite === 'none';
}

const getEdgeCache = () => (typeof caches !== 'undefined' && caches?.default ? caches.default : null);
const buildPublicCacheReq = (origin) => new Request(`${origin}/api/public/psicologiawii`, { method: 'GET' });

async function safeCacheMatch(req) {
  try { return await getEdgeCache()?.match(req); } catch { return null; }
}
async function safeCachePut(req, res) {
  try { await getEdgeCache()?.put(req, res); } catch {}
}
async function purgePublicCache(origin, reviewSlug = '') {
  const c = getEdgeCache();
  if (!origin || !c) return;
  const rutas = [
    '/api/public/psicologiawii',
    '/api/public/servicios',
    '/api/public/servicios?campos=precios',
    '/api/public/blogs',
    '/api/public/noticias',
    '/api/public/galeria',
    '/api/public/negocio',
    '/api/public/negocio?campos=version',
    ...(reviewSlug ? [`/api/public/reviews?slug=${encodeURIComponent(reviewSlug)}`] : ['/api/public/reviews'])
  ];
  await Promise.allSettled(rutas.map((r) => c.delete(new Request(`${origin}${r}`, { method: 'GET' }))));
}

function fnv1aEtag(str = '') {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `"psi-${(h >>> 0).toString(36)}"`;
}

function coincideIfNoneMatch(request, etag) {
  const inm = request.headers.get('If-None-Match');
  if (!inm || !etag) return false;
  const cleanTarget = etag.replace(/^W\//, '');
  return inm === '*' || inm.split(',').some((t) => t.trim().replace(/^W\//, '') === cleanTarget);
}

async function responderConEtagCache({ request, ctx, cacheReq, freshParam, loadFn }) {
  if (!freshParam && cacheReq) {
    const hit = await safeCacheMatch(cacheReq);
    if (hit) {
      const hitEtag = hit.headers.get('ETag') || '';
      if (coincideIfNoneMatch(request, hitEtag)) {
        return new Response(null, { status: 304, headers: { ETag: hitEtag, 'Cache-Control': PUB_CACHE_CC, 'X-Psi-Cache': 'HIT-304' } });
      }
      const res = new Response(hit.body, hit);
      res.headers.set('X-Psi-Cache', 'HIT');
      return res;
    }
  }

  const payload = await loadFn();
  const rawBody = JSON.stringify(payload);
  const etag = fnv1aEtag(rawBody);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': freshParam ? 'no-store' : PUB_CACHE_CC,
    ETag: etag,
    'X-Psi-Cache': cacheReq ? 'MISS' : 'BYPASS'
  };
  const response = new Response(rawBody, { status: 200, headers });

  if (!freshParam && cacheReq) {
    const saveTask = safeCachePut(cacheReq, response.clone());
    if (ctx?.waitUntil) ctx.waitUntil(saveTask);
    else await saveTask;
  }

  if (!freshParam && coincideIfNoneMatch(request, etag)) {
    return new Response(null, {
      status: 304,
      headers: { ETag: etag, 'Cache-Control': PUB_CACHE_CC, 'X-Psi-Cache': cacheReq ? 'MISS-304' : 'BYPASS-304' }
    });
  }
  return response;
}

// Dispara Redeploy SEO en Cloudflare Workers Builds en 2do plano (solo para contenido estático/SEO, cooldown 60s)
function dispararRedeploySelectivo(env, ctx, recurso, forzar = false) {
  const hookUrl = String(env.DEPLOY_HOOK_URL || env.CF_DEPLOY_HOOK || '').trim();
  if (!hookUrl || (!forzar && !RECURSOS_REDEPLOY_SEO.has(recurso))) return false;
  const now = Date.now();
  if (!forzar && now - _ultimoRedeployTs < 60_000) return false;
  _ultimoRedeployTs = now;
  const tarea = fetch(hookUrl, { method: 'POST' }).catch(() => {});
  if (ctx?.waitUntil) ctx.waitUntil(tarea);
  return true;
}

const b64uToBytes = (str = '') => {
  const pad = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Uint8Array.from(atob(pad), (c) => c.charCodeAt(0));
};

async function getGoogleCryptoKey(kid) {
  const now = Date.now();
  const cached = _cryptoKeyCache.get(kid);
  if (cached && now < cached.exp) return cached.key;

  if (!_jwksCache.keys.length || now >= _jwksCache.exp) {
    const res = await fetch(JWKS_URL);
    if (!res.ok) throw new Error('No se pudo obtener JWKS de Google');
    const maxAge = Number(res.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] || 300);
    const body = await res.json();
    _jwksCache = { keys: body.keys || [], exp: now + maxAge * 1000 };
  }

  const jwk = _jwksCache.keys.find((k) => k.kid === kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  _cryptoKeyCache.set(kid, { key, exp: _jwksCache.exp });
  return key;
}

async function verificarUsuarioFirebase(request, projectId) {
  const authHdr = request.headers.get('Authorization') || '';
  const token = authHdr.startsWith('Bearer ') ? authHdr.slice(7).trim() : '';
  if (!token) return null;

  const partes = token.split('.');
  if (partes.length !== 3) return null;
  let header, payload;
  try {
    header = JSON.parse(new TextDecoder().decode(b64uToBytes(partes[0])));
    payload = JSON.parse(new TextDecoder().decode(b64uToBytes(partes[1])));
  } catch {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    header.alg !== 'RS256' ||
    !header.kid ||
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    typeof payload.sub !== 'string' || !payload.sub ||
    !Number.isFinite(payload.exp) || payload.exp <= nowSec
  ) {
    return null;
  }

  const pubKey = await getGoogleCryptoKey(header.kid);
  if (!pubKey) return null;

  const okSig = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pubKey, b64uToBytes(partes[2]), new TextEncoder().encode(`${partes[0]}.${partes[1]}`));
  if (!okSig) return null;
  return { uid: payload.sub, email: payload.email || '', token };
}

async function verificarGestorFirebase(request, projectId) {
  const usuario = await verificarUsuarioFirebase(request, projectId);
  if (!usuario) return null;
  const { uid, email, token } = usuario;
  const now = Date.now();
  const rolHit = _rolCache.get(uid);
  if (rolHit && now < rolHit.exp) {
    return ROLES_VALIDOS.has(rolHit.rol) ? { uid, rol: rolHit.rol, email } : null;
  }

  const appCheckToken = (request.headers.get('X-Firebase-AppCheck') || '').trim();
  const fsHeaders = { Authorization: `Bearer ${token}` };
  if (appCheckToken) fsHeaders['X-Firebase-AppCheck'] = appCheckToken;

  const fsUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/smiles/${encodeURIComponent(uid)}`;
  const fsRes = await fetch(fsUrl, { headers: fsHeaders });
  if (!fsRes.ok) return null;
  const doc = await fsRes.json();
  const rol = String(doc?.fields?.rol?.stringValue || '').toLowerCase();
  if (_rolCache.size > 50) _rolCache.clear();
  _rolCache.set(uid, { rol, exp: now + 300_000 });
  return ROLES_VALIDOS.has(rol) ? { uid, rol, email } : null;
}

// =============================================================================
// GALERÍA EN D1 + MIGRACIÓN ÚNICA DESDE R2 _meta/galeria.json (R2 queda solo binarios)
// =============================================================================
const esResiduoGaleriaLegacy = (g = {}) => {
  const s = `${g.id || ''} ${g.url || ''} ${g.categoria || ''}`.toLowerCase();
  return /solgas|balanza|operaciones/.test(s);
};

async function migrarGaleriaDesdeR2AD1(env) {
  if (!env?.DB || !env?.MEDIA) return [];
  try {
    const metaObj = await env.MEDIA.get(GALERIA_META_KEY);
    let candidatos = [];
    if (metaObj) {
      const lista = await metaObj.json().catch(() => []);
      if (Array.isArray(lista)) candidatos = lista.filter((g) => g && g.url && !esResiduoGaleriaLegacy(g));
    }
    if (!candidatos.length) return [];
    return await guardarGaleriaLoteD1(env.DB, candidatos);
  } catch {
    return [];
  }
}

async function leerGaleriaD1(env) {
  if (!env?.DB) return [];
  const { results = [] } = await env.DB.prepare(`SELECT * FROM galeria ORDER BY pin DESC, actualizado DESC`).all().catch(() => ({ results: [] }));
  if (results.length > 0) return results.map(filaGaleriaADto);
  return await migrarGaleriaDesdeR2AD1(env);
}

// =============================================================================
// 1. ENDPOINTS PÚBLICOS (/api/public/*)
// =============================================================================
async function leerBootstrapD1(env) {
  await prepararBaseD1(env.DB);
  let negBatch, srvBatch, blgBatch, notBatch, galBatch;
  try {
    [negBatch, srvBatch, blgBatch, notBatch, galBatch] = await env.DB.batch([
      env.DB.prepare(`SELECT * FROM negocio`),
      env.DB.prepare(`SELECT * FROM servicios ORDER BY orden ASC`),
      env.DB.prepare(`SELECT * FROM blogs ORDER BY pin DESC, creado DESC`),
      env.DB.prepare(`SELECT * FROM noticias ORDER BY pin DESC, actualizado DESC`),
      env.DB.prepare(`SELECT * FROM galeria ORDER BY pin DESC, actualizado DESC`)
    ]);
  } catch (err) {
    if (String(err?.message || err).includes('no such table')) {
      await prepararBaseD1(env.DB, true);
      [negBatch, srvBatch, blgBatch, notBatch, galBatch] = await env.DB.batch([
        env.DB.prepare(`SELECT * FROM negocio`),
        env.DB.prepare(`SELECT * FROM servicios ORDER BY orden ASC`),
        env.DB.prepare(`SELECT * FROM blogs ORDER BY pin DESC, creado DESC`),
        env.DB.prepare(`SELECT * FROM noticias ORDER BY pin DESC, actualizado DESC`),
        env.DB.prepare(`SELECT * FROM galeria ORDER BY pin DESC, actualizado DESC`)
      ]);
    }
  }

  let galeriaAll = (galBatch?.results || []).map(filaGaleriaADto);
  if (!galeriaAll.length) {
    galeriaAll = await migrarGaleriaDesdeR2AD1(env);
  }
  return {
    ok: true,
    negocio: armarNegocioDesdeFilas(negBatch?.results || []),
    servicios: armarServiciosDesdeFilas(srvBatch?.results || []),
    blogs: (blgBatch?.results || []).map(filaBlogAPost),
    noticias: armarNoticiasDesdeFilas(notBatch?.results || []),
    galeria: galeriaAll.filter((g) => g && g.estado !== 'archivado' && g.estado !== 'eliminado'),
    ts: Date.now()
  };
}

async function handlePublicBootstrap(request, env, url, ctx) {
  if (request.method !== 'GET') return json({ ok: false, error: 'Method Not Allowed' }, 405);
  if (!env.DB) return json({ ok: false, error: 'D1 binding DB no configurado' }, 503);

  const freshParam = url.searchParams.get('fresh') === '1';
  return responderConEtagCache({
    request,
    ctx,
    cacheReq: !freshParam ? buildPublicCacheReq(url.origin) : null,
    freshParam,
    loadFn: () => leerBootstrapD1(env)
  });
}

function armarPreciosServiciosLigero(rows = []) {
  const grupos = new Map();
  for (const r of rows) {
    const key = r.slug || r.id;
    if (!grupos.has(key)) grupos.set(key, []);
    grupos.get(key).push(r);
  }
  const out = [];
  for (const [slug, lista] of grupos.entries()) {
    const esRow = lista.find((x) => x.lang === 'es') || lista[0];
    const mapOf = (col) => Object.fromEntries(lista.map((x) => [x.lang, x[col] || esRow[col] || '']));
    out.push({
      id: slug,
      slug,
      servicioId: esRow.servicioId || '',
      orden: Number(esRow.orden ?? 1),
      pin: Boolean(esRow.pin),
      estado: esRow.estado || 'publicado',
      tipo: esRow.tipo || 'psicologia',
      precioPEN: Number(esRow.precioPEN ?? 85),
      duracion: mapOf('duracion'),
      modalidad: mapOf('modalidad'),
      badge: mapOf('badge'),
      tagClase: esRow.tagClase || 'badge-serenidad',
      actualizado: esRow.actualizado || ''
    });
  }
  return out;
}

async function handlePublicTabla(request, env, url, ctx, recurso) {
  if (request.method !== 'GET') return json({ ok: false, error: 'Method Not Allowed' }, 405);
  if (!env.DB) return json({ ok: false, error: 'D1 binding DB no configurado' }, 503);

  const freshParam = url.searchParams.get('fresh') === '1';
  const campos = String(url.searchParams.get('campos') || '').trim().toLowerCase();
  const lang = String(url.searchParams.get('lang') || '').trim().toLowerCase();
  const slug = String(url.searchParams.get('slug') || '').trim();
  const tipo = String(url.searchParams.get('tipo') || '').trim().toLowerCase();
  const estado = String(url.searchParams.get('estado') || 'publicado').trim().toLowerCase();
  const plano = url.searchParams.get('plano') === '1';

  const soloPrecios = recurso === 'servicios' && campos === 'precios';
  const soloVersionNeg = recurso === 'negocio' && campos === 'version';
  const hasFilters = Boolean(lang || tipo || slug || url.searchParams.has('estado') || plano);
  const cacheUrl = soloPrecios
    ? `${url.origin}/api/public/servicios?campos=precios`
    : (soloVersionNeg ? `${url.origin}/api/public/negocio?campos=version` : `${url.origin}/api/public/${recurso}`);
  const cacheReq = (!freshParam && !hasFilters) ? new Request(cacheUrl, { method: 'GET' }) : null;

  return responderConEtagCache({
    request,
    ctx,
    cacheReq,
    freshParam,
    loadFn: async () => {
      await prepararBaseD1(env.DB);
      if (recurso === 'negocio') {
        if (soloVersionNeg) {
          const row = await env.DB.prepare(`SELECT MAX(actualizado) as version FROM negocio`).first().catch(() => null);
          return { ok: true, campos: 'version', version: row?.version || '', ts: Date.now() };
        }
        const { results = [] } = await env.DB.prepare(`SELECT * FROM negocio`).all();
        return { ok: true, negocio: armarNegocioDesdeFilas(results) };
      }
      if (recurso === 'galeria') {
        const todas = await leerGaleriaD1(env);
        const filtradas = todas.filter((g) => (estado === 'all' || (g.estado || 'publicado') === estado) && (!tipo || g.categoria === tipo));
        return { ok: true, total: filtradas.length, galeria: filtradas };
      }
      if (recurso === 'noticias') {
        const { results = [] } = await env.DB.prepare(`SELECT * FROM noticias ORDER BY pin DESC, actualizado DESC`).all();
        const noticias = armarNoticiasDesdeFilas(results);
        return { ok: true, total: noticias.length, noticias };
      }
      if (recurso === 'blogs') {
        const { results = [] } = await env.DB.prepare(`SELECT * FROM blogs ORDER BY pin DESC, creado DESC`).all();
        const blogs = results
          .map(filaBlogAPost)
          .filter((b) => (estado === 'all' || b.estado === estado) && (!lang || b.lang === lang) && (!slug || b.slug === slug));
        return { ok: true, total: blogs.length, blogs };
      }
      if (recurso === 'servicios') {
        const sql = soloPrecios
          ? `SELECT id, slug, servicioId, orden, pin, estado, lang, tipo, precioPEN, duracion, badge, modalidad, tagClase, actualizado FROM servicios ORDER BY orden ASC`
          : `SELECT * FROM servicios ORDER BY orden ASC`;
        const { results = [] } = await env.DB.prepare(sql).all();
        const filtradas = results.filter((r) =>
          (estado === 'all' || (r.estado || 'publicado') === estado) &&
          (!lang || r.lang === lang) &&
          (!tipo || r.tipo === tipo) &&
          (!slug || r.slug === slug)
        );
        const servicios = soloPrecios
          ? ((plano || lang)
              ? filtradas.map((r) => ({ id: r.slug || r.id, slug: r.slug || r.id, servicioId: r.servicioId || '', orden: Number(r.orden ?? 1), pin: Boolean(r.pin), estado: r.estado || 'publicado', lang: r.lang || 'es', tipo: r.tipo || 'psicologia', precioPEN: Number(r.precioPEN ?? 85), duracion: r.duracion || '50 min', modalidad: r.modalidad || '', badge: r.badge || '', tagClase: r.tagClase || 'badge-serenidad', actualizado: r.actualizado || '' }))
              : armarPreciosServiciosLigero(filtradas))
          : ((plano || lang) ? filtradas.map(filaServicioADto) : armarServiciosDesdeFilas(filtradas));
        return { ok: true, ...(soloPrecios ? { campos: 'precios' } : {}), total: servicios.length, servicios };
      }
      return { ok: true };
    }
  });
}

function buscarBlogSemilla(rawId = '') {
  const q = String(rawId || '').trim();
  if (!q) return null;
  const lista = Array.isArray(blogsSemilla) ? blogsSemilla : Object.values(blogsSemilla || {});
  return lista.find((b) => b && (String(b.id) === q || String(b.postId) === q || String(b.slug) === q)) || null;
}

async function handlePublicBlogStats(request, env, url, ctx) {
  if (!env.DB) return json({ ok: false, error: 'D1 binding DB no configurado' }, 503);
  await prepararBaseD1(env.DB);

  if (request.method === 'GET') {
    const id = String(url.searchParams.get('id') || '').trim().slice(0, 80);
    if (!id) {
      const { results } = await env.DB.prepare(`SELECT id, postId, slug, vistas, likes FROM blogs`).all();
      const stats = {};
      for (const r of results || []) {
        const entry = { id: r.id, vistas: Number(r.vistas || 0), likes: Number(r.likes || 0) };
        stats[r.id] = entry;
        if (r.postId) stats[r.postId] = entry;
        if (r.slug) stats[r.slug] = entry;
      }
      return json({ ok: true, stats });
    }
    const row = await env.DB.prepare(`SELECT id, vistas, likes FROM blogs WHERE id = ? OR postId = ? OR slug = ? LIMIT 1`).bind(id, id, id).first();
    if (!row) {
      const seed = buscarBlogSemilla(id);
      if (seed || esHostLocal(url.host)) return json({ ok: true, id: String(seed?.id || id), vistas: 0, likes: 0 });
      return json({ ok: false, error: 'Artículo no encontrado' }, 404);
    }
    return json({ ok: true, id: row.id, vistas: Number(row.vistas || 0), likes: Number(row.likes || 0) });
  }

  if (request.method === 'POST') {
    if (!esMismoOrigen(request, url)) return json({ ok: false, error: 'Origen no autorizado' }, 403);
    const body = await request.json().catch(() => null);
    const rawId = String(body?.id || '').trim().slice(0, 80);
    const accion = String(body?.accion || '').trim().toLowerCase();
    if (!rawId || !['vista', 'like', 'unlike'].includes(accion)) return json({ ok: false, error: 'Parámetros inválidos' }, 400);

    const tz = request.cf?.timezone || '';
    let row = await env.DB.prepare(`SELECT id, vistas, likes FROM blogs WHERE id = ? OR postId = ? OR slug = ? LIMIT 1`).bind(rawId, rawId, rawId).first();
    if (!row) {
      const seed = buscarBlogSemilla(rawId);
      if (seed) {
        const creado = await guardarBlogD1(env.DB, { ...seed, vistas: 0, likes: 0 }, '', tz);
        row = { id: creado.id, vistas: 0, likes: 0 };
      } else if (esHostLocal(url.host)) {
        const slugVal = String(body?.slug || rawId).trim().slice(0, 140);
        const langVal = String(body?.lang || 'es').trim().slice(0, 8);
        const titVal = String(body?.titulo || slugVal).trim().slice(0, 180);
        const pId = /^\d+$/.test(rawId) ? rawId : '';
        const uid = pId ? crypto.randomUUID() : rawId;
        const nowIso = ahoraUtc();
        const pubFmt = String(body?.publicado || hoyLocalSlash(tz)).replace(/-/g, '/');
        await env.DB.prepare(
          `INSERT OR IGNORE INTO blogs (id, postId, likes, pin, vistas, estado, lang, slug, titulo, publicado, userId, creado, actualizado) VALUES (?, ?, 0, 0, 0, 'publicado', ?, ?, ?, ?, '', ?, ?)`
        ).bind(uid, pId, langVal, slugVal, titVal, pubFmt, nowIso, nowIso).run();
        row = { id: uid, vistas: 0, likes: 0 };
      } else {
        return json({ ok: false, error: 'Artículo no encontrado' }, 404);
      }
    }

    const sql = accion === 'vista'
      ? `UPDATE blogs SET vistas = COALESCE(vistas, 0) + 1 WHERE id = ? RETURNING id, vistas, likes`
      : accion === 'like'
      ? `UPDATE blogs SET likes = COALESCE(likes, 0) + 1 WHERE id = ? RETURNING id, vistas, likes`
      : `UPDATE blogs SET likes = MAX(0, COALESCE(likes, 0) - 1) WHERE id = ? RETURNING id, vistas, likes`;
    const upd = await env.DB.prepare(sql).bind(row.id).first();
    if (ctx?.waitUntil) ctx.waitUntil(purgePublicCache(url.origin));
    return json({ ok: true, id: row.id, vistas: Number(upd?.vistas ?? row.vistas), likes: Number(upd?.likes ?? row.likes) });
  }
  return json({ ok: false, error: 'Method Not Allowed' }, 405);
}

async function handlePublicNoticiaStats(request, env, url, ctx) {
  if (!env.DB) return json({ ok: false, error: 'D1 binding DB no configurado' }, 503);
  await prepararBaseD1(env.DB);

  if (request.method === 'GET') {
    const id = String(url.searchParams.get('id') || '').trim().slice(0, 80);
    if (!id) {
      const { results } = await env.DB.prepare(`SELECT id, MAX(likes) AS likes FROM noticias GROUP BY id`).all();
      const stats = Object.fromEntries((results || []).map((r) => [r.id, { id: r.id, likes: Number(r.likes || 0) }]));
      return json({ ok: true, stats });
    }
    const row = await env.DB.prepare(`SELECT id, MAX(likes) AS likes FROM noticias WHERE id = ? GROUP BY id`).bind(id).first();
    return json({ ok: true, id, likes: Number(row?.likes || 0) });
  }

  if (request.method === 'POST') {
    if (!esMismoOrigen(request, url)) return json({ ok: false, error: 'Origen no autorizado' }, 403);
    const body = await request.json().catch(() => null);
    const rawId = String(body?.id || '').trim().slice(0, 80);
    const accion = String(body?.accion || '').trim().toLowerCase();
    if (!rawId || !['like', 'unlike'].includes(accion)) return json({ ok: false, error: 'Parámetros inválidos' }, 400);

    let row = await env.DB.prepare(`SELECT id, likes FROM noticias WHERE id = ? LIMIT 1`).bind(rawId).first();
    if (!row) {
      const seed = (Array.isArray(noticiasSemilla) ? noticiasSemilla : []).find((n) => n?.id === rawId);
      if (seed) {
        await guardarNoticiaD1(env.DB, { ...seed, likes: 0 });
        row = { id: rawId, likes: 0 };
      } else if (esHostLocal(url.host)) {
        const nowIso = ahoraUtc();
        await env.DB.prepare(
          `INSERT OR IGNORE INTO noticias (id, lang, likes, pin, estado, titulo, creado, actualizado) VALUES (?, 'es', 0, 0, 'activo', ?, ?, ?)`
        ).bind(rawId, String(body?.titulo || rawId).slice(0, 160), nowIso, nowIso).run();
        row = { id: rawId, likes: 0 };
      } else {
        return json({ ok: false, error: 'Noticia no encontrada' }, 404);
      }
    }

    const sql = accion === 'like'
      ? `UPDATE noticias SET likes = COALESCE(likes, 0) + 1 WHERE id = ? RETURNING likes`
      : `UPDATE noticias SET likes = MAX(0, COALESCE(likes, 0) - 1) WHERE id = ? RETURNING likes`;
    const upd = await env.DB.prepare(sql).bind(rawId).first();
    if (ctx?.waitUntil) ctx.waitUntil(purgePublicCache(url.origin));
    return json({ ok: true, id: rawId, likes: Number(upd?.likes ?? row.likes) });
  }
  return json({ ok: false, error: 'Method Not Allowed' }, 405);
}

async function handlePublicFormularios(request, env, url) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Method Not Allowed' }, 405);
  if (!esMismoOrigen(request, url)) return json({ ok: false, error: 'Origen no autorizado' }, 403);
  if (!env.DB) return json({ ok: false, error: 'D1 binding DB no configurado' }, 503);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'JSON inválido' }, 400);
  if (String(body.website || '').trim()) return json({ ok: true, id: 'ok', codigo: 'OK' }, 201);

  await prepararBaseD1(env.DB);
  const res = await crearFormularioD1(env.DB, body);
  return json(res.ok ? { ok: true, id: res.id, codigo: res.codigo } : { ok: false, error: res.error }, res.status);
}

async function sha256Hex(txt = '') {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(txt || '')));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function toReviewUiDto(r = {}) {
  const dto = filaReviewADto(r);
  return {
    ...dto,
    servicioSlug: dto.slug,
    nombre: dto.autorNombre,
    respuesta: dto.respuestaGestor
  };
}

async function recalcularRatingServicioD1(db, slug = '') {
  if (!db || !slug) return;
  await db.prepare(
    `UPDATE servicios SET
      rating = COALESCE((SELECT ROUND(AVG(rating), 1) FROM reviews WHERE slug = ? AND estado = 'aprobada'), 5.0),
      resenasQ = COALESCE((SELECT COUNT(*) FROM reviews WHERE slug = ? AND estado = 'aprobada'), 0)
    WHERE slug = ?`
  ).bind(slug, slug, slug).run().catch(() => {});
}

async function handlePublicReviews(request, env, url, ctx) {
  if (!env.DB) return json({ ok: false, error: 'D1 binding DB no configurado' }, 503);

  if (request.method === 'GET') {
    const freshParam = url.searchParams.get('fresh') === '1';
    const slug = String(url.searchParams.get('slug') || '').trim().slice(0, 140);
    const cacheReq = !freshParam
      ? new Request(`${url.origin}/api/public/reviews${slug ? `?slug=${encodeURIComponent(slug)}` : ''}`, { method: 'GET' })
      : null;

    return responderConEtagCache({
      request,
      ctx,
      cacheReq,
      freshParam,
      loadFn: async () => {
        await prepararBaseD1(env.DB);
        const { results = [] } = slug
          ? await env.DB.prepare(`SELECT * FROM reviews WHERE slug = ? AND estado = 'aprobada' ORDER BY verificada DESC, creado DESC LIMIT 60`).bind(slug).all()
          : await env.DB.prepare(`SELECT * FROM reviews WHERE estado = 'aprobada' ORDER BY creado DESC LIMIT 60`).all();
        const items = results.map(toReviewUiDto);
        const total = items.length;
        const promedio = total > 0
          ? Number((items.reduce((acc, r) => acc + Number(r.rating || 5), 0) / total).toFixed(1))
          : 5.0;
        return { ok: true, items, stats: { total, promedio } };
      }
    });
  }

  if (request.method === 'POST') {
    if (!esMismoOrigen(request, url)) return json({ ok: false, error: 'Origen no autorizado' }, 403);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ ok: false, error: 'JSON inválido' }, 400);

    const slug = String(body.servicioSlug || body.slug || '').trim().slice(0, 140);
    const servicioNombre = String(body.servicioNombre || slug).trim().slice(0, 140);
    const autorNombre = String(body.nombre || body.autorNombre || '').trim().slice(0, 60);
    const comentario = String(body.comentario || '').trim().slice(0, 600);
    const ratingNum = Math.max(1, Math.min(5, parseInt(String(body.rating || '5'), 10) || 5));

    if (slug.length < 2) return json({ ok: false, error: 'Servicio no válido' }, 400);
    if (autorNombre.length < 2) return json({ ok: false, error: 'Escribe tu nombre (mín. 2 caracteres)' }, 400);
    if (comentario.length < 5) return json({ ok: false, error: 'Escribe una recomendación más detallada (mín. 5 caracteres)' }, 400);

    await prepararBaseD1(env.DB);
    const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'local';
    const ipHash = await sha256Hex(`${ip}|${slug}`);
    const cutoffIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const reciente = await env.DB
      .prepare(`SELECT id FROM reviews WHERE ipHash = ? AND slug = ? AND creado > ? LIMIT 1`)
      .bind(ipHash, slug, cutoffIso)
      .first()
      .catch(() => null);
    if (reciente && !esHostLocal(url.host)) {
      return json({ ok: false, error: 'Ya enviaste una opinión hace pocos minutos. ¡Gracias por tu tiempo!' }, 429);
    }

    const nowIso = ahoraUtc();
    const nuevoId = crypto.randomUUID();
    const reviewId = await generarSiguienteReviewIdD1(env.DB);
    await env.DB
      .prepare(`INSERT INTO reviews (id, reviewId, slug, autorNombre, rating, comentario, estado, ipHash, creado, actualizado) VALUES (?, ?, ?, ?, ?, ?, 'aprobada', ?, ?, ?)`)
      .bind(nuevoId, reviewId, slug, autorNombre, ratingNum, comentario, ipHash, nowIso, nowIso)
      .run();

    await recalcularRatingServicioD1(env.DB, slug);

    const { results = [] } = await env.DB
      .prepare(`SELECT rating FROM reviews WHERE slug = ? AND estado = 'aprobada'`)
      .bind(slug)
      .all();
    const total = results.length;
    const promedio = total > 0
      ? Number((results.reduce((acc, r) => acc + Number(r.rating || 5), 0) / total).toFixed(1))
      : ratingNum;

    await purgePublicCache(url.origin, slug);

    const correoUrl = String(env.CORREO_WORKER_URL || 'https://correo.consultorioamerica.com').trim();
    const notifCorreo = fetch(correoUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'feedback',
        app: 'Consultorio Psicológico América',
        nombre: autorNombre,
        servicio: servicioNombre,
        rating: String(ratingNum),
        categoria: 'Reseña Web Pública',
        asunto: `Nueva Reseña ★${ratingNum}/5 en ${servicioNombre} — ${autorNombre}`,
        mensaje: `${comentario}\n\nServicio: ${url.origin}/${slug}\nPublicada automáticamente en vivo. Gestiona en ${url.origin}/personal/clientes`
      })
    }).catch(() => {});
    if (ctx?.waitUntil) ctx.waitUntil(notifCorreo);

    const item = toReviewUiDto({
      id: nuevoId,
      reviewId,
      slug,
      autorNombre,
      rating: ratingNum,
      comentario,
      verificada: 0,
      estado: 'aprobada',
      creado: nowIso,
      actualizado: nowIso
    });
    return json({ ok: true, item, stats: { total, promedio } }, 201);
  }

  return json({ ok: false, error: 'Method Not Allowed' }, 405);
}

// =============================================================================
// 2. ENDPOINTS DE GESTIÓN PRIVADA (/api/gestor/*)
// =============================================================================
async function handleGestorRecurso(request, env, url, ctx, recurso) {
  if (request.method !== 'GET' && !esMismoOrigen(request, url)) return json({ ok: false, error: 'Origen no autorizado' }, 403);
  const projectId = env.FIREBASE_PROJECT_ID || 'psicologiawii';
  const gestor = await verificarGestorFirebase(request, projectId).catch(() => null);
  if (!gestor) return json({ ok: false, error: 'No autorizado' }, 401);

  if (!env.DB) return json({ ok: false, error: 'D1 binding DB no configurado' }, 503);
  await prepararBaseD1(env.DB);

  if (recurso === 'formularios' || recurso === 'forms') {
    if (request.method === 'GET') {
      const tipo = String(url.searchParams.get('tipo') || '').trim().toLowerCase();
      const stmt = FORM_TIPOS.has(tipo)
        ? env.DB.prepare(`SELECT * FROM forms WHERE tipo = ? ORDER BY creado DESC LIMIT 200`).bind(tipo)
        : env.DB.prepare(`SELECT * FROM forms ORDER BY creado DESC LIMIT 200`);
      const { results } = await stmt.all();
      return json({ ok: true, items: (results || []).map(normalizarFilaForm) });
    }
    if (request.method === 'POST') {
      const body = await request.json().catch(() => null);
      const id = String(body?.id || '').trim();
      const estado = String(body?.estado || '').trim().toLowerCase();
      if (!id || !ESTADOS_GESTION.has(estado)) return json({ ok: false, error: 'Datos inválidos' }, 400);
      await env.DB.prepare(`UPDATE forms SET estado = ?, actualizado = ? WHERE id = ?`).bind(estado, ahoraUtc(), id).run();
      return json({ ok: true, id, estado });
    }
    if (request.method === 'DELETE') {
      const id = String(url.searchParams.get('id') || '').trim();
      if (!id) return json({ ok: false, error: 'Parámetro id requerido' }, 400);
      await env.DB.prepare(`DELETE FROM forms WHERE id = ?`).bind(id).run();
      return json({ ok: true, id });
    }
  }

  if (recurso === 'reviews') {
    if (request.method === 'GET') {
      const { results = [] } = await env.DB.prepare(`SELECT * FROM reviews ORDER BY creado DESC`).all();
      return json({ ok: true, items: results.map(toReviewUiDto) });
    }
    if (request.method === 'POST') {
      const body = await request.json().catch(() => null);
      const raw = body?.datos || body;
      const idOrCode = String(raw?.id || raw?.reviewId || '').trim();
      if (!idOrCode) return json({ ok: false, error: 'ID de reseña requerido' }, 400);
      const prev = await env.DB.prepare(`SELECT * FROM reviews WHERE id = ? OR reviewId = ? LIMIT 1`).bind(idOrCode, idOrCode).first();
      if (!prev) return json({ ok: false, error: 'Reseña no encontrada' }, 404);

      const estado = ESTADOS_REVIEW.has(raw.estado) ? raw.estado : (prev.estado || 'aprobada');
      const verificada = raw.verificada !== undefined ? (raw.verificada ? 1 : 0) : Number(prev.verificada || 0);
      const respuestaGestor = String(raw.respuesta ?? raw.respuestaGestor ?? prev.respuestaGestor ?? '').trim().slice(0, 600);
      const nowIso = ahoraUtc();
      const respondido = respuestaGestor ? (prev.respondido || nowIso) : '';

      await env.DB
        .prepare(`UPDATE reviews SET estado = ?, verificada = ?, respuestaGestor = ?, respondido = ?, actualizado = ? WHERE id = ?`)
        .bind(estado, verificada, respuestaGestor, respondido, nowIso, prev.id)
        .run();

      await recalcularRatingServicioD1(env.DB, prev.slug);
      await purgePublicCache(url.origin, prev.slug);

      const updated = await env.DB.prepare(`SELECT * FROM reviews WHERE id = ? LIMIT 1`).bind(prev.id).first();
      return json({ ok: true, datos: toReviewUiDto(updated || prev) });
    }
    if (request.method === 'DELETE') {
      const idOrCode = String(url.searchParams.get('id') || '').trim();
      if (!idOrCode) return json({ ok: false, error: 'Parámetro id requerido' }, 400);
      const prev = await env.DB.prepare(`SELECT id, slug FROM reviews WHERE id = ? OR reviewId = ? LIMIT 1`).bind(idOrCode, idOrCode).first();
      if (prev?.id) await env.DB.prepare(`DELETE FROM reviews WHERE id = ?`).bind(prev.id).run();
      if (prev?.slug) await recalcularRatingServicioD1(env.DB, prev.slug);
      await purgePublicCache(url.origin, prev?.slug || '');
      return json({ ok: true, id: prev?.id || idOrCode });
    }
  }

  if (request.method === 'GET') {
    if (recurso === 'negocio') {
      const { results } = await env.DB.prepare(`SELECT * FROM negocio`).all();
      return json({ ok: true, datos: armarNegocioDesdeFilas(results || []) });
    }
    if (recurso === 'servicios-ajustes') {
      const { results } = await env.DB.prepare(`SELECT * FROM negocio`).all();
      return json({ ok: true, datos: armarNegocioDesdeFilas(results || []).serviciosAjustes });
    }
    if (recurso === 'servicios') {
      const { results } = await env.DB.prepare(`SELECT * FROM servicios ORDER BY orden ASC`).all();
      return json({ ok: true, items: armarServiciosDesdeFilas(results || []) });
    }
    if (recurso === 'blogs') {
      const { results } = await env.DB.prepare(`SELECT * FROM blogs ORDER BY pin DESC, creado DESC`).all();
      return json({ ok: true, items: (results || []).map(filaBlogAPost) });
    }
    if (recurso === 'noticias') {
      const { results } = await env.DB.prepare(`SELECT * FROM noticias ORDER BY pin DESC, actualizado DESC`).all();
      return json({ ok: true, items: armarNoticiasDesdeFilas(results || []) });
    }
    if (recurso === 'galeria') {
      return json({ ok: true, items: await leerGaleriaD1(env) });
    }
  }

  if (request.method === 'POST') {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ ok: false, error: 'JSON inválido' }, 400);
    const guardarLoteFn = { servicios: guardarServiciosLoteD1, blogs: guardarBlogsLoteD1, noticias: guardarNoticiasLoteD1, galeria: guardarGaleriaLoteD1 }[recurso];
    const guardarFn = { negocio: guardarNegocioD1, 'servicios-ajustes': guardarServiciosAjustesD1, galeria: guardarGaleriaD1 }[recurso];
    if (!guardarLoteFn && !guardarFn) return json({ ok: false, error: 'Recurso no soportado' }, 400);

    const tz = request.cf?.timezone || '';
    const lista = (Array.isArray(body.items) ? body.items : [body.datos || body]).filter((x) => x && typeof x === 'object');
    const resultados = guardarLoteFn
      ? await guardarLoteFn(env.DB, lista, gestor.uid, tz)
      : await Promise.all(lista.map((item) => guardarFn(env.DB, item, gestor.uid, tz)));
    await purgePublicCache(url.origin);
    return json({ ok: true, datos: resultados[0] || null, total: resultados.length });
  }

  if (request.method === 'DELETE') {
    const id = String(url.searchParams.get('id') || '').trim();
    if (!id) return json({ ok: false, error: 'Parámetro id requerido' }, 400);
    if (recurso === 'negocio') return json({ ok: false, error: 'No se puede eliminar negocio principal' }, 400);
    if (recurso === 'servicios') await env.DB.prepare(`DELETE FROM servicios WHERE id = ? OR slug = ? OR servicioId = ? OR servicioLang = ?`).bind(id, id, id, id).run();
    else if (recurso === 'noticias') await env.DB.prepare(`DELETE FROM noticias WHERE id = ?`).bind(id).run();
    else if (recurso === 'blogs') await env.DB.prepare(`DELETE FROM blogs WHERE id = ? OR postId = ?`).bind(id, id).run();
    else if (recurso === 'galeria') {
      const row = await env.DB.prepare(`SELECT id, url FROM galeria WHERE id = ? OR galeriaId = ? LIMIT 1`).bind(id, id).first().catch(() => null);
      if (row?.url?.startsWith('/media/') && env.MEDIA) {
        const key = cleanMediaKey(row.url.slice('/media/'.length));
        if (key) await env.MEDIA.delete(key).catch(() => {});
      }
      await env.DB.prepare(`DELETE FROM galeria WHERE id = ? OR galeriaId = ?`).bind(id, id).run();
    }
    await purgePublicCache(url.origin);
    return json({ ok: true, id });
  }

  return json({ ok: false, error: 'Method Not Allowed' }, 405);
}

async function handleGestorSembrar(request, env, url) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Method Not Allowed' }, 405);
  if (!esMismoOrigen(request, url)) return json({ ok: false, error: 'Origen no autorizado' }, 403);
  if (!env.DB) return json({ ok: false, error: 'D1 binding DB no configurado' }, 503);

  const gestor = await verificarGestorFirebase(request, env.FIREBASE_PROJECT_ID || 'psicologiawii').catch(() => null);
  if (!gestor) return json({ ok: false, error: 'No autorizado' }, 401);

  await prepararBaseD1(env.DB, true);
  const target = String(url.searchParams.get('tabla') || 'todas').trim().toLowerCase();
  const tz = request.cf?.timezone || '';
  const sembrados = {};

  if (target === 'todas' || target === 'negocio') {
    await guardarNegocioD1(env.DB, negocioSemilla, gestor.uid);
    sembrados.negocio = 1;
  }
  if (target === 'todas' || target === 'servicios') {
    const listaSrv = Array.isArray(serviciosSemilla) ? serviciosSemilla : [];
    await guardarServiciosLoteD1(env.DB, listaSrv, gestor.uid, tz);
    sembrados.servicios = listaSrv.length;
  }
  if (target === 'todas' || target === 'noticias') {
    const listaNt = Array.isArray(noticiasSemilla) ? noticiasSemilla : [];
    await guardarNoticiasLoteD1(env.DB, listaNt, gestor.uid);
    sembrados.noticias = listaNt.length;
  }
  if (target === 'todas' || target === 'galeria') {
    const listaGal = Array.isArray(galeriaSemilla) ? galeriaSemilla : [];
    await guardarGaleriaLoteD1(env.DB, listaGal, gestor.uid, tz);
    sembrados.galeria = listaGal.length;
  }
  if (target === 'blogs') {
    const listaBl = Array.isArray(blogsSemilla) ? blogsSemilla : Object.values(blogsSemilla || {});
    await guardarBlogsLoteD1(env.DB, listaBl, gestor.uid, tz);
    sembrados.blogs = listaBl.length;
  }

  await purgePublicCache(url.origin);
  return json({ ok: true, sembrados });
}

async function handleGestorRedeploy(request, env, url, ctx) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Method Not Allowed' }, 405);
  if (!esMismoOrigen(request, url)) return json({ ok: false, error: 'Origen no autorizado' }, 403);
  const gestor = await verificarGestorFirebase(request, env.FIREBASE_PROJECT_ID || 'psicologiawii').catch(() => null);
  if (!gestor) return json({ ok: false, error: 'No autorizado' }, 401);
  const hookUrl = String(env.DEPLOY_HOOK_URL || env.CF_DEPLOY_HOOK || '').trim();
  if (!hookUrl) return json({ ok: false, sinHook: true, error: 'DEPLOY_HOOK_URL no configurada en Runtime Variables del Worker' }, 200);
  const ok = dispararRedeploySelectivo(env, ctx, 'negocio', true);
  return json({ ok, mensaje: 'Build SEO solicitado en Cloudflare' });
}

// =============================================================================
// 3. R2 MEDIA PÚBLICO & PRIVADO (/media/* y /api/gestor/media)
// =============================================================================
async function handlePublicMedia(request, env, url, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405 });
  const key = cleanMediaKey(url.pathname.slice('/media/'.length));
  if (!key || key.startsWith('_meta/') || !env.MEDIA) return new Response('Not Found', { status: 404 });

  const cacheReq = new Request(`${url.origin}/media/${key}`, { method: 'GET' });
  const hit = await safeCacheMatch(cacheReq);
  if (hit) return request.method === 'HEAD' ? new Response(null, { status: hit.status, headers: hit.headers }) : hit;

  const obj = await env.MEDIA.get(key);
  if (!obj) return new Response('Not Found', { status: 404, headers: { 'Cache-Control': 'no-store' } });

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.get('content-type')) headers.set('content-type', 'image/webp');
  headers.set('etag', obj.httpEtag);
  headers.set('cache-control', MEDIA_CACHE_CC);

  const res = new Response(request.method === 'HEAD' ? null : obj.body, { status: 200, headers });
  if (request.method === 'GET') {
    const saveTask = safeCachePut(cacheReq, res.clone());
    if (ctx?.waitUntil) ctx.waitUntil(saveTask);
    else await saveTask;
  }
  return res;
}

async function handleGestorMedia(request, env, url) {
  if (request.method !== 'GET' && !esMismoOrigen(request, url)) return json({ ok: false, error: 'Origen no autorizado' }, 403);
  if (!env.MEDIA) return json({ ok: false, error: 'Bucket R2 MEDIA no configurado' }, 500);
  const gestor = await verificarGestorFirebase(request, env.FIREBASE_PROJECT_ID || 'psicologiawii').catch(() => null);
  if (!gestor) return json({ ok: false, error: 'No autorizado' }, 401);

  if (request.method === 'GET') {
    const prefix = cleanMediaKey(url.searchParams.get('prefix') || '');
    const list = await env.MEDIA.list({ prefix, limit: 200 });
    return json({
      ok: true,
      objetos: (list.objects || []).filter((o) => !o.key.startsWith('_meta/')).map((o) => ({ key: o.key, url: `/media/${o.key}`, size: o.size, uploaded: o.uploaded }))
    });
  }

  if (request.method === 'POST') {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof Blob)) return json({ ok: false, error: 'Archivo requerido (campo file)' }, 400);
    if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) return json({ ok: false, error: 'Tamaño máximo permitido: 6 MB' }, 400);
    const mime = String(file.type || 'image/webp').toLowerCase();
    if (!MIME_MEDIA_OK.has(mime)) return json({ ok: false, error: 'Solo se permiten imágenes (WebP/PNG/JPG/AVIF)' }, 400);

    const ext = mime.includes('svg') ? 'svg' : mime.includes('png') ? 'png' : mime.includes('jpeg') ? 'jpg' : mime.includes('avif') ? 'avif' : 'webp';
    const rawKey = String(form?.get('key') || '').trim();
    const carpeta = cleanMediaKey(String(form?.get('carpeta') || 'general')) || 'general';
    const baseName = cleanMediaKey(String(form?.get('nombre') || '')).replace(/\//g, '-').slice(0, 48);
    const uid = `${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 6)}`;
    const key = rawKey ? cleanMediaKey(rawKey) : `${carpeta}/${baseName ? `${baseName}-` : ''}${uid}.${ext}`;

    await env.MEDIA.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: mime, cacheControl: MEDIA_CACHE_CC } });
    try { await getEdgeCache()?.delete(new Request(`${url.origin}/media/${key}`, { method: 'GET' })); } catch {}
    return json({ ok: true, key, url: `/media/${key}`, size: file.size });
  }

  if (request.method === 'DELETE') {
    const key = cleanMediaKey(url.searchParams.get('key') || '');
    if (!key || key.startsWith('_meta/')) return json({ ok: false, error: 'Parámetro key requerido' }, 400);
    await env.MEDIA.delete(key);
    try { await getEdgeCache()?.delete(new Request(`${url.origin}/media/${key}`, { method: 'GET' })); } catch {}
    return json({ ok: true, key });
  }

  return json({ ok: false, error: 'Method Not Allowed' }, 405);
}

// Cascada de modelos Gemini ordenada por mayor cuota gratuita (test.md) y caché en isolate
const MODELOS_GEMINI = [
  'gemini-3.5-flash-lite', // 15 RPM · 250K TPM · 500 RPD (recomendado Google)
  'gemini-3.1-flash-lite', // 15 RPM · 250K TPM · 500 RPD
  'gemini-3.8-flash',      // 5 RPM  · 250K TPM · 20 RPD
  'gemini-3.6-flash',      // 5 RPM  · 250K TPM · 20 RPD
  'gemini-4-hydrogen',     // 5 RPM  · 250K TPM · 20 RPD
  'gemini-3-flash',        // 5 RPM  · 250K TPM · 20 RPD
  'gemini-2.5-flash-lite'  // 10 RPM · 250K TPM · 20 RPD
];
let _modeloGeminiActivo = MODELOS_GEMINI[0];

const esErrorThinkingAi = (status, msg = '') => status === 400 && /thinking|budget|level/i.test(msg);
const esErrorFatalAi = (status, apiStatus = '', msg = '') =>
  status === 401 || status === 403 || apiStatus === 'PERMISSION_DENIED' || /api key not valid|api_key_invalid|permission/i.test(msg);

async function postModeloGemini(modelo, apiKey, payload) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Error Gemini (${res.status})`);
    err.status = res.status;
    err.apiStatus = data?.error?.status || '';
    throw err;
  }
  const text = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
  if (!text) throw new Error('Gemini no devolvió ninguna respuesta válida');
  return text;
}

async function handlePublicAi(request, env, url) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Method Not Allowed' }, 405);
  if (!esMismoOrigen(request, url)) return json({ ok: false, error: 'Origen no autorizado' }, 403);
  const apiKey = String(env?.GEMINI_API_KEY || '').replace(/^['"]|['"]$/g, '').trim();
  if (!apiKey) return json({ ok: false, error: 'GEMINI_API_KEY no configurada en el Worker' }, 503);

  const body = await request.json().catch(() => null);
  const prompt = String(body?.prompt || '').trim();
  if (!prompt || prompt.length > 24000) return json({ ok: false, error: 'Prompt inválido o demasiado extenso' }, 400);

  const systemInstruction = String(body?.systemInstruction || '').trim();
  const generationConfig = {
    temperature: 0.2,
    responseMimeType: body?.responseMimeType === 'application/json' ? 'application/json' : 'text/plain'
  };
  if (body?.responseSchema && typeof body.responseSchema === 'object') {
    generationConfig.responseSchema = body.responseSchema;
  }
  if (body?.thinkingLevel) {
    generationConfig.thinkingConfig = { thinkingLevel: String(body.thinkingLevel) };
  }

  const payload = { contents: [{ parts: [{ text: prompt }] }], generationConfig };
  if (systemInstruction) payload.systemInstruction = { parts: [{ text: systemInstruction.slice(0, 8000) }] };

  const cola = [_modeloGeminiActivo, ...MODELOS_GEMINI.filter((m) => m !== _modeloGeminiActivo)];
  let ultimoErr = null;

  for (const modelo of cola) {
    try {
      let text;
      try {
        text = await postModeloGemini(modelo, apiKey, payload);
      } catch (err) {
        if (payload.generationConfig.thinkingConfig && esErrorThinkingAi(err.status, err.message)) {
          const { thinkingConfig: _, ...sinThinking } = payload.generationConfig;
          text = await postModeloGemini(modelo, apiKey, { ...payload, generationConfig: sinThinking });
        } else {
          throw err;
        }
      }
      _modeloGeminiActivo = modelo;
      return json({ ok: true, text, model: modelo });
    } catch (err) {
      ultimoErr = err;
      if (esErrorFatalAi(err.status, err.apiStatus, err.message)) {
        return json({
          ok: false,
          error: `GEMINI_API_KEY inválida o sin permisos en Google (${err.status}). Verifica la clave en Cloudflare Secrets. (${err.message})`
        }, err.status || 403);
      }
    }
  }

  return json({
    ok: false,
    error: `Todos los modelos Gemini fallaron (${cola[0]}): ${ultimoErr?.message || 'Error desconocido'}`
  }, ultimoErr?.status || 502);
}

// =============================================================================
// 4. ROUTER PRINCIPAL WORKER
// =============================================================================
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path.startsWith('/media/')) return handlePublicMedia(request, env, url, ctx);

    if (path === '/api/ai') return handlePublicAi(request, env, url);
    if (path === '/api/public/psicologiawii') return handlePublicBootstrap(request, env, url, ctx);
    if (path === '/api/public/servicios' || path === '/api/public/blogs' || path === '/api/public/noticias' || path === '/api/public/negocio' || path === '/api/public/galeria') {
      return handlePublicTabla(request, env, url, ctx, path.slice('/api/public/'.length));
    }
    if (path === '/api/public/blogs/stats') return handlePublicBlogStats(request, env, url, ctx);
    if (path === '/api/public/noticias/stats') return handlePublicNoticiaStats(request, env, url, ctx);
    if (path === '/api/public/formularios' || path === '/api/public/forms') return handlePublicFormularios(request, env, url);
    if (path === '/api/public/reviews') return handlePublicReviews(request, env, url, ctx);

    if (path === '/api/gestor/sembrar') return handleGestorSembrar(request, env, url);
    if (path === '/api/gestor/redeploy') return handleGestorRedeploy(request, env, url, ctx);
    if (path === '/api/gestor/media') return handleGestorMedia(request, env, url);
    if (path.startsWith('/api/gestor/')) {
      const recurso = path.slice('/api/gestor/'.length).replace(/\/+$/, '');
      if (RECURSOS_GESTOR.has(recurso)) return handleGestorRecurso(request, env, url, ctx, recurso);
    }

    if (path.startsWith('/api/')) return json({ ok: false, error: 'Not found' }, 404);
    return env.ASSETS.fetch(request);
  }
};
