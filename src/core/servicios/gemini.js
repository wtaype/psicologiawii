// src/core/servicios/gemini.js
// Cliente Google Gemini (Smart Cascade + Structured Output + Thinking LOW vía proxy seguro /api/ai)

const TIMEOUT_MS = 45000;

/** Esquema estricto de traducción SEO de blogs (Structured Output) */
export const SCHEMA_BLOG_TRADUCCION = {
  type: 'OBJECT',
  properties: {
    titulo: { type: 'STRING' },
    slug: { type: 'STRING' },
    resumen: { type: 'STRING' },
    keywords: { type: 'ARRAY', items: { type: 'STRING' } },
    categoria: { type: 'STRING' },
    tags: { type: 'ARRAY', items: { type: 'STRING' } },
    contenido: { type: 'STRING' }
  },
  required: ['titulo', 'slug', 'resumen', 'keywords', 'categoria', 'tags', 'contenido']
};

/**
 * Consulta general a Gemini a través del Worker (/api/ai) sin exponer API key en el navegador.
 */
export async function consultarGemini(arg) {
  const options = typeof arg === 'string' ? { prompt: arg } : (arg || {});
  const {
    prompt = '',
    systemInstruction = '',
    responseMimeType = 'text/plain',
    responseSchema = null,
    thinkingLevel = 'LOW',
    timeoutMs = TIMEOUT_MS
  } = options;

  const textoPrompt = String(prompt || '').trim();
  if (!textoPrompt) {
    throw new Error('El prompt enviado a Gemini no puede estar vacío');
  }

  const ctrl = timeoutMs > 0 ? new AbortController() : null;
  const tid = ctrl ? setTimeout(() => ctrl.abort(new Error('Tiempo de espera agotado con Gemini.')), timeoutMs) : null;

  try {
    const response = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: textoPrompt,
        systemInstruction: String(systemInstruction || '').trim(),
        responseMimeType,
        ...(responseSchema ? { responseSchema } : {}),
        ...(thinkingLevel ? { thinkingLevel } : {})
      }),
      signal: ctrl?.signal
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
  } finally {
    if (tid) clearTimeout(tid);
  }
}

/**
 * Consulta a Gemini forzando y parseando respuesta en formato JSON estructurado
 */
export async function consultarJsonGemini(arg) {
  const options = typeof arg === 'string' ? { prompt: arg } : (arg || {});
  const rawJsonText = await consultarGemini({
    ...options,
    responseMimeType: 'application/json'
  });

  try {
    return JSON.parse(rawJsonText);
  } catch {
    const cleaned = rawJsonText.replace(/```json/gi, '').replace(/```/g, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      const m = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
      if (m) return JSON.parse(m[0]);
      throw new Error('Gemini devolvió un formato JSON inválido.');
    }
  }
}
