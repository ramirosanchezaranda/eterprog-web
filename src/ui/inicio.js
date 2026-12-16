// ── Inicio: tarjeta principal, números y temas (boceto aprobado) ──────────
import { escapeHtml as esc } from './html.js';
import { CONTENIDOS } from './estudio.js';
import { getIntentos, getPracticeDates, getSetting } from '../db.js';
import { toDateKey } from '../domain/streak.js';
import { resumenInicio } from '../domain/inicio.js';
import indice from '../../contenido/manual/indice.json';

const barra = (pct) => `<div class="barra"><div class="barra-relleno" style="width:${pct}%"></div></div>`;

/**
 * `root`: el contenedor de Inicio. Todo se calcula con datos del dispositivo (sin red).
 * `abrirDiagnostico()`, `abrirTema(id)` y `abrirSeccion(id)` abren la sesión con el profe.
 */
export function initInicio(root, { abrirDiagnostico, abrirTema, abrirSeccion }) {
  async function render() {
    let intentos = [], fechas = [], perfil = null;
    try {
      [intentos, fechas, perfil] = await Promise.all([getIntentos(), getPracticeDates(toDateKey), getSetting('perfil')]);
    } catch (err) {
      console.warn('inicio: no pude leer los datos', err);
    }
    const r = resumenInicio({ indice, contenidos: CONTENIDOS, intentos, fechas, perfil: perfil ?? null });
    const p = r.principal;
    const diag = p.tipo === 'diagnostico';
    // cada tarjeta entra con 40 ms más de demora que la anterior
    let n = 0;
    const i = () => `style="--i:${n++}"`;

    root.innerHTML = `
      <h2 class="inicio-saludo">Hola, Ramiro</h2>
      <p class="inicio-sub">${diag ? 'Empecemos con una prueba de nivel.' : 'Seguí donde lo dejaste.'}</p>
      <div class="tarjeta tarjeta-acento" ${i()}>
        <div class="inicio-rotulo">${diag ? 'PRIMERA VEZ' : 'SEGUÍ CON'}</div>
        <div class="inicio-titulo">${esc(p.titulo)}</div>
        <div class="inicio-fila">
          <span class="inicio-grande">${diag ? '5 preguntas' : `${p.porcentaje}%`}</span>
          <button type="button" class="btn-oscuro presionable" data-accion="principal" ${p.seccion ? `data-id="${esc(p.seccion)}"` : ''}>${diag ? 'Empezar' : 'Continuar'}</button>
        </div>
        ${diag ? '' : barra(p.porcentaje)}
      </div>
      <div class="inicio-nums">
        <div class="tarjeta" ${i()}><div class="num-rotulo">Racha</div><div class="num-valor">${r.racha}</div><div class="num-sub">${r.racha === 1 ? 'día seguido' : 'días seguidos'}</div></div>
        <div class="tarjeta" ${i()}><div class="num-rotulo">Dominadas</div><div class="num-valor">${r.dominadas}</div><div class="num-sub">de ${r.total} secciones</div></div>
      </div>
      <h3 class="inicio-temas-titulo">Temas</h3>
      <div class="inicio-temas">${r.temas.map(t => `
        <button type="button" class="tarjeta presionable tema" data-accion="tema" data-tema="${esc(t.id)}" ${i()}>
          <span class="tema-fila"><span><span class="tema-nombre">${esc(t.nombre)}</span>
            <span class="tema-sub">${t.siguiente ? `Sigue la sección ${esc(t.siguiente)}` : 'Completo'}</span></span>
            <span class="tema-pct">${t.porcentaje}%</span></span>${barra(t.porcentaje)}
        </button>`).join('')}</div>`;
  }

  root.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-accion]');
    if (!b) return;
    if (b.dataset.accion === 'tema') return abrirTema(b.dataset.tema);
    if (b.dataset.accion === 'principal') return b.dataset.id ? abrirSeccion(b.dataset.id) : abrirDiagnostico();
  });

  return { render };
}
