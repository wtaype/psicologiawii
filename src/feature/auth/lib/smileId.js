// src/feature/auth/lib/smileId.js
// 🎯 Generador correlativo de smileId de 8 dígitos
// • Equipo Interno (personal/gestor/admin): 70000001 – 70000010 (reservado para nosotros)
// • Pacientes (cliente): 70000011, 70000012, 70000013...
// Compatible 100% con firestore.rules (request.query.limit == 1)

export const BASE_EQUIPO_ID = 70000001;
export const BASE_PACIENTE_ID = 70000011;

export async function generarSiguienteSmileId(db, rol = 'cliente', coleccion = 'smiles') {
  const esCliente = rol === 'cliente';
  const baseMinima = esCliente ? BASE_PACIENTE_ID : BASE_EQUIPO_ID;

  try {
    const { collection, query, orderBy, limit, getDocs } = await import('firebase/firestore');
    const q = query(collection(db, coleccion), orderBy('smileId', 'desc'), limit(1));
    const snap = await getDocs(q);

    let siguienteNum = baseMinima;
    if (!snap.empty) {
      const ultimo = snap.docs[0].data();
      if (ultimo && ultimo.smileId) {
        const num = parseInt(String(ultimo.smileId), 10);
        if (!isNaN(num)) {
          if (esCliente) {
            siguienteNum = num >= BASE_PACIENTE_ID ? num + 1 : BASE_PACIENTE_ID;
          } else {
            // Para equipo interno: asigna correlativo dentro del rango 70000001-70000010 si hay cupo
            siguienteNum = num >= BASE_EQUIPO_ID && num < BASE_PACIENTE_ID - 1 ? num + 1 : BASE_EQUIPO_ID;
          }
        }
      }
    }
    return String(siguienteNum);
  } catch (err) {
    console.warn('[SmileId] Cálculo correlativo fallback:', err?.message || err);
    return String(baseMinima);
  }
}
