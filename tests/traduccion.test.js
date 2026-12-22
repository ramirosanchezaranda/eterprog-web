import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armarLotes, verificarTraduccion } from '../lib/biblioteca/traduccion.js';

const art = (id, n, extra = {}) => ({ id, titulo: `T ${id}`, texto: 'x'.repeat(n), soloDiagrama: false, ...extra });

test('armarLotes: reparte los pendientes en lotes parejos por largo y salta los hechos', () => {
  const articulos = [art('SD.001', 900), art('SD.002', 100), art('SD.003', 800), art('SD.004', 200), art('SD.005', 50)];
  const lotes = armarLotes(articulos, new Set(['SD.005']), 2);
  assert.equal(lotes.length, 2);
  assert.deepEqual(lotes.flat().sort(), ['SD.001', 'SD.002', 'SD.003', 'SD.004']);
  const largo = (ids) => ids.reduce((s, id) => s + articulos.find(a => a.id === id).texto.length, 0);
  assert.ok(Math.abs(largo(lotes[0]) - largo(lotes[1])) <= 200, 'lotes desparejos');
});

test('armarLotes: sin pendientes no arma lotes vacíos', () => {
  assert.deepEqual(armarLotes([art('SD.001', 10)], new Set(['SD.001']), 5), []);
});

const ORIGINAL = { id: 'SD.021', titulo: 'JWT 101: Key to Stateless Authentication', soloDiagrama: false,
  texto: 'JWT or JSON Web Tokens is an open standard for securely transmitting information between two parties. They are widely used for authentication and authorization.' };
const BUENA = { id: 'SD.021', titulo: 'JWT 101: la clave de la autenticación sin estado',
  texto: 'JWT o JSON Web Tokens es un estándar abierto para transmitir información de forma segura entre dos partes. Se usan mucho para autenticación y autorización.' };

test('verificarTraduccion: una traducción completa en español no tiene problemas', () => {
  assert.deepEqual(verificarTraduccion(ORIGINAL, BUENA), []);
});

test('verificarTraduccion: detecta id cambiado, texto cortado y texto que quedó en inglés', () => {
  assert.match(verificarTraduccion(ORIGINAL, { ...BUENA, id: 'SD.022' }).join(), /id/);
  assert.match(verificarTraduccion(ORIGINAL, { ...BUENA, texto: 'JWT es un estándar.' }).join(), /corto/);
  assert.match(verificarTraduccion(ORIGINAL, { ...BUENA, texto: ORIGINAL.texto }).join(), /inglés/);
  assert.match(verificarTraduccion(ORIGINAL, { ...BUENA, titulo: '' }).join(), /título/);
});

test('verificarTraduccion: un artículo solo de diagrama solo necesita el título', () => {
  const diagrama = { id: 'SD.100', titulo: 'Linux file system explained', texto: '', soloDiagrama: true };
  assert.deepEqual(verificarTraduccion(diagrama, { id: 'SD.100', titulo: 'El sistema de archivos de Linux', texto: '' }), []);
});

test('unirTraducciones: suma la versión en español a los artículos que la tienen', async () => {
  const { unirTraducciones } = await import('../lib/biblioteca/traduccion.js');
  const articulos = [ORIGINAL, { id: 'SD.022', titulo: 'Otro', texto: 'y', soloDiagrama: false }];
  const unidos = unirTraducciones(articulos, [BUENA]);
  assert.deepEqual(unidos[0].es, { titulo: BUENA.titulo, texto: BUENA.texto });
  assert.equal(unidos[1].es, undefined);
  assert.equal(articulos[0].es, undefined, 'no modifica el original');
});
