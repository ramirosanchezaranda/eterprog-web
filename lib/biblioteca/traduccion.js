// ── Traducción de la biblioteca al español: reparto en lotes y control de calidad ──
// La usan scripts/traduccion.mjs y la skill traducir-biblioteca (agentes Haiku).

/**
 * Reparte los artículos que faltan traducir en `cantidad` lotes de largo parecido.
 * Devuelve listas de ids; nunca lotes vacíos.
 */
export function armarLotes(articulos, hechos, cantidad) {
  const pendientes = articulos.filter(a => !hechos.has(a.id)).sort((a, b) => b.texto.length - a.texto.length);
  const lotes = Array.from({ length: Math.min(cantidad, pendientes.length) }, () => ({ ids: [], largo: 0 }));
  // el más largo va al lote más liviano: así quedan parejos
  for (const a of pendientes) {
    const lote = lotes.reduce((min, l) => (l.largo < min.largo ? l : min));
    lote.ids.push(a.id);
    lote.largo += a.texto.length;
  }
  return lotes.map(l => l.ids.sort());
}

// Palabras muy comunes en inglés que casi no aparecen en un texto en español
const INGLES = /\b(the|and|of|is|are|with|which|this|that|for)\b/gi;

/** Problemas de una traducción frente a su original; lista vacía si está bien. */
export function verificarTraduccion(original, traduccion) {
  const problemas = [];
  if (traduccion?.id !== original.id) problemas.push(`id distinto: ${traduccion?.id}`);
  if (!String(traduccion?.titulo ?? '').trim()) problemas.push('falta el título');
  if (original.soloDiagrama) return problemas;
  const texto = String(traduccion?.texto ?? '');
  // el español suele salir entre un 10 y un 30 % más largo; menos de 0,7 es que se cortó
  if (texto.length < original.texto.length * 0.7) problemas.push(`texto corto (${texto.length} de ${original.texto.length})`);
  const palabras = texto.split(/\s+/).length;
  if ((texto.match(INGLES)?.length ?? 0) > palabras * 0.04) problemas.push('el texto parece seguir en inglés');
  return problemas;
}

/** Los artículos con su versión en español en `es: {titulo, texto}` cuando existe. */
export function unirTraducciones(articulos, traducciones) {
  const porId = new Map(traducciones.map(t => [t.id, t]));
  return articulos.map(a => (porId.has(a.id) ? { ...a, es: { titulo: porId.get(a.id).titulo, texto: porId.get(a.id).texto } } : a));
}
