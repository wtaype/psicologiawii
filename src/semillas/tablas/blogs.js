// src/semillas/tablas/blogs.js
// Tabla 3: blogs (unifica Artículos tipo='blog' + Campañas/Noticias tipo='noticia')
import { toPipe, fromPipe, pickLang, toEpochMs, detectarIdiomas, upsertFilaPlana } from './motor.js';

export const TABLA_BLOGS = {
  nombre: 'blogs',
  pk: 'id',
  columnas: {
    id: "TEXT NOT NULL",
    post_id: "TEXT DEFAULT ''",
    tipo: "TEXT NOT NULL DEFAULT 'blog'",
    slug: "TEXT NOT NULL DEFAULT ''",
    lang: "TEXT NOT NULL DEFAULT 'es'",
    lang_id: "TEXT DEFAULT ''",
    estado: "TEXT NOT NULL DEFAULT 'publicado'",
    activo: "INTEGER NOT NULL DEFAULT 1",
    pin: "INTEGER NOT NULL DEFAULT 0",
    categoria: "TEXT DEFAULT ''",
    autor: "TEXT DEFAULT ''",
    titulo: "TEXT NOT NULL DEFAULT ''",
    descripcion: "TEXT DEFAULT ''",
    contenido_md: "TEXT DEFAULT ''",
    contenido_html: "TEXT DEFAULT ''",
    imagen: "TEXT DEFAULT ''",
    imagen_top: "TEXT DEFAULT ''",
    tags: "TEXT DEFAULT ''",
    keywords: "TEXT DEFAULT ''",
    lectura_tm: "TEXT DEFAULT ''",
    fecha_texto: "TEXT DEFAULT ''",
    fecha_inicio: "TEXT DEFAULT ''",
    fecha_fin: "TEXT DEFAULT ''",
    estado_texto: "TEXT DEFAULT ''",
    ws_msg: "TEXT DEFAULT ''",
    vistas: "INTEGER NOT NULL DEFAULT 0",
    likes: "INTEGER NOT NULL DEFAULT 0",
    publicado: "TEXT DEFAULT ''",
    user_id: "TEXT DEFAULT ''",
    creado: "INTEGER NOT NULL DEFAULT 0",
    actualizado: "INTEGER NOT NULL DEFAULT 0"
  },
  indices: [
    'CREATE INDEX IF NOT EXISTS idx_blogs_tipo_lang ON blogs(tipo, lang, activo, pin DESC, creado DESC)',
    'CREATE INDEX IF NOT EXISTS idx_blogs_slug ON blogs(lang, slug)'
  ],
  migraciones: [
    `DELETE FROM blogs WHERE tipo = 'blog' AND id = '00000002' AND slug = 'couples-therapy-5-assertive-communication-keys-for-conflict-resolution'`,
    `UPDATE blogs SET id = '10001', post_id = '10001', vistas = CASE WHEN vistas >= 1240 THEN vistas - 1240 ELSE vistas END, likes = CASE WHEN likes >= 185 THEN likes - 185 ELSE likes END WHERE tipo = 'blog' AND id = '00000001' AND slug = 'terapia-de-pareja-claves-de-comunicacion-asertiva-y-resolucion-de-conflictos' AND NOT EXISTS (SELECT 1 FROM blogs b2 WHERE b2.id = '10001')`,
    `UPDATE blogs SET activo = 0, estado = 'borrador', actualizado = 1796699740000 WHERE tipo = 'blog' AND id = '10001' AND slug = 'terapia-de-pareja-claves-de-comunicacion-asertiva-y-resolucion-de-conflictos' AND actualizado < 1796699740000`
  ]
};

export function filaBlogAPost(r) {
  return {
    id: r.id,
    postId: r.post_id || r.id,
    slug: r.slug || r.id,
    lang: r.lang || 'es',
    langId: r.lang_id || '',
    estado: r.estado || 'publicado',
    activo: Boolean(r.activo),
    pin: Boolean(r.pin),
    categoria: r.categoria || '',
    autor: r.autor || '',
    titulo: r.titulo || '',
    descripcion: r.descripcion || '',
    contenidoMD: r.contenido_md || '',
    contenido: r.contenido_html || '',
    imagen: r.imagen || '',
    imagenTop: r.imagen_top || r.imagen || '',
    tags: fromPipe(r.tags),
    keywords: fromPipe(r.keywords),
    lecturaTM: r.lectura_tm || '',
    vistas: Number(r.vistas || 0),
    likes: Number(r.likes || 0),
    publicado: r.publicado || '',
    userId: r.user_id || '',
    creado: Number(r.creado || 0),
    actualizado: Number(r.actualizado || 0)
  };
}

