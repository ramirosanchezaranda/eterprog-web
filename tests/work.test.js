import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ROLES, SCENARIOS, WRITING_TYPES, termsForRole, getRole, getScenario } from '../src/work/catalog.js';
import { buildSystemPrompt } from '../src/prompts.js';
import { buildWritingMessages } from '../src/work/prompts.js';
import { normalizeWritingFeedback } from '../src/domain/work-contracts.js';

test('catalog ids are unique and every role has its own tech terms', () => {
  for (const list of [ROLES, SCENARIOS, WRITING_TYPES]) {
    assert.equal(new Set(list.map(x => x.id)).size, list.length);
  }
  const common = termsForRole('unknown').length;
  for (const role of ROLES) {
    const terms = termsForRole(role.id);
    assert.ok(terms.length > common, `${role.id} has role-specific terms`);
    for (const t of terms) assert.ok(t.term && t.say && t.ipa && t.tip, `${t.term} is complete`);
  }
  assert.equal(getRole('nope').id, ROLES[0].id);
  assert.equal(getScenario('nope').id, SCENARIOS[0].id);
});

test('work prompt puts the tutor in character for the role and scenario', () => {
  const p = buildSystemPrompt('intermediate', 'migrating to Next.js', 'work', {
    lang: 'en',
    work: { role: 'devops', scenario: 'incident', stack: 'AWS, Terraform' },
  });
  assert.match(p, /works as a DevOps \/ SRE/);
  assert.match(p, /incident commander/);
  assert.match(p, /AWS, Terraform/);
  assert.match(p, /migrating to Next\.js/);
  assert.match(p, /Never write code blocks/);
  assert.match(p, /STRICT OUTPUT CONTRACT/);
});

test('work prompt follows the target language and guidance', () => {
  const p = buildSystemPrompt('beginner', '', 'work', { lang: 'fr', guidance: 'guided', work: { role: 'data_analyst', scenario: 'standup' } });
  assert.match(p, /French practice partner/);
  assert.match(p, /Data Analyst/);
  assert.match(p, /GUIDED MODE/);
});

test('writing prompt carries the type, role and draft', () => {
  const [sys, user] = buildWritingMessages({
    type: WRITING_TYPES.find(w => w.id === 'commit'),
    text: 'arregle el bug del login',
    role: getRole('backend'),
    stack: 'Go',
    level: 'advanced',
  });
  assert.match(sys.content, /writing coach/);
  assert.match(user.content, /Commit message/);
  assert.match(user.content, /Backend, working with Go/);
  assert.match(user.content, /arregle el bug del login/);
});

test('writing feedback normalizer keeps useful items only', () => {
  const fb = normalizeWritingFeedback({
    improved: ' Fix login redirect loop on Safari ',
    tone_es: 'Directo.',
    changes: [{ before: 'arregle', after: 'Fix', why_es: 'Imperativo' }, { after: '' }, null],
    phrases: ['Fix … on …', { text: '' }, { text: 'Steps to reproduce', translation_es: 'Pasos para reproducir' }],
  });
  assert.equal(fb.improved, 'Fix login redirect loop on Safari');
  assert.equal(fb.changes.length, 1);
  assert.deepEqual(fb.phrases.map(p => p.text), ['Fix … on …', 'Steps to reproduce']);
  assert.equal(normalizeWritingFeedback(null).improved, '');
});

import { buildInterviewEvaluationMessages } from '../src/work/prompts.js';
import { normalizeInterviewEvaluation } from '../src/domain/work-contracts.js';

test('mock interview is a scored scenario with job and CV context', () => {
  assert.equal(getScenario('mock_interview').scored, true);
  const p = buildSystemPrompt('intermediate', '', 'work', {
    work: { role: 'backend', scenario: 'mock_interview', jobDescription: 'Senior Go engineer at Acme', cv: '5 years building payment APIs' },
  });
  assert.match(p, /EXACTLY 6 questions/);
  assert.match(p, /Senior Go engineer at Acme/);
  assert.match(p, /5 years building payment APIs/);
  const plain = buildSystemPrompt('intermediate', '', 'work', { work: { role: 'backend', scenario: 'standup' } });
  assert.doesNotMatch(plain, /JOB DESCRIPTION|CV \//);
});

test('interview evaluation prompt contains the transcript', () => {
  const [, user] = buildInterviewEvaluationMessages({
    history: [{ role: 'assistant', content: 'Question 1 of 6: tell me about yourself' }, { role: 'user', content: 'I am backend dev' }],
    role: getRole('backend'),
  });
  assert.match(user.content, /Interviewer: Question 1 of 6/);
  assert.match(user.content, /Candidate: I am backend dev/);
});

test('interview evaluation normalizer clamps scores and keeps rewrites with an answer', () => {
  const ev = normalizeInterviewEvaluation({
    overall: 14,
    scores: { clarity: 0, structure: '3', vocabulary: 4.6, fluency: 'x' },
    strengths_es: ['Buen ejemplo', ''],
    rewrites: [{ question: 'Q', stronger_answer: 'A better answer.' }, { question: 'Q2' }],
  });
  assert.equal(ev.overall, 10);
  assert.deepEqual(ev.scores, { clarity: 1, structure: 3, vocabulary: 5, fluency: null, relevance: null });
  assert.deepEqual(ev.strengths_es, ['Buen ejemplo']);
  assert.equal(ev.rewrites.length, 1);
  assert.equal(normalizeInterviewEvaluation(null).overall, null);
});
