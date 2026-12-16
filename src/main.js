// ── eterProg — Main entry point ───────────────────────

import { t, setUiLang, getUiLang, applyI18n } from './i18n.js';
import { initAudio, startRecording, stopRecording, isRecording, transcribe, releaseAudio, setAudioApiKey, isWebSpeechSupported, startWebSpeech, stopWebSpeech, isWebSpeechListening, setSpeechLanguage } from './audio.js';
import { initChat, sendMessage, parseResponse, generateSummary, resetChat, setChatConfig, getHistory } from './chat.js';
import { initTTS, speak, speakMixed, setTtsLanguage, stop as stopTTS } from './tts.js';
import { startSession, addExchange, endSession, addSessionTransition, recordPracticeAttempt } from './session.js';
import { saveSession, saveExercises, saveErrors, upsertWord, setSetting, getSetting, recordPracticeDay, exportAll, importAll } from './db.js';
import { toDateKey, sessionQualifies } from './domain/streak.js';
import { createSessionMachine } from './core/session-machine.js';
import { createTurnOrchestrator } from './core/turn-orchestrator.js';
import { encryptSecret, decryptSecret } from './core/secret-store.js';
import { renderChallenge } from './ui/challenge.js';
import { renderProgress } from './ui/progress.js';
import { renderAssistantMessage } from './ui/messages.js';
import { renderSummary as renderSummaryView, renderInterviewScorecard } from './ui/summary.js';
import { initReview } from './ui/review.js';
import { initEstudio } from './ui/estudio.js';
import { initWork } from './ui/work.js';
import { getRole, getScenario } from './work/catalog.js';
import { evaluateInterview } from './work/service.js';
import { extractPartialReply } from './domain/stream.js';
import { scoreAttempt } from './domain/pronunciation.js';
import { escapeHtml } from './ui/messages.js';
import { englishWelcome } from './welcome.js';
import { SESSION_KICKOFF } from './prompts.js';
import { LANGUAGES, getLanguage, resolveGuidance } from './languages.js';
import { apiUrl } from './api.js';

// ── DOM Elements ─────────────────────────────────────
const setupScreen  = document.getElementById('setup-screen');
const chatScreen   = document.getElementById('chat-screen');
const summaryScreen = document.getElementById('summary-screen');

const btnStart       = document.getElementById('btn-start');
const btnEndSession  = document.getElementById('btn-end-session');
const btnRecord      = document.getElementById('btn-record');
const btnSend        = document.getElementById('btn-send');
const btnNewSession  = document.getElementById('btn-new-session');
const btnTheme       = document.getElementById('btn-theme');
const btnSettings    = document.getElementById('btn-settings');

const textInput          = document.getElementById('text-input');
const messagesEl         = document.getElementById('messages');
const recordingIndicator = document.getElementById('recording-indicator');
const summaryContent     = document.getElementById('summary-content');
const levelSelect        = document.getElementById('user-level');
const topicInput         = document.getElementById('session-topic');

// Settings modal elements
const settingsOverlay  = document.getElementById('settings-overlay');
const btnCloseSettings = document.getElementById('btn-close-settings');
const btnSaveSettings  = document.getElementById('btn-save-settings');
const btnToggleKeyVis  = document.getElementById('btn-toggle-key-vis');
const settingsApiKey   = document.getElementById('settings-api-key');
const settingsModel    = document.getElementById('settings-model');
const settingsTtsSpeed = document.getElementById('settings-tts-speed');
const ttsSpeedVal      = document.getElementById('tts-speed-val');
const settingsAutoTts  = document.getElementById('settings-auto-tts');
const settingsProvider = document.getElementById('settings-provider');
const settingsLocalUrl = document.getElementById('settings-local-url');
const groupApiKey      = document.getElementById('group-api-key');
const groupLocalUrl    = document.getElementById('group-local-url');

let isProcessing = false;
let audioReady = false;
let autoTTS = true;
let ttsSpeed = 0.9;
let currentMode = 'conversation'; // mode selected on the Practice tab
let sessionMode = 'conversation'; // mode of the running session (may be 'work')
let useWebSpeech = false;   // true = browser STT, false = Groq Whisper
let webSpeechPromise = null; // holds the Promise from startWebSpeech()
let hasServerKey = false;    // true when the backend has its own Groq key configured
let localProviderEnabled = true; // false when the backend refuses to proxy a local LLM

// ── Turn metrics ─────────────────────────────────────
// Captured between ptt_down → ptt_up and between TTS.start → TTS.end.
// Consumed by addExchange() so each Turn persists real timings.
let recordingStartedAt = 0;   // ms timestamp at PTT down / text submit
let userSpeakingMs = 0;       // ms spent recording the last user turn
let ttsStartedAt = 0;         // ms timestamp when TTS began speaking
let aiSpeakingMs = 0;         // ms the assistant TTS spoke in last turn

// Long recordings are slow to transcribe and can exceed the upload limit,
// so push-to-talk stops by itself after a minute.
const MAX_RECORDING_MS = 60_000;
let recordingLimitTimer = null;

let review = null; // Review tab controller (spaced repetition)
let workTab = null; // Tech tab controller
let targetLang = 'en';            // language being learned
let currentGuidance = 'immersion'; // guidance used by the running session
const targetLangSelect = document.getElementById('target-lang');
const guidanceSelect = document.getElementById('guidance');

const sessionMachine = createSessionMachine();
const turnOrchestrator = createTurnOrchestrator({ machine: sessionMachine, sendMessage, parseResponse });
sessionMachine.subscribe(addSessionTransition);