export function armarNoticiasDesdeFilas(rows = []) {
  const grupos = new Map();
  for (const r of rows) {
    const baseId = r.lang_id || r.slug || r.id;
    if (!grupos.has(baseId)) grupos.set(baseId, []);
    grupos.get(baseId).push(r);
  }
  const salida = [];
  for (const [id, lista] of grupos.entries()) {
    const esRow = lista.find((x) => x.lang === 'es') || lista[0];
    const mapOf = (col) => Object.fromEntries(lista.map((x) => [x.lang, x[col] || esRow[col] || '']));
    salida.push({
      id,
      titulo: mapOf('titulo'),
      badge: mapOf('categoria'),
      fecha: mapOf('fecha_texto'),
      estado: mapOf('estado_texto'),
      fechaInicio: esRow.fecha_inicio || '',
      fechaFin: esRow.fecha_fin || '',
      estadoTipo: esRow.estado || 'activo',
      activo: Boolean(esRow.activo),
      pin: Boolean(esRow.pin),
      flyerImg: esRow.imagen || '/imgwii/psicologa-sofia-consulta.webp',
      thumbImg: esRow.imagen_top || esRow.imagen || '/imgwii/psicologa-sofia-consulta.webp',
      descripcion: mapOf('descripcion'),
      wsMsg: mapOf('ws_msg'),
      creado: Number(esRow.creado || 0),
      actualizado: Number(esRow.actualizado || 0),
      userId: esRow.user_id || ''
    });
  }
  return salida.sort((a, b) => (Boolean(b.pin) - Boolean(a.pin)) || ((b.actualizado || 0) - (a.actualizado || 0)));
}

export async function guardarBlogD1(db, item = {}, uid = '') {
  const now = Date.now();
  const creadoMs = toEpochMs(item.creado, now);
  const id = String(item.id || item.postId || `blog_${now}`).trim();

  await upsertFilaPlana(db, 'blogs', 'id', {
    id,
    post_id: String(item.postId || id),
    tipo: 'blog',
    slug: String(item.slug || id),
    lang: String(item.lang || 'es'),
    lang_id: String(item.langId || ''),
    estado: String(item.estado || (item.activo === false ? 'borrador' : 'publicado')),
    activo: item.activo === false ? 0 : 1,
    pin: item.pin ? 1 : 0,
    categoria: String(item.categoria || ''),
    autor: String(item.autor || ''),
    titulo: String(item.titulo || ''),
    descripcion: String(item.descripcion || ''),
    contenido_md: String(item.contenidoMD || ''),
    contenido_html: String(item.contenido || ''),
    imagen: String(item.imagen || ''),
    imagen_top: String(item.imagenTop || item.imagen || ''),
    tags: toPipe(item.tags),
    keywords: toPipe(item.keywords),
    lectura_tm: String(item.lecturaTM || ''),
    fecha_texto: '',
    fecha_inicio: '',
    fecha_fin: '',
    estado_texto: '',
    ws_msg: '',
    vistas: Number(item.vistas || 0),
    likes: Number(item.likes || 0),
    publicado: String(item.publicado || ''),
    user_id: String(item.userId || uid),
    creado: creadoMs,
    actualizado: now
  }, ['vistas', 'likes']);
  const metrics = await db.prepare(`SELECT vistas, likes FROM blogs WHERE id = ? LIMIT 1`).bind(id).first().catch(() => null);
  return { ...item, id, vistas: Number(metrics?.vistas ?? item.vistas ?? 0), likes: Number(metrics?.likes ?? item.likes ?? 0), actualizado: now };
}

export async function guardarNoticiaD1(db, item = {}, uid = '') {
  const now = Date.now();
  const creadoMs = toEpochMs(item.creado, now);
  const baseId = String(item.id || `nt-${now}`).trim();
  const langs = detectarIdiomas(item, [item.titulo, item.descripcion]);

  for (const lang of langs) {
    const rowId = lang === 'es' ? baseId : `${baseId}__${lang}`;
    await upsertFilaPlana(db, 'blogs', 'id', {
      id: rowId,
      post_id: baseId,
      tipo: 'noticia',
      slug: baseId,
      lang,
      lang_id: baseId,
      estado: String(item.estadoTipo || 'activo'),
      activo: item.activo === false ? 0 : 1,
      pin: item.pin ? 1 : 0,
      categoria: String(pickLang(item.badge, lang, 'Campaña')),
      autor: '',
      titulo: String(pickLang(item.titulo, lang, '')),
      descripcion: String(pickLang(item.descripcion, lang, '')),
      contenido_md: '',
      contenido_html: '',
      imagen: String(item.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
      imagen_top: String(item.thumbImg || item.flyerImg || '/imgwii/psicologa-sofia-consulta.webp'),
      tags: '',
      keywords: '',
      lectura_tm: '',
      fecha_texto: String(pickLang(item.fecha, lang, '')),
      fecha_inicio: String(item.fechaInicio || ''),
      fecha_fin: String(item.fechaFin || ''),
      estado_texto: String(pickLang(item.estado, lang, '')),
      ws_msg: String(pickLang(item.wsMsg, lang, '')),
      vistas: 0,
      likes: 0,
      publicado: String(item.fechaInicio || ''),
      user_id: String(item.userId || uid),
      creado: creadoMs,
      actualizado: now
    });
  }
  return { ...item, id: baseId, actualizado: now };
}
