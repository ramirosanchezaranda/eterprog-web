// ── Practice streak / 21-day challenge, based on calendar days ─────────────
// A "practice day" is a local calendar date (YYYY-MM-DD) on which the student
// completed at least one qualifying activity. The challenge is 21 days in a
// row: missing a day resets the current streak.

export const CHALLENGE_DAYS = 21;

// A voice session counts once it has some real practice in it.
export const MIN_TURNS = 3;
export const MIN_SECONDS = 5 * 60;

function pad(n) {
  return String(n).padStart(2, '0');
}

/** Local calendar date key for a Date / ISO string, e.g. "2026-09-28". */
export function toDateKey(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function keyToDayNumber(key) {
  const [y, m, d] = key.split('-').map(Number);
  // Date.UTC avoids DST shifts when counting whole days between dates.
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function sessionQualifies(session) {
  return (session?.totalTurns || 0) >= MIN_TURNS || (session?.durationSeconds || 0) >= MIN_SECONDS;
}

/**
 * Summarize a list of practice date keys.
 * `current` counts consecutive days ending today — or ending yesterday, so the
 * streak isn't shown as broken before the student has had a chance to practice.
 */
export function computeStreak(dateKeys, today = toDateKey()) {
  const days = [...new Set(dateKeys.filter(Boolean))].map(keyToDayNumber).sort((a, b) => a - b);
  const todayNum = keyToDayNumber(today);

  let best = 0;
  let run = 0;
  let prev = null;
  for (const day of days) {
    run = prev !== null && day === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }

  const last = days[days.length - 1];
  const alive = last === todayNum || last === todayNum - 1;

  return {
    current: alive ? run : 0,
    best,
    total: days.length,
    practicedToday: last === todayNum,
  };
}

/** Where the student is in the 21-day challenge, given the current streak. */
export function challengeProgress(streak) {
  const completedRuns = Math.floor(streak.current / CHALLENGE_DAYS);
  const inRun = streak.current % CHALLENGE_DAYS;
  // After finishing a run on this exact day, keep showing the full grid.
  const filled = inRun === 0 && streak.current > 0 && streak.practicedToday ? CHALLENGE_DAYS : inRun;
  return {
    filled,
    completedRuns,
    // The next day to earn, or null when today is already done.
    nextDay: streak.practicedToday ? null : Math.min(CHALLENGE_DAYS, inRun + 1),
  };
}
