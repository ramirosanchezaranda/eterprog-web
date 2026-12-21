// ── Diagnóstico: preguntas fijas del manual, corrección con el modelo y red de seguridad ──
// Las preguntas, las respuestas y las citas están en contenido/diagnostico.json (sacadas del manual).
// El modelo solo dice si la respuesta del alumno coincide con la del manual; si falla, corrige la app.
import { normalizar } from './contenido.js';
import { extraerJson } from './profe.js';

/** Texto para comparar: minúsculas, sin tildes y con los números juntos (1.500.500 → 1500500). */
export function paraComparar(texto) {
  return String(texto ?? '')
    .normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/(\d)[.,\s](?=\d{3}\b)/g, '$1');
}

// Una clave sin barras invertidas es el comienzo de una palabra («sum» encuentra «suma»); con barras, es una regex.
function regexDeClave(clave) {
  if (clave.includes('\\')) return new RegExp(clave, 'i');
  const escapada = paraComparar(clave).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\d])${escapada}`, 'iu');
}

/** Corrección sin modelo: cada grupo de claves tiene que aparecer al menos una vez en la respuesta. */
export function corregirLocal(pregunta, respuesta) {
  const dicho = paraComparar(respuesta);
  return pregunta.claves.every(grupo => grupo.some(c => regexDeClave(c).test(dicho)));
}

/** Cuántos grupos de claves aparecen en la respuesta (para frenar a un modelo que aprueba cualquier cosa). */
export function gruposPresentes(pregunta, respuesta) {
  const dicho = paraComparar(respuesta);
  return pregunta.claves.filter(grupo => grupo.some(c => regexDeClave(c).test(dicho))).length;
}

/** Revisa el banco: una pregunta por sección del diagnóstico y cada cita literal en su sección. Devuelve errores. */
export function validarBanco(banco, secciones, textos) {
  const errores = [];
  for (const id of secciones) {
    const q = banco.find(x => x.seccion === id);
    if (!q) { errores.push(`${id}: falta la pregunta.`); continue; }
    for (const campo of ['tema', 'pregunta', 'respuesta', 'cita']) {
      if (typeof q[campo] !== 'string' || !q[campo].trim()) errores.push(`${id}: falta «${campo}».`);
    }
    if (!Array.isArray(q.claves) || !q.claves.length || !q.claves.every(g => Array.isArray(g) && g.length)) {
      errores.push(`${id}: faltan las claves.`);
    } else {
      try { q.claves.flat().forEach(regexDeClave); } catch (err) { errores.push(`${id}: clave inválida (${err.message}).`); }
    }
    if (q.cita && !normalizar(textos[id] ?? '').includes(normalizar(q.cita))) errores.push(`${id}: la cita no está en el manual.`);
  }
  return errores;
}

const INSTRUCCIONES = `Sos el corrector de eterProg. Comparás la respuesta de un alumno con la respuesta del manual (Tech Career Manual).
Reglas
1. "correcto" es true si la respuesta del alumno dice lo mismo que la del manual en lo esencial, aunque use otras palabras o le falte un detalle menor.
2. "correcto" es false si está vacía, si dice «no sé», si se equivoca o si responde otra cosa.
3. "detalle": una o dos frases cortas en español rioplatense, con voseo, para el alumno. Usá solo lo que dice la respuesta del manual. Sin código, sin comillas, sin citar secciones.
Respondé solo este JSON, sin texto antes ni después:
{"correcto": true, "detalle": "…"}`;

/** Mensajes para que el modelo corrija una respuesta del diagnóstico. */
export function mensajesCorreccion(pregunta, respuesta) {
  return [
    { role: 'system', content: INSTRUCCIONES },
    {
      role: 'user',
      content: `Pregunta: ${pregunta.pregunta}\nRespuesta del manual: ${pregunta.respuesta}\nFragmento del manual: ${pregunta.cita}\nRespuesta del alumno: ${String(respuesta).slice(0, 1500)}`,
    },
  ];
}

const MAX_DETALLE = 320;

/** Lo que el modelo devolvió, si cumple el contrato; si no, null. */
export function leerCorreccion(crudo) {
  const obj = extraerJson(crudo);
  if (!obj || typeof obj.correcto !== 'boolean' || typeof obj.detalle !== 'string') return null;
  const detalle = limpiarDetalle(obj.detalle);
  if (!detalle || detalle.length > MAX_DETALLE) return null;
  return { correcto: obj.correcto, detalle };
}

/** Saca lo que un modelo flojo mete en el detalle: código, citas de sección como (II.3) y comillas sueltas. */
export function limpiarDetalle(texto) {
  return String(texto ?? '')
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/\s*\(\s*(sección\s*)?[IVX0]+\.\d+[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();
}

/**
 * Corrige una respuesta del diagnóstico. `pedirModelo(mensajes)` devuelve el texto del modelo o lanza.
 * Prueba dos veces con el modelo; si no cumple el contrato o no hay red, corrige con las claves.
 * Si el modelo dice que está mal pero la respuesta tiene todas las claves, cuenta como bien.
 * Si el modelo aprueba una respuesta que no toca ninguna idea del manual, cuenta como mal.
 */
export async function corregir(pregunta, respuesta, pedirModelo) {
  const local = corregirLocal(pregunta, respuesta);
  const mensajes = mensajesCorreccion(pregunta, respuesta);
  let modelo = null;
  for (let intento = 0; intento < 2 && !modelo; intento++) {
    let crudo;
    try {
      crudo = await pedirModelo(mensajes);
    } catch {
      break; // sin red o sin clave: no tiene sentido reintentar
    }
    modelo = leerCorreccion(crudo);
    // En el reintento el modelo ve lo que mandó y el pedido de volver al formato.
    if (!modelo) mensajes.push({ role: 'assistant', content: String(crudo ?? '').slice(0, 1500) }, { role: 'user', content: 'Eso no cumple el formato. Respondé solo el JSON {"correcto": true o false, "detalle": "…"}.' });
  }
  const aprobacionVacia = modelo?.correcto && gruposPresentes(pregunta, respuesta) === 0;
  if (modelo && !aprobacionVacia && (modelo.correcto || !local)) return { ...modelo, por: 'modelo' };
  return {
    correcto: local,
    detalle: local ? 'Bien, eso es lo que dice el manual.' : 'No es lo que dice el manual.',
    por: 'app',
  };
}

/** Resumen del final, armado con los resultados reales (no lo escribe el modelo). */
export function resumenDiagnostico(resultados, banco) {
  const tema = (id) => banco.find(q => q.seccion === id)?.tema ?? id;
  const lista = (ids) => ids.length < 2 ? ids.join('')
    : `${ids.slice(0, -1).join(', ')} y ${ids.at(-1)}`;
  const bien = resultados.filter(r => r.correcto).map(r => tema(r.seccion));
  const flojo = resultados.filter(r => !r.correcto).map(r => tema(r.seccion));
  if (!flojo.length) return `Respondiste bien las ${resultados.length}: ${lista(bien)}. ¿Qué tema querés aprender primero?`;
  if (!bien.length) return `Conviene arrancar desde la base: ${lista(flojo)}. ¿Qué tema querés reforzar primero?`;
  return `Tenés firme ${lista(bien)}. Para reforzar: ${lista(flojo)}. ¿Qué tema querés reforzar primero?`;
}
