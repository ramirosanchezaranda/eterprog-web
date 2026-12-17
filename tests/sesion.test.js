import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  TEMAS, DIAGNOSTICO, RESPUESTAS_PARA_DIA, estadoInicial, alEvaluar, siguienteSeccion, alElegirTema, alAbrirSeccion,
  notaDeArranque, notaFinDiagnostico, notaDeEstudio, respuestasAlProfeHoy,
} from '../src/domain/sesion.js';
import { PARTES_V1 } from '../src/domain/avance.js';

const indice = JSON.parse(fs.readFileSync('contenido/manual/indice.json', 'utf8'));
const datos = Object.fromEntries(indice.map(s => [s.id, s]));
const I7 = JSON.parse(fs.readFileSync('contenido/secciones/I.7.json', 'utf8'));
const contenidos = { 'I.7': I7 };
const ctx = { dominadas: [], flojas: [] };

test('todas las secciones de TEMAS y DIAGNOSTICO existen y son de la v1', () => {
  const ids = [...DIAGNOSTICO, ...TEMAS.flatMap(t => t.secciones)];
  for (const id of ids) {
    assert.ok(datos[id], `${id} no está en el índice`);
    assert.ok(PARTES_V1.includes(datos[id].parte), `${id} no es de la v1`);
  }
  assert.deepEqual(TEMAS.map(t => t.nombre), ['React', 'Python', 'Soporte IT', 'Lógica', 'Problemas de negocio', 'Entrevista']);
  assert.equal(RESPUESTAS_PARA_DIA, 5);
});

test('estadoInicial sin perfil arranca el diagnóstico en I.2', () => {
  assert.deepEqual(estadoInicial(null), { modo: 'diagnostico', paso: 0, seccion: 'I.2', tema: null, resultados: [] });
  const con = estadoInicial({ fecha: 'x', resultados: [], flojas: [] });
  assert.equal(con.modo, 'tema');
  assert.equal(con.seccion, null);
});

test('cinco evaluaciones cierran el diagnóstico', () => {
  let estado = estadoInicial(null);
  let perfil = null;
  [true, true, true, false, false].forEach((ok, k) => {
    ({ estado, perfil } = alEvaluar(estado, ok, new Date('2026-12-15T10:00:00Z')));
    if (k < 4) assert.equal(perfil, null);
  });
  assert.equal(perfil.resultados.length, 5);
  assert.deepEqual(perfil.flojas, ['I.15', 'II.3']);
  assert.equal(estado.modo, 'tema');
  assert.equal(estado.seccion, null);
});

test('alEvaluar sigue con la sección siguiente del diagnóstico', () => {
  const { estado } = alEvaluar(estadoInicial(null), true);
  assert.deepEqual([estado.paso, estado.seccion], [1, 'I.4']);
});

test('alEvaluar fuera del diagnóstico no cambia el estado', () => {
  const estudio = { modo: 'estudio', paso: 5, seccion: 'I.7', tema: 'react', resultados: [] };
  assert.deepEqual(alEvaluar(estudio, true), { estado: estudio, perfil: null });
});

test('siguienteSeccion prioriza lo flojo', () => {
  assert.equal(siguienteSeccion('logica', { dominadas: [], flojas: ['I.4'] }), 'I.4');
  assert.equal(siguienteSeccion('react', { dominadas: ['I.7'], flojas: [] }), 'I.8');
  assert.equal(siguienteSeccion('react', { dominadas: ['I.7', 'I.8'], flojas: [] }), 'I.7');
});

test('alElegirTema pasa a estudio con la sección elegida', () => {
  const e = alElegirTema(estadoInicial({ fecha: 'x', resultados: [], flojas: [] }), 'python', ctx);
  assert.deepEqual([e.modo, e.tema, e.seccion], ['estudio', 'python', 'I.9']);
});

test('alAbrirSeccion ignora ids fuera de la v1', () => {
  const base = estadoInicial({ fecha: 'x', resultados: [], flojas: [] });
  assert.equal(alAbrirSeccion(base, 'IV.3', indice), null);
  assert.equal(alAbrirSeccion(base, 'I.99', indice), null);
  const e = alAbrirSeccion(base, 'I.16', indice);
  assert.deepEqual([e.modo, e.seccion], ['estudio', 'I.16']);
});

