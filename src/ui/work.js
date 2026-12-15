// ── Tech tab — English (or the target language) for tech jobs ──────────────
// Three tools around the student's role:
//   Speak       voice sessions in work scenarios (stand-up, interview, incident…)
//   Write       a coach that rewrites Slack messages, PRs, commits, bug reports…
//   Say it right  tech terms Spanish speakers often mispronounce (English)

import { t } from '../i18n.js';
import { escapeHtml, escapeAttr } from './messages.js';
import { ROLES, SCENARIOS, WRITING_TYPES, getRole, getWritingType, termsForRole } from '../work/catalog.js';
import { improveWriting, MAX_DRAFT_CHARS } from '../work/service.js';
import { getSetting, setSetting, upsertWord } from '../db.js';

export const MAX_CONTEXT_CHARS = 3000;

const PLAY_ICON = '<svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="4,2 14,8 4,14"/></svg>';

function speakButton(text) {
  return `<button type="button" class="speak-btn-inline" data-speak="${escapeAttr(text)}" title="${t('Listen')}">${PLAY_ICON}</button>`;
}

function saveButton(term, translation, context) {
  return `<button type="button" class="lesson-save" data-save="${escapeAttr(term)}" data-translation="${escapeAttr(translation)}" data-context="${escapeAttr(context)}" title="${t('Save to your Review deck')}">${t('+ Save')}</button>`;
}

function shell() {
  return `
    <div class="work-head">
      <span class="work-label">${t('Your role')}</span>
      <div class="work-roles">
        ${ROLES.map(r => `<button type="button" class="work-role" data-role="${r.id}">${r.icon} ${escapeHtml(t(r.label))}</button>`).join('')}
      </div>
      <div class="setup-field">
        <label for="work-stack">${t('Stack / tools (optional)')}</label>
        <input id="work-stack" type="text" placeholder="${t('e.g. React, TypeScript, AWS')}" />
      </div>
    </div>

    <div class="lesson-tools">
      <button type="button" data-work-tool="speak" class="active">${t('Speak')}</button>
      <button type="button" data-work-tool="write">${t('Write')}</button>
      <button type="button" data-work-tool="terms">${t('Say it right')}</button>
    </div>

    <div class="lesson-panel" data-work-panel="speak">
      <p class="lesson-hint">${t('Voice practice for real work situations. The tutor plays your lead, interviewer, PM or teammate, and gives you phrases to say.')}</p>
      <div class="setup-field">
        <label for="work-context">${t('Context (optional)')}</label>
        <input id="work-context" type="text" placeholder="${t("e.g. we're migrating the app to Next.js")}" />
      </div>
      <details class="work-details" id="work-details">
        <summary>${t('Job description & CV')} <span class="lesson-note">${t('(optional — tailors the interviews)')}</span></summary>
        <div class="setup-field">
          <label for="work-jd">${t('Job description')}</label>
          <textarea id="work-jd" class="work-draft" rows="4" maxlength="${MAX_CONTEXT_CHARS}" placeholder="${t("Paste the job posting you're applying to")}"></textarea>
        </div>
        <div class="setup-field">
          <label for="work-cv">${t('Your CV / experience')}</label>
          <textarea id="work-cv" class="work-draft" rows="4" maxlength="${MAX_CONTEXT_CHARS}" placeholder="${t('Paste your CV or a few lines about your experience')}"></textarea>
        </div>
        <p class="lesson-note">${t('Stored only in this browser. Sent to the model only when you start an interview.')}</p>
      </details>
      <div class="work-scenarios">
        ${SCENARIOS.map(s => `
          <button type="button" class="work-scenario" data-scenario="${s.id}">
            <span class="work-scenario-icon">${s.icon}</span>
            <span class="work-scenario-title">${escapeHtml(t(s.title))}</span>
            <span class="work-scenario-desc">${escapeHtml(t(s.description))}</span>
          </button>`).join('')}
      </div>
    </div>

    <div class="lesson-panel hidden" data-work-panel="write">
      <p class="lesson-hint">${t('Paste a draft — in English, Spanish or a mix — and get the version a native colleague would write, with the changes explained.')}</p>
      <div class="lesson-chips work-wtypes">
        ${WRITING_TYPES.map((w, i) => `<button type="button" class="lesson-chip ${i === 0 ? 'active' : ''}" data-wtype="${w.id}">${escapeHtml(t(w.label))}</button>`).join('')}
      </div>
      <p class="work-wtype-hint" id="work-wtype-hint">${escapeHtml(t(WRITING_TYPES[0].hint))}</p>
      <textarea id="work-draft" class="work-draft" rows="6" maxlength="${MAX_DRAFT_CHARS}" placeholder="${t('e.g. hola equipo, el deploy de ayer rompio el login en safari, ya estoy viendo, les aviso')}"></textarea>
      <button id="btn-work-write" type="button" class="btn-primary">${t('Improve my text')}</button>
      <div id="work-write-output" class="lesson-output" aria-live="polite"></div>
    </div>

    <div class="lesson-panel hidden" data-work-panel="terms">
      <div id="work-terms"></div>
    </div>`;
}

