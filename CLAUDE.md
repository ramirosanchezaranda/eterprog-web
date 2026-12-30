# eterProg · oficina del proyecto

App web (navegador, PC y celular) donde un profe de IA enseña programación y prepara entrevistas, con el Tech Career Manual como base principal. Proyecto principal de Ramiro (eterCore), para uso propio.
Respondé en español rioplatense, directo. Si un pedido no encaja en ningún área, preguntá antes de crear carpetas.

## Cómo trabajar acá

1. Buscá el área del pedido en el mapa.
2. Antes de tocar nada, leé el `CLAUDE.md` de esa carpeta.
3. Si hay una skill para la tarea, usala.
4. Para el manual, el celular, el stack, el presupuesto y el estilo, leé `CONTEXT.md`. Para el qué, `docs/diseno.md`. Para lo que sigue, `docs/roadmap.md`. No inventes datos: si falta uno, preguntá.
5. Trabajá por fases: no adelantes trabajo de una fase posterior sin que Ramiro lo pida.

## Mapa de áreas

| Si el pedido es sobre… | Carpeta | Skills |
|---|---|---|
| El manual, sus secciones, cartas, ejercicios, tarjetas o checkpoints | `contenido/` | `contenido-seccion` |
| Pantallas, sesión de estudio, chat con el profe, voz, repaso, dashboard | `src/` | `app-pantalla` |
| Servidor: Groq, modelos, límites de uso, búsqueda de empresas | `lib/`, `api/` (reglas en `src/CLAUDE.md`) | — |
| Diseño, roadmap, planes de cada fase | `docs/` | — |

Skills de la cuenta que se usan acá: `ponytail` (siempre que se escribe código), `clon-fiel` (pantallas iguales a los bocetos), `writing-plans` (al arrancar cada fase), `test-driven-development` (en `src/domain/`), `systematic-debugging` (ante cualquier falla) y `verification-before-completion` (antes de dar algo por terminado). Si Ramiro dice «modo aprendizaje», usá `modo-aprendizaje`.

## Entorno

- Desarrollo: `npm run dev` (Vite + servidor local). Tests: `npm test`.
- Este repo es la versión web. El APK vive en el repo `eterprog`.
- Se publica en Vercel (proyecto `eterprog-web`).
- El servidor (`api/` y `lib/`) corre en el mismo proyecto de Vercel. Sus claves están solo en Vercel y en `.env` local.

## Reglas

- Secretos solo en `.env` o en las variables de Vercel. Nunca en el repo.
- Los cambios van en una rama con PR. A `main` los fusiona Ramiro.
- No se tocan el repo ni el deploy de eterIng: eterProg es una copia aparte.
- El manual es la base de las Partes I, II, III, VII y VIII; la biblioteca de System Design (ByteByteGo, `lib/biblioteca/`) es la base del profe de System Design. Los apuntes propios (`contenido/propio/`, ids `CL.*` y `AG.*`) cubren lo que el manual no trae y se muestran como «Apunte propio», nunca como manual (Ramiro, 2026-12-27). El profe no inventa ni contradice su fuente y cita de una sola por respuesta.
- La biblioteca de ByteByteGo vive en `lib/` y la sirve `/api/biblioteca`. Desde el 2026-12-17, por decisión de Ramiro, está abierta (sin login de Vercel ni `ACCESO_CODIGO`), sabiendo que es material con derechos de autor publicado en una web abierta. Si se carga `ACCESO_CODIGO` en Vercel, vuelve a pedir la contraseña.
- Si Ramiro escribe «TRADUCIR», usá la skill `traducir-biblioteca`.
- Al cerrar una tarea del roadmap, tildala con fecha y evidencia.
