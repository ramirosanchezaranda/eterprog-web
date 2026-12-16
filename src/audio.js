// ── Audio recording module ───────────────────────────

import { apiUrl } from './api.js';

let mediaRecorder = null;
let audioChunks = [];
let stream = null;

/** Request microphone permission and prepare recorder */
export async function initAudio() {
  stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      sampleRate: 16000,
    },
  });
  return true;
}

/** Start recording */
export function startRecording() {
  if (!stream) throw new Error('Audio not initialized. Call initAudio() first.');

  audioChunks = [];

  // Prefer webm/opus, fallback to whatever is available
  const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : 'audio/mp4';

  mediaRecorder = new MediaRecorder(stream, { mimeType });

  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) audioChunks.push(e.data);
  };

  mediaRecorder.start(100); // collect every 100ms
  return mimeType;
}

/** Stop recording and return base64 audio + mimeType */
export function stopRecording() {
  return new Promise((resolve) => {
    if (!mediaRecorder || mediaRecorder.state === 'inactive') {
      resolve(null);
      return;
    }

    mediaRecorder.onstop = () => {
      const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType });
      resolve({ blob, mimeType: mediaRecorder.mimeType });
    };

    mediaRecorder.stop();
  });
}

/** Check if currently recording */
export function isRecording() {
  return mediaRecorder?.state === 'recording';
}

/** Release microphone */
export function releaseAudio() {
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
  }
  mediaRecorder = null;
}

let apiKey = '';
let sttLanguage = 'en';   // ISO code sent to Whisper; '' = auto-detect
let speechLocale = 'en-US'; // Web Speech API recognition locale

/** Set API key for STT requests */
export function setAudioApiKey(key) {
  apiKey = key;
}

/**
 * Configure recognition for the target language. With `autoDetect` (guided
 * mode, where the student may answer in Spanish) Whisper detects the language.
 */
export function setSpeechLanguage(code, locale, { autoDetect = false } = {}) {
  sttLanguage = autoDetect ? '' : code;
  speechLocale = locale;
}

/**
 * Send audio to backend for STT (raw bytes, not base64).
 * `language` overrides the session setting (e.g. force the target language
 * when the student is repeating a target phrase).
 */
export async function transcribe(audioData, { language } = {}) {
  const headers = {
    'Content-Type': 'application/octet-stream',
    'X-Audio-Type': audioData.mimeType || 'audio/webm',
  };
  if (apiKey) headers['X-Api-Key'] = apiKey;
  const lang = language ?? sttLanguage;
  if (lang) headers['X-Stt-Language'] = lang;

  const res = await fetch(apiUrl('/api/stt'), {
    method: 'POST',
    headers,
    body: audioData.blob,
  });

  if (!res.ok) {
    let errMsg = 'Transcription failed';
    try {
      const err = await res.json();
      errMsg = err.error || errMsg;
    } catch {}
    throw new Error(errMsg);
  }

  const data = await res.json();
  return data.text || '';
}

// ── Web Speech API (browser-native fallback STT) ─────
const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

/** Check if browser supports Web Speech API */
export function isWebSpeechSupported() {
  return !!SpeechRecognitionAPI;
}

/**
 * Start browser speech recognition (push-to-talk style).
 * Returns a Promise that resolves with the transcribed text
 * when stopWebSpeech() is called or speech ends.
 */
export function startWebSpeech() {
  if (!SpeechRecognitionAPI) return Promise.resolve('');

  return new Promise((resolve) => {
    let fullTranscript = '';
    let resolved = false;

    recognition = new SpeechRecognitionAPI();
    recognition.lang = speechLocale;
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          fullTranscript += event.results[i][0].transcript + ' ';
        }
      }
    };

    recognition.onerror = (event) => {
      console.warn('WebSpeech error:', event.error);
      if (!resolved) {
        resolved = true;
        recognition = null;
        resolve(fullTranscript.trim());
      }
    };

    recognition.onend = () => {
      if (!resolved) {
        resolved = true;
        recognition = null;
        resolve(fullTranscript.trim());
      }
    };

    recognition.start();
  });
}

/** Stop browser speech recognition (triggers result resolution) */
export function stopWebSpeech() {
  if (recognition) {
    try { recognition.stop(); } catch {}
  }
}

/** Check if Web Speech is currently listening */
export function isWebSpeechListening() {
  return recognition !== null;
}
