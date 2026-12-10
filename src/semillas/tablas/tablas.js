// src/semillas/tablas/tablas.js
// Índice unificado de las 7 tablas D1 y motor auto-migrable
import { asegurarEsquemaD1, ahoraUtc, hoyLocalSlash } from './motor.js';
import { TABLA_NEGOCIO, armarNegocioDesdeFilas, guardarNegocioD1 } from './negocio.js';
import { TABLA_SERVICIOS, armarServiciosDesdeFilas, filaServicioADto, guardarServicioD1, guardarServiciosLoteD1 } from './servicios.js';
import { TABLA_BLOGS, filaBlogAPost, guardarBlogD1, guardarBlogsLoteD1 } from './blogs.js';
import { TABLA_NOTICIAS, armarNoticiasDesdeFilas, guardarNoticiaD1, guardarNoticiasLoteD1 } from './noticias.js';
import { TABLA_GALERIA, filaGaleriaADto, guardarGaleriaD1, guardarGaleriaLoteD1 } from './galeria.js';
import { TABLA_CITAS, crearSolicitudCitaD1 } from './citas.js';
import { TABLA_FORMS, FORM_TIPOS, crearFormularioD1, normalizarFilaForm } from './forms.js';

export const TABLAS_D1 = [
  TABLA_NEGOCIO,
  TABLA_SERVICIOS,
  TABLA_BLOGS,
  TABLA_NOTICIAS,
  TABLA_GALERIA,
  TABLA_CITAS,
  TABLA_FORMS
];

export const prepararBaseD1 = (db, forzar = false) => asegurarEsquemaD1(db, TABLAS_D1, forzar);

export {
  ahoraUtc,
  hoyLocalSlash,
  FORM_TIPOS,
  armarNegocioDesdeFilas,
  guardarNegocioD1,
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
  crearSolicitudCitaD1,
  crearFormularioD1,
  normalizarFilaForm
};
