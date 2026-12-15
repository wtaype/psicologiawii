// src/core/seo.js
// 🎯 Fachada Canónica de Metadatos SEO Clínico y Schema.org JSON-LD (100% Automática, 0 dominios fijos)

import { linkweb } from '@wii';
import { datosNegocio } from '@/negocio.js';
import {
  LISTA_IDIOMAS,
  DEFAULT_LANG,
  limpiarPrefijoIdioma,
  resolverRutaIdioma,
  getIdiomaMeta,
  buildRuta,
  getCoreLang,
  getFeatureLang
} from '@idioma';
const faqLocales = import.meta.glob('@feature/inicio/secciones/09-faq/idioma/*.json', { eager: true, import: 'default' });

const getOriginBase = () => (
  typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : (datosNegocio.linkweb || linkweb)
).replace(/\/+$/, '');

export const SEO_IMAGEN = {
  get url() {
    const raw = datosNegocio.seo?.imagen;
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    if (raw && typeof raw === 'object' && raw.url) return raw.url;
    return datosNegocio.fotoEspecialista || '/imgwii/psicologa-sofia-reynaga.webp';
  },
  get width() {
    const raw = datosNegocio.seo?.imagen;
    return (typeof raw === 'object' && raw?.width) || 1200;
  },
  get height() {
    const raw = datosNegocio.seo?.imagen;
    return (typeof raw === 'object' && raw?.height) || 630;
  },
  get type() {
    const u = this.url;
    return u.endsWith('.webp') ? 'image/webp' : (u.endsWith('.png') ? 'image/png' : 'image/jpeg');
  },
  get alt() {
    const raw = datosNegocio.seo?.imagen;
    const v = (typeof raw === 'object' && raw?.alt) ? raw.alt : (datosNegocio.seo?.imagenAlt || datosNegocio.nombre);
    return (typeof v === 'object' && v !== null) ? (v.es || v.en || Object.values(v)[0] || datosNegocio.nombre) : String(v || datosNegocio.nombre);
  },
  get caption() {
    const raw = datosNegocio.seo?.imagen;
    const v = (typeof raw === 'object' && raw?.caption) ? raw.caption : (datosNegocio.seo?.imagenCaption || datosNegocio.bio);
    return (typeof v === 'object' && v !== null) ? (v.es || v.en || Object.values(v)[0] || '') : String(v || '');
  }
};

