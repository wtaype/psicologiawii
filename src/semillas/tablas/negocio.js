// src/semillas/tablas/negocio.js
// Tabla 1: negocio (1 fila por idioma: 'es', 'en', 'pt'...) — Única fuente de verdad de columnas y mapeo
import { toPipe, fromPipe, pickLang, toEpochMs, detectarIdiomas, upsertFilaPlana } from './motor.js';

export const TABLA_NEGOCIO = {
  nombre: 'negocio',
  pk: 'lang',
  columnas: {
    lang: "TEXT NOT NULL",
    nombre: "TEXT NOT NULL DEFAULT ''",
    nombre_corto: "TEXT DEFAULT ''",
    especialista: "TEXT NOT NULL DEFAULT ''",
    colegiatura: "TEXT DEFAULT '49425'",
    titulo: "TEXT DEFAULT ''",
    grado: "TEXT DEFAULT ''",
    enfoques: "TEXT DEFAULT ''",
    bio: "TEXT DEFAULT ''",
    logo: "TEXT DEFAULT '/imgwii/logo.webp'",
    logo_full: "TEXT DEFAULT '/imgwii/logo_full.webp'",
    foto_especialista: "TEXT DEFAULT '/imgwii/hero/psicologa-sofia-reynaga.webp'",
    lanzamiento_fecha: "TEXT DEFAULT '2020-03-15'",
    whatsapp: "TEXT DEFAULT ''",
    telefono: "TEXT DEFAULT ''",
    email: "TEXT DEFAULT ''",
    email_pacientes: "TEXT DEFAULT ''",
    horario: "TEXT DEFAULT ''",
    hora_sem_abre: "TEXT DEFAULT '08:00'",
    hora_sem_cierra: "TEXT DEFAULT '20:00'",
    hora_sab_abre: "TEXT DEFAULT '08:00'",
    hora_sab_cierra: "TEXT DEFAULT '20:00'",
    hero_badge: "TEXT DEFAULT ''",
    hero_titulo: "TEXT DEFAULT ''",
    hero_subtitulo: "TEXT DEFAULT ''",
    hero_img: "TEXT DEFAULT '/imgwii/hero.webp'",
    driver_titulo: "TEXT DEFAULT ''",
    driver_desc: "TEXT DEFAULT ''",
    driver_precio: "REAL NOT NULL DEFAULT 85",
    metrica_years: "TEXT DEFAULT '6+'",
    metrica_pacientes: "TEXT DEFAULT '450+'",
    metrica_confidencialidad: "TEXT DEFAULT '100%'",
    metrica_satisfaccion: "TEXT DEFAULT '98%'",
    sede_lima_nombre: "TEXT DEFAULT ''",
    sede_lima_tag: "TEXT DEFAULT ''",
    sede_lima_atencion: "TEXT DEFAULT ''",
    sede_lima_direccion: "TEXT DEFAULT ''",
    sede_lima_referencia: "TEXT DEFAULT ''",
    sede_lima_distrito: "TEXT DEFAULT 'Villa El Salvador'",
    sede_lima_ciudad: "TEXT DEFAULT 'Lima'",
    sede_lima_pais: "TEXT DEFAULT 'PE'",
    sede_lima_maps: "TEXT DEFAULT ''",
    sede_lima_lat: "REAL DEFAULT -12.2084",
    sede_lima_lng: "REAL DEFAULT -76.9387",
    sede_online_nombre: "TEXT DEFAULT ''",
    sede_online_tag: "TEXT DEFAULT ''",
    sede_online_atencion: "TEXT DEFAULT ''",
    sede_online_direccion: "TEXT DEFAULT ''",
    sede_online_referencia: "TEXT DEFAULT ''",
    facebook: "TEXT DEFAULT ''",
    instagram: "TEXT DEFAULT ''",
    tiktok: "TEXT DEFAULT ''",
    linkedin: "TEXT DEFAULT ''",
    youtube: "TEXT DEFAULT ''",
    twitter: "TEXT DEFAULT ''",
    web: "TEXT DEFAULT ''",
    seo_titulo: "TEXT DEFAULT ''",
    seo_desc: "TEXT DEFAULT ''",
    seo_intencion: "TEXT DEFAULT ''",
    seo_audiencia: "TEXT DEFAULT ''",
    seo_keywords: "TEXT DEFAULT ''",
    seo_img: "TEXT DEFAULT ''",
    seo_img_alt: "TEXT DEFAULT ''",
    seo_img_caption: "TEXT DEFAULT ''",
    rango_precios: "TEXT DEFAULT 'S/ 55 - S/ 230'",
    moneda: "TEXT DEFAULT 'PEN'",
    user_id: "TEXT DEFAULT ''",
    creado: "INTEGER NOT NULL DEFAULT 0",
    actualizado: "INTEGER NOT NULL DEFAULT 0"
  },
  indices: []
};