// Mode labels — change block labels based on practice mode
const MODE_LABELS = {
  conversation: {
    echo: 'Echo this',
    pause: 'Pause & Repeat',
    challenge: 'Try this',
  },
  interview: {
    echo: 'You could say',
    pause: 'Another way to answer',
    challenge: 'Bonus question',
  },
  echoing: {
    echo: 'Echo this',
    pause: 'Now from memory',
    challenge: 'One more',
  },
  work: {
    echo: 'You could say',
    pause: 'Another way to say it',
    challenge: 'Your turn',
  },
  shadowing: {
    echo: 'Shadow this (speak along)',
    pause: 'Now on your own',
    challenge: 'Push the pace',
  },
};

function ensureTurnInputReady(source = 'text') {
  const current = sessionMachine.getState();

  if (current === 'practice_loop' && sessionMachine.can('challenge_answered')) {
    sessionMachine.transition('challenge_answered', { source });
  }

  if (sessionMachine.getState() === 'recoverable_error' && sessionMachine.can('retry')) {
    sessionMachine.transition('retry', { source });
  }
}

function toLegacyAssistantShape(output) {
  if (!output || typeof output !== 'object') return output;

  const echoText = output?.echo_phrase?.text || output?.echo_phrase?.phrase || '';
  const pauseText = typeof output?.pause_repeat === 'string'
    ? output.pause_repeat
    : output?.pause_repeat?.text || '';

  return {
    ...output,
    reply_es: output?.reply_es || '',
    echo_phrase: output.echo_phrase
      ? {
          ...output.echo_phrase,
          phrase: echoText,
          tip: output.echo_phrase?.deliveryTip || output.echo_phrase?.tip || '',
          translation_es: output.echo_phrase?.translation_es || '',
        }
      : null,
    pause_repeat: pauseText,
    pause_repeat_translation_es: output?.pause_repeat?.translation_es || '',
    pause_repeat_reading: output?.pause_repeat?.reading || '',
    challenge: output?.mini_challenge?.prompt || output?.challenge || '',
    challenge_translation_es: output?.mini_challenge?.translation_es || '',
    nudge: output?.soft_correction?.recast || output?.nudge || '',
    pronunciation_help: output?.pronunciation_help || null,
  };
}

// ── Theme ────────────────────────────────────────────
const iconSun  = document.getElementById('icon-sun');
const iconMoon = document.getElementById('icon-moon');

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  if (theme === 'dark') {
    iconSun.classList.add('hidden');
    iconMoon.classList.remove('hidden');
  } else {
    iconSun.classList.remove('hidden');
    iconMoon.classList.add('hidden');
  }
}

async function initTheme() {
  const saved = await getSetting('theme');
  const preferred = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(preferred);
}

async function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  await setSetting('theme', next);
}

// ── Settings ─────────────────────────────────────────
function openSettings() {
  settingsOverlay.classList.remove('hidden');
}
function closeSettings() {
  settingsOverlay.classList.add('hidden');
}

async function loadSettings() {
  const storedKey = await getSetting('groq_api_key');
  const key      = storedKey ? await decryptSecret(storedKey) : '';
  const model    = await getSetting('model');
  const speed    = await getSetting('tts_speed');
  const auto     = await getSetting('auto_tts');
  const prov     = await getSetting('provider');
  const lUrl     = await getSetting('local_url');

  if (key) settingsApiKey.value = key;
  if (model) settingsModel.value = model;
  // A saved model that is no longer offered (e.g. a retired one) leaves the
  // select empty — fall back to the default.
  if (!settingsModel.value) settingsModel.value = 'openai/gpt-oss-120b';
  if (prov) {
    settingsProvider.value = prov;
    toggleProviderUI(prov);
  }
  if (lUrl) settingsLocalUrl.value = lUrl;
  if (speed !== null && speed !== undefined) {
    ttsSpeed = parseFloat(speed);
    settingsTtsSpeed.value = ttsSpeed;
    ttsSpeedVal.textContent = ttsSpeed + 'x';
  }
  if (auto !== null && auto !== undefined) {
    autoTTS = !!auto;
    settingsAutoTts.checked = autoTTS;
  }

  // Apply to modules
  applyApiConfig(key || '', settingsModel.value, prov || 'groq', lUrl || 'http://localhost:1234');
}

async function saveSettingsToDb() {
  const key   = settingsApiKey.value.trim();
  const model = settingsModel.value;
  const prov  = settingsProvider.value;
  const lUrl  = settingsLocalUrl.value.trim() || 'http://localhost:1234';
  ttsSpeed    = parseFloat(settingsTtsSpeed.value);
  autoTTS     = settingsAutoTts.checked;

  const encrypted = key ? await encryptSecret(key) : '';
  await setSetting('groq_api_key', encrypted);
  await setSetting('model', model);
  await setSetting('provider', prov);
  await setSetting('local_url', lUrl);
  await setSetting('tts_speed', ttsSpeed);
  await setSetting('auto_tts', autoTTS);

  applyApiConfig(key, model, prov, lUrl);

  // Switching the interface language re-renders everything: reload.
  const uiLang = document.getElementById('settings-ui-lang')?.value;
  if (uiLang && uiLang !== getUiLang()) {
    await setSetting('ui_lang', uiLang);
    window.location.reload();
    return;
  }
  closeSettings();
}

function applyApiConfig(key, model, prov = 'groq', lUrl = 'http://localhost:1234') {
  setChatConfig({ key, model, prov, lUrl });
  setAudioApiKey(key);
}

