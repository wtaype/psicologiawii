// src/negocio.js
// 🎯 Fachada Canónica, Reactiva y Universal de Negocio y Servicios (Consultorio Psicológico América)
// Fuente Primaria: Cloudflare D1 + Edge Cache (/api/public/psicologiawii)
// Respaldo Local-First: LocalStorage ('wi_negocio', 'wi_servicios', 'wi_noticias', 'wi_blogs_data_v8')
// Respaldo Semilla Offline: src/semillas/negocio.js, servicios.json, noticias.json, blogs.json
// 100% Cloudflare D1 + Edge Cache (cero lecturas públicas en Firestore)

import { linkweb } from '@wii';
import { getls, savels, removels } from '@widev/storage.js';
import negocioSemilla from './semillas/negocio.js';

const serviciosSemilla = import.meta.env.SSR ? (await import('./semillas/servicios.js')).default : [];
const noticiasSemilla = import.meta.env.SSR ? (await import('./semillas/noticias.js')).default : [];
const blogsSemilla = import.meta.env.SSR ? (await import('./semillas/blogs.js')).default : [];
import {
  configurarSistema,
  configurarPersonal,
  configurarCliente,
  configurarRedes,
  resolverIcono,
  tieneCapacidad,
  getModulosPersonal,
  getModulosCliente,
  getCanalesRedes
} from './semillas/configurar.js';

export const configSemilla = configurarSistema;
export {
  configurarSistema,
  configurarPersonal,
  configurarCliente,
  configurarRedes,
  resolverIcono,
  tieneCapacidad,
  getModulosPersonal,
  getModulosCliente,
  getCanalesRedes
};

export const STORAGE_KEY_NEGOCIO = 'wi_negocio';
export const STORAGE_KEY_PRODUCTOS = 'wi_servicios';
export const COLECCION_NEGOCIO = 'negocio';
export const COLECCION_SERVICIOS = 'servicios';
export const STORAGE_KEY_NOTICIAS = 'wi_noticias';
export const COLECCION_NOTICIAS = 'noticias';
export const STORAGE_KEY_BLOGS = 'wi_blogs_data_v9';
export const COLECCION_BLOGS = 'blogs';
export const DOC_NEGOCIO_ID = 'principal';

export function resolverUrlCompleta(ruta = '') {
  const u = String(ruta || '').trim();
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  const origen = (typeof window !== 'undefined' && window.location?.origin)
    ? window.location.origin
    : linkweb.replace(/\/+$/, '');
  return `${origen}${u.startsWith('/') ? u : `/${u}`}`;
}

// Medios de pago aceptados oficiales
export const MEDIOS_PAGO_BASE = [
  { nombre: "Efectivo en Consultorio", icon: "fa-money-bill-wave" },
  { nombre: "Yape", icon: "fa-mobile-screen-button" },
  { nombre: "Plin", icon: "fa-mobile-screen-button" },
  { nombre: "Transferencia Bancaria", icon: "fa-building-columns" }
];

// =============================================================================
// 1. HELPERS MULTILINGÜES Y NORMALIZADOR COMPACTO DE NEGOCIO
// =============================================================================
export const cleanUid = (v = '') => {
  const s = String(v ?? '').trim();
  return (s === 'admin' || s === 'admin_sofia') ? '' : s;
};

export function toLangMap(v, defEs = '', defEn = '', extraEn = '') {
  if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
    const out = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined && val !== null && String(val).trim() !== '') out[k] = String(val);
    }
    out.es = out.es || defEs;
    out.en = out.en || extraEn || defEn || out.es;
    return out;
  }
  const es = v || defEs;
  return { es, en: extraEn || defEn || es };
}

export function normalizarSeoMap(rawSeo = {}) {
  const src = rawSeo && typeof rawSeo === 'object' ? rawSeo : {};
  const esLegacy = src.titulo && typeof src.titulo === 'object';
  if (esLegacy) {
    const out = {};
    const langs = new Set([
      ...Object.keys(src.titulo || {}),
      ...Object.keys(src.descripcion || {}),
      ...Object.keys(src.keywords || {})
    ]);
    for (const k of langs) {
      out[k] = {
        titulo: String(src.titulo?.[k] || ''),
        descripcion: String(src.descripcion?.[k] || ''),
        keywords: String(src.keywords?.[k] || '')
      };
    }
    if (!out.es) out.es = { titulo: '', descripcion: '', keywords: '' };
    if (!out.en) out.en = { ...out.es };
    return out;
  }
  const out = {};
  for (const [lang, obj] of Object.entries(src)) {
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      out[lang] = {
        titulo: String(obj.titulo || ''),
        descripcion: String(obj.descripcion || ''),
        keywords: String(obj.keywords || '')
      };
    }
  }
  if (!out.es) out.es = { titulo: '', descripcion: '', keywords: '' };
  if (!out.en) out.en = { ...out.es };
  return out;
}

