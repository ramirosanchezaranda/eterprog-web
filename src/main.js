// ── eterProg: arranque, pestañas, configuración y copia de seguridad ──────────
import { initTTS, speak, stop as stopTTS } from './tts.js';
import { setSetting, getSetting, recordPracticeDay, exportAll, importAll } from './db.js';
import { toDateKey } from './domain/streak.js';
import { renderChallenge } from './ui/challenge.js';
import { renderProgress } from './ui/progress.js';
import { initEstudio } from './ui/estudio.js';
import { initChat } from './ui/chat.js';

const setupScreen = document.getElementById('setup-screen');
const estudioScreen = document.getElementById('estudio-screen');
const settingsOverlay = document.getElementById('settings-overlay');
const settingsTtsSpeed = document.getElementById('settings-tts-speed');
const ttsSpeedVal = document.getElementById('tts-speed-val');
const iconSun = document.getElementById('icon-sun');
const iconMoon = document.getElementById('icon-moon');

let ttsSpeed = 0.9;
let vozProfe = true; // el profe lee en voz alta cada respuesta
let estudio = null; // sesión de estudio (cartas y ejercicios)
let chat = null; // pestaña Aprender: el chat con el profe

// ── Theme ────────────────────────────────────────────
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  iconSun.classList.toggle('hidden', theme === 'dark');
  iconMoon.classList.toggle('hidden', theme !== 'dark');
}

async function initTheme() {
  const saved = await getSetting('theme');
  applyTheme(saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
}

async function toggleTheme() {
  const next = (document.documentElement.getAttribute('data-theme') || 'light') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  await setSetting('theme', next);
}

// ── Configuración ────────────────────────────────────
const openSettings = () => settingsOverlay.classList.remove('hidden');
const closeSettings = () => settingsOverlay.classList.add('hidden');

function showSpeed() {
  settingsTtsSpeed.value = String(ttsSpeed);
  ttsSpeedVal.textContent = `${ttsSpeed}x`;
}

async function initSettings() {
  ttsSpeed = Number(await getSetting('voz_velocidad')) || 0.9;
  showSpeed();
  vozProfe = (await getSetting('voz_profe')) !== false;
  const checkVoz = document.getElementById('settings-voz-profe');
  checkVoz.checked = vozProfe;
  checkVoz.addEventListener('change', async () => {
    vozProfe = checkVoz.checked;
    if (!vozProfe) stopTTS();
    await setSetting('voz_profe', vozProfe);
  });
  settingsTtsSpeed.addEventListener('input', async () => {
    ttsSpeed = Number(settingsTtsSpeed.value);
    ttsSpeedVal.textContent = `${ttsSpeed}x`;
    await setSetting('voz_velocidad', ttsSpeed);
  });
  document.getElementById('btn-settings').addEventListener('click', openSettings);
  document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
  settingsOverlay.addEventListener('click', (e) => { if (e.target === settingsOverlay) closeSettings(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSettings(); });
}

// ── Copia de seguridad (exportar / importar) ─────────
function initBackup() {
  const status = document.getElementById('backup-status');
  const fileInput = document.getElementById('import-file');

  document.getElementById('btn-export').addEventListener('click', async () => {
    try {
      const data = await exportAll();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `eterprog-backup-${toDateKey()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = `Copia guardada: ${data.stores.intentos.length} respuestas.`;
    } catch (err) {
      console.error('Falló la exportación', err);
      status.textContent = 'No pude exportar. Probá de nuevo.';
    }
  });

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const counts = await importAll(JSON.parse(await file.text()));
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      status.textContent = `Se importaron ${total} registros. Recargando…`;
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      console.error('Falló la importación', err);
      status.textContent = err instanceof SyntaxError ? 'Ese archivo no es un JSON válido.' : (err.message || 'No pude importar.');
    }
  });
}

// ── Pantallas y pestañas ─────────────────────────────
function showScreen(screen) {
  [setupScreen, estudioScreen].forEach(s => s.classList.remove('active'));
  screen.classList.add('active');
  // En el estudio, el header muestra cronómetro, volver al chat y terminar (bocetos 2 a 4).
  document.getElementById('app').classList.toggle('en-estudio', screen === estudioScreen);
}

// Cronómetro de la sesión: corre desde que se abre la app y se reinicia al terminar una sesión.
let inicioSesion = null;
let reloj = null;
function pintarCronometro() {
  const seg = Math.floor((Date.now() - inicioSesion) / 1000);
  document.getElementById('session-timer').textContent =
    `${String(Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`;
}
function arrancarCronometro() {
  if (inicioSesion) return;
  inicioSesion = Date.now();
  pintarCronometro();
  reloj = setInterval(pintarCronometro, 1000);
}
function reiniciarCronometro() {
  clearInterval(reloj);
  inicioSesion = null;
  arrancarCronometro();
}

// Muestra Aprender o Progreso; las dos barras de pestañas quedan sincronizadas.
async function mostrarTab(tab) {
  document.querySelectorAll('.setup-nav button[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.setup-tab').forEach(el => el.classList.add('hidden'));
  document.getElementById(`pantalla-${tab}`).classList.remove('hidden');
  if (tab === 'progreso') {
    await renderProgress(document.getElementById('progress-panel'), { abrirSeccion: (id) => estudio.abrirSeccion(id) });
    await renderChallenge(document.getElementById('challenge-grid'), document.getElementById('challenge-summary'));
  }
}

function initTabs() {
  document.getElementById('setup-screen').addEventListener('click', (e) => {
    const btn = e.target.closest('.setup-nav button[data-tab]');
    if (btn) mostrarTab(btn.dataset.tab);
  });
}

// ── Initialize ───────────────────────────────────────
async function init() {
  initTTS();
  await initTheme();
  await initSettings();
  document.getElementById('btn-theme').addEventListener('click', toggleTheme);
  initBackup();
  initTabs();

  const voz = { hablar: (texto) => speak(texto, ttsSpeed), callar: stopTTS, activa: () => vozProfe };
  const onPracticeDay = () => recordPracticeDay(toDateKey(), { type: 'estudio' });

  estudio = initEstudio(estudioScreen, {
    speak: (text) => speak(text, ttsSpeed),
    stop: stopTTS,
    onPracticeDay,
    abrir: () => { stopTTS(); showScreen(estudioScreen); },
    alSalir: (evento) => {
      if (evento.tipo === 'terminar' || evento.tipo === 'progreso') reiniciarCronometro();
      showScreen(setupScreen);
      mostrarTab('aprender');
      chat.volverDeEstudio(evento);
    },
  });
  chat = initChat(document.getElementById('chat'), {
    estudio,
    voz,
    alDiaDePractica: onPracticeDay,
    irAProgreso: () => mostrarTab('progreso'),
  });
  document.getElementById('btn-chat').addEventListener('click', () => estudio.volver());
  document.getElementById('btn-terminar').addEventListener('click', () => estudio.terminarSesion());
  arrancarCronometro();
  chat.arrancar();
}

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
