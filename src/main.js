// ── eterProg: arranque, pestañas, configuración y copia de seguridad ──────────
import { initTTS, speak, stop as stopTTS } from './tts.js';
import { usarClave, usarAcceso } from './api.js';
import { setSetting, getSetting, recordPracticeDay, exportAll, importAll, siBloquea } from './db.js';
import { toDateKey } from './domain/streak.js';
import { renderChallenge } from './ui/challenge.js';
import { renderProgress } from './ui/progress.js';
import { initEstudio } from './ui/estudio.js';
import { initChat } from './ui/chat.js';
import { initInicio } from './ui/inicio.js';
import { initBiblioteca } from './ui/biblioteca.js';
import { transicion } from './ui/transicion.js';
import { TEMAS } from './domain/sesion.js';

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
let chat = null; // la sesión con el profe
let inicio = null; // pantalla de Inicio
let biblioteca = null; // Biblioteca de System Design y su lector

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
  initClave(await getSetting('groq_clave'));
  initAcceso(await getSetting('acceso'));
  document.getElementById('btn-settings').addEventListener('click', openSettings);
  document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
  settingsOverlay.addEventListener('click', (e) => { if (e.target === settingsOverlay) closeSettings(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSettings(); });
}

// ── Clave de Groq propia (se usa solo si el servidor no tiene una) ──
function initClave(guardada) {
  const campo = document.getElementById('settings-clave');
  const status = document.getElementById('clave-status');
  usarClave(guardada);
  // el campo no muestra la clave: solo avisa si hay una guardada
  status.textContent = guardada ? 'Hay una clave guardada.' : 'Sin clave guardada.';
  document.getElementById('btn-guardar-clave').addEventListener('click', async () => {
    const nueva = campo.value.trim();
    if (!/^gsk_[A-Za-z0-9]{20,100}$/.test(nueva)) {
      status.textContent = 'Eso no parece una clave de Groq (empieza con gsk_).';
      return;
    }
    await setSetting('groq_clave', nueva);
    usarClave(nueva);
    campo.value = '';
    status.textContent = 'Clave guardada. Ya podés hablar con el profe.';
  });
  document.getElementById('btn-borrar-clave').addEventListener('click', async () => {
    await setSetting('groq_clave', '');
    usarClave('');
    campo.value = '';
    status.textContent = 'Clave borrada.';
  });
}

// ── Contraseña de acceso (ACCESO_CODIGO en Vercel) ──
function initAcceso(guardada) {
  const campo = document.getElementById('settings-acceso');
  const status = document.getElementById('acceso-status');
  usarAcceso(guardada);
  // el campo no muestra la contraseña: solo avisa si hay una guardada
  status.textContent = guardada ? 'Hay una contraseña guardada.' : 'Sin contraseña guardada.';
  document.getElementById('btn-guardar-acceso').addEventListener('click', async () => {
    const nueva = campo.value;
    if (!nueva) { status.textContent = 'Escribí la contraseña.'; return; }
    await setSetting('acceso', nueva);
    usarAcceso(nueva);
    campo.value = '';
    status.textContent = 'Contraseña guardada.';
  });
  document.getElementById('btn-borrar-acceso').addEventListener('click', async () => {
    await setSetting('acceso', '');
    usarAcceso('');
    status.textContent = 'Contraseña borrada.';
  });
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

// Pantallas del setup: Inicio, la sesión con el profe y Progreso. La barra flotante no va en la sesión.
const PANTALLAS = ['inicio', 'sesion', 'progreso', 'biblioteca', 'lector'];
async function ir(destino, { volver = false } = {}) {
  await transicion(async () => {
    showScreen(setupScreen);
    PANTALLAS.forEach(p => document.getElementById(`pantalla-${p}`).classList.toggle('hidden', p !== destino));
    document.getElementById('barra-flotante').classList.toggle('hidden', destino === 'sesion' || destino === 'lector');
    document.querySelectorAll('#barra-flotante button').forEach(b => b.classList.toggle('active', b.dataset.tab === destino));
    if (destino === 'inicio') await inicio.render();
    if (destino === 'biblioteca') await biblioteca.render();
    if (destino === 'progreso') {
      await renderProgress(document.getElementById('progress-panel'), { abrirSeccion: (id) => estudio.abrirSeccion(id) });
      await renderChallenge(document.getElementById('challenge-grid'), document.getElementById('challenge-summary'));
    }
  }, { volver });
}

// Adónde lleva «Volver» desde la sesión: al lector si se abrió desde un artículo
let volverDesdeSesion = 'inicio';

// Abre una sesión con el profe anclada al diagnóstico, a un tema, a una sección o a un artículo
async function abrirSesion(destino) {
  volverDesdeSesion = destino.tipo === 'articulo' ? 'lector' : 'inicio';
  document.getElementById('sesion-titulo').textContent = destino.tipo === 'diagnostico' ? 'Diagnóstico'
    : destino.tipo === 'tema' ? TEMAS.find(t => t.id === destino.id).nombre
    : destino.tipo === 'articulo' ? destino.articulo.id : destino.id;
  await ir('sesion');
  return chat.arrancar(destino);
}

function initTabs() {
  document.getElementById('barra-flotante').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-tab]');
    // hacia la izquierda de la barra la transición va "para atrás"
    const orden = ['inicio', 'biblioteca', 'progreso'];
    const actual = document.querySelector('#barra-flotante button.active')?.dataset.tab;
    if (btn) ir(btn.dataset.tab, { volver: orden.indexOf(btn.dataset.tab) < orden.indexOf(actual) });
  });
  document.getElementById('btn-volver-inicio').addEventListener('click', () => { stopTTS(); ir(volverDesdeSesion, { volver: true }); });
}

