// ── Sesión con el profe: se abre desde Inicio, anclada al diagnóstico, a un tema o a una sección ──
// El flujo (qué pregunta sigue, qué sección toca) lo decide domain/sesion.js; acá solo hay entrada y salida.
import { escapeHtml as esc, textoAHtml } from './html.js';
import { CONTENIDOS, ICONO_ESCUCHAR, ICONO_LIBRO } from './estudio.js';
import { enviar, pedirJson, mensajeDeError } from '../chat.js';
import { DATOS, INDICE_V1, textoSeccion } from '../manual.js';
import { construirSistema, construirSistemaArticulo, etiquetaFuente, normalizarTurno, citaVerificada, paginaDeCita, nota, historialParaEnviar } from '../domain/profe.js';
import {
  DIAGNOSTICO, RESPUESTAS_PARA_DIA, estadoInicial, alEvaluar, alElegirTema, alAbrirSeccion,
  notaDeArranque, notaDeEstudio, respuestasAlProfeHoy, caminoSinProfe,
} from '../domain/sesion.js';
import { esPropia } from '../domain/contenido.js';
import { corregir, resumenDiagnostico } from '../domain/diagnostico.js';
import BANCO from '../../contenido/diagnostico.json';
import { seccionDominada } from '../domain/avance.js';
import { getIntentos, saveIntento, getSetting, setSetting } from '../db.js';
import { initAudio, startRecording, stopRecording, releaseAudio, transcribe } from '../audio.js';

// El dictado corta solo a los 60 segundos.
const SALUDO_DIAGNOSTICO = 'Son 5 preguntas cortas del manual para ver por dónde empezar. Respondé con tus palabras.';

/** Lo que dice la voz de un mensaje del profe: la corrección completa, no solo el texto de arriba. */
function textoParaLeer(it) {
  const ev = it.evaluacion ? `${it.evaluacion.correcto ? 'Correcto.' : 'No exactamente.'} ` : '';
  return [ev + (it.reply ?? ''), it.evaluacion?.detalle].filter(Boolean).join(' ');
}

const MAX_DICTADO_MS = 60_000;

const ICONOS_ENTRADA = {
  hablar: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><path d="M12 18v4"/></svg>',
  enviar: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>',
};

/**
 * `root`: el contenedor del chat. `estudio`: { abrirSeccion, seguir, activa }.
 * `voz`: { hablar(texto), callar(), activa() } (activa: el profe lee en voz alta cada respuesta). `alDiaDePractica()` se llama al llegar a 5 respuestas al profe en el día.
 * `irAProgreso()` abre la pestaña Progreso. `alInicio()` vuelve a Inicio, donde están los temas.
 */
