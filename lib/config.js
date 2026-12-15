// ── Server configuration (shared by server.js and api/*.js) ──────────────
// Everything is read from env at call time so tests can tweak process.env.

const DEV_ORIGINS = ['http://localhost:5173', 'http://localhost:3001'];

// Models the shared server key is allowed to spend on. Requests that bring
// their own X-Api-Key can pick any model (it's their quota).
// Groq moved the Llama 3.x models to Enterprise-only access and retired Llama 4
// Scout, so the defaults are the GPT-OSS models and Qwen 3.8 for images.
const DEFAULT_GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const DEFAULT_VISION_MODEL = 'qwen/qwen3.8-27b';

function list(value) {
  return String(value || '').split(',').map(s => s.trim()).filter(Boolean);
}

function int(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function isVercel() {
  return !!process.env.VERCEL;
}

export function isProduction() {
  return isVercel() || process.env.NODE_ENV === 'production';
}

export function getConfig() {
  const env = process.env;
  const allowedOrigins = list(env.ALLOWED_ORIGINS);

  return {
    groqKey: env.GROQ_API_KEY || '',
    // Same-origin requests are always accepted; this list adds extra origins.
    // In dev (no env, not production) the Vite dev server is allowed.
    allowedOrigins: allowedOrigins.length || isProduction() ? allowedOrigins : DEV_ORIGINS,
    rateWindowMs: int(env.RATE_WINDOW_MS, 60_000),
    rateMax: int(env.RATE_MAX, 30),
    allowedModels: list(env.ALLOWED_MODELS).length ? list(env.ALLOWED_MODELS) : DEFAULT_GROQ_MODELS,
    // Model used for image requests (Word Cam). The shared key may use it
    // only for requests that carry an image.
    visionModel: env.VISION_MODEL || DEFAULT_VISION_MODEL,
    maxImageChars: int(env.MAX_IMAGE_CHARS, 3_000_000),
    maxTokens: int(env.MAX_TOKENS, 2048),
    maxMessages: int(env.MAX_MESSAGES, 80),
    maxInputChars: int(env.MAX_INPUT_CHARS, 120_000),
    // A minute of Opus audio is well under 1 MB; Vercel rejects bodies over 4.5 MB.
    maxAudioBytes: int(env.MAX_AUDIO_BYTES, 3_000_000),
    // Proxying to a "local" LLM makes the server fetch a client-supplied URL.
    // Only allowed off-production, and only to loopback (or LOCAL_LLM_HOSTS).
    localProviderEnabled: env.ALLOW_LOCAL_PROVIDER
      ? env.ALLOW_LOCAL_PROVIDER === 'true'
      : !isProduction(),
    localHosts: ['localhost', '127.0.0.1', '[::1]', ...list(env.LOCAL_LLM_HOSTS)],
    upstash: {
      url: env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || '',
      token: env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || '',
    },
  };
}
