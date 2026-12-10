// src/semillas/tablas/negocio.js
// Tabla: negocio (1 fila por idioma · 100% camelCase · DEFAULT CURRENT_TIMESTAMP · 1 solo db.batch)
import { toPipe, fromPipe, pickLang, ahoraUtc, toIsoUtc, cleanUserId, detectarIdiomas, batchUpsertFilas, construirCreateTableSQL } from './motor.js';

export const TABLA_NEGOCIO = {
  nombre: 'negocio',
  pk: 'lang',
  columnas: {
    lang: "TEXT NOT NULL",
    nombre: "TEXT NOT NULL DEFAULT ''",
    nombreCorto: "TEXT DEFAULT ''",
    especialista: "TEXT NOT NULL DEFAULT ''",
    colegiatura: "TEXT DEFAULT '49425'",
    titulo: "TEXT DEFAULT ''",
    grado: "TEXT DEFAULT ''",
    enfoques: "TEXT DEFAULT ''",
    bio: "TEXT DEFAULT ''",
    logo: "TEXT DEFAULT '/imgwii/logo.webp'",
    logoFull: "TEXT DEFAULT '/imgwii/logo_full.webp'",
    fotoEspecialista: "TEXT DEFAULT '/imgwii/hero/psicologa-sofia-reynaga.webp'",
    lanzamientoFecha: "TEXT DEFAULT '2020-03-15'",
    whatsapp: "TEXT DEFAULT ''",
    telefono: "TEXT DEFAULT ''",
    email: "TEXT DEFAULT ''",
    emailPacientes: "TEXT DEFAULT ''",
    horario: "TEXT DEFAULT ''",
    horaSemAbre: "TEXT DEFAULT '08:00'",
    horaSemCierra: "TEXT DEFAULT '20:00'",
    horaSabAbre: "TEXT DEFAULT '08:00'",
    horaSabCierra: "TEXT DEFAULT '20:00'",
    heroBadge: "TEXT DEFAULT ''",
    heroTitulo: "TEXT DEFAULT ''",
    heroSubtitulo: "TEXT DEFAULT ''",
    heroImg: "TEXT DEFAULT '/imgwii/hero.webp'",
    driverTitulo: "TEXT DEFAULT ''",
    driverDesc: "TEXT DEFAULT ''",
    driverPrecio: "REAL NOT NULL DEFAULT 85",
    metricaYears: "TEXT DEFAULT '6+'",
    metricaPacientes: "TEXT DEFAULT '450+'",
    metricaConfidencialidad: "TEXT DEFAULT '100%'",
    metricaSatisfaccion: "TEXT DEFAULT '98%'",
    sedeLimaNombre: "TEXT DEFAULT ''",
    sedeLimaTag: "TEXT DEFAULT ''",
    sedeLimaAtencion: "TEXT DEFAULT ''",
    sedeLimaDireccion: "TEXT DEFAULT ''",
    sedeLimaReferencia: "TEXT DEFAULT ''",
    sedeLimaDistrito: "TEXT DEFAULT 'Villa El Salvador'",
    sedeLimaCiudad: "TEXT DEFAULT 'Lima'",
    sedeLimaPais: "TEXT DEFAULT 'PE'",
    sedeLimaMaps: "TEXT DEFAULT ''",
    sedeLimaLat: "REAL DEFAULT -12.2084",
    sedeLimaLng: "REAL DEFAULT -76.9387",
    sedeOnlineNombre: "TEXT DEFAULT ''",
    sedeOnlineTag: "TEXT DEFAULT ''",
    sedeOnlineAtencion: "TEXT DEFAULT ''",
    sedeOnlineDireccion: "TEXT DEFAULT ''",
    sedeOnlineReferencia: "TEXT DEFAULT ''",
    facebook: "TEXT DEFAULT ''",
    instagram: "TEXT DEFAULT ''",
    tiktok: "TEXT DEFAULT ''",
    linkedin: "TEXT DEFAULT ''",
    youtube: "TEXT DEFAULT ''",
    twitter: "TEXT DEFAULT ''",
    web: "TEXT DEFAULT ''",
    seoTitulo: "TEXT DEFAULT ''",
    seoDesc: "TEXT DEFAULT ''",
    seoIntencion: "TEXT DEFAULT ''",
    seoAudiencia: "TEXT DEFAULT ''",
    seoKeywords: "TEXT DEFAULT ''",
    seoImg: "TEXT DEFAULT ''",
    seoImgAlt: "TEXT DEFAULT ''",
    seoImgCaption: "TEXT DEFAULT ''",
    rangoPrecios: "TEXT DEFAULT 'S/ 55 - S/ 230'",
    moneda: "TEXT DEFAULT 'PEN'",
    userId: "TEXT DEFAULT ''",
    creado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP",
    actualizado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP"
  },
  indices: [],
  async migrarTabla(db, actuales) {
    if (!actuales.size) return false;
    const esVieja = actuales.has('nombre_corto') || actuales.has('user_id') || actuales.has('driver_precio');
    const ddlRow = !esVieja
      ? await db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'negocio' LIMIT 1`).first().catch(() => null)
      : null;
    const faltaCurrentTs = Boolean(ddlRow?.sql && !/creado\s+TEXT\s+NOT\s+NULL\s+DEFAULT\s+CURRENT_TIMESTAMP/i.test(ddlRow.sql));
    if (!esVieja && !faltaCurrentTs) return false;

    const { results: filas = [] } = await db.prepare(`SELECT * FROM negocio`).all().catch(() => ({ results: [] }));
    await db.prepare(`DROP TABLE IF EXISTS negocio`).run();
    await db.prepare(construirCreateTableSQL(TABLA_NEGOCIO)).run();

    const filasMigrar = filas.filter((r) => r?.lang).map((r) => ({
      lang: String(r.lang),
      nombre: String(r.nombre || ''),
      nombreCorto: String(r.nombreCorto ?? r.nombre_corto ?? ''),
      especialista: String(r.especialista || 'Lic. Sofia Reynaga Pachas'),
      colegiatura: String(r.colegiatura || '49425'),
      titulo: String(r.titulo || ''),
      grado: String(r.grado || ''),
      enfoques: String(r.enfoques || ''),
      bio: String(r.bio || ''),
      logo: String(r.logo || '/imgwii/logo.webp'),
      logoFull: String(r.logoFull ?? r.logo_full ?? '/imgwii/logo_full.webp'),
      fotoEspecialista: String(r.fotoEspecialista ?? r.foto_especialista ?? '/imgwii/hero/psicologa-sofia-reynaga.webp'),
      lanzamientoFecha: String(r.lanzamientoFecha ?? r.lanzamiento_fecha ?? '2020-03-15'),
      whatsapp: String(r.whatsapp || ''),
      telefono: String(r.telefono || ''),
      email: String(r.email || ''),
      emailPacientes: String(r.emailPacientes ?? r.email_pacientes ?? ''),
      horario: String(r.horario || ''),
      horaSemAbre: String(r.horaSemAbre ?? r.hora_sem_abre ?? '08:00'),
      horaSemCierra: String(r.horaSemCierra ?? r.hora_sem_cierra ?? '20:00'),
      horaSabAbre: String(r.horaSabAbre ?? r.hora_sab_abre ?? '08:00'),
      horaSabCierra: String(r.horaSabCierra ?? r.hora_sab_cierra ?? '20:00'),
      heroBadge: String(r.heroBadge ?? r.hero_badge ?? ''),
      heroTitulo: String(r.heroTitulo ?? r.hero_titulo ?? ''),
      heroSubtitulo: String(r.heroSubtitulo ?? r.hero_subtitulo ?? ''),
      heroImg: String(r.heroImg ?? r.hero_img ?? '/imgwii/hero.webp'),
      driverTitulo: String(r.driverTitulo ?? r.driver_titulo ?? ''),
      driverDesc: String(r.driverDesc ?? r.driver_desc ?? ''),
      driverPrecio: Number(r.driverPrecio ?? r.driver_precio ?? 85),
      metricaYears: String(r.metricaYears ?? r.metrica_years ?? '6+'),
      metricaPacientes: String(r.metricaPacientes ?? r.metrica_pacientes ?? '450+'),
      metricaConfidencialidad: String(r.metricaConfidencialidad ?? r.metrica_confidencialidad ?? '100%'),
      metricaSatisfaccion: String(r.metricaSatisfaccion ?? r.metrica_satisfaccion ?? '98%'),
      sedeLimaNombre: String(r.sedeLimaNombre ?? r.sede_lima_nombre ?? ''),
      sedeLimaTag: String(r.sedeLimaTag ?? r.sede_lima_tag ?? ''),
      sedeLimaAtencion: String(r.sedeLimaAtencion ?? r.sede_lima_atencion ?? ''),
      sedeLimaDireccion: String(r.sedeLimaDireccion ?? r.sede_lima_direccion ?? ''),
      sedeLimaReferencia: String(r.sedeLimaReferencia ?? r.sede_lima_referencia ?? ''),
      sedeLimaDistrito: String(r.sedeLimaDistrito ?? r.sede_lima_distrito ?? 'Villa El Salvador'),
      sedeLimaCiudad: String(r.sedeLimaCiudad ?? r.sede_lima_ciudad ?? 'Lima'),
      sedeLimaPais: String(r.sedeLimaPais ?? r.sede_lima_pais ?? 'PE'),
      sedeLimaMaps: String(r.sedeLimaMaps ?? r.sede_lima_maps ?? ''),
      sedeLimaLat: Number(r.sedeLimaLat ?? r.sede_lima_lat ?? -12.2084),
      sedeLimaLng: Number(r.sedeLimaLng ?? r.sede_lima_lng ?? -76.9387),
      sedeOnlineNombre: String(r.sedeOnlineNombre ?? r.sede_online_nombre ?? ''),
      sedeOnlineTag: String(r.sedeOnlineTag ?? r.sede_online_tag ?? ''),
      sedeOnlineAtencion: String(r.sedeOnlineAtencion ?? r.sede_online_atencion ?? ''),
      sedeOnlineDireccion: String(r.sedeOnlineDireccion ?? r.sede_online_direccion ?? ''),
      sedeOnlineReferencia: String(r.sedeOnlineReferencia ?? r.sede_online_referencia ?? ''),
      facebook: String(r.facebook || ''),
      instagram: String(r.instagram || ''),
      tiktok: String(r.tiktok || ''),
      linkedin: String(r.linkedin || ''),
      youtube: String(r.youtube || ''),
      twitter: String(r.twitter || ''),
      web: String(r.web || ''),
      seoTitulo: String(r.seoTitulo ?? r.seo_titulo ?? ''),
      seoDesc: String(r.seoDesc ?? r.seo_desc ?? ''),
      seoIntencion: String(r.seoIntencion ?? r.seo_intencion ?? ''),
      seoAudiencia: String(r.seoAudiencia ?? r.seo_audiencia ?? ''),
      seoKeywords: String(r.seoKeywords ?? r.seo_keywords ?? ''),
      seoImg: String(r.seoImg ?? r.seo_img ?? ''),
      seoImgAlt: String(r.seoImgAlt ?? r.seo_img_alt ?? ''),
      seoImgCaption: String(r.seoImgCaption ?? r.seo_img_caption ?? ''),
      rangoPrecios: String(r.rangoPrecios ?? r.rango_precios ?? 'S/ 55 - S/ 230'),
      moneda: String(r.moneda || 'PEN'),
      userId: cleanUserId(r.userId ?? r.user_id),
      creado: toIsoUtc(r.creado),
      actualizado: toIsoUtc(r.actualizado)
    }));

    await batchUpsertFilas(db, 'negocio', 'lang', filasMigrar);
    return true;
  }
};

export function armarNegocioDesdeFilas(rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const esRow = rows.find((r) => r.lang === 'es') || rows[0];
  const langs = rows.map((r) => r.lang).filter(Boolean);
  const mapOf = (col, legacyCol) => Object.fromEntries(rows.map((r) => [r.lang, r[col] ?? r[legacyCol] ?? esRow[col] ?? esRow[legacyCol] ?? '']));
  const pipeMapOf = (col, legacyCol) => Object.fromEntries(rows.map((r) => [r.lang, fromPipe(r[col] ?? r[legacyCol] ?? esRow[col] ?? esRow[legacyCol] ?? '')]));
  const pick = (col, legacyCol, def = '') => esRow[col] ?? esRow[legacyCol] ?? def;

  return {
    id: 'principal',
    principal: true,
    userId: cleanUserId(pick('userId', 'user_id')),
    creado: esRow.creado ? toIsoUtc(esRow.creado) : '',
    actualizado: esRow.actualizado ? toIsoUtc(esRow.actualizado) : '',
    moneda: esRow.moneda || 'PEN',
    langPrincipal: 'es',
    langs,
    identidad: {
      nombre: mapOf('nombre'),
      nombreCorto: mapOf('nombreCorto', 'nombre_corto'),
      especialista: esRow.especialista || 'Lic. Sofia Reynaga Pachas',
      colegiatura: esRow.colegiatura || '49425',
      titulo: mapOf('titulo'),
      grado: mapOf('grado'),
      enfoques: mapOf('enfoques'),
      bio: mapOf('bio'),
      lanzamientoFecha: pick('lanzamientoFecha', 'lanzamiento_fecha', '2020-03-15'),
      logo: esRow.logo || '/imgwii/logo.webp',
      logoFull: pick('logoFull', 'logo_full', '/imgwii/logo_full.webp'),
      imagenSede: pick('fotoEspecialista', 'foto_especialista', '/imgwii/hero/psicologa-sofia-reynaga.webp')
    },
    contacto: {
      celular: esRow.telefono || '+51 960 332 958',
      telefono: esRow.telefono || '+51 960 332 958',
      whatsapp: esRow.whatsapp || '51960332958',
      email: esRow.email || '',
      emailPacientes: pick('emailPacientes', 'email_pacientes'),
      horario: mapOf('horario')
    },
    horarios: {
      semana: { abre: pick('horaSemAbre', 'hora_sem_abre', '08:00'), cierra: pick('horaSemCierra', 'hora_sem_cierra', '20:00') },
      sabado: { abre: pick('horaSabAbre', 'hora_sab_abre', '08:00'), cierra: pick('horaSabCierra', 'hora_sab_cierra', '20:00') }
    },
    ubicacion: {
      direccion: pick('sedeLimaDireccion', 'sede_lima_direccion'),
      referencia: pick('sedeLimaReferencia', 'sede_lima_referencia'),
      distrito: pick('sedeLimaDistrito', 'sede_lima_distrito', 'Villa El Salvador'),
      ciudad: pick('sedeLimaCiudad', 'sede_lima_ciudad', 'Lima'),
      pais: pick('sedeLimaPais', 'sede_lima_pais', 'PE'),
      mapsUrl: pick('sedeLimaMaps', 'sede_lima_maps'),
      coordenadas: { lat: Number(esRow.sedeLimaLat ?? esRow.sede_lima_lat ?? -12.2084), lng: Number(esRow.sedeLimaLng ?? esRow.sede_lima_lng ?? -76.9387) }
    },
    sedes: [
      {
        id: 'lima',
        activo: true,
        modalidad: 'Presencial',
        nombre: mapOf('sedeLimaNombre', 'sede_lima_nombre'),
        tag: mapOf('sedeLimaTag', 'sede_lima_tag'),
        atencion: mapOf('sedeLimaAtencion', 'sede_lima_atencion'),
        direccion: pick('sedeLimaDireccion', 'sede_lima_direccion'),
        referencia: pick('sedeLimaReferencia', 'sede_lima_referencia'),
        distrito: pick('sedeLimaDistrito', 'sede_lima_distrito', 'Villa El Salvador'),
        ciudad: pick('sedeLimaCiudad', 'sede_lima_ciudad', 'Lima'),
        pais: pick('sedeLimaPais', 'sede_lima_pais', 'PE'),
        mapsUrl: pick('sedeLimaMaps', 'sede_lima_maps'),
        coordenadas: { lat: Number(esRow.sedeLimaLat ?? esRow.sede_lima_lat ?? -12.2084), lng: Number(esRow.sedeLimaLng ?? esRow.sede_lima_lng ?? -76.9387) }
      },
      {
        id: 'online',
        activo: true,
        modalidad: 'Virtual',
        nombre: mapOf('sedeOnlineNombre', 'sede_online_nombre'),
        tag: mapOf('sedeOnlineTag', 'sede_online_tag'),
        atencion: mapOf('sedeOnlineAtencion', 'sede_online_atencion'),
        direccion: pick('sedeOnlineDireccion', 'sede_online_direccion'),
        referencia: pick('sedeOnlineReferencia', 'sede_online_referencia'),
        distrito: 'Online',
        ciudad: pick('sedeLimaCiudad', 'sede_lima_ciudad', 'Lima'),
        pais: pick('sedeLimaPais', 'sede_lima_pais', 'PE'),
        mapsUrl: '',
        coordenadas: { lat: 0, lng: 0 }
      }
    ],
    metricas: {
      years: pick('metricaYears', 'metrica_years', '6+'),
      pacientes: pick('metricaPacientes', 'metrica_pacientes', '450+'),
      colegiatura: esRow.colegiatura || '49425',
      confidencialidad: pick('metricaConfidencialidad', 'metrica_confidencialidad', '100%'),
      satisfaccion: pick('metricaSatisfaccion', 'metrica_satisfaccion', '98%')
    },
    hero: {
      badge: mapOf('heroBadge', 'hero_badge'),
      titulo: mapOf('heroTitulo', 'hero_titulo'),
      subtitulo: mapOf('heroSubtitulo', 'hero_subtitulo'),
      imgHero: pick('heroImg', 'hero_img', '/imgwii/hero.webp'),
      driverTitulo: mapOf('driverTitulo', 'driver_titulo'),
      driverDesc: mapOf('driverDesc', 'driver_desc'),
      driverPrecio: Number(esRow.driverPrecio ?? esRow.driver_precio ?? 85)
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
      titulo: mapOf('seoTitulo', 'seo_titulo'),
      descripcion: mapOf('seoDesc', 'seo_desc'),
      intencion: mapOf('seoIntencion', 'seo_intencion'),
      audiencia: pipeMapOf('seoAudiencia', 'seo_audiencia'),
      keywords: pipeMapOf('seoKeywords', 'seo_keywords'),
      rangoPrecios: pick('rangoPrecios', 'rango_precios', 'S/ 55 - S/ 230'),
      imagen: {
        url: pick('seoImg', 'seo_img') || pick('fotoEspecialista', 'foto_especialista', '/imgwii/hero/psicologa-sofia-reynaga.webp'),
        width: 1200,
        height: 630,
        type: 'image/webp',
        alt: pick('seoImgAlt', 'seo_img_alt') || esRow.nombre || 'Consultorio Psicológico América',
        caption: pick('seoImgCaption', 'seo_img_caption')
      }
    }
  };
}

export async function guardarNegocioD1(db, item = {}, uid = '') {
  const nowIso = ahoraUtc();
  const creadoIso = toIsoUtc(item.creado, nowIso);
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
  const ownerId = cleanUserId(item.userId) || cleanUserId(uid);

  const filas = langs.map((lang) => ({
    lang,
    nombre: String(pickLang(iden.nombre, lang, item.nombre || 'Consultorio Psicológico América')),
    nombreCorto: String(pickLang(iden.nombreCorto, lang, 'Psicología América')),
    especialista: String(iden.especialista || item.especialista || 'Lic. Sofia Reynaga Pachas'),
    colegiatura: String(iden.colegiatura || met.colegiatura || '49425').replace(/[^0-9]/g, '') || '49425',
    titulo: String(pickLang(iden.titulo, lang, '')),
    grado: String(pickLang(iden.grado, lang, '')),
    enfoques: String(pickLang(iden.enfoques, lang, '')),
    bio: String(pickLang(iden.bio, lang, '')),
    logo: String(iden.logo || '/imgwii/logo.webp'),
    logoFull: String(iden.logoFull || '/imgwii/logo_full.webp'),
    fotoEspecialista: String(iden.imagenSede || '/imgwii/hero/psicologa-sofia-reynaga.webp'),
    lanzamientoFecha: String(iden.lanzamientoFecha || '2020-03-15'),
    whatsapp: String(cont.whatsapp || '51960332958').replace(/\D/g, ''),
    telefono: String(cont.celular || cont.telefono || '+51 960 332 958'),
    email: String(cont.email || cont.correo || item.email || ''),
    emailPacientes: String(cont.emailPacientes || cont.correoPacientes || ''),
    horario: String(pickLang(cont.horario, lang, '')),
    horaSemAbre: String(hor.semana?.abre || '08:00'),
    horaSemCierra: String(hor.semana?.cierra || '20:00'),
    horaSabAbre: String(hor.sabado?.abre || '08:00'),
    horaSabCierra: String(hor.sabado?.cierra || '20:00'),
    heroBadge: String(pickLang(hero.badge, lang, '')),
    heroTitulo: String(pickLang(hero.titulo, lang, '')),
    heroSubtitulo: String(pickLang(hero.subtitulo, lang, '')),
    heroImg: String(hero.imgHero || '/imgwii/hero.webp'),
    driverTitulo: String(pickLang(hero.driverTitulo, lang, '')),
    driverDesc: String(pickLang(hero.driverDesc, lang, '')),
    driverPrecio: Number(hero.driverPrecio ?? 85),
    metricaYears: String(met.years || '6+'),
    metricaPacientes: String(met.pacientes || '450+'),
    metricaConfidencialidad: String(met.confidencialidad || '100%'),
    metricaSatisfaccion: String(met.satisfaccion || '98%'),
    sedeLimaNombre: String(pickLang(sLima.nombre, lang, '')),
    sedeLimaTag: String(pickLang(sLima.tag, lang, '')),
    sedeLimaAtencion: String(pickLang(sLima.atencion, lang, '')),
    sedeLimaDireccion: String(sLima.direccion || ubi.direccion || ''),
    sedeLimaReferencia: String(sLima.referencia || ubi.referencia || ''),
    sedeLimaDistrito: String(sLima.distrito || ubi.distrito || 'Villa El Salvador'),
    sedeLimaCiudad: String(sLima.ciudad || ubi.ciudad || 'Lima'),
    sedeLimaPais: String(sLima.pais || ubi.pais || 'PE'),
    sedeLimaMaps: String(sLima.mapsUrl || ubi.mapsUrl || ''),
    sedeLimaLat: Number(sLima.coordenadas?.lat ?? ubi.coordenadas?.lat ?? -12.2084),
    sedeLimaLng: Number(sLima.coordenadas?.lng ?? ubi.coordenadas?.lng ?? -76.9387),
    sedeOnlineNombre: String(pickLang(sOnline.nombre, lang, '')),
    sedeOnlineTag: String(pickLang(sOnline.tag, lang, 'Google Meet & Teams')),
    sedeOnlineAtencion: String(pickLang(sOnline.atencion, lang, '')),
    sedeOnlineDireccion: String(sOnline.direccion || ''),
    sedeOnlineReferencia: String(sOnline.referencia || ''),
    facebook: String(redes.facebook || ''),
    instagram: String(redes.instagram || ''),
    tiktok: String(redes.tiktok || ''),
    linkedin: String(redes.linkedin || ''),
    youtube: String(redes.youtube || ''),
    twitter: String(redes.twitter || ''),
    web: String(redes.web || ''),
    seoTitulo: String(pickLang(seo.titulo, lang, '')),
    seoDesc: String(pickLang(seo.descripcion, lang, '')),
    seoIntencion: String(pickLang(seo.intencion, lang, '')),
    seoAudiencia: toPipe(pickLang(seo.audiencia, lang, [])),
    seoKeywords: toPipe(pickLang(seo.keywords, lang, [])),
    seoImg: String(typeof seo.imagen === 'object' ? (seo.imagen?.url || '') : (seo.imagen || '')),
    seoImgAlt: String(pickLang(seo.imagen?.alt ?? seo.imagenAlt, lang, '')),
    seoImgCaption: String(pickLang(seo.imagen?.caption ?? seo.imagenCaption, lang, '')),
    rangoPrecios: String(seo.rangoPrecios || 'S/ 55 - S/ 230'),
    moneda: String(item.moneda || 'PEN'),
    userId: ownerId,
    creado: creadoIso,
    actualizado: nowIso
  }));

  await batchUpsertFilas(db, 'negocio', 'lang', filas, ['creado']);
  return { ...item, id: 'principal', userId: ownerId, creado: creadoIso, actualizado: nowIso };
}