export function initChat(root, { estudio, voz, alDiaDePractica, irAProgreso, alInicio }) {
  root.innerHTML = `
    <div class="chat-diag hidden" id="chat-diag"></div>
    <div class="chat-mensajes" id="chat-mensajes" aria-live="polite"></div>
    <form class="chat-entrada vidrio" id="chat-entrada">
      <button type="button" class="chat-hablar" data-accion="hablar" aria-label="Hablar">${ICONOS_ENTRADA.hablar}</button>
      <input id="chat-texto" aria-label="Tu respuesta" placeholder="Escribí tu respuesta…" autocomplete="off">
      <button type="submit" class="chat-enviar" aria-label="Enviar">${ICONOS_ENTRADA.enviar}</button>
    </form>`;
  const diag = root.querySelector('#chat-diag');
  const mensajes = root.querySelector('#chat-mensajes');
  const entrada = root.querySelector('#chat-entrada');
  const campo = root.querySelector('#chat-texto');

  let estado = null; // dónde está el alumno (domain/sesion.js)
  let perfil = null; // resultado del diagnóstico
  let ultima = null; // última sección abierta
  let seccion = null; // { id, titulo, pagina } de la sección que el profe tiene delante
  let articulo = null; // artículo de ByteByteGo si la sesión es de System Design
  let texto = ''; // texto del manual de esa sección
  let historial = []; // lo que ve el modelo: solo mensajes, sin sistema
  let items = []; // lo que ve el alumno
  let ocupado = false;
  let sesionId = 0; // cambia al abrir otra sesión: lo que llegue de la anterior se descarta
  let diagTerminado = false; // el resumen del diagnóstico sigue en pantalla
  let diaAvisado = false;
  let grabando = false; // el micrófono está escuchando
  let transcribiendo = false;
  let corteDictado = null;
  let microBloqueado = false; // sin permiso o sin micrófono

  const ctx = () => ({ datos: DATOS, contenidos: CONTENIDOS, perfil });
  const sistema = () => articulo
    ? construirSistemaArticulo({ articulo, perfil })
    : construirSistema({ seccion, texto, indice: INDICE_V1, perfil });
  const sinAvisos = () => { items = items.filter(i => i.tipo !== 'aviso'); };

  // ── Pantalla ──
  function filaDiagnostico() {
    const k = diagTerminado ? DIAGNOSTICO.length : estado?.modo === 'diagnostico' ? estado.paso + 1 : 0;
    diag.classList.toggle('hidden', !k);
    if (k) {
      diag.innerHTML = `<span>Diagnóstico</span>
        <div class="chat-diag-pista"><div style="width:${Math.round((k / DIAGNOSTICO.length) * 100)}%"></div></div>
        <span class="chat-diag-paso">${k}/${DIAGNOSTICO.length}</span>`;
    }
  }

  const botonChip = (accion, datos, etiqueta, clase = '') =>
    `<button type="button" class="chat-chip${clase}" data-accion="${accion}" ${datos}>${etiqueta}</button>`;

  function lineaDeFuente(it, i) {
    if (it.fuente) {
      return `<button type="button" class="chat-fuente" data-accion="cita" data-i="${i}" aria-expanded="${!!it.citaAbierta}">${ICONO_LIBRO}${esc(etiquetaFuente(it.fuente))}</button>
        ${it.citaAbierta ? `<blockquote class="chat-cita">«${esc(it.fuente.cita)}»</blockquote>` : ''}`;
    }
    return it.sinCita ? `<span class="chat-fuente sin">${ICONO_LIBRO}Sin cita ${String(it.seccionId).startsWith('SD.') ? 'del artículo' : esPropia(it.seccionId) ? 'del apunte' : 'del manual'}</span>` : '';
  }

  function htmlProfe(it, i, ultimo) {
    const cuerpo = it.reply
      ? textoAHtml(it.reply)
      : '<span class="chat-puntos" role="status" aria-label="El profe está escribiendo"><i></i><i></i><i></i></span>';
    const ev = it.evaluacion
      ? `<div class="chat-eval ${it.evaluacion.correcto ? 'ok' : 'mal'}"><span class="chat-eval-rotulo">${it.evaluacion.correcto ? 'Correcto' : 'No exactamente'}</span>${esc(it.evaluacion.detalle)}</div>` : '';
    const final = !it.escribiendo;
    const c = it.seccionId && CONTENIDOS[it.seccionId];
    const cartas = final && ultimo && c
      ? botonChip('cartas', `data-id="${esc(it.seccionId)}"`, estudio.activa() ? 'Seguir con las cartas' : `Abrir las cartas (${c.cartas.length})`, ' sugerido') : '';
    const chips = final && ultimo && it.chips ? `<div class="chat-chips">${botonChip('inicio', '', 'Elegir un tema', ' sugerido')}</div>` : '';
    return `<div class="message profe${chips ? ' ancho' : ''}${it.visto ? '' : ' entra'}">
      ${it.etiqueta ? `<span class="estudio-rotulo">${esc(it.etiqueta)}</span>` : ''}${cuerpo}${ev}
      ${final ? lineaDeFuente(it, i) : ''}${chips}${cartas ? `<div class="chat-chips">${cartas}</div>` : ''}
      ${final && it.reply ? `<button type="button" class="estudio-escuchar chat-escuchar" data-accion="escuchar" data-i="${i}">${ICONO_ESCUCHAR}Escuchar</button>` : ''}
    </div>`;
  }

  function htmlAviso(it) {
    // Sin profe, las cartas y los ejercicios siguen andando: los de esta sección o, sin sección, todos los que hay.
    const camino = caminoSinProfe(it.seccion, CONTENIDOS);
    const secciones = camino.tipo === 'cartas'
      ? botonChip('cartas', `data-id="${esc(camino.seccion)}"`, `Abrir las cartas de ${esc(camino.seccion)}`, ' sugerido')
      : camino.tipo === 'nada' && it.offline
        ? Object.values(CONTENIDOS).map(s => botonChip('cartas', `data-id="${esc(s.id)}"`, `Abrir las cartas de ${esc(s.id)}`)).join('') : '';
    const sinCartas = camino.tipo === 'sin-cartas' ? `<p class="aviso-extra">La sección ${esc(camino.seccion)} todavía no tiene cartas.</p>` : '';
    if (it.sinReintentar) return `<div class="message aviso" role="alert">${esc(it.texto)}${sinCartas}</div>`;
    return `<div class="message aviso" role="alert">${esc(it.texto)}${sinCartas}
      <div class="chat-chips">${botonChip('reintentar', '', 'Reintentar')}${secciones}</div></div>`;
  }

  function render() {
    filaDiagnostico();
    const ultimoProfe = items.findLastIndex(i => i.tipo === 'profe');
    mensajes.innerHTML = items.map((it, i) =>
      it.tipo === 'alumno' ? `<div class="message user${it.visto ? '' : ' entra'}">${esc(it.texto)}</div>`
        : it.tipo === 'aviso' ? htmlAviso(it) : htmlProfe(it, i, i === ultimoProfe)).join('');
    // la animación de entrada corre una sola vez, aunque el streaming repinte
    items.forEach(it => { it.visto = true; });
    mensajes.scrollTop = mensajes.scrollHeight;
    entrada.querySelector('.chat-enviar').disabled = ocupado;
    const hablar = entrada.querySelector('.chat-hablar');
    hablar.classList.toggle('grabando', grabando);
    hablar.setAttribute('aria-pressed', String(grabando));
    hablar.setAttribute('aria-label', grabando ? 'Dejar de grabar y enviar' : 'Hablar');
    hablar.disabled = transcribiendo || microBloqueado;
  }

  // ── Conversación ──
  async function cargar(id) {
    texto = await textoSeccion(id);
    seccion = { id, titulo: DATOS[id].titulo, pagina: DATOS[id].pagina };
  }

  // Agrega un mensaje (del alumno o de la app) al historial y le pide la respuesta al profe.
  function turno(contenido, opciones) {
    historial.push({ role: 'user', content: contenido });
    return pedir(opciones);
  }

  async function pedir({ etiqueta } = {}) {
    if (ocupado) return;
    ocupado = true;
    const miSesion = sesionId;
    sinAvisos();
    const it = { tipo: 'profe', reply: '', escribiendo: true, etiqueta, seccionId: seccion?.id ?? null, chips: estado.modo === 'tema' };
    items.push(it);
    render();
    let t;
    try {
      if (navigator.onLine === false) throw new Error(mensajeDeError('red'));
      const mostrar = (parcial) => { it.reply = parcial; render(); };
      let crudo = await enviar(historialParaEnviar(sistema(), historial), mostrar);
      t = normalizarTurno(crudo);
      if (!t.reply && miSesion === sesionId) {
        // Un modelo flojo a veces manda JSON roto o vacío: se le pide una vez más, con lo que mandó a la vista.
        it.reply = '';
        const otraVez = [...historial, { role: 'assistant', content: String(crudo).slice(0, 1500) },
          { role: 'user', content: nota('Tu respuesta no cumplió el formato. Respondé solo con el JSON pedido.') }];
        crudo = await enviar(historialParaEnviar(sistema(), otraVez), mostrar);
        t = normalizarTurno(crudo);
      }
      if (!t.reply) throw new Error('El profe no respondió. Probá de nuevo.');
    } catch (err) {
      if (miSesion !== sesionId) return;
      items = items.filter(x => x !== it);
      items.push({ tipo: 'aviso', texto: err.message, etiqueta, seccion: articulo ? null : seccion?.id ?? null, offline: navigator.onLine === false || err.message === mensajeDeError('red') });
      ocupado = false;
      render();
      return;
    }
    if (miSesion !== sesionId) return;
    // En el historial va solo el reply: si el modelo ve su propio JSON, lo copia y se desvía.
    historial.push({ role: 'assistant', content: t.reply });
    Object.assign(it, { reply: t.reply, escribiendo: false, evaluacion: t.evaluacion });
    // La cita cuenta solo si está literal en el texto de la sección que el profe tiene delante.
    if (t.cita && seccion && t.cita.seccion === seccion.id && citaVerificada(t.cita, texto)) {
      it.fuente = { id: seccion.id, pagina: paginaDeCita(texto, t.cita.texto, seccion.pagina), cita: t.cita.texto };
    }
    // Una pregunta o un saludo no necesitan fuente; una corrección o una cita que no se verificó, sí lo dicen.
    it.sinCita = !it.fuente && !!(t.evaluacion || t.cita);
    ocupado = false;
    render();
    if (voz.activa()) voz.hablar(textoParaLeer(it));
    try {
      await despuesDelTurno(t);
    } catch (err) {
      console.warn('No se pudo seguir después de la respuesta del profe', err);
    }
  }

  async function despuesDelTurno(t) {
    if (t.evaluacion) {
      if (seccion) {
        await saveIntento({ seccion: seccion.id, ejercicio: `${seccion.id}-profe`, correcto: t.evaluacion.correcto, fecha: new Date().toISOString() });
        await avisarDia();
      }
    }
    // Durante el diagnóstico el profe no cambia de sección.
    if (t.accion && estado.modo !== 'diagnostico') {
      const nuevo = alAbrirSeccion(estado, t.accion.seccion, Object.values(DATOS));
      if (nuevo) return abrirSeccion(t.accion.seccion, nuevo);
    }
  }

  // ── Diagnóstico: las preguntas, la respuesta esperada y la cita salen del manual (contenido/diagnostico.json).
  // El modelo solo corrige; si falla, corrige la app. El resumen lo arma la app con los resultados.
  const preguntaActual = () => BANCO.find(q => q.seccion === DIAGNOSTICO[estado.paso]);

  // Muestra la pregunta que toca. `antes` es lo que la voz dice primero (la corrección de la anterior).
  function mostrarPregunta({ saludo = false, antes = '' } = {}) {
    const q = preguntaActual();
    const dicho = saludo ? `${SALUDO_DIAGNOSTICO}\n\n${q.pregunta}` : q.pregunta;
    historial.push({ role: 'assistant', content: dicho });
    items.push({ tipo: 'profe', reply: dicho, etiqueta: `Pregunta ${estado.paso + 1} de ${DIAGNOSTICO.length}`, seccionId: null });
    render();
    if (voz.activa()) voz.hablar([antes, dicho].filter(Boolean).join(' '));
  }

  async function responderDiagnostico(dicho) {
    ocupado = true;
    const miSesion = sesionId;
    const q = preguntaActual();
    historial.push({ role: 'user', content: dicho });
    const it = { tipo: 'profe', reply: '', escribiendo: true, seccionId: null };
    items.push(it);
    render();
    // corregir no lanza: sin red o sin clave, corrige la app con las claves de la pregunta.
    const r = await corregir(q, dicho, (m) => pedirJson(m));
    const textoQ = await textoSeccion(q.seccion).catch(() => '');
    if (miSesion !== sesionId) return;
    Object.assign(it, {
      reply: r.detalle,
      escribiendo: false,
      // Si estuvo mal, se muestra lo que dice el manual.
      evaluacion: { correcto: r.correcto, detalle: r.correcto ? '' : `Según el manual: ${q.respuesta}` },
      fuente: { id: q.seccion, pagina: paginaDeCita(textoQ, q.cita, DATOS[q.seccion].pagina), cita: q.cita },
    });
    historial.push({ role: 'assistant', content: textoParaLeer(it) });
    ocupado = false;
    try {
      await saveIntento({ seccion: q.seccion, ejercicio: `${q.seccion}-profe`, correcto: r.correcto, fecha: new Date().toISOString() });
      await avisarDia();
    } catch (err) {
      console.warn('No se pudo guardar la respuesta del diagnóstico', err);
    }
    const sig = alEvaluar(estado, r.correcto);
    estado = sig.estado;
    if (!sig.perfil) return mostrarPregunta({ antes: textoParaLeer(it) });
    perfil = sig.perfil;
    diagTerminado = true;
    await setSetting('perfil', perfil);
    const resumen = resumenDiagnostico(perfil.resultados, BANCO);
    historial.push({ role: 'assistant', content: resumen });
    items.push({ tipo: 'profe', reply: resumen, seccionId: null, chips: true });
    render();
    if (voz.activa()) voz.hablar(`${textoParaLeer(it)} ${resumen}`);
  }

  async function avisarDia() {
    if (diaAvisado) return;
    if (respuestasAlProfeHoy(await getIntentos()) >= RESPUESTAS_PARA_DIA) {
      diaAvisado = true;
      alDiaDePractica();
    }
  }

  async function abrirSeccion(id, nuevoEstado) {
    estado = nuevoEstado;
    diagTerminado = false;
    ultima = id;
    await cargar(id);
    await setSetting('ultima_seccion', id);
    return turno(nota(notaDeArranque(estado, ctx())));
  }

  // ── Eventos ──
  // El alumno manda un mensaje, escrito o dictado.
  function enviarTexto(dicho) {
    if (!dicho || ocupado) return;
    voz.callar();
    sinAvisos();
    items.push({ tipo: 'alumno', texto: dicho });
    if (estado?.modo === 'diagnostico') return responderDiagnostico(dicho);
    return turno(dicho);
  }

  entrada.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const dicho = campo.value.trim();
    if (!dicho || ocupado) return;
    campo.value = '';
    return enviarTexto(dicho);
  });

  const avisoDeMicro = (texto) => { sinAvisos(); items.push({ tipo: 'aviso', texto, sinReintentar: true }); render(); };

  // Un toque empieza a grabar; otro toque (o los 60 segundos) corta, transcribe y manda.
  async function hablar() {
    if (transcribiendo || microBloqueado || ocupado) return;
    if (grabando) return dejarDeGrabar();
    voz.callar();
    try {
      await initAudio();
      startRecording();
    } catch {
      microBloqueado = true;
      releaseAudio();
      return avisoDeMicro('No pude usar el micrófono. Escribí tu respuesta.');
    }
    grabando = true;
    corteDictado = setTimeout(dejarDeGrabar, MAX_DICTADO_MS);
    render();
  }

  async function dejarDeGrabar() {
    clearTimeout(corteDictado);
    grabando = false;
    transcribiendo = true;
    render();
    try {
      const audio = await stopRecording();
      releaseAudio();
      const dicho = audio ? (await transcribe(audio)).trim() : '';
      transcribiendo = false;
      if (dicho) return enviarTexto(dicho);
      avisoDeMicro('No te escuché. Probá de nuevo o escribí tu respuesta.');
    } catch (err) {
      releaseAudio();
      transcribiendo = false;
      avisoDeMicro(err.message);
    }
  }

  entrada.querySelector('.chat-hablar').addEventListener('click', hablar);

  mensajes.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-accion]');
    if (!b) return;
    const { accion, id, i } = b.dataset;
    if (accion === 'cita') { items[Number(i)].citaAbierta = !items[Number(i)].citaAbierta; return render(); }
    if (accion === 'escuchar') return voz.hablar(textoParaLeer(items[Number(i)]));
    if (accion === 'cartas') return estudio.activa() && estudio.seguir() ? undefined : estudio.abrirSeccion(id);
    if (accion === 'reintentar') {
      const aviso = items.findLast(x => x.tipo === 'aviso');
      return pedir({ etiqueta: aviso?.etiqueta });
    }
    if (accion === 'inicio') return alInicio();
  });

  return {
    // ¿Ya hay una sesión abierta? Si no, el alumno entró a las cartas desde Progreso.
    iniciado: () => estado !== null,
    // Abre una sesión: la prueba de nivel, un tema (su sección siguiente) o una sección puntual.
    async arrancar(destino = { tipo: 'diagnostico' }) {
      sesionId++;
      ocupado = false;
      perfil = await getSetting('perfil');
      ultima = await getSetting('ultima_seccion');
      estado = estadoInicial(perfil);
      historial = [];
      items = [];
      seccion = null;
      articulo = null;
      diagTerminado = false;
      render();
      // System Design: el profe tiene delante un artículo de ByteByteGo y nada del manual
      if (destino.tipo === 'articulo') {
        articulo = destino.articulo;
        texto = articulo.texto;
        seccion = { id: articulo.id, titulo: articulo.titulo, pagina: articulo.paginas[0] };
        estado = { ...estado, modo: 'articulo', seccion: null };
        return turno(nota(`El alumno abrió el artículo «${articulo.titulo}». Presentalo en dos o tres frases, en español, y hacé una pregunta de entrevista sobre el tema.`));
      }
      if (destino.tipo === 'tema') {
        const intentos = await getIntentos();
        const dominadas = INDICE_V1.filter(s => seccionDominada(s.id, CONTENIDOS, intentos)).map(s => s.id);
        const nuevo = alElegirTema(estado, destino.id, { dominadas, flojas: perfil?.flojas ?? [] });
        if (nuevo !== estado) return abrirSeccion(nuevo.seccion, nuevo);
      }
      if (destino.tipo === 'seccion') {
        const nuevo = alAbrirSeccion(estado, destino.id, Object.values(DATOS));
        if (nuevo) return abrirSeccion(destino.id, nuevo);
      }
      if (estado.modo === 'diagnostico') return mostrarPregunta({ saludo: true });
      return turno(nota(notaDeArranque(estado, ctx())));
    },
    // El alumno sale de las cartas y ejercicios hacia el chat.
    async volverDeEstudio(evento) {
      // Si la sección se abrió desde Progreso, el profe todavía no la tiene delante.
      if (evento.tipo !== 'volver' && seccion?.id !== evento.seccion) {
        await cargar(evento.seccion);
        estado = { ...estado, modo: 'estudio', seccion: evento.seccion };
        ultima = evento.seccion;
        await setSetting('ultima_seccion', ultima);
      }
      if (evento.tipo === 'preguntar') {
        campo.value = `Sobre «${evento.carta.titulo}»: `;
        campo.focus();
      } else if (evento.tipo === 'terminar' || evento.tipo === 'progreso') {
        // Sin ejercicios hechos no hay nada que comentar.
        if (evento.resultado.total) turno(nota(notaDeEstudio(evento.seccion, evento.resultado, CONTENIDOS)));
        if (evento.tipo === 'progreso') irAProgreso();
      }
    },
  };
}