export function armarNegocioDesdeFilas(rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const esRow = rows.find((r) => r.lang === 'es') || rows[0];
  const langs = rows.map((r) => r.lang).filter(Boolean);
  const mapOf = (col) => Object.fromEntries(rows.map((r) => [r.lang, r[col] || esRow[col] || '']));
  const pipeMapOf = (col) => Object.fromEntries(rows.map((r) => [r.lang, fromPipe(r[col] || esRow[col] || '')]));

  return {
    id: 'principal',
    principal: true,
    userId: esRow.user_id || '',
    creado: esRow.creado || 0,
    actualizado: esRow.actualizado || 0,
    moneda: esRow.moneda || 'PEN',
    langPrincipal: 'es',
    langs,
    identidad: {
      nombre: mapOf('nombre'),
      nombreCorto: mapOf('nombre_corto'),
      especialista: esRow.especialista || 'Lic. Sofia Reynaga Pachas',
      colegiatura: esRow.colegiatura || '49425',
      titulo: mapOf('titulo'),
      grado: mapOf('grado'),
      enfoques: mapOf('enfoques'),
      bio: mapOf('bio'),
      lanzamientoFecha: esRow.lanzamiento_fecha || '2020-03-15',
      logo: esRow.logo || '/imgwii/logo.webp',
      logoFull: esRow.logo_full || '/imgwii/logo_full.webp',
      imagenSede: esRow.foto_especialista || '/imgwii/hero/psicologa-sofia-reynaga.webp'
    },
    contacto: {
      celular: esRow.telefono || '+51 960 332 958',
      telefono: esRow.telefono || '+51 960 332 958',
      whatsapp: esRow.whatsapp || '51960332958',
      email: esRow.email || '',
      emailPacientes: esRow.email_pacientes || '',
      horario: mapOf('horario')
    },
    horarios: {
      semana: { abre: esRow.hora_sem_abre || '08:00', cierra: esRow.hora_sem_cierra || '20:00' },
      sabado: { abre: esRow.hora_sab_abre || '08:00', cierra: esRow.hora_sab_cierra || '20:00' }
    },
    ubicacion: {
      direccion: esRow.sede_lima_direccion || '',
      referencia: esRow.sede_lima_referencia || '',
      distrito: esRow.sede_lima_distrito || 'Villa El Salvador',
      ciudad: esRow.sede_lima_ciudad || 'Lima',
      pais: esRow.sede_lima_pais || 'PE',
      mapsUrl: esRow.sede_lima_maps || '',
      coordenadas: { lat: Number(esRow.sede_lima_lat ?? -12.2084), lng: Number(esRow.sede_lima_lng ?? -76.9387) }
    },
    sedes: [
      {
        id: 'lima',
        activo: true,
        modalidad: 'Presencial',
        nombre: mapOf('sede_lima_nombre'),
        tag: mapOf('sede_lima_tag'),
        atencion: mapOf('sede_lima_atencion'),
        direccion: esRow.sede_lima_direccion || '',
        referencia: esRow.sede_lima_referencia || '',
        distrito: esRow.sede_lima_distrito || 'Villa El Salvador',
        ciudad: esRow.sede_lima_ciudad || 'Lima',
        pais: esRow.sede_lima_pais || 'PE',
        mapsUrl: esRow.sede_lima_maps || '',
        coordenadas: { lat: Number(esRow.sede_lima_lat ?? -12.2084), lng: Number(esRow.sede_lima_lng ?? -76.9387) }
      },
      {
        id: 'online',
        activo: true,
        modalidad: 'Virtual',
        nombre: mapOf('sede_online_nombre'),
        tag: mapOf('sede_online_tag'),
        atencion: mapOf('sede_online_atencion'),
        direccion: esRow.sede_online_direccion || '',
        referencia: esRow.sede_online_referencia || '',
        distrito: 'Online',
        ciudad: esRow.sede_lima_ciudad || 'Lima',
        pais: esRow.sede_lima_pais || 'PE',
        mapsUrl: '',
        coordenadas: { lat: 0, lng: 0 }
      }
    ],
    metricas: {
      years: esRow.metrica_years || '6+',
      pacientes: esRow.metrica_pacientes || '450+',
      colegiatura: esRow.colegiatura || '49425',
      confidencialidad: esRow.metrica_confidencialidad || '100%',
      satisfaccion: esRow.metrica_satisfaccion || '98%'
    },
    hero: {
      badge: mapOf('hero_badge'),
      titulo: mapOf('hero_titulo'),
      subtitulo: mapOf('hero_subtitulo'),
      imgHero: esRow.hero_img || '/imgwii/hero.webp',
      driverTitulo: mapOf('driver_titulo'),
      driverDesc: mapOf('driver_desc'),
      driverPrecio: Number(esRow.driver_precio ?? 85)
    },
    redes: {
      whatsapp: esRow.whatsapp ? `https://wa.me/${String(esRow.whatsapp).replace(/\D/g, '')}` : '',
      facebook: esRow.facebook || '',
      instagram: esRow.instagram || '',
      tiktok: esRow.tiktok || '',
      linkedin: esRow.linkedin || '',
      youtube: esRow.youtube || '',
      twitter: esRow.twitter || '',
      web: esRow.web || ''
    },
    seo: {
      titulo: mapOf('seo_titulo'),
      descripcion: mapOf('seo_desc'),
      intencion: mapOf('seo_intencion'),
      audiencia: pipeMapOf('seo_audiencia'),
      keywords: pipeMapOf('seo_keywords'),
      rangoPrecios: esRow.rango_precios || 'S/ 55 - S/ 230',
      imagen: {
        url: esRow.seo_img || esRow.foto_especialista || '/imgwii/hero/psicologa-sofia-reynaga.webp',
        width: 1200,
        height: 630,
        type: 'image/webp',
        alt: esRow.seo_img_alt || esRow.nombre || 'Consultorio Psicológico América',
        caption: esRow.seo_img_caption || ''
      }
    }
  };
}

