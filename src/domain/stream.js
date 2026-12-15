// ── Streaming helpers (pure, shared by chat.js and main.js) ────────────────

/**
 * Parse Server-Sent Events from a text buffer. Returns the content deltas
 * found in complete lines plus the unfinished tail to prepend next time.
 */
export function parseSseChunk(buffer) {
  const lines = buffer.split('\n');
  const rest = lines.pop() || '';
  const deltas = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) continue;
    const data = trimmed.slice(5).trim();
    if (!data || data === '[DONE]') continue;
    try {
      const delta = JSON.parse(data).choices?.[0]?.delta?.content;
      if (delta) deltas.push(delta);
    } catch {
      // Skip malformed chunks
    }
  }

  return { deltas, rest };
}

/**
 * Try to extract the "reply" field from a partial streamed JSON buffer so we
 * can show progressive text to the user instead of three dots forever.
 * Returns empty string while the key hasn't appeared yet.
 */
export function extractPartialReply(buffer) {
  if (!buffer || typeof buffer !== 'string') return '';
  const keyIdx = buffer.indexOf('"reply"');
  if (keyIdx < 0) return '';

  // Find the opening quote of the value
  const afterKey = buffer.slice(keyIdx + 7);
  const colonIdx = afterKey.indexOf(':');
  if (colonIdx < 0) return '';

  const tail = afterKey.slice(colonIdx + 1);
  const openQuote = tail.indexOf('"');
  if (openQuote < 0) return '';

  let out = '';
  for (let i = openQuote + 1; i < tail.length; i++) {
    const c = tail[i];
    if (c === '\\') {
      const next = tail[i + 1];
      if (next === 'n') out += '\n';
      else if (next === 't') out += '\t';
      else if (next === '"') out += '"';
      else if (next === '\\') out += '\\';
      else if (next) out += next;
      i++;
      continue;
    }
    if (c === '"') return out; // closing quote reached
    out += c;
  }
  return out; // still streaming — partial string
}

