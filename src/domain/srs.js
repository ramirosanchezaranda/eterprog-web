// ── Spaced repetition (simplified SM-2) para las tarjetas de repaso (Fase 2) ──
// Each word carries an `srs` object: { due, interval, ease, reps, lapses }.
// Words without it are new and due immediately.

export const GRADES = ['again', 'hard', 'good', 'easy'];

const DAY_MS = 86_400_000;
const RELEARN_MS = 10 * 60_000;
const MIN_EASE = 1.3;

export const MAX_NEW_PER_SESSION = 10;
export const MAX_CARDS_PER_SESSION = 20;
// Reviewing this many cards counts as a practice day for the streak.
export const REVIEWS_FOR_PRACTICE_DAY = 5;

function initial() {
  return { interval: 0, ease: 2.5, reps: 0, lapses: 0 };
}

/**
 * Next state after answering a card. `interval` is in days; an "again"
 * answer brings the card back in 10 minutes.
 */
export function schedule(srs, grade, now = new Date()) {
  const s = { ...initial(), ...(srs || {}) };
  let { interval, ease, reps, lapses } = s;

  if (grade === 'again') {
    return {
      interval: 0,
      ease: Math.max(MIN_EASE, ease - 0.2),
      reps: 0,
      lapses: lapses + 1,
      due: new Date(now.getTime() + RELEARN_MS).toISOString(),
    };
  }

  if (grade === 'hard') {
    interval = Math.max(1, Math.round(interval * 1.2));
    ease = Math.max(MIN_EASE, ease - 0.15);
  } else if (grade === 'easy') {
    interval = reps === 0 ? 4 : Math.max(interval + 1, Math.round(interval * ease * 1.3));
    ease += 0.15;
  } else {
    // good
    interval = reps === 0 ? 1 : reps === 1 ? 3 : Math.max(interval + 1, Math.round(interval * ease));
  }

  return {
    interval,
    ease: Math.round(ease * 100) / 100,
    reps: reps + 1,
    lapses,
    due: new Date(now.getTime() + interval * DAY_MS).toISOString(),
  };
}

export function isNew(word) {
  return !word?.srs;
}

export function isDue(word, now = new Date()) {
  return isNew(word) || new Date(word.srs.due) <= now;
}

/**
 * Cards for one review session: overdue cards first (oldest due first),
 * then a limited number of new words (oldest saved first).
 */
export function buildQueue(words, now = new Date()) {
  const review = words
    .filter(w => !isNew(w) && isDue(w, now))
    .sort((a, b) => new Date(a.srs.due) - new Date(b.srs.due));
  const fresh = words
    .filter(isNew)
    .sort((a, b) => String(a.dateAdded || '').localeCompare(String(b.dateAdded || '')))
    .slice(0, MAX_NEW_PER_SESSION);
  return [...review, ...fresh].slice(0, MAX_CARDS_PER_SESSION);
}

export function countDue(words, now = new Date()) {
  const reviews = words.filter(w => !isNew(w) && isDue(w, now)).length;
  const fresh = Math.min(MAX_NEW_PER_SESSION, words.filter(isNew).length);
  return Math.min(MAX_CARDS_PER_SESSION, reviews + fresh);
}

/** Earliest upcoming due date among scheduled words, or null. */
export function nextDue(words, now = new Date()) {
  const upcoming = words
    .filter(w => !isNew(w) && new Date(w.srs.due) > now)
    .map(w => new Date(w.srs.due));
  return upcoming.length ? new Date(Math.min(...upcoming)) : null;
}

/** Short label for the interval a grade would give, e.g. "10 min", "3 d". */
export function intervalLabel(srs, grade, now = new Date()) {
  const next = schedule(srs, grade, now);
  if (grade === 'again') return '10 min';
  if (next.interval < 30) return `${next.interval} d`;
  if (next.interval < 365) return `${Math.round(next.interval / 30)} mo`;
  return `${Math.round(next.interval / 365)} y`;
}
