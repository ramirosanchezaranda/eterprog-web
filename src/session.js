// ── Session management ───────────────────────────────

let timerInterval = null;
let seconds = 0;
let sessionData = null;

const LEVEL_TO_CEFR = {
  beginner: 'A1_A2',
  intermediate: 'B1_B2',
  advanced: 'C1_C2',
};

function createId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function defaultMicroGoals(mode = 'conversation') {
  const base = [
    {
      id: 'goal_speak_daily',
      label: 'Speak every turn',
      targetCount: 6,
      currentCount: 0,
    },
    {
      id: 'goal_echo_consistency',
      label: 'Echo at least one phrase each turn',
      targetCount: 6,
      currentCount: 0,
    },
  ];

  if (mode === 'interview') {
    base.push({
      id: 'goal_interview_clarity',
      label: 'Answer with clear 2-sentence responses',
      targetCount: 4,
      currentCount: 0,
    });
  } else {
    base.push({
      id: 'goal_confident_expression',
      label: 'Express one idea with confidence each turn',
      targetCount: 4,
      currentCount: 0,
    });
  }

  return base;
}

function mapWord(rawWord) {
  if (!rawWord || typeof rawWord !== 'object') return null;

  const term = rawWord.term || rawWord.word;
  if (!term) return null;

  return {
    word: term,
    meaning: rawWord.meaning_es || rawWord.meaning || rawWord.definition || '',
    definition: rawWord.meaning_es || rawWord.meaning || rawWord.definition || '',
    context: rawWord.example || rawWord.context || '',
    object_anchor: rawWord.object_anchor || '',
  };
}

function toIso(value) {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  return new Date().toISOString();
}

function createExercise(session, turnId, type, title, prompt, done = false) {
  if (!prompt) return null;
  return {
    id: createId('ex'),
    sessionId: session.id,
    turnId,
    type,
    title,
    prompt,
    status: done ? 'done' : 'pending',
    difficulty: 2,
    evidence: {},
    createdAt: new Date().toISOString(),
  };
}

