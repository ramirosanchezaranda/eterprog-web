import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

test('cada curso va a Claude Academy y acompaña una sección que tiene cartas', () => {
  const { cursos, catalogo } = leer('contenido/cursos.json');
  for (const c of cursos) {
    assert.ok(c.url.startsWith(`${catalogo}/`), c.url);
    assert.ok(fs.existsSync(`contenido/secciones/${c.seccion}.json`), c.seccion);
  }
  assert.equal(new Set(cursos.map(c => c.url)).size, cursos.length);
});
