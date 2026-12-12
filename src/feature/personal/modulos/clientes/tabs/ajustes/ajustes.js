// src/feature/personal/modulos/clientes/tabs/ajustes/ajustes.js
// Controlador del Tab Ajustes & Plantillas (cliente/ajustes y cliente/plantillas)

import { Notificacion } from '@widev/mensajes.js';
import { wiSpin } from '@widev/spin.js';
import {
  obtenerAjustesClientesLocal,
  guardarAjustesClientes,
  obtenerPlantillasClientesLocal,
  guardarPlantillasClientes
} from '../../dataClientes.js';

const val = (id) => document.getElementById(id)?.value?.trim() || '';
const setVal = (id, v) => {
  const el = document.getElementById(id);
  if (el) el.value = v ?? '';
};

function bindFormGuardado(formId, btnId, onSave, okMsg) {
  document.getElementById(formId)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById(btnId);
    if (wiSpin) wiSpin(btn, true, 'Guardando...');
    try {
      await onSave();
      Notificacion(okMsg, 'success', 2500);
    } catch (error) {
      Notificacion(error.message || 'No se pudieron guardar los cambios.', 'error');
    } finally {
      if (wiSpin) wiSpin(btn, false);
    }
  });
}

export function initAjustes() {
  function cargarFormulariosAjustesYPlantillas() {
    const aj = obtenerAjustesClientesLocal();
    const pl = obtenerPlantillasClientesLocal();

    setVal('ajTarifaDefecto', aj.tarifaDefecto ? Number(aj.tarifaDefecto).toFixed(2) : '');
    setVal('ajDuracionMin', aj.duracionMin || 50);
    setVal('ajHoraDefecto', aj.horaDefecto || '19:30');
    setVal('ajModalidadDefecto', aj.modalidadDefecto);
    setVal('ajMeetBase', aj.meetBase || '');
    setVal('ajDireccionBase', aj.direccionBase);
    setVal('ajMapaBase', aj.mapaBase);

    setVal('plCorreoAsunto', pl.correoAsunto || '');
    setVal('plCorreoSaludo', pl.correoSaludo || '');
    setVal('plCorreoRecordatorio', pl.correoRecordatorio || '');
    setVal('plWhatsappCita', pl.whatsappCita || '');

    // Aplicar valores por defecto en el compositor de Tab Citas si están vacíos
    const ctMonto = document.getElementById('ctProMonto');
    const ctHora = document.getElementById('ctProHora');
    const ctMod = document.getElementById('ctProModalidad');
    if (ctMonto && !ctMonto.dataset.edited && aj.tarifaDefecto) ctMonto.value = Number(aj.tarifaDefecto).toFixed(2);
    if (ctHora && !ctHora.dataset.edited) ctHora.value = aj.horaDefecto || '19:30';
    if (ctMod && !ctMod.dataset.editada) {
      ctMod.value = aj.modalidadDefecto;
      ctMod.dispatchEvent(new Event('change'));
    }
  }

  bindFormGuardado(
    'clFormAjustesDoc',
    'ajBtnGuardar',
    async () => {
      await guardarAjustesClientes({
        tarifaDefecto: parseFloat(val('ajTarifaDefecto')) || '',
        duracionMin: parseInt(val('ajDuracionMin'), 10) || 50,
        horaDefecto: val('ajHoraDefecto') || '19:30',
        modalidadDefecto: val('ajModalidadDefecto'),
        meetBase: val('ajMeetBase'),
        direccionBase: val('ajDireccionBase'),
        mapaBase: val('ajMapaBase')
      });
      cargarFormulariosAjustesYPlantillas();
    },
    'Ajustes guardados en cliente/ajustes.'
  );

  bindFormGuardado(
    'clFormPlantillasDoc',
    'plBtnGuardar',
    () => guardarPlantillasClientes({
      correoAsunto: val('plCorreoAsunto'),
      correoSaludo: val('plCorreoSaludo'),
      correoRecordatorio: val('plCorreoRecordatorio'),
      whatsappCita: val('plWhatsappCita')
    }),
    'Plantillas guardadas en cliente/plantillas.'
  );

  return { cargarFormulariosAjustesYPlantillas };
}
