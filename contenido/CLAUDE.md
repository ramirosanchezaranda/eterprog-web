# contenido

El manual partido en secciones y el contenido de estudio (cartas, ejercicios, tarjetas) que sale de él.

## Qué hay acá

- `manual/tech-career-manual-ed05.pdf`: el original. No se edita.
- `manual/manual.txt`: el texto, sacado con `pdftotext -layout`.
- `manual/secciones/<id>.txt` y `manual/indice.json`: generados con `node contenido/manual/partir.mjs`. No se editan a mano.
- `secciones/<id>.json`: cartas y ejercicios de una sección. El formato lo define y lo valida `src/domain/contenido.js`.
- `verificar.mjs`: `node contenido/verificar.mjs <id>` valida una sección contra el texto del manual.

## Tareas

| Tarea | Skill | Cada cuánto | Entra | Sale |
|---|---|---|---|---|
| Armar una sección | `contenido-seccion` | Una vez por sección (58 en la v1) | `manual/secciones/<id>.txt` | `secciones/<id>.json` verificado |

## Reglas del área

- Todo sale del texto de la sección. Cada carta y cada ejercicio lleva `cita`: un fragmento copiado literal del manual.
- Código: un comentario arriba de cada línea. En los ejercicios de código, al menos un hueco cae en un comentario.
- Voseo, frases cortas, analogías de la vida cotidiana en Argentina.
- La v1 son las Partes I, II, III y VIII. Otra parte, solo si Ramiro la pide.
- Si llega una edición nueva del manual: reemplazá el PDF, regenerá `manual.txt` y corré `partir.mjs`. Rehacé solo las secciones cuyo texto cambió (`git diff --stat contenido/manual/secciones`).