function safeText(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function extractPhraseText(value) {
  if (typeof value === 'string') return safeText(value);
  if (value && typeof value === 'object') return safeText(value.text || value.phrase);
  return '';
}

function applyMicroGoalProgress(session, aiResponse) {
  const mg = aiResponse?.micro_goal;
  if (!mg || mg.progressDelta !== 1) return;

  const goalId = mg.goalId || 'goal_speak_daily';
  const existing = session.microGoals.find(g => g.id === goalId);
  if (existing) {
    existing.currentCount += 1;
    return;
  }

  session.microGoals.push({
    id: goalId,
    label: mg.label || 'Micro-goal',
    targetCount: 5,
    currentCount: 1,
  });
}

function deriveSoftCorrectionEntry(aiResponse) {
  const correction = aiResponse?.soft_correction;
  if (!correction) return null;

  const original = safeText(correction.original);
  const recast = safeText(correction.recast);
  if (!original && !recast) return null;

  return {
    original,
    corrected: recast,
    explanation: correction.reason || 'clarity',
    category: correction.reason || 'clarity',
  };
}

/** Start a new session */
export function startSession(level, topic, options = {}) {
  const mode = options.mode || 'conversation';

  seconds = 0;
  sessionData = {
    id: options.sessionId || createId('session'),
    mode,
    lang: options.lang || 'en',
    guidance: options.guidance || 'immersion',
    work: options.work || null,
    level: LEVEL_TO_CEFR[level] || level,
    levelRaw: level,
    topic,
    state: 'active',
    startAt: new Date().toISOString(),
    startTime: new Date().toISOString(),
    challengeLink: options.challengeLink || null,
    microGoals: Array.isArray(options.microGoals) && options.microGoals.length
      ? options.microGoals
      : defaultMicroGoals(mode),
    messages: [],
    turns: [],
    exercises: [],
    stateTransitions: [],
    errors: [],
    vocabulary: [],
  };

  // Start the timer
  const timerEl = document.getElementById('session-timer');
  timerInterval = setInterval(() => {
    seconds++;
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    timerEl.textContent = `${m}:${s}`;
  }, 1000);

  return sessionData;
}

/** Track state machine transitions for analytics/debug */
export function addSessionTransition(transition) {
  if (!sessionData || !transition) return;

  sessionData.stateTransitions.push({
    event: transition.event,
    previous: transition.previous,
    current: transition.current,
    payload: transition.payload ?? null,
    at: transition.at || new Date().toISOString(),
  });
}

/** Add a message exchange to the session */
export function addExchange(userText, aiResponse, meta = {}) {
  if (!sessionData) return;

  const turnId = createId('turn');
  const turnIndex = sessionData.turns.length + 1;

  const challengePrompt = safeText(aiResponse?.mini_challenge?.prompt || aiResponse?.challenge);
  const echoText = extractPhraseText(aiResponse?.echo_phrase);
  const pauseText = extractPhraseText(aiResponse?.pause_repeat);

  const practice = {
    echoDone: !!meta.practice?.echoDone,
    pauseRepeatDone: !!meta.practice?.pauseRepeatDone,
    challengeAnswered: !!meta.practice?.challengeAnswered,
    challengeUserText: safeText(meta.practice?.challengeUserText),
  };

  const turn = {
    id: turnId,
    sessionId: sessionData.id,
    index: turnIndex,
    startedAt: toIso(meta.startedAt),
    endedAt: toIso(meta.endedAt),
    userInput: {
      source: meta.inputSource || 'text',
      audio: meta.audio || undefined,
      stt: meta.stt || undefined,
      text: userText,
    },
    aiOutput: aiResponse,
    practice,
    metrics: {
      turnLatencyMs: meta.turnLatencyMs,
      userSpeakingMs: meta.userSpeakingMs,
      aiSpeakingMs: meta.aiSpeakingMs,
    },
  };

  sessionData.turns.push(turn);

  sessionData.messages.push(
    { role: 'user', content: userText },
    { role: 'assistant', content: JSON.stringify(aiResponse) },
  );

  // Track soft correction entries (new contract)
  const softCorrection = deriveSoftCorrectionEntry(aiResponse);
  if (softCorrection) sessionData.errors.push(softCorrection);

  // Backward compatibility with older correction payloads
  if (Array.isArray(aiResponse?.corrections) && aiResponse.corrections.length) {
    sessionData.errors.push(
      ...aiResponse.corrections.map(c => ({
        original: c.original,
        corrected: c.corrected,
        explanation: c.explanation,
        category: categorizeError(c),
      }))
    );
  }

  // Track vocabulary
  if (Array.isArray(aiResponse?.new_words) && aiResponse.new_words.length) {
    const mappedWords = aiResponse.new_words.map(mapWord).filter(Boolean);
    sessionData.vocabulary.push(...mappedWords);
  }

  // Derive exercises from each turn
  const turnExercises = [
    createExercise(sessionData, turnId, 'echo', 'Echo phrase', echoText, practice.echoDone),
    createExercise(sessionData, turnId, 'pause_repeat', 'Pause & Repeat', pauseText, practice.pauseRepeatDone),
    createExercise(sessionData, turnId, 'mini_challenge', 'Mini challenge', challengePrompt, practice.challengeAnswered),
  ].filter(Boolean);

  sessionData.exercises.push(...turnExercises);

  applyMicroGoalProgress(sessionData, aiResponse);

  return turn;
}

/** End the session and return data for summary */
export function endSession() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  if (!sessionData) return null;

  sessionData.state = 'completed';
  sessionData.endAt = new Date().toISOString();
  sessionData.endTime = new Date().toISOString();
  sessionData.durationSeconds = seconds;
  sessionData.totalTurns = sessionData.turns.length;

  const data = { ...sessionData };
  sessionData = null;
  seconds = 0;

  return data;
}

/** Store a "Say it" pronunciation attempt on the running session. */
export function recordPracticeAttempt({ target, score }) {
  if (!sessionData) return;
  sessionData.practiceAttempts = [
    ...(sessionData.practiceAttempts || []),
    { target, score, at: new Date().toISOString() },
  ].slice(-100);
}

/** Get current session data */
export function getCurrentSession() {
  return sessionData;
}

/** Simple error categorization */
function categorizeError(correction) {
  const text = (correction.explanation || '').toLowerCase();
  if (text.includes('tense') || text.includes('verb')) return 'grammar-verb';
  if (text.includes('article') || text.includes('the') || text.includes('a ')) return 'grammar-article';
  if (text.includes('preposition')) return 'preposition';
  if (text.includes('spelling') || text.includes('spell')) return 'spelling';
  if (text.includes('word order') || text.includes('syntax')) return 'syntax';
  if (text.includes('vocabulary') || text.includes('word choice')) return 'vocabulary';
  return 'other';
}
