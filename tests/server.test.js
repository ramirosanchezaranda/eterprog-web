import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { getConfig } from '../lib/config.js';
import { hitRateLimit, _resetMemoryRateLimit } from '../lib/rate-limit.js';
import {
  HttpError,
  isOriginAllowed,
  sanitizeChatBody,
  groqModelOptions,
  handleChat,
  handleStt,
  withApi,
  handleBiblioteca,
} from '../lib/handlers.js';

const ENV_KEYS = ['VERCEL', 'NODE_ENV', 'ALLOWED_ORIGINS', 'GROQ_API_KEY', 'RATE_MAX', 'ACCESO_CODIGO'];

beforeEach(() => {
  for (const k of ENV_KEYS) delete process.env[k];
  _resetMemoryRateLimit();
});

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    headersSent: false,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; this.headersSent = true; return this; },
    send(body) { this.body = body; this.headersSent = true; return this; },
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    write() { this.headersSent = true; },
    end() { this.headersSent = true; return this; },
  };
}

function chatBody(overrides = {}) {
  return {
    model: 'openai/gpt-oss-120b',
    messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'hi' }],
    temperature: 0.7,
    max_tokens: 2048,
    stream: false,
    ...overrides,
  };
}

// ── config ───────────────────────────────────────────

test('config: dev allows the Vite origin', () => {
  assert.ok(getConfig().allowedOrigins.includes('http://localhost:5173'));
});

test('config: on Vercel no extra origins by default', () => {
  process.env.VERCEL = '1';
  assert.deepEqual(getConfig().allowedOrigins, []);
});

// ── origin check ─────────────────────────────────────

test('origin: same-origin, allow-listed and missing Origin pass; others fail', () => {
  assert.equal(isOriginAllowed('https://app.example.com', 'app.example.com', []), true);
  assert.equal(isOriginAllowed('https://other.example.com', 'app.example.com', ['https://other.example.com']), true);
  assert.equal(isOriginAllowed('', 'app.example.com', []), true);
  assert.equal(isOriginAllowed('https://evil.example', 'app.example.com', []), false);
  assert.equal(isOriginAllowed('not a url', 'app.example.com', []), false);
});

test('withApi rejects foreign origins with 403 and answers preflight', async () => {
  process.env.VERCEL = '1';
  const handler = withApi(() => assert.fail('should not run'), ['POST']);

  const res = mockRes();
  await handler({ method: 'POST', headers: { origin: 'https://evil.example', host: 'app.example.com' } }, res);
  assert.equal(res.statusCode, 403);

  const pre = mockRes();
  await handler({ method: 'OPTIONS', headers: { origin: 'https://app.example.com', host: 'app.example.com' } }, pre);
  assert.equal(pre.statusCode, 204);
  assert.equal(pre.headers['access-control-allow-origin'], 'https://app.example.com');
});

// ── chat body sanitation ─────────────────────────────

test('sanitize: only listed models are allowed', () => {
  assert.throws(() => sanitizeChatBody(chatBody({ model: 'some-huge-model' }), getConfig()),
    (e) => e.status === 400);
});

test('sanitize: caps max_tokens, clamps temperature and drops unknown fields', () => {
  const out = sanitizeChatBody(chatBody({ max_tokens: 999_999, temperature: 9, tools: [{}], n: 50 }),
    getConfig());
  assert.equal(out.max_tokens, 2048);
  assert.equal(out.temperature, 2);
  assert.equal(out.tools, undefined);
  assert.equal(out.n, undefined);
});

test('sanitize: keeps only the JSON response_format', () => {
  const cfg = getConfig();
  assert.deepEqual(sanitizeChatBody(chatBody({ response_format: { type: 'json_object', extra: 1 } }), cfg).response_format, { type: 'json_object' });
  assert.equal(sanitizeChatBody(chatBody({ response_format: { type: 'json_schema', json_schema: {} } }), cfg).response_format, undefined);
});

