// ── Text-to-Speech module ────────────────────────────

import { getLanguage, DEFAULT_LANGUAGE } from './languages.js';

let synth = null;
let currentUtterance = null;
let defaultLang = DEFAULT_LANGUAGE;
// Bumped on every speak()/stop() so a multi-part utterance stops when
// something else starts speaking or the student interrupts.
let generation = 0;

const SPANISH = { locale: 'es-ES', preferredVoices: ['Google español de Estados Unidos', 'Google español'] };

/**
 * Clean text before feeding it to the SpeechSynthesis engine.
 * Browser TTS verbalizes emojis as their Unicode names ("smiling face",
 * "headphones") which is terrible in a language-learning app. We strip
 * pictographs, variation selectors and zero-width joiners, then collapse
 * the whitespace left behind. Regular punctuation is preserved.
 */
export function stripForTts(text) {
  if (!text) return '';
  const s = String(text);

  // Use Unicode property escapes — Extended_Pictographic covers every
  // pictographic emoji across all blocks, including supplementals and
  // later additions. Regional indicators (flags) are handled by
  // \p{Regional_Indicator}. Variation selectors (FE00-FE0F) and ZWJ
  // (200D) glue multi-codepoint emojis together, so we drop them too.
  return s
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\p{Regional_Indicator}/gu, '')
    .replace(/[\uFE00-\uFE0F\u200D]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Initialize TTS (voices may load asynchronously; they are looked up per call). */
export function initTTS() {
  synth = window.speechSynthesis;
}

/** Language used by speak() when no language is given (the target language). */
export function setTtsLanguage(code) {
  defaultLang = code || DEFAULT_LANGUAGE;
}

function pickVoice({ locale, preferredVoices = [] }) {
  const voices = synth?.getVoices?.() || [];
  const prefix = locale.slice(0, 2);
  return preferredVoices.map(name => voices.find(v => v.name.includes(name))).find(Boolean)
    || voices.find(v => v.lang === locale && v.localService)
    || voices.find(v => v.lang === locale)
    || voices.find(v => v.lang?.startsWith(prefix))
    || null;
}

function speakOne(text, rate, voiceSpec, gen) {
  const clean = stripForTts(text);
  if (!clean || gen !== generation) return Promise.resolve();

  return new Promise((resolve) => {
    // Some engines never fire onend (e.g. Chrome on long utterances), which
    // would leave the turn loop waiting forever. Resolve after a generous
    // estimate of the speaking time instead.
    const maxMs = 4000 + (clean.length * 90) / Math.max(0.5, rate);
    const guard = setTimeout(() => finish(), maxMs);
    const finish = () => {
      clearTimeout(guard);
      currentUtterance = null;
      resolve();
    };

    currentUtterance = new SpeechSynthesisUtterance(clean);
    currentUtterance.voice = pickVoice(voiceSpec);
    currentUtterance.lang = voiceSpec.locale;
    currentUtterance.rate = rate;
    currentUtterance.pitch = 1;
    currentUtterance.onend = finish;
    currentUtterance.onerror = finish;

    synth.speak(currentUtterance);
  });
}

/** Speak text aloud in `lang` (default: the target language). Rate 0.5–1.5. */
export function speak(text, rate = 0.9, lang = defaultLang) {
  if (!synth) initTTS();
  stop();
  return speakOne(text, rate, getLanguage(lang), generation);
}

/**
 * Split a guided-mode reply into Spanish and target-language parts: text in
 * double quotes (" " “ ” « ») is the target language, the rest is Spanish.
 * Parenthesized readings right after a quote (romaji) are dropped.
 */
export function splitMixed(text) {
  const parts = [];
  const re = /["“”«»]([^"“”«»]+)["“”«»]/g;
  let pos = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > pos) parts.push({ text: text.slice(pos, m.index), quoted: false });
    parts.push({ text: m[1], quoted: true });
    pos = m.index + m[0].length;
    const reading = /^\s*\([^)]*\)/.exec(text.slice(pos));
    if (reading) pos += reading[0].length;
  }
  if (pos < text.length) parts.push({ text: text.slice(pos), quoted: false });
  return parts.filter(p => /[\p{L}\p{N}]/u.test(p.text));
}

/** Speak a Spanish text whose quoted parts are in the target language. */
export async function speakMixed(text, rate = 0.9, lang = defaultLang) {
  if (!synth) initTTS();
  stop();
  const gen = generation;
  const target = getLanguage(lang);
  for (const part of splitMixed(stripForTts(text))) {
    if (gen !== generation) return;
    // Target phrases a little slower, so they can be repeated.
    await speakOne(part.text, part.quoted ? Math.max(0.5, rate - 0.1) : rate, part.quoted ? target : SPANISH, gen);
  }
}

/** Stop speaking */
export function stop() {
  generation += 1;
  if (synth) synth.cancel();
  currentUtterance = null;
}

/** Check if currently speaking */
export function isSpeaking() {
  return synth?.speaking ?? false;
}
