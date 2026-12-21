// ── Cliente del chat con el profe: pedido con streaming a /api/chat ──────────
import { apiUrl, cabeceras } from './api.js';
import { parseSseChunk, extractPartialReply } from './domain/stream.js';

/** Texto para el alumno según por qué falló el pedido. */
export function mensajeDeError(motivo) {
  if (motivo === 'red') return 'Sin conexión: el profe necesita internet. Las cartas y los ejercicios siguen andando.';
  if (motivo === 'tiempo') return 'El profe tardó demasiado. Probá de nuevo.';
  if (motivo === 429) return 'El profe está con muchas preguntas. Esperá un minuto y probá de nuevo.';
  if (motivo === 403) return 'Falta la contraseña de acceso o no es la correcta. Cargala en Configuración (la rueda de arriba a la derecha).';
  if (motivo === 401) return 'Falta la clave de Groq. Cargala en Configuración (la rueda de arriba a la derecha).';
  if (motivo === 413) return 'La charla quedó muy larga. Empezá de nuevo desde un tema.';
  return `El profe no está disponible ahora (error ${motivo}).`;
}

/**
 * Manda la charla al servidor y devuelve el texto completo del modelo.
 * `onParcial` recibe el reply a medida que llega, para mostrarlo escribiéndose.
 */
export async function enviar(mensajes, onParcial, { modelo = 'openai/gpt-oss-120b', timeoutMs = 45_000 } = {}) {
  const ctrl = new AbortController();
  // El corte cubre todo el pedido: si el modelo se cuelga a mitad del stream, también aborta.
  const corte = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let res;
    try {
      res = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: cabeceras({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ model: modelo, messages: mensajes, temperature: 0.4, max_tokens: 1200, stream: true }),
        signal: ctrl.signal,
      });
    } catch (err) {
      throw new Error(mensajeDeError(err?.name === 'AbortError' ? 'tiempo' : 'red'));
    }
    if (!res.ok) throw new Error(mensajeDeError(res.status));

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let completo = '';
    let buffer = '';
    const juntar = (deltas) => {
      for (const d of deltas) completo += d;
      if (deltas.length) onParcial?.(extractPartialReply(completo));
    };
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { deltas, rest } = parseSseChunk(buffer);
        buffer = rest;
        juntar(deltas);
      }
    } catch (err) {
      throw new Error(mensajeDeError(err?.name === 'AbortError' ? 'tiempo' : 'red'));
    }
    // Un último evento sin salto de línea también está completo.
    juntar(parseSseChunk(buffer + '\n').deltas);
    return completo;
  } finally {
    clearTimeout(corte);
  }
}

/**
 * Pedido corto y sin streaming que espera un JSON (la corrección del diagnóstico).
 * Temperatura 0 y modo JSON de Groq. Devuelve el texto del modelo; lanza si falla el pedido.
 */
export async function pedirJson(mensajes, { modelo = 'openai/gpt-oss-120b', timeoutMs = 20_000 } = {}) {
  const ctrl = new AbortController();
  const corte = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let res;
    try {
      res = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: cabeceras({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ model: modelo, messages: mensajes, temperature: 0, max_tokens: 600, stream: false, response_format: { type: 'json_object' } }),
        signal: ctrl.signal,
      });
    } catch (err) {
      throw new Error(mensajeDeError(err?.name === 'AbortError' ? 'tiempo' : 'red'));
    }
    if (!res.ok) throw new Error(mensajeDeError(res.status));
    const datos = await res.json();
    return String(datos?.choices?.[0]?.message?.content ?? '');
  } finally {
    clearTimeout(corte);
  }
}
