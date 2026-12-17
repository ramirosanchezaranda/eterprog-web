// ── Buscador de la biblioteca de System Design (ByteByteGo) ──────────────────

// Sin tildes ni mayúsculas: «Caché» y «CACHE» buscan lo mismo.
const normal = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Un pedazo del texto alrededor de la primera palabra encontrada. */
function fragmento(texto, palabras) {
  const t = normal(texto);
  const i = Math.min(...palabras.map(p => t.indexOf(p)).filter(i => i >= 0));
  if (!Number.isFinite(i)) return texto.slice(0, 160);
  const desde = Math.max(0, i - 60);
  return (desde ? '…' : '') + texto.slice(desde, desde + 160).trim() + '…';
}

/**
 * Artículos que contienen las palabras de la consulta, los de título primero.
 * Devuelve `[{ id, titulo, paginas, fragmento }]`.
 */
export function buscar(articulos, consulta, limite = 20) {
  const palabras = normal(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length) return [];
  return articulos
    .map((a) => {
      // busca en el original y en la traducción, si la hay
      const titulo = normal(`${a.titulo} ${a.es?.titulo ?? ''}`);
      const texto = normal(`${a.texto} ${a.es?.texto ?? ''}`);
      let puntos = 0;
      for (const p of palabras) {
        // el título vale 10; cada aparición en el texto, 1 (tope 5 para que un artículo largo no gane solo)
        if (titulo.includes(p)) puntos += 10;
        puntos += Math.min(5, texto.split(p).length - 1);
      }
      return { a, puntos };
    })
    .filter(x => x.puntos > 0)
    .sort((x, y) => y.puntos - x.puntos)
    .slice(0, limite)
    // se muestra en español cuando está traducido
    .map(({ a }) => {
      const t = a.es?.texto ? a.es : a;
      return { id: a.id, titulo: a.es?.titulo || a.titulo, paginas: a.paginas, fragmento: fragmento(t.texto || t.titulo, palabras) };
    });
}
