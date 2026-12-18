import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const articulos = JSON.parse(readFileSync(new URL('../lib/biblioteca/articulos.json', import.meta.url), 'utf8'));

test('biblioteca: los 213 artículos del índice, con ids correlativos', () => {
  assert.equal(articulos.length, 213);
  articulos.forEach((a, i) => assert.equal(a.id, `SD.${String(i + 1).padStart(3, '0')}`));
});

test('biblioteca: páginas crecientes y sin solaparse', () => {
  for (const [i, a] of articulos.entries()) {
    assert.ok(a.paginas[0] <= a.paginas[1], `${a.id} empieza después de terminar`);
    if (i) assert.ok(a.paginas[0] > articulos[i - 1].paginas[1], `${a.id} se solapa con el anterior`);
  }
});

test('biblioteca: todo artículo tiene título, y texto salvo que sea solo diagrama', () => {
  for (const a of articulos) {
    assert.ok(a.titulo.trim().length > 2, a.id);
    assert.equal(typeof a.soloDiagrama, 'boolean');
    if (!a.soloDiagrama) assert.ok(a.texto.length > 100, `${a.id} sin texto`);
  }
});

test('biblioteca: cada artículo tiene al menos un diagrama y el archivo existe', async () => {
  const { existsSync } = await import('node:fs');
  for (const a of articulos) {
    assert.ok(a.diagramas.length >= 1, `${a.id} sin diagrama`);
    for (const d of a.diagramas) assert.ok(existsSync(new URL(`../lib/biblioteca/diagramas/${d}`, import.meta.url)), d);
  }
});
