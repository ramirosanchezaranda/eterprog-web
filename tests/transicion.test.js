// Pruebas de transicion(): usa un documento falso, sin navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transicion } from '../src/ui/transicion.js';

// Documento falso con startViewTransition que corre el cambio en una microtarea
function docFalso({ conTransiciones = true } = {}) {
  const doc = { documentElement: { dataset: {} }, llamadas: 0 };
  if (conTransiciones) {
    doc.startViewTransition = (cb) => {
      doc.llamadas++;
      const hecho = Promise.resolve().then(cb);
      return { updateCallbackDone: hecho, finished: hecho };
    };
  }
  return doc;
}

test('sin startViewTransition ejecuta el cambio directo', async () => {
  const doc = docFalso({ conTransiciones: false });
  let veces = 0;
  await transicion(() => { veces++; }, { doc, reducir: false });
  assert.equal(veces, 1);
});

test('con movimiento reducido no llama a startViewTransition', async () => {
  const doc = docFalso();
  let veces = 0;
  await transicion(() => { veces++; }, { doc, reducir: true });
  assert.equal(veces, 1);
  assert.equal(doc.llamadas, 0);
});

test('dos llamadas seguidas ejecutan cada cambio una sola vez y dejan data-nav vacío', async () => {
  const doc = docFalso();
  const vistas = [];
  const a = transicion(() => { vistas.push(doc.documentElement.dataset.nav); }, { doc, reducir: false });
  const b = transicion(() => { vistas.push(doc.documentElement.dataset.nav); }, { doc, reducir: false, volver: true });
  await Promise.all([a, b]);
  assert.deepEqual(vistas, ['adelante', 'atras']);
  assert.equal(doc.llamadas, 2);
  assert.equal(doc.documentElement.dataset.nav, undefined);
});