export function normalizarConfig(c = {}) {
  const cfg = c && typeof c === 'object' ? c : {};
  const base = negocioSemilla || {};
  const toMap = toLangMap;

  const cel = cfg.contacto?.celular || cfg.contacto?.telefono || base.contacto?.celular || base.contacto?.telefono || '+51 960 332 958';
  const celSec = cfg.contacto?.celularSecundario || base.contacto?.celularSecundario || '+51 960 332 958';
  const celPersonal = cfg.contacto?.celularPersonal ?? base.contacto?.celularPersonal ?? '';
  const telFijo = cfg.contacto?.telefonoFijo ?? base.contacto?.telefonoFijo ?? '';
  const celLimpio = String(cel).replace(/\D/g, '');

  return {
    id: cfg.id || base.id || DOC_NEGOCIO_ID,
    principal: Boolean(cfg.principal ?? base.principal ?? true),
    userId: cleanUid(cfg.userId || base.userId),
    creado: cfg.creado || base.creado || null,
    actualizado: cfg.actualizado || base.actualizado || null,
    moneda: cfg.moneda || base.moneda || configurarSistema.parametros.moneda || 'PEN',
    langPrincipal: cfg.langPrincipal || cfg.idiomaPrincipal || base.langPrincipal || 'es',
    langs: Array.isArray(cfg.langs) && cfg.langs.length > 0 ? cfg.langs : (Array.isArray(cfg.idiomas) && cfg.idiomas.length > 0 ? cfg.idiomas : (base.langs || ['es', 'en'])),
    idiomaPrincipal: cfg.langPrincipal || cfg.idiomaPrincipal || base.langPrincipal || 'es',
    idiomas: Array.isArray(cfg.langs) && cfg.langs.length > 0 ? cfg.langs : (Array.isArray(cfg.idiomas) && cfg.idiomas.length > 0 ? cfg.idiomas : (base.langs || ['es', 'en'])),
    linkweb: cfg.linkweb || (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : (import.meta.env?.CF_PAGES_URL || import.meta.env?.PUBLIC_SITE_URL || linkweb.replace(/\/+$/, ''))),
    titulo: cfg.titulo || base.titulo || 'Consultorio Psicológico América · Atención Ética y Basada en Evidencia',
    subtitulo: cfg.subtitulo ?? base.subtitulo ?? 'Psicoterapia individual, terapia de pareja y talleres vivenciales con la Lic. Sofia Reynaga.',
    identidad: {
      nombre: toMap(cfg.identidad?.nombre || base.identidad?.nombre, 'Consultorio Psicológico América', 'America Psychological Clinic'),
      nombreCorto: toMap(cfg.identidad?.nombreCorto || base.identidad?.nombreCorto, 'Psicología América', 'America Psychology'),
      razonSocial: typeof (cfg.identidad?.nombre || base.identidad?.nombre) === 'object' ? ((cfg.identidad?.nombre || base.identidad?.nombre).es || 'Consultorio Psicológico América') : (cfg.identidad?.nombre || base.identidad?.nombre || 'Consultorio Psicológico América'),
      especialista: cfg.identidad?.especialista || base.identidad?.especialista || 'Lic. Sofia Reynaga Pachas',
      colegiatura: String(cfg.identidad?.colegiatura || base.identidad?.colegiatura || '49425').replace(/[^0-9]/g, '') || '49425',
      titulo: toMap(cfg.identidad?.titulo || base.identidad?.titulo, 'Licenciada en Psicología', 'Licensed Psychologist'),
      grado: toMap(cfg.identidad?.grado || base.identidad?.grado, 'Maestrista en Psicología Clínica', "Master's in Clinical Psychology"),
      enfoques: toMap(cfg.identidad?.enfoques || base.identidad?.enfoques, 'Terapia Cognitivo-Conductual (TCC) • Terapia Contextual (ACT) • Sistémica • Humanista', 'Cognitive Behavioral Therapy (CBT) • Acceptance and Commitment Therapy (ACT) • Systemic'),
      lanzamientoFecha: cfg.identidad?.lanzamientoFecha || base.identidad?.lanzamientoFecha || '2020-03-15',
      logo: cfg.identidad?.logo || base.identidad?.logo || '/imgwii/logo.webp',
      logoFull: cfg.identidad?.logoFull || base.identidad?.logoFull || '/imgwii/logo_full.webp',
      imagenSede: cfg.identidad?.imagenSede || base.identidad?.imagenSede || '/imgwii/hero/psicologa-sofia-reynaga.webp',
      bio: toMap(cfg.identidad?.bio || base.identidad?.bio, 'Psicóloga clínica y colegiada por el Colegio de Psicólogos del Perú (C.Ps.P. 49425)...', 'Clinical psychologist licensed by the College of Psychologists of Peru (C.Ps.P. 49425)...')
    },
    contacto: {
      celular: cel,
      celularSecundario: celSec,
      celularPersonal: celPersonal,
      telefonoFijo: telFijo,
      telefono: cel,
      telefonoLimpio: celLimpio,
      whatsapp: cfg.contacto?.whatsapp || base.contacto?.whatsapp || '51960332958',
      whatsappLimpio: (cfg.contacto?.whatsapp || base.contacto?.whatsapp || '51960332958').replace(/\D/g, ''),
      email: cfg.contacto?.email || cfg.contacto?.correo || base.contacto?.email || 'reynaga.psychologist@gmail.com',
      correo: cfg.contacto?.correo || cfg.contacto?.email || base.contacto?.email || 'reynaga.psychologist@gmail.com',
      correoPacientes: cfg.contacto?.correoPacientes ?? cfg.contacto?.emailPacientes ?? base.contacto?.correoPacientes ?? '',
      emailPacientes: cfg.contacto?.correoPacientes ?? cfg.contacto?.emailPacientes ?? base.contacto?.correoPacientes ?? '',
      horario: toMap(cfg.contacto?.horario || base.contacto?.horario, 'Lunes a Sábado: 8:00 a.m. a 8:00 p.m. (Previa Cita)', 'Monday to Saturday: 8:00 a.m. to 8:00 p.m. (By Appointment)')
    },
    ubicacion: {
      direccion: cfg.ubicacion?.direccion || base.ubicacion?.direccion || 'Av. 3 de Octubre con Micaela Bastidas - RUTA B / Sector 3, Grupo 26, Lote comercial 7',
      referencia: cfg.ubicacion?.referencia || base.ubicacion?.referencia || 'Frente a Paradero 3 de Octubre',
      distrito: cfg.ubicacion?.distrito || base.ubicacion?.distrito || 'Villa El Salvador',
      ciudad: cfg.ubicacion?.ciudad || base.ubicacion?.ciudad || 'Lima',
      pais: cfg.ubicacion?.pais || base.ubicacion?.pais || 'PE',
      mapsUrl: cfg.ubicacion?.mapsUrl || base.ubicacion?.mapsUrl || 'https://maps.app.goo.gl/g7MFEUi8B6xpSjpn8',
      coordenadas: cfg.ubicacion?.coordenadas || base.ubicacion?.coordenadas || { lat: -12.2084, lng: -76.9387 }
    },
    metricas: {
      pacientes: cfg.metricas?.pacientes || base.metricas?.pacientes || '+450',
      colegiatura: String(cfg.metricas?.colegiatura || cfg.identidad?.colegiatura || base.metricas?.colegiatura || '49425').replace(/[^0-9]/g, '') || '49425',
      years: cfg.metricas?.years || base.metricas?.years || '6+',
      confidencialidad: cfg.metricas?.confidencialidad || base.metricas?.confidencialidad || '100%',
      satisfaccion: cfg.metricas?.satisfaccion || base.metricas?.satisfaccion || '98%'
    },
    hero: {
      titulo: toMap(cfg.hero?.titulo || base.hero?.titulo, '¿Sientes que el estrés o la ansiedad te sobrepasan?', 'Do you feel overwhelmed by stress or anxiety?'),
      subtitulo: toMap(cfg.hero?.subtitulo || base.hero?.subtitulo, 'Un espacio clínico seguro, confidencial y sin juicios...', 'A safe, confidential and non-judgmental clinical space...'),
      badge: toMap(cfg.hero?.badge || base.hero?.badge, 'ESPACIO SEGURO Y CONFIDENCIAL', 'SAFE & CONFIDENTIAL SPACE'),
      imgHero: (() => {
        const rawImg = cfg.hero?.imgHero || base.hero?.imgHero || '/imgwii/hero.webp';
        if (typeof rawImg === 'string' && (rawImg.includes('Psychologist_listening_in_therapy') || rawImg.includes('psicologa-terapia') || rawImg.includes('psicologa-sofia-reynaga'))) {
          return '/imgwii/hero.webp';
        }
        return rawImg;
      })(),
      driverTitulo: toMap(cfg.hero?.driverTitulo || base.hero?.driverTitulo, 'Primera Consulta y Evaluación', 'First Consultation & Clinical Assessment'),
      driverDesc: toMap(cfg.hero?.driverDesc || base.hero?.driverDesc, 'Sesión individual de 50 min presencial u online', '50 min individual session in-person or online'),
      driverPrecio: Number(cfg.hero?.driverPrecio ?? base.hero?.driverPrecio ?? 85.00)
    },
    redes: cfg.redes || base.redes || {
      whatsapp: 'https://wa.me/51960332958',
      instagram: 'https://instagram.com/psicologiaamerica',
      facebook: 'https://facebook.com/psicologiaamerica',
      tiktok: 'https://tiktok.com/@psicologiaamerica',
      linkedin: 'https://linkedin.com/in/sofia-reynaga'
    },
    redesOrden: Array.isArray(cfg.redesOrden) && cfg.redesOrden.length > 0
      ? cfg.redesOrden
      : (Array.isArray(cfg.redes?.orden) ? cfg.redes.orden : []),
    zonas: Array.isArray(cfg.zonas) ? cfg.zonas : [],
    sedes: (Array.isArray(cfg.sedes) && cfg.sedes.length > 0 ? cfg.sedes : (base.sedes || [])).map((s, idx) => {
      const baseSede = base.sedes?.[idx] || {};
      return {
        ...s,
        nombre: toMap(s.nombre || baseSede.nombre, '', ''),
        tag: toMap(s.tag || baseSede.tag, '', ''),
        atencion: toMap(s.atencion || baseSede.atencion, '', ''),
        ...(s.id === 'online' ? {
          direccion: toMap(s.direccion || baseSede.direccion, 'Sesión Virtual HD vía Google Meet o Microsoft Teams', 'HD Virtual Session via Google Meet or Microsoft Teams'),
          referencia: toMap(s.referencia || baseSede.referencia, 'Enlace privado y confidencial enviado tras confirmación de cita', 'Private & confidential link sent upon appointment confirmation')
        } : {})
      };
    }),
    horarios: cfg.horarios || base.horarios || {
      semana: { abre: '08:00', cierra: '20:00' },
      sabado: { abre: '08:00', cierra: '20:00' }
    },
    seo: (() => {
      const rawSeo = cfg.seo || base.seo || {};
      let seoImagen = rawSeo.imagen;
      if (typeof seoImagen === 'string' && seoImagen.trim()) {
        const urlStr = seoImagen.trim();
        seoImagen = {
          url: urlStr,
          width: 1200,
          height: 630,
          type: urlStr.endsWith('.webp') ? 'image/webp' : (urlStr.endsWith('.png') ? 'image/png' : 'image/jpeg'),
          alt: typeof rawSeo.imagenAlt === 'string' ? rawSeo.imagenAlt : (rawSeo.imagenAlt?.es || cfg.identidad?.nombreComercial || 'Consultorio Psicológico América'),
          caption: typeof rawSeo.imagenCaption === 'string' ? rawSeo.imagenCaption : (rawSeo.imagenCaption?.es || cfg.identidad?.slogan || 'Atención psicológica profesional y confidencial')
        };
      } else if (!seoImagen || typeof seoImagen !== 'object' || !seoImagen.url) {
        const fallbackImg = cfg.identidad?.imagenSede || base.identidad?.imagenSede || '/imgwii/psicologa-sofia-reynaga.webp';
        seoImagen = {
          url: fallbackImg,
          width: 1200,
          height: 630,
          type: fallbackImg.endsWith('.webp') ? 'image/webp' : 'image/jpeg',
          alt: cfg.identidad?.nombreComercial || 'Consultorio Psicológico América',
          caption: cfg.identidad?.slogan || 'Atención psicológica profesional y confidencial'
        };
      }
      return {
        ...rawSeo,
        imagen: seoImagen
      };
    })(),
    serviciosAjustes: (() => {
      const aj = cfg.serviciosAjustes && typeof cfg.serviciosAjustes === 'object' ? cfg.serviciosAjustes : {};
      const baseAj = base.serviciosAjustes || {};
      const idiomas = {};
      for (const code of ['es', 'en', ...Object.keys(aj.idiomas || {})]) {
        const o = aj.idiomas?.[code] || {};
        const s = baseAj.idiomas?.[code] || baseAj.idiomas?.es || {};
        const rawAgendar = o.btnAgendar === 'Agendar Cita Online' ? 'Agendar' : (o.btnAgendar === 'Book Online' ? 'Book' : o.btnAgendar);
        idiomas[code] = {
          btnVerDetalle: o.btnVerDetalle || s.btnVerDetalle || 'Ver detalle',
          btnAgendar: rawAgendar || s.btnAgendar || (code === 'en' ? 'Book' : 'Agendar'),
          btnWhatsapp: o.btnWhatsapp || s.btnWhatsapp || 'Consultar por WhatsApp',
          waPlantillaCard: o.waPlantillaCard || s.waPlantillaCard || '',
          waPlantillaDetalle: o.waPlantillaDetalle || s.waPlantillaDetalle || '',
          notaEtica: o.notaEtica || s.notaEtica || '',
          garantias: Array.isArray(o.garantias) && o.garantias.length ? o.garantias : (s.garantias || [])
        };
      }
      return {
        whatsappOverride: String(aj.whatsappOverride ?? baseAj.whatsappOverride ?? '').replace(/\D/g, ''),
        horariosDefecto: Array.isArray(aj.horariosDefecto) && aj.horariosDefecto.length ? aj.horariosDefecto : (baseAj.horariosDefecto || []),
        mostrarVerDetalle: aj.mostrarVerDetalle ?? baseAj.mostrarVerDetalle ?? true,
        mostrarAgendarDirecto: aj.mostrarAgendarDirecto ?? baseAj.mostrarAgendarDirecto ?? true,
        idiomas
      };
    })()
  };
}