function renderWriting(fb, typeLabel) {
  return `
    <span class="section-label">${escapeHtml(t(typeLabel))}</span>
    <div class="work-improved">${escapeHtml(fb.improved)}</div>
    <div class="lesson-actions work-improved-actions">
      <button type="button" class="btn-secondary" data-copy>${t('Copy')}</button>
      <button type="button" class="lesson-link" data-speak="${escapeAttr(fb.improved)}">${t('Listen')}</button>
    </div>
    ${fb.tone_es ? `<p class="lesson-scene">${escapeHtml(fb.tone_es)}</p>` : ''}
    ${fb.changes.length ? `
      <span class="section-label">${t('What changed')}</span>
      <ul class="work-changes">
        ${fb.changes.map(c => `
          <li>
            ${c.before ? `<span class="work-before">${escapeHtml(c.before)}</span> → ` : ''}<span class="work-after">${escapeHtml(c.after)}</span>
            ${c.why_es ? `<div class="lesson-note">${escapeHtml(c.why_es)}</div>` : ''}
          </li>`).join('')}
      </ul>` : ''}
    ${fb.phrases.length ? `
      <span class="section-label">${t('Phrases to reuse')}</span>
      <ul class="lesson-list">
        ${fb.phrases.map(p => `
          <li class="lesson-row">
            <div class="lesson-row-main">
              <span class="lesson-phrase">${escapeHtml(p.text)}</span>
              ${p.translation_es ? `<span class="lesson-tr">${escapeHtml(p.translation_es)}</span>` : ''}
            </div>
            ${speakButton(p.text)}
            ${saveButton(p.text, p.translation_es, typeLabel)}
          </li>`).join('')}
      </ul>` : ''}`;
}

function renderTerms(roleId, lang) {
  const role = getRole(roleId);
  const note = lang === 'en'
    ? `<p class="lesson-hint">${t('Tech words Spanish speakers often mispronounce — {role} terms first. Listen, say them out loud, and save the tricky ones to Review.', { role: escapeHtml(t(role.label)) })}</p>`
    : `<p class="lesson-hint">${t('This list is for English. Switch the language to English on the Practice tab to use it.')}</p>`;
  if (lang !== 'en') return note;

  return `${note}
    <ul class="lesson-list">
      ${termsForRole(role.id).map(term => `
        <li class="lesson-row">
          <div class="lesson-row-main">
            <span class="lesson-term">${escapeHtml(term.term)} <span class="work-say">${escapeHtml(term.say)}</span></span>
            <span class="phrase-reading">${escapeHtml(term.ipa)}</span>
            <span class="lesson-note">${escapeHtml(term.tip)}</span>
          </div>
          ${speakButton(term.term)}
          ${saveButton(term.term, `${term.say} · ${term.ipa}`, term.tip)}
        </li>`).join('')}
    </ul>`;
}

/**
 * @param {HTMLElement} root
 * @param {{
 *   speak: (text: string) => void,
 *   getLevel: () => string,
 *   getLang: () => string,
 *   startScenario: (opts: { role: string, scenario: string, stack: string, context: string, jobDescription: string, cv: string }) => void,
 *   onWordSaved?: () => void,
 * }} deps
 */
