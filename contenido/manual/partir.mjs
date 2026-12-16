// Parte manual.txt (salida de `pdftotext -layout`) en una sección por archivo
// y escribe indice.json. Correr: node contenido/manual/partir.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const texto = fs.readFileSync(path.join(dir, 'manual.txt'), 'utf8');
const paginas = texto.split('\f');

// El índice (páginas 2 a 5 del PDF) tiene una fila por sección: "II.6   Título   76".
const filaIndice = /^\s*((?:0|I|II|III|IV|V|VI|VII|VIII)\.\d+|[A-F])\s{2,}(.+?)\s{2,}(\d+)\s*$/;
const secciones = paginas.slice(1, 5).join('\n').split('\n')
  .map(l => l.match(filaIndice))
  .filter(Boolean)
  .map(([, id, titulo, pagina]) => ({
    id,
    parte: /^[A-F]$/.test(id) ? 'Apéndices' : id.split('.')[0],
    titulo: titulo.trim(),
    pagina: Number(pagina),
  }));

// Cada sección empieza con un ancla §c-…§; la primera es la del índice.
const lineas = texto.split('\n');
const anclas = lineas.flatMap((l, i) => (/^§c-[\w-]+§$/.test(l.trim()) ? [i] : [])).slice(1);
assert.equal(anclas.length, secciones.length, 'una ancla por sección del índice');

fs.mkdirSync(path.join(dir, 'secciones'), { recursive: true });
secciones.forEach((s, i) => {
  // El texto va desde el título (la línea antes del ancla) hasta el título de la siguiente.
  const desde = anclas[i] - 1;
  const hasta = i + 1 < anclas.length ? anclas[i + 1] - 1 : lineas.length;
  const cuerpo = lineas.slice(desde, hasta).join('\n').replace(/§[cp]-[\w-]+§\n?/g, '').trim();
  assert.ok(cuerpo.startsWith(s.id + ' · '), `la sección ${s.id} empieza con su título`);
  s.archivo = `secciones/${s.id}.txt`;
  fs.writeFileSync(path.join(dir, s.archivo), cuerpo + '\n');
});

fs.writeFileSync(path.join(dir, 'indice.json'), JSON.stringify(secciones, null, 2) + '\n');
console.log(`${secciones.length} secciones`);
