// src/semillas/tablas/blogs.js
// Tabla: blogs (100% camelCase, 23 columnas, solo estado 'publicado'|'borrador', simétrica para Web + Jetpack Compose)
import { toPipe, fromPipe, ahoraUtc, hoyLocalSlash, toIsoUtc, cleanUserId, batchUpsertFilas, construirCreateTableSQL } from './motor.js';

const normalizarEstadoBlog = (estado, activo) =>
  (estado === 'borrador' || activo === false || activo === 0) ? 'borrador' : 'publicado';

export const TABLA_BLOGS = {
  nombre: 'blogs',
  pk: 'id',
  columnas: {
    id: "TEXT NOT NULL",
    postId: "TEXT DEFAULT ''",
    likes: "INTEGER NOT NULL DEFAULT 0",
    pin: "INTEGER NOT NULL DEFAULT 0",
    vistas: "INTEGER NOT NULL DEFAULT 0",
    estado: "TEXT NOT NULL DEFAULT 'publicado'",
    lang: "TEXT NOT NULL DEFAULT 'es'",
    langId: "TEXT DEFAULT ''",
    slug: "TEXT NOT NULL DEFAULT ''",
    titulo: "TEXT NOT NULL DEFAULT ''",
    categoria: "TEXT DEFAULT ''",
    autor: "TEXT DEFAULT ''",
    descripcion: "TEXT DEFAULT ''",
    contenidoMD: "TEXT DEFAULT ''",
    imagen: "TEXT DEFAULT ''",
    imagenTop: "TEXT DEFAULT ''",
    tags: "TEXT DEFAULT ''",
    keywords: "TEXT DEFAULT ''",
    lecturaTM: "TEXT DEFAULT ''",
    publicado: "TEXT DEFAULT ''",
    userId: "TEXT DEFAULT ''",
    creado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP",
    actualizado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_blogs_lang ON blogs(lang, estado, pin DESC, creado DESC)',
    'CREATE INDEX IF NOT EXISTS idx_blogs_slug ON blogs(lang, slug)',
    'CREATE INDEX IF NOT EXISTS idx_blogs_postId ON blogs(postId)'
  ],
  // Migra automáticamente tablas viejas (tipo / user_id / contenido_html / activo o DDL con strftime) al esquema limpio de 23 cols
  async migrarTabla(db, actuales) {
    if (!actuales.size) return false;
    const esVieja = actuales.has('tipo') || actuales.has('user_id') || actuales.has('contenido_html') || actuales.has('activo');
    const ddlRow = !esVieja
      ? await db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'blogs' LIMIT 1`).first().catch(() => null)
      : null;
    const faltaCurrentTs = Boolean(ddlRow?.sql && !/creado\s+TEXT\s+NOT\s+NULL\s+DEFAULT\s+CURRENT_TIMESTAMP/i.test(ddlRow.sql));
    if (!esVieja && !faltaCurrentTs) return false;

    const { results: viejas = [] } = await db.prepare(`SELECT * FROM blogs`).all().catch(() => ({ results: [] }));
    const blogsPrevios = [];

    const filasNoticias = [];
    for (const r of viejas) {
      if (r.tipo === 'noticia') {
        const baseId = String(r.lang_id || r.slug || r.id || '').trim();
        if (!baseId) continue;
        filasNoticias.push({
          id: baseId,
          lang: String(r.lang || 'es'),
          likes: Number(r.likes || 0),
          pin: r.pin ? 1 : 0,
          estado: (r.activo === 0 || r.activo === false) ? 'finalizado' : String(r.estado || 'activo'),
          badge: String(r.categoria || 'Campaña'),
          titulo: String(r.titulo || ''),
          descripcion: String(r.descripcion || ''),
          flyerImg: String(r.imagen || '/imgwii/psicologa-sofia-consulta.webp'),
          thumbImg: String(r.imagen_top || r.imagen || '/imgwii/psicologa-sofia-consulta.webp'),
          fechaTexto: String(r.fecha_texto || ''),
          fechaInicio: String(r.fecha_inicio || '').replace(/-/g, '/'),
          fechaFin: String(r.fecha_fin || '').replace(/-/g, '/'),
          estadoTexto: String(r.estado_texto || ''),
          wsMsg: String(r.ws_msg || ''),
          userId: cleanUserId(r.user_id ?? r.userId),
          creado: toIsoUtc(r.creado),
          actualizado: toIsoUtc(r.actualizado)
        });
      } else {
        blogsPrevios.push(r);
      }
    }
    if (filasNoticias.length) await batchUpsertFilas(db, 'noticias', ['id', 'lang'], filasNoticias);

    await db.prepare(`DROP TABLE IF EXISTS blogs`).run();
    await db.prepare(construirCreateTableSQL(TABLA_BLOGS)).run();

    const filasBlogs = blogsPrevios.map((r) => {
      const pId = String(r.postId ?? r.post_id ?? (/^\d+$/.test(String(r.id || '')) ? r.id : '')).trim();
      const uid = (!r.id || r.id === pId || /^\d+$/.test(String(r.id))) ? crypto.randomUUID() : String(r.id);
      return {
        id: uid,
        postId: pId,
        likes: Number(r.likes || 0),
        pin: r.pin ? 1 : 0,
        vistas: Number(r.vistas || 0),
        estado: normalizarEstadoBlog(r.estado, r.activo),
        lang: String(r.lang || 'es'),
        langId: String(r.langId ?? r.lang_id ?? ''),
        slug: String(r.slug || uid),
        titulo: String(r.titulo || ''),
        categoria: String(r.categoria || ''),
        autor: String(r.autor || ''),
        descripcion: String(r.descripcion || ''),
        contenidoMD: String(r.contenidoMD ?? r.contenido_md ?? ''),
        imagen: String(r.imagen || ''),
        imagenTop: String(r.imagenTop ?? r.imagen_top ?? r.imagen ?? ''),
        tags: String(r.tags || ''),
        keywords: String(r.keywords || ''),
        lecturaTM: String(r.lecturaTM ?? r.lectura_tm ?? ''),
        publicado: String(r.publicado || hoyLocalSlash()).replace(/-/g, '/'),
        userId: cleanUserId(r.userId ?? r.user_id),
        creado: toIsoUtc(r.creado),
        actualizado: toIsoUtc(r.actualizado)
      };
    });
    await batchUpsertFilas(db, 'blogs', 'id', filasBlogs);
    return true;
  }
};

export function filaBlogAPost(r) {
  return {
    id: r.id,
    postId: r.postId || '',
    likes: Number(r.likes || 0),
    pin: Boolean(r.pin),
    vistas: Number(r.vistas || 0),
    estado: normalizarEstadoBlog(r.estado, r.activo),
    lang: r.lang || 'es',
    langId: r.langId || '',
    slug: r.slug || r.id,
    titulo: r.titulo || '',
    categoria: r.categoria || '',
    autor: r.autor || '',
    descripcion: r.descripcion || '',
    contenidoMD: r.contenidoMD || '',
    imagen: r.imagen || '',
    imagenTop: r.imagenTop || r.imagen || '',
    tags: fromPipe(r.tags),
    keywords: fromPipe(r.keywords),
    lecturaTM: r.lecturaTM || '',
    publicado: (r.publicado || '').replace(/-/g, '/'),
    userId: cleanUserId(r.userId),
    creado: r.creado ? toIsoUtc(r.creado) : '',
    actualizado: r.actualizado ? toIsoUtc(r.actualizado) : ''
  };
}

export async function guardarBlogsLoteD1(db, items = [], uid = '', tz = '') {
  const lista = (Array.isArray(items) ? items : [items]).filter((x) => x && typeof x === 'object');
  if (!lista.length) return [];

  const { results: actuales = [] } = await db
    .prepare(`SELECT id, postId, lang, vistas, likes, creado FROM blogs`)
    .all()
    .catch(() => ({ results: [] }));
  const porId = new Map(actuales.map((r) => [r.id, r]));
  const porPostLang = new Map(actuales.filter((r) => r.postId).map((r) => [`${r.postId}|${r.lang}`, r]));

  const nowIso = ahoraUtc();
  const filasUpsert = [];
  const salida = [];

  for (const item of lista) {
    const creadoIso = toIsoUtc(item.creado, nowIso);
    const postId = String(item.postId || (/^\d+$/.test(String(item.id || '')) ? item.id : '')).trim();
    const lang = String(item.lang || 'es').trim();
    const rawId = String(item.id || '').trim();
    const hitPost = postId ? porPostLang.get(`${postId}|${lang}`) : null;
    const id = (!rawId || (postId && rawId === postId) || /^\d+$/.test(rawId))
      ? (hitPost?.id || crypto.randomUUID())
      : rawId;
    const prev = porId.get(id) || hitPost;
    const publicadoFmt = String(item.publicado || hoyLocalSlash(tz)).replace(/-/g, '/');
    const ownerId = cleanUserId(item.userId) || cleanUserId(uid);

    filasUpsert.push({
      id,
      postId,
      likes: Number(item.likes || 0),
      pin: item.pin ? 1 : 0,
      vistas: Number(item.vistas || 0),
      estado: normalizarEstadoBlog(item.estado, item.activo),
      lang,
      langId: String(item.langId || ''),
      slug: String(item.slug || id),
      titulo: String(item.titulo || ''),
      categoria: String(item.categoria || ''),
      autor: String(item.autor || ''),
      descripcion: String(item.descripcion || ''),
      contenidoMD: String(item.contenidoMD || ''),
      imagen: String(item.imagen || ''),
      imagenTop: String(item.imagenTop || item.imagen || ''),
      tags: toPipe(item.tags),
      keywords: toPipe(item.keywords),
      lecturaTM: String(item.lecturaTM || ''),
      publicado: publicadoFmt,
      userId: ownerId,
      creado: creadoIso,
      actualizado: nowIso
    });

    salida.push({
      ...item,
      id,
      postId,
      userId: ownerId,
      publicado: publicadoFmt,
      vistas: Number(prev?.vistas ?? item.vistas ?? 0),
      likes: Number(prev?.likes ?? item.likes ?? 0),
      creado: prev?.creado ? toIsoUtc(prev.creado, creadoIso) : creadoIso,
      actualizado: nowIso
    });
  }

  await batchUpsertFilas(db, 'blogs', 'id', filasUpsert, ['vistas', 'likes', 'creado']);
  return salida;
}

export async function guardarBlogD1(db, item = {}, uid = '', tz = '') {
  const [guardado] = await guardarBlogsLoteD1(db, [item], uid, tz);
  return guardado;
}
