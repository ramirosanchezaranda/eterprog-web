// Pruebas de resumenInicio: qué muestra la pantalla de Inicio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumenInicio } from '../src/domain/inicio.js';
import { TEMAS } from '../src/domain/sesion.js';
import { toDateKey } from '../src/domain/streak.js';

// Índice mínimo con todas las secciones que usan los temas
const ids = [...new Set(TEMAS.flatMap(t => t.secciones))];
const indice = ids.map(id => ({ id, parte: id.split('.')[0], titulo: `Título ${id}`, pagina: 1 }));
const correctas = (id, n = 3) => Array.from({ length: n }, () => ({ ejercicio: `${id}-profe`, correcto: true }));
const base = { indice, contenidos: {}, intentos: [], fechas: [], perfil: null };

test('sin perfil sugiere el diagnóstico', () => {
  const r = resumenInicio(base);
  assert.equal(r.principal.tipo, 'diagnostico');
  assert.equal(r.principal.seccion, null);
});

test('con flojas en I.9 sugiere Python', () => {
  const r = resumenInicio({ ...base, perfil: { flojas: ['I.9'] } });
  assert.equal(r.principal.tipo, 'seguir');
  assert.equal(r.principal.seccion, 'I.9');
  assert.match(r.principal.titulo, /^I\.9 · /);
});

test('un tema con 1 de 3 secciones dominadas da 33', () => {
  const r = resumenInicio({ ...base, perfil: { flojas: [] }, intentos: correctas('I.9') });
  const python = r.temas.find(t => t.id === 'python');
  assert.equal(python.porcentaje, 33);
  assert.equal(python.siguiente, 'I.10');
  assert.equal(r.dominadas, 1);
});

test('con todo dominado no apunta a ninguna sección', () => {
  const intentos = ids.flatMap(id => correctas(id));
  const r = resumenInicio({ ...base, perfil: { flojas: [] }, intentos });
  assert.equal(r.principal.seccion, null);
  assert.equal(r.principal.porcentaje, 100);
  assert.ok(r.temas.every(t => t.porcentaje === 100 && t.siguiente === null));
});

test('la racha sale de las fechas', () => {
  const hoy = new Date();
  const ayer = new Date(hoy.getTime() - 24 * 3600 * 1000);
  const r = resumenInicio({ ...base, fechas: [toDateKey(ayer), toDateKey(hoy)] });
  assert.equal(r.racha, 2);
});
