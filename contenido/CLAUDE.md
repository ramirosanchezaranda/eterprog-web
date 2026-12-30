# contenido

El manual partido en secciones y el contenido de estudio (cartas, ejercicios, tarjetas) que sale de él.

## Qué hay acá

- `manual/tech-career-manual-ed05.pdf`: el original. No se edita.
- `manual/manual.txt`: el texto, sacado con `pdftotext -layout`.
- `manual/secciones/<id>.txt` y `manual/indice.json`: generados con `node contenido/manual/partir.mjs`. No se editan a mano.
- `propio/`: apuntes escritos para eterProg sobre temas que el manual no trae (`CL.1`, código limpio; `AG.1`, operar agentes), con su `indice.json`. Se editan a mano. No copian ni resumen libros.
- `secciones/<id>.json`: cartas y ejercicios de una sección. El formato lo define y lo valida `src/domain/contenido.js`.
- `verificar.mjs`: `node contenido/verificar.mjs <id>` valida una sección contra su texto (manual o apunte propio).

## Tareas

| Tarea | Skill | Cada cuánto | Entra | Sale |
|---|---|---|---|---|
| Armar una sección | `contenido-seccion` | Una vez por sección (58 en la v1) | `manual/secciones/<id>.txt` | `secciones/<id>.json` verificado |

## Reglas del área

- Todo sale del texto de la sección. Cada carta y cada ejercicio lleva `cita`: un fragmento copiado literal del manual.
- Código: un comentario arriba de cada línea. En los ejercicios de código, al menos un hueco cae en un comentario.
- Voseo, frases cortas, analogías de la vida cotidiana en Argentina.
- Antes de escribir un apunte propio, buscá el tema en el manual: si está, va en la sección del manual.
- `cursos.json` lista cursos oficiales de Anthropic con su enlace: no se copia su contenido. Al revisarlo, actualizá `verificado`.
- La v1 son las Partes I, II, III y VIII. De la VII están las secciones del tema «IA y agentes» (Ramiro, 2026-12-29). Otra parte, solo si Ramiro la pide.
- Si llega una edición nueva del manual: reemplazá el PDF, regenerá `manual.txt` y corré `partir.mjs`. Rehacé solo las secciones cuyo texto cambió (`git diff --stat contenido/manual/secciones`).
