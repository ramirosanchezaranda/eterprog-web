import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseSseChunk, extractPartialReply } from '../src/domain/stream.js';

const event = (content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n`;

test('parseSseChunk: returns deltas from complete lines and keeps the tail', () => {
  const partial = event('world').slice(0, 20);
  const { deltas, rest } = parseSseChunk(event('Hello ') + ': keep-alive\n' + partial);
  assert.deepEqual(deltas, ['Hello ']);
  assert.equal(rest, partial);

  const next = parseSseChunk(rest + event('world').slice(20) + 'data: [DONE]\n');
  assert.deepEqual(next.deltas, ['world']);
  assert.equal(next.rest, '');
});

test('parseSseChunk: skips malformed JSON and empty deltas', () => {
  const { deltas } = parseSseChunk('data: {not json}\n' + event('') + 'data:' + JSON.stringify({ choices: [{ delta: { content: 'ok' } }] }) + '\n');
  assert.deepEqual(deltas, ['ok']);
});

test('extractPartialReply: empty until the reply key appears', () => {
  assert.equal(extractPartialReply(''), '');
  assert.equal(extractPartialReply('{"echo_phrase": {'), '');
  assert.equal(extractPartialReply('{"reply": '), '');
});

test('extractPartialReply: returns the growing string and stops at the closing quote', () => {
  assert.equal(extractPartialReply('{"reply": "Hi there, how'), 'Hi there, how');
  assert.equal(extractPartialReply('{"reply":"Done.", "reply_es": "Listo."}'), 'Done.');
});

test('extractPartialReply: decodes escapes', () => {
  assert.equal(extractPartialReply('{"reply": "She said \\"hi\\"\\nthen left'), 'She said "hi"\nthen left');
});
