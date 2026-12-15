import { test } from 'node:test';
import assert from 'node:assert/strict';

import { toDateKey, computeStreak, challengeProgress, sessionQualifies } from '../src/domain/streak.js';

function days(start, count, skip = []) {
  const out = [];
  const d = new Date(`${start}T12:00:00`);
  for (let i = 0; i < count; i++) {
    if (!skip.includes(i)) out.push(toDateKey(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

test('toDateKey uses the local calendar date', () => {
  assert.equal(toDateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(toDateKey(new Date(2026, 11, 31, 0, 1)), '2026-12-31');
});

test('streak counts consecutive days ending today', () => {
  const s = computeStreak(days('2026-09-24', 5), '2026-09-28');
  assert.deepEqual(s, { current: 5, best: 5, total: 5, practicedToday: true });
});

test('streak survives until the end of the next day', () => {
  const s = computeStreak(days('2026-09-24', 4), '2026-09-28');
  assert.equal(s.current, 4);
  assert.equal(s.practicedToday, false);
});

test('missing a day resets the current streak but keeps the best', () => {
  const s = computeStreak(days('2026-09-01', 10, [6]), '2026-09-10');
  assert.equal(s.current, 3);
  assert.equal(s.best, 6);
  assert.equal(s.total, 9);
  assert.equal(computeStreak(days('2026-09-01', 3), '2026-09-10').current, 0);
});

test('several sessions on the same day count once', () => {
  const s = computeStreak(['2026-09-28', '2026-09-28', '2026-09-27'], '2026-09-28');
  assert.equal(s.current, 2);
  assert.equal(s.total, 2);
});

test('streak crosses month and DST boundaries', () => {
  assert.equal(computeStreak(days('2026-03-25', 14), '2026-04-07').current, 14);
  assert.equal(computeStreak(days('2026-10-20', 14), '2026-11-02').current, 14);
});

test('challenge progress: fills the grid and wraps after 21 days', () => {
  assert.deepEqual(challengeProgress({ current: 0, practicedToday: false }), { filled: 0, completedRuns: 0, nextDay: 1 });
  assert.deepEqual(challengeProgress({ current: 5, practicedToday: true }), { filled: 5, completedRuns: 0, nextDay: null });
  assert.deepEqual(challengeProgress({ current: 5, practicedToday: false }), { filled: 5, completedRuns: 0, nextDay: 6 });
  assert.deepEqual(challengeProgress({ current: 21, practicedToday: true }), { filled: 21, completedRuns: 1, nextDay: null });
  assert.deepEqual(challengeProgress({ current: 21, practicedToday: false }), { filled: 0, completedRuns: 1, nextDay: 1 });
  assert.deepEqual(challengeProgress({ current: 23, practicedToday: true }), { filled: 2, completedRuns: 1, nextDay: null });
});

test('a session qualifies with 3 turns or 5 minutes', () => {
  assert.equal(sessionQualifies({ totalTurns: 3, durationSeconds: 30 }), true);
  assert.equal(sessionQualifies({ totalTurns: 1, durationSeconds: 300 }), true);
  assert.equal(sessionQualifies({ totalTurns: 2, durationSeconds: 120 }), false);
});
