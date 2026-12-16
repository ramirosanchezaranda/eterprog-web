import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildSystemPrompt, buildSummaryPrompt } from '../src/prompts.js';
import { resolveGuidance, getLanguage } from '../src/languages.js';
import { splitMixed } from '../src/tts.js';
import { normalizeTurnOutput } from '../src/domain/contracts.js';
import { vocabularyKey } from '../src/db.js';

test('guidance: auto is Spanish-first for beginners only', () => {
  assert.equal(resolveGuidance('auto', 'beginner'), 'guided');
  assert.equal(resolveGuidance('auto', 'intermediate'), 'immersion');
  assert.equal(resolveGuidance('immersion', 'beginner'), 'immersion');
  assert.equal(resolveGuidance('guided', 'advanced'), 'guided');
  assert.equal(getLanguage('xx').code, 'en');
});

test('system prompt names the target language and its pronunciation traps', () => {
  const fr = buildSystemPrompt('intermediate', '', 'conversation', { lang: 'fr' });
  assert.match(fr, /French CONVERSATION PARTNER/);
  assert.match(fr, /nasal vowels/);
  assert.match(fr, /NEVER reply in Spanish/);
  assert.doesNotMatch(fr, /TH sounds/);
});

test('guided prompt: Spanish reply with quoted target phrases', () => {
  const p = buildSystemPrompt('beginner', '', 'interview', { lang: 'en', guidance: 'guided' });
  assert.match(p, /GUIDED MODE/);
  assert.match(p, /Se dice "I learn English"/);
  assert.doesNotMatch(p, /NEVER reply in Spanish/);
});

test('Japanese asks for romaji readings everywhere', () => {
  const p = buildSystemPrompt('beginner', '', 'echoing', { lang: 'ja', guidance: 'guided' });
  assert.match(p, /"reading": "romaji reading of text"/);
  assert.match(p, /romaji in parentheses/);
  assert.match(buildSummaryPrompt([{ role: 'user', content: 'hola' }], 'ja'), /romaji reading of the term/);
});

test('turn contract keeps romanized readings', () => {
  const out = normalizeTurnOutput({ reply: 'はい', echo_phrase: { text: 'こんにちは', reading: 'konnichiwa' }, new_words: [{ term: '水', reading: 'mizu' }] });
  assert.equal(out.echo_phrase.reading, 'konnichiwa');
  assert.equal(out.new_words[0].reading, 'mizu');
});

test('splitMixed separates quoted target text and drops the romaji after it', () => {
  assert.deepEqual(splitMixed('Se dice “Je m\'appelle Ana”. ¡Probalo!'), [
    { text: 'Se dice ', quoted: false },
    { text: "Je m'appelle Ana", quoted: true },
    { text: '. ¡Probalo!', quoted: false },
  ]);
  assert.deepEqual(splitMixed('Se dice "ありがとう" (arigatou).').map(p => p.text), ['Se dice ', 'ありがとう']);
  assert.deepEqual(splitMixed('Sin comillas.'), [{ text: 'Sin comillas.', quoted: false }]);
});

test('vocabulary keys keep English unprefixed', () => {
  assert.equal(vocabularyKey(' Table ', 'en'), 'table');
  assert.equal(vocabularyKey('Table', 'fr'), 'fr:table');
});
