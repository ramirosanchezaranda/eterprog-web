// Unit tests for src/core/session-machine.js
// Run with: node --test tests/session-machine.test.js

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionMachine, SESSION_STATES } from '../src/core/session-machine.js';

test('initial state is SETUP', () => {
  const m = createSessionMachine();
  assert.equal(m.getState(), SESSION_STATES.SETUP);
});

test('can() reports valid and invalid transitions from current state', () => {
  const m = createSessionMachine();
  assert.equal(m.can('start_session'), true);
  assert.equal(m.can('ptt_down'), false);
});

test('transition() moves to the next state when the event is valid', () => {
  const m = createSessionMachine();
  m.transition('start_session');
  assert.equal(m.getState(), SESSION_STATES.PREPARE_AUDIO);

  m.transition('audio_ready');
  assert.equal(m.getState(), SESSION_STATES.READY_FOR_TURN);
});

test('transition() is a no-op on invalid events', () => {
  const m = createSessionMachine();
  const moved = m.transition('ptt_up'); // not valid from SETUP
  assert.equal(moved, false);
  assert.equal(m.getState(), SESSION_STATES.SETUP);
});

test('full happy path: setup → ready → capture → transcribe → render → tts → practice', () => {
  const m = createSessionMachine();
  const trail = [];
  m.subscribe((snap) => trail.push(`${snap.event}:${snap.current}`));

  m.transition('start_session');
  m.transition('audio_ready');
  m.transition('ptt_down');
  m.transition('ptt_up');
  m.transition('stt_ok');
  m.transition('build_turn_request');
  m.transition('llm_json_received');
  m.transition('schema_ok');
  m.transition('auto_tts');
  m.transition('tts_done');

  assert.equal(m.getState(), SESSION_STATES.PRACTICE_LOOP);
  assert.ok(trail.length === 10);
});

test('text-only fallback path after audio error', () => {
  const m = createSessionMachine();
  m.transition('start_session');
  m.transition('audio_error');
  assert.equal(m.getState(), SESSION_STATES.READY_TEXT_FALLBACK);

  m.transition('text_submit');
  assert.equal(m.getState(), SESSION_STATES.USER_INPUT_READY);
});

test('force() skips validation and notifies subscribers', () => {
  const m = createSessionMachine();
  const events = [];
  m.subscribe(s => events.push(s.event));
  m.force(SESSION_STATES.SUMMARIZING);
  assert.equal(m.getState(), SESSION_STATES.SUMMARIZING);
  assert.deepEqual(events, ['force']);
});

test('recoverable_error → retry returns to ready_for_turn', () => {
  const m = createSessionMachine();
  m.force(SESSION_STATES.RECOVERABLE_ERROR);
  m.transition('retry');
  assert.equal(m.getState(), SESSION_STATES.READY_FOR_TURN);
});

test('subscribe() returns an unsubscribe function', () => {
  const m = createSessionMachine();
  const calls = [];
  const unsub = m.subscribe((s) => calls.push(s.event));
  m.force(SESSION_STATES.READY_FOR_TURN);
  unsub();
  m.force(SESSION_STATES.SUMMARIZING);
  assert.equal(calls.length, 1);
});
