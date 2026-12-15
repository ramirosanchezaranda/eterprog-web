export type ID = string;
export type ISODate = string;

export type CEFRLevel = 'A1_A2' | 'B1_B2' | 'C1_C2';
export type SessionMode = 'conversation' | 'interview' | 'echoing' | 'shadowing';
export type InputSource = 'voice' | 'text';

export interface MediaRef {
  uri: string;
  mimeType: string;
  durationMs?: number;
}

export interface STTResult {
  transcript: string;
  confidence?: number;
  latencyMs?: number;
}

export interface PracticePhrase {
  text: string;
  chunks: string[];
  deliveryTip: string;
}

export interface MiniChallenge {
  prompt: string;
  expectedFormat: '1_sentence' | '2_sentences' | '30_seconds' | 'free';
  successCriteria: string[];
}

export interface SoftCorrection {
  original: string;
  recast: string;
  reason: 'clarity' | 'meaning_ambiguity' | 'high_friction';
}

export interface MicroGoalProgress {
  goalId: string;
  label: string;
  progressDelta: 0 | 1;
  encouragement: string;
}

export interface LLMTurnOutput {
  version: '1.0';
  type: 'turn_output';
  reply: string;
  echo_phrase: PracticePhrase;
  pause_repeat: PracticePhrase;
  mini_challenge: MiniChallenge;
  soft_correction: SoftCorrection | null;
  micro_goal: MicroGoalProgress;
  new_words: Array<{
    term: string;
    meaning_es: string;
    example: string;
    object_anchor?: string;
  }>;
}

export interface Turn {
  id: ID;
  sessionId: ID;
  index: number;
  startedAt: ISODate;
  endedAt?: ISODate;
  userInput: {
    source: InputSource;
    audio?: MediaRef;
    stt?: STTResult;
    text: string;
  };
  aiOutput: LLMTurnOutput;
  practice: {
    echoDone: boolean;
    pauseRepeatDone: boolean;
    challengeAnswered: boolean;
    challengeUserText?: string;
  };
  metrics?: {
    turnLatencyMs?: number;
    userSpeakingMs?: number;
    aiSpeakingMs?: number;
  };
}

export type ExerciseType =
  | 'echo'
  | 'pause_repeat'
  | 'mini_challenge'
  | 'shadowing'
  | 'mind_map'
  | 'post_it_object';

export interface Exercise {
  id: ID;
  sessionId: ID;
  turnId?: ID;
  type: ExerciseType;
  title: string;
  prompt: string;
  status: 'pending' | 'in_progress' | 'done' | 'skipped';
  difficulty: 1 | 2 | 3 | 4 | 5;
  evidence?: {
    audio?: MediaRef;
    text?: string;
  };
  score?: number;
}

export interface SessionSummary {
  version: '1.0';
  type: 'session_summary';
  communication_wins: string[];
  phrases_to_replay: string[];
  patterns_to_absorb: Array<{
    pattern: string;
    example: string;
    tip: string;
  }>;
  vocabulary: Array<{
    term: string;
    meaning_es: string;
    context: string;
    object_anchor?: string;
  }>;
  micro_goal_review: Array<{
    goalId: string;
    completion: number;
    feedback: string;
  }>;
  next_session_plan: string[];
}

export interface Session {
  id: ID;
  userId?: ID;
  mode: SessionMode;
  level: CEFRLevel;
  topic?: string;
  startAt: ISODate;
  endAt?: ISODate;
  state: 'setup' | 'active' | 'summarizing' | 'completed' | 'aborted';
  turns: Turn[];
  exercises: Exercise[];
  microGoals: Array<{
    id: string;
    label: string;
    targetCount: number;
    currentCount: number;
  }>;
  challengeLink?: {
    challengeId: ID;
    dayNumber: number;
  };
  summary?: SessionSummary;
}

export interface ChallengeDay {
  id: ID;
  challengeId: ID;
  dayNumber: number;
  date: ISODate;
  status: 'locked' | 'available' | 'completed' | 'missed';
  required: {
    minMinutes: number;
    minTurns: number;
    includeVoiceRecording: boolean;
  };
  result?: {
    sessionId: ID;
    recording?: MediaRef;
    reflection: string;
    streakAfterCompletion: number;
  };
  focus: {
    topic?: string;
    microGoalLabel: string;
    shadowingClipRef?: string;
    learnToLearnTask?: 'mind_map' | 'post_it_object';
  };
}

export interface STTPort {
  transcribe(input: { audio: MediaRef; language: string }): Promise<STTResult>;
}

export interface TTSPort {
  speak(input: { text: string; rate?: number; language: string }): Promise<void>;
  stop(): void;
}

export interface LLMPort {
  generateTurn(input: { userText: string }): Promise<LLMTurnOutput>;
  generateSummary(input: { transcript: string }): Promise<SessionSummary>;
}