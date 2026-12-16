// ── Pestaña Progreso: reto de 21 días, grilla de días practicados ───────────
import { getPracticeDates } from '../db.js';
import { CHALLENGE_DAYS, computeStreak, challengeProgress, toDateKey } from '../domain/streak.js';

/**
 * Dibuja la grilla de 21 días: las celdas llenas son la racha actual y la
 * resaltada es el día que toca ganar hoy.
 */
export async function renderChallenge(gridEl, summaryEl) {
  if (!gridEl) return;

  let dates = [];
  try {
    dates = await getPracticeDates(toDateKey);
  } catch (err) {
    console.warn('reto: no pude leer los días de práctica', err);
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
        ? 'Practicá hoy para empezar tu racha de 21 días.'
        : 'Tu racha se reinició; practicá hoy para empezar una nueva.');
    } else {
      lines.push(streak.current === 1 ? '🔥 Racha de 1 día.' : `🔥 Racha de ${streak.current} días.`);
      lines.push(streak.practicedToday ? 'Hoy ya está hecho, ¡nos vemos mañana!' : 'Todavía no practicaste hoy, ¡no cortes la racha!');
    }
    if (progress.completedRuns > 0) lines.push(`🏆 Reto completado ${progress.completedRuns}×.`);
    lines.push(`Mejor racha: ${streak.best} · Días de práctica: ${streak.total}`);
    lines.push('Un día cuenta cuando terminás una sección o repasás 5 tarjetas.');
    summaryEl.innerHTML = lines.map(l => `<div>${l}</div>`).join('');
  }
}
