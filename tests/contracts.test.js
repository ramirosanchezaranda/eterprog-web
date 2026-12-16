// Unit tests for src/domain/contracts.js
// Run with:  node --test tests/contracts.test.js

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFirstJsonObject,
  normalizeTurnOutput,
  validateTurnOutput,
  normalizeSummaryOutput,
  validateSummaryOutput,
} from '../src/domain/contracts.js';

// ── extractFirstJsonObject ────────────────────────────────────────────────
test('extractFirstJsonObject returns null for non-strings', () => {
  assert.equal(extractFirstJsonObject(null), null);
  assert.equal(extractFirstJsonObject(''), null);
  assert.equal(extractFirstJsonObject(42), null);
});

test('extractFirstJsonObject handles fenced or noisy output', () => {
  const input = 'Sure! Here is the JSON:\n```json\n{"a":1,"b":"x"}\n```';
  assert.deepEqual(extractFirstJsonObject(input), { a: 1, b: 'x' });
});

test('extractFirstJsonObject returns null on malformed JSON', () => {
  assert.equal(extractFirstJsonObject('{"a": }'), null);
});

// ── normalizeTurnOutput ───────────────────────────────────────────────────
test('normalizeTurnOutput fills every required field from a minimal input', () => {
  const out = normalizeTurnOutput({ reply: 'Hello there.' });
  assert.equal(out.version, '1.0');
  assert.equal(out.type, 'turn_output');
  assert.equal(out.reply, 'Hello there.');
  assert.ok(out.echo_phrase.text);
  assert.ok(Array.isArray(out.echo_phrase.chunks));
  assert.ok(out.pause_repeat.text);
  assert.ok(out.mini_challenge.prompt);
  assert.ok(['1_sentence','2_sentences','30_seconds','free'].includes(out.mini_challenge.prompt ? out.mini_challenge.expectedFormat : 'free'));
  assert.equal(out.soft_correction, null);
});

test('normalizeTurnOutput accepts legacy shapes (phrase / pause string / challenge)', () => {
  const out = normalizeTurnOutput({
    reply: 'Nice.',
    echo_phrase: { phrase: 'Go for it', chunks: 'go | for | it', tip: 'Stress GO' },
    pause_repeat: 'You got this',
    challenge: 'Say it twice',
    nudge: 'You could also say "I\'m on it"',
    new_words: [{ word: 'ace', meaning: 'nail it' }],
  });
  assert.equal(out.echo_phrase.text, 'Go for it');
  assert.deepEqual(out.echo_phrase.chunks, ['go', 'for', 'it']);
  assert.equal(out.pause_repeat.text, 'You got this');
  assert.equal(out.mini_challenge.prompt, 'Say it twice');
  assert.ok(out.soft_correction); // legacy nudge becomes soft_correction
  assert.equal(out.new_words[0].term, 'ace');
  assert.equal(out.new_words[0].meaning_es, 'nail it');
});

test('normalizeTurnOutput clamps invalid expectedFormat to "free"', () => {
  const out = normalizeTurnOutput({
    reply: 'x',
    mini_challenge: { prompt: 'Do it', expectedFormat: 'rap_battle' },
  });
  assert.equal(out.mini_challenge.expectedFormat, 'free');
});

test('normalizeTurnOutput returns soft_correction=null when both original and recast are empty', () => {
  const out = normalizeTurnOutput({
    reply: 'x',
    soft_correction: { original: '', recast: '', reason: 'clarity' },
  });
  assert.equal(out.soft_correction, null);
});

test('normalizeTurnOutput caps new_words at 6 items', () => {
  const out = normalizeTurnOutput({
    reply: 'x',
    new_words: Array.from({ length: 20 }, (_, i) => ({ term: `w${i}` })),
  });
  assert.equal(out.new_words.length, 6);
});

test('normalizeTurnOutput defaults pronunciation_help to []', () => {
  const out = normalizeTurnOutput({ reply: 'x' });
  assert.deepEqual(out.pronunciation_help, []);
});

test('normalizeTurnOutput accepts pronunciation_help as an array and preserves items', () => {
  const out = normalizeTurnOutput({
    reply: 'Let me help you.',
    pronunciation_help: [
      {
        word_or_phrase: 'through',
        ipa: '/θruː/',
        spanish_approximation: 'zrú, aire entre los dientes',
        common_mistake: 'muchos dicen "trú" — la TH no es T',
        practice_drill: 'thin thread, through the tree',
      },
      {
        word_or_phrase: 'ship',
        ipa: '/ʃɪp/',
        spanish_approximation: 'shíp (i corta y tensa)',
        common_mistake: 'no lo conviertas en "sheep"',
        practice_drill: 'a ship, a sheep, this ship is sleeping',
      },
    ],
  });
  assert.equal(out.pronunciation_help.length, 2);
  assert.equal(out.pronunciation_help[0].word_or_phrase, 'through');
  assert.equal(out.pronunciation_help[1].word_or_phrase, 'ship');
});

test('normalizeTurnOutput upgrades legacy single-object pronunciation_help to array', () => {
  const out = normalizeTurnOutput({
    reply: 'x',
    pronunciation_help: {
      word_or_phrase: 'think',
      ipa: '/θɪŋk/',
      spanish_approximation: 'zínk',
      common_mistake: 'no es "tink"',
      practice_drill: 'I think, I thank, I thought',
    },
  });
  assert.ok(Array.isArray(out.pronunciation_help));
  assert.equal(out.pronunciation_help.length, 1);
  assert.equal(out.pronunciation_help[0].word_or_phrase, 'think');
});

