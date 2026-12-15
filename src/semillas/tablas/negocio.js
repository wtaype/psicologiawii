// src/semillas/tablas/negocio.js
// Tabla: negocio (25 columnas escalables limpias sin *JSON · N-idiomas / N-sedes / N-redes · 100% camelCase · ISO-8601 UTC)
import { toPipe, fromPipe, safeJson, pickJsonCol, pickLang, ahoraUtc, toIsoUtc, cleanUserId, detectarIdiomas, batchUpsertFilas, construirCreateTableSQL } from './motor.js';

const esUuid = (v = '') => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(v || '').trim());

const SEDE_ONLINE_DEF = {
  es: { dir: 'Sesión Virtual HD vía Google Meet o Microsoft Teams', ref: 'Enlace privado y confidencial enviado tras confirmación de cita' },
  en: { dir: 'HD Virtual Session via Google Meet or Microsoft Teams', ref: 'Private & confidential link sent upon appointment confirmation' }
};

export const TABLA_NEGOCIO = {
  nombre: 'negocio',
  pk: 'id',
  columnas: {
    id: "TEXT NOT NULL",
    lang: "TEXT NOT NULL DEFAULT 'es'",
    langId: "TEXT NOT NULL DEFAULT 'principal'",
    estado: "TEXT NOT NULL DEFAULT 'publicado'",
    nombre: "TEXT NOT NULL DEFAULT ''",
    nombreCorto: "TEXT DEFAULT ''",
    especialista: "TEXT NOT NULL DEFAULT ''",
    colegiatura: "TEXT DEFAULT '49425'",
    titulo: "TEXT DEFAULT ''",
    grado: "TEXT DEFAULT ''",
    enfoques: "TEXT DEFAULT ''",
    bio: "TEXT DEFAULT ''",
    media: "TEXT NOT NULL DEFAULT '{}'",
    contacto: "TEXT NOT NULL DEFAULT '{}'",
    horarios: "TEXT NOT NULL DEFAULT '{}'",
    hero: "TEXT NOT NULL DEFAULT '{}'",
    metricas: "TEXT NOT NULL DEFAULT '{}'",
    sedes: "TEXT NOT NULL DEFAULT '[]'",
    redes: "TEXT NOT NULL DEFAULT '{}'",
    zonas: "TEXT NOT NULL DEFAULT '[]'",
    seo: "TEXT NOT NULL DEFAULT '{}'",
    serviciosAjustes: "TEXT NOT NULL DEFAULT '{}'",
    userId: "TEXT DEFAULT ''",
    creado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP",
    actualizado: "TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP"
  },
  indices: [
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_negocio_lang ON negocio(lang)',
    'CREATE INDEX IF NOT EXISTS idx_negocio_langId ON negocio(langId, lang)'
  ],
  async migrarTabla(db, actuales) {
    if (!actuales.size) return false;
    const tieneLegacyJson = ['mediaJSON', 'contactoJSON', 'horariosJSON', 'heroJSON', 'metricasJSON', 'sedesJSON', 'redesJSON', 'zonasJSON', 'seoJSON', 'serviciosAjustesJSON'].some((c) => actuales.has(c));
    const esVieja = !actuales.has('id') || !actuales.has('hero') || tieneLegacyJson || actuales.has('heroBadge') || actuales.has('sedeLimaNombre') || actuales.has('nombre_corto');
    const ddlRow = !esVieja
      ? await db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'negocio' LIMIT 1`).first().catch(() => null)
      : null;
    const faltaCurrentTs = Boolean(ddlRow?.sql && !/creado\s+TEXT\s+NOT\s+NULL\s+DEFAULT\s+CURRENT_TIMESTAMP/i.test(ddlRow.sql));
    if (!esVieja && !faltaCurrentTs) return false;

    const { results: filas = [] } = await db.prepare(`SELECT * FROM negocio`).all().catch(() => ({ results: [] }));
    await db.prepare(`DROP TABLE IF EXISTS negocio`).run();
    await db.prepare(construirCreateTableSQL(TABLA_NEGOCIO)).run();
    for (const idxSql of TABLA_NEGOCIO.indices) {
      await db.prepare(idxSql).run();
    }

    const filasMigrar = filas.filter((r) => r?.lang).map((r) => {
      const lang = String(r.lang || 'es').trim().toLowerCase();
      if (!actuales.has('heroBadge') && !actuales.has('sedeLimaNombre') && !actuales.has('nombre_corto') && (r.hero || r.heroJSON)) {
        return {
          id: esUuid(r.id) ? r.id : crypto.randomUUID(),
          lang,
          langId: String(r.langId || 'principal'),
          estado: String(r.estado || 'publicado'),
          nombre: String(r.nombre || ''),
          nombreCorto: String(r.nombreCorto || ''),
          especialista: String(r.especialista || 'Lic. Sofia Reynaga Pachas'),
          colegiatura: String(r.colegiatura || '49425'),
          titulo: String(r.titulo || ''),
          grado: String(r.grado || ''),
          enfoques: String(r.enfoques || ''),
          bio: String(r.bio || ''),
          media: pickJsonCol(r, 'media', 'mediaJSON', '{}'),
          contacto: pickJsonCol(r, 'contacto', 'contactoJSON', '{}'),
          horarios: pickJsonCol(r, 'horarios', 'horariosJSON', '{}'),
          hero: pickJsonCol(r, 'hero', 'heroJSON', '{}'),
          metricas: pickJsonCol(r, 'metricas', 'metricasJSON', '{}'),
          sedes: pickJsonCol(r, 'sedes', 'sedesJSON', '[]'),
          redes: pickJsonCol(r, 'redes', 'redesJSON', '{}'),
          zonas: pickJsonCol(r, 'zonas', 'zonasJSON', '[]'),
          seo: pickJsonCol(r, 'seo', 'seoJSON', '{}'),
          serviciosAjustes: pickJsonCol(r, 'serviciosAjustes', 'serviciosAjustesJSON', '{}'),
          userId: cleanUserId(r.userId ?? r.user_id),
          creado: toIsoUtc(r.creado),
          actualizado: toIsoUtc(r.actualizado)
        };
      }

      const sedes = [
        {
          id: 'lima',
          activo: true,
          modalidad: 'Presencial',
          nombre: String(r.sedeLimaNombre ?? r.sede_lima_nombre ?? ''),
          tag: String(r.sedeLimaTag ?? r.sede_lima_tag ?? ''),
          atencion: String(r.sedeLimaAtencion ?? r.sede_lima_atencion ?? ''),
          direccion: String(r.sedeLimaDireccion ?? r.sede_lima_direccion ?? ''),
          referencia: String(r.sedeLimaReferencia ?? r.sede_lima_referencia ?? ''),
          distrito: String(r.sedeLimaDistrito ?? r.sede_lima_distrito ?? 'Villa El Salvador'),
          ciudad: String(r.sedeLimaCiudad ?? r.sede_lima_ciudad ?? 'Lima'),
          pais: String(r.sedeLimaPais ?? r.sede_lima_pais ?? 'PE'),
          mapsUrl: String(r.sedeLimaMaps ?? r.sede_lima_maps ?? ''),
          coordenadas: { lat: Number(r.sedeLimaLat ?? r.sede_lima_lat ?? -12.2084), lng: Number(r.sedeLimaLng ?? r.sede_lima_lng ?? -76.9387) }
        },
        {
          id: 'online',
          activo: true,
          modalidad: 'Virtual',
          nombre: String(r.sedeOnlineNombre ?? r.sede_online_nombre ?? ''),
          tag: String(r.sedeOnlineTag ?? r.sede_online_tag ?? 'Google Meet & Teams'),
          atencion: String(r.sedeOnlineAtencion ?? r.sede_online_atencion ?? ''),
          direccion: lang === 'en' ? SEDE_ONLINE_DEF.en.dir : String(r.sedeOnlineDireccion ?? r.sede_online_direccion ?? SEDE_ONLINE_DEF.es.dir),
          referencia: lang === 'en' ? SEDE_ONLINE_DEF.en.ref : String(r.sedeOnlineReferencia ?? r.sede_online_referencia ?? SEDE_ONLINE_DEF.es.ref),
          distrito: 'Online',
          ciudad: String(r.sedeLimaCiudad ?? r.sede_lima_ciudad ?? 'Lima'),
          pais: String(r.sedeLimaPais ?? r.sede_lima_pais ?? 'PE'),
          mapsUrl: '',
          coordenadas: { lat: 0, lng: 0 }
        }
      ];

      return {
        id: esUuid(r.id) ? r.id : crypto.randomUUID(),
        lang,
        langId: 'principal',
        estado: 'publicado',
        nombre: String(r.nombre || ''),
        nombreCorto: String(r.nombreCorto ?? r.nombre_corto ?? ''),
        especialista: String(r.especialista || 'Lic. Sofia Reynaga Pachas'),
        colegiatura: String(r.colegiatura || '49425'),
        titulo: String(r.titulo || ''),
        grado: String(r.grado || ''),
        enfoques: String(r.enfoques || ''),
        bio: String(r.bio || ''),
        media: JSON.stringify({
          logo: String(r.logo || '/imgwii/logo.webp'),
          logoFull: String(r.logoFull ?? r.logo_full ?? '/imgwii/logo_full.webp'),
          fotoEspecialista: String(r.fotoEspecialista ?? r.foto_especialista ?? '/imgwii/hero/psicologa-sofia-reynaga.webp'),
          heroImg: String(r.heroImg ?? r.hero_img ?? '/imgwii/hero.webp'),
          lanzamientoFecha: String(r.lanzamientoFecha ?? r.lanzamiento_fecha ?? '2020-03-15')
        }),
        contacto: JSON.stringify({
          whatsapp: String(r.whatsapp || ''),
          telefono: String(r.telefono || ''),
          email: String(r.email || ''),
          emailPacientes: String(r.emailPacientes ?? r.email_pacientes ?? ''),
          horario: String(r.horario || ''),
          moneda: String(r.moneda || 'PEN')
        }),
        horarios: JSON.stringify({
          semana: { abre: String(r.horaSemAbre ?? r.hora_sem_abre ?? '08:00'), cierra: String(r.horaSemCierra ?? r.hora_sem_cierra ?? '20:00') },
          sabado: { abre: String(r.horaSabAbre ?? r.hora_sab_abre ?? '08:00'), cierra: String(r.horaSabCierra ?? r.hora_sab_cierra ?? '20:00') }
        }),
        hero: JSON.stringify({
          badge: String(r.heroBadge ?? r.hero_badge ?? ''),
          titulo: String(r.heroTitulo ?? r.hero_titulo ?? ''),
          subtitulo: String(r.heroSubtitulo ?? r.hero_subtitulo ?? ''),
          driverTitulo: String(r.driverTitulo ?? r.driver_titulo ?? ''),
          driverDesc: String(r.driverDesc ?? r.driver_desc ?? ''),
          driverPrecio: Number(r.driverPrecio ?? r.driver_precio ?? 85)
        }),
        metricas: JSON.stringify({
          years: String(r.metricaYears ?? r.metrica_years ?? '6+'),
          pacientes: String(r.metricaPacientes ?? r.metrica_pacientes ?? '450+'),
          confidencialidad: String(r.metricaConfidencialidad ?? r.metrica_confidencialidad ?? '100%'),
          satisfaccion: String(r.metricaSatisfaccion ?? r.metrica_satisfaccion ?? '98%')
        }),
        sedes: JSON.stringify(sedes),
        redes: JSON.stringify({
          whatsapp: r.whatsapp ? `https://wa.me/${String(r.whatsapp).replace(/\D/g, '')}` : '',
          facebook: String(r.facebook || ''),
          instagram: String(r.instagram || ''),
          tiktok: String(r.tiktok || ''),
          linkedin: String(r.linkedin || ''),
          youtube: String(r.youtube || ''),
          twitter: String(r.twitter || ''),
          web: String(r.web || ''),
          orden: []
        }),
        zonas: '[]',
        seo: JSON.stringify({
          titulo: String(r.seoTitulo ?? r.seo_titulo ?? ''),
          descripcion: String(r.seoDesc ?? r.seo_desc ?? ''),
          intencion: String(r.seoIntencion ?? r.seo_intencion ?? ''),
          audiencia: fromPipe(r.seoAudiencia ?? r.seo_audiencia ?? ''),
          keywords: fromPipe(r.seoKeywords ?? r.seo_keywords ?? ''),
          imagen: String(r.seoImg ?? r.seo_img ?? '/imgwii/psicologa-sofia-reynaga.webp'),
          imagenAlt: String(r.seoImgAlt ?? r.seo_img_alt ?? ''),
          imagenCaption: String(r.seoImgCaption ?? r.seo_img_caption ?? ''),
          rangoPrecios: String(r.rangoPrecios ?? r.rango_precios ?? 'S/ 55 - S/ 230')
        }),
        serviciosAjustes: '{}',
        userId: cleanUserId(r.userId ?? r.user_id),
        creado: toIsoUtc(r.creado),
        actualizado: toIsoUtc(r.actualizado)
      };
    });

    await batchUpsertFilas(db, 'negocio', 'id', filasMigrar);
    return true;
  }
};

