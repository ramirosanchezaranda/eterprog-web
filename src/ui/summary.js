// ── summary.js — render the end-of-session summary ────────────────────────
import { t } from '../i18n.js';
import { escapeHtml, escapeAttr } from './messages.js';
import { INTERVIEW_DIMENSIONS } from '../domain/work-contracts.js';

const DIMENSION_LABELS = {
  clarity: 'Clarity',
  structure: 'Structure',
  vocabulary: 'Vocabulary',
  fluency: 'Fluency',
  relevance: 'Relevance',
};

/** Scorecard for a scored mock interview (see work/service.evaluateInterview). */
export function renderInterviewScorecard(ev) {
  if (!ev) return '';
  const bars = INTERVIEW_DIMENSIONS
    .filter(d => ev.scores[d])
    .map(d => `
      <div class="score-row">
        <span class="score-name">${t(DIMENSION_LABELS[d])}</span>
        <span class="score-bar"><span style="width:${ev.scores[d] * 20}%"></span></span>
        <span class="score-val">${ev.scores[d]}/5</span>
      </div>`).join('');
  const list = (items) => `<ul>${items.map(i => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`;

  return `
    <section class="scorecard">
      <div class="scorecard-head">
        <div class="scorecard-overall"><strong>${ev.overall}</strong><span>/10</span></div>
        <div>
          <h3>${t('Interview scorecard')}</h3>
          ${ev.verdict_es ? `<p>${escapeHtml(ev.verdict_es)}</p>` : ''}
        </div>
      </div>
      ${bars}
      ${ev.strengths_es.length ? `<h4>${t('What you did well')}</h4>${list(ev.strengths_es)}` : ''}
      ${ev.improvements_es.length ? `<h4>${t('To improve')}</h4>${list(ev.improvements_es)}` : ''}
      ${ev.rewrites.length ? `
        <h4>${t('Stronger answers')}</h4>
        ${ev.rewrites.map(r => `
          <div class="scorecard-rewrite">
            ${r.question ? `<div class="scorecard-q">${escapeHtml(r.question)}</div>` : ''}
            ${r.answer_summary_es ? `<div class="lesson-note">${t('Your answer:')} ${escapeHtml(r.answer_summary_es)}</div>` : ''}
            <div class="scorecard-a">${escapeHtml(r.stronger_answer)}
              <button class="speak-btn-inline" onclick="window.__speakPhrase(this)" data-text="${escapeAttr(r.stronger_answer)}" title="${t('Listen')}">
                <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="4,2 14,8 4,14"/></svg>
              </button>
            </div>
          </div>`).join('')}` : ''}
    </section>`;
}

export function renderSummary(containerEl, summary, sessionData) {
  if (!containerEl) return;
  if (!summary) {
    containerEl.innerHTML = `<p>${t('No summary available.')}</p>`;
    return;
  }

  const mins = Math.floor((sessionData.durationSeconds || 0) / 60);
  const userMsgCount = sessionData.messages.filter(m => m.role === 'user').length;
  const microGoalScore = Array.isArray(summary.micro_goal_review) && summary.micro_goal_review.length
    ? Math.round(
        (summary.micro_goal_review.reduce((acc, g) => acc + (Number(g.completion) || 0), 0)
          / summary.micro_goal_review.length)
          * 10
      )
    : null;
  const rating = summary.stats?.fluency_rating || (microGoalScore !== null ? `${microGoalScore}/10` : '—');

  let html = renderInterviewScorecard(sessionData.evaluation) + `
    <div class="summary-stats">
      <div class="stat-box">
        <div class="stat-num">${mins}</div>
        <div class="stat-label">${t('min')}</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">${userMsgCount}</div>
        <div class="stat-label">${t('messages')}</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">${rating}</div>
        <div class="stat-label">${t('fluency')}</div>
        ${summary.stats?.confidence ? `<div class="stat-sub">${escapeHtml(summary.stats.confidence)}</div>` : ''}
      </div>
    </div>`;

  const communicationWins = Array.isArray(summary.communication_wins)
    ? summary.communication_wins
    : summary.communication_wins
      ? [summary.communication_wins]
      : [];

  if (communicationWins.length) {
    html += `<div class="summary-section">
      <h3>${t('What you did well')}</h3>
      <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;">
        ${communicationWins.map(win => `<li>${escapeHtml(win)}</li>`).join('')}
      </ul>
    </div>`;
  }

  const phrasesToReplay = Array.isArray(summary.phrases_to_replay)
    ? summary.phrases_to_replay
    : Array.isArray(summary.echo_highlights)
      ? summary.echo_highlights
      : [];

  if (phrasesToReplay.length) {
    html += `<div class="summary-section">
      <h3>${t('Phrases to echo')}</h3>
      <ul>${phrasesToReplay.map(p => `
        <li class="shadow-recap-item">"${escapeHtml(p)}"
          <button class="speak-btn-inline" onclick="window.__speakPhrase(this)" data-text="${escapeAttr(p)}">
            <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="4,2 14,8 4,14"/></svg>
          </button>
        </li>`).join('')}
      </ul>
    </div>`;
  }

  if (summary.patterns_to_absorb?.length) {
    html += `<div class="summary-section">
      <h3>${t('Patterns to absorb')}</h3>
      <ul>${summary.patterns_to_absorb.map(p => `
        <li><strong>${escapeHtml(p.pattern)}</strong><br>
        <small>${escapeHtml(p.example)}</small>
        ${p.tip ? `<br><small style="color:var(--text-dim)">${escapeHtml(p.tip)}</small>` : ''}</li>`).join('')}
      </ul>
    </div>`;
  }

  const summaryVocabulary = Array.isArray(summary.vocabulary)
    ? summary.vocabulary
    : Array.isArray(summary.new_vocabulary)
      ? summary.new_vocabulary
      : [];

  if (summaryVocabulary.length) {
    html += `<div class="summary-section">
      <h3>${t('New words')}</h3>
      <ul>${summaryVocabulary.map(w => `
        <li><strong>${escapeHtml(w.term || w.word)}</strong> — ${escapeHtml(w.meaning_es || w.meaning || w.definition || '')}</li>`).join('')}
      </ul>
    </div>`;
  }

  const nextSteps = Array.isArray(summary.next_session_plan)
    ? summary.next_session_plan
    : summary.next_session
      ? [summary.next_session]
      : [];

  if (nextSteps.length) {
    html += `<div class="summary-section">
      <h3>${t('Next time')}</h3>
      <ul>${nextSteps.map(step => `<li>${escapeHtml(step)}</li>`).join('')}</ul>
    </div>`;
  }

  if (Array.isArray(summary.micro_goal_review) && summary.micro_goal_review.length) {
    html += `<div class="summary-section">
      <h3>${t('Micro-goals')}</h3>
      <ul>${summary.micro_goal_review.map(g => `
        <li><strong>${escapeHtml(g.goalId)}</strong> — ${Math.round((Number(g.completion) || 0) * 100)}% ${g.feedback ? `• ${escapeHtml(g.feedback)}` : ''}</li>`).join('')}
      </ul>
    </div>`;
  }

  containerEl.innerHTML = html;
}
