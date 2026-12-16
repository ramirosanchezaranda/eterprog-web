// Unit tests for src/tts.js — stripForTts helper
// Run with:  node --test tests/tts.test.js

import test from 'node:test';
import assert from 'node:assert/strict';
import { stripForTts, elegirVoz } from '../src/tts.js';

test('stripForTts returns empty string on empty / null / undefined', () => {
  assert.equal(stripForTts(''), '');
  assert.equal(stripForTts(null), '');
  assert.equal(stripForTts(undefined), '');
});

test('stripForTts removes single emoji and collapses spaces', () => {
  assert.equal(stripForTts('Hi 😊 there'), 'Hi there');
  assert.equal(stripForTts('Welcome 🎧 to the session'), 'Welcome to the session');
});

test('stripForTts removes ZWJ-combined emojis (family, skin tone, gender)', () => {
  // 👨‍👩‍👧 is several codepoints joined with ZWJ
  assert.equal(stripForTts('family 👨‍👩‍👧 time'), 'family time');
  // Woman tech-worker 👩‍💻
  assert.equal(stripForTts('hello 👩‍💻 world'), 'hello world');
});

test('stripForTts removes flags (regional indicators)', () => {
  assert.equal(stripForTts('from 🇪🇸 to 🇺🇸'), 'from to');
});

test('stripForTts removes dingbats and misc symbols that TTS speaks out', () => {
  assert.equal(stripForTts('✅ done ❤️ it'), 'done it');
  assert.equal(stripForTts('star ⭐ night'), 'star night');
});

test('stripForTts preserves regular punctuation and letters, including Spanish', () => {
  assert.equal(
    stripForTts("¿Cómo estás? I'm fine — thanks!"),
    "¿Cómo estás? I'm fine — thanks!",
  );
});

test('stripForTts collapses the whitespace left after stripping emojis', () => {
  assert.equal(stripForTts('a   😊   b'), 'a b');
  assert.equal(stripForTts('  🎉 hello 🎉  '), 'hello');
});

test('elegirVoz prefiere es-AR', () => {
  const voces = [{ lang: 'es-ES', name: 'A' }, { lang: 'es-AR', name: 'B' }, { lang: 'es-US', name: 'C' }];
  assert.deepEqual(elegirVoz(voces), { lang: 'es-AR', name: 'B' });
});

test('elegirVoz cae en es-ES', () => {
  const voces = [{ lang: 'en-US', name: 'X' }, { lang: 'es-ES', name: 'A' }];
  assert.deepEqual(elegirVoz(voces), { lang: 'es-ES', name: 'A' });
  // Si no hay ninguna de las preferidas, sirve cualquier es-*.
  assert.deepEqual(elegirVoz([{ lang: 'es-MX', name: 'M' }]), { lang: 'es-MX', name: 'M' });
});

test('elegirVoz sin voces en español devuelve null', () => {
  assert.equal(elegirVoz([{ lang: 'en-US', name: 'X' }, { lang: 'pt-BR', name: 'Y' }]), null);
  assert.equal(elegirVoz([]), null);
});

test('stripForTts no lee código', () => {
  const limpio = stripForTts('Mirá:\n```js\nconst a = 1;\n```\nListo');
  assert.ok(!limpio.includes('const'));
  assert.equal(limpio, 'Mirá: Listo');
  // El código en línea tampoco se lee.
  assert.equal(stripForTts('Usá `useState` acá'), 'Usá acá');
  // Un bloque que todavía no cerró (texto cortado) tampoco.
  assert.equal(stripForTts('Mirá:\n```js\nconst a = 1;'), 'Mirá:');
});
