// Pruebas del CSS: los tokens de movimiento y el respeto a prefers-reduced-motion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Lee el CSS tal cual está en el repo
const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

test('incluye el bloque de movimiento reducido', () => {
  // el bloque tiene que cubrir también la clase de toque
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.presionable/);
});

test('define los tokens de movimiento', () => {
  for (const token of ['--ease-ios', '--resorte', '--shadow-xl']) {
    assert.ok(css.includes(`${token}:`), `falta ${token}`);
  }
});

test('el vidrio tiene respaldo sólido sin blur y con transparencia reducida', () => {
  assert.match(css, /\.vidrio\s*\{[^}]*backdrop-filter/);
  assert.match(css, /@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)/);
  assert.match(css, /@media \(prefers-reduced-transparency: reduce\)/);
});
