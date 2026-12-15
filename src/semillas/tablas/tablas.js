// src/semillas/tablas/tablas.js
// Índice unificado de las 6 tablas D1 y motor auto-migrable
import { asegurarEsquemaD1, ahoraUtc, hoyLocalSlash } from './motor.js';
import { TABLA_NEGOCIO, armarNegocioDesdeFilas, guardarNegocioD1, guardarServiciosAjustesD1 } from './negocio.js';
import { TABLA_SERVICIOS, armarServiciosDesdeFilas, filaServicioADto, guardarServicioD1, guardarServiciosLoteD1 } from './servicios.js';
import { TABLA_BLOGS, filaBlogAPost, guardarBlogD1, guardarBlogsLoteD1 } from './blogs.js';
import { TABLA_NOTICIAS, armarNoticiasDesdeFilas, guardarNoticiaD1, guardarNoticiasLoteD1 } from './noticias.js';
import { TABLA_GALERIA, filaGaleriaADto, guardarGaleriaD1, guardarGaleriaLoteD1 } from './galeria.js';
import { TABLA_FORMS, FORM_TIPOS, crearFormularioD1, normalizarFilaForm } from './forms.js';
import { TABLA_REVIEWS, ESTADOS_REVIEW, filaReviewADto, generarSiguienteReviewIdD1 } from './reviews.js';

export const TABLAS_D1 = [
  TABLA_NEGOCIO,
  TABLA_SERVICIOS,
  TABLA_BLOGS,
  TABLA_NOTICIAS,
  TABLA_GALERIA,
  TABLA_FORMS,
  TABLA_REVIEWS
];

export const prepararBaseD1 = (db, forzar = false) => asegurarEsquemaD1(db, TABLAS_D1, forzar);

export {
  ahoraUtc,
  hoyLocalSlash,
  FORM_TIPOS,
  ESTADOS_REVIEW,
  armarNegocioDesdeFilas,
  guardarNegocioD1,
  guardarServiciosAjustesD1,
  armarServiciosDesdeFilas,
  filaServicioADto,
  guardarServicioD1,
  guardarServiciosLoteD1,
  filaBlogAPost,
  guardarBlogD1,
  guardarBlogsLoteD1,
  armarNoticiasDesdeFilas,
  guardarNoticiaD1,
  guardarNoticiasLoteD1,
  filaGaleriaADto,
  guardarGaleriaD1,
  guardarGaleriaLoteD1,
  crearFormularioD1,
  normalizarFilaForm,
  filaReviewADto,
  generarSiguienteReviewIdD1
};
