// ── Progreso: el dashboard de eterProg (boceto 5) ──────────────────────────
import { escapeHtml as esc } from './messages.js';
import { getIntentos, getPracticeDates, getVocabulary } from '../db.js';
import { computeStreak, toDateKey } from '../domain/streak.js';
import { countDue } from '../domain/srs.js';
import { avancePorParte, aciertos, paraReforzar } from '../domain/avance.js';
import { CONTENIDOS } from './estudio.js';
import indice from '../../contenido/manual/indice.json';

/**
 * Dibuja racha, secciones, aciertos, avance por parte y temas para reforzar.
 * El reto de 21 días lo sigue dibujando renderChallenge debajo de este panel.
 */
export async function renderProgress(root, { abrirSeccion = () => {}, irARepaso = () => {} } = {}) {
  if (!root) return;

  let intentos = [];
  let dates = [];
  let palabras = [];
  try {
    [intentos, dates, palabras] = await Promise.all([getIntentos(), getPracticeDates(toDateKey), getVocabulary()]);
  } catch (err) {
    console.warn('progreso: no pude leer los datos', err);
  }

  const racha = computeStreak(dates);
  const partes = avancePorParte(indice, CONTENIDOS, intentos);
  const hechas = partes.reduce((a, p) => a + p.completadas, 0);
  const total = partes.reduce((a, p) => a + p.total, 0);
  const pct = aciertos(intentos);
  const reforzar = paraReforzar(CONTENIDOS, intentos);
  const pendientes = countDue(palabras);

  const stat = (num, rotulo, sub) => `<div class="stat-box">
      <div class="stat-num">${esc(String(num))}</div>
      <div class="stat-label">${esc(rotulo)}</div>
      <div class="stat-sub">${esc(sub)}</div>
    </div>`;

  root.innerHTML = `
    <div class="summary-stats dash-stats">
      ${stat(racha.current, 'Racha', racha.current === 1 ? 'día seguido' : 'días seguidos')}
      ${stat(hechas, 'Secciones', `de ${total}`)}
      ${stat(pct === null ? '—' : `${pct}%`, 'Aciertos', 'últimos 7 días')}
    </div>

    ${pendientes ? `<button type="button" class="btn-primary dash-repasar" data-dash="repaso">Repasar ${pendientes} ${pendientes === 1 ? 'tarjeta' : 'tarjetas'}</button>` : ''}

    <div class="dash-bloque">
      <span class="dash-titulo">Avance por parte del manual</span>
      ${partes.map(p => `
        <div class="dash-parte">
          <div class="dash-parte-fila">
            <span class="dash-parte-nombre">${esc(p.parte)} · ${esc(p.nombre)}</span>
            <span class="dash-parte-pct">${p.porcentaje}%</span>
          </div>
          <div class="dash-barra" role="progressbar" aria-label="Parte ${esc(p.parte)}" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.completadas}">
            <div style="width:${p.porcentaje}%"></div>
          </div>
        </div>`).join('')}
    </div>

    <div class="dash-bloque">
      <span class="dash-titulo">Para reforzar</span>
      ${reforzar.length
        ? `<div class="dash-chips">${reforzar.map(r => `<button type="button" class="dash-chip" data-seccion="${esc(r.seccion)}">${esc(r.titulo)}</button>`).join('')}</div>`
        : '<p class="dash-vacio">Nada pendiente: lo que respondas mal va a aparecer acá.</p>'}
    </div>`;

  root.onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.seccion) abrirSeccion(b.dataset.seccion);
    else if (b.dataset.dash === 'repaso') irARepaso();
  };
}
