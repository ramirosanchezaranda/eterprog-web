import { test } from 'node:test';
import assert from 'node:assert/strict';

import { corregir, separarEscrito } from '../src/domain/ejercicios.js';

const opcion = { tipo: 'opcion', opciones: ['Siguiente: 1', 'Siguiente: 2', 'Siguiente: 3'], correcta: 2 };
const frase = { tipo: 'frase', texto: 'Cambia su ___.', huecos: ['estado'] };
const fraseConTilde = { tipo: 'frase', texto: 'Es una ___.', huecos: ['función'] };
const codigo = { tipo: 'codigo', texto: '// el ___\nconst [t, ___] = useState(1);', huecos: ['actual', 'setTurno'] };

test('opcion: compara el índice', () => {
  assert.deepEqual(corregir(opcion, 2), { correcto: true, esperado: 'Siguiente: 3' });
  assert.equal(corregir(opcion, 0).correcto, false);
});

test('frase: ignora mayúsculas, tildes y espacios', () => {
  assert.equal(corregir(frase, [' Estado ']).correcto, true);
  assert.equal(corregir(fraseConTilde, ['funcion']).correcto, true);
  assert.equal(corregir(frase, ['props']).correcto, false);
});

test('codigo: compara exacto, sin espacios alrededor', () => {
  assert.deepEqual(corregir(codigo, ['actual', ' setTurno ']), { correcto: true, esperado: 'actual · setTurno' });
  assert.equal(corregir(codigo, ['actual', 'setturno']).correcto, false);
});

test('una respuesta incompleta es incorrecta', () => {
  assert.equal(corregir(codigo, ['actual']).correcto, false);
  assert.equal(corregir(frase, undefined).correcto, false);
});

test('separarEscrito', () => {
  assert.deepEqual(separarEscrito(' setTurno , + '), ['setTurno', '+']);
});
