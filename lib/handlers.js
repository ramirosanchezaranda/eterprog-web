import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { unirTraducciones } from './biblioteca/traduccion.js';
// ── API handlers shared by server.js (Express) and api/*.js (Vercel) ──────
// Handlers use the Node req/res API that both runtimes provide
// (req.headers, req.body, res.status().json(), res.setHeader, res.write).

import { getConfig, isVercel } from './config.js';
import { hitRateLimit } from './rate-limit.js';

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_STT_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const ROLES = new Set(['system', 'user', 'assistant']);

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ── CORS / origin check ──────────────────────────────

/**
 * Same-origin requests and origins in ALLOWED_ORIGINS are accepted. Requests
 * without an Origin header (curl, server-to-server) pass here — the rate
 * limit and model allow-list are what protect the shared key from them.
 */
export function isOriginAllowed(origin, host, allowedOrigins) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  try {
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

function applyCors(req, res, methods, cfg) {
  const origin = req.headers.origin || '';
  if (!isOriginAllowed(origin, req.headers.host, cfg.allowedOrigins)) return false;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', [...methods, 'OPTIONS'].join(', '));
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Audio-Type, X-Groq-Key, X-Acceso');
  return true;
}

// ── Helpers ──────────────────────────────────────────

export function getClientIp(req) {
  if (isVercel()) {
    const fwd = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '');
    const ip = fwd.split(',')[0].trim();
    if (ip) return ip;
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

// Formato de las claves de Groq: lo demás se rechaza sin llamar a Groq.
const CLAVE_GROQ = /^gsk_[A-Za-z0-9]{20,100}$/;

/** Compara la contraseña recibida sin filtrar por tiempo cuánto coincide. */
function accesoValido(req, codigo) {
  const recibido = String(req.headers?.['x-acceso'] ?? '');
  const a = createHash('sha256').update(recibido).digest();
  const b = createHash('sha256').update(codigo).digest();
  return timingSafeEqual(a, b);
}

/** Si el servidor tiene ACCESO_CODIGO, sin la contraseña no se usa el profe ni la biblioteca. */
function exigirAcceso(req, cfg) {
  if (cfg.accesoCodigo && !accesoValido(req, cfg.accesoCodigo)) throw new HttpError(403, 'acceso');
}

/** La clave del servidor y, si no hay, la que el alumno cargó en Configuración (X-Groq-Key). */
function claveGroq(req, cfg) {
  if (cfg.groqKey) return cfg.groqKey;
  const propia = String(req.headers?.['x-groq-key'] ?? '').trim();
  if (CLAVE_GROQ.test(propia)) return propia;
  throw new HttpError(401, 'No API key configured on the server.');
}

/** Throws 429 when a client IP exceeds the rate limit on the server key. */
async function enforceRateLimit(req, res, cfg) {
  const { ok, retryAfter } = await hitRateLimit(getClientIp(req), {
    windowMs: cfg.rateWindowMs,
    max: cfg.rateMax,
    upstash: cfg.upstash,
  });
  if (!ok) {
    res.setHeader('Retry-After', String(retryAfter));
    throw new HttpError(429,
      `Rate limit exceeded. Try again in ${retryAfter}s.`);
  }
}

const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/**
 * Message content is either a string or (for image requests) an array of
 * OpenAI-style parts. Only inline data: images are accepted, so the upstream
 * never fetches a URL chosen by the client.
 */
function sanitizeContent(content, cfg, counters) {
  if (typeof content === 'string') {
    counters.chars += content.length;
    return content;
  }
  if (!Array.isArray(content) || content.length === 0) {
    throw new HttpError(400, 'Invalid message in history.');
  }
  return content.map((part) => {
    if (part?.type === 'text' && typeof part.text === 'string') {
      counters.chars += part.text.length;
      return { type: 'text', text: part.text };
    }
    const url = part?.type === 'image_url' ? part.image_url?.url : null;
    if (typeof url !== 'string' || !IMAGE_DATA_URL.test(url)) {
      throw new HttpError(400, 'Images must be sent as JPEG, PNG or WebP data URLs.');
    }
    if (url.length > cfg.maxImageChars) throw new HttpError(413, 'Image too large.');
    counters.images += 1;
    return { type: 'image_url', image_url: { url } };
  });
}

/**
 * Rebuild the chat body from known fields only, with server-side caps.
 * The allow-list always applies: text requests may use ALLOWED_MODELS,
 * image requests only VISION_MODEL.
 */
export function sanitizeChatBody(body, cfg) {
  if (!body || typeof body !== 'object') throw new HttpError(400, 'Invalid request body.');

  const model = typeof body.model === 'string' ? body.model.trim() : '';
  if (!model) throw new HttpError(400, 'Missing model.');

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    throw new HttpError(400, 'Missing messages.');
  }
  if (body.messages.length > cfg.maxMessages) {
    throw new HttpError(413, `Too many messages (max ${cfg.maxMessages}).`);
  }

  const counters = { chars: 0, images: 0 };
  const messages = body.messages.map((m) => {
    if (!m || !ROLES.has(m.role)) throw new HttpError(400, 'Invalid message in history.');
    return { role: m.role, content: sanitizeContent(m.content, cfg, counters) };
  });
  if (counters.chars > cfg.maxInputChars) {
    throw new HttpError(413, 'Conversation too long. End the session and start a new one.');
  }
  if (counters.images > 1) throw new HttpError(400, 'Only one image per request.');

  const allowed = counters.images ? [cfg.visionModel] : cfg.allowedModels;
  if (!allowed.includes(model)) {
    throw new HttpError(400, `Model "${model}" is not available. Pick one of: ${allowed.join(', ')}.`);
  }

  const temperature = Number(body.temperature);
  const maxTokens = Number(body.max_tokens);

  return {
    model,
    messages,
    temperature: Number.isFinite(temperature) ? Math.min(2, Math.max(0, temperature)) : 0.7,
    max_tokens: Number.isFinite(maxTokens) && maxTokens > 0
      ? Math.min(cfg.maxTokens, Math.floor(maxTokens))
      : cfg.maxTokens,
    stream: body.stream === true,
    // Modo JSON de Groq: el modelo devuelve un objeto JSON válido (lo usa la corrección del diagnóstico).
    ...(body.response_format?.type === 'json_object' ? { response_format: { type: 'json_object' } } : {}),
  };
}

/**
 * Extra options for Groq reasoning models. The app expects plain JSON in
 * `content`, so reasoning is kept short and out of the reply:
 * - GPT-OSS: low effort, and the reasoning text is not returned.
 * - Qwen 3.x: reasoning off (otherwise it may arrive as <think> in content).
 */
export function groqModelOptions(model) {
  const id = String(model || '');
  if (id.startsWith('openai/gpt-oss')) return { reasoning_effort: 'low', include_reasoning: false };
  if (id.startsWith('qwen/qwen3')) return { reasoning_effort: 'none' };
  return {};
}

function sendError(res, err, label) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  console.error(`[${label}] error:`, err?.message || err);
  return res.status(502).json({ error: 'Upstream request failed. Try again in a moment.' });
}

