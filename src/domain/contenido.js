// ── Contenido de una sección del manual: formato y validación ──────────────
// El formato está en .claude/skills/contenido-seccion/SKILL.md.

/** Las secciones CL.* y AG.* son apuntes propios de eterProg: no salen del manual. */
export const esPropia = (id) => /^(CL|AG)\./.test(String(id));

/** Dónde está el texto de una sección, dentro de `contenido/`. */
export const rutaDeTexto = (id) => (esPropia(id) ? `propio/${id}.txt` : `manual/secciones/${id}.txt`);

const HUECO = '___';
const COMENTARIO = /^(\/\/|#|--|\/\*|\*|<!--|\{\/\*)/;

/** Texto del PDF a una sola línea: une palabras cortadas con guion y colapsa espacios. */
export function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFC')
    .replace(/(\p{L})-[ \t]*\r?\n\s*(\p{L})/gu, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Líneas de código que no tienen un comentario justo arriba (regla de eterProg). */
export function comentarioPorLinea(codigo) {
  const sinComentario = [];
  let anteriorEsComentario = false;
  for (const linea of String(codigo ?? '').split('\n')) {
    const t = linea.trim();
    if (!t) continue;
    if (COMENTARIO.test(t)) {
      anteriorEsComentario = true;
      continue;
    }
    if (!anteriorEsComentario) sinComentario.push(t);
    anteriorEsComentario = false;
  }
  return sinComentario;
}

const texto = (v) => typeof v === 'string' && v.trim() !== '';
const contarHuecos = (s) => String(s).split(HUECO).length - 1;

/**
 * Revisa una sección. Nunca lanza: devuelve la lista de errores.
 * Con `textoManual` en null no revisa las citas (así la valida la app).
 */
export function validarSeccion(seccion, textoManual) {
  const errores = [];
  try {
    if (!seccion || typeof seccion !== 'object') return { ok: false, errores: ['La sección no es un objeto.'] };
    if (!texto(seccion.id)) errores.push('Falta el id de la sección.');
    if (!texto(seccion.titulo)) errores.push('Falta el título de la sección.');

    const cartas = Array.isArray(seccion.cartas) ? seccion.cartas : [];
    const ejercicios = Array.isArray(seccion.ejercicios) ? seccion.ejercicios : [];
    if (!cartas.length) errores.push('La sección necesita al menos una carta.');
    if (!ejercicios.length) errores.push('La sección necesita ejercicios.');

    const sinComentario = (nombre, codigo) => {
      for (const l of comentarioPorLinea(codigo)) errores.push(`${nombre}: línea sin comentario arriba: «${l}»`);
    };

    // Ids únicos y con el prefijo de la sección: el avance se guarda por id de ejercicio.
    const vistos = new Set();
    for (const item of [...cartas, ...ejercicios]) {
      if (!texto(item?.id)) continue;
      if (vistos.has(item.id)) errores.push(`${item.id}: id repetido.`);
      if (texto(seccion.id) && !item.id.startsWith(`${seccion.id}-`)) errores.push(`${item.id}: el id tiene que empezar con «${seccion.id}-».`);
      vistos.add(item.id);
    }

    const idsCartas = new Set();
    cartas.forEach((c, i) => {
      const nombre = c?.id || `carta ${i + 1}`;
      if (!c || typeof c !== 'object') return errores.push(`${nombre}: no es un objeto.`);
      for (const campo of ['id', 'titulo', 'texto', 'cita']) {
        if (!texto(c[campo])) errores.push(`${nombre}: falta «${campo}».`);
      }
      if (texto(c.codigo)) sinComentario(nombre, c.codigo);
      idsCartas.add(c.id);
    });

    const tipos = { opcion: 0, frase: 0, codigo: 0 };
    ejercicios.forEach((e, i) => {
      const nombre = e?.id || `ejercicio ${i + 1}`;
      if (!e || typeof e !== 'object') return errores.push(`${nombre}: no es un objeto.`);
      if (!Object.hasOwn(tipos, e.tipo)) return errores.push(`${nombre}: tipo «${e.tipo}» desconocido.`);
      tipos[e.tipo]++;
      for (const campo of ['id', 'explicacion', 'cita']) {
        if (!texto(e[campo])) errores.push(`${nombre}: falta «${campo}».`);
      }
      if (!idsCartas.has(e.carta)) errores.push(`${nombre}: la carta «${e.carta}» no existe.`);

      if (e.tipo === 'opcion') {
        if (!texto(e.pregunta)) errores.push(`${nombre}: falta «pregunta».`);
        const ok = Array.isArray(e.opciones) && e.opciones.length >= 3 && e.opciones.length <= 4 && e.opciones.every(texto);
        if (!ok) errores.push(`${nombre}: necesita 3 o 4 opciones.`);
        else if (!Number.isInteger(e.correcta) || e.correcta < 0 || e.correcta >= e.opciones.length) {
          errores.push(`${nombre}: «correcta» no apunta a una opción.`);
        }
        if (texto(e.codigo)) sinComentario(nombre, e.codigo);
        return;
      }

      // frase y codigo: huecos ___ que se llenan en orden con fichas
      if (!texto(e.texto)) return errores.push(`${nombre}: falta «texto».`);
      const huecos = Array.isArray(e.huecos) ? e.huecos : [];
      if (!huecos.length || !huecos.every(texto)) errores.push(`${nombre}: faltan los huecos.`);
      if (contarHuecos(e.texto) !== huecos.length) {
        errores.push(`${nombre}: el texto tiene ${contarHuecos(e.texto)} huecos y «huecos» tiene ${huecos.length}.`);
      }
      const fichas = Array.isArray(e.fichas) ? e.fichas : [];
      const cuantas = (lista, v) => lista.filter(x => x === v).length;
      for (const h of new Set(huecos)) {
        // Cada ficha se usa una vez: un valor repetido en los huecos tiene que estar repetido en las fichas.
        if (cuantas(fichas, h) < cuantas(huecos, h)) errores.push(`${nombre}: el hueco «${h}» no está en las fichas (o falta repetirlo).`);
        // En el modo Escribir los huecos se separan por coma.
        if (String(h).includes(',')) errores.push(`${nombre}: el hueco «${h}» no puede tener coma.`);
      }
      if (e.tipo === 'codigo') {
        if (!texto(e.resultado)) errores.push(`${nombre}: falta «resultado».`);
        sinComentario(nombre, e.texto);
        const enComentario = e.texto.split('\n').some(l => COMENTARIO.test(l.trim()) && l.includes(HUECO));
        if (!enComentario) errores.push(`${nombre}: al menos un hueco tiene que estar en un comentario.`);
      }
    });
    if (ejercicios.length && !tipos.opcion) errores.push('Falta un ejercicio de tipo «opcion».');
    if (ejercicios.length && !tipos.frase) errores.push('Falta un ejercicio de tipo «frase».');

    if (textoManual != null) {
      const manual = normalizar(textoManual);
      for (const item of [...cartas, ...ejercicios]) {
        if (texto(item?.cita) && !manual.includes(normalizar(item.cita))) {
          errores.push(`${item.id}: la cita no está en el texto de la sección: «${item.cita.slice(0, 60)}»`);
        }
      }
    }
  } catch (err) {
    errores.push(`Error inesperado al validar: ${err?.message || err}`);
  }
  return { ok: errores.length === 0, errores };
}
