// src/feature/personal/modulos/ajustes/dataAjustes.js
// Gestor Canónico de Configuración General del Sistema y Backup Universal
// 100% JS Nativo · Integrado con @widev y Semillas Oficiales

import { getls, savels } from '@widev/storage.js';
import { datosNegocio } from '@/negocio.js';

export const STORAGE_KEY = 'wi_ajustes_sistema';

const AJUSTES_DEFAULT = {
  tiendaAbierta: true,
  mensajeCerrado: 'Estamos fuera de horario de oficina. Revisa nuestros horarios de atención disponibles.',
  etaMinutos: '15–30',
  costoDelivery: 80.00,
  sonidoPedidos: true,
  notificacionesWebPush: true,
  temaPorDefecto: 'futuro',
  sidebarColapsado: false
};

export function obtenerAjustes() {
  const guardados = getls(STORAGE_KEY);
  if (guardados) {
    return { ...AJUSTES_DEFAULT, ...guardados };
  }
  savels(STORAGE_KEY, AJUSTES_DEFAULT);
  return AJUSTES_DEFAULT;
}

export function guardarAjustes(nuevosAjustes) {
  const actual = obtenerAjustes();
  const actualizado = { ...actual, ...nuevosAjustes };
  savels(STORAGE_KEY, actualizado);
  return actualizado;
}

export function generarBackupCompletoJson() {
  const backup = {
    fechaExportacion: new Date().toISOString(),
    version: '2.0.0',
    negocio: datosNegocio.nombre || 'Mi Negocio',
    sede: datosNegocio.direccionSede || '',
    ajustes: obtenerAjustes(),
    servicios: getls('wi_servicios') || [],
    clientes: getls('wi_crm_clientes') || [],
    personal: getls('wi_equipo_personal') || [],
    blogs: getls('wi_blogs_data_v9') || [],
    galeria: getls('wi_galeria_media') || []
  };

  return JSON.stringify(backup, null, 2);
}
