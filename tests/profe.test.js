import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  construirSistema, etiquetaFuente, extraerJson, normalizarTurno, citaVerificada, paginaDeCita, PALABRAS_MIN_CITA, nota, esNota, historialParaEnviar,
} from '../src/domain/profe.js';

const indice = JSON.parse(fs.readFileSync('contenido/manual/indice.json', 'utf8'));
const I7 = { id: 'I.7', titulo: 'React: componentes, JSX, estado y hooks', pagina: 29 };

test('construirSistema trae el índice de la v1, la sección y lo flojo', () => {
  const s = construirSistema({ seccion: I7, texto: 'TEXTO DE I.7', indice, perfil: { flojas: ['I.15'] } });
  assert.match(s, /I\.7 · React: componentes, JSX, estado y hooks/);
  assert.ok(!s.includes('IV.1 ·'));
  assert.ok(s.includes('TEXTO DE I.7'));
  assert.match(s, /Flojo en el diagnóstico: I\.15/);
});

test('un apunte propio no se presenta como el manual', () => {
  const s = construirSistema({ seccion: { id: 'CL.1', titulo: 'Código limpio' }, texto: 'TEXTO DE CL.1', indice, perfil: null });
  assert.match(s, /apunte propio de eterProg, no del manual/);
  assert.ok(!s.includes('undefined'));
  assert.ok(!construirSistema({ seccion: I7, texto: '', indice, perfil: null }).includes('apunte propio'));
  assert.equal(etiquetaFuente({ id: 'CL.1' }), 'Apunte propio · CL.1');
  assert.equal(etiquetaFuente({ id: 'AG.1' }), 'Apunte propio · AG.1');
  assert.equal(etiquetaFuente(I7), 'Manual · I.7 · p. 29');
});

test('construirSistema sin sección pide no explicar contenido', () => {
  const s = construirSistema({ seccion: null, texto: '', indice, perfil: null });
  assert.match(s, /Sección actual: ninguna todavía/);
  assert.match(s, /Sin diagnóstico todavía\./);
});

test('normalizarTurno lee el JSON completo', () => {
  const crudo = JSON.stringify({
    reply: 'Bien. ¿Y useEffect?',
    evaluacion: { correcto: true, detalle: 'Es así según el manual.' },
    cita: { seccion: 'I.7', texto: 'useState guarda el valor entre renders' },
    accion: { tipo: 'abrir_seccion', seccion: 'I.8' },
  });
  assert.deepEqual(normalizarTurno(crudo), {
    reply: 'Bien. ¿Y useEffect?',
    evaluacion: { correcto: true, detalle: 'Es así según el manual.' },
    cita: { seccion: 'I.7', texto: 'useState guarda el valor entre renders' },
    accion: { tipo: 'abrir_seccion', seccion: 'I.8' },
    valido: true,
  });
});

test('normalizarTurno con texto sin JSON lo usa como reply', () => {
  assert.deepEqual(normalizarTurno('Hola, che'), { reply: 'Hola, che', evaluacion: null, cita: null, accion: null, valido: false });
});

test('normalizarTurno con JSON roto rescata el reply y no muestra las llaves', () => {
  const t = normalizarTurno('{"reply": "se cortó", "cita": {"seccion": "I.');
  assert.equal(t.reply, 'se cortó');
  assert.equal(t.evaluacion, null);
  assert.equal(t.valido, false);
  // JSON sin reply: no hay nada que mostrar, la app reintenta
  assert.equal(normalizarTurno('{"respuesta": "otra clave"').reply, '');
});

test('normalizarTurno saca del detalle los ids de sección que pega el modelo', () => {
  const t = normalizarTurno(JSON.stringify({ reply: 'x', evaluacion: { correcto: false, detalle: 'Es por la urgencia (II.3).' } }));
  assert.equal(t.evaluacion.detalle, 'Es por la urgencia.');
});

test('normalizarTurno encuentra el JSON dentro de ```json y con texto alrededor', () => {
  const t = normalizarTurno('Acá va:\n```json\n{"reply": "Hola", "evaluacion": null, "cita": null, "accion": null}\n```\nChau');
  assert.equal(t.reply, 'Hola');
});

test('normalizarTurno descarta evaluacion sin booleano y accion de otro tipo', () => {
  const t = normalizarTurno(JSON.stringify({ reply: 'x', evaluacion: { correcto: 'sí', detalle: 'd' }, accion: { tipo: 'borrar', seccion: 'I.1' } }));
  assert.equal(t.evaluacion, null);
  assert.equal(t.accion, null);
});

test('extraerJson devuelve null sin objeto o con JSON inválido', () => {
  assert.equal(extraerJson('sin llaves'), null);
  assert.equal(extraerJson('{no es json}'), null);
  assert.deepEqual(extraerJson('antes {"a": 1} después'), { a: 1 });
});

