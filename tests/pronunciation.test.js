import { test } from 'node:test';
import assert from 'node:assert/strict';

import { scoreAttempt, feedbackLabel } from '../src/domain/pronunciation.js';

test('perfect attempt ignores case, punctuation and apostrophes', () => {
  const r = scoreAttempt("I'd love to talk about it!", 'id love to talk about it', 'en');
  assert.equal(r.score, 100);
  assert.ok(r.words.every(w => w.ok));
});

test('missed words are marked without shifting the rest', () => {
  const r = scoreAttempt('I am looking at the pod logs now', 'I am looking at logs now', 'en');
  assert.deepEqual(r.words.filter(w => !w.ok).map(w => w.text), ['the', 'pod']);
  assert.equal(r.score, 75);
});

test('extra words do not lower the score', () => {
  assert.equal(scoreAttempt('Table for four', 'uh a table for four please', 'en').score, 100);
});

test('nothing heard scores zero', () => {
  const r = scoreAttempt('Hello there', '', 'en');
  assert.equal(r.score, 0);
  assert.equal(r.label, feedbackLabel(0));
});

test('Japanese is compared character by character, punctuation always ok', () => {
  const r = scoreAttempt('はじめまして。', 'はじめして', 'ja');
  assert.deepEqual(r.words.filter(w => !w.ok).map(w => w.text), ['ま']);
  assert.equal(r.score, 83);
});

test('dropped accents are not misses, but Japanese voiced marks are', () => {
  assert.equal(scoreAttempt('Je voudrais un café', 'je voudrais un cafe', 'fr').score, 100);
  assert.equal(scoreAttempt('がっこう', 'かっこう', 'ja').score, 75);
});
