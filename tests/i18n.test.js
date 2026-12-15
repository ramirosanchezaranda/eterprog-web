import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import ES from '../src/i18n/es.js';
import { t, setUiLang } from '../src/i18n.js';
import { ROLES, SCENARIOS, WRITING_TYPES } from '../src/work/catalog.js';
import { LANGUAGES } from '../src/languages.js';
import { feedbackLabel } from '../src/domain/pronunciation.js';

function sourceFiles(dir) {
  return fs.readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) return f === 'i18n' ? [] : sourceFiles(p);
    return p.endsWith('.js') ? [p] : [];
  });
}

function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

test('every t() literal in the source has a Spanish entry', () => {
  const missing = [];
  const re = /\bt\(\s*(['"])((?:\\.|(?!\1).)*)\1/g;
  for (const file of sourceFiles('src')) {
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    let m;
    while ((m = re.exec(code))) {
      const key = m[2].replace(/\\(['"])/g, '$1');
      if (!(key in ES)) missing.push(`${file}: ${key}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('every visible string in index.html has a Spanish entry', () => {
  // Brand names, URLs, model ids and values that stay as they are.
  const keep = new Set(['eterProg', 'console.groq.com/keys', '0.9x', 'gsk_...', 'http://localhost:1234',
    'Qwen 2.5 7B Instruct', 'Llama 3.1 8B Instruct', '🇺🇸 English', '🇫🇷 Français', '🇯🇵 日本語',
    'Español', 'English (EN)']);
  const html = fs.readFileSync('index.html', 'utf8');
  const body = html.slice(html.indexOf('<body')).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  const texts = [...body.matchAll(/>([^<>]*\p{L}[^<>]*)</gu)].map(m => m[1].trim()).filter(Boolean);
  const attrs = [...body.matchAll(/(?:placeholder|title|aria-label)="([^"]*\p{L}[^"]*)"/gu)].map(m => m[1]);
  const missing = [...texts, ...attrs].filter(s => !keep.has(s) && !(s in ES));
  assert.deepEqual([...new Set(missing)], []);
});

test('strings translated through variables have entries', () => {
  const keys = [
    ...ROLES.map(r => r.label),
    ...SCENARIOS.flatMap(s => [s.title, s.description]),
    ...WRITING_TYPES.flatMap(w => [w.label, w.hint]),
    ...Object.values(LANGUAGES).map(l => l.name),
    ...[0, 50, 80, 100].map(feedbackLabel),
  ];
  // Label tables inside UI modules (read from source: they need the DOM to import).
  const main = fs.readFileSync('src/main.js', 'utf8');
  const tables = [
    main.slice(main.indexOf('const MODE_LABELS'), main.indexOf('};\n', main.indexOf('const MODE_LABELS'))),
    main.slice(main.indexOf('const GUIDANCE_NOTES'), main.indexOf('};\n', main.indexOf('const GUIDANCE_NOTES'))),
    fs.readFileSync('src/ui/review.js', 'utf8').match(/const GRADE_LABELS = \{[^}]*\}/)[0],
    fs.readFileSync('src/ui/summary.js', 'utf8').match(/const DIMENSION_LABELS = \{[\s\S]*?\};/)[0],
  ];
  for (const table of tables) {
    for (const m of table.matchAll(/:\s*'((?:\\'|[^'])*)'/g)) keys.push(m[1].replace(/\\'/g, "'"));
  }
  const missing = [...new Set(keys)].filter(k => !(k in ES));
  assert.deepEqual(missing, []);
});

test('Spanish entries keep the same {placeholders}', () => {
  const vars = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
  const broken = Object.entries(ES).filter(([k, v]) => vars(k) !== vars(v)).map(([k]) => k);
  assert.deepEqual(broken, []);
});

test('t() interpolates and falls back to the key', () => {
  setUiLang('es');
  assert.equal(t('Say it in {language}', { language: t('French') }), 'Dilo en francés');
  assert.equal(t('Not in the dictionary'), 'Not in the dictionary');
  setUiLang('en');
  assert.equal(t('Say it in {language}', { language: 'French' }), 'Say it in French');
  setUiLang('es');
});
