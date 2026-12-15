// ── IndexedDB persistence layer ──────────────────────
const DB_NAME = 'eterProg';
const DB_VERSION = 4;

let dbInstance = null;

function open() {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = e.target.result;

      // Sessions store
      if (!db.objectStoreNames.contains('sessions')) {
        const sessions = db.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
        sessions.createIndex('date', 'date');
      }

      // Vocabulary store
      if (!db.objectStoreNames.contains('vocabulary')) {
        const vocab = db.createObjectStore('vocabulary', { keyPath: 'word' });
        vocab.createIndex('dateAdded', 'dateAdded');
        vocab.createIndex('timesReviewed', 'timesReviewed');
      }

      // Frequent errors store
      if (!db.objectStoreNames.contains('errors')) {
        const errors = db.createObjectStore('errors', { keyPath: 'id', autoIncrement: true });
        errors.createIndex('category', 'category');
        errors.createIndex('date', 'date');
      }

      // User settings store
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }

      // Exercises store
      if (!db.objectStoreNames.contains('exercises')) {
        const exercises = db.createObjectStore('exercises', { keyPath: 'id' });
        exercises.createIndex('sessionId', 'sessionId');
        exercises.createIndex('type', 'type');
        exercises.createIndex('date', 'date');
      }

      // Tiny Lessons saved for offline use (v3)
      if (!db.objectStoreNames.contains('saved_lessons')) {
        const saved = db.createObjectStore('saved_lessons', { keyPath: 'id' });
        saved.createIndex('savedAt', 'savedAt');
      }

      // Respuestas a los ejercicios del manual (v4)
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
    };

    req.onsuccess = (e) => {
      dbInstance = e.target.result;
      resolve(dbInstance);
    };

    req.onerror = (e) => reject(e.target.error);
  });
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

async function getByIndex(storeName, indexName, key) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const index = store.index(indexName);
    const req = index.getAll(key);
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

/** Save a completed session */
export async function saveSession(session) {
  return add('sessions', {
    ...session,
    date: new Date().toISOString(),
  });
}

/** Get all past sessions (for history) */
export async function getSessions() {
  return getAll('sessions');
}

/** Save derived turn exercises */
export async function saveExercises(exercises = []) {
  if (!Array.isArray(exercises) || !exercises.length) return [];

  const now = new Date().toISOString();
  const payload = exercises.map(ex => ({
    ...ex,
    date: ex.date || now,
  }));

  return putMany('exercises', payload);
}

/** Get exercises by session */
export async function getExercisesBySession(sessionId) {
  if (!sessionId) return [];
  return getByIndex('exercises', 'sessionId', sessionId);
}

/** Vocabulary key: English words keep their bare key (older data); others are prefixed. */
export function vocabularyKey(word, lang = 'en') {
  const base = word.trim().toLowerCase();
  return lang === 'en' ? base : `${lang}:${base}`;
}

/** Add or update vocabulary word */
export async function upsertWord(word, context, translation, { lang = 'en', reading = '' } = {}) {
  const key = vocabularyKey(word, lang);
  const existing = await get('vocabulary', key);
  if (existing) {
    existing.timesReviewed += 1;
    if (context) existing.contexts.push(context);
    if (existing.contexts.length > 5) existing.contexts.shift();
    if (!existing.translation && translation) existing.translation = translation;
    if (!existing.context && context) existing.context = context;
    if (!existing.reading && reading) existing.reading = reading;
    return put('vocabulary', existing);
  }
  return put('vocabulary', {
    word: key,
    term: word.trim(),
    lang,
    reading,
    context,
    translation,
    timesReviewed: 1,
    contexts: context ? [context] : [],
    dateAdded: new Date().toISOString(),
  });
}

/** Store the spaced-repetition state of a word (see domain/srs.js). */
export async function saveWordSrs(key, srs) {
  const existing = await get('vocabulary', key);
  if (!existing) return null;
  return put('vocabulary', { ...existing, srs });
}

export async function deleteWord(key) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('vocabulary', 'readwrite');
    const req = tx.objectStore('vocabulary').delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/** Get all vocabulary */
export async function getVocabulary() {
  return getAll('vocabulary');
}

/** Save errors from a session */
export async function saveErrors(errors) {
  for (const err of errors) {
    await add('errors', {
      ...err,
      date: new Date().toISOString(),
    });
  }
}

/** Get all errors */
export async function getErrors() {
  return getAll('errors');
}

const PRACTICE_ID = 'practice';

/**
 * Mark a calendar day as practiced. One record per local date; each
 * qualifying activity (session, review…) is appended to it.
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

// ── Saved lessons (offline) ──────────────────────────

export async function saveLesson(lesson) {
  return put('saved_lessons', { ...lesson, savedAt: new Date().toISOString() });
}

export async function getSavedLessons() {
  const all = await getAll('saved_lessons');
  return all.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
}

export async function deleteSavedLesson(id) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('saved_lessons', 'readwrite');
    const req = tx.objectStore('saved_lessons').delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ── Backup (export / import) ─────────────────────────

const BACKUP_STORES = ['sessions', 'vocabulary', 'errors', 'exercises', 'challenge_days', 'saved_lessons', 'intentos', 'settings'];
// Key each record must carry (null = auto-increment store, key optional).
const BACKUP_KEYS = { sessions: null, vocabulary: 'word', errors: null, exercises: 'id', challenge_days: 'id', saved_lessons: 'id', intentos: null, settings: 'key' };
// Secrets never leave the device (the encryption key is per device anyway).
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
 * everything else is kept. Returns the number of records written per store.
 */
export async function importAll(backup) {
  if (!backup || backup.app !== 'eterProg' || typeof backup.stores !== 'object') {
    throw new Error("This file isn't an eterProg backup.");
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
