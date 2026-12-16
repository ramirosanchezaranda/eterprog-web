// ── Escapes para armar HTML con texto que no controlamos (el profe, el manual) ──

export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function escapeAttr(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Texto del profe a HTML. Todo se escapa primero; después solo se arman las pocas etiquetas que permitimos.
function parrafos(texto) {
  return texto.split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
    .map(p => `<p>${escapeHtml(p).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** ``` abre un bloque de código, `así` es código en línea, una línea en blanco separa párrafos y un salto simple es <br>. */
export function textoAHtml(texto) {
  let out = '';
  let resto = String(texto ?? '');
  while (resto) {
    const abre = resto.indexOf('```');
    if (abre < 0) { out += parrafos(resto); break; }
    out += parrafos(resto.slice(0, abre));
    const bloque = resto.slice(abre + 3);
    // Durante el streaming el cierre todavía no llegó: lo que hay hasta ahora ya se muestra como código.
    const cierra = bloque.indexOf('```');
    const cuerpo = cierra < 0 ? bloque : bloque.slice(0, cierra);
    const salto = cuerpo.indexOf('\n');
    const lenguaje = (salto < 0 ? '' : cuerpo.slice(0, salto)).trim();
    const codigo = (salto < 0 ? cuerpo : cuerpo.slice(salto + 1)).replace(/\n$/, '');
    const clase = /^[\w+-]+$/.test(lenguaje) ? ` class="language-${lenguaje}"` : '';
    out += `<pre><code${clase}>${escapeHtml(codigo)}</code></pre>`;
    resto = cierra < 0 ? '' : bloque.slice(cierra + 3);
  }
  return out;
}
