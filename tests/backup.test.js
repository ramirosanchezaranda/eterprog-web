import { test } from 'node:test';
import assert from 'node:assert/strict';

import { filtrarIntentos } from '../src/db.js';

const i = (id, ejercicio, fecha, correcto = true) => ({ id, seccion: 'I.7', ejercicio, fecha, correcto });

test('importar intentos: se suman sin pisar los locales ni duplicarse', () => {
  const locales = [i(1, 'I.7-e1', '2026-12-14T10:00:00.000Z'), i(2, 'I.7-e2', '2026-12-14T10:01:00.000Z')];
  const backup = [i(1, 'I.7-e1', '2026-12-14T10:00:00.000Z'), i(2, 'I.7-e3', '2026-12-10T09:00:00.000Z', false)];
  assert.deepEqual(filtrarIntentos(backup, locales), [
    { seccion: 'I.7', ejercicio: 'I.7-e3', fecha: '2026-12-10T09:00:00.000Z', correcto: false },
  ]);
});

test('importar intentos: los incompletos se descartan', () => {
  const rotos = [{ id: 3, seccion: 'I.7', ejercicio: 'I.7-e1', correcto: true }, null, { ejercicio: 'x', fecha: 'y' }];
  assert.deepEqual(filtrarIntentos(rotos, []), []);
});
