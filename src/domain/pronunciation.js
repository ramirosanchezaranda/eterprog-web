// ── Pronunciation attempt scoring ──────────────────────────────────────────
// Compares what speech recognition heard with the phrase the student was
// asked to say. Words (or characters, for languages written without spaces)
// are aligned with a longest-common-subsequence so one missed word doesn't
// shift everything after it.

const NO_SPACE_LANGS = new Set(['ja']);

function normalizeWord(word, lang, strictAccents = false) {
  let w = word.toLowerCase().normalize('NFKC');
  // Recognizers sometimes drop accents (café → cafe); don't count that as a
  // miss unless spelling matters (dictation). Japanese keeps its marks: か and
  // が are different sounds.
  if (!strictAccents && !NO_SPACE_LANGS.has(lang)) w = w.normalize('NFD').replace(/\p{M}/gu, '');
  return w.replace(/[’'`]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
}

/**
 * Split the target phrase into display units: words (keeping punctuation for
 * display) or, for Japanese, single characters.
 */
function displayUnits(text, lang) {
  if (NO_SPACE_LANGS.has(lang)) return [...text.normalize('NFKC')].filter(c => c.trim());
  return text.split(/\s+/).filter(Boolean);
}

function tokens(text, lang, strictAccents) {
  return displayUnits(text, lang).map(w => normalizeWord(w, lang, strictAccents)).filter(Boolean);
}

/** Indices (in `a`) of the tokens that belong to a longest common subsequence with `b`. */
function lcsMatches(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const matched = new Set();
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      matched.add(i);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return matched;
}

export function feedbackLabel(score) {
  if (score >= 90) return 'Excellent!';
  if (score >= 70) return 'Good — almost there';
  if (score >= 40) return 'Keep practicing';
  return 'Try again, a bit slower';
}

/**
 * `strictAccents` makes accents count (for typed answers, where spelling matters).
 * @returns {{ score: number, label: string, words: { text: string, ok: boolean }[], heard: string }}
 *   score 0–100; `words` are the target's display units marked as heard or missed.
 */
export function scoreAttempt(target, heard, lang = 'en', { strictAccents = false } = {}) {
  const units = displayUnits(String(target || ''), lang);
  const normalized = units.map(w => normalizeWord(w, lang, strictAccents));
  const said = tokens(String(heard || ''), lang, strictAccents);

  // Align only the units that have letters/numbers; punctuation is always "ok".
  const scoredIdx = normalized.map((t, i) => (t ? i : -1)).filter(i => i >= 0);
  const matchedPositions = lcsMatches(scoredIdx.map(i => normalized[i]), said);
  const matchedUnits = new Set([...matchedPositions].map(p => scoredIdx[p]));

  const words = units.map((text, i) => ({ text, ok: !normalized[i] || matchedUnits.has(i) }));
  const score = scoredIdx.length ? Math.round((matchedUnits.size / scoredIdx.length) * 100) : 0;

  return { score, label: feedbackLabel(score), words, heard: String(heard || '').trim() };
}
