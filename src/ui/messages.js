// ── messages.js — render chat bubbles in the messages list ─────────────────

import { t } from '../i18n.js';

export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function escapeAttr(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const MIC_ICON = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z"/><path d="M17 11a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11z"/></svg>';

/** "Say it" button + result slot: the student records the phrase and gets a score. */
function practiceButton(text) {
  if (!text) return '';
  return `<button class="speak-btn practice-btn" data-practice data-text="${escapeAttr(text)}" title="${t('Record yourself saying this phrase')}">${MIC_ICON} <span>${t('Say it')}</span></button>
        <div class="practice-result"></div>`;
}

/**
 * Render an assistant turn into a DOM bubble and append it to `messagesEl`.
 * Accepts both the legacy shape (echo_phrase.phrase, pause_repeat as string)
 * and the v1.0 normalized shape. Labels adapt per practice mode.
 */
export function renderAssistantMessage(messagesEl, parsed, labels) {
  const el = document.createElement('div');
  el.className = 'message assistant';

  // Reply + Spanish translation of the reply (subtitle style)
  let html = `<div class="reply">${escapeHtml(parsed.reply)}</div>`;
  if (parsed.reply_es) {
    html += `<div class="reply-es">${escapeHtml(parsed.reply_es)}</div>`;
  }

  if (parsed.echo_phrase) {
    const ep = parsed.echo_phrase;
    const phraseText = ep.phrase || ep.text || '';
    const chunksText = Array.isArray(ep.chunks) ? ep.chunks.join(' | ') : (ep.chunks || '');
    const tipText = ep.tip || ep.deliveryTip || '';
    const translationEs = ep.translation_es || '';

    html += `
      <div class="echo-block">
        <span class="section-label" style="color:var(--accent)">${escapeHtml(labels.echo)}</span>
        <div class="echo-main">"${escapeHtml(phraseText)}"</div>
        ${ep.reading ? `<div class="phrase-reading">${escapeHtml(ep.reading)}</div>` : ''}
        ${translationEs ? `<div class="phrase-translation">${escapeHtml(translationEs)}</div>` : ''}
        ${chunksText ? `<div class="echo-chunks">${escapeHtml(chunksText)}</div>` : ''}
        ${tipText ? `<div class="echo-tip">${escapeHtml(tipText)}</div>` : ''}
        <button class="speak-btn" onclick="window.__speakPhrase(this)" data-text="${escapeAttr(phraseText)}">
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="4,2 14,8 4,14"/></svg>
          ${t('Listen & Echo')}
        </button>
        ${practiceButton(phraseText)}
      </div>`;
  }

  if (parsed.pause_repeat) {
    const pauseText = typeof parsed.pause_repeat === 'string'
      ? parsed.pause_repeat
      : (parsed.pause_repeat?.text || '');
    const pauseTranslationEs = parsed.pause_repeat_translation_es
      || (typeof parsed.pause_repeat === 'object' ? parsed.pause_repeat?.translation_es : '')
      || '';
    if (pauseText) {
      html += `
        <div class="pause-block">
          <span class="section-label" style="color:var(--challenge-color)">${escapeHtml(labels.pause)}</span>
          <div class="pause-main">"${escapeHtml(pauseText)}"</div>
          ${parsed.pause_repeat_reading ? `<div class="phrase-reading">${escapeHtml(parsed.pause_repeat_reading)}</div>` : ''}
          ${pauseTranslationEs ? `<div class="phrase-translation">${escapeHtml(pauseTranslationEs)}</div>` : ''}
          <button class="speak-btn" onclick="window.__speakPhrase(this)" data-text="${escapeAttr(pauseText)}">
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="4,2 14,8 4,14"/></svg>
            ${t('Listen, Pause, Repeat')}
          </button>
          ${practiceButton(pauseText)}
        </div>`;
    }
  }

  // ── Bilingual bridge: show ES → EN with phonetic respelling ──
  // We render this BEFORE nudge/challenge so it's the first thing the
  // student sees when they wrote in Spanish — the whole point of the app.
  if (parsed.soft_correction && parsed.soft_correction.reason === 'bilingual_bridge') {
    const sc = parsed.soft_correction;
    const recast = sc.recast || '';
    const phonetic = sc.recast_phonetic || '';
    html += `
      <div class="bridge-block">
        <span class="section-label" style="color:var(--accent)">${escapeHtml(labels.bridge || t('Say it like this'))}</span>
        ${sc.original ? `<div class="bridge-original">"${escapeHtml(sc.original)}"</div>` : ''}
        <div class="bridge-arrow" aria-hidden="true">↓</div>
        <div class="bridge-recast">
          <span class="bridge-recast-text">"${escapeHtml(recast)}"</span>
          <button class="speak-btn-inline" onclick="window.__speakPhrase(this)" data-text="${escapeAttr(recast)}" title="${t('Listen at practice speed')}">
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="4,2 14,8 4,14"/></svg>
          </button>
        </div>
        ${phonetic ? `
          <div class="bridge-phonetic">
            <span class="pron-tag">${t('Sounds like')}</span>
            <span class="bridge-phonetic-text">${escapeHtml(phonetic)}</span>
          </div>` : ''}
      </div>`;
  } else if (parsed.nudge) {
    // Non-bilingual soft correction → keep the old compact "Btw" row.
    html += `
      <div class="nudge-block">
        <span class="section-label" style="color:var(--text-dim)">${t('Btw')}</span>
        ${escapeHtml(parsed.nudge)}
      </div>`;
  }

  if (parsed.challenge) {
    const challengeTranslationEs = parsed.challenge_translation_es || '';
    html += `
      <div class="challenge">
        <span class="section-label" style="color:var(--success)">${escapeHtml(labels.challenge)}</span>
        ${escapeHtml(parsed.challenge)}
        ${challengeTranslationEs ? `<div class="phrase-translation">${escapeHtml(challengeTranslationEs)}</div>` : ''}
      </div>`;
  }

  // ── Pronunciation coach: accept either the new array form or a legacy single object ──
  const pronHelps = Array.isArray(parsed.pronunciation_help)
    ? parsed.pronunciation_help
    : (parsed.pronunciation_help ? [parsed.pronunciation_help] : []);

  for (const p of pronHelps) {
    const word = p?.word_or_phrase || '';
    if (!word) continue;
    html += `
      <div class="pronunciation-block">
        <span class="section-label" style="color:var(--accent)">${t('Pronunciation')}</span>
        <div class="pron-word">
          <strong>"${escapeHtml(word)}"</strong>
          ${p.ipa ? ` <code>${escapeHtml(p.ipa)}</code>` : ''}
          <button class="speak-btn-inline" onclick="window.__speakPhrase(this)" data-text="${escapeAttr(word)}">
            <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="4,2 14,8 4,14"/></svg>
          </button>
        </div>
        ${p.spanish_approximation ? `<div class="pron-row"><span class="pron-tag">ES</span> ${escapeHtml(p.spanish_approximation)}</div>` : ''}
        ${p.common_mistake ? `<div class="pron-row pron-mistake"><span class="pron-tag">⚠</span> ${escapeHtml(p.common_mistake)}</div>` : ''}
        ${p.practice_drill ? `
          <div class="pron-drill">
            <span class="pron-tag">${t('Drill')}</span> ${escapeHtml(p.practice_drill)}
            <button class="speak-btn-inline" onclick="window.__speakPhrase(this)" data-text="${escapeAttr(p.practice_drill)}">
              <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="4,2 14,8 4,14"/></svg>
            </button>
          </div>` : ''}
      </div>`;
  }

  html += `
    <button class="speak-btn" onclick="window.__speakReply(this)" data-text="${escapeAttr(parsed.reply)}">
      <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 5h2.5L8 2v12L4.5 11H2a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><path d="M11 5a4 4 0 0 1 0 6"/></svg>
      ${t('Listen')}
    </button>`;

  el.innerHTML = html;
  messagesEl.appendChild(el);
  return el;
}