export function arrayizarBlogs(datos) {
  if (!datos) return [];
  if (Array.isArray(datos)) return datos;
  if (typeof datos === 'object') {
    return Object.keys(datos).map(k => ({
      ...datos[k],
      id: datos[k]?.id || k
    }));
  }
  return [];
}
const arrayizarBlogsLocal = arrayizarBlogs;

export function resolverTexto(campo, idioma = 'es') {
  if (!campo) return '';
  if (typeof campo === 'object') return campo[idioma] || campo.es || '';
  return String(campo);
}

/**
 * Normaliza cualquier servicio/taller (Opción B: mapas { es, en } limpios sin *En ni activo ni precio duplicado)
 */
export function normalizarServicioD1(docRaw = {}) {
  const item = docRaw || {};
  const slug = String(item.slug || (!/^[0-9a-f]{8}-/i.test(String(item.id || '')) && item.id ? item.id : '')).trim();
  const id = slug || String(item.id || '');
  const seedFallback = Array.isArray(serviciosSemilla) && serviciosSemilla.length
    ? serviciosSemilla.find((s) => (s.slug && s.slug === slug) || (item.servicioId && s.servicioId === item.servicioId))
    : null;
  const faltaContenido = Boolean(seedFallback && !item.tituloLargo?.es && !item.faqs?.es?.length && !item.proceso?.es?.length && !item.sobreExperiencia?.es?.length);
  const srcRich = (seedFallback && faltaContenido)
    ? {
        ...seedFallback,
        ...item,
        galeria: item.galeria?.length ? item.galeria : seedFallback.galeria,
        horarios: item.horarios?.length ? item.horarios : seedFallback.horarios,
        paquetes: item.paquetes?.length ? item.paquetes : seedFallback.paquetes,
        tituloLargo: item.tituloLargo?.es ? item.tituloLargo : seedFallback.tituloLargo,
        badgeIzq: item.badgeIzq?.es ? item.badgeIzq : seedFallback.badgeIzq,
        badgeDer: item.badgeDer?.es ? item.badgeDer : seedFallback.badgeDer,
        sobreExperiencia: item.sobreExperiencia?.es?.length ? item.sobreExperiencia : seedFallback.sobreExperiencia,
        proceso: item.proceso?.es?.length ? item.proceso : seedFallback.proceso,
        noIncluye: item.noIncluye?.es?.length ? item.noIncluye : seedFallback.noIncluye,
        faqs: item.faqs?.es?.length ? item.faqs : seedFallback.faqs,
        seo: item.seo?.es?.titulo ? item.seo : seedFallback.seo
      }
    : item;
  const precioPEN = Number(item.precioPEN ?? item.precio ?? item.price ?? 85);
  const estado = (item.estado === 'borrador' || item.estado === 'pausado' || item.activo === false) ? 'borrador' : 'publicado';

  const toMapField = (v, enKey, defEs = '', defEn = '') => toLangMap(v, defEs, defEn, item[enKey] || '');

  const toGarMap = (gar, garEn) => {
    if (typeof gar === 'object' && gar !== null && !Array.isArray(gar)) {
      const out = {};
      for (const [k, val] of Object.entries(gar)) {
        if (Array.isArray(val)) out[k] = val;
      }
      if (!out.es) out.es = [];
      if (!out.en) out.en = Array.isArray(garEn) ? garEn : (out.es || []);
      return out;
    }
    const es = Array.isArray(gar) ? gar : [];
    const en = Array.isArray(garEn) ? garEn : es;
    return { es, en };
  };

  const toObjArrMap = (val) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) return val;
    return { es: Array.isArray(val) ? val : [], en: Array.isArray(val) ? val : [] };
  };

  return {
    id,
    ...(item.uid ? { uid: item.uid } : {}),
    ...(item.uuids ? { uuids: item.uuids } : {}),
    servicioId: item.servicioId || item.servicioIds?.es || '',
    ...(item.servicioIds ? { servicioIds: item.servicioIds } : {}),
    slug: slug || id,
    servicioLang: item.servicioLang || item.langId || (slug ? `srv_${slug}` : ''),
    tipo: item.tipo || 'psicologia',
    orden: Number(item.orden ?? 1),
    pin: Boolean(item.pin),
    estado,
    precioPEN,
    nombre: toMapField(item.nombre, 'nombreEn'),
    descripcion: toMapField(item.descripcion, 'descripcionEn'),
    duracion: toMapField(item.duracion, 'duracionEn', '45 - 60 min', '45 - 60 mins'),
    enfoque: toMapField(item.enfoque, 'enfoqueEn', 'Cognitivo Conductual / ACT', 'Cognitive Behavioral / ACT'),
    publico: toMapField(item.publico, 'publicoEn', 'Adolescentes y Adultos', 'Teens and Adults'),
    modalidad: toMapField(item.modalidad, 'modalidadEn', 'Presencial y Online', 'In-Person & Online'),
    badge: toMapField(item.badge, 'badgeEn'),
    tagClase: item.tagClase || 'badge-serenidad',
    badgeIcon: item.badgeIcon || 'fa-solid fa-star',
    garantias: toGarMap(item.garantias, item.garantiasEn),
    imagen: item.imagen || '/imgwii/servicios/psicoterapia-individual.webp',
    galeria: Array.isArray(srcRich.galeria) ? srcRich.galeria : [],
    horarios: Array.isArray(srcRich.horarios) ? srcRich.horarios : [],
    paquetes: Array.isArray(srcRich.paquetes)
      ? srcRich.paquetes
          .filter((pk) => pk && typeof pk === 'object')
          .map((pk, idx, arr) => ({
            ...pk,
            id: pk.id || `pack-${idx + 1}`,
            sesiones: Math.max(1, Number(pk.sesiones || 1)),
            precioPEN: (arr.length <= 1 && Number(pk.sesiones || 1) === 1) ? precioPEN : Number(pk.precioPEN ?? precioPEN)
          }))
      : [],
    rating: Number(item.rating ?? 5.0),
    resenasQ: Number(item.resenasQ ?? 0),
    tituloLargo: toMapField(srcRich.tituloLargo, 'tituloLargoEn'),
    badgeIzq: toMapField(srcRich.badgeIzq, 'badgeIzqEn'),
    badgeDer: toMapField(srcRich.badgeDer, 'badgeDerEn'),
    sobreExperiencia: toGarMap(srcRich.sobreExperiencia),
    proceso: toObjArrMap(srcRich.proceso),
    noIncluye: toGarMap(srcRich.noIncluye),
    faqs: toObjArrMap(srcRich.faqs),
    seo: normalizarSeoMap(srcRich.seo),
    publicado: item.publicado || '',
    userId: cleanUid(item.userId),
    creado: item.creado || '',
    actualizado: item.actualizado || ''
  };
}

