// ── Texto del manual: el índice entero y cada sección bajo demanda ───────────
import indice from '../contenido/manual/indice.json';
import { PARTES_V1 } from './domain/avance.js';

/** Datos de cada sección por id: { id, parte, titulo, pagina, archivo }. */
export const DATOS = Object.fromEntries(indice.map(s => [s.id, s]));

/** Solo las secciones de la v1, en el orden del manual. */
export const INDICE_V1 = indice.filter(s => PARTES_V1.includes(s.parte));

// Sin `eager`: cada .txt es su propio archivo y baja solo cuando se usa.
const archivos = import.meta.glob('../contenido/manual/secciones/*.txt', { query: '?raw', import: 'default' });

/** Texto de una sección; rechaza si el id no existe. */
export function textoSeccion(id) {
  const carga = archivos[`../contenido/manual/secciones/${id}.txt`];
  return carga ? carga() : Promise.reject(new Error(`No hay texto para la sección ${id}`));
}
