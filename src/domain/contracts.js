// ── Runtime contracts and normalizers for strict LLM JSON ───────────────────

function isObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function asText(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function normalizeChunks(value, text = '') {
  if (Array.isArray(value)) {
    const arr = value.map(v => asText(v)).filter(Boolean);
    if (arr.length) return arr;
  }

  if (typeof value === 'string' && value.trim()) {
    if (value.includes('|')) {
      const arr = value.split('|').map(v => v.trim()).filter(Boolean);
      if (arr.length) return arr;
    }
    return [value.trim()];
  }

  const words = asText(text).split(/\s+/).filter(Boolean);
  if (words.length <= 4) return words.length ? [words.join(' ')] : [];

  const grouped = [];
  for (let i = 0; i < words.length; i += 4) {
    grouped.push(words.slice(i, i + 4).join(' '));
  }
  return grouped;
}

export function extractFirstJsonObject(text) {
  if (!text || typeof text !== 'string') return null;
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;

  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

function normalizePracticePhrase(value, fallbackText = '') {
  if (typeof value === 'string') {
    const text = asText(value, fallbackText);
    return {
      text,
      translation_es: '',
      chunks: normalizeChunks([], text),
      deliveryTip: 'Match rhythm and intonation naturally.',
    };
  }

  if (!isObject(value)) {
    const text = asText(fallbackText);
    return {
      text,
      translation_es: '',
      chunks: normalizeChunks([], text),
      deliveryTip: 'Match rhythm and intonation naturally.',
    };
  }

  const text = asText(value.text || value.phrase, fallbackText);
  return {
    text,
    translation_es: asText(value.translation_es || value.translation || value.meaning_es),
    // Romanized reading (e.g. romaji for Japanese); empty for other languages.
    reading: asText(value.reading),
    chunks: normalizeChunks(value.chunks, text),
    deliveryTip: asText(value.deliveryTip || value.tip, 'Match rhythm and intonation naturally.'),
  };
}

function normalizeMiniChallenge(value, fallback = '') {
  const allowed = ['1_sentence', '2_sentences', '30_seconds', 'free'];

  if (typeof value === 'string') {
    return {
      prompt: asText(value, fallback),
      translation_es: '',
      expectedFormat: 'free',
      successCriteria: ['clarity', 'topic relevance'],
    };
  }

  if (!isObject(value)) {
    return {
      prompt: asText(fallback, 'Answer in your own words.'),
      translation_es: '',
      expectedFormat: 'free',
      successCriteria: ['clarity', 'topic relevance'],
    };
  }

  const expectedFormat = asText(value.expectedFormat, 'free');
  return {
    prompt: asText(value.prompt, fallback || 'Answer in your own words.'),
    translation_es: asText(value.translation_es || value.translation || value.meaning_es),
    expectedFormat: allowed.includes(expectedFormat) ? expectedFormat : 'free',
    successCriteria: Array.isArray(value.successCriteria)
      ? value.successCriteria.map(v => asText(v)).filter(Boolean).slice(0, 5)
      : ['clarity', 'topic relevance'],
  };
}

function normalizeSoftCorrection(value, fallbackNudge = '') {
  if (isObject(value)) {
    const reason = asText(value.reason, 'clarity');
    const allowedReason = ['clarity', 'meaning_ambiguity', 'high_friction', 'bilingual_bridge'];
    const original = asText(value.original);
    const recast = asText(value.recast);
    const recastPhonetic = asText(value.recast_phonetic || value.phonetic);

    if (!original && !recast) return null;
    return {
      original,
      recast: recast || original,
      recast_phonetic: recastPhonetic,
      reason: allowedReason.includes(reason) ? reason : 'clarity',
    };
  }

  const nudge = asText(value, fallbackNudge);
  if (!nudge) return null;
  return {
    original: '',
    recast: nudge,
    recast_phonetic: '',
    reason: 'clarity',
  };
}

function normalizeMicroGoal(value) {
  if (!isObject(value)) {
    return {
      goalId: 'goal_speak_daily',
      label: 'Speak every turn',
      progressDelta: 1,
      encouragement: 'Great consistency—keep going.',
    };
  }

  return {
    goalId: asText(value.goalId, 'goal_speak_daily'),
    label: asText(value.label, 'Speak every turn'),
    progressDelta: value.progressDelta === 0 ? 0 : 1,
    encouragement: asText(value.encouragement, 'Great consistency—keep going.'),
  };
}

function normalizePronunciationItem(value) {
  if (!isObject(value)) return null;
  const wordOrPhrase = asText(value.word_or_phrase || value.word || value.phrase);
  if (!wordOrPhrase) return null;

  return {
    word_or_phrase: wordOrPhrase,
    ipa: asText(value.ipa),
    spanish_approximation: asText(value.spanish_approximation || value.es_approx),
    common_mistake: asText(value.common_mistake),
    practice_drill: asText(value.practice_drill || value.drill),
  };
}

/**
 * pronunciation_help is always an array in the v1.0 contract. We accept the
 * older single-object shape for backwards compatibility and coerce it.
 * Empty or invalid items are dropped; we cap at 3 items to keep the UI calm.
 */
function normalizePronunciationHelp(value) {
  if (value == null) return [];
  if (Array.isArray(value)) {
    return value.map(normalizePronunciationItem).filter(Boolean).slice(0, 3);
  }
  if (isObject(value)) {
    const single = normalizePronunciationItem(value);
    return single ? [single] : [];
  }
  return [];
}

function normalizeWords(words) {
  if (!Array.isArray(words)) return [];

  return words
    .map(w => {
      if (!isObject(w)) return null;
      const term = asText(w.term || w.word);
      if (!term) return null;
      return {
        term,
        meaning_es: asText(w.meaning_es || w.meaning || w.definition),
        example: asText(w.example || w.context),
        reading: asText(w.reading),
        object_anchor: asText(w.object_anchor),
      };
    })
    .filter(Boolean)
    .slice(0, 6);
}

function bestEffortPhrase(reply = '') {
  const sentence = asText(reply)
    .split(/[.!?]/)
    .map(s => s.trim())
    .find(Boolean);

  return sentence || asText(reply, "Let's practice this line.");
}

export function normalizeTurnOutput(raw) {
  const source = isObject(raw) ? raw : { reply: asText(raw) };
  const reply = asText(source.reply, "Let's keep practicing with one phrase.");
  const replyEs = asText(source.reply_es || source.reply_translation || source.translation_es);

  const echo = normalizePracticePhrase(source.echo_phrase, bestEffortPhrase(reply));
  const pause = normalizePracticePhrase(source.pause_repeat, echo.text);
  const challenge = normalizeMiniChallenge(source.mini_challenge, source.challenge);

  return {
    version: '1.0',
    type: 'turn_output',
    reply,
    reply_es: replyEs,
    echo_phrase: echo,
    pause_repeat: pause,
    mini_challenge: challenge,
    soft_correction: normalizeSoftCorrection(source.soft_correction, source.nudge),
    micro_goal: normalizeMicroGoal(source.micro_goal),
    pronunciation_help: normalizePronunciationHelp(source.pronunciation_help),
    new_words: normalizeWords(source.new_words),
  };
}

export function validateTurnOutput(value) {
  const errors = [];

  if (!isObject(value)) errors.push('turn_output must be an object');
  if (value?.version !== '1.0') errors.push('version must be 1.0');
  if (value?.type !== 'turn_output') errors.push('type must be turn_output');
  if (!asText(value?.reply)) errors.push('reply is required');
  if (!asText(value?.echo_phrase?.text)) errors.push('echo_phrase.text is required');
  if (!asText(value?.pause_repeat?.text)) errors.push('pause_repeat.text is required');
  if (!asText(value?.mini_challenge?.prompt)) errors.push('mini_challenge.prompt is required');

  return { ok: errors.length === 0, errors };
}

function normalizePattern(item) {
  if (!isObject(item)) return null;
  const pattern = asText(item.pattern);
  if (!pattern) return null;
  return {
    pattern,
    example: asText(item.example),
    tip: asText(item.tip),
  };
}

function normalizeVocabulary(item) {
  if (!isObject(item)) return null;
  const term = asText(item.term || item.word);
  if (!term) return null;
  return {
    term,
    meaning_es: asText(item.meaning_es || item.meaning || item.definition),
    context: asText(item.context || item.example),
    reading: asText(item.reading),
    object_anchor: asText(item.object_anchor),
  };
}

function normalizeMicroGoalReview(item) {
  if (!isObject(item)) return null;
  const goalId = asText(item.goalId);
  if (!goalId) return null;
  const rawCompletion = Number(item.completion);
  return {
    goalId,
    completion: Number.isFinite(rawCompletion) ? Math.min(1, Math.max(0, rawCompletion)) : 0,
    feedback: asText(item.feedback),
  };
}

function asStringArray(value) {
  if (Array.isArray(value)) return value.map(v => asText(v)).filter(Boolean);
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  return [];
}

export function normalizeSummaryOutput(raw) {
  const source = isObject(raw) ? raw : {};

  const communicationWins = asStringArray(source.communication_wins);
  if (typeof source.communication_wins === 'string' && source.communication_wins.trim()) {
    communicationWins.push(source.communication_wins.trim());
  }

  const phrasesToReplay = asStringArray(source.phrases_to_replay || source.echo_highlights);

  const patternsRaw = Array.isArray(source.patterns_to_absorb) ? source.patterns_to_absorb : [];
  const patterns = patternsRaw.map(normalizePattern).filter(Boolean);

  const vocabRaw = Array.isArray(source.vocabulary)
    ? source.vocabulary
    : Array.isArray(source.new_vocabulary)
      ? source.new_vocabulary
      : [];
  const vocabulary = vocabRaw.map(normalizeVocabulary).filter(Boolean);

  const microGoalReview = Array.isArray(source.micro_goal_review)
    ? source.micro_goal_review.map(normalizeMicroGoalReview).filter(Boolean)
    : [];

  const nextSessionPlan = asStringArray(source.next_session_plan || source.next_session);

  return {
    version: '1.0',
    type: 'session_summary',
    communication_wins: communicationWins.length
      ? communicationWins
      : ['You kept expressing your ideas and sustaining communication.'],
    phrases_to_replay: phrasesToReplay,
    patterns_to_absorb: patterns,
    vocabulary,
    micro_goal_review: microGoalReview,
    next_session_plan: nextSessionPlan.length
      ? nextSessionPlan
      : ['Repeat today\'s key phrases aloud in one short speaking round.'],
  };
}

export function validateSummaryOutput(value) {
  const errors = [];

  if (!isObject(value)) errors.push('session_summary must be an object');
  if (value?.version !== '1.0') errors.push('version must be 1.0');
  if (value?.type !== 'session_summary') errors.push('type must be session_summary');
  if (!Array.isArray(value?.communication_wins) || value.communication_wins.length === 0) {
    errors.push('communication_wins must be a non-empty array');
  }
  if (!Array.isArray(value?.next_session_plan) || value.next_session_plan.length === 0) {
    errors.push('next_session_plan must be a non-empty array');
  }

  return { ok: errors.length === 0, errors };
}