function parsearFilaNegocio(r = {}) {
  return {
    ...r,
    media: safeJson(r.media, {}),
    contacto: safeJson(r.contacto, {}),
    horarios: safeJson(r.horarios, {}),
    hero: safeJson(r.hero, {}),
    metricas: safeJson(r.metricas, {}),
    sedes: safeJson(r.sedes, []),
    redes: safeJson(r.redes, {}),
    zonas: safeJson(r.zonas, []),
    seo: safeJson(r.seo, {}),
    serviciosAjustes: safeJson(r.serviciosAjustes, {})
  };
}

export function armarNegocioDesdeFilas(rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const parsed = rows.map(parsearFilaNegocio);
  const esRow = parsed.find((r) => r.lang === 'es') || parsed[0];
  const langs = parsed.map((r) => r.lang).filter(Boolean);
  const uuids = Object.fromEntries(parsed.map((r) => [r.lang, r.id]).filter(([, id]) => id));

  const mapTop = (col) => Object.fromEntries(parsed.map((r) => [r.lang, r[col] ?? esRow[col] ?? '']));
  const mapJson = (blk, key, def = '') => Object.fromEntries(parsed.map((r) => [r.lang, r[blk]?.[key] ?? esRow[blk]?.[key] ?? def]));

  const esSedes = Array.isArray(esRow.sedes) && esRow.sedes.length ? esRow.sedes : [];
  const sedes = esSedes.map((sBase, idx) => {
    const pickSedeMap = (campo, def = '') => Object.fromEntries(parsed.map((r) => {
      const s = Array.isArray(r.sedes) ? (r.sedes.find((x) => x.id === sBase.id) || r.sedes[idx]) : null;
      return [r.lang, s?.[campo] ?? sBase?.[campo] ?? def];
    }));
    const sId = sBase.id || (idx === 0 ? 'lima' : `sede_${idx + 1}`);
    const dirMap = pickSedeMap('direccion');
    const refMap = pickSedeMap('referencia');
    return {
      ...sBase,
      id: sId,
      activo: sBase.activo !== false,
      nombre: pickSedeMap('nombre'),
      tag: pickSedeMap('tag'),
      atencion: pickSedeMap('atencion'),
      direccion: sId === 'online' ? dirMap : (dirMap.es || sBase.direccion || ''),
      referencia: sId === 'online' ? refMap : (refMap.es || sBase.referencia || '')
    };
  });

  const sedePrincipal = sedes[0] || {};
  const redesEs = esRow.redes || {};
  const redesOrden = Array.isArray(redesEs.orden) ? redesEs.orden : [];
  const { orden: _omitOrden, ...redesSinOrden } = redesEs;
  const waDigits = String(esRow.contacto?.whatsapp || '51960332958').replace(/\D/g, '');
  const seoEs = esRow.seo || {};
  const seoImgUrl = typeof seoEs.imagen === 'object' ? seoEs.imagen?.url : seoEs.imagen;

  return {
    id: 'principal',
    uuids,
    langId: esRow.langId || 'principal',
    estado: esRow.estado || 'publicado',
    principal: true,
    userId: cleanUserId(esRow.userId),
    creado: esRow.creado ? toIsoUtc(esRow.creado) : '',
    actualizado: esRow.actualizado ? toIsoUtc(esRow.actualizado) : '',
    moneda: esRow.contacto?.moneda || 'PEN',
    langPrincipal: 'es',
    langs,
    identidad: {
      nombre: mapTop('nombre'),
      nombreCorto: mapTop('nombreCorto'),
      especialista: esRow.especialista || 'Lic. Sofia Reynaga Pachas',
      colegiatura: esRow.colegiatura || '49425',
      titulo: mapTop('titulo'),
      grado: mapTop('grado'),
      enfoques: mapTop('enfoques'),
      bio: mapTop('bio'),
      lanzamientoFecha: esRow.media?.lanzamientoFecha || '2020-03-15',
      logo: esRow.media?.logo || '/imgwii/logo.webp',
      logoFull: esRow.media?.logoFull || '/imgwii/logo_full.webp',
      imagenSede: esRow.media?.fotoEspecialista || '/imgwii/hero/psicologa-sofia-reynaga.webp'
    },
    contacto: {
      celular: esRow.contacto?.telefono || '+51 960 332 958',
      telefono: esRow.contacto?.telefono || '+51 960 332 958',
      telefonoFijo: esRow.contacto?.telefonoFijo || '',
      celularSecundario: esRow.contacto?.celularSecundario || esRow.contacto?.telefono || '+51 960 332 958',
      celularPersonal: esRow.contacto?.celularPersonal || '',
      whatsapp: waDigits || '51960332958',
      email: esRow.contacto?.email || '',
      emailPacientes: esRow.contacto?.emailPacientes || '',
      horario: mapJson('contacto', 'horario')
    },
    horarios: {
      semana: esRow.horarios?.semana || { abre: '08:00', cierra: '20:00' },
      sabado: esRow.horarios?.sabado || { abre: '08:00', cierra: '20:00' }
    },
    ubicacion: {
      direccion: typeof sedePrincipal.direccion === 'object' ? (sedePrincipal.direccion.es || '') : (sedePrincipal.direccion || ''),
      referencia: typeof sedePrincipal.referencia === 'object' ? (sedePrincipal.referencia.es || '') : (sedePrincipal.referencia || ''),
      distrito: sedePrincipal.distrito || 'Villa El Salvador',
      ciudad: sedePrincipal.ciudad || 'Lima',
      pais: sedePrincipal.pais || 'PE',
      mapsUrl: sedePrincipal.mapsUrl || '',
      coordenadas: sedePrincipal.coordenadas || { lat: -12.2084, lng: -76.9387 }
    },
    sedes,
    zonas: Array.isArray(esRow.zonas) ? esRow.zonas : [],
    metricas: {
      years: esRow.metricas?.years || '6+',
      pacientes: esRow.metricas?.pacientes || '+450',
      colegiatura: esRow.colegiatura || '49425',
      confidencialidad: esRow.metricas?.confidencialidad || '100%',
      satisfaccion: esRow.metricas?.satisfaccion || '98%'
    },
    hero: {
      badge: mapJson('hero', 'badge'),
      titulo: mapJson('hero', 'titulo'),
      subtitulo: mapJson('hero', 'subtitulo'),
      imgHero: esRow.media?.heroImg || '/imgwii/hero.webp',
      driverTitulo: mapJson('hero', 'driverTitulo'),
      driverDesc: mapJson('hero', 'driverDesc'),
      driverPrecio: Number(esRow.hero?.driverPrecio ?? 85)
    },
    redes: {
      ...redesSinOrden,
      whatsapp: redesSinOrden.whatsapp || (waDigits ? `https://wa.me/${waDigits}` : '')
    },
    redesOrden,
    seo: {
      titulo: mapJson('seo', 'titulo'),
      descripcion: mapJson('seo', 'descripcion'),
      intencion: mapJson('seo', 'intencion'),
      audiencia: mapJson('seo', 'audiencia', []),
      keywords: mapJson('seo', 'keywords', []),
      rangoPrecios: seoEs.rangoPrecios || 'S/ 50 - S/ 100',
      imagen: {
        url: seoImgUrl || esRow.media?.fotoEspecialista || '/imgwii/psicologa-sofia-reynaga.webp',
        width: 1200,
        height: 630,
        type: 'image/webp',
        alt: mapJson('seo', 'imagenAlt', esRow.nombre || 'Consultorio Psicológico América'),
        caption: mapJson('seo', 'imagenCaption', '')
      }
    },
    serviciosAjustes: {
      whatsappOverride: String(esRow.serviciosAjustes?.whatsappOverride || ''),
      horariosDefecto: Array.isArray(esRow.serviciosAjustes?.horariosDefecto) ? esRow.serviciosAjustes.horariosDefecto : [],
      mostrarVerDetalle: esRow.serviciosAjustes?.mostrarVerDetalle !== false,
      mostrarAgendarDirecto: esRow.serviciosAjustes?.mostrarAgendarDirecto !== false,
      idiomas: Object.fromEntries(parsed.map((r) => [r.lang, r.serviciosAjustes?.langData || {}]))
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
  const sedesIn = Array.isArray(item.sedes) ? item.sedes : [];
  const langs = detectarIdiomas(item, [iden.nombre, hero.titulo, seo.titulo]);
  const ownerId = cleanUserId(item.userId) || cleanUserId(uid);

  const { results: existentes = [] } = await db.prepare(`SELECT id, lang, serviciosAjustes FROM negocio`).all().catch(() => ({ results: [] }));
  const uuidPorLang = new Map(existentes.map((e) => [String(e.lang || '').toLowerCase(), e.id]));
  const ajPrevPorLang = new Map(existentes.map((e) => [String(e.lang || '').toLowerCase(), e.serviciosAjustes || '{}']));

  const filas = langs.map((lang) => {
    const idExistente = uuidPorLang.get(lang) || item.uuids?.[lang];
    const idFinal = esUuid(idExistente) ? idExistente : crypto.randomUUID();
    const sedesLoc = sedesIn.map((s, idx) => {
      const sId = s.id || (idx === 0 ? 'lima' : (idx === 1 ? 'online' : `sede_${idx + 1}`));
      const defOnline = SEDE_ONLINE_DEF[lang] || SEDE_ONLINE_DEF.es;
      const fallbackDir = sId === 'online' ? defOnline.dir : (ubi.direccion || '');
      const fallbackRef = sId === 'online' ? defOnline.ref : (ubi.referencia || '');
      return {
        id: sId,
        activo: s.activo !== false,
        modalidad: s.modalidad || (sId === 'online' ? 'Virtual' : 'Presencial'),
        nombre: String(pickLang(s.nombre, lang, '')),
        tag: String(pickLang(s.tag, lang, sId === 'online' ? 'Google Meet & Teams' : '')),
        atencion: String(pickLang(s.atencion, lang, '')),
        direccion: String(pickLang(s.direccion, lang, fallbackDir)),
        referencia: String(pickLang(s.referencia, lang, fallbackRef)),
        distrito: String(s.distrito || (sId === 'online' ? 'Online' : ubi.distrito || 'Villa El Salvador')),
        ciudad: String(s.ciudad || ubi.ciudad || 'Lima'),
        pais: String(s.pais || ubi.pais || 'PE'),
        mapsUrl: String(s.mapsUrl || (sId === 'online' ? '' : ubi.mapsUrl || '')),
        coordenadas: s.coordenadas || (sId === 'online' ? { lat: 0, lng: 0 } : (ubi.coordenadas || { lat: -12.2084, lng: -76.9387 }))
      };
    });

    const kwVal = pickLang(seo.keywords, lang, []);
    const audVal = pickLang(seo.audiencia, lang, []);
    const toList = (v) => (Array.isArray(v) ? v : fromPipe(v));

    return {
      id: idFinal,
      lang,
      langId: String(item.langId || 'principal'),
      estado: String(item.estado === 'borrador' ? 'borrador' : 'publicado'),
      nombre: String(pickLang(iden.nombre, lang, item.nombre || 'Consultorio Psicológico América')),
      nombreCorto: String(pickLang(iden.nombreCorto, lang, 'Psicología América')),
      especialista: String(iden.especialista || item.especialista || 'Lic. Sofia Reynaga Pachas'),
      colegiatura: String(iden.colegiatura || met.colegiatura || '49425').replace(/[^0-9]/g, '') || '49425',
      titulo: String(pickLang(iden.titulo, lang, '')),
      grado: String(pickLang(iden.grado, lang, '')),
      enfoques: String(pickLang(iden.enfoques, lang, '')),
      bio: String(pickLang(iden.bio, lang, '')),
      media: JSON.stringify({
        logo: String(iden.logo || '/imgwii/logo.webp'),
        logoFull: String(iden.logoFull || '/imgwii/logo_full.webp'),
        fotoEspecialista: String(iden.imagenSede || '/imgwii/hero/psicologa-sofia-reynaga.webp'),
        heroImg: String(hero.imgHero || '/imgwii/hero.webp'),
        lanzamientoFecha: String(iden.lanzamientoFecha || '2020-03-15')
      }),
      contacto: JSON.stringify({
        whatsapp: String(cont.whatsapp || '51960332958').replace(/\D/g, ''),
        telefono: String(cont.celular || cont.telefono || '+51 960 332 958'),
        celularSecundario: String(cont.celularSecundario || cont.celular || '+51 960 332 958'),
        telefonoFijo: String(cont.telefonoFijo || ''),
        celularPersonal: String(cont.celularPersonal || ''),
        email: String(cont.email || cont.correo || item.email || ''),
        emailPacientes: String(cont.emailPacientes || cont.correoPacientes || ''),
        horario: String(pickLang(cont.horario, lang, '')),
        moneda: String(item.moneda || 'PEN')
      }),
      horarios: JSON.stringify({
        semana: { abre: String(hor.semana?.abre || '08:00'), cierra: String(hor.semana?.cierra || '20:00') },
        sabado: { abre: String(hor.sabado?.abre || '08:00'), cierra: String(hor.sabado?.cierra || '20:00') }
      }),
      hero: JSON.stringify({
        badge: String(pickLang(hero.badge, lang, '')),
        titulo: String(pickLang(hero.titulo, lang, '')),
        subtitulo: String(pickLang(hero.subtitulo, lang, '')),
        driverTitulo: String(pickLang(hero.driverTitulo, lang, '')),
        driverDesc: String(pickLang(hero.driverDesc, lang, '')),
        driverPrecio: Number(hero.driverPrecio ?? 85)
      }),
      metricas: JSON.stringify({
        years: String(met.years || '6+'),
        pacientes: String(met.pacientes || '+450'),
        confidencialidad: String(met.confidencialidad || '100%'),
        satisfaccion: String(met.satisfaccion || '98%')
      }),
      sedes: JSON.stringify(sedesLoc),
      redes: JSON.stringify({
        ...redes,
        orden: Array.isArray(item.redesOrden) ? item.redesOrden : (Array.isArray(redes.orden) ? redes.orden : [])
      }),
      zonas: JSON.stringify(Array.isArray(item.zonas) ? item.zonas : []),
      seo: JSON.stringify({
        titulo: String(pickLang(seo.titulo, lang, '')),
        descripcion: String(pickLang(seo.descripcion, lang, '')),
        intencion: String(pickLang(seo.intencion, lang, '')),
        audiencia: toList(audVal),
        keywords: toList(kwVal),
        imagen: String(typeof seo.imagen === 'object' ? (seo.imagen?.url || '') : (seo.imagen || '')),
        imagenAlt: String(pickLang(seo.imagen?.alt ?? seo.imagenAlt, lang, '')),
        imagenCaption: String(pickLang(seo.imagen?.caption ?? seo.imagenCaption, lang, '')),
        rangoPrecios: String(seo.rangoPrecios || 'S/ 55 - S/ 230')
      }),
      serviciosAjustes: item.serviciosAjustes
        ? JSON.stringify({
            whatsappOverride: String(item.serviciosAjustes.whatsappOverride || '').replace(/\D/g, ''),
            horariosDefecto: Array.isArray(item.serviciosAjustes.horariosDefecto) ? item.serviciosAjustes.horariosDefecto : [],
            mostrarVerDetalle: item.serviciosAjustes.mostrarVerDetalle !== false,
            mostrarAgendarDirecto: item.serviciosAjustes.mostrarAgendarDirecto !== false,
            langData: item.serviciosAjustes.idiomas?.[lang] || item.serviciosAjustes.idiomas?.es || {}
          })
        : (ajPrevPorLang.get(lang) || '{}'),
      userId: ownerId,
      creado: creadoIso,
      actualizado: nowIso
    };
  });

  await batchUpsertFilas(db, 'negocio', 'id', filas, ['creado']);
  return { ...item, id: 'principal', uuids: Object.fromEntries(filas.map((f) => [f.lang, f.id])), userId: ownerId, creado: creadoIso, actualizado: nowIso };
}

export async function guardarServiciosAjustesD1(db, ajustes = {}, uid = '') {
  const { results: filas = [] } = await db.prepare(`SELECT id, lang FROM negocio`).all().catch(() => ({ results: [] }));
  if (!filas.length) return ajustes;
  const nowIso = ahoraUtc();
  const base = {
    whatsappOverride: String(ajustes.whatsappOverride || '').replace(/\D/g, ''),
    horariosDefecto: Array.isArray(ajustes.horariosDefecto) ? ajustes.horariosDefecto : [],
    mostrarVerDetalle: ajustes.mostrarVerDetalle !== false,
    mostrarAgendarDirecto: ajustes.mostrarAgendarDirecto !== false
  };
  const stmts = filas.map((f) => {
    const lang = String(f.lang || 'es').toLowerCase();
    const payload = JSON.stringify({ ...base, langData: ajustes.idiomas?.[lang] || ajustes.idiomas?.es || {} });
    return db.prepare(`UPDATE negocio SET serviciosAjustes = ?, userId = COALESCE(NULLIF(?, ''), userId), actualizado = ? WHERE id = ?`).bind(payload, cleanUserId(uid), nowIso, f.id);
  });
  if (stmts.length) await db.batch(stmts);
  return { ...base, idiomas: ajustes.idiomas || {} };
}
