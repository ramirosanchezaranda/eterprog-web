// ── Qué muestra la pantalla de Inicio, calculado a partir de los datos ──
import { TEMAS, siguienteSeccion } from './sesion.js';
import { seccionDominada, PARTES_V1 } from './avance.js';
import { computeStreak } from './streak.js';

/**
 * Resumen de Inicio: tarjeta principal, racha, secciones dominadas y los temas con su porcentaje.
 * `fechas` son claves de día (las de getPracticeDates). `perfil` es null la primera vez.
 */
export function resumenInicio({ indice, contenidos, intentos, fechas, perfil }) {
  const v1 = indice.filter(s => PARTES_V1.includes(s.parte));
  const dominadas = v1.filter(s => seccionDominada(s.id, contenidos, intentos)).map(s => s.id);
  const enV1 = new Set(v1.map(s => s.id));
  const flojas = perfil?.flojas ?? [];

  const temas = TEMAS.map(t => {
    const propias = t.secciones.filter(id => enV1.has(id));
    const hechas = propias.filter(id => dominadas.includes(id)).length;
    const porcentaje = propias.length ? Math.round((hechas / propias.length) * 100) : 0;
    return {
      id: t.id,
      nombre: t.nombre,
      porcentaje,
      // un tema completo ya no tiene "siguiente"
      siguiente: porcentaje === 100 ? null : siguienteSeccion(t.id, { dominadas, flojas }),
    };
  });

  return {
    principal: tarjetaPrincipal(temas, flojas, perfil, v1),
    racha: computeStreak(fechas).current,
    dominadas: dominadas.length,
    total: v1.length,
    temas,
  };
}

// La tarjeta naranja: diagnóstico la primera vez; después, el tema con una sección floja o el primero sin terminar
function tarjetaPrincipal(temas, flojas, perfil, v1) {
  if (!perfil) return { tipo: 'diagnostico', seccion: null, titulo: 'Hacé el diagnóstico', porcentaje: 0 };
  const pendientes = temas.filter(t => t.porcentaje < 100);
  const tema = pendientes.find(t => TEMAS.find(x => x.id === t.id).secciones.some(id => flojas.includes(id))) ?? pendientes[0];
  if (!tema) return { tipo: 'seguir', seccion: null, titulo: 'Elegí un tema para repasar', porcentaje: 100 };
  const titulo = v1.find(s => s.id === tema.siguiente)?.titulo ?? tema.nombre;
  return { tipo: 'seguir', seccion: tema.siguiente, titulo: `${tema.siguiente} · ${titulo}`, porcentaje: tema.porcentaje };
}
