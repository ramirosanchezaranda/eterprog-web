// ── Avance del estudio: por parte, aciertos y temas para reforzar ──────────
// Un intento es { seccion, ejercicio, correcto, fecha } (fecha en ISO).

export const PARTES_V1 = ['I', 'II', 'III', 'VIII'];

export const NOMBRES_PARTE = {
  I: 'Fundamentos de programación',
  II: 'Soporte técnico, ITSM y Jira',
  III: 'Análisis y soporte funcional',
  VIII: 'Carrera',
};

/** Último intento de cada ejercicio, en orden de fecha. */
function ultimos(intentos) {
  const porEjercicio = new Map();
  for (const i of [...intentos].sort((a, b) => a.fecha.localeCompare(b.fecha))) porEjercicio.set(i.ejercicio, i);
  return porEjercicio;
}

/** Completa: cada ejercicio tiene al menos un intento correcto. */
export function seccionCompleta(seccion, intentos) {
  const bien = new Set(intentos.filter(i => i.correcto).map(i => i.ejercicio));
  return seccion.ejercicios.length > 0 && seccion.ejercicios.every(e => bien.has(e.id));
}

/** El total sale del índice del manual, así las secciones sin contenido también cuentan. */
export function avancePorParte(indice, contenidos, intentos, partes = PARTES_V1) {
  return partes.map(parte => {
    const ids = indice.filter(s => s.parte === parte).map(s => s.id);
    const completadas = ids.filter(id => contenidos[id] && seccionCompleta(contenidos[id], intentos)).length;
    return {
      parte,
      nombre: NOMBRES_PARTE[parte] ?? parte,
      total: ids.length,
      completadas,
      porcentaje: ids.length ? Math.round((completadas / ids.length) * 100) : 0,
    };
  });
}

/** Porcentaje entero de intentos correctos en los últimos `dias`; null si no hubo. */
export function aciertos(intentos, hoy = new Date(), dias = 7) {
  const desde = hoy.getTime() - dias * 864e5;
  const recientes = intentos.filter(i => new Date(i.fecha).getTime() >= desde);
  if (!recientes.length) return null;
  return Math.round((recientes.filter(i => i.correcto).length / recientes.length) * 100);
}

/** Ejercicios cuyo último intento salió mal, con el título de su carta. */
export function paraReforzar(contenidos, intentos) {
  const out = [];
  for (const [ejercicio, i] of ultimos(intentos)) {
    if (i.correcto) continue;
    const seccion = contenidos[i.seccion];
    const e = seccion?.ejercicios.find(x => x.id === ejercicio);
    if (!e) continue;
    const carta = seccion.cartas.find(c => c.id === e.carta);
    out.push({ seccion: i.seccion, ejercicio, titulo: carta?.titulo ?? seccion.titulo });
  }
  return out;
}
