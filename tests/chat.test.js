import { test } from 'node:test';
import assert from 'node:assert/strict';

import { enviar, pedirJson, mensajeDeError } from '../src/chat.js';

// Respuesta SSE con un delta por evento, como la que arma el servidor.
function sse(deltas) {
  const enc = new TextEncoder();
  const cuerpo = deltas.map(d => `data: ${JSON.stringify({ choices: [{ delta: { content: d } }] })}\n\n`).join('') + 'data: [DONE]\n\n';
  return new Response(new ReadableStream({ start(c) { c.enqueue(enc.encode(cuerpo)); c.close(); } }), { status: 200 });
}

test('enviar junta los deltas y avisa el reply parcial', async () => {
  const original = globalThis.fetch;
  let pedido;
  globalThis.fetch = async (url, init) => { pedido = { url, body: JSON.parse(init.body) }; return sse(['{"reply":"Hola', ', che"', '}']); };
  const parciales = [];
  try {
    const texto = await enviar([{ role: 'user', content: 'hola' }], (r) => parciales.push(r));
    assert.equal(texto, '{"reply":"Hola, che"}');
    assert.equal(parciales.at(-1), 'Hola, che');
    assert.equal(pedido.url, '/api/chat');
    assert.equal(pedido.body.stream, true);
    assert.equal(pedido.body.model, 'openai/gpt-oss-120b');
  } finally {
    globalThis.fetch = original;
  }
});

test('enviar con 429 lanza el mensaje de espera', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"error":"limite"}', { status: 429 });
  try {
    await assert.rejects(enviar([{ role: 'user', content: 'hola' }]), { message: mensajeDeError(429) });
  } finally {
    globalThis.fetch = original;
  }
});

test('enviar sin red lanza el mensaje de sin conexión', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  try {
    await assert.rejects(enviar([{ role: 'user', content: 'hola' }]), { message: mensajeDeError('red') });
  } finally {
    globalThis.fetch = original;
  }
});

test('mensajeDeError', () => {
  assert.equal(mensajeDeError('red'), 'Sin conexión: el profe necesita internet. Las cartas y los ejercicios siguen andando.');
  assert.equal(mensajeDeError('tiempo'), 'El profe tardó demasiado. Probá de nuevo.');
  assert.equal(mensajeDeError(429), 'El profe está con muchas preguntas. Esperá un minuto y probá de nuevo.');
  assert.equal(mensajeDeError(413), 'La charla quedó muy larga. Empezá de nuevo desde un tema.');
  assert.equal(mensajeDeError(502), 'El profe no está disponible ahora (error 502).');
});

test('con una clave propia cargada, enviar la manda en X-Groq-Key', async () => {
  const { usarClave } = await import('../src/api.js');
  const original = globalThis.fetch;
  let cabeceras;
  globalThis.fetch = async (_url, init) => { cabeceras = init.headers; return sse(['{"reply":"ok"}']); };
  try {
    usarClave('gsk_prueba');
    await enviar([{ role: 'user', content: 'hola' }]);
    assert.equal(cabeceras['X-Groq-Key'], 'gsk_prueba');
    usarClave('');
    await enviar([{ role: 'user', content: 'hola' }]);
    assert.equal(cabeceras['X-Groq-Key'], undefined);
  } finally {
    globalThis.fetch = original;
    usarClave('');
  }
});

test('sin clave (401) el mensaje lleva a Configuración', () => {
  assert.match(mensajeDeError(401), /Configuración/);
});

test('pedirJson pide sin streaming, en modo JSON y a temperatura 0', async () => {
  const original = globalThis.fetch;
  let pedido;
  globalThis.fetch = async (url, init) => {
    pedido = JSON.parse(init.body);
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"correcto": true, "detalle": "Bien."}' } }] }), { status: 200 });
  };
  try {
    assert.equal(await pedirJson([{ role: 'user', content: 'x' }]), '{"correcto": true, "detalle": "Bien."}');
    assert.deepEqual([pedido.stream, pedido.temperature, pedido.response_format], [false, 0, { type: 'json_object' }]);
  } finally {
    globalThis.fetch = original;
  }
});

test('pedirJson con 401 lanza', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('{}', { status: 401 });
  try {
    await assert.rejects(pedirJson([{ role: 'user', content: 'x' }]), { message: mensajeDeError(401) });
  } finally {
    globalThis.fetch = original;
  }
});

test('con la contraseña cargada, enviar la manda en X-Acceso', async () => {
  const { usarAcceso } = await import('../src/api.js');
  const original = globalThis.fetch;
  let cabeceras;
  globalThis.fetch = async (_url, init) => { cabeceras = init.headers; return sse(['{"reply":"ok"}']); };
  try {
    usarAcceso('secreta');
    await enviar([{ role: 'user', content: 'hola' }]);
    assert.equal(cabeceras['X-Acceso'], 'secreta');
  } finally {
    globalThis.fetch = original;
    usarAcceso('');
  }
});

test('sin contraseña (403) el mensaje lleva a Configuración', () => {
  assert.match(mensajeDeError(403), /contraseña/);
});