export function resolverImagenUrl(imgUrl, urlBase = '') {
  const base = (urlBase || getOriginBase()).replace(/\/+$/, '');
  const url = (imgUrl || SEO_IMAGEN.url || '/imgwii/psicologa-sofia-reynaga.webp').trim();
  if (/^https?:\/\//i.test(url)) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

export const SEO_INICIO = {
  get es() {
    const s = datosNegocio.seo || {};
    return {
      title: s.titulo?.es || datosNegocio.nombre,
      description: s.descripcion?.es || datosNegocio.bio,
      path: '/',
      keywords: Array.isArray(s.keywords?.es) ? s.keywords.es : [],
      audience: s.audiencia?.es || [],
      intent: s.intencion?.es || ''
    };
  },
  get en() {
    const s = datosNegocio.seo || {};
    return {
      title: s.titulo?.en || datosNegocio.nombreCorto,
      description: s.descripcion?.en || datosNegocio.bio,
      path: '/en',
      keywords: Array.isArray(s.keywords?.en) ? s.keywords.en : [],
      audience: s.audiencia?.en || [],
      intent: s.intencion?.en || ''
    };
  }
};

export const seo = { inicio: SEO_INICIO };

export function getMeta(ruta = '/', idioma = DEFAULT_LANG) {
  const rutaLimpia = limpiarPrefijoIdioma(ruta).replace(/^\/+|\/+$/g, '');
  const clave = !rutaLimpia ? 'inicio' : rutaLimpia;
  const baseInicio = seo.inicio[idioma] || seo.inicio[DEFAULT_LANG];
  const coreRuta = getCoreLang(idioma)?.rutas_seo?.[clave];
  const data = seo[clave]?.[idioma] || (coreRuta ? {
    title: `${coreRuta.titulo} | Consultorio América Perú`,
    description: coreRuta.desc || baseInicio.description,
    keywords: coreRuta.keywords || baseInicio.keywords
  } : baseInicio);

  const urlBase = getOriginBase();
  const canonical = `${urlBase}${ruta}`;
  const title = data.title || datosNegocio.nombre;
  const description = data.description || datosNegocio.bio;
  const keywords = Array.isArray(data.keywords)
    ? data.keywords.join(', ')
    : (typeof data.keywords === 'string' && data.keywords ? data.keywords : (Array.isArray(baseInicio.keywords) ? baseInicio.keywords.join(', ') : ''));
  const imgCanonical = resolverImagenUrl(SEO_IMAGEN.url, urlBase);

  const rawAlt = (typeof datosNegocio.seo?.imagen === 'object' && datosNegocio.seo?.imagen?.alt)
    ? datosNegocio.seo.imagen.alt
    : (datosNegocio.seo?.imagenAlt || SEO_IMAGEN.alt);
  const ogImageAlt = (typeof rawAlt === 'object' && rawAlt !== null)
    ? (rawAlt[idioma] || rawAlt[DEFAULT_LANG] || Object.values(rawAlt)[0] || datosNegocio.nombre)
    : String(rawAlt || datosNegocio.nombre);

  const idiomaMeta = getIdiomaMeta(idioma);
  const otroIdioma = LISTA_IDIOMAS.find((x) => x.code !== idioma) || idiomaMeta;
  const alternates = LISTA_IDIOMAS.map((item) => ({
    code: item.code,
    hreflang: item.code,
    ogLocale: item.ogLocale,
    href: `${urlBase}${resolverRutaIdioma(ruta, item.code)}`
  }));
  const hreflangMap = Object.fromEntries(alternates.map((a) => [a.code, a.href]));
  hreflangMap.default = hreflangMap[DEFAULT_LANG] || canonical;

  return {
    title,
    description,
    keywords,
    canonical,
    ogTitle: title,
    ogDescription: description,
    ogImage: imgCanonical,
    ogImageWidth: SEO_IMAGEN.width,
    ogImageHeight: SEO_IMAGEN.height,
    ogImageType: SEO_IMAGEN.type,
    ogImageAlt,
    ogUrl: canonical,
    twitterCard: 'summary_large_image',
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: imgCanonical,
    idioma,
    alternateHref: `${urlBase}${resolverRutaIdioma(ruta, otroIdioma.code)}`,
    alternateLang: otroIdioma.code,
    ogType: 'website',
    siteName: datosNegocio.nombre,
    telefono: datosNegocio.telefonoMostrado,
    locale: idiomaMeta.ogLocale,
    localeAlternate: otroIdioma.ogLocale,
    alternates,
    hreflang: hreflangMap
  };
}

export function getJsonLd(ruta = '/', idioma = DEFAULT_LANG, override = {}) {
  const urlBase = getOriginBase();
  const idiomaMeta = getIdiomaMeta(idioma);
  const esHome = ruta === '/' || ruta === buildRuta('/', idioma);
  const metaActual = getMeta(ruta, idioma);
  const canonical = `${urlBase}${ruta}`;
  const title = override?.title || metaActual.title || datosNegocio.nombre;
  const description = override?.description || metaActual.description || datosNegocio.bio;
  const schemaData = datosNegocio.seo?.schema || {};

  const catalogItems = [
    ...(Array.isArray(datosNegocio.servicios) ? datosNegocio.servicios : []),
    ...(Array.isArray(datosNegocio.talleres) ? datosNegocio.talleres : [])
  ];
  const preciosServicios = catalogItems.map((s) => Number(s.precioPEN ?? s.precio ?? 0)).filter((p) => !isNaN(p) && p > 0);
  const minPrecio = preciosServicios.length > 0 ? Math.min(...preciosServicios) : 50;
  const maxPrecio = preciosServicios.length > 0 ? Math.max(...preciosServicios) : 100;
  const computedRange = `S/ ${minPrecio} - S/ ${maxPrecio}`;
  const storedRange = String(schemaData.rangoPrecios || datosNegocio.seo?.rangoPrecios || '').trim();
  const priceRange = preciosServicios.length > 0
    ? computedRange
    : (storedRange && storedRange !== 'S/ 55 - S/ 230' ? storedRange : computedRange);

  const horasSemana = datosNegocio.horarios?.semana || { abre: '08:00', cierra: '20:00' };
  const horasSabado = datosNegocio.horarios?.sabado || { abre: '08:00', cierra: '20:00' };
  const clinicDesc = schemaData.descripcionCorta?.[idioma] || datosNegocio.bio || description;
  const sameAs = [...new Set(
    Object.entries(datosNegocio.redes || {})
      .filter(([k, u]) => k !== 'whatsapp' && k !== 'canalWhatsapp' && typeof u === 'string' && /^https?:\/\//i.test(u) && !/wa\.me|whatsapp\.com/i.test(u))
      .map(([, u]) => u.trim().replace(/\/+$/, ''))
  )];

  const homeServiceNodes = esHome ? catalogItems.map((s) => {
    const pick = (v) => (typeof v === 'object' && v !== null ? (v[idioma] || v.es || '') : (v || ''));
    const servNom = pick(s.nombre) || s.nombreEn || '';
    const servDesc = pick(s.descripcion) || s.descripcionEn || '';
    const slugItem = String(s.slug || s.id || '').trim();
    const urlItem = slugItem ? `${urlBase}${buildRuta(`/${slugItem}`, idioma)}` : `${urlBase}/#servicios`;
    const precioNum = Number(s.precioPEN ?? 85);
    const esTaller = s.tipo === 'taller';
    return {
      '@type': esTaller ? 'Course' : 'Service',
      '@id': `${urlBase}/#servicio-${slugItem}`,
      name: servNom,
      description: servDesc,
      url: urlItem,
      image: resolverImagenUrl(s.imagen || SEO_IMAGEN.url, urlBase),
      provider: { '@id': `${urlBase}/#clinic` },
      ...(esTaller ? {} : { serviceType: pick(s.enfoque) || servNom }),
      offers: {
        '@type': 'Offer',
        url: urlItem,
        priceCurrency: datosNegocio.moneda || 'PEN',
        price: isNaN(precioNum) ? '0.00' : precioNum.toFixed(2),
        priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
        availability: 'https://schema.org/InStock',
        seller: { '@id': `${urlBase}/#clinic` }
      }
    };
  }) : [];

  const faqLocale = getFeatureLang(faqLocales, idioma);
  const faqItems = esHome && Array.isArray(faqLocale?.faqs) ? faqLocale.faqs : [];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: title,
        description,
        inLanguage: idiomaMeta.htmlLang,
        isPartOf: { '@type': 'WebSite', '@id': `${urlBase}/#website`, url: urlBase, name: datosNegocio.nombre },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          '@id': `${urlBase}/#primaryimage`,
          url: resolverImagenUrl(SEO_IMAGEN.url, urlBase),
          contentUrl: resolverImagenUrl(SEO_IMAGEN.url, urlBase),
          width: SEO_IMAGEN.width,
          height: SEO_IMAGEN.height,
          caption: SEO_IMAGEN.caption || datosNegocio.nombre
        }
      },
      {
        '@type': 'Person',
        '@id': `${urlBase}/#psychologist`,
        name: /^lic\.\s*sofia\s+reynaga\s+pachas$/i.test(datosNegocio.especialista || '')
          ? 'Lic. Sofía Reynaga Pachas'
          : datosNegocio.especialista,
        jobTitle: datosNegocio.getTitulo(idioma),
        description: clinicDesc,
        image: resolverImagenUrl(SEO_IMAGEN.url, urlBase),
        url: `${urlBase}${buildRuta('/acerca', idioma)}`,
        identifier: `C.Ps.P. ${datosNegocio.colegiaturaCodigo}`,
        alumniOf: { '@type': 'CollegeOrUniversity', name: 'Universidade de São Paulo (USP)' },
        worksFor: { '@id': `${urlBase}/#clinic` }
      },
      {
        '@type': schemaData.tipo || ['MedicalBusiness', 'MedicalClinic'],
        '@id': `${urlBase}/#clinic`,
        name: datosNegocio.nombre,
        alternateName: idioma === 'en'
          ? ['Consultorio América Perú', 'America Psychological Clinic', 'Consultorio Psicológico América']
          : ['Consultorio América Perú', 'Consultorio Psicológico América'],
        description: clinicDesc,
        url: urlBase,
        telephone: datosNegocio.telefonoMostrado,
        image: resolverImagenUrl(SEO_IMAGEN.url, urlBase),
        logo: {
          '@type': 'ImageObject',
          url: resolverImagenUrl(datosNegocio.logo || '/imgwii/logo.webp', urlBase)
        },
        founder: { '@id': `${urlBase}/#psychologist` },
        priceRange,
        paymentAccepted: (datosNegocio.mediosPago || []).map((m) => m.nombre),
        currenciesAccepted: datosNegocio.moneda || 'PEN',
        medicalSpecialty: schemaData.especialidades || ['Psychology', 'Psychotherapy'],
        availableLanguage: LISTA_IDIOMAS.map((x) => x.nombre),
        sameAs,
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: datosNegocio.telefonoMostrado,
          contactType: 'reservations',
          url: `${urlBase}${buildRuta('/agendar', idioma)}`,
          availableLanguage: LISTA_IDIOMAS.map((x) => x.nombre)
        },
        address: {
          '@type': 'PostalAddress',
          streetAddress: datosNegocio.direccionSede,
          addressLocality: datosNegocio.distritoSede,
          addressRegion: datosNegocio.ciudad,
          postalCode: '15834',
          addressCountry: datosNegocio.pais
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: datosNegocio.coordenadas.lat,
          longitude: datosNegocio.coordenadas.lng
        },
        openingHoursSpecification: [
          { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: horasSemana.abre, closes: horasSemana.cierra },
          { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Saturday'], opens: horasSabado.abre, closes: horasSabado.cierra }
        ],
        areaServed: datosNegocio.sedes.map((s) => ({
          '@type': 'AdministrativeArea',
          name: typeof s.distrito === 'string' ? s.distrito : (s.nombre?.[idioma] || s.nombre?.es || 'Lima')
        })),
        ...(homeServiceNodes.length > 0 ? {
          hasOfferCatalog: {
            '@type': 'OfferCatalog',
            name: idioma === 'en' ? 'Clinical Psychology Services & Workshops' : 'Servicios Clínicos y Talleres Psicológicos',
            itemListElement: homeServiceNodes.map((n) => ({ '@id': n['@id'] }))
          }
        } : {})
      },
      ...homeServiceNodes,
      ...(faqItems.length > 0 ? [{
        '@type': 'FAQPage',
        '@id': `${canonical}#faqpage`,
        mainEntity: faqItems.map((f) => ({
          '@type': 'Question',
          name: f.pregunta,
          acceptedAnswer: { '@type': 'Answer', text: f.respuesta }
        }))
      }] : [])
    ]
  };
}

