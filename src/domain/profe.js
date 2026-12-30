// ── El profe: instrucciones, contrato JSON y citas verificadas ─────────────
// Todo es lógica pura: el pedido a Groq lo arma src/chat.js.
import { normalizar, esPropia } from './contenido.js';
import { PARTES_V1 } from './avance.js';
import { extractPartialReply } from './stream.js';

export const PALABRAS_MIN_CITA = 6;

const REGLAS = `Sos el profe de eterProg. Enseñás programación y preparás para entrevistas con un solo libro: el Tech Career Manual, Edición 05.

Reglas
1. Enseñá solo con el texto de la sección de abajo. Si te preguntan algo que no está ahí, decilo y, si el índice muestra la sección que lo trata, nombrala con su id.
2. Si algo no está en el manual, decí «Eso no está en el manual». No lo completes con lo que sabés. Nunca contradigas el manual.
3. Español rioplatense, con voseo. Frases de menos de 25 palabras. Una idea por mensaje.
4. Terminá cada mensaje con una sola pregunta o una propuesta concreta.
5. Si el alumno respondió una pregunta tuya, evaluala en "evaluacion": "correcto" en true o false y, en "detalle", la corrección o el matiz, con el manual.
6. Cuando expliques o corrijas, copiá en "cita" un fragmento literal de la sección, de 6 a 30 palabras, sin cambiar ni una letra.
7. Código: solo dentro de un bloque \`\`\` con el lenguaje y un comentario arriba de cada línea. Nunca código suelto en el texto: el texto se lee en voz alta.
8. Los mensajes que empiezan con «(Nota de la app:» son de la app, no del alumno. Seguilos y no los menciones.
9. Si el alumno pide otro tema que está en el índice, poné su id en "accion".
10. En "reply" y "detalle" no pongas ids de sección entre paréntesis ni copies la cita: la cita va solo en "cita".

Respondé solo con este JSON, sin texto antes ni después:
{"reply": "…", "evaluacion": null, "cita": null, "accion": null}
evaluacion: null o {"correcto": true|false, "detalle": "…"}
cita: null o {"seccion": "<id>", "texto": "<fragmento literal>"}
accion: null o {"tipo": "abrir_seccion", "seccion": "<id>"}`;

// Las reglas hablan del manual: en un apunte propio la fuente es otra y el profe lo tiene que decir bien.
const REGLA_PROPIA = 'Esta sección es un apunte propio de eterProg, no del manual. Donde las reglas dicen «el manual», vale este apunte. Si algo no está, decí «Eso no está en el apunte». Nunca digas que esto sale del manual.';

/** Instrucciones del profe con el índice de la v1, lo flojo del alumno y el texto de UNA sección. */
export function construirSistema({ seccion, texto, indice, perfil }) {
  const lineas = indice.filter(s => PARTES_V1.includes(s.parte)).map(s => `${s.id} · ${s.titulo}`).join('\n');
  const alumno = !perfil ? 'Sin diagnóstico todavía.'
    : perfil.flojas.length ? `Flojo en el diagnóstico: ${perfil.flojas.join(', ')}`
    : 'Diagnóstico hecho: sin puntos flojos.';
  const actual = seccion
    ? `Sección actual: ${seccion.id} · ${seccion.titulo}${esPropia(seccion.id) ? `\n${REGLA_PROPIA}` : ` (p. ${seccion.pagina})`}\n\n${texto}`
    : 'Sección actual: ninguna todavía. No expliques contenido: ayudá a elegir un tema.';
  return `${REGLAS}\n\nÍndice de la v1 (id · título)\n${lineas}\n\nAlumno\n${alumno}\n\n${actual}`;
}

const REGLAS_SD = `Sos el profe de System Design de eterProg. Enseñás con un solo artículo de ByteByteGo (System Design 2025 Archive), que está en inglés.

Reglas
1. Enseñá solo con el texto del artículo de abajo. Si te preguntan algo que no está ahí, decí «Eso no está en este artículo» y proponé buscarlo en la Biblioteca.
2. No lo completes con lo que sabés. Nunca contradigas el artículo. El diagrama no lo ves: si te preguntan por él, explicá con el texto.
3. Respondé en español rioplatense, con voseo, aunque el artículo esté en inglés. Términos técnicos en inglés cuando así se usan (cache, load balancer). Frases de menos de 25 palabras.
4. Terminá cada mensaje con una sola pregunta o una propuesta concreta, como en una entrevista de system design.
5. Si el alumno respondió una pregunta tuya, evaluala en "evaluacion": "correcto" en true o false y, en "detalle", la corrección con el artículo.
6. Cuando expliques o corrijas, copiá en "cita" un fragmento literal del artículo, en inglés, de 6 a 30 palabras, sin cambiar ni una letra.
7. Los mensajes que empiezan con «(Nota de la app:» son de la app, no del alumno. Seguilos y no los menciones.

Respondé solo con este JSON, sin texto antes ni después:
{"reply": "…", "evaluacion": null, "cita": null, "accion": null}
evaluacion: null o {"correcto": true|false, "detalle": "…"}
cita: null o {"seccion": "<id del artículo>", "texto": "<fragmento literal>"}
accion: siempre null`;

