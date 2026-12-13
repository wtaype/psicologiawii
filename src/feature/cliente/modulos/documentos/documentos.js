// src/feature/cliente/modulos/documentos/documentos.js
import { getls } from '@widev/storage.js';
import { getDb } from '@servicios/firebase.js';
import { collection, getDocs, query, where } from 'firebase/firestore';

export async function inicializarDocumentosCliente() {
  const wrap = document.getElementById('moduloDocumentosCliente');
  const grid = document.getElementById('clDocsGrid');
  if (!wrap || !grid) return;

  const user = getls('wiSmile') || {};
  if (!user?.uid) return;

  const db = await getDb();
  const docs = await getDocs(query(collection(db, 'certificados'), where('uid', '==', user.uid)));
  const certs = docs.docs.map(d => d.data());

  if (!certs.length) {
    grid.innerHTML = `
      <div class="dc-card" style="grid-column:1/-1; text-align:center; padding:2.5rem 1rem;">
        <i class="fa-solid fa-certificate" style="font-size:2rem; opacity:0.4; margin-bottom:0.5rem;"></i>
        <strong>Aún no tienes certificados emitidos</strong>
        <span style="font-size:0.85rem; color:var(--tx2);">Cuando la Lic. Sofía emita tu certificado de Apoyo Emocional (ESA) o Aptitud Psicológica, aparecerá aquí automáticamente.</span>
      </div>
    `;
    return;
  }

  grid.innerHTML = certs.map(c => {
    const esEsa = c.tipo === 'apoyo_emocional_mascota';
    return `
      <article class="dc-card">
        <span class="dc-badge">${esEsa ? '🐾 Apoyo Emocional (ESA)' : '💼 Aptitud Psicológica'}</span>
        <strong style="font-size:1rem; color:var(--tx);">${c.pacienteNombre || user.nombre}</strong>
        <div class="dc-code">Código: <strong>${c.codigo || '-'}</strong></div>
        <div style="font-size:0.82rem; color:var(--tx2);">Emitido: ${c.fechaEmision || '-'} · Idioma: ${(c.idioma || 'es').toUpperCase()}</div>
        ${esEsa && c.mascota?.nombre ? `<div style="font-size:0.82rem; color:var(--tx);">Mascota: <strong>${c.mascota.nombre}</strong> (${c.mascota.especie || 'Canino'} · ${c.mascota.raza || '-'})</div>` : ''}
        <div style="font-size:0.8rem; color:var(--tx2);">${c.diagnostico || ''}</div>
      </article>
    `;
  }).join('');
}