/**
 * Normaliza cualquier noticia/campaña
 */
export function normalizarNoticiaD1(docRaw = {}) {
  const item = docRaw || {};
  const id = item.id || '';
  const toMap = toLangMap;

  const nowUtc = new Date().toISOString().slice(0, 19) + 'Z';
  const estadoTipo = String(item.estadoTipo || (item.activo === false ? 'finalizado' : 'activo')).toLowerCase();
  return {
    id,
    likes: Number(item.likes ?? 0),
    titulo: toMap(item.titulo, 'Campaña Activa', 'Active Campaign'),
    badge: toMap(item.badge, 'Noticia', 'Ad'),
    fecha: toMap(item.fecha, 'Reciente', 'Recent'),
    estado: toMap(item.estado, 'Activo', 'Active'),
    fechaInicio: (item.fechaInicio || '').replace(/-/g, '/'),
    fechaFin: (item.fechaFin || '').replace(/-/g, '/'),
    estadoTipo,
    pin: Boolean(item.pin ?? false),
    conversaciones: Number(item.conversaciones ?? 0),
    costoPorConv: item.costoPorConv || 'S/ 0,00',
    metricasTexto: toMap(item.metricasTexto, '', ''),
    flyerImg: item.flyerImg || '/imgwii/psicologa-sofia-consulta.webp',
    thumbImg: item.thumbImg || item.flyerImg || '/imgwii/psicologa-sofia-consulta.webp',
    galeria: (() => {
      let arr = item.galeria;
      if (typeof arr === 'string') { try { arr = JSON.parse(arr); } catch { arr = []; } }
      const seen = new Set();
      const out = [];
      for (const g of (Array.isArray(arr) ? arr : [])) {
        const src = String(typeof g === 'string' ? g : (g?.src || g?.url || '')).trim();
        if (!src || seen.has(src)) continue;
        seen.add(src);
        out.push({ src, alt: String(typeof g === 'object' ? (g?.alt || '') : '').trim() });
      }
      const fb = item.flyerImg || '/imgwii/psicologa-sofia-consulta.webp';
      if (!out.length && fb) out.push({ src: fb, alt: '' });
      return out;
    })(),
    descripcion: toMap(item.descripcion, '', ''),
    wsMsg: toMap(item.wsMsg, 'Hola Lic. Sofía, vi el noticia en su portal web y deseo coordinar una consulta.', 'Hello Lic. Sofia, I saw the ad on your website and would like to arrange a consultation.'),
    creado: item.creado || nowUtc,
    actualizado: item.actualizado || nowUtc,
    userId: cleanUid(item.userId)
  };
}