test('normalizeTurnOutput caps pronunciation_help at 3 items', () => {
  const raw = Array.from({ length: 8 }, (_, i) => ({ word_or_phrase: `w${i}` }));
  const out = normalizeTurnOutput({ reply: 'x', pronunciation_help: raw });
  assert.equal(out.pronunciation_help.length, 3);
});

test('normalizeTurnOutput drops pronunciation_help items missing word_or_phrase', () => {
  const out = normalizeTurnOutput({
    reply: 'x',
    pronunciation_help: [
      { ipa: '/xx/', spanish_approximation: 'foo' },
      { word_or_phrase: 'real', ipa: '/rɪəl/' },
    ],
  });
  assert.equal(out.pronunciation_help.length, 1);
  assert.equal(out.pronunciation_help[0].word_or_phrase, 'real');
});

test('normalizeTurnOutput keeps soft_correction.recast_phonetic and bilingual_bridge reason', () => {
  const out = normalizeTurnOutput({
    reply: 'Say it like this.',
    soft_correction: {
      original: 'Quiero aprender inglés rápido',
      recast: 'I want to learn English quickly',
      recast_phonetic: 'ái uánt tu lérn ínglish cuíkli',
      reason: 'bilingual_bridge',
    },
  });
  assert.equal(out.soft_correction.reason, 'bilingual_bridge');
  assert.equal(out.soft_correction.recast_phonetic, 'ái uánt tu lérn ínglish cuíkli');
  assert.equal(out.soft_correction.recast, 'I want to learn English quickly');
});

test('normalizeTurnOutput defaults recast_phonetic to empty string when omitted', () => {
  const out = normalizeTurnOutput({
    reply: 'x',
    soft_correction: { original: 'Wanna', recast: 'I want to', reason: 'clarity' },
  });
  assert.equal(out.soft_correction.recast_phonetic, '');
});

test('normalizeTurnOutput preserves Spanish translation fields when provided', () => {
  const out = normalizeTurnOutput({
    reply: 'How was your weekend?',
    reply_es: '¿Cómo estuvo tu fin de semana?',
    echo_phrase: {
      text: 'It was pretty chill, honestly.',
      translation_es: 'Estuvo tranquilo, la verdad.',
    },
    pause_repeat: {
      text: 'I mostly stayed home.',
      translation_es: 'Casi todo el tiempo estuve en casa.',
    },
    mini_challenge: {
      prompt: 'Tell me one highlight of your weekend.',
      translation_es: 'Contame un momento destacado de tu fin de semana.',
    },
  });
  assert.equal(out.reply_es, '¿Cómo estuvo tu fin de semana?');
  assert.equal(out.echo_phrase.translation_es, 'Estuvo tranquilo, la verdad.');
  assert.equal(out.pause_repeat.translation_es, 'Casi todo el tiempo estuve en casa.');
  assert.equal(out.mini_challenge.translation_es, 'Contame un momento destacado de tu fin de semana.');
});

test('normalizeTurnOutput defaults translation fields to empty strings when omitted', () => {
  const out = normalizeTurnOutput({ reply: 'Hi.' });
  assert.equal(out.reply_es, '');
  assert.equal(out.echo_phrase.translation_es, '');
  assert.equal(out.pause_repeat.translation_es, '');
  assert.equal(out.mini_challenge.translation_es, '');
});

test('normalizeTurnOutput accepts legacy translation keys (translation, meaning_es)', () => {
  const out = normalizeTurnOutput({
    reply: 'x',
    reply_translation: 'hola',
    echo_phrase: { text: 'go for it', translation: 'dale' },
    pause_repeat: { text: 'you got this', meaning_es: 'lo tienes' },
  });
  assert.equal(out.reply_es, 'hola');
  assert.equal(out.echo_phrase.translation_es, 'dale');
  assert.equal(out.pause_repeat.translation_es, 'lo tienes');
});

// ── validateTurnOutput ────────────────────────────────────────────────────
test('validateTurnOutput accepts a normalized turn', () => {
  const normalized = normalizeTurnOutput({ reply: 'Hello.' });
  const result = validateTurnOutput(normalized);
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
});

test('validateTurnOutput rejects a totally empty object', () => {
  const result = validateTurnOutput({});
  assert.equal(result.ok, false);
  assert.ok(result.errors.length > 0);
});

// ── normalizeSummaryOutput ────────────────────────────────────────────────
test('normalizeSummaryOutput produces required defaults', () => {
  const s = normalizeSummaryOutput({});
  assert.equal(s.type, 'session_summary');
  assert.ok(Array.isArray(s.communication_wins) && s.communication_wins.length > 0);
  assert.ok(Array.isArray(s.next_session_plan) && s.next_session_plan.length > 0);
});

test('normalizeSummaryOutput supports legacy keys (echo_highlights, new_vocabulary, next_session)', () => {
  const s = normalizeSummaryOutput({
    echo_highlights: ['phrase 1', 'phrase 2'],
    new_vocabulary: [{ word: 'ace', meaning: 'nail it', context: 'you aced it' }],
    next_session: 'Practice small talk.',
  });
  assert.deepEqual(s.phrases_to_replay, ['phrase 1', 'phrase 2']);
  assert.equal(s.vocabulary[0].term, 'ace');
  assert.deepEqual(s.next_session_plan, ['Practice small talk.']);
});

test('validateSummaryOutput accepts a normalized summary', () => {
  const s = normalizeSummaryOutput({});
  const r = validateSummaryOutput(s);
  assert.equal(r.ok, true);
});
