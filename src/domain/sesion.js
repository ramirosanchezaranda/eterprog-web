// ── Recorrido del alumno con el profe: diagnóstico, temas y sección siguiente ──
// Lógica pura: el estado vive en memoria y el perfil se guarda en `settings`.
import { PARTES_V1 } from './avance.js';
import { toDateKey } from './streak.js';

export const DIAGNOSTICO = ['I.2', 'I.4', 'I.9', 'I.15', 'II.3'];
export const RESPUESTAS_PARA_DIA = 5;

const rango = (parte, desde, hasta) => Array.from({ length: hasta - desde + 1 }, (_, k) => `${parte}.${desde + k}`);

// Orden del boceto 1.
export const TEMAS = [
  { id: 'react', nombre: 'React', secciones: rango('I', 7, 8) },
  { id: 'python', nombre: 'Python', secciones: rango('I', 9, 11) },
  { id: 'soporte', nombre: 'Soporte IT', secciones: rango('II', 1, 17) },
  { id: 'logica', nombre: 'Lógica', secciones: rango('I', 1, 5) },
  { id: 'negocio', nombre: 'Problemas de negocio', secciones: rango('III', 1, 10) },
  { id: 'entrevista', nombre: 'Entrevista', secciones: rango('VIII', 1, 10) },
];

export function estadoInicial(perfil) {
  return perfil
    ? { modo: 'tema', paso: DIAGNOSTICO.length, seccion: null, tema: null, resultados: perfil.resultados }
    : { modo: 'diagnostico', paso: 0, seccion: DIAGNOSTICO[0], tema: null, resultados: [] };
}

/** Anota si la respuesta fue correcta; en la quinta del diagnóstico cierra y devuelve el perfil. */
export function alEvaluar(estado, correcto, ahora = new Date()) {
  if (estado.modo !== 'diagnostico') return { estado, perfil: null };
  const resultados = [...estado.resultados, { seccion: DIAGNOSTICO[estado.paso], correcto }];
  const paso = estado.paso + 1;
  if (paso < DIAGNOSTICO.length) {
    return { estado: { ...estado, paso, seccion: DIAGNOSTICO[paso], resultados }, perfil: null };
  }
  const flojas = resultados.filter(r => !r.correcto).map(r => r.seccion);
  return {
    estado: { modo: 'tema', paso, seccion: null, tema: null, resultados },
    perfil: { fecha: ahora.toISOString(), resultados, flojas },
  };
}

/** Lo flojo del tema primero; si no, la primera sin dominar; si todo está dominado, vuelve a la primera. */
export function siguienteSeccion(temaId, { dominadas, flojas }) {
  const tema = TEMAS.find(t => t.id === temaId);
  if (!tema) return null;
  return tema.secciones.find(id => flojas.includes(id))
    ?? tema.secciones.find(id => !dominadas.includes(id))
    ?? tema.secciones[0];
}

export function alElegirTema(estado, temaId, ctx) {
  const seccion = siguienteSeccion(temaId, ctx);
  return seccion ? { ...estado, modo: 'estudio', seccion, tema: temaId } : estado;
}

/** Abre una sección que pidió el modelo o el alumno; null si no es de la v1 (la app la ignora). */
export function alAbrirSeccion(estado, id, indice) {
  const s = indice.find(x => x.id === id);
  return s && PARTES_V1.includes(s.parte) ? { ...estado, modo: 'estudio', seccion: id } : null;
}

const titulo = (datos, id) => `${id} · ${datos[id]?.titulo ?? ''}`;

/** Mensaje de la app que arranca (o retoma) la charla, según el estado. */
export function notaDeArranque(estado, { datos, contenidos, perfil }) {
  if (estado.modo === 'diagnostico') {
    const saludo = estado.paso === 0 ? 'Saludá en una frase y contá que son 5 preguntas cortas para ver por dónde empezar. ' : '';
    return `Diagnóstico, pregunta ${estado.paso + 1} de ${DIAGNOSTICO.length}, sobre ${titulo(datos, estado.seccion)}. ${saludo}Hacé una sola pregunta básica de esta sección y esperá la respuesta.`;
  }
  if (estado.modo === 'tema') {
    const flojas = perfil?.flojas?.length ? ` En el diagnóstico quedaron flojas: ${perfil.flojas.join(', ')}.` : '';
    return `El alumno volvió. Saludalo en una frase y preguntale qué quiere aprender hoy.${flojas}`;
  }
  const tema = TEMAS.find(t => t.id === estado.tema);
  const c = contenidos[estado.seccion];
  return `Pasamos a ${titulo(datos, estado.seccion)}.${tema ? ` Tema: ${tema.nombre}.` : ''} Presentá la sección en dos o tres frases y hacé una pregunta para ver qué sabe.`
    + (c ? ` Esta sección tiene ${c.cartas.length} cartas y ${c.ejercicios.length} ejercicios listos en la app: ofrecé abrirlos.` : '');
}

export function notaFinDiagnostico(perfil, datos) {
  const lineas = perfil.resultados.map(r => `${titulo(datos, r.seccion)}: ${r.correcto ? 'bien' : 'flojo'}`).join('\n');
  return `Terminó el diagnóstico.\n${lineas}\nDecile en dos frases qué tiene firme y qué está flojo, y preguntale qué quiere aprender. Todavía no expliques contenido.`;
}

/** Mensaje de la app cuando el alumno vuelve de las cartas y ejercicios. */
export function notaDeEstudio(id, { bien, total, fallados }, contenidos) {
  const ejercicios = contenidos[id]?.ejercicios ?? [];
  const costaron = fallados.map(f => { const e = ejercicios.find(x => x.id === f); return e?.pregunta ?? e?.texto ?? f; });
  return `Volvió de las cartas y ejercicios de ${id}: ${bien} de ${total} bien al primer intento.`
    + (costaron.length ? ` Le costaron: ${costaron.join('; ')}.` : '')
    + ' Comentá el resultado en una frase y proponé el paso siguiente.';
}

/** Respuestas al profe (intentos `<id>-profe`) que dio hoy; 5 hacen un día de práctica. */
export function respuestasAlProfeHoy(intentos, hoy = new Date()) {
  const hoyKey = toDateKey(hoy);
  return intentos.filter(i => i.ejercicio.endsWith('-profe') && toDateKey(new Date(i.fecha)) === hoyKey).length;
}

/** Si el profe no responde: las cartas de la sección si las hay, o avisar que todavía no tiene. */
export function caminoSinProfe(seccionId, contenidos) {
  if (!seccionId) return { tipo: 'nada', seccion: null };
  return { tipo: contenidos[seccionId]?.cartas?.length ? 'cartas' : 'sin-cartas', seccion: seccionId };
}
