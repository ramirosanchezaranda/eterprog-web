import { test } from 'node:test';
import assert from 'node:assert/strict';

import { apiUrl } from '../src/api.js';

test('apiUrl sin base devuelve la ruta relativa', () => {
  assert.equal(apiUrl('/api/chat'), '/api/chat');
});
