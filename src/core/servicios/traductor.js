// src/core/servicios/traductor.js
// Traductor IA Batch (Gemini Structured Output vía proxy seguro /api/ai)
// Escalable a N idiomas registrados en @idioma (ES <-> EN activos hoy)

import { consultarJsonGemini } from './gemini.js';
import { LISTA_IDIOMAS } from '@idioma';

const STR = { type: 'STRING' };
const ARR = (items) => ({ type: 'ARRAY', items });
const OBJ = (properties) => ({
  type: 'OBJECT',
  properties,
  required: Object.keys(properties)
});

const schemaServicioFicha = OBJ({
  nombre: STR,
  descripcion: STR,
  duracion: STR,
  enfoque: STR,
  publico: STR,
  modalidad: STR,
  badge: STR,
  badgeIzq: STR,
  badgeDer: STR,
  tituloLargo: STR,
  garantias: ARR(STR),
  sobreExperiencia: ARR(STR),
  proceso: ARR(OBJ({ fase: STR, hora: STR, titulo: STR, desc: STR })),
  noIncluye: ARR(STR),
  faqs: ARR(OBJ({ q: STR, a: STR })),
  seo: OBJ({ titulo: STR, descripcion: STR, keywords: STR })
});

const schemaAjustesServicios = OBJ({
  btnVerDetalle: STR,
  btnAgendar: STR,
  btnWhatsapp: STR,
  waPlantillaCard: STR,
  waPlantillaDetalle: STR,
  notaEtica: STR,
  garantias: ARR(STR)
});

function buildMapaSchema(destinos, fichaSchema) {
  const props = {};
  for (const code of destinos) props[code] = fichaSchema;
  return OBJ(props);
}

const getNombreIdioma = (code) => LISTA_IDIOMAS.find((l) => l.code === code)?.nombre || code;

/** Traduce un servicio o taller completo desde ES hacia los idiomas destino vía Gemini Structured Output. */
export async function traducirPaqueteServicio(origenEs, destinos = [], { tipo = 'psicologia', timeoutMs = 45000 } = {}) {
  const lista = (destinos.length ? destinos : LISTA_IDIOMAS.map((l) => l.code)).filter((c) => c && c !== 'es');
  if (!lista.length) return {};

  const mapa = lista.map((c) => `${c}: ${getNombreIdioma(c)}`).join(', ');
  const contextoTipo = tipo === 'taller'
    ? 'taller vivencial psicoeducativo para niños, adolescentes o jóvenes'
    : 'servicio de psicoterapia o evaluación clínica psicológica';

  const prompt = `Traduce este ${contextoTipo} del Español hacia (${mapa}).
Reglas estrictas:
- Conserva intactos los nombres propios y siglas clínicas cuando aparezcan: "Consultorio América Perú", "Consultorio Psicológico América", "Lic. Sofía Reynaga", "C.Ps.P. 49425", "Google Meet", "TCC" -> "CBT", "ACT", "TDAH" -> "ADHD", "TEA" -> "ASD".
- Para el bloque seo: usa la marca "| Consultorio América Peru" al final de seo.titulo, menciona solo "Lima" y "online" (sin nombres de distrito como "Villa El Salvador" ni tecnicismos como "Google Meet", "TCC", "ACT", "psicopedagógico", "Lic. Sofía" o colegiatura en seo.descripcion y seo.keywords).
- Mantén seo.titulo entre 60 y 65 caracteres, seo.descripcion entre 155 y 160 caracteres con tono cercano y seo.keywords en minúsculas separado por comas.
- Respeta exactamente el número de elementos en proceso y faqs.

JSON Origen (es):
${JSON.stringify(origenEs)}`;

  return consultarJsonGemini({
    prompt,
    systemInstruction: 'Eres psicólogo clínico bilingüe y especialista SEO en salud mental. Devuelve exclusivamente JSON válido respetando el esquema.',
    responseSchema: buildMapaSchema(lista, schemaServicioFicha),
    thinkingLevel: 'LOW',
    timeoutMs
  });
}

/** Traduce las plantillas globales de WhatsApp, botones y nota ética de servicios. */
export async function traducirAjustesServicios(origenEs, destinos = [], { timeoutMs = 35000 } = {}) {
  const lista = (destinos.length ? destinos : LISTA_IDIOMAS.map((l) => l.code)).filter((c) => c && c !== 'es');
  if (!lista.length) return {};

  const mapa = lista.map((c) => `${c}: ${getNombreIdioma(c)}`).join(', ');
  const prompt = `Traduce los textos globales del catálogo clínico del Español hacia (${mapa}).
Reglas estrictas:
- Mantén EXACTOS e intactos todos los placeholders entre llaves: {servicio}, {precio}, {modalidad}, {opcion}, {sesiones}, {total}.
- Conserva "C.Ps.P. 49425", "Google Meet" y "Lic. Sofía".

JSON Origen (es):
${JSON.stringify(origenEs)}`;

  return consultarJsonGemini({
    prompt,
    systemInstruction: 'Eres especialista SEO y copywriter clínico bilingüe. Devuelve exclusivamente JSON válido.',
    responseSchema: buildMapaSchema(lista, schemaAjustesServicios),
    thinkingLevel: 'LOW',
    timeoutMs
  });
}