test('sanitize: rejects bad roles, too many messages and oversized input', () => {
  const cfg = getConfig();
  assert.throws(() => sanitizeChatBody(chatBody({ messages: [{ role: 'tool', content: 'x' }] }), cfg));
  const many = Array.from({ length: cfg.maxMessages + 1 }, () => ({ role: 'user', content: 'x' }));
  assert.throws(() => sanitizeChatBody(chatBody({ messages: many }), cfg), (e) => e.status === 413);
  const huge = [{ role: 'user', content: 'x'.repeat(cfg.maxInputChars + 1) }];
  assert.throws(() => sanitizeChatBody(chatBody({ messages: huge }), cfg), (e) => e.status === 413);
});

test('sanitize: one inline image allowed, only with the vision model', () => {
  const cfg = getConfig();
  const img = (url) => [{ role: 'user', content: [{ type: 'text', text: 'what is this?' }, { type: 'image_url', image_url: { url } }] }];
  const dataUrl = 'data:image/jpeg;base64,AAAA';

  const ok = sanitizeChatBody(chatBody({ model: cfg.visionModel, messages: img(dataUrl) }), cfg);
  assert.equal(ok.messages[0].content[1].image_url.url, dataUrl);

  assert.throws(() => sanitizeChatBody(chatBody({ messages: img(dataUrl) }), cfg),
    (e) => e.status === 400, 'text model cannot take images');
  assert.throws(() => sanitizeChatBody(chatBody({ model: cfg.visionModel, messages: img('https://example.com/x.jpg') }), cfg),
    (e) => e.status === 400, 'remote image URLs are rejected');
  assert.throws(() => sanitizeChatBody(chatBody({ model: cfg.visionModel, messages: [...img(dataUrl), ...img(dataUrl)] }), cfg),
    (e) => e.status === 400, 'only one image');
  assert.throws(() => sanitizeChatBody(chatBody({ model: cfg.visionModel, messages: img('data:image/jpeg;base64,' + 'A'.repeat(cfg.maxImageChars)) }), cfg),
    (e) => e.status === 413);
  assert.throws(() => sanitizeChatBody(chatBody({ model: cfg.visionModel, messages: [{ role: 'user', content: [] }] }), cfg));
});

// ── rate limit ───────────────────────────────────────

test('rate limit: blocks after max hits within the window, resets after', async () => {
  const opts = { windowMs: 1000, max: 2 };
  assert.equal((await hitRateLimit('1.2.3.4', opts, 0)).ok, true);
  assert.equal((await hitRateLimit('1.2.3.4', opts, 10)).ok, true);
  const blocked = await hitRateLimit('1.2.3.4', opts, 20);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.retryAfter, 1);
  assert.equal((await hitRateLimit('5.6.7.8', opts, 20)).ok, true);
  assert.equal((await hitRateLimit('1.2.3.4', opts, 1001)).ok, true);
});

