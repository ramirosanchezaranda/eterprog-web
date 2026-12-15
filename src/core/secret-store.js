// ── secret-store.js ────────────────────────────────────────────────────────
// Client-side encryption for secrets (API keys) before they touch IndexedDB.
//
// Threat model: we can't hide secrets from a hostile script running on the
// same origin — no browser can. The goal here is just "don't store the API
// key as plain text in IndexedDB" so a casual DevTools peek or a disk
// forensic dump of the browser profile doesn't immediately reveal it.
//
// Strategy: AES-GCM with a per-device key kept in localStorage under a
// dedicated slot. New devices generate a fresh key; clearing localStorage
// invalidates the stored secrets (which is acceptable — user re-enters them).

const DEVICE_KEY_SLOT = 'eterProg.deviceKey.v1';
const MAGIC = 'eterProgEnc:v1:';

function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function getOrCreateDeviceKey() {
  const saved = localStorage.getItem(DEVICE_KEY_SLOT);
  if (saved) {
    const raw = fromBase64(saved);
    return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  }

  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const raw = await crypto.subtle.exportKey('raw', key);
  localStorage.setItem(DEVICE_KEY_SLOT, toBase64(raw));
  return key;
}

function cryptoAvailable() {
  return typeof crypto !== 'undefined' && !!crypto.subtle;
}

/** Encrypt a string. Returns a base64-encoded MAGIC+iv+ciphertext blob. */
export async function encryptSecret(plain) {
  if (!plain) return '';
  if (!cryptoAvailable()) return plain;

  try {
    const key = await getOrCreateDeviceKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new TextEncoder().encode(plain);
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
    const combined = new Uint8Array(iv.length + cipher.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(cipher), iv.length);
    return MAGIC + toBase64(combined.buffer);
  } catch (err) {
    console.warn('[secret-store] encryption failed, storing plain:', err?.message);
    return plain;
  }
}

/** Decrypt a value previously returned by encryptSecret(). Plain passthrough if unencrypted. */
export async function decryptSecret(value) {
  if (!value) return '';
  if (typeof value !== 'string' || !value.startsWith(MAGIC)) return value;
  if (!cryptoAvailable()) return '';

  try {
    const key = await getOrCreateDeviceKey();
    const combined = fromBase64(value.slice(MAGIC.length));
    const iv = combined.slice(0, 12);
    const cipher = combined.slice(12);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    return new TextDecoder().decode(plain);
  } catch (err) {
    console.warn('[secret-store] decryption failed:', err?.message);
    return '';
  }
}