// ── Handlers ─────────────────────────────────────────

export function handleConfig(_req, res) {
  const cfg = getConfig();
  res.json({
    hasServerKey: !!cfg.groqKey,
    rateLimit: { windowMs: cfg.rateWindowMs, max: cfg.rateMax },
    allowedModels: cfg.allowedModels,
    visionModel: cfg.visionModel,
  });
}

export async function handleChat(req, res) {
  const cfg = getConfig();
  try {
    exigirAcceso(req, cfg);
    const clave = claveGroq(req, cfg);
    const body = sanitizeChatBody(req.body, cfg);
    await enforceRateLimit(req, res, cfg);
    Object.assign(body, groqModelOptions(body.model));

    const upstream = await fetch(GROQ_CHAT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${clave}` },
      body: JSON.stringify(body),
    });

    if (!upstream.ok) {
      const err = await upstream.text();
      return res.status(upstream.status).json({ error: err });
    }

    if (!body.stream) {
      return res.json(await upstream.json());
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(decoder.decode(value, { stream: true }));
    }
    res.end();
  } catch (err) {
    if (res.headersSent) return res.end();
    sendError(res, err, 'chat');
  }
}

function audioExtension(mimeType = '') {
  if (mimeType.includes('webm')) return 'webm';
  if (mimeType.includes('mp4')) return 'mp4';
  if (mimeType.includes('ogg')) return 'ogg';
  return 'wav';
}

export async function handleStt(req, res) {
  const cfg = getConfig();
  try {
    exigirAcceso(req, cfg);
    const clave = claveGroq(req, cfg);

    // Raw audio bytes sent as application/octet-stream (Express: express.raw,
    // Vercel: parsed into a Buffer). The real audio type travels in X-Audio-Type.
    const audio = req.body;
    if (!Buffer.isBuffer(audio) || audio.length < 1000) {
      throw new HttpError(400, 'Recording too short — hold the button longer.');
    }
    if (audio.length > cfg.maxAudioBytes) {
      throw new HttpError(413, 'Recording too long — keep each turn under a minute.');
    }
    await enforceRateLimit(req, res, cfg);

    const mimeType = String(req.headers['x-audio-type'] || '');
    const type = mimeType.startsWith('audio/') ? mimeType : 'audio/webm';
    const file = new File([audio], `audio.${audioExtension(type)}`, { type });
    const formData = new FormData();
    formData.append('file', file);
    formData.append('model', 'whisper-large-v3');
    formData.append('language', 'es');
    formData.append('response_format', 'json');

    const upstream = await fetch(GROQ_STT_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${clave}` },
      body: formData,
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      console.error(`[stt] Groq error ${upstream.status}`);
      let msg = 'Transcription failed';
      try {
        msg = JSON.parse(errText)?.error?.message || msg;
      } catch {}
      return res.status(upstream.status).json({ error: msg });
    }

    res.json(await upstream.json());
  } catch (err) {
    sendError(res, err, 'stt');
  }
}

