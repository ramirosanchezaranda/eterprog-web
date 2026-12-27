// ── Texto de las secciones (manual y apuntes propios): el índice y cada texto bajo demanda ──
import indiceManual from '../contenido/manual/indice.json';
import indicePropio from '../contenido/propio/indice.json';
import { rutaDeTexto } from './domain/contenido.js';
import { PARTES_V1 } from './domain/avance.js';

/** Todas las secciones: las del manual y después los apuntes propios (sin página). */
export const INDICE = [...indiceManual, ...indicePropio];

/** Datos de cada sección por id: { id, parte, titulo, pagina, archivo }. */
export const DATOS = Object.fromEntries(INDICE.map(s => [s.id, s]));

/** Solo las secciones de la v1, en el orden del manual. */
export const INDICE_V1 = INDICE.filter(s => PARTES_V1.includes(s.parte));

// Sin `eager`: cada .txt es su propio archivo y baja solo cuando se usa.
const archivos = import.meta.glob(['../contenido/manual/secciones/*.txt', '../contenido/propio/*.txt'], { query: '?raw', import: 'default' });

/** Texto de una sección; rechaza si el id no existe. */
export function textoSeccion(id) {
  const carga = archivos[`../contenido/${rutaDeTexto(id)}`];
  return carga ? carga() : Promise.reject(new Error(`No hay texto para la sección ${id}`));
}
