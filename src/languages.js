// ── Languages the student can learn ────────────────────────────────────────
// Everything language-specific lives here so prompts, speech and UI can be
// parameterized. The support language (explanations, translations) is Spanish.

export const SUPPORT_LANGUAGE = 'Spanish';

export const LANGUAGES = {
  en: {
    code: 'en',
    name: 'English',
    label: '🇺🇸 English',
    locale: 'en-US',
    preferredVoices: ['Google UK English Female', 'Google US English'],
    // Sounds Spanish speakers struggle with, in priority order.
    traps: 'TH sounds → V/B → ship/sheep (short vs long i) → word-final consonant clusters → -ed endings → unusual word stress → reduced vowels ("the" → "də")',
    phoneticExample: 'recast "I want to learn English quickly" → recast_phonetic "ái uánt tu lérn ínglish cuíkli"',
    ipaNote: 'standard IPA, short. Example: /θruː/, /ʃɪp/, /ˈwʊmən/.',
    reading: null,
    guidedExample: 'Se dice "I learn English" — intenta decirlo en voz alta.',
  },
  fr: {
    code: 'fr',
    name: 'French',
    label: '🇫🇷 Français',
    locale: 'fr-FR',
    preferredVoices: ['Google français'],
    traps: 'nasal vowels (an / on / in) → the French R (back of the throat) → u vs ou (tu / tout) → silent final letters → liaison between words → e muet and é / è / ê',
    phoneticExample: 'recast "Je voudrais un café" → recast_phonetic "yə vudré an kafé" (the "an" is nasal)',
    ipaNote: 'standard IPA, short. Example: /ʁ/, /y/, /ɑ̃/.',
    reading: null,
    guidedExample: 'Se dice "J\'apprends le français" — intenta decirlo en voz alta.',
  },
  ja: {
    code: 'ja',
    name: 'Japanese',
    label: '🇯🇵 日本語',
    locale: 'ja-JP',
    preferredVoices: ['Google 日本語'],
    traps: 'long vs short vowels (おばさん / おばあさん) → double consonants (っ, a short pause) → the R/L flap (ら行) → devoiced u and i (です sounds like "des") → pitch accent (はし bridge / chopsticks) → ん before different consonants',
    phoneticExample: 'recast "日本語を勉強しています" → recast_phonetic "nijongo o benkió shite imás" (the u of "desu/masu" is almost silent)',
    ipaNote: 'use romaji with long vowels doubled (e.g. "obaasan") instead of IPA.',
    // Japanese text is shown with a romaji reading so beginners can say it.
    reading: 'romaji',
    guidedExample: 'Se dice "日本語を勉強しています" (nihongo o benkyou shite imasu) — intenta decirlo en voz alta.',
  },
  // eterProg: la voz del profe y de las cartas (no es un idioma para practicar).
  es: {
    code: 'es',
    name: 'Spanish',
    label: '🇦🇷 Español',
    locale: 'es-AR',
    preferredVoices: ['Google español de Estados Unidos', 'Google español'],
    reading: null,
  },
};

export const DEFAULT_LANGUAGE = 'en';

export function getLanguage(code) {
  return LANGUAGES[code] || LANGUAGES[DEFAULT_LANGUAGE];
}

/**
 * Guidance style:
 * - "guided": the tutor explains in Spanish and hands over target phrases
 *   ("se dice …"), shifting to the target language as the student improves.
 * - "immersion": the tutor speaks only the target language.
 * - "auto": guided for beginners, immersion otherwise.
 */
export function resolveGuidance(guidance, level) {
  if (guidance === 'guided' || guidance === 'immersion') return guidance;
  return level === 'beginner' ? 'guided' : 'immersion';
}
