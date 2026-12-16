// Base del servidor: la web llama a /api en el mismo origen.
export function apiUrl(path) {
  return path;
}

// Clave de Groq que el alumno cargó en Configuración (vacía si no hay). La guarda main.js.
let clave = '';
export function usarClave(nueva) {
  clave = String(nueva ?? '').trim();
}

/** Las cabeceras del pedido, con la clave propia si hay una. */
export function cabeceras(extra = {}) {
  return clave ? { ...extra, 'X-Groq-Key': clave } : extra;
}