export function buildServicioSeo(srvRaw = {}, idioma = DEFAULT_LANG) {
  const lang = String(idioma || DEFAULT_LANG).toLowerCase();
  const urlBase = getOriginBase();
  const srv = srvRaw || {};
  const slug = String(srv.slug || srv.id || '').trim();
  const rutaSrv = buildRuta(`/${slug}`, lang);
  const canonical = `${urlBase}${rutaSrv}`;

  const seoMap = srv.seo?.[lang] || srv.seo?.es || {};
  const titulo = seoMap.titulo || srv.tituloLargo || srv.nombre || datosNegocio.nombre;
  const descripcion = seoMap.descripcion || srv.descripcion || datosNegocio.bio;
  const keywords = seoMap.keywords || '';

  const imgList = [...new Set([
    resolverImagenUrl(srv.imagen, urlBase),
    ...(Array.isArray(srv.galeria) ? srv.galeria.map((g) => resolverImagenUrl(g?.src, urlBase)) : [])
  ].filter(Boolean))];
  const ogImage = imgList[0] || resolverImagenUrl(SEO_IMAGEN.url, urlBase);

  const esTaller = srv.tipo === 'taller';
  const mainNode = {
    '@type': esTaller ? 'Course' : ['Service', 'MedicalTherapy'],
    '@id': `${canonical}#service`,
    name: titulo,
    description: descripcion,
    url: canonical,
    image: imgList,
    provider: { '@id': `${urlBase}/#clinic` },
    ...(esTaller
      ? {
          hasCourseInstance: {
            '@type': 'CourseInstance',
            courseMode: ['onsite', 'online'],
            instructor: { '@id': `${urlBase}/#psychologist` }
          }
        }
      : {
          serviceType: srv.enfoque || srv.nombre || 'Psychological Therapy',
          performer: { '@id': `${urlBase}/#psychologist` },
          areaServed: [
            { '@type': 'City', name: 'Lima' },
            { '@type': 'Country', name: 'Peru' }
          ]
        }),
    offers: {
      '@type': 'Offer',
      url: canonical,
      priceCurrency: 'PEN',
      price: Number(srv.precioPEN ?? 85).toFixed(2),
      priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
      availability: 'https://schema.org/InStock',
      seller: { '@id': `${urlBase}/#clinic` }
    }
  };

  if (Number(srv.rating) > 0 && Number(srv.resenasQ) > 0) {
    mainNode.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: String(srv.rating),
      reviewCount: String(srv.resenasQ),
      bestRating: '5',
      worstRating: '1'
    };
  }

  const graph = [
    mainNode,
    {
      '@type': 'BreadcrumbList',
      '@id': `${canonical}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: lang === 'en' ? 'Home' : 'Inicio', item: `${urlBase}${buildRuta('/', lang)}` },
        { '@type': 'ListItem', position: 2, name: srv.nombre || titulo, item: canonical }
      ]
    }
  ];

  if (Array.isArray(srv.faqs) && srv.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonical}#faqpage`,
      mainEntity: srv.faqs
        .filter((f) => f?.q && f?.a)
        .map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a }
        }))
    });
  }

  const tituloLimpio = String(titulo || datosNegocio.nombre || 'Consultorio América Perú').trim();
  const tieneMarca = /consultorio|am[eé]rica/i.test(tituloLimpio);

  return {
    title: tieneMarca ? tituloLimpio : `${tituloLimpio} | Consultorio América Perú`,
    description: descripcion,
    keywords,
    ogImage,
    jsonLd: { '@context': 'https://schema.org', '@graph': graph }
  };
}

export default { seo, SEO_IMAGEN, SEO_INICIO, getMeta, getJsonLd, buildServicioSeo };
