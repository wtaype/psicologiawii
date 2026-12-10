// src/core/seo.js
// 🎯 Fachada Canónica de Metadatos SEO Clínico y Schema.org JSON-LD (100% Automática, 0 dominios fijos)

import { linkweb } from '@wii';
import { datosNegocio } from '@/negocio.js';
import { resolverRutaIdioma } from '@idioma';
import faqEs from '@feature/inicio/secciones/09-faq/idioma/es.json';
import faqEn from '@feature/inicio/secciones/09-faq/idioma/en.json';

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

export function getMeta(ruta = '/', idioma = 'es') {
  const clave = ruta === '/' || ruta === '/en' ? 'inicio' : ruta.replace(/^\/(en\/)?/, '');
  const data = seo[clave] ? seo[clave][idioma] : seo.inicio[idioma];
  const urlBase = getOriginBase();
  const canonical = `${urlBase}${ruta}`;
  const title = data.title || datosNegocio.nombre;
  const description = data.description || datosNegocio.bio;
  const keywords = Array.isArray(data.keywords) && data.keywords.length > 0 ? data.keywords.join(', ') : '';
  const imgCanonical = resolverImagenUrl(SEO_IMAGEN.url, urlBase);

  const rawAlt = (typeof datosNegocio.seo?.imagen === 'object' && datosNegocio.seo?.imagen?.alt)
    ? datosNegocio.seo.imagen.alt
    : (datosNegocio.seo?.imagenAlt || SEO_IMAGEN.alt);
  const ogImageAlt = (typeof rawAlt === 'object' && rawAlt !== null)
    ? (rawAlt[idioma] || rawAlt.es || rawAlt.en || datosNegocio.nombre)
    : String(rawAlt || datosNegocio.nombre);

  const rutaEs = resolverRutaIdioma(ruta, 'es');
  const rutaEn = resolverRutaIdioma(ruta, 'en');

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
    alternateHref: idioma === 'es' ? `${urlBase}${rutaEn}` : `${urlBase}${rutaEs}`,
    alternateLang: idioma === 'es' ? 'en' : 'es',
    ogType: 'website',
    siteName: datosNegocio.nombre,
    telefono: datosNegocio.telefonoMostrado,
    locale: idioma === 'es' ? 'es_PE' : 'en_US',
    localeAlternate: idioma === 'es' ? 'en_US' : 'es_PE',
    hreflang: {
      es: `${urlBase}${rutaEs}`,
      en: `${urlBase}${rutaEn}`,
      default: `${urlBase}${rutaEs}`
    }
  };
}

export function getJsonLd(ruta = '/', idioma = 'es') {
  const urlBase = getOriginBase();
  const isEn = idioma === 'en';
  const esHome = ruta === '/' || ruta === '/en';
  const canonical = `${urlBase}${ruta}`;
  const data = seo.inicio[idioma] || SEO_INICIO.es;
  const title = data.title || datosNegocio.nombre;
  const description = data.description || datosNegocio.bio;
  const schemaData = datosNegocio.seo?.schema || {};

  const preciosServicios = (datosNegocio.servicios || []).map((s) => Number(s.precioPEN ?? s.precio ?? 0)).filter((p) => !isNaN(p) && p > 0);
  const minPrecio = preciosServicios.length > 0 ? Math.min(...preciosServicios) : 85;
  const maxPrecio = preciosServicios.length > 0 ? Math.max(...preciosServicios) : 600;
  const priceRange = schemaData.rangoPrecios || `S/ ${minPrecio} - S/ ${maxPrecio}`;

  const horasSemana = datosNegocio.horarios?.semana || { abre: '08:00', cierra: '20:00' };
  const horasSabado = datosNegocio.horarios?.sabado || { abre: '08:00', cierra: '20:00' };
  const clinicDesc = schemaData.descripcionCorta?.[idioma] || datosNegocio.bio || description;
  const sameAs = Object.values(datosNegocio.redes || {}).filter((u) => typeof u === 'string' && u.startsWith('http'));

  const faqLocale = isEn ? faqEn : faqEs;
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
        inLanguage: isEn ? 'en-US' : 'es-PE',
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
        name: datosNegocio.especialista,
        jobTitle: datosNegocio.getTitulo(idioma),
        description: clinicDesc,
        image: resolverImagenUrl(SEO_IMAGEN.url, urlBase),
        url: `${urlBase}${isEn ? '/en/acerca' : '/acerca'}`,
        identifier: `C.Ps.P. ${datosNegocio.colegiaturaCodigo}`,
        alumniOf: { '@type': 'CollegeOrUniversity', name: 'Universidade de São Paulo (USP)' },
        worksFor: { '@id': `${urlBase}/#clinic` }
      },
      {
        '@type': schemaData.tipo || ['MedicalBusiness', 'MedicalClinic'],
        '@id': `${urlBase}/#clinic`,
        name: datosNegocio.nombre,
        description: clinicDesc,
        url: urlBase,
        telephone: datosNegocio.telefonoMostrado,
        image: resolverImagenUrl(SEO_IMAGEN.url, urlBase),
        founder: { '@id': `${urlBase}/#psychologist` },
        priceRange,
        paymentAccepted: (datosNegocio.mediosPago || []).map((m) => m.nombre),
        currenciesAccepted: datosNegocio.moneda || 'PEN',
        medicalSpecialty: schemaData.especialidades || ['Psychology', 'Psychotherapy'],
        sameAs,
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
        }))
      },
      ...(esHome ? datosNegocio.servicios.map((s) => {
        const pick = (v) => (typeof v === 'object' && v !== null ? (v[idioma] || v.es || '') : (v || ''));
        const servNom = pick(s.nombre) || s.nombreEn || '';
        const servDesc = pick(s.descripcion) || s.descripcionEn || '';
        const precioNum = Number(s.precioPEN ?? 0);
        return {
          '@type': 'Service',
          '@id': `${urlBase}/#servicio-${s.id || s.slug}`,
          name: servNom,
          description: servDesc,
          image: resolverImagenUrl(s.imagen || SEO_IMAGEN.url, urlBase),
          provider: { '@id': `${urlBase}/#clinic` },
          offers: {
            '@type': 'Offer',
            url: `${urlBase}/#servicios`,
            priceCurrency: datosNegocio.moneda || 'PEN',
            price: isNaN(precioNum) ? '0.00' : precioNum.toFixed(2),
            priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
            availability: 'https://schema.org/InStock',
            seller: { '@id': `${urlBase}/#clinic` }
          }
        };
      }) : []),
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

export default { seo, SEO_IMAGEN, SEO_INICIO, getMeta, getJsonLd };