/**
 * Wrap a handler with the origin check, OPTIONS preflight and method guard.
 * Used by both the Vercel functions and the Express routes.
 */
export function withApi(handler, methods) {
  return async function apiHandler(req, res) {
    const cfg = getConfig();
    if (!applyCors(req, res, methods, cfg)) {
      return res.status(403).json({ error: 'Origin not allowed' });
    }
    if (req.method === 'OPTIONS') return res.status(204).end();
    if (!methods.includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
    return handler(req, res);
  };
}

// ── Biblioteca de System Design (ByteByteGo): abierta; con ACCESO_CODIGO pide la contraseña ─────────
// El JSON vive en lib/ para que lo empaquete la función y nunca quede en los archivos públicos.
// Con las traducciones de lib/biblioteca/es/ (si las hay) en el campo es de cada artículo.
async function cargarArticulos() {
  const articulos = (await import('./biblioteca/articulos.json', { with: { type: 'json' } })).default;
  const carpeta = new URL('./biblioteca/es/', import.meta.url);
  const archivos = (await readdir(carpeta).catch(() => [])).filter(f => /^SD\.\d{3}\.json$/.test(f));
  const traducciones = await Promise.all(archivos.map(async f => JSON.parse(await readFile(new URL(f, carpeta), 'utf8'))));
  return unirTraducciones(articulos, traducciones);
}

export async function handleBiblioteca(req, res, { cargar = cargarArticulos } = {}) {
  const cfg = getConfig();
  try {
    exigirAcceso(req, cfg);
    const diagrama = req.query?.diagrama;
    if (diagrama !== undefined) {
      // solo nombres como SD.001-1.webp: nada de rutas
      if (!/^SD\.\d{3}-\d{1,2}\.webp$/.test(String(diagrama))) throw new HttpError(400, 'Diagrama inválido.');
      const imagen = await readFile(new URL(`./biblioteca/diagramas/${diagrama}`, import.meta.url)).catch(() => null);
      if (!imagen) throw new HttpError(404, 'No existe ese diagrama.');
      res.setHeader('Content-Type', 'image/webp');
      res.setHeader('Cache-Control', 'private, max-age=604800, immutable');
      return res.status(200).send(imagen);
    }
    const articulos = await cargar();
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.status(200).json({ articulos });
  } catch (err) {
    return sendError(res, err, 'biblioteca');
  }
}
