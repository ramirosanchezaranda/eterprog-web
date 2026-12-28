import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { validarSeccion, rutaDeTexto } from '../src/domain/contenido.js';

// Lo mismo que `node contenido/verificar.mjs <id>`, para todas las secciones que viajan en la app.
const archivos = fs.readdirSync('contenido/secciones').filter(f => f.endsWith('.json'));

test('hay al menos una sección con contenido', () => {
  assert.ok(archivos.length > 0);
});

for (const archivo of archivos) {
  test(`contenido/secciones/${archivo} es válida contra su texto`, () => {
    const seccion = JSON.parse(fs.readFileSync(`contenido/secciones/${archivo}`, 'utf8'));
    const id = archivo.replace(/\.json$/, '');
    assert.equal(seccion.id, id);
    const texto = fs.readFileSync(`contenido/${rutaDeTexto(id)}`, 'utf8');
    assert.deepEqual(validarSeccion(seccion, texto).errores, []);
  });
}
