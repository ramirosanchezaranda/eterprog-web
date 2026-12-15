// ── Aprender: lista de secciones y sesión de estudio (bocetos 2, 3 y 4) ────
import { escapeHtml as esc } from './html.js';
import { validarSeccion } from '../domain/contenido.js';
import { corregir, separarEscrito } from '../domain/ejercicios.js';
import { seccionCompleta, resultadoDeCorrida, NOMBRES_PARTE, PARTES_V1 } from '../domain/avance.js';
import { saveIntento, getIntentos } from '../db.js';
import indice from '../../contenido/manual/indice.json';

const archivos = import.meta.glob('../../contenido/secciones/*.json', { eager: true, import: 'default' });
// Una sección que no valida no se ofrece (el verificador ya la frena antes del commit).
export const CONTENIDOS = Object.fromEntries(
  Object.values(archivos).filter(s => {
    const { ok, errores } = validarSeccion(s, null);
    if (!ok) console.warn(`Sección ${s?.id} salteada:`, errores);
    return ok;
  }).map(s => [s.id, s]),
);
// Tiempo en que un toque después de «Comprobar» se ignora, para que un doble toque no saltee el panel.
const PAUSA_MS = 400;
const DATOS = Object.fromEntries(indice.map(s => [s.id, s]));

const ICONO_ESCUCHAR = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
const ICONO_LIBRO = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/></svg>';

/**
 * `listaRoot`: la pestaña Aprender. `sesionRoot`: la pantalla de estudio.
 * `abrir()` muestra la pantalla de estudio; `onPracticeDay()` se llama al terminar una sección.
 * `alSalir(evento)`: el alumno sale hacia el chat. evento = { tipo: 'volver' | 'preguntar' | 'terminar' | 'progreso',
 * seccion, carta?, resultado? }. Con 'volver' y 'preguntar' la sección queda pausada y `seguir()` la retoma.
 */
