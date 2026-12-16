// ── Chat / LLM module ────────────────────────────────

import { buildSystemPrompt, buildSummaryPrompt, SESSION_KICKOFF } from './prompts.js';
import {
  extractFirstJsonObject,
  normalizeTurnOutput,
  validateTurnOutput,
  normalizeSummaryOutput,
  validateSummaryOutput,
} from './domain/contracts.js';
import { parseSseChunk } from './domain/stream.js';
import { apiUrl } from './api.js';

let conversationHistory = [];
let systemPrompt = '';
let apiKey = '';
let modelId = 'openai/gpt-oss-120b';
let provider = 'groq';
let localUrl = 'http://localhost:1234';

// Per-request timeout so the UI doesn't hang forever on a stalled upstream.
const REQUEST_TIMEOUT_MS = 45_000;
const SUMMARY_TIMEOUT_MS = 60_000;

// The server caps message count and size, so long sessions send only the
// most recent turns (the system prompt is always kept).
const MAX_CONTEXT_MESSAGES = 40;
const MAX_SUMMARY_MESSAGES = 80;

function messagesForRequest() {
  const [system, ...rest] = conversationHistory;
  return [system, ...rest.slice(-MAX_CONTEXT_MESSAGES)];
}

/** Set API key, model, provider and local URL for requests */
export function setChatConfig({ key, model, prov, lUrl }) {
  if (key !== undefined) apiKey = key;
  if (model) modelId = model;
  if (prov) provider = prov;
  if (lUrl) localUrl = lUrl;
}

/** Get headers including API key and provider info */
function getHeaders() {
  const h = { 'Content-Type': 'application/json' };
  h['X-Provider'] = provider;
  if (provider === 'local') {
    h['X-Local-Url'] = localUrl;
  } else {
    if (apiKey) h['X-Api-Key'] = apiKey;
  }
  return h;
}

let sessionLang = 'en';

/** Initialize a new conversation */
export function initChat(level, topic, mode = 'conversation', { lang = 'en', guidance = 'immersion', work = null } = {}) {
  sessionLang = lang;
  systemPrompt = buildSystemPrompt(level, topic, mode, { lang, guidance, work });
  conversationHistory = [
    { role: 'system', content: systemPrompt },
  ];
}

/**
 * Extract a human-readable summary of an assistant turn for the LLM history.
 * We never feed raw JSON back into the model — it copies structure and drifts.
 */
function replyForHistory(rawContent) {
  try {
    const parsed = extractFirstJsonObject(rawContent);
    if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
      return parsed.reply.trim();
    }
  } catch {
    // fall through
  }
  return rawContent;
}

/** Fetch helper with a hard timeout via AbortController */
async function fetchWithTimeout(url, init, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

/** Send a user message and get the AI response (streamed) */
export async function sendMessage(userText, onChunk) {
  conversationHistory.push({ role: 'user', content: userText });

  let res;
  try {
    res = await fetchWithTimeout(apiUrl('/api/chat'), {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        model: modelId,
        messages: messagesForRequest(),
        temperature: 0.7,
        max_tokens: 2048,
        stream: true,
      }),
    }, REQUEST_TIMEOUT_MS);
  } catch (err) {
    // Pop the user message so retry doesn't duplicate it
    conversationHistory.pop();
    if (err?.name === 'AbortError') {
      throw new Error('The model took too long to respond. Try again or switch model.');
    }
    throw new Error(err?.message || 'Network error reaching the chat backend.');
  }

  if (!res.ok) {
    conversationHistory.pop();
    const errText = await res.text();
    const msg = readableError(res.status, errText);
    throw new Error(msg);
  }

  // Parse SSE stream
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let fullContent = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const { deltas, rest } = parseSseChunk(buffer);
    buffer = rest;
    for (const delta of deltas) {
      fullContent += delta;
      if (onChunk) onChunk(delta, fullContent);
    }
  }
  // A final event without a trailing newline is still complete.
  for (const delta of parseSseChunk(buffer + '\n').deltas) {
    fullContent += delta;
    if (onChunk) onChunk(delta, fullContent);
  }

  // Keep only the natural-language reply in the conversation history.
  // This prevents the model from seeing its own JSON and copying structure.
  conversationHistory.push({ role: 'assistant', content: replyForHistory(fullContent) });
  return fullContent;
}

/** Parse the structured JSON response from the LLM */
export function parseResponse(rawText) {
  const parsed = extractFirstJsonObject(rawText);
  const normalized = normalizeTurnOutput(parsed || { reply: rawText });
  const validation = validateTurnOutput(normalized);

  if (!validation.ok) {
    normalized.validation_errors = validation.errors;
  }

  return normalized;
}

/** Get conversation history (for summary) */
export function getHistory() {
  return conversationHistory.filter(m => m.role !== 'system' && m.content !== SESSION_KICKOFF);
}

/** Current provider/model, for features that pick their own model (e.g. vision). */
export function getChatConfig() {
  return { provider, model: modelId };
}

function readableError(status, errText) {
  let msg = `Error ${status}`;
  try {
    const errJson = JSON.parse(errText);
    const inner = typeof errJson.error === 'string' ? JSON.parse(errJson.error) : errJson.error;
    msg = inner?.error?.message || inner?.message || errJson.error || msg;
  } catch {
    try {
      msg = JSON.parse(errText)?.error || errText.slice(0, 200) || msg;
    } catch {
      msg = errText.slice(0, 200) || msg;
    }
  }
  return msg;
}

/**
 * One-shot (non-streamed) completion that must return a JSON object.
 * Used by the session summary and the Lessons tools.
 */
export async function requestJson({ messages, model = modelId, temperature = 0.5, maxTokens = 1800, timeoutMs = SUMMARY_TIMEOUT_MS }) {
  let res;
  try {
    res = await fetchWithTimeout(apiUrl('/api/chat'), {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens, stream: false }),
    }, timeoutMs);
  } catch (err) {
    if (err?.name === 'AbortError') throw new Error('The model took too long to respond. Try again.');
    throw new Error(err?.message || 'Network error reaching the chat backend.');
  }

  const text = await res.text();
  if (!res.ok) throw new Error(readableError(res.status, text));

  let content = '';
  try {
    content = JSON.parse(text)?.choices?.[0]?.message?.content || '';
  } catch {
    content = text;
  }
  const parsed = extractFirstJsonObject(content);
  if (!parsed) throw new Error('The model returned an unexpected format. Try again.');
  return parsed;
}

/** Generate session summary */
export async function generateSummary() {
  const history = getHistory().slice(-MAX_SUMMARY_MESSAGES);
  if (history.length < 2) return null;

  const rawSummary = await requestJson({
    messages: [
      {
        role: 'system',
        content: 'You are a language teaching assistant that analyzes practice conversations and produces structured JSON summaries.',
      },
      { role: 'user', content: buildSummaryPrompt(history, sessionLang) },
    ],
    temperature: 0.3,
    maxTokens: 1800,
  });

  const normalized = normalizeSummaryOutput(rawSummary);
  const validation = validateSummaryOutput(normalized);
  if (!validation.ok) {
    normalized.validation_errors = validation.errors;
  }

  return normalized;
}

/** Reset conversation */
export function resetChat() {
  conversationHistory = [];
  systemPrompt = '';
}