const toSortMs = (v) => (typeof v === 'number' ? v : (Date.parse(v) || Number(v) || 0));

export function ordenarNoticias(lista = []) {
  if (!Array.isArray(lista)) return [];
  return [...lista].sort((a, b) => {
    const pinA = Boolean(a.pin);
    const pinB = Boolean(b.pin);
    if (pinA !== pinB) return pinB ? 1 : -1;
    return toSortMs(b.actualizado || b.creado) - toSortMs(a.actualizado || a.creado);
  });
}

// Buffers en memoria para compilación / SSR
const esBlogPublicado = (b) => b && (b.estado ? b.estado === 'publicado' : b.activo !== false);
const esServicioPublicado = (s) => s && (s.estado ? s.estado === 'publicado' : s.activo !== false);
export const esNoticiaActiva = (a) => Boolean(a) && ['activo', 'vigente'].includes(String(a?.estadoTipo || (a?.activo === false ? 'finalizado' : 'activo')).toLowerCase());
let _datosBuildD1 = null;
let _serviciosBuildD1 = Array.isArray(serviciosSemilla) ? serviciosSemilla.map(s => normalizarServicioD1(s)) : [];
let _noticiasBuildD1 = Array.isArray(noticiasSemilla) ? ordenarNoticias(noticiasSemilla.map(a => normalizarNoticiaD1(a))) : [];
let _blogsBuildD1 = arrayizarBlogsLocal(blogsSemilla);

