// src/wii.js
export const id = 'psicologiawii';
export const app = 'Consultorio Psicológico América';
export const linkweb = 'https://consultorioamerica.com/';
export const linkme = 'https://wtaype.github.io/';
export const by = '@wilder.taype';
export const version = 5.0;
export const versionName = 'v5';
export default { id, app, by, linkweb, linkme, version, versionName };

/** ACTUALIZAR AL TAG POR SEGURIDAD [TAG NUEVO] (1)
git tag v5 -m "Version v5" ; git push origin v5

ACTUALIZACIÓN AL MAIN PRINCIPAL DEL PROYECTO [MAIN] (2)
git add . ; git commit -m "Actualizacion Principal v5.10.10" ; git push origin main

// REEMPLAZAR TAG DE SEGURIDAD EXISTENTE [TAG REMPLAZO] (3)
git tag -d v5 ; git tag v5 -m "Version v5 actualizada" ; git push origin v5 --force

// Actualizar versiones de seguridad [ELIMINAR CARPETA - ARCHIVO ONLINE] (5)
git rm --cached skills-lock.json ; git commit -m "Archivo Eliminado" ; git push origin main
git rm -r --cached .claude/ ; git commit -m "Carpeta Eliminada" ; git push origin main
 ACTUALIZACION TAG[END] */   
