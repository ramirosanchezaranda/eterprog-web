import { test } from 'node:test';
import assert from 'node:assert/strict';

import { textoAHtml } from '../src/ui/html.js';

test('textoAHtml escapa HTML del modelo', () => {
  const html = textoAHtml('<img src=x onerror=alert(1)>');
  assert.ok(html.includes('&lt;img'));
  assert.ok(!html.includes('<img'));
});

test('textoAHtml arma bloques de código escapados', () => {
  const html = textoAHtml('```js\n// suma\nconst a = 1 < 2;\n```');
  assert.ok(html.includes('<pre><code'));
  assert.ok(html.includes('1 &lt; 2'));
});

test('textoAHtml pasa el código en línea y los párrafos', () => {
  const html = textoAHtml('Usá `useState` acá.\n\nOtro párrafo\ncon salto.');
  assert.ok(html.includes('<code>useState</code>'));
  assert.equal(html.match(/<p>/g).length, 2);
  assert.ok(html.includes('Otro párrafo<br>con salto.'));
});

test('textoAHtml escapa el código en línea y el lenguaje del bloque', () => {
  const html = textoAHtml('`<b>` y\n```"><script>\nx\n```');
  assert.ok(html.includes('<code>&lt;b&gt;</code>'));
  assert.ok(!html.includes('<script>'));
});