function toggleProviderUI(prov) {
  if (prov === 'local') {
    groupApiKey.classList.add('hidden');
    groupLocalUrl.classList.remove('hidden');
  } else {
    groupApiKey.classList.remove('hidden');
    groupLocalUrl.classList.add('hidden');
  }

  // Warn if the user picks "local" on a deployed site — it will fail.
  const warning = document.getElementById('local-prod-warning');
  if (warning) {
    warning.style.display = (prov === 'local' && !localProviderEnabled) ? 'block' : 'none';
  }
}

// ── Target language ──────────────────────────────────
const GUIDANCE_NOTES = {
  guided: 'The tutor talks to you in Spanish and hands you phrases to say ("se dice …"), switching to {name} as you answer in it.',
  immersion: 'The tutor speaks only {name}; Spanish translations appear as subtitles.',
};

function updateGuidanceNote() {
  const note = document.getElementById('guidance-note');
  if (!note) return;
  const resolved = resolveGuidance(guidanceSelect.value, levelSelect.value);
  const text = t(GUIDANCE_NOTES[resolved], { name: t(getLanguage(targetLang).name) });
  note.textContent = guidanceSelect.value === 'auto' ? t('Auto: {text}', { text }) : text;
}

function applyTargetLanguage(code) {
  targetLang = LANGUAGES[code] ? code : 'en';
  targetLangSelect.value = targetLang;
  const L = getLanguage(targetLang);
  setTtsLanguage(targetLang);
  textInput.placeholder = t('Type in {language} (or Spanish)…', { language: t(L.name) });
  updateGuidanceNote();
}

