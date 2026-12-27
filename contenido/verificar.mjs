// Valida una sección contra su texto: el manual o, en las CL.*, el apunte propio. Uso: node contenido/verificar.mjs I.7
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarSeccion, rutaDeTexto } from '../src/domain/contenido.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const id = process.argv[2];
if (!id) {
  console.error('Uso: node contenido/verificar.mjs <id>   (por ejemplo I.7)');
  process.exit(2);
}

let seccion;
try {
  seccion = JSON.parse(fs.readFileSync(path.join(dir, 'secciones', `${id}.json`), 'utf8'));
} catch (err) {
  console.error(`No pude leer secciones/${id}.json: ${err.message}`);
  process.exit(1);
}
const textoFuente = fs.readFileSync(path.join(dir, rutaDeTexto(id)), 'utf8');

const { errores } = validarSeccion(seccion, textoFuente);
if (seccion?.id !== id) errores.push(`El id del archivo («${seccion?.id}») no coincide con «${id}».`);
if (errores.length) {
  for (const e of errores) console.error(e);
  process.exit(1);
}
console.log('OK');