// ── Initialize ───────────────────────────────────────
async function init() {
  // Si otra pestaña con la versión anterior traba la base, se avisa en vez de quedar en blanco
  siBloquea(() => {
    const aviso = document.getElementById('pantalla-inicio');
    aviso.innerHTML = '<div class="tarjeta aviso-bloqueo"><strong>Hay otra pestaña de eterProg abierta con la versión anterior.</strong><p>Cerrala (o cerrá la app instalada) y esta pantalla sigue sola.</p></div>';
  });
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
    alSalir: async (evento) => {
      if (evento.tipo === 'terminar' || evento.tipo === 'progreso') reiniciarCronometro();
      if (chat.iniciado()) {
        await ir('sesion', { volver: true });
        return chat.volverDeEstudio(evento);
      }
      // Se entró desde Progreso: no hay sesión con el profe a quien contarle el resultado
      if (evento.tipo === 'progreso') return ir('progreso', { volver: true });
      if (evento.tipo === 'terminar') return ir('inicio', { volver: true });
      document.getElementById('sesion-titulo').textContent = evento.seccion;
      await ir('sesion', { volver: true });
      await chat.arrancar({ tipo: 'seccion', id: evento.seccion });
      if (evento.tipo === 'preguntar') chat.volverDeEstudio(evento);
    },
  });
  chat = initChat(document.getElementById('chat'), {
    estudio,
    voz,
    alDiaDePractica: onPracticeDay,
    alInicio: () => { stopTTS(); ir('inicio', { volver: true }); },
    irAProgreso: () => ir('progreso'),
  });
  document.getElementById('btn-chat').addEventListener('click', () => estudio.volver());
  document.getElementById('btn-terminar').addEventListener('click', () => estudio.terminarSesion());
  inicio = initInicio(document.getElementById('pantalla-inicio'), {
    abrirDiagnostico: () => abrirSesion({ tipo: 'diagnostico' }),
    abrirTema: (id) => abrirSesion({ tipo: 'tema', id }),
    abrirSeccion: (id) => abrirSesion({ tipo: 'seccion', id }),
  });
  biblioteca = initBiblioteca(
    { lista: document.getElementById('pantalla-biblioteca'), lector: document.getElementById('pantalla-lector') },
    { ir, preguntar: (a) => abrirSesion({ tipo: 'articulo', articulo: a }) },
  );
  arrancarCronometro();
  await inicio.render();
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
