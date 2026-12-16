import { test } from 'node:test';
import assert from 'node:assert/strict';

import { normalizar, comentarioPorLinea, validarSeccion } from '../src/domain/contenido.js';

const textoFixture = `I.7 · React
Un componente se vuelve a dibujar cada vez que cambia su estado. useState devuelve el valor actual
y una función para cambiarlo, y React vuelve a ren-
   derizar el componente.`;

const seccionValida = {
  id: 'I.7',
  titulo: 'React',
  cartas: [{
    id: 'I.7-c1',
    titulo: 'useState',
    texto: 'El estado es la memoria del componente.',
    codigo: '// guarda el turno\nconst [turno, setTurno] = useState(1);',
    cita: 'Un componente se vuelve a dibujar cada vez que cambia su estado.',
  }],
  ejercicios: [
    {
      id: 'I.7-e1', tipo: 'opcion', carta: 'I.7-c1', pregunta: '¿Qué devuelve useState?',
      opciones: ['Un número', 'El valor y una función', 'Nada'], correcta: 1,
      explicacion: 'Devuelve el valor y la función que lo cambia.',
      cita: 'useState devuelve el valor actual y una función para cambiarlo',
    },
    {
      id: 'I.7-e2', tipo: 'frase', carta: 'I.7-c1', texto: 'Se vuelve a dibujar cuando cambia su ___.',
      huecos: ['estado'], fichas: ['estado', 'props'], explicacion: 'Cambia el estado, se redibuja.',
      cita: 'cada vez que cambia su estado',
    },
    {
      id: 'I.7-e3', tipo: 'codigo', carta: 'I.7-c1', texto: '// guarda el turno ___\nconst [turno, ___] = useState(1);',
      huecos: ['actual', 'setTurno'], fichas: ['actual', 'setTurno', 'turno'], resultado: 'Siguiente: 1',
      explicacion: 'setTurno es la función que cambia el estado.',
      cita: 'React vuelve a renderizar el componente',
    },
  ],
};

const con = (cambios) => structuredClone({ ...seccionValida, ...cambios });
const ejercicio = (i, cambios) => {
  const ejercicios = structuredClone(seccionValida.ejercicios);
  Object.assign(ejercicios[i], cambios);
  return con({ ejercicios });
};

test('normalizar une los cortes de renglón y de palabra del PDF', () => {
  assert.equal(normalizar('supera el margen per-\n   mitido (5 minutos)'), 'supera el margen permitido (5 minutos)');
  assert.equal(normalizar('  dos\n   renglones  '), 'dos renglones');
  assert.equal(normalizar('per-\r\n   mitido'), 'permitido', 'también con fin de línea de Windows');
});

test('comentarioPorLinea devuelve las líneas sin comentario arriba', () => {
  assert.deepEqual(comentarioPorLinea('// guarda el turno\nconst a = 1;\nconst b = 2;'), ['const b = 2;']);
  assert.deepEqual(comentarioPorLinea('# suma\nx = 1'), []);
  assert.deepEqual(comentarioPorLinea('{/* botón */}\n<button>'), []);
});

test('validarSeccion acepta una sección válida', () => {
  assert.deepEqual(validarSeccion(seccionValida, textoFixture), { ok: true, errores: [] });
});

test('validarSeccion nunca lanza: devuelve errores', () => {
  for (const malo of [null, {}, { id: 'I.7', cartas: 'x' }, con({ ejercicios: [{ tipo: 'opcion' }] })]) {
    const r = validarSeccion(malo, textoFixture);
    assert.equal(r.ok, false);
    assert.ok(r.errores.length > 0);
  }
});

test('validarSeccion marca una cita que no está en el manual', () => {
  const r = validarSeccion(ejercicio(0, { cita: 'useState guarda datos en la nube' }), textoFixture);
  assert.equal(r.ok, false);
  assert.match(r.errores.join('\n'), /I\.7-e1/);
});

test('validarSeccion exige que cada hueco esté en fichas y que la cantidad de ___ coincida', () => {
  assert.equal(validarSeccion(ejercicio(1, { fichas: ['props'] }), textoFixture).ok, false);
  assert.equal(validarSeccion(ejercicio(1, { huecos: ['estado', 'props'] }), textoFixture).ok, false);
});

test('validarSeccion exige un hueco en un comentario en los ejercicios de código', () => {
  const r = validarSeccion(ejercicio(2, {
    texto: '// guarda el turno\nconst [___, ___] = useState(1);', huecos: ['turno', 'setTurno'],
  }), textoFixture);
  assert.equal(r.ok, false);
});

test('validarSeccion exige un comentario arriba de cada línea de código', () => {
  const cartas = [{ ...seccionValida.cartas[0], codigo: 'const a = 1;' }];
  assert.equal(validarSeccion(con({ cartas }), textoFixture).ok, false);
});

test('validarSeccion con textoManual null no revisa citas', () => {
  assert.equal(validarSeccion(ejercicio(0, { cita: 'useState guarda datos en la nube' }), null).ok, true);
});

test('validarSeccion: un hueco repetido necesita la ficha repetida', () => {
  const r = validarSeccion(ejercicio(1, { texto: '___ y ___', huecos: ['estado', 'estado'], fichas: ['estado', 'props'] }), textoFixture);
  assert.equal(r.ok, false);
  assert.equal(validarSeccion(ejercicio(1, { texto: '___ y ___', huecos: ['estado', 'estado'], fichas: ['estado', 'estado'] }), textoFixture).ok, true);
});

test('validarSeccion: ids únicos, con el prefijo de la sección, y tipos propios', () => {
  assert.equal(validarSeccion(ejercicio(1, { id: 'I.7-e1' }), textoFixture).ok, false);
  assert.equal(validarSeccion(ejercicio(1, { id: 'II.6-e2' }), textoFixture).ok, false);
  assert.equal(validarSeccion(ejercicio(0, { tipo: 'toString' }), textoFixture).ok, false);
});

test('validarSeccion: un hueco con coma no se puede escribir', () => {
  assert.equal(validarSeccion(ejercicio(1, { huecos: ['a, b'], fichas: ['a, b'] }), textoFixture).ok, false);
});
