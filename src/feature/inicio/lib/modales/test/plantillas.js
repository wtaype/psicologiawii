// src/feature/inicio/lib/modales/test/plantillas.js
// 🎯 Plantillas de Escucha Empática y Respaldo Clínico Instantáneo (0ms · N-idiomas desde ./idioma/*.json)
import { getFeatureLang } from '@idioma';

const testLocales = import.meta.glob('./idioma/*.json', { eager: true, import: 'default' });

const REGLAS_HEURISTICAS = [
  { clave: 'abrumado', match: ['no se que', 'no sé qué', 'muchas cosas', 'mi vida', 'abrumad', 'perdido'] },
  { clave: 'mascota',  match: ['mascota', 'perr', 'gat', 'pet'] },
  { clave: 'duelo',    match: ['perdi', 'perdí', 'fallec', 'muri', 'muert', 'loss', 'died', 'duelo'] },
  { clave: 'pareja',   match: ['pareja', 'ruptura', 'termin', 'infiel', 'breakup', 'divorce', 'separac'] },
  { clave: 'trabajo',  match: ['trabajo', 'laboral', 'jefe', 'estudio', 'work', 'burnout', 'presion'] }
];

export function generarDevolucionEmpatica(datos = {}, lang = 'es') {
  const pl = getFeatureLang(testLocales, lang)?.plantillas || {};
  const textoLibre = (datos.desahogo || '').toLowerCase();
  const emocionId = datos.emocionId || 'triste';

  const regla = REGLAS_HEURISTICAS.find((r) => r.match.some((w) => textoLibre.includes(w)));
  if (regla && pl.heuristica?.[regla.clave]) {
    return pl.heuristica[regla.clave];
  }
  return pl.emociones?.[emocionId] || pl.emociones?.default || '';
}

export function obtenerPlantillaDerivacion(datos = {}, lang = 'es') {
  const pl = getFeatureLang(testLocales, lang)?.plantillas || {};
  const nombre = datos.nombre?.trim() || pl.paciente_default || 'Paciente';
  const emocionTexto = datos.emocionTexto || pl.malestar_default || 'Malestar emocional';

  return {
    tituloPerfil: String(pl.derivacion_titulo || '').replace('{nombre}', nombre),
    enfoqueRecomendado: pl.derivacion_enfoque || 'Psicoterapia Cognitivo Conductual & Acompañamiento Empático',
    sintesis: String(pl.derivacion_sintesis || '').replace('{emocion}', emocionTexto.toLowerCase())
  };
}

export default { generarDevolucionEmpatica, obtenerPlantillaDerivacion };
