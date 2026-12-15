// ── Review tab — spaced-repetition flashcards for saved vocabulary ─────────
// Front: the word (spoken aloud). Back: translation + example sentence.
// The student grades their recall and the card is rescheduled (domain/srs.js).

import { t } from '../i18n.js';
import { escapeHtml, escapeAttr } from './messages.js';
import { getVocabulary, saveWordSrs, deleteWord } from '../db.js';
import {
  GRADES,
  REVIEWS_FOR_PRACTICE_DAY,
  buildQueue,
  countDue,
  nextDue,
  intervalLabel,
  isNew,
  schedule,
} from '../domain/srs.js';

const GRADE_LABELS = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };
const SPEAKER_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="4,2 14,8 4,14"/></svg>';

function relativeTime(date, now = new Date()) {
  const mins = Math.round((date - now) / 60_000);
  if (mins < 60) return t('in {n} min', { n: Math.max(1, mins) });
  const hours = Math.round(mins / 60);
  if (hours < 24) return t('in {n} h', { n: hours });
  const days = Math.round(hours / 24);
  return days === 1 ? t('tomorrow') : t('in {n} days', { n: days });
}

function displayTerm(w) {
  return w.term || w.word;
}

/**
 * @param {HTMLElement} root
 * @param {HTMLElement|null} badgeEl  shows the number of cards due on the tab
 * @param {{ speak: (text: string) => void, onPracticeDay: () => Promise<void>, getLang?: () => string }} deps
 */
