// src/core/servicios/gemini.js
// Cliente general de Inteligencia Artificial con Google Gemini 2.5 Flash (vía proxy seguro /api/ai en Worker)

/**
 * Consulta general a Gemini 2.5 Flash a través del Worker (sin exponer API key en el navegador)
 * Soporta tanto objeto ({ prompt, systemInstruction, responseMimeType }) como string directo (prompt)
 */
export async function consultarGemini(arg) {
  const options = typeof arg === 'string' ? { prompt: arg } : (arg || {});
  const { prompt = '', systemInstruction = '', responseMimeType = 'text/plain' } = options;

  const textoPrompt = String(prompt || '').trim();
  if (!textoPrompt) {
    throw new Error('El prompt enviado a Gemini no puede estar vacío');
  }

  const response = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: textoPrompt,
      systemInstruction: String(systemInstruction || '').trim(),
      responseMimeType
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.ok) {
    throw new Error(data?.error || `Error en API Gemini (${response.status})`);
  }

  const rawText = String(data.text || '').trim();
  if (!rawText) {
    throw new Error('Gemini no devolvió ninguna respuesta válida');
  }

  return rawText;
}

/**
 * Consulta a Gemini forzando y parseando respuesta en formato JSON estructurado
 * Soporta tanto objeto ({ prompt, systemInstruction }) como string directo (prompt)
 */
export async function consultarJsonGemini(arg) {
  const options = typeof arg === 'string' ? { prompt: arg } : (arg || {});
  const { prompt = '', systemInstruction = '' } = options;

  const rawJsonText = await consultarGemini({
    prompt,
    systemInstruction,
    responseMimeType: 'application/json'
  });

  try {
    return JSON.parse(rawJsonText);
  } catch {
    const cleaned = rawJsonText
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();
    return JSON.parse(cleaned);
  }
}
