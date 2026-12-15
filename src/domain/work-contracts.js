// ── Normalizer for the writing coach JSON (Tech tab) ──────────────────────

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function normalizeWritingFeedback(raw) {
  const changes = Array.isArray(raw?.changes) ? raw.changes : [];
  const phrases = Array.isArray(raw?.phrases) ? raw.phrases : [];
  return {
    improved: text(raw?.improved),
    tone_es: text(raw?.tone_es || raw?.tone),
    changes: changes
      .map(c => ({ before: text(c?.before), after: text(c?.after), why_es: text(c?.why_es || c?.why) }))
      .filter(c => c.after && (c.before || c.why_es))
      .slice(0, 6),
    phrases: phrases
      .map(p => ({ text: text(typeof p === 'string' ? p : p?.text), translation_es: text(p?.translation_es) }))
      .filter(p => p.text)
      .slice(0, 6),
  };
}

export const INTERVIEW_DIMENSIONS = ['clarity', 'structure', 'vocabulary', 'fluency', 'relevance'];

function clampInt(value, min, max) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
}

function textList(value, max) {
  return (Array.isArray(value) ? value : []).map(text).filter(Boolean).slice(0, max);
}

export function normalizeInterviewEvaluation(raw) {
  const scores = {};
  for (const d of INTERVIEW_DIMENSIONS) scores[d] = clampInt(raw?.scores?.[d], 1, 5);
  return {
    overall: clampInt(raw?.overall, 1, 10),
    verdict_es: text(raw?.verdict_es || raw?.verdict),
    scores,
    strengths_es: textList(raw?.strengths_es || raw?.strengths, 4),
    improvements_es: textList(raw?.improvements_es || raw?.improvements, 4),
    rewrites: (Array.isArray(raw?.rewrites) ? raw.rewrites : [])
      .map(r => ({
        question: text(r?.question),
        answer_summary_es: text(r?.answer_summary_es),
        stronger_answer: text(r?.stronger_answer),
      }))
      .filter(r => r.stronger_answer)
      .slice(0, 3),
  };
}
