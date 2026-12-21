import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  corregirLocal, validarBanco, leerCorreccion, limpiarDetalle, corregir, resumenDiagnostico, paraComparar, mensajesCorreccion,
} from '../src/domain/diagnostico.js';
import { DIAGNOSTICO } from '../src/domain/sesion.js';

const banco = JSON.parse(fs.readFileSync('contenido/diagnostico.json', 'utf8'));
const textos = Object.fromEntries(DIAGNOSTICO.map(id => [id, fs.readFileSync(`contenido/manual/secciones/${id}.txt`, 'utf8')]));
const q = (id) => banco.find(x => x.seccion === id);

test('el banco tiene una pregunta por sección del diagnóstico, con su cita literal del manual', () => {
  assert.deepEqual(validarBanco(banco, DIAGNOSTICO, textos), []);
  assert.deepEqual(banco.map(x => x.seccion), DIAGNOSTICO);
});

test('validarBanco detecta una cita inventada y una pregunta que falta', () => {
  const malo = [{ ...q('I.2'), cita: 'Una frase que el manual no tiene en ninguna parte.' }];
  const errores = validarBanco(malo, ['I.2', 'I.4'], textos);
  assert.ok(errores.some(e => e.startsWith('I.2: la cita')));
  assert.ok(errores.includes('I.4: falta la pregunta.'));
});

test('paraComparar saca tildes, mayúsculas y separadores de miles', () => {
  assert.equal(paraComparar('Daño 1.500.500'), 'dano 1500500');
});

test('corregirLocal: respuestas bien y mal de cada sección', () => {
  assert.ok(corregirLocal(q('I.2'), 'da 1500500 porque concatena'));
  assert.ok(corregirLocal(q('I.2'), 'Da 1.500.500'));
  assert.ok(!corregirLocal(q('I.2'), 'da 2000, los suma'));
  assert.ok(corregirLocal(q('I.4'), 'devuelve el resultado'));
  assert.ok(!corregirLocal(q('I.4'), 'no sé'));
  assert.ok(corregirLocal(q('I.9'), 'con def, y los bloques van con indentación'));
  // «define» no es «def», y falta la indentación
  assert.ok(!corregirLocal(q('I.9'), 'se define con function y llaves'));
  assert.ok(corregirLocal(q('I.15'), 'add agrega al staging y commit guarda una instantánea'));
  assert.ok(!corregirLocal(q('I.15'), 'add sube al servidor'));
  assert.ok(corregirLocal(q('II.3'), 'el impacto y la urgencia'));
  assert.ok(!corregirLocal(q('II.3'), 'lo que diga el gerente'));
});

test('leerCorreccion acepta el contrato y limpia el detalle', () => {
  assert.deepEqual(leerCorreccion('{"correcto": true, "detalle": "Bien (II.3)."}'), { correcto: true, detalle: 'Bien.' });
  assert.equal(leerCorreccion('{"correcto": "sí", "detalle": "x"}'), null);
  assert.equal(leerCorreccion('{"correcto": true, "detalle": ""}'), null);
  assert.equal(leerCorreccion('no es json'), null);
  assert.equal(leerCorreccion(JSON.stringify({ correcto: true, detalle: 'x'.repeat(400) })), null);
});

test('limpiarDetalle saca bloques de código', () => {
  assert.equal(limpiarDetalle('Se usa def. ```python\ndef f():\n  pass\n``` Listo.'), 'Se usa def. Listo.');
});

test('mensajesCorreccion le da al modelo la respuesta del manual', () => {
  const m = mensajesCorreccion(q('I.4'), 'devuelve');
  assert.equal(m[0].role, 'system');
  assert.match(m[1].content, /Respuesta del manual: return devuelve/);
  assert.match(m[1].content, /Respuesta del alumno: devuelve/);
});

test('corregir usa al modelo cuando cumple el contrato', async () => {
  const r = await corregir(q('I.4'), 'muestra algo en pantalla', async () => '{"correcto": false, "detalle": "No: return devuelve el resultado."}');
  assert.deepEqual(r, { correcto: false, detalle: 'No: return devuelve el resultado.', por: 'modelo' });
});

test('corregir reintenta una vez con el pedido de formato y después corrige la app', async () => {
  const pedidos = [];
  const r = await corregir(q('I.9'), 'con def y con la indentación', async (m) => { pedidos.push(m.length); return '```python\ndef f(): pass```'; });
  assert.deepEqual(pedidos, [2, 4]);
  assert.equal(r.correcto, true);
  assert.equal(r.por, 'app');
});

test('corregir sin red corrige con las claves sin reintentar', async () => {
  let llamadas = 0;
  const r = await corregir(q('II.3'), 'no sé', async () => { llamadas++; throw new Error('sin red'); });
  assert.equal(llamadas, 1);
  assert.deepEqual([r.correcto, r.por], [false, 'app']);
});

test('corregir: si el modelo marca mal una respuesta que tiene todas las claves, cuenta como bien', async () => {
  const r = await corregir(q('I.9'), 'Con def, y los bloques con indentación de 4 espacios', async () => '{"correcto": false, "detalle": "Faltó algo."}');
  assert.deepEqual([r.correcto, r.por], [true, 'app']);
});

test('resumenDiagnostico sale de los resultados, no inventa temas', () => {
  const resultados = [
    { seccion: 'I.2', correcto: false }, { seccion: 'I.4', correcto: true }, { seccion: 'I.9', correcto: true },
    { seccion: 'I.15', correcto: false }, { seccion: 'II.3', correcto: false },
  ];
  assert.equal(resumenDiagnostico(resultados, banco),
    'Tenés firme funciones en JavaScript y Python. Para reforzar: tipos y conversiones, Git y prioridad en soporte. ¿Qué tema querés reforzar primero?');
  assert.match(resumenDiagnostico(resultados.map(r => ({ ...r, correcto: true })), banco), /^Respondiste bien las 5/);
  assert.match(resumenDiagnostico(resultados.map(r => ({ ...r, correcto: false })), banco), /^Conviene arrancar desde la base/);
});

test('corregir: el modelo aprueba algo que no toca ninguna idea del manual, la app lo marca mal', async () => {
  const p = q('I.15');
  const r = await corregir(p, 'add sube al servidor', async () => '{"correcto": true, "detalle": "Bien"}');
  assert.equal(r.correcto, false);
  assert.equal(r.por, 'app');
});

test('corregir: con una idea del manual presente, se respeta el sí del modelo', async () => {
  const p = q('I.15');
  const r = await corregir(p, 'add prepara los cambios y commit los sube', async () => '{"correcto": true, "detalle": "Bien, add prepara y commit registra."}');
  assert.equal(r.correcto, true);
  assert.equal(r.por, 'modelo');
});
