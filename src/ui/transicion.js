// ── Cambio de pantalla animado con la View Transitions API (sin librerías) ──

// Fila de espera: si tocan dos veces rápido, el segundo cambio espera al primero
let cola = Promise.resolve();

// ¿El sistema pidió menos movimiento?
const pidioMenosMovimiento = () =>
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Ejecuta `cambio` (el que modifica el DOM) con una animación de empuje.
 * `volver: true` anima hacia atrás. Sin soporte del navegador o con movimiento
 * reducido, solo ejecuta el cambio. `doc` y `reducir` existen para poder probarla.
 */
export function transicion(cambio, { volver = false, doc = globalThis.document, reducir = pidioMenosMovimiento() } = {}) {
  const sinAnimar = reducir || !doc?.startViewTransition;
  const correr = async () => {
    if (sinAnimar) return cambio();
    // el CSS elige la dirección según este atributo
    doc.documentElement.dataset.nav = volver ? 'atras' : 'adelante';
    const vt = doc.startViewTransition(cambio);
    try {
      // si el cambio falla, el error llega a quien llamó
      await vt.updateCallbackDone;
    } finally {
      // una transición saltada rechaza `finished`: no es un error de la app
      await vt.finished.catch(() => {});
      delete doc.documentElement.dataset.nav;
    }
  };
  const hecha = cola.then(correr);
  // la fila sigue aunque un cambio haya fallado
  cola = hecha.catch(() => {});
  return hecha;
}
