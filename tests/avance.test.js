import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { PARTES_V1, CORRECTAS_PARA_DOMINAR, seccionCompleta, seccionDominada, resultadoDeCorrida, avancePorParte, aciertos, paraReforzar } from '../src/domain/avance.js';

const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const indice = [...leer('contenido/manual/indice.json'), ...leer('contenido/propio/indice.json')];
const seccion = {
  id: 'I.7',
  cartas: [{ id: 'I.7-c1', titulo: 'useState' }, { id: 'I.7-c2', titulo: 'Props' }],
  ejercicios: [{ id: 'I.7-e1', carta: 'I.7-c1' }, { id: 'I.7-e2', carta: 'I.7-c2' }],
};
const intento = (ejercicio, correcto, fecha) => ({ seccion: 'I.7', ejercicio, correcto, fecha: new Date(fecha).toISOString() });
const bien = (e, f = '2026-12-14T10:00') => intento(e, true, f);
const mal = (e, f = '2026-12-14T10:00') => intento(e, false, f);
const hoy = new Date('2026-12-14T12:00');

test('la v1 son las Partes I, II, III, VII y VIII, más los apuntes propios', () => {
  assert.deepEqual(PARTES_V1, ['I', 'II', 'III', 'VII', 'VIII', 'CL', 'AG']);
});

test('las secciones sin contenido cuentan en el total de su parte', () => {
  const avance = avancePorParte(indice, { 'I.7': seccion }, [bien('I.7-e1'), bien('I.7-e2')]);
  assert.deepEqual(avance[0], { parte: 'I', nombre: 'Fundamentos de programación', total: 18, completadas: 1, porcentaje: 6 });
  assert.deepEqual(avance.map(p => [p.parte, p.total, p.completadas]), [['I', 18, 1], ['II', 18, 0], ['III', 11, 0], ['VII', 15, 0], ['VIII', 11, 0], ['CL', 1, 0], ['AG', 1, 0]]);
});

test('una sección a medias no cuenta como completa', () => {
  assert.equal(seccionCompleta(seccion, [bien('I.7-e1')]), false);
  assert.equal(avancePorParte(indice, { 'I.7': seccion }, [bien('I.7-e1')])[0].completadas, 0);
});

test('mal y después bien: sale de reforzar y la sección queda completa', () => {
  const intentos = [mal('I.7-e1', '2026-12-14T10:00'), bien('I.7-e1', '2026-12-14T10:05'), bien('I.7-e2')];
  assert.deepEqual(paraReforzar({ 'I.7': seccion }, intentos), []);
  assert.equal(seccionCompleta(seccion, intentos), true);
});

test('bien y después mal: vuelve a reforzar, con el título de su carta', () => {
  const intentos = [bien('I.7-e2', '2026-12-14T10:00'), mal('I.7-e2', '2026-12-14T10:05')];
  assert.deepEqual(paraReforzar({ 'I.7': seccion }, intentos), [{ seccion: 'I.7', ejercicio: 'I.7-e2', titulo: 'Props' }]);
});

test('aciertos de los últimos 7 días', () => {
  const intentos = [bien('I.7-e1'), mal('I.7-e2'), bien('I.7-e2'), bien('I.7-e1'), mal('I.7-e1', '2026-12-01T10:00')];
  assert.equal(aciertos(intentos, hoy), 75);
  assert.equal(aciertos([], hoy), null);
});

const profe = (id, correcto) => ({ seccion: id, ejercicio: `${id}-profe`, correcto, fecha: new Date('2026-12-15T10:00').toISOString() });

test('seccionDominada: con contenido por ejercicios, sin contenido por respuestas al profe', () => {
  assert.equal(CORRECTAS_PARA_DOMINAR, 3);
  assert.equal(seccionDominada('I.7', { 'I.7': seccion }, []), false);
  assert.equal(seccionDominada('I.7', { 'I.7': seccion }, [bien('I.7-e1'), bien('I.7-e2')]), true);
  assert.equal(seccionDominada('I.2', {}, [profe('I.2', true), profe('I.2', true), profe('I.2', true)]), true);
  assert.equal(seccionDominada('I.2', {}, [profe('I.2', true), profe('I.2', true), profe('I.2', false)]), false);
  assert.equal(seccionDominada('I.2', {}, [profe('I.2', true), profe('I.2', true)]), false);
});

test('avancePorParte cuenta una sección dominada en el chat', () => {
  const intentos = [profe('I.2', true), profe('I.2', true), profe('I.2', true)];
  assert.equal(avancePorParte(indice, {}, intentos)[0].completadas, 1);
});

test('resultadoDeCorrida cuenta el primer intento de cada ejercicio', () => {
  const i = (ejercicio, correcto) => ({ ejercicio, correcto });
  assert.deepEqual(resultadoDeCorrida([i('e1', true), i('e2', false), i('e2', true), i('e3', true)]), { bien: 2, total: 3, fallados: ['e2'] });
});