// ── Backup (export / import) ─────────────────────────
function initBackup() {
  const status = document.getElementById('backup-status');
  const fileInput = document.getElementById('import-file');

  document.getElementById('btn-export')?.addEventListener('click', async () => {
    try {
      const data = await exportAll();
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `eterprog-backup-${toDateKey()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const n = data.stores.sessions.length;
      status.textContent = t('Backup saved: {sessions} sessions, {words} words.', { sessions: n, words: data.stores.vocabulary.length });
    } catch (err) {
      console.error('Export failed', err);
      status.textContent = t('Export failed. Try again.');
    }
  });

  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const counts = await importAll(JSON.parse(await file.text()));
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      status.textContent = t('Imported {total} records ({sessions} sessions, {words} words). Reloading…', { total, sessions: counts.sessions, words: counts.vocabulary });
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      console.error('Import failed', err);
      status.textContent = err instanceof SyntaxError ? t("That file isn't valid JSON.") : t(err.message || 'Import failed.');
    }
  });
}

// ── Screen management ────────────────────────────────
const estudioScreen = document.getElementById('estudio-screen');
let estudio = null; // pestaña Aprender y sesión de estudio

function showScreen(screen) {
  [setupScreen, chatScreen, summaryScreen, estudioScreen].forEach(s => s.classList.remove('active'));
  screen.classList.add('active');
}

// ── Initialize ───────────────────────────────────────
async function fetchServerConfig() {
  try {
    // Con mala señal no puede trabar el arranque: estudiar no depende del servidor.
    const res = await fetch(apiUrl('/api/config'), { method: 'GET', signal: AbortSignal.timeout(3000) });
    if (!res.ok) return;
    const data = await res.json();
    hasServerKey = !!data?.hasServerKey;
    localProviderEnabled = data?.localProviderEnabled !== false;
  } catch {
    // Offline or dev backend down — assume no server key.
    hasServerKey = false;
  }
}

async function init() {
  // Interface language first, so everything rendered below is translated.
  setUiLang(await getSetting('ui_lang') || 'es');
  applyI18n();
  const uiLangSelect = document.getElementById('settings-ui-lang');
  if (uiLangSelect) uiLangSelect.value = getUiLang();
  initTTS();
  await initTheme();
  await fetchServerConfig();
  await loadSettings();

  // Reflect server-key availability in the Settings dialog placeholder / hint.
  const hint = settingsApiKey?.parentElement?.parentElement?.querySelector('.settings-hint');
  if (hasServerKey && settingsApiKey && hint) {
    settingsApiKey.placeholder = t('gsk_... (leave empty to use the shared key)');
    hint.innerHTML = t('A shared Groq key is available on the server — you can leave this blank. Bring your own at {link} for unlimited usage.', { link: '<a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a>' });
  }

  // Restore last level
  const lastLevel = await getSetting('level');
  if (lastLevel) levelSelect.value = lastLevel;

  // Restore language and guidance
  const savedGuidance = await getSetting('guidance');
  if (savedGuidance) guidanceSelect.value = savedGuidance;
  applyTargetLanguage(await getSetting('target_lang') || 'en');
  targetLangSelect.addEventListener('change', async () => {
    applyTargetLanguage(targetLangSelect.value);
    await setSetting('target_lang', targetLang);
    review?.updateBadge();
  });
  guidanceSelect.addEventListener('change', async () => {
    updateGuidanceNote();
    await setSetting('guidance', guidanceSelect.value);
  });
  levelSelect.addEventListener('change', updateGuidanceNote);

  // Event listeners
  btnTheme.addEventListener('click', toggleTheme);
  btnSettings.addEventListener('click', openSettings);
  btnCloseSettings.addEventListener('click', closeSettings);
  btnSaveSettings.addEventListener('click', saveSettingsToDb);
  settingsOverlay.addEventListener('click', (e) => {
    if (e.target === settingsOverlay) closeSettings();
  });
  btnToggleKeyVis.addEventListener('click', () => {
    const isPass = settingsApiKey.type === 'password';
    settingsApiKey.type = isPass ? 'text' : 'password';
  });
  settingsTtsSpeed.addEventListener('input', () => {
    ttsSpeedVal.textContent = settingsTtsSpeed.value + 'x';
  });
  settingsProvider.addEventListener('change', () => {
    toggleProviderUI(settingsProvider.value);
  });

  // Mode selector
  const modeSelector = document.getElementById('mode-selector');
  modeSelector.addEventListener('click', (e) => {
    const card = e.target.closest('.mode-card');
    if (!card) return;
    modeSelector.querySelectorAll('.mode-card').forEach(c => c.classList.remove('active'));
    card.classList.add('active');
    currentMode = card.dataset.mode;
  });

  // Setup tabs: Practice / History / Challenge
  const setupNav = document.getElementById('setup-nav');
  if (setupNav) {
    setupNav.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-tab]');
      if (!btn) return;
      const tab = btn.dataset.tab;
      setupNav.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
      // El encabezado de la tarjeta cambia en Progreso, como en el boceto 5.
      const [titulo, bajada] = tab === 'challenge'
        ? ['Tu progreso', 'Todo sale del Tech Career Manual · Edición 05']
        : ['eterProg', 'Estudiá el Tech Career Manual sección por sección.'];
      document.querySelector('.setup-card h2').textContent = titulo;
      document.getElementById('setup-subtitle').textContent = bajada;

      document.querySelectorAll('.setup-tab').forEach(el => el.classList.add('hidden'));
      const active = document.getElementById(`setup-tab-${tab}`);
      if (active) active.classList.remove('hidden');

      // Lessons render wider content than the setup form.
      document.querySelector('.setup-card')?.classList.toggle('wide', tab === 'tech');

      if (tab === 'aprender') {
        await estudio?.refresh();
      } else if (tab === 'review') {
        await review?.refresh();
      } else if (tab === 'tech') {
        workTab?.refresh();
      } else if (tab === 'challenge') {
        await renderProgress(document.getElementById('progress-panel'), {
          abrirSeccion: (id) => estudio?.abrirSeccion(id),
          irARepaso: () => setupNav.querySelector('[data-tab="review"]')?.click(),
        });
        await renderChallenge(
          document.getElementById('challenge-grid'),
          document.getElementById('challenge-summary'),
        );
      }
    });
  }

  review = initReview(document.getElementById('review-root'), document.getElementById('review-badge'), {
    speak: (text) => speak(text, Math.max(0.5, ttsSpeed - 0.1)),
    getLang: () => targetLang,
    onPracticeDay: () => recordPracticeDay(toDateKey(), { type: 'review' }),
  });
  review.updateBadge();

  estudio = initEstudio(document.getElementById('setup-tab-aprender'), estudioScreen, {
    speak: (text) => speak(text, ttsSpeed, 'es'),
    stop: stopTTS,
    onPracticeDay: () => recordPracticeDay(toDateKey(), { type: 'estudio' }),
    abrir: () => showScreen(estudioScreen),
    cerrar: () => {
      showScreen(setupScreen);
      // Vuelve a dibujar la pestaña abierta (Progreso o Aprender) con lo recién estudiado.
      document.querySelector('#setup-nav button.active')?.click();
    },
  });
  estudio.refresh();

  workTab = initWork(document.getElementById('setup-tab-tech'), {
    speak: (text) => speak(text, Math.max(0.5, ttsSpeed - 0.1)),
    getLevel: () => levelSelect.value,
    getLang: () => targetLang,
    onWordSaved: () => review?.updateBadge(),
    startScenario: ({ role, scenario, stack, context, jobDescription, cv }) => handleStart({
      mode: 'work',
      topic: context,
      work: { role, scenario, stack, jobDescription, cv },
      title: `${getScenario(scenario).title} · ${getRole(role).label}${context ? ` — ${context}` : ''}`,
    }),
  });

  initBackup();

  btnStart.addEventListener('click', () => handleStart());
  btnEndSession.addEventListener('click', handleEndSession);
  btnSend.addEventListener('click', handleSendText);
  btnNewSession.addEventListener('click', () => {
    showScreen(setupScreen);
    // Reset to the Practice tab after finishing a session
    const nav = document.getElementById('setup-nav');
    if (nav) {
      nav.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.tab === 'practice'));
    }
    document.querySelectorAll('.setup-tab').forEach(el => el.classList.add('hidden'));
    const practiceTab = document.getElementById('setup-tab-practice');
    if (practiceTab) practiceTab.classList.remove('hidden');
    document.querySelector('.setup-card')?.classList.remove('wide');
  });

  messagesEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-practice]');
    if (btn) togglePractice(btn);
  });

  textInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  });

  // PTT (Push to Talk) — mouse & touch
  btnRecord.addEventListener('mousedown', handleRecordStart);
  btnRecord.addEventListener('mouseup', handleRecordStop);
  btnRecord.addEventListener('mouseleave', handleRecordStop);
  btnRecord.addEventListener('touchstart', (e) => { e.preventDefault(); handleRecordStart(); });
  btnRecord.addEventListener('touchend', (e) => { e.preventDefault(); handleRecordStop(); });

  // PTT — spacebar (hold to record)
  let spaceHeld = false;
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    // Don't hijack space when typing in an input/textarea
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    // Don't hijack when chat screen isn't active
    if (!chatScreen.classList.contains('active')) return;
    e.preventDefault();
    if (spaceHeld) return; // ignore key repeat
    spaceHeld = true;
    handleRecordStart();
  });
  document.addEventListener('keyup', (e) => {
    if (e.code !== 'Space') return;
    if (!spaceHeld) return;
    spaceHeld = false;
    handleRecordStop();
  });

  // eterProg: estudiar no necesita clave, así que Configuración ya no se abre
  // al arrancar; handleStart la pide cuando una sesión con IA la necesita.
}

// ── Start session ────────────────────────────────────
/**
 * Start a voice session. Without options it uses the Practice tab; the Tech
 * tab passes { mode: 'work', work, topic, title }.
 */
async function handleStart(options = {}) {
  const prov = settingsProvider.value || await getSetting('provider') || 'groq';

  // Check for API key (only for Groq). Accept either a user-provided key
  // stored locally OR a server-side fallback key exposed via /api/config.
  if (prov !== 'local') {
    const encKey = await getSetting('groq_api_key');
    const key = encKey ? await decryptSecret(encKey) : '';
    if (!key && !hasServerKey) {
      openSettings();
      return;
    }
  }

  const level = levelSelect.value;
  const topic = options.topic ?? topicInput.value.trim();
  const mode = options.mode || currentMode;
  const work = options.work || null;
  sessionMode = mode;

  sessionMachine.force('setup');
  if (sessionMachine.can('start_session')) {
    sessionMachine.transition('start_session', { level, topic, mode });
  }

  await setSetting('level', level);

  // Init audio on first session (requires user gesture)
  let audioInitFailed = false;
  if (!audioReady) {
    try {
      await initAudio();
      audioReady = true;
    } catch (err) {
      audioInitFailed = true;
      console.warn('Microphone not available:', err);
      // Fallback to Web Speech API if mic init fails
      if (isWebSpeechSupported()) {
        useWebSpeech = true;
        console.log('Using Web Speech API for STT (mic init failed)');
      }
    }
  }

  if (audioInitFailed) {
    if (sessionMachine.can('audio_error')) {
      sessionMachine.transition('audio_error', { fallback: useWebSpeech ? 'web_speech' : 'text_only' });
    }

    if (useWebSpeech && sessionMachine.can('mic_recovered')) {
      sessionMachine.transition('mic_recovered', { via: 'web_speech' });
    }
  } else if (sessionMachine.can('audio_ready')) {
    sessionMachine.transition('audio_ready', { via: useWebSpeech ? 'web_speech' : 'microphone' });
  }

  // Read the selectors directly (they may change before init() finishes
  // wiring the listeners) and remember them like the level.
  applyTargetLanguage(targetLangSelect.value);
  await setSetting('target_lang', targetLang);
  await setSetting('guidance', guidanceSelect.value);
  const lang = targetLang;
  const guidance = resolveGuidance(guidanceSelect.value, level);
  currentGuidance = guidance;
  setSpeechLanguage(lang, getLanguage(lang).locale, { autoDetect: guidance === 'guided' });

  initChat(level, topic, mode, { lang, guidance, work });
  startSession(level, options.title || topic, { mode, lang, guidance, work });
  messagesEl.innerHTML = '';

  showScreen(chatScreen);

  if (lang === 'en' && guidance === 'immersion' && mode !== 'work') {
    const welcome = englishWelcome(mode, topic);
    addAssistantMessage(welcome);
    if (autoTTS && welcome.reply) speak(welcome.reply, ttsSpeed);
    return;
  }

  // Other languages, Spanish-first and work scenarios: let the tutor open the
  // session in the right language, style and character.
  ensureTurnInputReady('system');
  if (sessionMachine.can('text_submit')) sessionMachine.transition('text_submit', { kickoff: true });
  await processUserInput(SESSION_KICKOFF, { inputSource: 'system', hidden: true });
}

// ── Recording (PTT) ─────────────────────────────────
async function handleRecordStart() {
  if (isProcessing || practice) return;
  if (!useWebSpeech && !audioReady) return;

  ensureTurnInputReady('voice');
  if (sessionMachine.can('ptt_down')) {
    sessionMachine.transition('ptt_down', {
      provider: useWebSpeech ? 'web_speech' : 'server_stt',
    });
  }

  stopTTS();

  recordingStartedAt = Date.now();

  if (useWebSpeech) {
    // Web Speech API mode — starts recognition directly
    webSpeechPromise = startWebSpeech();
  } else {
    // Server mode — record audio for Groq Whisper
    startRecording();
  }

  clearTimeout(recordingLimitTimer);
  recordingLimitTimer = setTimeout(handleRecordStop, MAX_RECORDING_MS);

  btnRecord.classList.add('recording');
  recordingIndicator.classList.remove('hidden');
  textInput.classList.add('hidden');
}

async function handleRecordStop() {
  // Guard: check the correct recording source
  const wasRecording = useWebSpeech ? isWebSpeechListening() : isRecording();
  if (!wasRecording) return;
  clearTimeout(recordingLimitTimer);

  if (sessionMachine.can('ptt_up')) {
    sessionMachine.transition('ptt_up', {
      provider: useWebSpeech ? 'web_speech' : 'server_stt',
    });
  }

  btnRecord.classList.remove('recording');
  recordingIndicator.classList.add('hidden');
  textInput.classList.remove('hidden');

  // Capture user speaking duration (PTT down → PTT up)
  userSpeakingMs = recordingStartedAt ? Date.now() - recordingStartedAt : 0;
  recordingStartedAt = 0;

  if (useWebSpeech) {
    // ── Web Speech API path ──
    stopWebSpeech();
    const text = await webSpeechPromise;
    webSpeechPromise = null;

    if (!text || text.trim().length === 0) {
      if (sessionMachine.can('stt_fail')) {
        sessionMachine.transition('stt_fail', { reason: 'empty_web_speech' });
      }
      return; // nothing captured
    }

    if (sessionMachine.can('stt_ok')) {
      sessionMachine.transition('stt_ok', {
        text,
        provider: 'web_speech',
      });
    }

    isProcessing = true;
    addUserMessage(text);
    await processUserInput(text, {
      inputSource: 'voice',
      stt: {
        transcript: text,
      },
    });
  } else {
    // ── Groq Whisper path ──
    const audioData = await stopRecording();
    if (!audioData) return;

    isProcessing = true;
    addUserMessage(t('Transcribing...'));

    try {
      const text = await transcribe(audioData);
      if (!text || text.trim().length === 0) {
        updateLastUserMessage(t("(Couldn't catch that — try again)"));
        if (sessionMachine.can('stt_fail')) {
          sessionMachine.transition('stt_fail', { reason: 'empty_server_stt' });
        }
        isProcessing = false;
        return;
      }

      if (sessionMachine.can('stt_ok')) {
        sessionMachine.transition('stt_ok', {
          text,
          provider: 'server_stt',
        });
      }

      updateLastUserMessage(text);
      await processUserInput(text, {
        inputSource: 'voice',
        stt: {
          transcript: text,
        },
      });
    } catch (err) {
      console.error('Transcription error:', err);

      // Auto-fallback: switch to Web Speech API for future recordings
      if (isWebSpeechSupported()) {
        useWebSpeech = true;
        updateLastUserMessage(t('⚠ Server STT unavailable — switched to browser speech. Press record again!'));
        console.log('Auto-switched to Web Speech API for STT');
      } else {
        updateLastUserMessage(t('⚠ {error} — try typing instead', { error: t(err.message || 'Transcription failed') }));
      }

      if (sessionMachine.can('stt_fail')) {
        sessionMachine.transition('stt_fail', {
          reason: err?.message || 'stt_failed',
        });
      }
      isProcessing = false;
    }
  }
}

// ── "Say it" pronunciation practice ──────────────────
// Click to record, click again (or wait) to stop; the transcript is compared
// with the phrase and each word is marked as heard or missed.
const MAX_PRACTICE_MS = 20_000;
let practice = null; // { btn, target, resultEl, webPromise, timer }

async function togglePractice(btn) {
  if (practice) {
    if (practice.btn === btn) await finishPractice();
    return;
  }
  if (isProcessing || isRecording() || isWebSpeechListening()) return;

  const resultEl = btn.nextElementSibling?.classList.contains('practice-result') ? btn.nextElementSibling : null;
  stopTTS();

  if (!useWebSpeech && !audioReady) {
    try {
      await initAudio();
      audioReady = true;
    } catch {
      if (isWebSpeechSupported()) {
        useWebSpeech = true;
      } else {
        if (resultEl) resultEl.innerHTML = `<span class="practice-error">${t('Microphone not available.')}</span>`;
        return;
      }
    }
  }

  practice = { btn, target: btn.dataset.text || '', resultEl };
  btn.classList.add('recording');
  btn.querySelector('span').textContent = t('Stop');
  if (useWebSpeech) practice.webPromise = startWebSpeech();
  else startRecording();
  practice.timer = setTimeout(finishPractice, MAX_PRACTICE_MS);
}

async function finishPractice() {
  const current = practice;
  if (!current) return;
  practice = null;
  clearTimeout(current.timer);

  const { btn, target, resultEl } = current;
  btn.classList.remove('recording');
  btn.querySelector('span').textContent = t('Checking…');
  btn.disabled = true;

  try {
    let heard = '';
    if (useWebSpeech) {
      stopWebSpeech();
      heard = await current.webPromise;
    } else {
      const audio = await stopRecording();
      // Force the target language: the student is repeating a target phrase.
      heard = audio ? await transcribe(audio, { language: targetLang }) : '';
    }

    if (!resultEl) return;
    if (!heard) {
      resultEl.innerHTML = `<span class="practice-error">${t("I didn't catch anything — try again a bit louder.")}</span>`;
      return;
    }
    const result = scoreAttempt(target, heard, targetLang);
    recordPracticeAttempt({ target, score: result.score });
    const tone = result.score >= 90 ? 'great' : result.score >= 70 ? 'good' : 'low';
    resultEl.innerHTML = `
      <div class="practice-score ${tone}"><strong>${result.score}%</strong> ${escapeHtml(t(result.label))}</div>
      <div class="practice-words">${result.words.map(w => `<span class="${w.ok ? 'pw-ok' : 'pw-miss'}">${escapeHtml(w.text)}</span>`).join(targetLang === 'ja' ? '' : ' ')}</div>
      <div class="practice-heard">${t('Heard:')} “${escapeHtml(result.heard)}”</div>`;
  } catch (err) {
    console.error('Practice error:', err);
    if (resultEl) resultEl.innerHTML = `<span class="practice-error">${escapeHtml(t(err.message || 'Could not check your recording.'))}</span>`;
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = t('Say it again');
  }
}

// ── Send text ────────────────────────────────────────
async function handleSendText() {
  const text = textInput.value.trim();
  if (!text || isProcessing) return;

  ensureTurnInputReady('text');
  if (sessionMachine.can('text_submit')) {
    sessionMachine.transition('text_submit', { text });
  }

  stopTTS();
  textInput.value = '';
  addUserMessage(text);
  await processUserInput(text, { inputSource: 'text' });
}

// ── Process user input ───────────────────────────────
async function processUserInput(text, meta = {}) {
  isProcessing = true;
  const loadingEl = addLoadingMessage();
  const inputSource = meta.inputSource || 'text';

  // Stream "reply" progressively so the user sees something typing.
  // We keep the full raw buffer for JSON parsing at the end.
  const streamEl = loadingEl.querySelector('.stream-preview');
  let hasRenderedStream = false;

  try {
    const turnResult = await turnOrchestrator.runTurn(text, (chunk, accumulated) => {
      void chunk;
      const partial = extractPartialReply(accumulated);
      if (partial && streamEl) {
        streamEl.textContent = partial;
        if (!hasRenderedStream) {
          loadingEl.classList.add('streaming');
          hasRenderedStream = true;
        }
        scrollToBottom();
      }
    });

    const parsed = turnResult.output;
    const uiData = toLegacyAssistantShape(parsed);

    loadingEl.remove();
    addAssistantMessage(uiData);

    // TTS — speak the reply (measure AI speaking time)
    aiSpeakingMs = 0;
    if (autoTTS && uiData.reply) {
      if (sessionMachine.can('auto_tts')) {
        sessionMachine.transition('auto_tts');
      }
      ttsStartedAt = Date.now();
      setSpeakingUI(true);
      try {
        await speakReply(uiData.reply);

        // Bilingual bridge: the student wrote in Spanish — play the English
        // recast twice (natural + slower) so they can physically shadow it.
        // This is the core coaching moment; spoken output is where learning
        // actually happens.
        const isBilingualBridge = parsed?.soft_correction?.reason === 'bilingual_bridge';
        const recastText = isBilingualBridge ? (parsed.soft_correction.recast || '') : '';
        if (recastText) {
          await new Promise(r => setTimeout(r, 450));
          await speak(recastText, ttsSpeed);
          await new Promise(r => setTimeout(r, 600));
          await speak(recastText, Math.max(0.55, ttsSpeed - 0.2));
        }

        // In shadowing mode, play the echo phrase twice: once as reference,
        // then at slightly slower pace so the student can shadow along.
        if (sessionMode === 'shadowing') {
          const shadowText = uiData?.echo_phrase?.phrase || uiData?.echo_phrase?.text || '';
          if (shadowText) {
            await new Promise(r => setTimeout(r, 400));
            await speak(shadowText, ttsSpeed);
            await new Promise(r => setTimeout(r, 600));
            await speak(shadowText, Math.max(0.55, ttsSpeed - 0.15));
          }
        }
      } finally {
        setSpeakingUI(false);
      }
      aiSpeakingMs = ttsStartedAt ? Date.now() - ttsStartedAt : 0;
      ttsStartedAt = 0;
      if (sessionMachine.can('tts_done')) {
        sessionMachine.transition('tts_done');
      }
    } else if (sessionMachine.can('skip_tts')) {
      sessionMachine.transition('skip_tts');
    }

    if (!meta.hidden) addExchange(text, parsed, {
      inputSource,
      stt: meta.stt,
      startedAt: meta.startedAt,
      endedAt: new Date().toISOString(),
      turnLatencyMs: turnResult.turnLatencyMs,
      userSpeakingMs: inputSource === 'voice' ? userSpeakingMs : 0,
      aiSpeakingMs,
      practice: {
        echoDone: false,
        pauseRepeatDone: false,
        challengeAnswered: false,
      },
    });
    // Reset per-turn metrics once consumed
    userSpeakingMs = 0;
  } catch (err) {
    console.error('Chat error:', err);
    loadingEl.remove();

    // Show the actual error so the user knows what happened
    const errMsg = err.message || 'Unknown error';
    const isKeyError = /api.key|unauthorized|401|invalid.*key/i.test(errMsg);
    const isTimeout = /timed out|too long/i.test(errMsg);
    const isLocalReachError = /fetch failed|ECONNREFUSED|connect/i.test(errMsg);
    const isRateLimited = /rate limit|429/i.test(errMsg);

    let friendly;
    if (isKeyError) {
      friendly = t('API key issue: {error}. Open Settings (gear icon) and check your Groq API key.', { error: errMsg });
    } else if (isRateLimited) {
      friendly = t('The shared key is busy right now. Wait a moment, or add your own Groq key in Settings for unlimited usage.');
    } else if (isTimeout) {
      friendly = t('The model took too long. Try again, or pick the "GPT-OSS 20B (fast)" model in Settings.');
    } else if (isLocalReachError) {
      friendly = t("Can't reach the local LLM server. Is LM Studio / Ollama running on the URL set in Settings?");
    } else {
      friendly = t('Something went wrong: {error}', { error: t(errMsg) });
    }

    addAssistantMessage({
      reply: friendly,
      echo_phrase: null,
      pause_repeat: '',
      nudge: '',
      challenge: '',
      new_words: [],
    });
  } finally {
    isProcessing = false;
  }
}

// ── End session ──────────────────────────────────────
async function handleEndSession() {
  // En la sesión de estudio, la X vuelve a la lista de secciones.
  if (estudio?.activa()) return estudio.salir();
  // Only ask for confirmation when there's an active session with real content.
  if (chatScreen.classList.contains('active')) {
    const hasTurns = messagesEl.querySelectorAll('.message.user').length > 0;
    if (hasTurns && !window.confirm(t('End this session and see your summary?'))) {
      return;
    }
  }

  stopTTS();
  if (sessionMachine.can('end_session')) {
    sessionMachine.transition('end_session');
  }

  const sessionData = endSession();
  if (!sessionData) {
    showScreen(setupScreen);
    return;
  }

  // Release the microphone so the browser indicator turns off between sessions.
  try {
    releaseAudio();
    audioReady = false;
  } catch {
    // ignore
  }

  summaryContent.innerHTML = `<p style="text-align:center;color:var(--text-dim)">${t('Generating summary...')}</p>`;
  showScreen(summaryScreen);

  // Scored mock interviews also get a scorecard, generated alongside the summary.
  const evaluationPromise = getScenario(sessionData.work?.scenario).scored && sessionData.work
    ? evaluateInterview({ history: getHistory(), work: sessionData.work, lang: sessionData.lang })
      .catch((err) => { console.warn('Interview evaluation failed', err); return null; })
    : Promise.resolve(null);

  try {
    const summaryResult = await turnOrchestrator.runSummary(generateSummary);
    const summary = summaryResult.summary;
    sessionData.evaluation = await evaluationPromise;

    await saveSession({ ...sessionData, summary });
    await saveExercises(sessionData.exercises || []);

    await recordSessionPractice(sessionData);

    if (sessionData.errors.length) {
      await saveErrors(sessionData.errors);
    }

    const vocab = Array.isArray(summary.vocabulary)
      ? summary.vocabulary
      : Array.isArray(summary.new_vocabulary)
        ? summary.new_vocabulary
        : [];

    for (const w of vocab) {
      const term = w.term || w.word;
      if (term) {
        await upsertWord(term, w.context || w.example || '', w.meaning_es || w.meaning || w.definition || '', {
          lang: sessionData.lang,
          reading: w.reading || '',
        });
      }
    }

    review?.updateBadge();

    turnOrchestrator.markPersistDone({
      sessionId: sessionData.id,
      exercises: (sessionData.exercises || []).length,
    });

    if (sessionMachine.can('reset')) {
      sessionMachine.transition('reset');
    }

    renderSummary(summary, sessionData);
  } catch (err) {
    console.error('Summary error:', err);
    sessionData.evaluation = await evaluationPromise;
    summaryContent.innerHTML = renderInterviewScorecard(sessionData.evaluation)
      + `<p style="text-align:center;color:var(--text-dim)">${t("Couldn't generate summary, but your session was saved.")}</p>`;
    await saveSession(sessionData);
    await recordSessionPractice(sessionData);

    if (sessionMachine.can('summary_fail')) {
      sessionMachine.transition('summary_fail', { message: err?.message || 'summary_failed' });
    }
    turnOrchestrator.markPersistDone({
      sessionId: sessionData.id,
      fallback: true,
    });
    if (sessionMachine.can('reset')) {
      sessionMachine.transition('reset');
    }
  }

  resetChat();
}

/** Count the session toward the daily streak when it had real practice. */
async function recordSessionPractice(sessionData) {
  if (!sessionQualifies(sessionData)) return;
  try {
    await recordPracticeDay(toDateKey(sessionData.startAt), {
      type: 'session',
      sessionId: sessionData.id,
      turns: sessionData.totalTurns,
      seconds: sessionData.durationSeconds,
    });
  } catch (err) {
    console.warn('Could not record practice day', err);
  }
}

// ── UI Helpers ───────────────────────────────────────

function addUserMessage(text) {
  const el = document.createElement('div');
  el.className = 'message user';
  el.textContent = text;
  messagesEl.appendChild(el);
  scrollToBottom();
  return el;
}

function updateLastUserMessage(text) {
  const msgs = messagesEl.querySelectorAll('.message.user');
  const last = msgs[msgs.length - 1];
  if (last) last.textContent = text;
}

function addAssistantMessage(parsed) {
  const base = MODE_LABELS[sessionMode] || MODE_LABELS.conversation;
  const labels = {
    echo: t(base.echo),
    pause: t(base.pause),
    challenge: t(base.challenge),
    bridge: t('Say it in {language}', { language: t(getLanguage(targetLang).name) }),
  };
  const el = renderAssistantMessage(messagesEl, parsed, labels);
  scrollToBottom();
  return el;
}

function addLoadingMessage() {
  const el = document.createElement('div');
  el.className = 'message loading';
  el.innerHTML = `
    <div class="dots"><span></span><span></span><span></span></div>
    <div class="stream-preview"></div>
  `;
  messagesEl.appendChild(el);
  scrollToBottom();
  return el;
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  });
}

/**
 * Toggle the "AI is speaking" visual indicator. The chat area gets a subtle
 * border pulse and the recording button is decorated with a hint that holding
 * it interrupts the TTS (barge-in is already wired — this is just feedback).
 */
function setSpeakingUI(speaking) {
  if (speaking) {
    chatScreen.classList.add('tts-speaking');
    btnRecord.setAttribute('title', t('Hold to interrupt and talk'));
  } else {
    chatScreen.classList.remove('tts-speaking');
    btnRecord.setAttribute('title', t('Hold to talk'));
  }
}

function renderSummary(summary, sessionData) {
  renderSummaryView(summaryContent, summary, sessionData);
}

/**
 * In Spanish-first mode the reply is Spanish with the target phrases in
 * quotes: read each part with the right voice.
 */
function speakReply(text) {
  return currentGuidance === 'guided' ? speakMixed(text, ttsSpeed) : speak(text, ttsSpeed);
}

// ── Global helpers ───────────────────────────────────

window.__speakReply = (btn) => {
  const text = btn.getAttribute('data-text');
  if (text) speakReply(text);
};

window.__speakPhrase = (btn) => {
  const text = btn.getAttribute('data-text');
  // Speak shadowing phrases a bit slower for practice
  if (text) speak(text, Math.max(0.5, ttsSpeed - 0.15));
};

// ── Offline support ──────────────────────────────────
function initOffline() {
  // The service worker caches the app shell so it opens without internet.
  // Dev builds skip it so Vite's hot reload isn't served from a cache.
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(err => console.warn('SW registration failed', err));
    });
  }
  const banner = document.getElementById('offline-banner');
  const update = () => banner?.classList.toggle('hidden', navigator.onLine);
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
}

// ── Boot ─────────────────────────────────────────────
initOffline();
init();