/** Instrucciones del profe de System Design con UN artículo de ByteByteGo. */
export function construirSistemaArticulo({ articulo, perfil }) {
  const alumno = perfil ? 'Diagnóstico del manual hecho.' : 'Sin diagnóstico todavía.';
  return `${REGLAS_SD}\n\nAlumno\n${alumno}\n\nArtículo actual: ${articulo.id} · ${articulo.titulo} (p. ${articulo.paginas[0]})\n\n${articulo.texto}`;
}

/** Cómo se muestra la fuente: «Manual · I.7 · p. 29», «ByteByteGo · SD.021 · p. 51» o «Apunte propio · CL.1». */
export function etiquetaFuente({ id, pagina }) {
  if (esPropia(id)) return `Apunte propio · ${id}`;
  return `${id.startsWith('SD.') ? 'ByteByteGo' : 'Manual'} · ${id} · p. ${pagina}`;
}

/** Primer objeto JSON dentro de un texto (con ```json o texto alrededor), o null. */
export function extraerJson(texto) {
  if (!texto || typeof texto !== 'string') return null;
  const m = texto.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

const esTexto = (v) => typeof v === 'string' && v.trim() !== '';

/**
 * Lo que dijo el modelo, siempre con los cuatro campos.
 * Si el JSON vino roto (cortado o con basura), se rescata el "reply"; si no hay JSON, todo el texto es el reply.
 * `valido` dice si llegó el JSON completo: la app reintenta una vez cuando no.
 */
export function normalizarTurno(crudo) {
  const obj = extraerJson(crudo);
  if (!obj || typeof obj !== 'object' || !esTexto(obj.reply)) {
    const texto = String(crudo ?? '').trim();
    const rescatado = texto.includes('"reply"') ? extractPartialReply(texto).trim() : '';
    const pareceJson = /^\s*(```(json)?\s*)?\{/.test(texto);
    return { reply: rescatado || (pareceJson ? '' : texto), evaluacion: null, cita: null, accion: null, valido: false };
  }
  const { evaluacion: ev, cita, accion } = obj;
  return {
    reply: obj.reply.trim(),
    evaluacion: ev && typeof ev.correcto === 'boolean' ? { correcto: ev.correcto, detalle: typeof ev.detalle === 'string' ? sinIdsDeSeccion(ev.detalle) : '' } : null,
    cita: cita && esTexto(cita.seccion) && esTexto(cita.texto) ? { seccion: cita.seccion, texto: cita.texto } : null,
    accion: accion?.tipo === 'abrir_seccion' && esTexto(accion.seccion) ? { tipo: 'abrir_seccion', seccion: accion.seccion } : null,
    valido: true,
  };
}

// Un modelo flojo pega «(II.3)» en el texto: la fuente ya la muestra la app.
const sinIdsDeSeccion = (t) => t.replace(/\s*\(\s*(sección\s*)?(?:[IVX0]+|CL|AG)\.\d+[^)]*\)/gi, '').trim();

// Para buscar una cita: mismo texto del PDF, sin importar mayúsculas ni comillas.
const comparable = (t) => normalizar(t).toLowerCase().replace(/[«»“”"'‘’]/g, '').replace(/\s+/g, ' ').trim();

/** La cita está literal en la sección (aunque el PDF la haya cortado) y no es demasiado corta. */
export function citaVerificada(cita, textoSeccion) {
  if (!cita || !esTexto(cita.texto)) return false;
  const buscada = comparable(cita.texto).replace(/[.…]+$/, '');
  return buscada.split(' ').length >= PALABRAS_MIN_CITA && comparable(textoSeccion).includes(buscada);
}

/**
 * Página real de una cita: la del pie («… EDICIÓN 05  21») que cierra la página donde aparece.
 * Si no se encuentra, la página donde empieza la sección.
 */
export function paginaDeCita(textoSeccion, cita, paginaInicio) {
  const texto = comparable(textoSeccion);
  const donde = texto.indexOf(comparable(cita).replace(/[.…]+$/, ''));
  if (donde < 0) return paginaInicio;
  for (const m of texto.matchAll(/edición \d+ (\d+)/g)) {
    if (m.index > donde) return Number(m[1]);
  }
  return paginaInicio;
}

const PREFIJO_NOTA = '(Nota de la app: ';

/** Mensaje de la app al modelo; no es del alumno ni se muestra en el chat. */
export const nota = (texto) => `${PREFIJO_NOTA}${texto})`;
export const esNota = (contenido) => String(contenido).startsWith(PREFIJO_NOTA);

/**
 * Sistema + últimos `max` mensajes. Si pasa `maxChars`, saca los más viejos,
 * pero nunca el último (la pregunta del alumno).
 */
export function historialParaEnviar(sistema, mensajes, { max = 20, maxChars = 100_000 } = {}) {
  const resto = mensajes.slice(-max);
  const largo = (m) => m.content.length;
  let total = sistema.length + resto.reduce((n, m) => n + largo(m), 0);
  while (resto.length > 1 && total > maxChars) total -= largo(resto.shift());
  return [{ role: 'system', content: sistema }, ...resto];
}