// =============================================================================
// 3. BOOTSTRAP UNIFICADO EDGE CACHE + D1 (/api/public/psicologiawii)
// =============================================================================
const SYNC_TTL_HOURS = 0.25; // 15 min en localStorage
let _bootstrapMem = null;
let _bootstrapPromise = null;

function getBootstrapUrl(forzar = false) {
  const qs = forzar ? '?fresh=1' : '';
  if (typeof window !== 'undefined') return `/api/public/psicologiawii${qs}`;
  const base = (import.meta.env?.CF_PAGES_URL || import.meta.env?.PUBLIC_SITE_URL || linkweb).replace(/\/+$/, '');
  return `${base}/api/public/psicologiawii${qs}`;
}

export function sincronizarBootstrapEnSegundoPlano() {
  if (typeof window === 'undefined') return;
  const run = () => { consultarBootstrapD1Fresco(false).catch(() => {}); };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 2500 });
  } else {
    setTimeout(run, 1200);
  }
}

export async function consultarBootstrapD1Fresco(forzar = false) {
  const isBrowser = typeof window !== 'undefined';
  const hasFreshFlag = isBrowser && Boolean(getls('wi_force_fresh_boot'));
  const freshReq = Boolean(forzar || hasFreshFlag);

  if (!freshReq && _bootstrapMem && !isBrowser) {
    return _bootstrapMem;
  }
  if (isBrowser && !freshReq && getls('wi_sync_bootstrap_ts') && _bootstrapMem) {
    return _bootstrapMem;
  }

  if (_bootstrapPromise && !freshReq) return _bootstrapPromise;

  const fetchBootConTimeout = async (ms) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      const res = await fetch(getBootstrapUrl(freshReq), {
        ...(isBrowser ? { cache: freshReq ? 'no-store' : 'no-cache' } : {}),
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) return null;
      const json = await res.json().catch(() => null);
      return json?.ok ? json : null;
    } finally {
      clearTimeout(timer);
    }
  };

  _bootstrapPromise = (async () => {
    try {
      let data = await fetchBootConTimeout(isBrowser ? 4500 : 7000).catch(() => null);
      if (!data && !isBrowser) {
        data = await fetchBootConTimeout(7000).catch(() => null);
      }
      if (!data?.ok) return null;
      _bootstrapMem = data;

      if (data.negocio && typeof data.negocio === 'object') {
        _datosBuildD1 = data.negocio;
      }
      if (Array.isArray(data.servicios) && data.servicios.length > 0) {
        _serviciosBuildD1 = data.servicios
          .map(d => normalizarServicioD1(d))
          .filter(esServicioPublicado)
          .sort((a, b) => (a.orden || 999) - (b.orden || 999));
      }
      if (Array.isArray(data.noticias) && data.noticias.length > 0) {
        _noticiasBuildD1 = ordenarNoticias(data.noticias.map(d => normalizarNoticiaD1(d)));
      }
      if (Array.isArray(data.blogs)) {
        _blogsBuildD1 = data.blogs.filter(esBlogPublicado);
      }

      if (isBrowser) {
        try {
          removels('wi_force_fresh_boot');
          savels('wi_sync_bootstrap_ts', 1, SYNC_TTL_HOURS);
          if (data.negocio && typeof data.negocio === 'object') {
            const negNorm = normalizarConfig(data.negocio);
            savels(STORAGE_KEY_NEGOCIO, negNorm, 24);
            window.dispatchEvent(new CustomEvent('wi:negocio-actualizado', { detail: negNorm }));
          }
          if (Array.isArray(data.servicios) && data.servicios.length > 0) {
            savels(STORAGE_KEY_PRODUCTOS, _serviciosBuildD1, 24);
            savels('wi_sync_servicios_ts', 1, SYNC_TTL_HOURS);
            window.dispatchEvent(new CustomEvent('wi:servicios-actualizado', { detail: _serviciosBuildD1 }));
          }
          if (Array.isArray(data.noticias) && data.noticias.length > 0) {
            savels(STORAGE_KEY_NOTICIAS, _noticiasBuildD1, 24);
            savels('wi_sync_noticias_ts', 1, SYNC_TTL_HOURS);
            window.dispatchEvent(new CustomEvent('wi:noticias-actualizado', { detail: _noticiasBuildD1 }));
          }
          if (Array.isArray(data.blogs) && data.blogs.length > 0) {
            savels(STORAGE_KEY_BLOGS, _blogsBuildD1, 24);
            savels('wi_sync_blogs_ts', 1, SYNC_TTL_HOURS);
            window.dispatchEvent(new CustomEvent('wi:blogs-actualizado', { detail: _blogsBuildD1 }));
          }
          if (Array.isArray(data.galeria) && data.galeria.length > 0) {
            savels('wi_galeria_media', data.galeria, 24);
            window.dispatchEvent(new CustomEvent('wi:galeria:actualizada', { detail: data.galeria }));
          }
        } catch {}
      }
      return data;
    } catch {
      return null;
    } finally {
      _bootstrapPromise = null;
    }
  })();

  return _bootstrapPromise;
}

