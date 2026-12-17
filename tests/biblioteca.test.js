import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buscar } from '../src/domain/biblioteca.js';

const articulos = JSON.parse(readFileSync(new URL('../lib/biblioteca/articulos.json', import.meta.url), 'utf8'));

test('buscar: consulta vacía no devuelve nada', () => {
  assert.deepEqual(buscar(articulos, '   '), []);
});

test('buscar: sin importar tildes ni mayúsculas', () => {
  const a = buscar(articulos, 'caché').map(r => r.id);
  assert.ok(a.length > 0);
  assert.deepEqual(buscar(articulos, 'CACHE').map(r => r.id), a);
});

test('buscar: el título pesa más que el texto', () => {
  assert.match(buscar(articulos, 'jwt')[0].titulo, /JWT/);
});

test('buscar: un artículo solo de diagrama aparece por su título', () => {
  const diagrama = articulos.find(a => a.soloDiagrama);
  const palabra = diagrama.titulo.split(/\s+/).find(w => w.length > 5);
  assert.ok(buscar(articulos, palabra, 213).some(r => r.id === diagrama.id));
});

test('buscar: respeta el límite y trae un fragmento con la palabra', () => {
  const r = buscar(articulos, 'kubernetes', 3);
  assert.equal(r.length, 3);
  assert.match(r[0].fragmento.toLowerCase(), /kubernetes/);
  assert.deepEqual(Object.keys(r[0]).sort(), ['fragmento', 'id', 'paginas', 'titulo']);
});

test('buscar: también encuentra por el título y el texto en español', () => {
  const traducidos = articulos.map(a => a.id === 'SD.021'
    ? { ...a, es: { titulo: 'JWT 101: la clave de la autenticación sin estado', texto: 'Un estándar abierto para transmitir información.' } } : a);
  const r = buscar(traducidos, 'autenticación sin estado');
  assert.equal(r[0].id, 'SD.021');
  assert.equal(r[0].titulo, 'JWT 101: la clave de la autenticación sin estado', 'muestra el título en español');
});
