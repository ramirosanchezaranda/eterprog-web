// ── 21-Day challenge tab — streak grid based on calendar days ───────────────
import { t } from '../i18n.js';
import { getPracticeDates } from '../db.js';
import { CHALLENGE_DAYS, computeStreak, challengeProgress, toDateKey } from '../domain/streak.js';

/**
 * Render the 21-day grid: filled cells are the current run of consecutive
 * practice days, the highlighted cell is the day to earn today.
 */
export async function renderChallenge(gridEl, summaryEl) {
  if (!gridEl) return;

  let dates = [];
  try {
    dates = await getPracticeDates(toDateKey);
  } catch (err) {
    console.warn('challenge: could not read practice days', err);
  }

  const streak = computeStreak(dates);
  const progress = challengeProgress(streak);

  const cells = [];
  for (let n = 1; n <= CHALLENGE_DAYS; n++) {
    const classes = ['challenge-day'];
    if (n <= progress.filled) classes.push('completed');
    if (n === progress.nextDay) classes.push('today');
    cells.push(`<div class="${classes.join(' ')}">${n}</div>`);
  }
  gridEl.innerHTML = cells.join('');

  if (summaryEl) {
    const lines = [];
    if (streak.current === 0) {
      lines.push(streak.total === 0
        ? t('Practice today to start your 21-day streak.')
        : t('Your streak reset — practice today to start a new one.'));
    } else {
      lines.push(streak.current === 1 ? t('🔥 1-day streak.') : t('🔥 {n}-day streak.', { n: streak.current }));
      lines.push(streak.practicedToday ? t('Today is done — see you tomorrow!') : t("You haven't practiced today yet — keep it alive!"));
    }
    if (progress.completedRuns > 0) lines.push(t('🏆 Challenge completed {n}×.', { n: progress.completedRuns }));
    lines.push(t('Best streak: {best} · Days practiced: {total}', { best: streak.best, total: streak.total }));
    lines.push('Un día cuenta cuando terminás una sección o repasás 5 tarjetas.');
    summaryEl.innerHTML = lines.map(l => `<div>${l}</div>`).join('');
  }
}