export function initReview(root, badgeEl, { speak, onPracticeDay, getLang = () => 'en' }) {
  let words = [];
  let session = null; // { queue, index, revealed, reviewed, requeued:Set, countedDay }

  function setBadge() {
    if (!badgeEl) return;
    const n = countDue(words);
    badgeEl.textContent = n ? String(n) : '';
    badgeEl.classList.toggle('hidden', !n);
  }

  async function load() {
    try {
      const lang = getLang();
      // Older entries have no language: they were all English.
      words = (await getVocabulary()).filter(w => (w.lang || 'en') === lang);
    } catch (err) {
      console.warn('review: could not read vocabulary', err);
      words = [];
    }
    setBadge();
  }

  function renderIdle() {
    if (!words.length) {
      root.innerHTML = `
        <div class="review-empty">
          <div class="review-empty-icon">🗂️</div>
          <p>${t('Your vocabulary is empty.')}</p>
          <p class="lesson-hint">${t('Save words with + Save in Lessons, or finish a session — the new words from its summary are added automatically.')}</p>
        </div>`;
      return;
    }

    const due = countDue(words);
    if (!due) {
      const next = nextDue(words);
      root.innerHTML = `
        <div class="review-empty">
          <div class="review-empty-icon">✅</div>
          <p>${t('All caught up!')}</p>
          <p class="lesson-hint">${words.length === 1 ? t('1 word saved.') : t('{n} words saved.', { n: words.length })}${next ? ` ${t('Next review {when}.', { when: escapeHtml(relativeTime(next)) })}` : ''}</p>
        </div>`;
      return;
    }

    const queue = buildQueue(words);
    const fresh = queue.filter(isNew).length;
    root.innerHTML = `
      <div class="review-empty">
        <div class="review-empty-icon">🧠</div>
        <p>${queue.length === 1 ? t('1 card to review.') : fresh ? t('{n} cards to review ({fresh} new).', { n: `<strong>${queue.length}</strong>`, fresh }) : t('{n} cards to review.', { n: `<strong>${queue.length}</strong>` })}</p>
        <p class="lesson-hint">${t('Listen to the word, try to remember what it means, then check. Be honest — the app schedules each word based on your answer.')}</p>
        <button type="button" class="btn-primary" data-review-start>${t('Start review')}</button>
      </div>`;
  }

  function renderCard() {
    const { queue, index, revealed } = session;
    const card = queue[index];
    const term = displayTerm(card);
    const context = card.context || card.contexts?.[card.contexts.length - 1] || '';
    const pct = Math.round((index / queue.length) * 100);

    root.innerHTML = `
      <div class="review-progress" aria-label="${t('Progress')}"><span style="width:${pct}%"></span></div>
      <div class="review-meta">${index + 1} / ${queue.length}${isNew(card) ? ` · <span class="review-new">${t('new')}</span>` : ''}</div>
      <div class="review-card">
        <div class="review-term">
          ${escapeHtml(term)}
          <button type="button" class="speak-btn-inline review-speak" data-speak="${escapeAttr(term)}" title="${t('Listen')}">${SPEAKER_ICON}</button>
        </div>
        ${card.reading ? `<div class="phrase-reading">${escapeHtml(card.reading)}</div>` : ''}
        ${revealed ? `
          <div class="review-answer">
            <div class="review-translation">${escapeHtml(card.translation || '—')}</div>
            ${context ? `
              <div class="review-context">
                ${escapeHtml(context)}
                <button type="button" class="speak-btn-inline" data-speak="${escapeAttr(context)}" title="${t('Listen')}">${SPEAKER_ICON}</button>
              </div>` : ''}
          </div>` : ''}
      </div>
      ${revealed ? `
        <div class="review-grades">
          ${GRADES.map((g, i) => `
            <button type="button" class="review-grade ${g}" data-grade="${g}" title="${t('Key {n}', { n: i + 1 })}">
              <span>${t(GRADE_LABELS[g])}</span>
              <small>${escapeHtml(intervalLabel(card.srs, g))}</small>
            </button>`).join('')}
        </div>` : `
        <button type="button" class="btn-primary" data-reveal>${t('Show answer')}</button>`}
      <div class="review-footer">
        <button type="button" class="lesson-link" data-delete>${t('Remove this word')}</button>
        <span class="review-keys">${t('Space: show · 1–4: grade')}</span>
      </div>`;
  }

  function renderDone() {
    const { reviewed, countedDay } = session;
    root.innerHTML = `
      <div class="review-empty">
        <div class="review-empty-icon">🎉</div>
        <p>${reviewed === 1 ? t('Review done — 1 card.') : t('Review done — {n} cards.', { n: reviewed })}</p>
        ${countedDay ? `<p class="lesson-hint">${t('This review counts toward your daily streak. 🔥')}</p>` : ''}
        <button type="button" class="btn-secondary" data-review-close>${t('Back')}</button>
      </div>`;
  }

  function showCurrent() {
    renderCard();
    if (!session.revealed) speak(displayTerm(session.queue[session.index]));
  }

  function advance() {
    session.index += 1;
    session.revealed = false;
    if (session.index >= session.queue.length) {
      session.finished = true;
      renderDone();
      load();
      return;
    }
    showCurrent();
  }

  async function grade(g) {
    const card = session.queue[session.index];
    const srs = schedule(card.srs, g);
    card.srs = srs;
    try {
      await saveWordSrs(card.word, srs);
    } catch (err) {
      console.error('review: could not save', err);
    }
    session.reviewed += 1;

    // Forgotten cards come back once more at the end of this session.
    if (g === 'again' && !session.requeued.has(card.word)) {
      session.requeued.add(card.word);
      session.queue.push(card);
    }

    if (!session.countedDay && session.reviewed >= REVIEWS_FOR_PRACTICE_DAY) {
      session.countedDay = true;
      onPracticeDay().catch(err => console.warn('review: could not record practice day', err));
    }
    advance();
  }

  root.addEventListener('click', async (e) => {
    const el = e.target.closest('button');
    if (!el || !root.contains(el)) return;

    if (el.dataset.speak) return speak(el.dataset.speak);
    if (el.dataset.reviewStart !== undefined) {
      session = { queue: buildQueue(words), index: 0, revealed: false, reviewed: 0, requeued: new Set(), countedDay: false };
      return showCurrent();
    }
    if (el.dataset.reviewClose !== undefined) {
      session = null;
      return renderIdle();
    }
    if (!session) return;
    if (el.dataset.reveal !== undefined) {
      session.revealed = true;
      return renderCard();
    }
    if (el.dataset.grade) return grade(el.dataset.grade);
    if (el.dataset.delete !== undefined) {
      const card = session.queue[session.index];
      if (!window.confirm(t('Remove "{word}" from your vocabulary?', { word: displayTerm(card) }))) return;
      await deleteWord(card.word).catch(err => console.error('review: delete failed', err));
      session.queue = session.queue.filter((c, i) => i <= session.index || c.word !== card.word);
      session.queue.splice(session.index, 1);
      session.index -= 1;
      advance();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!session || session.finished || !root.offsetParent) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (!session.revealed && (e.code === 'Space' || e.key === 'Enter')) {
      e.preventDefault();
      session.revealed = true;
      renderCard();
    } else if (session.revealed && ['1', '2', '3', '4'].includes(e.key)) {
      e.preventDefault();
      grade(GRADES[Number(e.key) - 1]);
    }
  });

  return {
    /** Reload vocabulary and redraw (called when the tab is opened). */
    async refresh() {
      await load();
      if (!session || session.finished) {
        session = null;
        renderIdle();
      }
    },
    updateBadge: load,
  };
}
