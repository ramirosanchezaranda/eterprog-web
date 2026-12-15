import { test } from 'node:test';
import assert from 'node:assert/strict';

import { schedule, isDue, buildQueue, countDue, nextDue, intervalLabel, MAX_NEW_PER_SESSION, MAX_CARDS_PER_SESSION } from '../src/domain/srs.js';

const NOW = new Date('2026-09-28T12:00:00Z');
const days = (n) => new Date(NOW.getTime() + n * 86_400_000).toISOString();

test('schedule: good grows 1 → 3 → ease × interval', () => {
  const a = schedule(undefined, 'good', NOW);
  assert.equal(a.interval, 1);
  assert.equal(a.due, days(1));
  const b = schedule(a, 'good', NOW);
  assert.equal(b.interval, 3);
  const c = schedule(b, 'good', NOW);
  assert.equal(c.interval, 8); // round(3 × 2.5)
  assert.equal(c.reps, 3);
});

test('schedule: again resets reps, lowers ease and returns in 10 minutes', () => {
  const learned = { interval: 20, ease: 2.5, reps: 4, lapses: 0 };
  const s = schedule(learned, 'again', NOW);
  assert.equal(s.reps, 0);
  assert.equal(s.lapses, 1);
  assert.equal(s.ease, 2.3);
  assert.equal(new Date(s.due) - NOW, 10 * 60_000);
});

test('schedule: ease never drops below 1.3; easy jumps further than good', () => {
  let s = { interval: 5, ease: 1.35, reps: 3, lapses: 0 };
  s = schedule(s, 'hard', NOW);
  assert.equal(s.ease, 1.3);
  assert.equal(schedule(undefined, 'easy', NOW).interval, 4);
  const base = { interval: 10, ease: 2.5, reps: 3, lapses: 0 };
  assert.ok(schedule(base, 'easy', NOW).interval > schedule(base, 'good', NOW).interval);
  assert.ok(schedule(base, 'hard', NOW).interval < schedule(base, 'good', NOW).interval);
});

test('queue: overdue first by due date, then limited new words', () => {
  const words = [
    { word: 'later', srs: { due: days(2) } },
    { word: 'old', srs: { due: days(-5) } },
    { word: 'recent', srs: { due: days(-1) } },
    ...Array.from({ length: 15 }, (_, i) => ({ word: `new${i}`, dateAdded: `2026-09-${String(i + 1).padStart(2, '0')}` })),
  ];
  const q = buildQueue(words, NOW);
  assert.deepEqual(q.slice(0, 3).map(w => w.word), ['old', 'recent', 'new0']);
  assert.equal(q.filter(w => !w.srs).length, MAX_NEW_PER_SESSION);
  assert.equal(countDue(words, NOW), 12);
  assert.equal(isDue(words[0], NOW), false);
  assert.equal(nextDue(words, NOW).toISOString(), days(2));
});

test('queue is capped per session', () => {
  const words = Array.from({ length: 40 }, (_, i) => ({ word: `w${i}`, srs: { due: days(-1) } }));
  assert.equal(buildQueue(words, NOW).length, MAX_CARDS_PER_SESSION);
});

test('interval labels', () => {
  assert.equal(intervalLabel(undefined, 'again', NOW), '10 min');
  assert.equal(intervalLabel(undefined, 'good', NOW), '1 d');
  assert.equal(intervalLabel({ interval: 40, ease: 2.5, reps: 5 }, 'good', NOW), '3 mo');
});