test('chat: the server key is rate limited per IP', async () => {
  process.env.GROQ_API_KEY = 'server-key';
  process.env.RATE_MAX = '1';
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response(JSON.stringify({ choices: [] }), { status: 200 });
  };
  try {
    const req = (headers = {}) => ({ method: 'POST', headers, body: chatBody(), ip: '9.9.9.9' });

    const first = mockRes();
    await handleChat(req(), first);
    assert.equal(first.statusCode, 200);

    const second = mockRes();
    await handleChat(req(), second);
    assert.equal(second.statusCode, 429);
    assert.ok(second.headers['retry-after']);

    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('config: default models are ones Groq still serves to regular accounts', () => {
  const cfg = getConfig();
  assert.deepEqual(cfg.allowedModels, ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
  assert.equal(cfg.visionModel, 'qwen/qwen3.8-27b');
});

test('groq: reasoning models get options that keep the reply as plain JSON', () => {
  assert.deepEqual(groqModelOptions('openai/gpt-oss-120b'), { reasoning_effort: 'low', include_reasoning: false });
  assert.deepEqual(groqModelOptions('openai/gpt-oss-20b'), { reasoning_effort: 'low', include_reasoning: false });
  assert.deepEqual(groqModelOptions('qwen/qwen3.8-27b'), { reasoning_effort: 'none' });
  assert.deepEqual(groqModelOptions('some-other-model'), {});
});

test('chat: Groq requests carry the model options', async () => {
  process.env.GROQ_API_KEY = 'server-key';
  const realFetch = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (_url, init) => {
    sent.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ choices: [] }), { status: 200 });
  };
  try {
    await handleChat({ method: 'POST', headers: {}, body: chatBody(), ip: '7.7.7.7' }, mockRes());
    assert.equal(sent[0].reasoning_effort, 'low');
    assert.equal(sent[0].include_reasoning, false);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('chat: no key anywhere → 401', async () => {
  const res = mockRes();
  await handleChat({ method: 'POST', headers: {}, body: chatBody() }, res);
  assert.equal(res.statusCode, 401);
});

test('stt: validates raw audio size and forwards the declared type', async () => {
  process.env.GROQ_API_KEY = 'server-key';
  const big = mockRes();
  await handleStt({ method: 'POST', headers: {}, body: Buffer.alloc(getConfig().maxAudioBytes + 1) }, big);
  assert.equal(big.statusCode, 413);

  const tiny = mockRes();
  await handleStt({ method: 'POST', headers: {}, body: Buffer.alloc(10) }, tiny);
  assert.equal(tiny.statusCode, 400);

  const legacy = mockRes();
  await handleStt({ method: 'POST', headers: {}, body: { audio: 'A'.repeat(5000) } }, legacy);
  assert.equal(legacy.statusCode, 400, 'base64 JSON bodies are no longer accepted');

  const realFetch = globalThis.fetch;
  let sent;
  let sentLanguage;
  globalThis.fetch = async (_url, init) => {
    sent = init.body.get('file');
    sentLanguage = init.body.get('language');
    return new Response(JSON.stringify({ text: 'hello' }), { status: 200 });
  };
  try {
    const ok = mockRes();
    await handleStt({ method: 'POST', headers: { 'x-audio-type': 'audio/mp4' }, body: Buffer.alloc(2000), ip: '1.1.1.1' }, ok);
    assert.equal(ok.statusCode, 200);
    assert.deepEqual(ok.body, { text: 'hello' });
    assert.equal(sent.type, 'audio/mp4');
    assert.equal(sent.name, 'audio.mp4');
    assert.equal(sentLanguage, 'es');
  } finally {
    globalThis.fetch = realFetch;
  }
});

// ── solo la clave del servidor ───────────────────────

test('una clave propia en X-Api-Key no saltea el límite ni la lista de modelos', async () => {
  process.env.GROQ_API_KEY = 'server-key';
  process.env.RATE_MAX = '1';
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response(JSON.stringify({ choices: [] }), { status: 200 }); };
  try {
    const req = (body) => ({ method: 'POST', headers: { 'x-api-key': 'user-key' }, body, ip: '8.8.8.8' });

    const fuera = mockRes();
    await handleChat(req(chatBody({ model: 'some-huge-model' })), fuera);
    assert.ok([400, 403].includes(fuera.statusCode), 'el modelo fuera de la lista se rechaza igual');
    assert.equal(calls, 0);

    await handleChat(req(chatBody()), mockRes());
    const segundo = mockRes();
    await handleChat(req(chatBody()), segundo);
    assert.equal(segundo.statusCode, 429, 'el límite por IP también vale con X-Api-Key');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('stt siempre pide español a Whisper', async () => {
  process.env.GROQ_API_KEY = 'server-key';
  const realFetch = globalThis.fetch;
  let language;
  globalThis.fetch = async (_url, init) => { language = init.body.get('language'); return new Response(JSON.stringify({ text: 'hola' }), { status: 200 }); };
  try {
    await handleStt({ method: 'POST', headers: { 'x-stt-language': 'en' }, body: Buffer.alloc(2000), ip: '2.2.2.2' }, mockRes());
    assert.equal(language, 'es');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('un pedido con X-Provider: local va a Groq', async () => {
  process.env.GROQ_API_KEY = 'server-key';
  const realFetch = globalThis.fetch;
  let url;
  globalThis.fetch = async (u) => { url = String(u); return new Response(JSON.stringify({ choices: [] }), { status: 200 }); };
  try {
    await handleChat({ method: 'POST', headers: { 'x-provider': 'local', 'x-local-url': 'http://localhost:1234' }, body: chatBody(), ip: '3.3.3.3' }, mockRes());
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
  } finally {
    globalThis.fetch = realFetch;
  }
});

// ── clave propia cargada en Configuración ────────────

const CLAVE_PROPIA = 'gsk_' + 'a'.repeat(52);

test('sin clave en el servidor, el chat usa la clave propia de X-Groq-Key', async () => {
  const realFetch = globalThis.fetch;
  let auth;
  globalThis.fetch = async (_url, init) => { auth = init.headers.Authorization; return new Response(JSON.stringify({ choices: [] }), { status: 200 }); };
  try {
    const res = mockRes();
    await handleChat({ method: 'POST', headers: { 'x-groq-key': CLAVE_PROPIA }, body: chatBody(), ip: '6.6.6.6' }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(auth, `Bearer ${CLAVE_PROPIA}`);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('la clave del servidor tiene prioridad sobre la propia', async () => {
  process.env.GROQ_API_KEY = 'server-key';
  const realFetch = globalThis.fetch;
  let auth;
  globalThis.fetch = async (_url, init) => { auth = init.headers.Authorization; return new Response(JSON.stringify({ choices: [] }), { status: 200 }); };
  try {
    await handleChat({ method: 'POST', headers: { 'x-groq-key': CLAVE_PROPIA }, body: chatBody(), ip: '5.5.5.5' }, mockRes());
    assert.equal(auth, 'Bearer server-key');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('una clave propia que no parece de Groq da 401 sin llamar a Groq', async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response('{}', { status: 200 }); };
  try {
    const res = mockRes();
    await handleChat({ method: 'POST', headers: { 'x-groq-key': 'cualquier cosa' }, body: chatBody(), ip: '4.4.4.4' }, res);
    assert.equal(res.statusCode, 401);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('el dictado también usa la clave propia', async () => {
  const realFetch = globalThis.fetch;
  let auth;
  globalThis.fetch = async (_url, init) => { auth = init.headers.Authorization; return new Response(JSON.stringify({ text: 'hola' }), { status: 200 }); };
  try {
    const res = mockRes();
    await handleStt({ method: 'POST', headers: { 'x-groq-key': CLAVE_PROPIA }, body: Buffer.alloc(2000), ip: '3.3.3.3' }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(auth, `Bearer ${CLAVE_PROPIA}`);
  } finally {
    globalThis.fetch = realFetch;
  }
});

// ── contraseña de acceso (ACCESO_CODIGO) ─────────────

const respuestaGroq = async () => new Response(JSON.stringify({ choices: [] }), { status: 200 });

test('con ACCESO_CODIGO, el chat sin la contraseña da 403 y no llama a Groq', async () => {
  process.env.GROQ_API_KEY = 'server-key';
  process.env.ACCESO_CODIGO = 'secreta-larga';
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return respuestaGroq(); };
  try {
    const sin = mockRes();
    await handleChat({ method: 'POST', headers: {}, body: chatBody(), ip: '2.2.2.1' }, sin);
    assert.equal(sin.statusCode, 403);
    const mal = mockRes();
    await handleChat({ method: 'POST', headers: { 'x-acceso': 'otra' }, body: chatBody(), ip: '2.2.2.2' }, mal);
    assert.equal(mal.statusCode, 403);
    assert.equal(calls, 0);
    const bien = mockRes();
    await handleChat({ method: 'POST', headers: { 'x-acceso': 'secreta-larga' }, body: chatBody(), ip: '2.2.2.3' }, bien);
    assert.equal(bien.statusCode, 200);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('el dictado también pide la contraseña', async () => {
  process.env.GROQ_API_KEY = 'server-key';
  process.env.ACCESO_CODIGO = 'secreta-larga';
  const res = mockRes();
  await handleStt({ method: 'POST', headers: {}, body: Buffer.alloc(2000), ip: '2.2.2.4' }, res);
  assert.equal(res.statusCode, 403);
});

test('biblioteca: sin ACCESO_CODIGO en el servidor queda abierta', async () => {
  const res = mockRes();
  await handleBiblioteca({ method: 'GET', headers: {} }, res, { cargar: async () => [{ id: 'SD.001' }] });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { articulos: [{ id: 'SD.001' }] });
});

test('biblioteca: contraseña mala 403, buena 200 con los artículos y sin caché pública', async () => {
  process.env.ACCESO_CODIGO = 'secreta-larga';
  const articulos = [{ id: 'SD.001', titulo: 'Uno', paginas: [8, 11], texto: 't', soloDiagrama: false }];
  const mal = mockRes();
  await handleBiblioteca({ method: 'GET', headers: { 'x-acceso': 'secreta-larg' } }, mal, { cargar: async () => articulos });
  assert.equal(mal.statusCode, 403);
  const bien = mockRes();
  await handleBiblioteca({ method: 'GET', headers: { 'x-acceso': 'secreta-larga' } }, bien, { cargar: async () => articulos });
  assert.equal(bien.statusCode, 200);
  assert.deepEqual(bien.body, { articulos });
  assert.match(bien.headers['cache-control'], /private/);
});

test('biblioteca: el endpoint real sirve los 213 artículos de lib/biblioteca', async () => {
  process.env.ACCESO_CODIGO = 'secreta-larga';
  const res = mockRes();
  await handleBiblioteca({ method: 'GET', headers: { 'x-acceso': 'secreta-larga' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.articulos.length, 213);
});

test('biblioteca: un diagrama sale como imagen solo con la contraseña', async () => {
  process.env.ACCESO_CODIGO = 'secreta-larga';
  const sin = mockRes();
  await handleBiblioteca({ method: 'GET', headers: {}, query: { diagrama: 'SD.001-1.webp' } }, sin);
  assert.equal(sin.statusCode, 403);
  const bien = mockRes();
  await handleBiblioteca({ method: 'GET', headers: { 'x-acceso': 'secreta-larga' }, query: { diagrama: 'SD.001-1.webp' } }, bien);
  assert.equal(bien.statusCode, 200);
  assert.equal(bien.headers['content-type'], 'image/webp');
  assert.ok(Buffer.isBuffer(bien.body) && bien.body.length > 1000);
});

test('biblioteca: un nombre de diagrama raro (../) da 400', async () => {
  process.env.ACCESO_CODIGO = 'secreta-larga';
  for (const malo of ['../articulos.json', 'SD.001-1.png', 'x']) {
    const res = mockRes();
    await handleBiblioteca({ method: 'GET', headers: { 'x-acceso': 'secreta-larga' }, query: { diagrama: malo } }, res);
    assert.equal(res.statusCode, 400, malo);
  }
});

test('biblioteca: si hay traducción en lib/biblioteca/es, el artículo la trae en es', async () => {
  const { writeFileSync, unlinkSync } = await import('node:fs');
  const archivo = new URL('../lib/biblioteca/es/SD.001.json', import.meta.url);
  writeFileSync(archivo, JSON.stringify({ id: 'SD.001', titulo: 'Título de prueba', texto: 'Texto de prueba' }));
  try {
    const res = mockRes();
    await handleBiblioteca({ method: 'GET', headers: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.articulos[0].es, { titulo: 'Título de prueba', texto: 'Texto de prueba' });
    assert.equal(res.body.articulos[1].es, undefined);
  } finally {
    unlinkSync(archivo);
  }
});
