// Base del servidor: la web llama a /api en el mismo origen.
export function apiUrl(path) {
  return path;
}

// Clave de Groq que el alumno cargó en Configuración (vacía si no hay). La guarda main.js.
let clave = '';
export function usarClave(nueva) {
  clave = String(nueva ?? '').trim();
}

// Contraseña de acceso de Ramiro (ACCESO_CODIGO en Vercel), cargada en Configuración.
let acceso = '';
export function usarAcceso(nuevo) {
  acceso = String(nuevo ?? '');
}

/** Las cabeceras del pedido, con la clave propia y la contraseña si las hay. */
export function cabeceras(extra = {}) {
  const h = { ...extra };
  if (clave) h['X-Groq-Key'] = clave;
  if (acceso) h['X-Acceso'] = acceso;
  return h;
}