export function initWork(root, { speak, getLevel, getLang, startScenario, onWordSaved = () => {} }) {
  if (!root) return { refresh() {} };
  root.innerHTML = shell();

  const $ = (sel) => root.querySelector(sel);
  const stackInput = $('#work-stack');
  const contextInput = $('#work-context');
  const draft = $('#work-draft');
  const writeBtn = $('#btn-work-write');
  const writeOut = $('#work-write-output');
  let role = ROLES[0].id;
  let wtype = WRITING_TYPES[0].id;
  let lastImproved = '';

  function selectRole(id) {
    role = getRole(id).id;
    root.querySelectorAll('[data-role]').forEach(b => b.classList.toggle('active', b.dataset.role === role));
    $('#work-terms').innerHTML = renderTerms(role, getLang());
  }

  // Restore the saved role and stack.
  (async () => {
    try {
      selectRole(await getSetting('work_role') || ROLES[0].id);
      stackInput.value = await getSetting('work_stack') || '';
    } catch {
      selectRole(ROLES[0].id);
    }
  })();

  stackInput.addEventListener('change', () => setSetting('work_stack', stackInput.value.trim()).catch(() => {}));
  const jdInput = $('#work-jd');
  const cvInput = $('#work-cv');
  jdInput.addEventListener('change', () => setSetting('work_jd', jdInput.value.trim()).catch(() => {}));
  cvInput.addEventListener('change', () => setSetting('work_cv', cvInput.value.trim()).catch(() => {}));
  (async () => {
    try {
      jdInput.value = await getSetting('work_jd') || '';
      cvInput.value = await getSetting('work_cv') || '';
      if (jdInput.value || cvInput.value) $('#work-details').open = true;
    } catch {
      // settings unavailable — fields stay empty
    }
  })();

  async function improve() {
    const text = draft.value.trim();
    if (!text) {
      draft.focus();
      return;
    }
    writeBtn.disabled = true;
    writeOut.innerHTML = `<div class="lesson-status"><div class="dots"><span></span><span></span><span></span></div>${t('Rewriting your text...')}</div>`;
    try {
      const fb = await improveWriting({
        typeId: wtype, text, roleId: role, stack: stackInput.value.trim(), level: getLevel(), lang: getLang(),
      });
      lastImproved = fb.improved;
      writeOut.innerHTML = renderWriting(fb, getWritingType(wtype).label);
    } catch (err) {
      console.error('[work] writing coach failed', err);
      writeOut.innerHTML = `<div class="lesson-status lesson-error">${escapeHtml(t(err?.message || 'Something went wrong. Try again.'))}</div>`;
    } finally {
      writeBtn.disabled = false;
    }
  }

  writeBtn.addEventListener('click', improve);

  root.addEventListener('click', async (e) => {
    const el = e.target.closest('button');
    if (!el || !root.contains(el)) return;

    if (el.dataset.role) {
      selectRole(el.dataset.role);
      setSetting('work_role', role).catch(() => {});
      return;
    }
    if (el.dataset.workTool) {
      root.querySelectorAll('[data-work-tool]').forEach(b => b.classList.toggle('active', b === el));
      root.querySelectorAll('[data-work-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.workPanel !== el.dataset.workTool));
      return;
    }
    if (el.dataset.scenario) {
      const interview = el.dataset.scenario.includes('interview');
      startScenario({
        role,
        scenario: el.dataset.scenario,
        stack: stackInput.value.trim(),
        context: contextInput.value.trim(),
        // Job/CV context only matters (and is only sent) for interviews.
        jobDescription: interview ? jdInput.value.trim().slice(0, MAX_CONTEXT_CHARS) : '',
        cv: interview ? cvInput.value.trim().slice(0, MAX_CONTEXT_CHARS) : '',
      });
      return;
    }
    if (el.dataset.wtype) {
      wtype = el.dataset.wtype;
      root.querySelectorAll('[data-wtype]').forEach(b => b.classList.toggle('active', b === el));
      $('#work-wtype-hint').textContent = t(getWritingType(wtype).hint);
      return;
    }
    if (el.dataset.speak) {
      speak(el.dataset.speak);
      return;
    }
    if (el.dataset.copy !== undefined) {
      try {
        await navigator.clipboard.writeText(lastImproved);
        el.textContent = t('Copied ✓');
      } catch {
        el.textContent = t('Copy failed');
      }
      return;
    }
    if (el.dataset.save !== undefined) {
      try {
        await upsertWord(el.dataset.save, el.dataset.context || '', el.dataset.translation || '', { lang: getLang() });
        el.textContent = t('Saved ✓');
        el.disabled = true;
        onWordSaved();
      } catch (err) {
        console.error('[work] save failed', err);
        el.textContent = t('Error');
      }
    }
  });

  return {
    /** Re-render language-dependent parts when the tab is opened. */
    refresh() {
      $('#work-terms').innerHTML = renderTerms(role, getLang());
    },
  };
}