if (typeof window === 'undefined') {
  await consultarBootstrapD1Fresco(true);
}

export function obtenerDatosNegocio() {
  if (typeof window !== 'undefined') {
    try {
      const local = localStorage.getItem(STORAGE_KEY_NEGOCIO);
      if (local) {
        const parsed = JSON.parse(local);
        const data = parsed?.value || parsed;
        if (data && typeof data === 'object') return normalizarConfig(data);
      }
    } catch (e) {}
  }
  if (_datosBuildD1) {
    return normalizarConfig(_datosBuildD1);
  }
  return normalizarConfig(negocioSemilla);
}

export const obtenerNegocioLocal = obtenerDatosNegocio;

/**
 * Consulta servicios desde D1 + Edge Cache (/api/public/psicologiawii) -> LocalStorage -> Semilla
 */
export async function consultarServiciosD1(forzar = false) {
  if (typeof window !== 'undefined' && !forzar && !getls('wi_force_fresh_boot') && getls('wi_sync_servicios_ts')) {
    const local = getls(STORAGE_KEY_PRODUCTOS);
    const lista = arrayizarBlogsLocal(local);
    if (lista && lista.length > 0) return lista.filter(esServicioPublicado);
  }

  const boot = await consultarBootstrapD1Fresco(forzar);
  if (boot?.servicios?.length) {
    return _serviciosBuildD1;
  }

  if (typeof window !== 'undefined') {
    const lista = arrayizarBlogsLocal(getls(STORAGE_KEY_PRODUCTOS));
    if (lista && lista.length > 0) return lista.filter(esServicioPublicado);
  }

  return _serviciosBuildD1;
}

/**
 * Consulta noticias desde D1 + Edge Cache -> LocalStorage -> Semillas
 */
export async function consultarNoticiasD1(forzar = false) {
  const semillasNormalizadas = Array.isArray(noticiasSemilla)
    ? ordenarNoticias(noticiasSemilla.map(a => normalizarNoticiaD1(a)))
    : [];

  if (typeof window !== 'undefined' && !forzar && getls('wi_sync_noticias_ts')) {
    const local = getls(STORAGE_KEY_NOTICIAS);
    if (Array.isArray(local) && local.length > 0) return ordenarNoticias(local);
  }

  const boot = await consultarBootstrapD1Fresco(forzar);
  if (boot?.noticias?.length) {
    return _noticiasBuildD1;
  }

  if (typeof window !== 'undefined') {
    const local = getls(STORAGE_KEY_NOTICIAS);
    if (Array.isArray(local) && local.length > 0) return ordenarNoticias(local);
  }

  return _noticiasBuildD1.length ? _noticiasBuildD1 : semillasNormalizadas;
}

/**
 * Consulta blogs desde D1 + Edge Cache -> LocalStorage -> Semillas
 */
export async function consultarBlogsD1(forzar = false) {
  if (typeof window !== 'undefined' && !forzar && getls('wi_sync_blogs_ts')) {
    const lista = arrayizarBlogsLocal(getls(STORAGE_KEY_BLOGS));
    if (lista && lista.length > 0) return lista.filter(esBlogPublicado);
  }

  const boot = await consultarBootstrapD1Fresco(forzar);
  if (boot?.blogs?.length) {
    return _blogsBuildD1;
  }

  if (typeof window !== 'undefined') {
    const lista = arrayizarBlogsLocal(getls(STORAGE_KEY_BLOGS));
    if (lista && lista.length > 0) return lista.filter(esBlogPublicado);
  }

  return _blogsBuildD1;
}

