// ── Dictado: graba con el micrófono y transcribe en el servidor (Whisper, siempre en español) ──
import { apiUrl, cabeceras } from './api.js';

let grabador = null;
let partes = [];
let flujo = null;

/** Pide permiso para usar el micrófono; falla si el alumno lo niega o no hay. */
export async function initAudio() {
  flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
}

/** Empieza a grabar (initAudio ya tiene que haber andado). */
export function startRecording() {
  if (!flujo) throw new Error('El micrófono no está listo.');
  partes = [];
  // webm/opus donde exista; Safari graba mp4.
  const tipo = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
  grabador = new MediaRecorder(flujo, tipo ? { mimeType: tipo } : undefined);
  grabador.ondataavailable = (e) => { if (e.data.size > 0) partes.push(e.data); };
  grabador.start(100);
}

/** Corta la grabación y devuelve el audio; null si no se estaba grabando. */
export function stopRecording() {
  return new Promise((resolve) => {
    if (!grabador || grabador.state === 'inactive') return resolve(null);
    grabador.onstop = () => resolve(new Blob(partes, { type: grabador.mimeType }));
    grabador.stop();
  });
}

export function isRecording() {
  return grabador?.state === 'recording';
}

/** Suelta el micrófono (se apaga el aviso del navegador). */
export function releaseAudio() {
  flujo?.getTracks().forEach(t => t.stop());
  flujo = null;
  grabador = null;
}

/** Manda el audio al servidor y devuelve lo que dijo el alumno. */
export async function transcribe(blob) {
  const res = await fetch(apiUrl('/api/stt'), {
    method: 'POST',
    headers: cabeceras({ 'Content-Type': 'application/octet-stream', 'X-Audio-Type': blob.type || 'audio/webm' }),
    body: blob,
  });
  if (!res.ok) throw new Error(res.status === 403 ? 'Falta la contraseña de acceso: cargala en Configuración o escribí tu respuesta.' : res.status === 401 ? 'Falta la clave de Groq: cargala en Configuración o escribí tu respuesta.' : res.status === 429 ? 'Hay muchas transcripciones ahora. Esperá un minuto o escribí.' : 'No pude entender el audio. Escribí tu respuesta.');
  return (await res.json()).text || '';
}
