// src/feature/cliente/modulos/perfil/perfil.js
import { getls } from '@widev/storage.js';
import { Notificacion } from '@widev/mensajes.js';
import { wiSpin } from '@widev/spin.js';
import { avatar as calcIniciales } from '@widev/nombre.js';
import { cargarPortalCliente, actualizarPerfilCliente, actualizarPasswordInicial } from '../../dataCliente.js';

export async function inicializarPerfilCliente() {
  const wrap = document.getElementById('moduloPerfilCliente');
  if (!wrap) return;

  const user = getls('wiSmile') || {};
  const uid = user?.uid;

  const portal = uid ? await cargarPortalCliente(uid, false) : { perfil: {} };
  const p = { ...user, ...(portal.perfil || {}) };

  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val || '-'; };

  setVal('pfNombre', p.nombre);
  setVal('pfApellidos', p.apellidos);
  setVal('pfCelular', p.celular);
  setVal('pfEmail', p.email);
  setVal('pfDocTipo', p.documentoTipo || 'DNI');
  setVal('pfDocNum', p.documento);
  setVal('pfPais', p.pais || 'Perú');
  setVal('pfCiudad', p.ciudad);
  setVal('pfIdioma', p.idiomaPreferido || 'es');
  setVal('pfModalidad', p.modalidad || 'Virtual Vía Google Meet');
  setVal('pfHorario', p.horarioFavorito);
  setVal('pfGustos', p.gustos);

  const avatarSrc = (!p.avatar || String(p.avatar).includes('smile.webp') || String(p.avatar).includes('dicebear'))
    ? '/smile.avif'
    : p.avatar;
  const imgAv = document.getElementById('pfAvatarImg');
  const fbAv = document.getElementById('pfAvatarLetter');
  if (fbAv) {
    fbAv.textContent = p.iniciales || calcIniciales(`${p.nombre || ''} ${p.apellidos || ''}`.trim() || 'P');
    fbAv.style.display = 'none';
  }
  if (imgAv) {
    imgAv.src = avatarSrc;
    imgAv.style.display = 'block';
  }
  setTxt('pfSummaryNombre', `${p.nombre || ''} ${p.apellidos || ''}`.trim() || 'Paciente');
  setTxt('pfSummaryEmail', p.email);
  setTxt('pfMetaSmileId', p.smileId || portal.smileId || '-');
  setTxt('pfMetaPais', p.pais || 'Perú');
  setTxt('pfMetaIdioma', p.idiomaPreferido === 'en' ? 'English' : 'Español');

  const formPerfil = document.getElementById('clFormPerfilPaciente');
  if (formPerfil && formPerfil.dataset.bound !== 'true') {
    formPerfil.dataset.bound = 'true';
    formPerfil.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!uid) return;
      const btn = document.getElementById('clBtnGuardarPerfil');
      if (wiSpin) wiSpin(btn, true, 'Guardando...');

      try {
        const actualizado = await actualizarPerfilCliente(uid, {
          nombre: document.getElementById('pfNombre')?.value,
          apellidos: document.getElementById('pfApellidos')?.value,
          celular: document.getElementById('pfCelular')?.value,
          documentoTipo: document.getElementById('pfDocTipo')?.value,
          documento: document.getElementById('pfDocNum')?.value,
          pais: document.getElementById('pfPais')?.value,
          ciudad: document.getElementById('pfCiudad')?.value,
          idiomaPreferido: document.getElementById('pfIdioma')?.value,
          modalidad: document.getElementById('pfModalidad')?.value,
          horarioFavorito: document.getElementById('pfHorario')?.value,
          gustos: document.getElementById('pfGustos')?.value
        });
        setTxt('pfSummaryNombre', `${actualizado.nombre} ${actualizado.apellidos}`.trim());
        setTxt('pfMetaPais', actualizado.pais);
        setTxt('pfMetaIdioma', actualizado.idiomaPreferido === 'en' ? 'English' : 'Español');
        Notificacion('Perfil y preferencias guardados.', 'success', 2500);
      } catch (err) {
        Notificacion(err?.message || 'Error al guardar perfil.', 'error', 3000);
      } finally {
        if (wiSpin) wiSpin(btn, false);
      }
    });
  }

  const formPass = document.getElementById('clFormPerfilPassword');
  if (formPass && formPass.dataset.bound !== 'true') {
    formPass.dataset.bound = 'true';
    formPass.addEventListener('submit', async (e) => {
      e.preventDefault();
      const n1 = document.getElementById('pfPassNueva')?.value || '';
      const n2 = document.getElementById('pfPassConfirm')?.value || '';
      if (n1.length < 6 || n1 !== n2) {
        Notificacion('Verifica que ambas contraseñas coincidan (mín. 6 caracteres).', 'warning', 2500);
        return;
      }
      const btn = document.getElementById('pfBtnPass');
      if (wiSpin) wiSpin(btn, true, 'Actualizando...');
      try {
        await actualizarPasswordInicial(n1);
        formPass.reset();
        const banner = document.getElementById('clBannerPassword');
        if (banner) banner.style.display = 'none';
        Notificacion('Contraseña actualizada con éxito.', 'success', 3000);
      } catch (err) {
        Notificacion(err?.message || 'Error al cambiar contraseña.', 'error', 3000);
      } finally {
        if (wiSpin) wiSpin(btn, false);
      }
    });
  }
}