export async function guardarNegocioD1(db, item = {}, uid = '') {
  const now = Date.now();
  const creadoMs = toEpochMs(item.creado, now);
  const iden = item.identidad || {};
  const cont = item.contacto || {};
  const hor = item.horarios || {};
  const ubi = item.ubicacion || {};
  const hero = item.hero || {};
  const met = item.metricas || {};
  const redes = item.redes || {};
  const seo = item.seo || {};
  const sedes = Array.isArray(item.sedes) ? item.sedes : [];
  const sLima = sedes.find((s) => s.id === 'lima' || s.modalidad === 'Presencial') || sedes[0] || {};
  const sOnline = sedes.find((s) => s.id === 'online' || s.modalidad === 'Virtual') || sedes[1] || {};
  const langs = detectarIdiomas(item, [iden.nombre, hero.titulo, seo.titulo]);

  for (const lang of langs) {
    await upsertFilaPlana(db, 'negocio', 'lang', {
      lang,
      nombre: String(pickLang(iden.nombre, lang, item.nombre || 'Consultorio Psicológico América')),
      nombre_corto: String(pickLang(iden.nombreCorto, lang, 'Psicología América')),
      especialista: String(iden.especialista || item.especialista || 'Lic. Sofia Reynaga Pachas'),
      colegiatura: String(iden.colegiatura || met.colegiatura || '49425').replace(/[^0-9]/g, '') || '49425',
      titulo: String(pickLang(iden.titulo, lang, '')),
      grado: String(pickLang(iden.grado, lang, '')),
      enfoques: String(pickLang(iden.enfoques, lang, '')),
      bio: String(pickLang(iden.bio, lang, '')),
      logo: String(iden.logo || '/imgwii/logo.webp'),
      logo_full: String(iden.logoFull || '/imgwii/logo_full.webp'),
      foto_especialista: String(iden.imagenSede || '/imgwii/hero/psicologa-sofia-reynaga.webp'),
      lanzamiento_fecha: String(iden.lanzamientoFecha || '2020-03-15'),
      whatsapp: String(cont.whatsapp || '51960332958').replace(/\D/g, ''),
      telefono: String(cont.celular || cont.telefono || '+51 960 332 958'),
      email: String(cont.email || cont.correo || item.email || ''),
      email_pacientes: String(cont.emailPacientes || cont.correoPacientes || ''),
      horario: String(pickLang(cont.horario, lang, '')),
      hora_sem_abre: String(hor.semana?.abre || '08:00'),
      hora_sem_cierra: String(hor.semana?.cierra || '20:00'),
      hora_sab_abre: String(hor.sabado?.abre || '08:00'),
      hora_sab_cierra: String(hor.sabado?.cierra || '20:00'),
      hero_badge: String(pickLang(hero.badge, lang, '')),
      hero_titulo: String(pickLang(hero.titulo, lang, '')),
      hero_subtitulo: String(pickLang(hero.subtitulo, lang, '')),
      hero_img: String(hero.imgHero || '/imgwii/hero.webp'),
      driver_titulo: String(pickLang(hero.driverTitulo, lang, '')),
      driver_desc: String(pickLang(hero.driverDesc, lang, '')),
      driver_precio: Number(hero.driverPrecio ?? 85),
      metrica_years: String(met.years || '6+'),
      metrica_pacientes: String(met.pacientes || '450+'),
      metrica_confidencialidad: String(met.confidencialidad || '100%'),
      metrica_satisfaccion: String(met.satisfaccion || '98%'),
      sede_lima_nombre: String(pickLang(sLima.nombre, lang, '')),
      sede_lima_tag: String(pickLang(sLima.tag, lang, '')),
      sede_lima_atencion: String(pickLang(sLima.atencion, lang, '')),
      sede_lima_direccion: String(sLima.direccion || ubi.direccion || ''),
      sede_lima_referencia: String(sLima.referencia || ubi.referencia || ''),
      sede_lima_distrito: String(sLima.distrito || ubi.distrito || 'Villa El Salvador'),
      sede_lima_ciudad: String(sLima.ciudad || ubi.ciudad || 'Lima'),
      sede_lima_pais: String(sLima.pais || ubi.pais || 'PE'),
      sede_lima_maps: String(sLima.mapsUrl || ubi.mapsUrl || ''),
      sede_lima_lat: Number(sLima.coordenadas?.lat ?? ubi.coordenadas?.lat ?? -12.2084),
      sede_lima_lng: Number(sLima.coordenadas?.lng ?? ubi.coordenadas?.lng ?? -76.9387),
      sede_online_nombre: String(pickLang(sOnline.nombre, lang, '')),
      sede_online_tag: String(pickLang(sOnline.tag, lang, 'Google Meet & Teams')),
      sede_online_atencion: String(pickLang(sOnline.atencion, lang, '')),
      sede_online_direccion: String(sOnline.direccion || ''),
      sede_online_referencia: String(sOnline.referencia || ''),
      facebook: String(redes.facebook || ''),
      instagram: String(redes.instagram || ''),
      tiktok: String(redes.tiktok || ''),
      linkedin: String(redes.linkedin || ''),
      youtube: String(redes.youtube || ''),
      twitter: String(redes.twitter || ''),
      web: String(redes.web || ''),
      seo_titulo: String(pickLang(seo.titulo, lang, '')),
      seo_desc: String(pickLang(seo.descripcion, lang, '')),
      seo_intencion: String(pickLang(seo.intencion, lang, '')),
      seo_audiencia: toPipe(pickLang(seo.audiencia, lang, [])),
      seo_keywords: toPipe(pickLang(seo.keywords, lang, [])),
      seo_img: String(typeof seo.imagen === 'object' ? (seo.imagen?.url || '') : (seo.imagen || '')),
      seo_img_alt: String(pickLang(seo.imagen?.alt ?? seo.imagenAlt, lang, '')),
      seo_img_caption: String(pickLang(seo.imagen?.caption ?? seo.imagenCaption, lang, '')),
      rango_precios: String(seo.rangoPrecios || 'S/ 55 - S/ 230'),
      moneda: String(item.moneda || 'PEN'),
      user_id: String(item.userId || uid),
      creado: creadoMs,
      actualizado: now
    });
  }
  return { ...item, id: 'principal', actualizado: now };
}
