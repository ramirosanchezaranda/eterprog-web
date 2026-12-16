// ── IndexedDB persistence layer ──────────────────────
const DB_NAME = 'eterProg';

// Stores que usa la app. Si ya están, la base se abre en la versión que tenga
// (sin pedir actualización), así una pestaña vieja abierta no la traba.
const STORES = ['settings', 'intentos', 'challenge_days'];

// Stores de eterIng que eterProg ya no usa; se borran cuando la base se actualiza.
const STORES_VIEJOS = ['sessions', 'vocabulary', 'errors', 'exercises', 'saved_lessons'];

let dbInstance = null;
let abriendo = null;
let alBloquear = () => {};

/** Avisa cuando otra pestaña con una versión vieja de la base frena la actualización. */
export function siBloquea(fn) { alBloquear = fn; }

function crearStores(db) {
  for (const name of STORES_VIEJOS) {
    if (db.objectStoreNames.contains(name)) db.deleteObjectStore(name);
  }

  // User settings store
  if (!db.objectStoreNames.contains('settings')) {
    db.createObjectStore('settings', { keyPath: 'key' });
  }

  // Respuestas a los ejercicios del manual y al profe
  if (!db.objectStoreNames.contains('intentos')) {
    const intentos = db.createObjectStore('intentos', { keyPath: 'id', autoIncrement: true });
    intentos.createIndex('fecha', 'fecha');
  }

  // 21-day challenge day tracking
  if (!db.objectStoreNames.contains('challenge_days')) {
    const days = db.createObjectStore('challenge_days', { keyPath: 'id' });
    days.createIndex('challengeId', 'challengeId');
    days.createIndex('dayNumber', 'dayNumber');
    days.createIndex('date', 'date');
  }
}

/** Abre la base; sin versión, en la que ya tiene (una base nueva arranca en la 1). */
function abrir(version) {
  return new Promise((resolve, reject) => {
    const req = version ? indexedDB.open(DB_NAME, version) : indexedDB.open(DB_NAME);
    req.onupgradeneeded = (e) => crearStores(e.target.result);
    // Otra pestaña abierta con una versión vieja frena la actualización hasta que se cierre.
    req.onblocked = () => alBloquear();
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

async function conectar() {
  let db = await abrir();
  // Solo se pide actualizar la base si le falta algún store
  if (STORES.some(s => !db.objectStoreNames.contains(s))) {
    const version = db.version + 1;
    db.close();
    db = await abrir(version);
  }
  // Si otra pestaña pide actualizar la base, esta la suelta en vez de trabarla.
  db.onversionchange = () => { db.close(); dbInstance = null; };
  // La clave de Groq que guardaba eterIng ya no se usa: no se deja huérfana en el navegador.
  db.transaction('settings', 'readwrite').objectStore('settings').delete('groq_api_key');
  dbInstance = db;
  return db;
}

function open() {
  if (dbInstance) return Promise.resolve(dbInstance);
  abriendo ??= conectar().finally(() => { abriendo = null; });
  return abriendo;
}

// ── Generic helpers ───────────────────────────────────

async function getAll(storeName) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function put(storeName, data) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(data);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function add(storeName, data) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.add(data);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function get(storeName, key) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putMany(storeName, list) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const results = [];

    for (const item of list) {
      const req = store.put(item);
      req.onsuccess = () => results.push(req.result);
      req.onerror = () => reject(req.error);
    }

    tx.oncomplete = () => resolve(results);
    tx.onerror = () => reject(tx.error);
  });
}

// ── Specific DB operations ───────────────────────────

const PRACTICE_ID = 'practice';

/**
 * Mark a calendar day as practiced. One record per local date; each
 * qualifying activity (estudio, charla con el profe…) is appended to it.
 */
export async function recordPracticeDay(dateKey, activity) {
  const id = `${PRACTICE_ID}_${dateKey}`;
  const existing = await get('challenge_days', id);
  const activities = [...(existing?.activities || []), { ...activity, at: new Date().toISOString() }];
  return put('challenge_days', {
    id,
    challengeId: PRACTICE_ID,
    dateKey,
    status: 'completed',
    activities: activities.slice(-20),
    date: existing?.date || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

/**
 * All practiced dates. Records from the old turn-based challenge
 * (challengeId "default_21_day") are read by the date they were saved on.
 */
export async function getPracticeDates(toDateKey) {
  const all = await getAll('challenge_days');
  return all
    .filter(d => d.status === 'completed')
    .map(d => d.dateKey || (d.date ? toDateKey(d.date) : null))
    .filter(Boolean);
}

// ── Intentos de ejercicios ───────────────────────────

/** Guarda una respuesta: { seccion, ejercicio, correcto, fecha }. */
export async function saveIntento(intento) {
  return add('intentos', intento);
}

export async function getIntentos() {
  return getAll('intentos');
}

/**
 * Intentos de un backup que se pueden sumar: completos y que no estén ya
 * (mismo ejercicio y fecha). Se les saca el id para no pisar los locales.
 */
export function filtrarIntentos(filas, existentes) {
  const clave = (i) => `${i.ejercicio}|${i.fecha}`;
  const ya = new Set(existentes.map(clave));
  return filas
    .filter(r => r && typeof r.seccion === 'string' && typeof r.ejercicio === 'string'
      && typeof r.fecha === 'string' && typeof r.correcto === 'boolean' && !ya.has(clave(r)))
    .map(({ id, ...resto }) => resto);
}

/** Save/retrieve user settings */
export async function setSetting(key, value) {
  return put('settings', { key, value });
}

export async function getSetting(key) {
  const result = await get('settings', key);
  return result?.value ?? null;
}

// ── Backup (export / import) ─────────────────────────

const BACKUP_STORES = ['intentos', 'challenge_days', 'settings'];
// Key each record must carry (null = auto-increment store, key optional).
const BACKUP_KEYS = { intentos: null, challenge_days: 'id', settings: 'key' };
// Secrets never leave the device, y una copia vieja de eterIng puede traer la clave de Groq: no se importa.
const PRIVATE_SETTINGS = new Set(['groq_api_key']);

/** Everything the student has built up, as a plain JSON-able object. */
export async function exportAll() {
  const stores = {};
  for (const name of BACKUP_STORES) {
    const rows = await getAll(name);
    stores[name] = name === 'settings' ? rows.filter(r => !PRIVATE_SETTINGS.has(r.key)) : rows;
  }
  return { app: 'eterProg', version: 1, exportedAt: new Date().toISOString(), stores };
}

/**
 * Merge a backup into this browser. Records with the same key are replaced;
 * everything else is kept. Las claves que no sean de BACKUP_STORES se ignoran.
 * Returns the number of records written per store.
 */
export async function importAll(backup) {
  if (!backup || backup.app !== 'eterProg' || typeof backup.stores !== 'object') {
    throw new Error('Ese archivo no es una copia de eterProg.');
  }
  const counts = {};
  for (const name of BACKUP_STORES) {
    const rows = Array.isArray(backup.stores[name]) ? backup.stores[name] : [];
    if (name === 'intentos') {
      const nuevos = filtrarIntentos(rows, await getAll('intentos'));
      if (nuevos.length) await putMany('intentos', nuevos);
      counts[name] = nuevos.length;
      continue;
    }
    const key = BACKUP_KEYS[name];
    const valid = rows.filter(r => r && typeof r === 'object'
      && (!key || (typeof r[key] === 'string' || typeof r[key] === 'number'))
      && !(name === 'settings' && PRIVATE_SETTINGS.has(r.key)));
    if (valid.length) await putMany(name, valid);
    counts[name] = valid.length;
  }
  return counts;
}
