// ── Biblioteca de System Design (ByteByteGo): buscador y lector (boceto aprobado 2026-12-17) ──
import { escapeHtml as esc } from './html.js';
import { apiUrl, cabeceras } from '../api.js';
import { getSetting, setSetting } from '../db.js';
import { buscar } from '../domain/biblioteca.js';
import { speak, stop as stopTTS } from '../tts.js';

const MOSTRAR_SIN_BUSQUEDA = 40; // sin consulta se listan los primeros; el resto aparece buscando

/** Por qué no se pudo bajar la biblioteca, dicho para el alumno. */
function motivo(status) {
  if (status === 403) return 'Falta la contraseña de acceso o no es la correcta. Cargala en Configuración.';
  if (status === 503) return 'Falta cargar ACCESO_CODIGO en Vercel.';
  return 'No pude bajar la biblioteca. Revisá la conexión y probá de nuevo.';
}

/**
 * `lista` y `lector`: los contenedores de las dos pantallas. `ir(pantalla, {volver})` cambia de pantalla.
 * `preguntar(articulo)` abre la sesión con el profe sobre ese artículo.
 */
export function initBiblioteca({ lista, lector }, { ir, preguntar }) {
  let articulos = null;
  let consulta = '';
  let abierto = null;
  const imagenes = new Map(); // nombre del diagrama → URL local (se baja una vez por sesión)

  // La biblioteca vive detrás de la contraseña; la última copia queda en el dispositivo para usarla sin red.
  async function cargar() {
    if (articulos) return { articulos };
    let status = 0;
    try {
      const res = await fetch(apiUrl('/api/biblioteca'), { headers: cabeceras() });
      status = res.status;
      if (res.ok) {
        articulos = (await res.json()).articulos;
        await setSetting('biblioteca', articulos);
        return { articulos };
      }
    } catch { /* sin red: se usa la copia guardada */ }
    articulos = (await getSetting('biblioteca')) ?? null;
    return articulos ? { articulos } : { error: motivo(status) };
  }

  function htmlResultado(r, i) {
    return `<button type="button" class="tarjeta presionable biblio-fila" data-id="${esc(r.id)}" style="--i:${i}">
      <span class="biblio-fila-cabeza"><span class="biblio-titulo">${esc(r.titulo)}</span><span class="biblio-pag">p. ${r.paginas[0]}</span></span>
      <span class="biblio-fragmento">${esc(r.fragmento)}</span></button>`;
  }

  function pintarResultados() {
    const cont = lista.querySelector('.biblio-resultados');
    const resultados = consulta.trim()
      ? buscar(articulos, consulta, 50)
      : articulos.slice(0, MOSTRAR_SIN_BUSQUEDA).map(a => ({ id: a.id, titulo: a.titulo, paginas: a.paginas, fragmento: a.texto.slice(a.titulo.length, a.titulo.length + 140).trim() + '…' }));
    lista.querySelector('.biblio-cuenta').textContent = consulta.trim()
      ? `${resultados.length} ${resultados.length === 1 ? 'RESULTADO' : 'RESULTADOS'}`
      : `PRIMEROS ${MOSTRAR_SIN_BUSQUEDA} · BUSCÁ ENTRE LOS ${articulos.length}`;
    cont.innerHTML = resultados.length ? resultados.map(htmlResultado).join('') : '<p class="biblio-vacio">No encontré artículos con esas palabras.</p>';
  }

  async function render() {
    const r = await cargar();
    if (r.error) {
      lista.innerHTML = `<h2 class="inicio-saludo">Biblioteca</h2><div class="tarjeta aviso-bloqueo"><strong>${esc(r.error)}</strong></div>`;
      return;
    }
    if (lista.querySelector('.biblio-buscar')) return pintarResultados();
    lista.innerHTML = `
      <h2 class="inicio-saludo">Biblioteca</h2>
      <p class="inicio-sub">System Design · ByteByteGo · ${articulos.length} artículos</p>
      <label class="biblio-buscar tarjeta">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input type="search" placeholder="Buscar (cache, JWT, Kafka…)" aria-label="Buscar en la biblioteca" autocomplete="off" />
      </label>
      <div class="biblio-cuenta"></div>
      <div class="biblio-resultados"></div>`;
    lista.querySelector('input').addEventListener('input', (ev) => { consulta = ev.target.value; pintarResultados(); });
    pintarResultados();
  }

  // Los diagramas también piden la contraseña: se bajan con la cabecera y se muestran como URL local.
  async function urlDiagrama(nombre) {
    if (imagenes.has(nombre)) return imagenes.get(nombre);
    const res = await fetch(apiUrl(`/api/biblioteca?diagrama=${encodeURIComponent(nombre)}`), { headers: cabeceras() });
    if (!res.ok) throw new Error(String(res.status));
    const url = URL.createObjectURL(await res.blob());
    imagenes.set(nombre, url);
    return url;
  }

  async function abrir(id) {
    abierto = articulos.find(a => a.id === id);
    if (!abierto) return;
    const a = abierto;
    // el texto del PDF repite el título al principio
    const texto = a.texto.slice(a.texto.startsWith(a.titulo) ? a.titulo.length : 0).trim();
    lector.innerHTML = `
      <div class="sesion-barra">
        <button type="button" class="btn-volver vidrio presionable" data-accion="volver" aria-label="Volver a la Biblioteca"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>Volver</button>
        <span class="sesion-titulo">${esc(a.id)}</span>
        <button type="button" class="icon-btn presionable" data-accion="escuchar" aria-label="Escuchar el artículo"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg></button>
      </div>
      <article class="tarjeta lector-tarjeta">
        <h2 class="lector-titulo">${esc(a.titulo)}</h2>
        <span class="lector-fuente">ByteByteGo · p. ${a.paginas[0]}${a.paginas[1] > a.paginas[0] ? `–${a.paginas[1]}` : ''}</span>
        ${a.diagramas.map(d => `<button type="button" class="lector-diagrama" data-diagrama="${esc(d)}" aria-label="Ampliar el diagrama"><span class="lector-cargando">Cargando diagrama…</span></button>`).join('')}
        ${texto ? `<p class="lector-texto">${esc(texto)}</p>` : ''}
      </article>
      <div class="lector-acciones">
        <button type="button" class="btn-lector vidrio presionable" data-accion="preguntar"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>Preguntar</button>
      </div>`;
    await ir('lector');
    for (const boton of lector.querySelectorAll('.lector-diagrama')) {
      urlDiagrama(boton.dataset.diagrama)
        .then(url => { boton.innerHTML = `<img src="${url}" alt="Diagrama de «${esc(a.titulo)}»" loading="lazy" />`; boton.dataset.url = url; })
        .catch(() => { boton.innerHTML = `<span class="lector-cargando">No pude bajar el diagrama. Está en la página ${a.paginas[0]} del PDF.</span>`; });
    }
  }

  lista.addEventListener('click', (ev) => {
    const fila = ev.target.closest('.biblio-fila');
    if (fila) abrir(fila.dataset.id);
  });

  lector.addEventListener('click', (ev) => {
    const diagrama = ev.target.closest('.lector-diagrama');
    // tocar el diagrama lo abre entero, para hacer zoom con los dedos
    if (diagrama?.dataset.url) return window.open(diagrama.dataset.url, '_blank');
    const b = ev.target.closest('button[data-accion]');
    if (!b) return;
    if (b.dataset.accion === 'volver') { stopTTS(); return ir('biblioteca', { volver: true }); }
    if (b.dataset.accion === 'escuchar') return speak(abierto.texto);
    if (b.dataset.accion === 'preguntar') { stopTTS(); return preguntar(abierto); }
  });

  return { render };
}
