// ── Text-to-Speech module ────────────────────────────

let synth = null;
let currentUtterance = null;
// Se suma en cada speak()/stop() para que una lectura vieja no pise a la nueva.
let generation = 0;

// Voces preferidas, en orden: rioplatense primero.
const LOCALES = ['es-AR', 'es-419', 'es-US', 'es-ES'];

// Una línea que parece código: termina en llave o punto y coma, tiene =>, ==, +=, una llamada suelta,
// o arranca con una palabra de código seguida de algo de sintaxis (def f(, const x =, if x:, git commit…).
const LINEA_DE_CODIGO = [
  /[{};]\s*$/,
  /^\s*[}\])]/,
  /=>|===?|!==?|\+=|-=|::|->/,
  /^\s*(def|class|function|const|let|var|import|from|return|if|elif|else|for|while|try|except|print|console\.log|async|await|SELECT|INSERT|UPDATE)\b[^.?!¿¡]*[(:=\[{]/,
  /^\s*[\w.$]+\s*\([^)]*\)\s*[;:]?\s*(#.*|\/\/.*)?$/,
  /^\s*[\w.$\[\]"']+\s*=\s*\S/,
  /^\s*(\$|>>>|>)\s/,
  /^\s*(git|npm|npx|pip|python3?|node|cd|ls|mkdir)\s+-?\w/,
  /^\s*\/\//,
];

/** Lo que tiene sentido decir en voz alta de una palabra de código en línea: un nombre corto sí, una expresión no. */
const codigoEnLinea = (_, c) => (/^[\p{L}_$][\w.$]{0,24}$/u.test(c.trim()) ? c.trim() : ' ');

/**
 * Texto del profe a texto para la voz. No se lee código (bloques, líneas de código sin bloque ni
 * expresiones en línea), ni markdown (asteriscos, numerales, viñetas, tablas, links), ni JSON que se
 * haya colado, ni emojis (el motor los dice por su nombre: «smiling face»).
 */
export function stripForTts(text) {
  if (!text) return '';
  let s = String(text)
    // bloques ```…``` (también uno cortado a la mitad)
    .replace(/```[\s\S]*?(```|$)/g, '\n')
    .replace(/`([^`\n]*)`/g, codigoEnLinea)
    // links: se lee el texto, no la dirección
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ');

  // Una línea con sangría justo debajo de una de código es parte del mismo bloque.
  let anteriorEsCodigo = false;
  s = s.split('\n')
    .filter(linea => {
      const codigo = LINEA_DE_CODIGO.some(r => r.test(linea)) || (anteriorEsCodigo && /^(\s{2,}|\t)\S/.test(linea));
      if (linea.trim()) anteriorEsCodigo = codigo;
      return !codigo;
    })
    .map(linea => linea
      .replace(/^\s*#{1,6}\s+(.*)$/, '$1.') // título de markdown
      .replace(/^\s*([-*+•]|\d+[.)])\s+/, '') // viñetas
      .replace(/^\s*>\s?/, '') // cita de markdown
      .replace(/\|/g, ', ')) // tablas
    .join('\n');

  return s
    .replace(/\*\*|__|~~|\*/g, '')
    .replace(/[{}[\]<>\\#=|]/g, ' ')
    .replace(/"(reply|evaluacion|cita|accion|correcto|detalle)"\s*:/g, ' ')
    // Extended_Pictographic cubre todos los emojis; Regional_Indicator, las banderas.
    // Los selectores de variante y el ZWJ pegan emojis compuestos.
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\p{Regional_Indicator}/gu, '')
    .replace(/[\uFE00-\uFE0F\u200D]/g, '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/([.,;:])(\s*[.,;:])+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Initialize TTS (voices may load asynchronously; they are looked up per call). */
export function initTTS() {
  synth = window.speechSynthesis;
}

/** La mejor voz en español de la lista: es-AR, es-419, es-US, es-ES y, si no, cualquier es-*; null si no hay. */
export function elegirVoz(voces) {
  // Android escribe es_AR; se compara siempre con guion.
  const idioma = (v) => String(v.lang ?? '').replace('_', '-');
  for (const locale of LOCALES) {
    const v = voces.find(x => idioma(x) === locale && x.localService) || voces.find(x => idioma(x) === locale);
    if (v) return v;
  }
  return voces.find(x => idioma(x).startsWith('es')) || null;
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
    const voz = elegirVoz(synth.getVoices?.() || []);
    currentUtterance.voice = voz;
    currentUtterance.lang = voz?.lang || 'es-AR';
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
