// ── Interface language (gettext-style) ─────────────────────────────────────
// The English UI text is the key; `es.js` maps it to Spanish. `t()` wraps
// strings in JS, and `applyI18n()` translates the static HTML (text nodes and
// placeholder/title/aria-label attributes) whose text matches a key.
// Tests check that every t('…') literal and every HTML string has an entry.

import ES from './i18n/es.js';

export const UI_LANGUAGES = { es: 'Español', en: 'English' };
const DICTS = { es: ES, en: {} };

let uiLang = 'es';

export function setUiLang(lang) {
  uiLang = DICTS[lang] ? lang : 'es';
  if (typeof document !== 'undefined') document.documentElement.lang = uiLang;
}

export function getUiLang() {
  return uiLang;
}

/** Translate `key` and fill {placeholders} from `vars`. */
export function t(key, vars) {
  let s = DICTS[uiLang][key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

const ATTRS = ['placeholder', 'title', 'aria-label'];

/** Translate static text in `root` (run once after the UI language is known). */
export function applyI18n(root = document.body) {
  if (uiLang === 'en' || !root) return;
  const dict = DICTS[uiLang];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const text = node.nodeValue.trim();
    if (text && dict[text]) node.nodeValue = node.nodeValue.replace(text, dict[text]);
  }
  root.querySelectorAll(ATTRS.map(a => `[${a}]`).join(',')).forEach((el) => {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v && dict[v]) el.setAttribute(a, dict[v]);
    }
  });
}