test('notaDeArranque del diagnóstico: saluda solo en la primera pregunta', () => {
  const primera = notaDeArranque(estadoInicial(null), { datos, contenidos, perfil: null });
  assert.match(primera, /pregunta 1 de 5/);
  assert.match(primera, /Saludá/);
  assert.match(primera, /I\.2 · /);
  const cuarta = notaDeArranque({ ...estadoInicial(null), paso: 3, seccion: 'I.15' }, { datos, contenidos, perfil: null });
  assert.match(cuarta, /pregunta 4 de 5/);
  assert.doesNotMatch(cuarta, /Saludá/);
});

test('notaDeArranque en estudio avisa que hay cartas y ejercicios', () => {
  const estado = { modo: 'estudio', paso: 5, seccion: 'I.7', tema: 'react', resultados: [] };
  const n = notaDeArranque(estado, { datos, contenidos, perfil: null });
  assert.match(n, /Pasamos a I\.7 · React/);
  assert.match(n, /Tema: React\./);
  assert.match(n, /6 cartas y 8 ejercicios/);
  const sin = notaDeArranque({ ...estado, seccion: 'I.8', tema: null }, { datos, contenidos, perfil: null });
  assert.doesNotMatch(sin, /ejercicios listos/);
});

test('notaDeArranque al volver sin sección nombra lo flojo', () => {
  const n = notaDeArranque(estadoInicial({ fecha: 'x', resultados: [], flojas: ['I.15'] }), { datos, contenidos, perfil: { flojas: ['I.15'] } });
  assert.match(n, /qué quiere aprender hoy/);
  assert.match(n, /quedaron flojas: I\.15/);
});

test('notaFinDiagnostico lista cada sección como bien o flojo', () => {
  const perfil = { fecha: 'x', resultados: [{ seccion: 'I.2', correcto: true }, { seccion: 'I.4', correcto: false }], flojas: ['I.4'] };
  const n = notaFinDiagnostico(perfil, datos);
  assert.match(n, /Terminó el diagnóstico/);
  assert.match(n, /I\.2 .*: bien/);
  assert.match(n, /I\.4 .*: flojo/);
});

test('notaDeEstudio dice cuántos salieron bien y qué le costó', () => {
  const fallado = I7.ejercicios[0];
  const n = notaDeEstudio('I.7', { bien: 6, total: 8, fallados: [fallado.id] }, contenidos);
  assert.match(n, /6 de 8/);
  assert.ok(n.includes(fallado.pregunta));
});

test('respuestasAlProfeHoy cuenta solo los intentos *-profe de hoy', () => {
  const hoy = new Date('2026-12-15T15:00:00');
  const intentos = [
    { ejercicio: 'I.2-profe', fecha: new Date('2026-12-15T09:00:00').toISOString(), correcto: true },
    { ejercicio: 'I.7-profe', fecha: new Date('2026-12-15T10:00:00').toISOString(), correcto: false },
    { ejercicio: 'I.7-profe', fecha: new Date('2026-12-14T10:00:00').toISOString(), correcto: true },
    { ejercicio: 'I.7-e1', fecha: new Date('2026-12-15T10:00:00').toISOString(), correcto: true },
  ];
  assert.equal(respuestasAlProfeHoy(intentos, hoy), 2);
});

test('sin profe: una sección con cartas lleva a las cartas, una sin cartas lo dice', async () => {
  const { caminoSinProfe } = await import('../src/domain/sesion.js');
  const contenidos = { 'I.7': { id: 'I.7', cartas: [{}] } };
  assert.deepEqual(caminoSinProfe('I.7', contenidos), { tipo: 'cartas', seccion: 'I.7' });
  assert.deepEqual(caminoSinProfe('I.9', contenidos), { tipo: 'sin-cartas', seccion: 'I.9' });
  assert.deepEqual(caminoSinProfe(null, contenidos), { tipo: 'nada', seccion: null });
});