test('citaVerificada encuentra una cita cortada por el PDF', () => {
  assert.ok(citaVerificada({ seccion: 'II.3', texto: 'supera el margen permitido de cinco minutos para la respuesta' }, 'supera el margen per-\n   mitido de cinco minutos para la respuesta'));
});

test('citaVerificada no se fija en mayúsculas, comillas ni el punto final', () => {
  assert.ok(citaVerificada({ seccion: 'I.4', texto: '«Return devuelve el resultado y termina esa ejecución»' }, 'es una llamada: 4 y 6 son argumentos. return devuelve el resultado y termina esa ejecución.'));
});

test('paginaDeCita da la página real según el pie, no la de inicio de la sección', () => {
  const texto = fs.readFileSync('contenido/manual/secciones/I.4.txt', 'utf8');
  assert.equal(paginaDeCita(texto, 'return devuelve el resultado y termina esa ejecución.', 20), 21);
  assert.equal(paginaDeCita(texto, 'JavaScript es un lenguaje dinámico y multiparadigma.', 20), 20);
  assert.equal(paginaDeCita(texto, 'esto no está', 20), 20);
});

test('citaVerificada rechaza una paráfrasis y una cita corta', () => {
  assert.ok(!citaVerificada({ seccion: 'I.7', texto: 'el estado es la memoria del componente de React' }, 'useState guarda el valor entre renders'));
  assert.ok(!citaVerificada({ seccion: 'I.7', texto: 'el estado' }, 'el estado cambia'));
  assert.equal(PALABRAS_MIN_CITA, 6);
  assert.ok(!citaVerificada(null, 'x'));
});

test('nota y esNota se reconocen entre sí', () => {
  assert.equal(nota('hola'), '(Nota de la app: hola)');
  assert.ok(esNota(nota('hola')));
  assert.ok(!esNota('Nota de la app: no empieza con paréntesis'));
});

test('historialParaEnviar no pasa el tope con la sección más larga', () => {
  const sistema = 'x'.repeat(30_500);
  const mensajes = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: String(i).padEnd(3_000, '.') }));
  const out = historialParaEnviar(sistema, mensajes);
  assert.equal(out[0].role, 'system');
  assert.equal(out.at(-1), mensajes.at(-1));
  assert.ok(out.length <= 21);
  assert.ok(out.reduce((n, m) => n + m.content.length, 0) <= 100_000);
});

test('historialParaEnviar descarta lo viejo pero nunca el último mensaje', () => {
  const sistema = 'x'.repeat(30_000);
  const mensajes = Array.from({ length: 20 }, (_, i) => ({ role: 'user', content: String(i).padEnd(10_000, '.') }));
  const out = historialParaEnviar(sistema, mensajes);
  assert.equal(out.at(-1), mensajes.at(-1));
  assert.ok(out.reduce((n, m) => n + m.content.length, 0) <= 100_000);
  assert.ok(out.length < 21);
  const solo = historialParaEnviar('x'.repeat(200_000), [{ role: 'user', content: 'hola' }]);
  assert.equal(solo.at(-1).content, 'hola');
});

// ── Profe con un artículo de ByteByteGo ──────────────

const ARTICULOS_SD = JSON.parse(fs.readFileSync('lib/biblioteca/articulos.json', 'utf8'));
const JWT = ARTICULOS_SD.find(a => a.titulo.startsWith('JWT 101'));

test('construirSistemaArticulo trae el artículo, su página y dice que la base es ByteByteGo', async () => {
  const { construirSistemaArticulo } = await import('../src/domain/profe.js');
  const s = construirSistemaArticulo({ articulo: JWT, perfil: null });
  assert.match(s, /ByteByteGo/);
  assert.ok(s.includes(`${JWT.id} · ${JWT.titulo} (p. ${JWT.paginas[0]})`));
  assert.ok(s.includes(JWT.texto.slice(0, 200)));
  assert.match(s, /español rioplatense/i);
  assert.ok(!s.includes('Índice de la v1'), 'no mezcla el índice del manual');
});

test('una cita literal del artículo se verifica y una inventada no', () => {
  const literal = JWT.texto.split(' ').slice(20, 30).join(' ');
  assert.ok(citaVerificada({ seccion: JWT.id, texto: literal }, JWT.texto));
  assert.ok(!citaVerificada({ seccion: JWT.id, texto: 'JWT tokens are always encrypted with a private symmetric key by default' }, JWT.texto));
});

test('etiquetaFuente: manual y ByteByteGo se distinguen', async () => {
  const { etiquetaFuente } = await import('../src/domain/profe.js');
  assert.equal(etiquetaFuente({ id: 'I.7', pagina: 29 }), 'Manual · I.7 · p. 29');
  assert.equal(etiquetaFuente({ id: 'SD.021', pagina: 51 }), 'ByteByteGo · SD.021 · p. 51');
});
