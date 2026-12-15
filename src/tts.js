// ── Text-to-Speech module ────────────────────────────

let synth = null;
let currentUtterance = null;
// Se suma en cada speak()/stop() para que una lectura vieja no pise a la nueva.
let generation = 0;

const SPANISH = { locale: 'es-ES', preferredVoices: ['Google español de Estados Unidos', 'Google español'] };

/**
 * Clean text before feeding it to the SpeechSynthesis engine.
 * Browser TTS verbalizes emojis as their Unicode names ("smiling face",
 * "headphones"), which is terrible when reading a lesson. We strip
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
    .replace(/[︀-️‍]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Initialize TTS (voices may load asynchronously; they are looked up per call). */
export function initTTS() {
  synth = window.speechSynthesis;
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

function speakOne(text, rate, gen) {
  const clean = stripForTts(text);
  if (!clean || gen !== generation) return Promise.resolve();

  return new Promise((resolve) => {
    // Some engines never fire onend (e.g. Chrome on long utterances), which
    // would leave the caller waiting forever. Resolve after a generous
    // estimate of the speaking time instead.
    const maxMs = 4000 + (clean.length * 90) / Math.max(0.5, rate);
    const guard = setTimeout(() => finish(), maxMs);
    const finish = () => {
      clearTimeout(guard);
      currentUtterance = null;
      resolve();
    };

    currentUtterance = new SpeechSynthesisUtterance(clean);
    currentUtterance.voice = pickVoice(SPANISH);
    currentUtterance.lang = SPANISH.locale;
    currentUtterance.rate = rate;
    currentUtterance.pitch = 1;
    currentUtterance.onend = finish;
    currentUtterance.onerror = finish;

    synth.speak(currentUtterance);
  });
}

/** Lee `texto` en voz alta, en español. Velocidad 0.5–1.5. */
export function speak(text, rate = 0.9) {
  if (!synth) initTTS();
  stop();
  return speakOne(text, rate, generation);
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
