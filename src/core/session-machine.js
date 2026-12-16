// ── Voice session state machine ──────────────────────────────────────────────

export const SESSION_STATES = {
  SETUP: 'setup',
  PREPARE_AUDIO: 'prepare_audio',
  READY_FOR_TURN: 'ready_for_turn',
  CAPTURING_AUDIO: 'capturing_audio',
  TRANSCRIBING: 'transcribing',
  USER_INPUT_READY: 'user_input_ready',
  LLM_GENERATING: 'llm_generating',
  VALIDATING_OUTPUT: 'validating_output',
  RENDER_TURN: 'render_turn',
  TTS_REPLY: 'tts_reply',
  PRACTICE_LOOP: 'practice_loop',
  READY_TEXT_FALLBACK: 'ready_text_fallback',
  RECOVERABLE_ERROR: 'recoverable_error',
  SUMMARIZING: 'summarizing',
  CHALLENGE_DAY_UPDATE: 'challenge_day_update',
  SESSION_COMPLETED: 'session_completed',
};

export const SESSION_TRANSITIONS = {
  [SESSION_STATES.SETUP]: {
    start_session: SESSION_STATES.PREPARE_AUDIO,
  },

  [SESSION_STATES.PREPARE_AUDIO]: {
    audio_ready: SESSION_STATES.READY_FOR_TURN,
    audio_error: SESSION_STATES.READY_TEXT_FALLBACK,
  },

  [SESSION_STATES.READY_FOR_TURN]: {
    ptt_down: SESSION_STATES.CAPTURING_AUDIO,
    text_submit: SESSION_STATES.USER_INPUT_READY,
    end_session: SESSION_STATES.SUMMARIZING,
  },

  [SESSION_STATES.CAPTURING_AUDIO]: {
    ptt_up: SESSION_STATES.TRANSCRIBING,
  },

  [SESSION_STATES.TRANSCRIBING]: {
    stt_ok: SESSION_STATES.USER_INPUT_READY,
    stt_fail: SESSION_STATES.RECOVERABLE_ERROR,
  },

  [SESSION_STATES.USER_INPUT_READY]: {
    build_turn_request: SESSION_STATES.LLM_GENERATING,
  },

  [SESSION_STATES.LLM_GENERATING]: {
    llm_json_received: SESSION_STATES.VALIDATING_OUTPUT,
    llm_fail: SESSION_STATES.RECOVERABLE_ERROR,
  },

  [SESSION_STATES.VALIDATING_OUTPUT]: {
    schema_ok: SESSION_STATES.RENDER_TURN,
    schema_repaired: SESSION_STATES.RENDER_TURN,
    schema_fail: SESSION_STATES.RECOVERABLE_ERROR,
  },

  [SESSION_STATES.RENDER_TURN]: {
    auto_tts: SESSION_STATES.TTS_REPLY,
    skip_tts: SESSION_STATES.PRACTICE_LOOP,
  },

  [SESSION_STATES.TTS_REPLY]: {
    tts_done: SESSION_STATES.PRACTICE_LOOP,
  },

  [SESSION_STATES.PRACTICE_LOOP]: {
    challenge_answered: SESSION_STATES.READY_FOR_TURN,
    end_session: SESSION_STATES.SUMMARIZING,
  },

  [SESSION_STATES.READY_TEXT_FALLBACK]: {
    text_submit: SESSION_STATES.USER_INPUT_READY,
    mic_recovered: SESSION_STATES.READY_FOR_TURN,
  },

  [SESSION_STATES.RECOVERABLE_ERROR]: {
    retry: SESSION_STATES.READY_FOR_TURN,
    end_session: SESSION_STATES.SUMMARIZING,
  },

  [SESSION_STATES.SUMMARIZING]: {
    summary_done: SESSION_STATES.CHALLENGE_DAY_UPDATE,
    summary_fail: SESSION_STATES.CHALLENGE_DAY_UPDATE,
  },

  [SESSION_STATES.CHALLENGE_DAY_UPDATE]: {
    persist_done: SESSION_STATES.SESSION_COMPLETED,
  },

  [SESSION_STATES.SESSION_COMPLETED]: {
    reset: SESSION_STATES.SETUP,
  },
};

export function createSessionMachine(initialState = SESSION_STATES.SETUP) {
  let state = initialState;
  const listeners = new Set();

  function getState() {
    return state;
  }

  function can(event) {
    return !!SESSION_TRANSITIONS[state]?.[event];
  }

  function transition(event, payload) {
    const next = SESSION_TRANSITIONS[state]?.[event];
    if (!next) return false;

    const previous = state;
    state = next;

    const snapshot = {
      event,
      previous,
      current: state,
      payload: payload ?? null,
      at: new Date().toISOString(),
    };

    listeners.forEach(fn => {
      try {
        fn(snapshot);
      } catch {
        // ignore observer errors
      }
    });

    return true;
  }

  function force(nextState) {
    if (!nextState || typeof nextState !== 'string') return;
    const previous = state;
    state = nextState;
    listeners.forEach(fn => {
      try {
        fn({
          event: 'force',
          previous,
          current: state,
          payload: null,
          at: new Date().toISOString(),
        });
      } catch {
        // ignore observer errors
      }
    });
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return {
    getState,
    can,
    transition,
    force,
    subscribe,
  };
}