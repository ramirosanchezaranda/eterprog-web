// ── Rate limiting for the shared server key ────────────────────────────────
// Fixed-window counter per client IP. Uses Upstash Redis (or Vercel KV, which
// speaks the same REST API) when configured, so the limit holds across
// serverless instances. Without it we fall back to in-memory counters, which
// are exact on a single Node process but only best-effort on Vercel.

const memory = new Map(); // key -> { count, resetAt }

function memoryHit(key, windowMs, now) {
  let entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    memory.set(key, entry);
  }
  entry.count += 1;

  if (memory.size > 10_000) {
    for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
  }
  return entry;
}

async function upstashHit({ url, token }, key, windowMs, now) {
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const redisKey = `eterprog:rl:${key}:${windowStart}`;
  const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([
      ['INCR', redisKey],
      ['PEXPIRE', redisKey, String(windowMs)],
    ]),
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);
  const [incr] = await res.json();
  if (incr?.error) throw new Error(incr.error);
  return { count: Number(incr.result), resetAt: windowStart + windowMs };
}

/**
 * Count one request for `key`. Returns { ok, retryAfter } where retryAfter is
 * in seconds (only meaningful when ok is false).
 */
export async function hitRateLimit(key, { windowMs, max, upstash }, now = Date.now()) {
  let entry;
  if (upstash?.url && upstash?.token) {
    try {
      entry = await upstashHit(upstash, key, windowMs, now);
    } catch (err) {
      console.warn('[rate-limit] Upstash unavailable, using memory:', err.message);
    }
  }
  if (!entry) entry = memoryHit(key, windowMs, now);

  const ok = entry.count <= max;
  const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return { ok, retryAfter };
}

export function _resetMemoryRateLimit() {
  memory.clear();
}
