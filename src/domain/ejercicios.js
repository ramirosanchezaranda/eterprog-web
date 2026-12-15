// ── Corrección de ejercicios, sin IA ────────────────────────────────────────

// En «frase» no importan mayúsculas, tildes ni espacios; en «codigo», sí las mayúsculas.
const suave = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const exacto = (s) => String(s ?? '').trim();

/**
 * `respuesta`: índice de la opción para «opcion»; un valor por hueco para «frase» y «codigo».
 * `esperado`: lo que había que responder, para mostrarlo en el panel.
 */
export function corregir(ejercicio, respuesta) {
  if (ejercicio.tipo === 'opcion') {
    return { correcto: respuesta === ejercicio.correcta, esperado: ejercicio.opciones[ejercicio.correcta] };
  }
  const igual = ejercicio.tipo === 'frase' ? suave : exacto;
  const dadas = Array.isArray(respuesta) ? respuesta : [];
  const correcto = dadas.length === ejercicio.huecos.length
    && ejercicio.huecos.every((h, i) => igual(h) === igual(dadas[i]));
  return { correcto, esperado: ejercicio.huecos.join(' · ') };
}

/** Modo «Escribir»: los huecos separados por coma. */
export function separarEscrito(texto) {
  return String(texto ?? '').split(',').map(s => s.trim());
}
