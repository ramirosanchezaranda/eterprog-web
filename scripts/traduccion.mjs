// Traducción de la biblioteca de System Design al español (la usa la skill traducir-biblioteca).
//
//   node scripts/traduccion.mjs preparar [--lotes 11]   arma los lotes de lo que falta en lib/biblioteca/es/_lotes/
//   node scripts/traduccion.mjs verificar               revisa cada traducción contra su original
//   node scripts/traduccion.mjs limpiar                 borra los lotes (no las traducciones)
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { armarLotes, verificarTraduccion } from '../lib/biblioteca/traduccion.js';

const BIBLIO = new URL('../lib/biblioteca/', import.meta.url);
const ES = new URL('es/', BIBLIO);
const LOTES = new URL('_lotes/', ES);

// el texto del PDF repite el título al principio: se saca para no traducirlo dos veces ni medirlo
const articulos = JSON.parse(readFileSync(new URL('articulos.json', BIBLIO), 'utf8'))
  .map(a => ({ ...a, texto: a.texto.startsWith(a.titulo) ? a.texto.slice(a.titulo.length).trim() : a.texto }));

/** Problemas de cada artículo: falta, JSON roto o la verificación. */
function revisar() {
  const problemas = new Map();
  for (const a of articulos) {
    const archivo = new URL(`${a.id}.json`, ES);
    if (!existsSync(archivo)) { problemas.set(a.id, ['falta']); continue; }
    try {
      const p = verificarTraduccion(a, JSON.parse(readFileSync(archivo, 'utf8')));
      if (p.length) problemas.set(a.id, p);
    } catch {
      problemas.set(a.id, ['JSON roto']);
    }
  }
  return problemas;
}

const [comando, , cantidad = '11'] = process.argv.slice(2);

if (comando === 'preparar') {
  const problemas = revisar();
  const hechos = new Set(articulos.map(a => a.id).filter(id => !problemas.has(id)));
  rmSync(LOTES, { recursive: true, force: true });
  mkdirSync(LOTES, { recursive: true });
  const lotes = armarLotes(articulos, hechos, Number(cantidad));
  lotes.forEach((ids, i) => {
    const lote = ids.map(id => {
      const a = articulos.find(x => x.id === id);
      return { id: a.id, titulo: a.titulo, texto: a.texto, soloDiagrama: a.soloDiagrama };
    });
    writeFileSync(new URL(`lote-${String(i + 1).padStart(2, '0')}.json`, LOTES), JSON.stringify(lote, null, 1));
  });
  console.log(`${hechos.size} ya traducidos, ${articulos.length - hechos.size} pendientes en ${lotes.length} lotes:`);
  lotes.forEach((ids, i) => console.log(`  lib/biblioteca/es/_lotes/lote-${String(i + 1).padStart(2, '0')}.json  (${ids.length} artículos)`));
} else if (comando === 'verificar') {
  const problemas = revisar();
  for (const [id, p] of problemas) console.log(`${id}: ${p.join('; ')}`);
  console.log(`${articulos.length - problemas.size} de ${articulos.length} traducciones bien.`);
  process.exit(problemas.size ? 1 : 0);
} else if (comando === 'limpiar') {
  rmSync(LOTES, { recursive: true, force: true });
  console.log('Lotes borrados.');
} else {
  console.log('Uso: node scripts/traduccion.mjs preparar [--lotes N] | verificar | limpiar');
  process.exit(1);
}