export function initEstudio(listaRoot, sesionRoot, { speak, stop = () => {}, onPracticeDay, abrir, alSalir }) {
  let s = null; // estado de la sesión
  let vista = ''; // qué se está mostrando, para mover el foco solo cuando cambia

  async function renderLista() {
    const intentos = await getIntentos();
    const partes = PARTES_V1.map(p => ({ p, secciones: indice.filter(x => x.parte === p && CONTENIDOS[x.id]) }))
      .filter(g => g.secciones.length);
    listaRoot.innerHTML = partes.length ? partes.map(({ p, secciones }) => `
      <div class="estudio-parte">Parte ${p} · ${esc(NOMBRES_PARTE[p])}</div>
      ${secciones.map(x => {
        const c = CONTENIDOS[x.id];
        const hecha = seccionCompleta(c, intentos);
        return `<button type="button" class="estudio-seccion" data-seccion="${esc(x.id)}">
          <span class="estudio-seccion-id">${esc(x.id)}</span>
          <span class="estudio-seccion-titulo">${esc(x.titulo)}</span>
          <span class="estudio-seccion-meta">${hecha ? 'Completa' : `${c.cartas.length} cartas · ${c.ejercicios.length} ejercicios`}</span>
        </button>`;
      }).join('')}`).join('')
      : '<p class="lesson-hint">Todavía no hay secciones cargadas.</p>';
  }

  function empezar(id) {
    s = { seccion: CONTENIDOS[id], fase: 'carta', i: 0, releer: null, elegida: null, huecos: [], modo: 'fichas', escrito: '', resultado: null, corrida: [] };
    abrir();
    render();
  }

  // Retoma la sección que quedó pausada con «Volver al chat»; false si no hay ninguna.
  function seguir() {
    if (!s) return false;
    vista = '';
    abrir();
    render();
    return true;
  }

  // Resultado de lo hecho hasta ahora, contando el primer intento de cada ejercicio.
  const resultadoActual = () => resultadoDeCorrida(s.corrida);

  // Cierra la sección (terminada o abandonada) y avisa al chat con el resultado.
  async function terminar(tipo) {
    const evento = { tipo, seccion: s.seccion.id, resultado: resultadoActual() };
    stop();
    s = null;
    vista = '';
    sesionRoot.innerHTML = '';
    await alSalir(evento);
  }

  // La sección queda como está: el alumno va al chat y vuelve con seguir().
  function pausar(evento) {
    stop();
    alSalir({ seccion: s.seccion.id, ...evento });
  }

  // ── Piezas ──
  const total = () => s.seccion.cartas.length + s.seccion.ejercicios.length;
  const paso = () => (s.fase === 'carta' ? s.i : s.seccion.cartas.length + s.i) + 1;
  const ejercicio = () => s.seccion.ejercicios[s.i];
  const ultimo = () => s.i + 1 === s.seccion.ejercicios.length;
  const cartaPorId = (id) => s.seccion.cartas.find(c => c.id === id);

  function barra() {
    const rotulo = s.fase === 'carta' || s.releer
      ? `Carta ${s.releer ? s.seccion.cartas.indexOf(cartaPorId(s.releer)) + 1 : s.i + 1}/${s.seccion.cartas.length}`
      : `Ejercicio ${s.i + 1}/${s.seccion.ejercicios.length}`;
    return `<div class="estudio-barra">
      <span class="estudio-barra-tema">${esc(s.seccion.titulo)}</span>
      <div class="estudio-barra-pista"><div style="width:${Math.round((paso() / total()) * 100)}%"></div></div>
      <span class="estudio-barra-paso">${rotulo}</span>
    </div>`;
  }

  function vistaCarta(c, { volver }) {
    const d = DATOS[s.seccion.id];
    return `${barra()}
      <article class="estudio-carta">
        <span class="estudio-rotulo">Concepto</span>
        <h2 tabindex="-1">${esc(c.titulo)}</h2>
        <p>${esc(c.texto)}</p>
        ${c.codigo ? `<pre class="estudio-codigo">${esc(c.codigo)}</pre>` : ''}
        ${c.analogia ? `<div class="estudio-analogia"><span class="estudio-rotulo">Analogía</span>${esc(c.analogia)}</div>` : ''}
        <div class="estudio-carta-pie">
          <span class="estudio-fuente">${ICONO_LIBRO}Manual · ${esc(d.id)} · p. ${d.pagina}</span>
          <button type="button" class="estudio-escuchar" data-accion="escuchar">${ICONO_ESCUCHAR}Escuchar</button>
        </div>
      </article>
      <div class="estudio-acciones">
        <button type="button" class="btn-secondary" data-accion="preguntar">Preguntarle al profe</button>
        <button type="button" class="btn-primary" data-accion="${volver ? 'volver' : 'siguiente'}">${volver ? 'Volver al ejercicio' : 'Siguiente'}</button>
      </div>`;
  }

  function textoConHuecos(e) {
    let n = 0;
    // En «Escribir» los huecos se ven recién al comprobar, para no redibujar mientras se tipea.
    const escritos = s.modo === 'escribir' && s.resultado ? separarEscrito(s.escrito) : [];
    return esc(e.texto).replace(/___/g, () => {
      const k = n++;
      const v = s.modo === 'fichas' ? s.huecos[k] : escritos[k];
      const estado = s.resultado ? (s.resultado.correcto ? ' ok' : ' mal') : (v ? ' lleno' : '');
      return `<button type="button" class="estudio-hueco${estado}" data-hueco="${k}" aria-label="Hueco ${k + 1}: ${v ? esc(v) : 'vacío'}">${v ? esc(v) : '&nbsp;'}</button>`;
    });
  }

  function vistaEjercicio(e) {
    const r = s.resultado;
    let cuerpo;
    if (e.tipo === 'opcion') {
      cuerpo = `<span class="estudio-rotulo">Elegí la correcta</span>
        <h2 tabindex="-1">${esc(e.pregunta)}</h2>
        ${e.codigo ? `<pre class="estudio-codigo">${esc(e.codigo)}</pre>` : ''}
        <div class="estudio-opciones">${e.opciones.map((o, k) => {
          let clase = s.elegida === k ? ' elegida' : '';
          if (r && k === e.correcta) clase = ' ok';
          else if (r && k === s.elegida) clase = ' mal';
          return `<button type="button" class="estudio-opcion${clase}" data-opcion="${k}" aria-pressed="${s.elegida === k}">${esc(o)}</button>`;
        }).join('')}</div>`;
    } else {
      const codigo = e.tipo === 'codigo';
      const usadas = s.huecos.filter(Boolean);
      cuerpo = `<span class="estudio-rotulo">${codigo ? 'Completá para obtener el resultado' : 'Completá la frase'}</span>
        <h2 tabindex="-1">${codigo ? esc(e.resultado) : 'Elegí las palabras que faltan.'}</h2>
        ${codigo ? `<pre class="estudio-codigo">${textoConHuecos(e)}</pre>` : `<p class="estudio-frase">${textoConHuecos(e)}</p>`}
        <div class="setup-nav estudio-modos">
          <button type="button" data-modo="fichas" class="${s.modo === 'fichas' ? 'active' : ''}" aria-pressed="${s.modo === 'fichas'}">Fichas</button>
          <button type="button" data-modo="escribir" class="${s.modo === 'escribir' ? 'active' : ''}" aria-pressed="${s.modo === 'escribir'}">Escribir</button>
        </div>
        ${s.modo === 'fichas'
          ? `<div class="estudio-fichas">${e.fichas.map((f, k) => {
              const usada = usadas.filter(u => u === f).length > e.fichas.slice(0, k).filter(x => x === f).length;
              return `<button type="button" class="estudio-ficha${codigo ? ' mono' : ''}" data-ficha="${k}" ${usada || r ? 'disabled' : ''}>${esc(f)}</button>`;
            }).join('')}</div>`
          : `<label class="estudio-escribir-label" for="estudio-escrito">Escribí los ${e.huecos.length} huecos separados por coma</label>
             <input id="estudio-escrito" class="estudio-escrito${codigo ? ' mono' : ''}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(s.escrito)}" ${r ? 'disabled' : ''}>`}`;
    }

    const listo = e.tipo === 'opcion' ? s.elegida !== null
      : s.modo === 'fichas' ? s.huecos.filter(Boolean).length === e.huecos.length : s.escrito.trim() !== '';
    const pie = !r
      ? `<div class="estudio-acciones"><button type="button" class="btn-primary" data-accion="comprobar" ${listo ? '' : 'disabled'}>Comprobar</button></div>`
      : r.correcto
        ? `<div class="estudio-panel ok" tabindex="-1"><strong>¡Bien!</strong><span>${esc(e.explicacion)}</span>
             ${ultimo()
               ? '<button type="button" class="btn-primary" data-accion="progreso">Terminar y ver mi progreso</button>'
               : '<button type="button" class="btn-primary" data-accion="continuar">Continuar</button>'}</div>`
        : `<div class="estudio-panel mal" tabindex="-1"><strong>No exactamente</strong><span>${esc(e.explicacion)}</span>
             <span class="estudio-esperado">Respuesta: ${esc(r.esperado)}</span>
             <div class="estudio-panel-botones">
               <button type="button" class="btn-secondary" data-accion="releer">Releer la carta</button>
               <button type="button" class="btn-primary" data-accion="reintentar">Reintentar</button>
             </div></div>`;
    return `${barra()}<div class="estudio-ejercicio">${cuerpo}</div>${pie}`;
  }

  function render() {
    const nueva = `${s.fase}|${s.i}|${s.releer}|${!!s.resultado}`;
    if (nueva !== vista) stop(); // cambiar de carta o de ejercicio corta la voz
    if (s.releer) sesionRoot.innerHTML = vistaCarta(cartaPorId(s.releer), { volver: true });
    else if (s.fase === 'carta') sesionRoot.innerHTML = vistaCarta(s.seccion.cartas[s.i], { volver: false });
    else sesionRoot.innerHTML = vistaEjercicio(ejercicio());
    // Al cambiar de vista, el foco va al resultado o al título (no en cada ficha).
    if (nueva !== vista) {
      sesionRoot.scrollTop = 0;
      sesionRoot.querySelector('.estudio-panel, h2')?.focus({ preventScroll: true });
    }
    vista = nueva;
  }

  function limpiarRespuesta() {
    Object.assign(s, { elegida: null, huecos: [], escrito: '', resultado: null });
  }

  async function comprobar() {
    const e = ejercicio();
    const respuesta = e.tipo === 'opcion' ? s.elegida
      : s.modo === 'fichas' ? s.huecos : separarEscrito(s.escrito);
    s.resultado = corregir(e, respuesta);
    s.corregidoEn = Date.now();
    s.corrida.push({ ejercicio: e.id, correcto: s.resultado.correcto });
    render();
    await saveIntento({ seccion: s.seccion.id, ejercicio: e.id, correcto: s.resultado.correcto, fecha: new Date().toISOString() });
  }

  async function siguiente() {
    if (s.fase === 'carta' && s.i + 1 < s.seccion.cartas.length) s.i++;
    else if (s.fase === 'carta') Object.assign(s, { fase: 'ejercicio', i: 0 });
    else s.i++; // el último ejercicio sale por «Terminar y ver mi progreso», no por acá
    limpiarRespuesta();
    render();
  }

  // ── Eventos ──
  listaRoot.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-seccion]');
    if (b) empezar(b.dataset.seccion);
  });

  sesionRoot.addEventListener('input', (ev) => {
    if (ev.target.id !== 'estudio-escrito') return;
    const antes = s.escrito.trim() !== '';
    s.escrito = ev.target.value;
    // Solo se vuelve a dibujar si cambia si se puede comprobar, para no perder el foco.
    if (antes !== (s.escrito.trim() !== '')) {
      sesionRoot.querySelector('[data-accion="comprobar"]')?.toggleAttribute('disabled', !s.escrito.trim());
    }
  });

  sesionRoot.addEventListener('click', async (ev) => {
    const t = ev.target.closest('button');
    if (!t || t.disabled || !s) return;
    const e = s.fase === 'ejercicio' ? ejercicio() : null;
    const { accion, opcion, ficha, hueco, modo } = t.dataset;

    if (accion === 'escuchar') {
      const c = s.releer ? cartaPorId(s.releer) : s.seccion.cartas[s.i];
      // Si el WebView no tiene voz, falla en silencio en vez de romper.
      return Promise.resolve().then(() => speak(`${c.titulo}. ${c.texto}`)).catch(() => {});
    }
    if (['continuar', 'reintentar', 'releer'].includes(accion) && Date.now() - s.corregidoEn < PAUSA_MS) return;
    if (accion === 'siguiente' || accion === 'continuar') return siguiente();
    if (accion === 'comprobar') return comprobar();
    if (accion === 'reintentar') { limpiarRespuesta(); return render(); }
    if (accion === 'releer') { s.releer = e.carta; return render(); }
    if (accion === 'volver') { s.releer = null; limpiarRespuesta(); return render(); }
    if (accion === 'preguntar') {
      const c = s.releer ? cartaPorId(s.releer) : s.seccion.cartas[s.i];
      return pausar({ tipo: 'preguntar', carta: { id: c.id, titulo: c.titulo } });
    }
    if (accion === 'progreso') {
      onPracticeDay();
      return terminar('progreso');
    }
    if (s.resultado) return;
    if (opcion !== undefined) s.elegida = Number(opcion);
    else if (modo) s.modo = modo;
    else if (ficha !== undefined) {
      const libre = e.huecos.findIndex((_, k) => !s.huecos[k]);
      if (libre >= 0) s.huecos[libre] = e.fichas[Number(ficha)];
    } else if (hueco !== undefined) s.huecos[Number(hueco)] = undefined;
    render();
  });

  return {
    refresh: renderLista,
    activa: () => !!s,
    abrirSeccion: empezar,
    seguir,
    // Botones del header: «Volver al chat» pausa; «Terminar sesión» cierra con lo hecho hasta ahí.
    volver: () => s && pausar({ tipo: 'volver', resultado: resultadoActual() }),
    terminarSesion: () => s && terminar('terminar'),
  };
}