export const datosNegocio = {
  get raw() { return obtenerDatosNegocio(); },
  get identidad() { return this.raw.identidad || {}; },
  get nombre() {
    const n = this.raw.identidad?.nombre;
    return typeof n === 'object' && n !== null ? (n.es || '') : (n || 'Consultorio Psicológico América');
  },
  get nombreCorto() {
    const nc = this.raw.identidad?.nombreCorto;
    return typeof nc === 'object' && nc !== null ? (nc.es || '') : (nc || 'Psicología América');
  },
  get razonSocial() { return this.nombre; },
  get especialista() { return this.raw.identidad?.especialista || 'Lic. Sofia Reynaga Pachas'; },
  get colegiaturaCodigo() {
    const col = this.raw.identidad?.colegiatura || '49425';
    return String(col).replace(/[^0-9]/g, '') || '49425';
  },
  get colegiaturaNumero() { return this.colegiaturaCodigo; },
  get colegiatura() { return this.colegiaturaCodigo; },
  get registroColegio() { return `C.Ps.P. N° ${this.colegiaturaCodigo} · Colegiada y Habilitada`; },
  get titulo() {
    const t = this.raw.identidad?.titulo;
    return typeof t === 'object' && t !== null ? (t.es || '') : (t || 'Licenciada en Psicología');
  },
  get grado() {
    const g = this.raw.identidad?.grado;
    return typeof g === 'object' && g !== null ? (g.es || '') : (g || 'Maestrista en Psicología Clínica');
  },
  get enfoques() {
    const e = this.raw.identidad?.enfoques;
    return typeof e === 'object' && e !== null ? (e.es || '') : (e || '');
  },
  getTitulo(idioma = 'es') {
    const t = this.raw.identidad?.titulo;
    return typeof t === 'object' && t !== null ? (t[idioma] || t.es || '') : (t || 'Licenciada en Psicología');
  },
  getGrado(idioma = 'es') {
    const g = this.raw.identidad?.grado;
    return typeof g === 'object' && g !== null ? (g[idioma] || g.es || '') : (g || 'Maestrista en Psicología Clínica');
  },
  getEnfoques(idioma = 'es') {
    const e = this.raw.identidad?.enfoques;
    return typeof e === 'object' && e !== null ? (e[idioma] || e.es || '') : (e || '');
  },
  get bio() { return typeof this.raw.identidad?.bio === 'object' ? (this.raw.identidad?.bio?.es || '') : (this.raw.identidad?.bio || ''); },
  get logo() { return this.raw.identidad?.logo || '/imgwii/logo.webp'; },
  get logoCircle() { return this.logo; },
  get logoFull() { return this.raw.identidad?.logoFull || '/imgwii/logo_full.webp'; },
  get fotoEspecialista() { return this.raw.identidad?.imagenSede || '/imgwii/hero/psicologa-sofia-reynaga.webp'; },
  get imagenSede() { return this.fotoEspecialista; },
  get experienciaAnos() { return this.raw.metricas?.years || '6+'; },
  get moneda() { return this.raw.moneda || 'PEN'; },
  get celular() { return this.raw.contacto?.celular || this.raw.contacto?.telefono || '+51 960 332 958'; },
  get celularSecundario() { return this.raw.contacto?.celularSecundario || '+51 960 332 958'; },
  get telefono() { return this.celular; },
  get telefonoMostrado() { return this.celular; },
  get telefonoFijo() { return this.raw.contacto?.telefonoFijo || ''; },
  get telefonoLimpio() { return this.raw.contacto?.telefonoLimpio || '960332958'; },
  get telefonoRaw() { return this.telefonoLimpio; },
  get whatsapp() { return this.raw.contacto?.whatsapp || '51960332958'; },
  get whatsappLimpio() { return this.raw.contacto?.whatsappLimpio || '51960332958'; },
  get whatsappNumero() { return this.whatsappLimpio; },
  get whatsappMensaje() { return typeof this.raw.contacto?.whatsappMensaje === 'object' ? (this.raw.contacto?.whatsappMensaje?.es || '') : (this.raw.contacto?.whatsappMensaje || ''); },
  get whatsappMensajeEn() {
    const m = this.raw.contacto?.whatsappMensaje;
    return typeof m === 'object' && m !== null ? (m.en || '') : (this.raw.contacto?.whatsappMensajeEn || this.whatsappMensaje);
  },
  getWhatsappMensaje(idioma = 'es') {
    const m = this.raw.contacto?.whatsappMensaje;
    if (typeof m === 'object' && m !== null) return m[idioma] || m.es || '';
    return idioma !== 'es' && this.whatsappMensajeEn ? this.whatsappMensajeEn : this.whatsappMensaje;
  },
  get email() { return this.raw.contacto?.email || this.raw.contacto?.correo || 'reynaga.psychologist@gmail.com'; },
  get correo() { return this.email; },
  get correoPacientes() { return this.raw.contacto?.correoPacientes || this.raw.contacto?.emailPacientes || ''; },
  get emailPacientes() { return this.correoPacientes; },
  get emailAtencion() { return this.correoPacientes || this.email; },
  get celularPersonal() { return this.raw.contacto?.celularPersonal || ''; },
  get celularPersonalLimpio() { return String(this.celularPersonal).replace(/\D/g, ''); },
  get direccionSede() { return this.raw.ubicacion?.direccion || ''; },
  get distritoSede() { return this.raw.ubicacion?.distrito || 'Villa El Salvador'; },
  get ciudad() { return this.raw.ubicacion?.ciudad || 'Lima'; },
  get pais() { return this.raw.ubicacion?.pais || 'PE'; },
  get mapsUrl() { return this.raw.ubicacion?.mapsUrl || ''; },
  get coordenadas() { return this.raw.ubicacion?.coordenadas || { lat: -12.2084, lng: -76.9387 }; },
  get horario() { return typeof this.raw.contacto?.horario === 'object' ? (this.raw.contacto?.horario?.es || '') : (this.raw.contacto?.horario || ''); },
  get horarioEn() { return typeof this.raw.contacto?.horario === 'object' ? (this.raw.contacto?.horario?.en || '') : ''; },
  get horarios() { return this.raw.horarios || { semana: { abre: '08:00', cierra: '20:00' }, sabado: { abre: '08:00', cierra: '20:00' } }; },
  getHorario(idioma = 'es') {
    const h = this.raw.contacto?.horario;
    if (typeof h === 'object' && h !== null) return h[idioma] || h.es || '';
    return idioma !== 'es' && this.horarioEn ? this.horarioEn : this.horario;
  },
  get metricas() { return this.raw.metricas || { years: '6+', pacientes: '+450', confidencialidad: '100%', satisfaccion: '98%' }; },
  get hero() { return this.raw.hero || {}; },
  get imgHero() {
    const rawImg = this.raw.hero?.imgHero || '/imgwii/hero.webp';
    if (typeof rawImg === 'string' && (rawImg.includes('Psychologist_listening_in_therapy') || rawImg.includes('psicologa-terapia') || rawImg.includes('psicologa-sofia-reynaga'))) {
      return '/imgwii/hero.webp';
    }
    return rawImg;
  },
  get redes() { return this.raw.redes || {}; },
  get sedes() { return this.raw.sedes || []; },
  get distritos() { return this.sedes; },
  get productos() { return _serviciosBuildD1; },
  get servicios() { return _serviciosBuildD1.filter(s => s.tipo === 'psicologia'); },
  get talleres() { return _serviciosBuildD1.filter(s => s.tipo === 'taller'); },
  get noticias() { return ordenarNoticias(_noticiasBuildD1); },
  get noticiasActivas() { return ordenarNoticias(_noticiasBuildD1.filter(esNoticiaActiva)); },
  get blogs() { return _blogsBuildD1; },
  get blogsActivos() { return _blogsBuildD1.filter(esBlogPublicado); },
  get seo() { return this.raw.seo || null; },
  get serviciosAjustes() { return this.raw.serviciosAjustes || negocioSemilla.serviciosAjustes; },
  get linkweb() {
    return this.raw.linkweb || (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : linkweb.replace(/\/+$/, ''));
  },
  get creado() { return this.raw.creado || null; },
  get actualizado() { return this.raw.actualizado || null; },
  get mediosPago() { return MEDIOS_PAGO_BASE; }
};

export default datosNegocio;
