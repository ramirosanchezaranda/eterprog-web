import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { getConfig } from '../lib/config.js';
import { hitRateLimit, _resetMemoryRateLimit } from '../lib/rate-limit.js';
import {
  HttpError,
  isOriginAllowed,
  resolveLocalUrl,
  sanitizeChatBody,
  groqModelOptions,
  handleChat,
  handleStt,
  withApi,
} from '../lib/handlers.js';

const ENV_KEYS = ['VERCEL', 'NODE_ENV', 'ALLOWED_ORIGINS', 'ALLOW_LOCAL_PROVIDER', 'GROQ_API_KEY', 'RATE_MAX', 'LOCAL_LLM_HOSTS'];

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

test('config: dev allows the Vite origin and the local provider', () => {
  const cfg = getConfig();
  assert.ok(cfg.allowedOrigins.includes('http://localhost:5173'));
  assert.equal(cfg.localProviderEnabled, true);
});

test('config: on Vercel no extra origins and no local provider by default', () => {
  process.env.VERCEL = '1';
  const cfg = getConfig();
  assert.deepEqual(cfg.allowedOrigins, []);
  assert.equal(cfg.localProviderEnabled, false);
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

// ── local provider (SSRF guard) ──────────────────────

test('local url: loopback allowed, other hosts rejected', () => {
  const cfg = getConfig();
  assert.equal(resolveLocalUrl('http://localhost:1234/', cfg), 'http://localhost:1234/v1/chat/completions');
  assert.equal(resolveLocalUrl('http://127.0.0.1:11434', cfg), 'http://127.0.0.1:11434/v1/chat/completions');
  assert.throws(() => resolveLocalUrl('http://169.254.169.254', cfg), HttpError);
  assert.throws(() => resolveLocalUrl('file:///etc/passwd', cfg), HttpError);
  assert.throws(() => resolveLocalUrl('http://localhost.evil.example', cfg), HttpError);
});

test('local url: extra hosts via LOCAL_LLM_HOSTS', () => {
  process.env.LOCAL_LLM_HOSTS = '192.168.1.50';
  assert.equal(resolveLocalUrl('http://192.168.1.50:1234', getConfig()), 'http://192.168.1.50:1234/v1/chat/completions');
});

test('local url: disabled in production', () => {
  process.env.VERCEL = '1';
  assert.throws(() => resolveLocalUrl('http://localhost:1234', getConfig()), (e) => e.status === 403);
});

// ── chat body sanitation ─────────────────────────────

test('sanitize: shared key only allows listed models', () => {
  const cfg = getConfig();
  assert.throws(() => sanitizeChatBody(chatBody({ model: 'some-huge-model' }), cfg, { restrictModel: true }),
    (e) => e.status === 400);
  assert.equal(sanitizeChatBody(chatBody({ model: 'some-huge-model' }), cfg, { restrictModel: false }).model,
    'some-huge-model');
});

test('sanitize: caps max_tokens, clamps temperature and drops unknown fields', () => {
  const out = sanitizeChatBody(chatBody({ max_tokens: 999_999, temperature: 9, tools: [{}], n: 50 }),
    getConfig(), { restrictModel: true });
  assert.equal(out.max_tokens, 2048);
  assert.equal(out.temperature, 2);
  assert.equal(out.tools, undefined);
  assert.equal(out.n, undefined);
});

test('sanitize: rejects bad roles, too many messages and oversized input', () => {
  const cfg = getConfig();
  assert.throws(() => sanitizeChatBody(chatBody({ messages: [{ role: 'tool', content: 'x' }] }), cfg, { restrictModel: false }));
  const many = Array.from({ length: cfg.maxMessages + 1 }, () => ({ role: 'user', content: 'x' }));
  assert.throws(() => sanitizeChatBody(chatBody({ messages: many }), cfg, { restrictModel: false }), (e) => e.status === 413);
  const huge = [{ role: 'user', content: 'x'.repeat(cfg.maxInputChars + 1) }];
  assert.throws(() => sanitizeChatBody(chatBody({ messages: huge }), cfg, { restrictModel: false }), (e) => e.status === 413);
});

test('sanitize: one inline image allowed, only with the vision model on the shared key', () => {
  const cfg = getConfig();
  const img = (url) => [{ role: 'user', content: [{ type: 'text', text: 'what is this?' }, { type: 'image_url', image_url: { url } }] }];
  const dataUrl = 'data:image/jpeg;base64,AAAA';

  const ok = sanitizeChatBody(chatBody({ model: cfg.visionModel, messages: img(dataUrl) }), cfg, { restrictModel: true });
  assert.equal(ok.messages[0].content[1].image_url.url, dataUrl);

  assert.throws(() => sanitizeChatBody(chatBody({ messages: img(dataUrl) }), cfg, { restrictModel: true }),
    (e) => e.status === 400, 'text model cannot take images with the shared key');
  assert.throws(() => sanitizeChatBody(chatBody({ model: cfg.visionModel, messages: img('https://example.com/x.jpg') }), cfg, { restrictModel: true }),
    (e) => e.status === 400, 'remote image URLs are rejected');
  assert.throws(() => sanitizeChatBody(chatBody({ model: cfg.visionModel, messages: [...img(dataUrl), ...img(dataUrl)] }), cfg, { restrictModel: true }),
    (e) => e.status === 400, 'only one image');
  assert.throws(() => sanitizeChatBody(chatBody({ model: cfg.visionModel, messages: img('data:image/jpeg;base64,' + 'A'.repeat(cfg.maxImageChars)) }), cfg, { restrictModel: true }),
    (e) => e.status === 413);
  assert.throws(() => sanitizeChatBody(chatBody({ model: cfg.visionModel, messages: [{ role: 'user', content: [] }] }), cfg, { restrictModel: true }));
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

test('chat: shared key is rate limited per IP; own key is not', async () => {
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

    const own = mockRes();
    await handleChat(req({ 'x-api-key': 'user-key' }), own);
    assert.equal(own.statusCode, 200);
    assert.equal(calls, 2);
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

test('chat: Groq requests carry the model options; local requests do not', async () => {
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

    await handleChat({ method: 'POST', headers: { 'x-provider': 'local', 'x-local-url': 'http://localhost:1234' }, body: chatBody(), ip: '7.7.7.8' }, mockRes());
    assert.equal(sent[1].reasoning_effort, undefined);
    assert.equal(sent[1].include_reasoning, undefined);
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
    assert.equal(sentLanguage, null, 'no language header → auto-detect');

    await handleStt({ method: 'POST', headers: { 'x-stt-language': 'ja' }, body: Buffer.alloc(2000), ip: '1.1.1.2' }, mockRes());
    assert.equal(sentLanguage, 'ja');
    await handleStt({ method: 'POST', headers: { 'x-stt-language': 'xx' }, body: Buffer.alloc(2000), ip: '1.1.1.3' }, mockRes());
    assert.equal(sentLanguage, null, 'unknown languages are ignored');
  } finally {
    globalThis.fetch = realFetch;
  }
});
