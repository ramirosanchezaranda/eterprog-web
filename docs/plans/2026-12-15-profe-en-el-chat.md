# El profe en el chat · plan de implementación

> **Para quien lo ejecute (Sonnet):** implementá este plan tarea por tarea, en orden. Los pasos usan casillas (`- [ ]`) para ir tildando. Antes de empezar, leé `CLAUDE.md`, `src/CLAUDE.md` y la sección «Rediseño: el profe en el chat» de `docs/diseno.md`.

**Objetivo:** que eterProg sea un profe de IA que enseña en un chat con el Tech Career Manual como única fuente, con el estilo de eterIng y sin el código de eterIng que sirve para aprender idiomas.

**Arquitectura:** primero se borra lo de eterIng (cliente y servidor) y la app queda andando como en la Fase 1. Después se suman dos módulos de lógica pura con test: `domain/profe.js` (instrucciones del profe, contrato JSON, verificación de citas) y `domain/sesion.js` (diagnóstico, temas, sección siguiente). Arriba de eso va un cliente de chat chico, la pantalla del chat (boceto 1), la salida de las cartas al chat (bocetos 2 a 4) y la voz. El profe recibe en cada pedido el texto de **una** sección del manual más el índice de la v1.

**Stack:** JavaScript sin framework + Vite 7, IndexedDB, `node --test`. Servidor: funciones de Vercel que llaman a Groq (`lib/`, `api/`).

**Diseño:** `docs/diseno.md`, sección «Rediseño: el profe en el chat». Bocetos: https://claude.ai/artifact/HDwgcvD1qGHoLjcngWjU7j (1 = chat, 2 = carta, 3 = elegí la correcta, 4 = completá el código, 5 = progreso).

## Antes de empezar: decisiones que confirma Ramiro

Cada una tiene un valor por defecto. Si Ramiro no la cambió, usá el valor por defecto.

| # | Decisión | Por defecto |
|---|---|---|
| D1 | Repo de trabajo | `eterprog-web`. El repo `eterprog` (APK) no se toca. |
| D2 | Cómo se llega a Progreso desde el chat (el boceto 1 no lo muestra) | La barra de pestañas del boceto 5, debajo del header, también en el chat |
| D3 | Pestañas Practicar y Repaso | No se muestran hasta la Fase 4 y la Fase 2 |
| D4 | Cuándo una sección sin cartas cuenta como dominada | 3 respuestas correctas al profe en esa sección |
| D5 | Secciones del diagnóstico | I.2, I.4, I.9, I.15, II.3 |
| D6 | Temas → secciones | React I.7–I.8 · Python I.9–I.11 · Soporte IT II.1–II.17 · Lógica I.1–I.5 · Problemas de negocio III.1–III.10 · Entrevista VIII.1–VIII.10 |
| D7 | Día de práctica | También cuenta responderle 5 preguntas al profe en el día |

## Restricciones globales

- Rama `profe-chat`, que sale de `fase-1-web`. Al final, PR contra `main` (si la PR #1 todavía no se fusionó, contra `fase-1-web`). A `main` la fusiona Ramiro.
- Node 22. Tests: `npm test`. Build: `npm run build`. GitHub Actions hoy no arranca (`startup_failure`), así que la verificación es local.
- Sin dependencias nuevas. Sin librerías de interfaz.
- Textos de la app en español rioplatense, con voseo, escritos directo en el código (sin capa de traducción).
- Código que ve el alumno: un comentario arriba de cada línea.
- Pantallas idénticas a los bocetos a 390 × 844, con los tokens y las clases de `src/style.css` (skills `app-pantalla` y `clon-fiel`). Lo que no tiene boceto se arma con las piezas de los bocetos y queda anotado en la PR.
- Modelos de Groq solo en `lib/config.js`. Chat: `openai/gpt-oss-120b`.
- Secretos solo en las variables de Vercel o en `.env`. Nunca en el repo.
- Base del navegador: `eterProg`, versión 5.
- La v1 son las Partes I, II, III y VIII (`PARTES_V1` en `src/domain/avance.js`).
- Skills: `ponytail` siempre, `test-driven-development` en `src/domain/`, `systematic-debugging` ante cualquier falla, `verification-before-completion` antes de dar algo por terminado.

## Foco de revisión

1. El modelo devuelve texto sin JSON, JSON roto o JSON dentro de un bloque ```json```: el mensaje igual se muestra como texto y la app no se rompe. Test en la Tarea 3.
2. El modelo «cita» algo que no está en la sección (una paráfrasis o un invento): no aparece la fuente y se ve «Sin cita del manual». Una cita real cortada por el PDF (renglón o guion) sí se encuentra. Test en la Tarea 3.
3. El modelo pide abrir una sección que no existe o que no es de la v1 (`I.99`, `IV.3`): se ignora y el chat sigue en la sección actual. Test en la Tarea 4.
4. Una charla larga sobre la sección más larga de la v1 (II.6, 26 483 caracteres) no supera el tope del servidor (`MAX_INPUT_CHARS`, 120 000): se descartan los mensajes más viejos y nunca el último del alumno. Test en la Tarea 3.
5. Una respuesta del modelo con HTML (`<img src=x onerror=…>`, `<script>`) se muestra como texto y nunca se ejecuta. Test en la Tarea 7.

---

### Tarea 1: Sacar lo de eterIng del cliente

La app tiene que quedar andando como en la Fase 1 (Aprender con la lista de secciones, recorrido de I.7, Progreso), pero sin nada de eterIng.

**Archivos:**
- Borrar: `src/languages.js`, `src/welcome.js`, `src/prompts.js`, `src/session.js`, `src/chat.js` (se rehace en la Tarea 5), `src/i18n.js`, `src/i18n/`, `src/work/`, `src/core/`, `src/ui/work.js`, `src/ui/review.js`, `src/ui/summary.js`, `src/ui/messages.js`, `src/domain/contracts.js`, `src/domain/work-contracts.js`, `src/domain/pronunciation.js`, `src/domain/types.ts`.
- Borrar tests: `tests/contracts.test.js`, `tests/i18n.test.js`, `tests/languages.test.js`, `tests/pronunciation.test.js`, `tests/work.test.js`, `tests/session-machine.test.js`.
- Crear: `src/ui/html.js` (con `escapeHtml` y `escapeAttr`, movidos tal cual desde `messages.js`).
- Reescribir: `index.html`, `src/main.js`.
- Modificar: `src/db.js`, `src/tts.js`, `src/ui/estudio.js`, `src/ui/progress.js`, `src/ui/challenge.js`, `src/style.css`, `public/sw.js` (solo los comentarios que hablan de eterIng), `tests/tts.test.js`.
- Quedan sin tocar: `src/domain/srs.js` (lo usa la Fase 2) y `src/audio.js` (lo cambia la Tarea 8).

**Interfaces:**
- Produce: `escapeHtml(str): string`, `escapeAttr(str): string` en `src/ui/html.js`. `db.js` exporta solo `saveIntento`, `getIntentos`, `filtrarIntentos`, `setSetting`, `getSetting`, `recordPracticeDay`, `getPracticeDates`, `exportAll`, `importAll`.
- `tts.js` exporta `initTTS()`, `speak(texto, velocidad = 0.9)`, `stop()`, `isSpeaking()`, `stripForTts(texto)`. Solo español.

- [ ] **Paso 1:** antes de borrar `src/i18n/es.js`, copiá a `challenge.js` y `progress.js` los textos en español que esas pantallas tomaban de ahí. Después borrá los archivos y los tests de la lista.
- [ ] **Paso 2:** `db.js` a la versión 5. En `onupgradeneeded`, si `oldVersion < 5`, borrá los stores `sessions`, `vocabulary`, `errors`, `exercises` y `saved_lessons`. Una base nueva crea solo `settings`, `intentos` y `challenge_days`. `BACKUP_STORES = ['intentos', 'challenge_days', 'settings']`. `importAll` ignora cualquier otra clave de la copia de seguridad. Borrá las funciones de los stores que se van.
- [ ] **Paso 3:** `tts.js` sin `languages.js` ni `speakMixed`: una sola voz en español. `progress.js` sin vocabulario: el botón «Repasar N tarjetas» no se muestra hasta la Fase 2.
- [ ] **Paso 4:** `index.html` nuevo, solo con: header del boceto 5 (`eterProg` con el punto naranja, «Cambiar tema», «Configuración»), la barra «Secciones» con Aprender y Progreso (D2 y D3), `#pantalla-aprender` (por ahora, la lista de secciones de `estudio.js`), `#estudio-screen`, `#pantalla-progreso` (progreso, reto de 21 días) y el aviso sin conexión. Modal de configuración en español con «Velocidad de la voz» y «Copia de seguridad» (Exportar / Importar). Nada de proveedor, clave, modelo ni idioma.
- [ ] **Paso 5:** `main.js` nuevo, con el cableado de lo de arriba: tema, configuración, pestañas, `initEstudio`, `renderProgress`, `renderChallenge`, copia de seguridad, service worker y aviso sin conexión. Reutilizá `applyTheme`, `initTheme`, `toggleTheme`, el registro del service worker y el aviso sin conexión del `main.js` viejo.
- [ ] **Paso 6:** sacá de `style.css` las clases que ya no usa nadie. Para listarlas:

```bash
grep -oE '\.[a-zA-Z][a-zA-Z0-9_-]+' src/style.css | sort -u | sed 's/^\.//' | while read c; do grep -rq -- "$c" index.html src --include=*.js --include=*.html || echo "$c"; done
```

Esperado al final: la lista queda vacía, salvo clases que el JS arma concatenando (revisalas a mano). Los tokens de `:root` y del tema oscuro no se tocan.
- [ ] **Paso 7:** verificar que no quedó nada de eterIng:

```bash
grep -rniE "vocabular|shadowing|echoing|pronunci|cefr|english|lm studio|x-api-key|ui_lang|i18n|getLanguage" index.html src public
```

Esperado: sin resultados.
- [ ] **Paso 8:** `npm test && npm run build`. Esperado: todo verde.
- [ ] **Paso 9: la base vieja pasa a la nueva sin perder datos.** Con `git worktree add ../viejo fase-1-web`, armá y serví la versión vieja (`npm ci && npm run build && npx vite preview --port 4173 --strictPort`) y respondé un ejercicio de I.7. Cortá, armá esta rama y servila en el mismo puerto. Esperado: Progreso sigue mostrando ese intento y, en DevTools, la base `eterProg` es versión 5 con solo `intentos`, `settings` y `challenge_days`.
- [ ] **Paso 10:** recorrido de I.7 completo a 390 × 844 sin errores en la consola. Commit: `refactor: sacar el código de eterIng que no usa eterProg`.

### Tarea 2: Sacar lo de eterIng del servidor

**Archivos:**
- Modificar: `lib/handlers.js`, `lib/config.js`, `.env.example`, `tests/server.test.js`.

**Interfaces:**
- `/api/chat` siempre usa la clave del servidor (`GROQ_API_KEY`), siempre pasa por el límite de uso y siempre exige un modelo de `ALLOWED_MODELS`.
- `/api/stt` siempre le pide español a Whisper (`language=es`).
- `/api/config` ya no devuelve nada del proveedor local.

- [ ] **Paso 1: tests que fallan** en `tests/server.test.js`:
  - `una clave propia en X-Api-Key no saltea el límite ni la lista de modelos`: un pedido con `X-Api-Key` y un modelo fuera de la lista da 400 o 403, igual que sin el header.
  - `stt siempre pide español a Whisper`: con un `fetch` falso, el `FormData` que sale hacia Groq tiene `language = 'es'` aunque el pedido traiga `X-Stt-Language: en`.
  - `un pedido con X-Provider: local va a Groq`: el `fetch` falso recibe la URL de Groq.
- [ ] **Paso 2:** `npm test`. Esperado: los tres fallan.
- [ ] **Paso 3:** borrá `userKey`, `resolveLocalUrl`, `STT_LANGUAGES` y la lectura de `X-Api-Key`, `X-Provider`, `X-Local-Url` y `X-Stt-Language`. En `config.js`, borrá `localProviderEnabled` y `localHosts`. Los headers de CORS permitidos quedan en `Content-Type, X-Audio-Type`. Borrá los tests de proveedor local y de clave propia. El soporte de imágenes (`VISION_MODEL`) **queda**: lo usa la Fase 4 para leer la captura del aviso.
- [ ] **Paso 4:** en `.env.example`, sacá `ALLOW_LOCAL_PROVIDER`, `LOCAL_LLM_HOSTS` y los comentarios sobre la clave propia de cada usuario.
- [ ] **Paso 5:** `npm test`. Esperado: todo verde. Commit: `refactor(servidor): solo la clave del servidor y Whisper en español`.

### Tarea 3: El profe: instrucciones, contrato y citas

**Archivos:**
- Crear: `src/domain/profe.js`, `tests/profe.test.js`

**Interfaces:**
- Consume: `normalizar(texto)` de `src/domain/contenido.js`.
- Produce:
  - `construirSistema({ seccion: { id, titulo, pagina } | null, texto: string, indice: Array<{ id, parte, titulo }>, perfil: { flojas: string[] } | null }): string`
  - `extraerJson(texto: string): object | null` (es `extractFirstJsonObject` del viejo `contracts.js`, movido acá)
  - `normalizarTurno(crudo: string): { reply: string, evaluacion: { correcto: boolean, detalle: string } | null, cita: { seccion: string, texto: string } | null, accion: { tipo: 'abrir_seccion', seccion: string } | null }`
  - `citaVerificada(cita, textoSeccion: string): boolean` y `PALABRAS_MIN_CITA = 6`
  - `nota(texto: string): string` (devuelve `(Nota de la app: <texto>)`) y `esNota(contenido: string): boolean`
  - `historialParaEnviar(sistema: string, mensajes: Array<{ role, content }>, { max = 20, maxChars = 100_000 } = {}): Array<{ role, content }>`

- [ ] **Paso 1: tests que fallan** (`tests/profe.test.js`):

```js
test('construirSistema trae el índice de la v1, la sección y lo flojo', () => {
  const s = construirSistema({ seccion: { id: 'I.7', titulo: 'React: componentes, JSX, estado y hooks', pagina: 29 }, texto: 'TEXTO DE I.7', indice, perfil: { flojas: ['I.15'] } });
  assert.match(s, /I\.7 · React: componentes, JSX, estado y hooks/);
  assert.ok(!s.includes('IV.1 ·'));
  assert.ok(s.includes('TEXTO DE I.7'));
  assert.match(s, /Flojo en el diagnóstico: I\.15/);
});
test('construirSistema sin sección pide no explicar contenido', () => {
  assert.match(construirSistema({ seccion: null, texto: '', indice, perfil: null }), /Sección actual: ninguna todavía/);
});
test('normalizarTurno lee el JSON completo', () => { /* los cuatro campos, con evaluacion.detalle */ });
test('normalizarTurno con texto sin JSON lo usa como reply', () => {
  assert.deepEqual(normalizarTurno('Hola, che'), { reply: 'Hola, che', evaluacion: null, cita: null, accion: null });
});
test('normalizarTurno encuentra el JSON dentro de ```json y con texto alrededor', () => { /* … */ });
test('normalizarTurno descarta evaluacion sin booleano y accion de otro tipo', () => { /* correcto: "sí" → null; tipo: "borrar" → null */ });
test('citaVerificada encuentra una cita cortada por el PDF', () => {
  assert.ok(citaVerificada({ seccion: 'II.3', texto: 'supera el margen permitido de cinco minutos para la respuesta' }, 'supera el margen per-\n   mitido de cinco minutos para la respuesta'));
});
test('citaVerificada rechaza una paráfrasis y una cita corta', () => {
  assert.ok(!citaVerificada({ seccion: 'I.7', texto: 'el estado es la memoria del componente de React' }, 'useState guarda el valor entre renders'));
  assert.ok(!citaVerificada({ seccion: 'I.7', texto: 'el estado' }, 'el estado cambia'));
});
test('historialParaEnviar no pasa el tope con la sección más larga', () => {
  const sistema = 'x'.repeat(30_500);
  const mensajes = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: String(i).padEnd(3_000, '.') }));
  const out = historialParaEnviar(sistema, mensajes);
  assert.equal(out[0].role, 'system');
  assert.equal(out.at(-1), mensajes.at(-1));
  assert.ok(out.length <= 21);
  assert.ok(out.reduce((n, m) => n + m.content.length, 0) <= 100_000);
});
```

`indice` es `contenido/manual/indice.json` leído con `fs`.

- [ ] **Paso 2:** `npm test`. Esperado: fallan porque `profe.js` no existe.
- [ ] **Paso 3:** implementá `profe.js`. El texto de `construirSistema` es este; respetá el contenido y el orden:

```text
Sos el profe de eterProg. Enseñás programación y preparás para entrevistas con un solo libro: el Tech Career Manual, Edición 05.

Reglas
1. Enseñá solo con el texto de la sección de abajo. Si te preguntan algo que no está ahí, decilo y, si el índice muestra la sección que lo trata, nombrala con su id.
2. Si algo no está en el manual, decí «Eso no está en el manual». No lo completes con lo que sabés. Nunca contradigas el manual.
3. Español rioplatense, con voseo. Frases de menos de 25 palabras. Una idea por mensaje.
4. Terminá cada mensaje con una sola pregunta o una propuesta concreta.
5. Si el alumno respondió una pregunta tuya, evaluala en "evaluacion": "correcto" en true o false y, en "detalle", la corrección o el matiz, con el manual.
6. Cuando expliques o corrijas, copiá en "cita" un fragmento literal de la sección, de 6 a 30 palabras, sin cambiar ni una letra.
7. Código: un bloque ``` con el lenguaje y un comentario arriba de cada línea.
8. Los mensajes que empiezan con «(Nota de la app:» son de la app, no del alumno. Seguilos y no los menciones.
9. Si el alumno pide otro tema que está en el índice, poné su id en "accion".

Respondé solo con este JSON, sin texto antes ni después:
{"reply": "…", "evaluacion": null, "cita": null, "accion": null}
evaluacion: null o {"correcto": true|false, "detalle": "…"}
cita: null o {"seccion": "<id>", "texto": "<fragmento literal>"}
accion: null o {"tipo": "abrir_seccion", "seccion": "<id>"}

Índice de la v1 (id · título)
<una línea «id · título» por cada entrada de PARTES_V1>

Alumno
<«Flojo en el diagnóstico: I.15, II.3» o «Sin diagnóstico todavía.»>

<«Sección actual: I.7 · React: componentes, JSX, estado y hooks (p. 29)» y abajo el texto completo,
 o «Sección actual: ninguna todavía. No expliques contenido: ayudá a elegir un tema.»>
```

`citaVerificada`: `normalizar(texto).includes(normalizar(cita.texto))` y al menos `PALABRAS_MIN_CITA` palabras. `historialParaEnviar`: el sistema primero, después los últimos `max` mensajes; mientras el total pase `maxChars`, saca el más viejo después del sistema, pero nunca el último mensaje.
- [ ] **Paso 4:** `npm test`. Esperado: todo verde. Commit: `feat(profe): instrucciones, contrato JSON y citas verificadas`.

### Tarea 4: El recorrido: diagnóstico, temas y sección siguiente

**Archivos:**
- Crear: `src/domain/sesion.js`, `tests/sesion.test.js`
- Modificar: `src/domain/avance.js`, `tests/avance.test.js`

**Interfaces:**
- Tipos: `Estado = { modo: 'diagnostico' | 'tema' | 'estudio', paso: number, seccion: string | null, tema: string | null, resultados: Array<{ seccion: string, correcto: boolean }> }` y `Perfil = { fecha: string, resultados: Array<{ seccion, correcto }>, flojas: string[] }`.
- Produce en `sesion.js`:
  - `TEMAS: Array<{ id, nombre, secciones: string[] }>`, en el orden del boceto 1 (React, Python, Soporte IT, Lógica, Problemas de negocio, Entrevista) y con las secciones de D6
  - `DIAGNOSTICO = ['I.2', 'I.4', 'I.9', 'I.15', 'II.3']` (D5) y `RESPUESTAS_PARA_DIA = 5` (D7)
  - `estadoInicial(perfil: Perfil | null): Estado`
  - `alEvaluar(estado: Estado, correcto: boolean, ahora = new Date()): { estado: Estado, perfil: Perfil | null }` (`perfil` vale algo solo al cerrar el diagnóstico)
  - `siguienteSeccion(temaId: string, { dominadas: string[], flojas: string[] }): string`
  - `alElegirTema(estado, temaId, { dominadas, flojas }): Estado`
  - `alAbrirSeccion(estado, id: string, indice): Estado | null`
  - `notaDeArranque(estado: Estado, { datos, contenidos, perfil }): string`, `notaFinDiagnostico(perfil: Perfil, datos): string`, `notaDeEstudio(id: string, resultado: { bien, total, fallados: string[] }, contenidos): string`
  - `respuestasAlProfeHoy(intentos, hoy = new Date()): number`
- Produce en `avance.js`:
  - `CORRECTAS_PARA_DOMINAR = 3` (D4)
  - `seccionDominada(id: string, contenidos, intentos): boolean` (con contenido: `seccionCompleta`; sin contenido: al menos 3 intentos correctos con `ejercicio === \`${id}-profe\``)
  - `resultadoDeCorrida(intentos: Array<{ ejercicio, correcto }>): { bien: number, total: number, fallados: string[] }` (`bien`: ejercicios cuyo primer intento salió bien; `total`: ejercicios distintos; `fallados`: los que salieron mal la primera vez)
  - `avancePorParte` pasa a contar con `seccionDominada`.

- [ ] **Paso 1: tests que fallan** (`tests/sesion.test.js` y `tests/avance.test.js`):
  - `todas las secciones de TEMAS y DIAGNOSTICO existen y son de la v1` (contra `indice.json` y `PARTES_V1`).
  - `estadoInicial sin perfil arranca el diagnóstico en I.2`: `{ modo: 'diagnostico', paso: 0, seccion: 'I.2', tema: null, resultados: [] }`. Con perfil: `modo: 'tema'`, `seccion: null`.
  - `cinco evaluaciones cierran el diagnóstico`: con `[true, true, true, false, false]`, la quinta devuelve un perfil con 5 resultados y `flojas: ['I.15', 'II.3']`, y el estado pasa a `modo: 'tema'`. Las cuatro primeras devuelven `perfil: null`.
  - `alEvaluar fuera del diagnóstico no cambia el estado`.
  - `siguienteSeccion prioriza lo flojo`: `('logica', { dominadas: [], flojas: ['I.4'] })` → `'I.4'`; `('react', { dominadas: ['I.7'], flojas: [] })` → `'I.8'`; `('react', { dominadas: ['I.7', 'I.8'], flojas: [] })` → `'I.7'` (todo dominado: vuelve a la primera para repasar).
  - `alAbrirSeccion ignora ids fuera de la v1`: `'IV.3'` y `'I.99'` → `null`; `'I.16'` → `modo: 'estudio'`, `seccion: 'I.16'`.
  - `notaDeArranque`: en el diagnóstico, paso 0, incluye `pregunta 1 de 5` y `Saludá`; en el paso 3, `pregunta 4 de 5` y no `Saludá`; en estudio sobre I.7 (con contenido), incluye `6 cartas y 8 ejercicios`.
  - `notaDeEstudio` incluye `6 de 8` y el texto de la pregunta del ejercicio fallado.
  - `respuestasAlProfeHoy` cuenta solo los intentos `*-profe` de hoy.
  - `seccionDominada`: I.7 sin intentos → `false`; I.2 con 3 intentos `I.2-profe` correctos → `true`; con 2 → `false`.
  - `avancePorParte cuenta una sección dominada en el chat`.
  - `resultadoDeCorrida`: `[e1 ✓, e2 ✗, e2 ✓, e3 ✓]` → `{ bien: 2, total: 3, fallados: ['e2'] }`.
- [ ] **Paso 2:** `npm test`. Esperado: fallan los nuevos.
- [ ] **Paso 3:** implementá. Las notas son texto para el profe y llevan estos contenidos:
  - Diagnóstico, paso `k`: `Diagnóstico, pregunta k+1 de 5, sobre <id> · <título>.` En el paso 0 suma `Saludá en una frase y contá que son 5 preguntas cortas para ver por dónde empezar.` Cierra con `Hacé una sola pregunta básica de esta sección y esperá la respuesta.`
  - Fin del diagnóstico: `Terminó el diagnóstico.` más una línea por sección (`<id> <título>: bien` o `flojo`), y `Decile en dos frases qué tiene firme y qué está flojo, y preguntale qué quiere aprender. Todavía no expliques contenido.`
  - Vuelta sin sección (`modo: 'tema'`): `El alumno volvió. Saludalo en una frase y preguntale qué quiere aprender hoy.` Si hay flojas, suma `En el diagnóstico quedaron flojas: <ids>.`
  - Estudio: `Pasamos a <id> · <título>.` Si hay tema, `Tema: <nombre>.` Sigue `Presentá la sección en dos o tres frases y hacé una pregunta para ver qué sabe.` Si la sección tiene contenido, `Esta sección tiene N cartas y M ejercicios listos en la app: ofrecé abrirlos.`
  - Vuelta de las cartas: `Volvió de las cartas y ejercicios de <id>: <bien> de <total> bien al primer intento.` Si hubo fallados, `Le costaron: <pregunta o texto de cada ejercicio>.` Cierra con `Comentá el resultado en una frase y proponé el paso siguiente.`
- [ ] **Paso 4:** `npm test`. Esperado: todo verde. Commit: `feat(sesion): diagnóstico, temas y sección siguiente`.

### Tarea 5: Cliente del chat y texto del manual

**Archivos:**
- Crear: `src/chat.js` (nuevo, sin nada del viejo), `src/manual.js`, `tests/chat.test.js`

**Interfaces:**
- Consume: `apiUrl` (`src/api.js`), `parseSseChunk` y `extractPartialReply` (`src/domain/stream.js`).
- Produce:
  - `enviar(mensajes: Array<{ role, content }>, onParcial?: (reply: string) => void, { modelo = 'openai/gpt-oss-120b', timeoutMs = 45_000 } = {}): Promise<string>`. Hace `POST /api/chat` con `{ model, messages, temperature: 0.4, max_tokens: 1200, stream: true }`, llama a `onParcial(extractPartialReply(acumulado))` en cada trozo y devuelve el texto completo. Si falla, lanza `Error(mensajeDeError(…))`.
  - `mensajeDeError(motivo: number | 'red' | 'tiempo'): string`
  - `manual.js`: `DATOS` (de `indice.json`, por id), `INDICE_V1` (solo `PARTES_V1`), `textoSeccion(id: string): Promise<string>` con `import.meta.glob('../contenido/manual/secciones/*.txt', { query: '?raw', import: 'default' })`, sin `eager` (cada sección baja solo cuando se usa). Un id desconocido rechaza la promesa.

- [ ] **Paso 1: tests que fallan** (`tests/chat.test.js`):
  - `enviar junta los deltas y avisa el reply parcial`: reemplazá `globalThis.fetch` por uno que devuelve un `Response` con un `ReadableStream` de tres eventos SSE que arman `{"reply":"Hola, che"}`. Esperado: devuelve el JSON completo, el último `onParcial` recibe `'Hola, che'` y el cuerpo enviado tiene `stream: true` y `model: 'openai/gpt-oss-120b'`.
  - `enviar con 429 lanza el mensaje de espera`.
  - `mensajeDeError`: `'red'` → `'Sin conexión: el profe necesita internet. Las cartas y los ejercicios siguen andando.'`; `'tiempo'` → `'El profe tardó demasiado. Probá de nuevo.'`; `429` → `'El profe está con muchas preguntas. Esperá un minuto y probá de nuevo.'`; `413` → `'La charla quedó muy larga. Empezá de nuevo desde un tema.'`; cualquier otro número `n` → `'El profe no está disponible ahora (error n).'`.
- [ ] **Paso 2:** `npm test`. Esperado: fallan.
- [ ] **Paso 3:** implementá `chat.js` (el corte por tiempo y la lectura del stream se pueden tomar del `chat.js` viejo, en el historial de git) y `manual.js`.
- [ ] **Paso 4:** `npm test && npm run build`. Esperado: verde, y `ls dist/assets/*.js | wc -l` da al menos 125 (un archivo por sección más el de la app). Commit: `feat(chat): cliente con streaming y texto del manual por sección`.

### Tarea 6: Cartas y ejercicios con salida al chat (bocetos 2 a 4)

**Archivos:**
- Modificar: `src/ui/estudio.js`, `src/style.css`, `index.html` (header del estudio)

**Interfaces:**
- Consume: `resultadoDeCorrida` (Tarea 4).
- Produce: `initEstudio(listaRoot: HTMLElement, root: HTMLElement, { speak, stop, onPracticeDay, alSalir }): { abrirSeccion(id: string): void, seguir(): boolean }`.
  - Sale el cierre «Sección terminada / Volver a las secciones». La lista de secciones (`listaRoot`) queda hasta la Tarea 7, para poder probar esta tarea.
  - `alSalir(evento)`, con `evento = { tipo: 'volver' | 'preguntar' | 'terminar' | 'progreso', seccion: string, carta?: { id, titulo }, resultado?: { bien, total, fallados } }`.
  - `seguir()` retoma donde quedó una sección pausada con «Volver al chat». Devuelve `false` si no hay ninguna.

- [ ] **Paso 1:** header del estudio igual al de los bocetos 2 a 4: cronómetro, «Volver al chat» (`tipo: 'volver'`, la sección queda pausada) y «Terminar sesión» (`tipo: 'terminar'`, con el resultado hasta ahí).
- [ ] **Paso 2:** en la carta (boceto 2), botón «Preguntarle al profe» (`tipo: 'preguntar'`, con la carta) entre «Escuchar» y «Siguiente».
- [ ] **Paso 3:** en el panel de acierto del **último** ejercicio (boceto 4), el botón dice «Terminar y ver mi progreso» (`tipo: 'progreso'`, con el resultado). `onPracticeDay()` se sigue llamando al terminar la sección, como hoy.
- [ ] **Paso 4:** `npm test && npm run build`. Recorré I.7 en el navegador a 390 × 844 y compará con los bocetos 2, 3 y 4. Mientras no exista el chat, `alSalir` vuelve a la lista y hace un `console.log` del evento: es provisorio y lo reemplaza la Tarea 7. Esperado: cada salida loguea su evento con el resultado correcto y no hay errores en la consola. Commit: `feat(estudio): salidas al chat desde cartas y ejercicios`.

### Tarea 7: Pantalla del chat (boceto 1)

**Archivos:**
- Crear: `src/ui/chat.js`, `tests/html.test.js`
- Modificar: `src/ui/html.js`, `index.html` (`#pantalla-aprender` pasa a ser el chat), `src/main.js`, `src/style.css`

**Interfaces:**
- Consume: todo lo de las Tareas 3 a 6, más `getIntentos`, `saveIntento`, `getSetting` y `setSetting` de `db.js` y `CONTENIDOS` de `estudio.js`. El día de práctica lo registra `main.js` cuando el chat llama a `alDiaDePractica()`.
- Modifica: `initEstudio(root, { speak, stop, onPracticeDay, alSalir })`, sin `listaRoot`. Se borra la lista de secciones de `estudio.js`, porque el chat la reemplaza.
- Produce:
  - `textoAHtml(texto: string): string` en `html.js`. Escapa todo. Los bloques con ``` van a `<pre><code>` con el fondo oscuro de la carta, el `código` en línea va a `<code>`, una línea en blanco separa `<p>` y un salto simple es `<br>`.
  - `initChat(root: HTMLElement, { estudio: { abrirSeccion, seguir }, voz: { hablar(texto): void, callar(): void }, alDiaDePractica(): void, irAProgreso(): void }): { arrancar(): Promise<void>, volverDeEstudio(evento): void }`
- Ajustes guardados con `setSetting`: `perfil` (Perfil) y `ultima_seccion` (id).

- [ ] **Paso 1: tests que fallan** (`tests/html.test.js`):
  - `textoAHtml escapa HTML del modelo`: `'<img src=x onerror=alert(1)>'` → contiene `&lt;img` y no contiene `<img`.
  - `textoAHtml arma bloques de código escapados`: ```` '```js\n// suma\nconst a = 1 < 2;\n```' ```` → contiene `<pre><code` y `1 &lt; 2`.
  - `textoAHtml pasa el código en línea y los párrafos`.
- [ ] **Paso 2:** `npm test` (fallan); implementá `textoAHtml`; `npm test` (pasan).
- [ ] **Paso 3: la pantalla, idéntica al boceto 1.** Header: `eterProg.`, cronómetro, «Cambiar tema», «Configuración». Debajo, la barra de pestañas (D2). En el diagnóstico, la fila «Diagnóstico» con la barra y `k/5`, y la etiqueta «Pregunta k de 5» arriba de la pregunta del profe. Mensaje del profe: texto (`textoAHtml`); si hay `evaluacion`, el recuadro con borde verde y la etiqueta «Correcto» (o «No exactamente», con el color de error de los tokens) seguida del `detalle`; la fuente con ícono de libro («Manual · <id> · p. <página>», que al tocarla muestra la cita) o «Sin cita del manual»; y el botón «Escuchar». Chips de los temas. Barra de entrada: «Hablar» (48 px, se conecta en la Tarea 8), «Escribí tu respuesta…» y «Enviar» (44 px).
- [ ] **Paso 4: el flujo.** Lo decide `sesion.js`; `chat.js` (pantalla) solo hace entrada y salida:
  1. `arrancar()`: lee `perfil`, arma `estadoInicial`, carga el texto de la sección, arma el sistema con `construirSistema` y le manda al profe `nota(notaDeArranque(…))`. Las notas no se muestran en pantalla.
  2. Cada respuesta del profe se muestra mientras llega (`onParcial`) y después se pasa por `normalizarTurno`. En el historial se guarda solo `reply`, nunca el JSON.
  3. Con `evaluacion`: `saveIntento({ seccion, ejercicio: \`${seccion}-profe\`, correcto, fecha })`, después `alEvaluar`. Si devuelve perfil: `setSetting('perfil', perfil)` y mandá `nota(notaFinDiagnostico(…))`. Si `respuestasAlProfeHoy` llega a `RESPUESTAS_PARA_DIA`, llamá `alDiaDePractica()` una sola vez en el día.
  4. Con `accion`: `alAbrirSeccion`. Si no da `null`, cargá esa sección, guardá `ultima_seccion` y mandá la nota de arranque. Si da `null`, no hagas nada.
  5. Chip de tema: `alElegirTema` con `dominadas` (de `seccionDominada`) y `flojas` (del perfil), y después igual que en el punto 4. Si hay `ultima_seccion`, agregá un chip «Seguir con <id> · <título>».
  6. Si la sección actual tiene contenido, el mensaje del profe lleva «Abrir las cartas (N)», que llama a `estudio.abrirSeccion`. Si `estudio.seguir` tiene algo pausado, el botón dice «Seguir con las cartas».
  7. `volverDeEstudio(evento)`: con `volver` no pasa nada; con `preguntar`, el input queda con `Sobre «<título de la carta>»: ` y el foco; con `terminar`, se manda `nota(notaDeEstudio(…))`; con `progreso`, se manda esa misma nota y se llama a `irAProgreso()`.
  8. Si `enviar` falla: un mensaje en gris con el texto del error y «Reintentar», que vuelve a mandar lo mismo sin duplicarlo en el historial. Sin conexión (`navigator.onLine === false` o error de red): se muestra `mensajeDeError('red')` y un chip «Abrir las cartas de <id>» por cada sección de `CONTENIDOS`.
- [ ] **Paso 5:** cronómetro en el header del chat y del estudio. Cuenta desde que se abre Aprender.
- [ ] **Paso 6:** `npm test && npm run build`. Con `GROQ_API_KEY` en `.env` y `npm run dev`, hacé el diagnóstico entero, elegí React, abrí las cartas de I.7, terminá y volvé al chat. Esperado: las citas verificadas muestran «Manual · …», el resumen del diagnóstico nombra lo flojo, el profe comenta el resultado de las cartas y no hay errores en la consola. Si tu sesión no tiene la clave, verificá el camino sin conexión y el de error (servidor sin clave) y dejá el recorrido con Groq para la Tarea 9, anotado en la PR. Capturas a 390 × 844 comparadas con el boceto 1. Commit: `feat(chat): el profe en el chat con diagnóstico, temas y citas`.

### Tarea 8: Voz

**Archivos:**
- Modificar: `src/tts.js`, `src/audio.js`, `src/ui/chat.js`, `src/main.js`, `index.html` (configuración), `tests/tts.test.js`

**Interfaces:**
- Produce: `elegirVoz(voces: Array<{ lang, name }>): { lang, name } | null` en `tts.js` (prefiere `es-AR`, después `es-419`, `es-US` y `es-ES`, y si no, cualquier `es-*`). `stripForTts` además saca los bloques de código y el código en línea.
- `audio.js` queda con `initAudio()`, `startRecording()`, `stopRecording(): Promise<Blob>`, `isRecording()`, `releaseAudio()` y `transcribe(blob): Promise<string>`. Sin Web Speech y sin idioma (el servidor ya fuerza español).
- Ajustes: `voz_profe` (por defecto `true`) y `voz_velocidad` (por defecto `0.9`).

- [ ] **Paso 1: tests que fallan** en `tests/tts.test.js`:
  - `elegirVoz prefiere es-AR`, `elegirVoz cae en es-ES` y `elegirVoz sin voces en español devuelve null`.
  - `stripForTts no lee código`: en `'Mirá:\n```js\nconst a = 1;\n```\nListo'` no queda `const`.
- [ ] **Paso 2:** `npm test` (fallan); implementá; `npm test` (pasan).
- [ ] **Paso 3:** en el chat, cada `reply` del profe se lee en voz alta si `voz_profe` está activo, y «Escuchar» lo repite. En la configuración, «Voz del profe» (si está apagada, queda solo el texto) y «Velocidad de la voz».
- [ ] **Paso 4:** «Hablar»: un toque empieza a grabar (el botón muestra que escucha), otro toque corta, transcribe y manda el texto como mensaje del alumno. Corta solo a los 60 segundos. Si el profe está hablando, primero lo calla. Sin permiso de micrófono, el chat muestra «No pude usar el micrófono. Escribí tu respuesta.» y el botón queda desactivado. En las pantallas de estudio no hay micrófono: los ejercicios de código nunca van por voz.
- [ ] **Paso 5:** `npm test && npm run build`, y probá en Chrome de escritorio la voz del profe y el dictado (dictado solo con la clave). Commit: `feat(voz): el profe habla y el alumno dicta en español`.

### Tarea 9: Groq de verdad, documentación y PR

**Archivos:**
- Modificar: `docs/roadmap.md`, `CLAUDE.md`, `CONTEXT.md`, `src/CLAUDE.md`, y `lib/handlers.js` si Groq rechaza las opciones de `groqModelOptions`.

- [ ] **Paso 1 (Ramiro):** en Vercel, proyecto `eterprog-web` → Settings → Environment Variables, cargar `GROQ_API_KEY` para Production y Preview. La protección de Vercel (Vercel Authentication) queda prendida: es lo que impide que un desconocido use la clave. Mientras esté prendida, no hace falta Upstash.
- [ ] **Paso 2:** probá `groqModelOptions` contra Groq real (nunca se probó): un pedido a `/api/chat` con `openai/gpt-oss-120b` en `npm run dev`, con la clave en `.env`. Esperado: 200 y texto en streaming. Si Groq rechaza `reasoning_effort` o `include_reasoning`, corregilo con `systematic-debugging` y sumá un test en `tests/server.test.js`.
- [ ] **Paso 3:** recorrido completo en el deploy de la rama (preview de Vercel), en Chrome de celular o en el modo celular de DevTools: diagnóstico, tema, cartas de I.7, vuelta al chat, Progreso. Capturas de los bocetos 1 a 5 para la PR.
- [ ] **Paso 4:** documentación. Roadmap: tildá en la Fase 3, con fecha y evidencia, «Chat con el profe…», «Diagnóstico inicial y elección de tema» y «Voz…», y cambiá «Proyecto `eterprog` en Vercel» por `eterprog-web`. `CONTEXT.md`: «Base: copia de eterIng» pasa a decir que de eterIng se toma solo el estilo. `src/CLAUDE.md`: actualizá «Qué hay acá» (sin `core/`, `work/` ni `i18n/`; con `chat.js`, `manual.js`, `ui/chat.js`, `domain/profe.js` y `domain/sesion.js`).
- [ ] **Paso 5:** `npm test && npm run build`. Push de `profe-chat` y PR contra `main` (o contra `fase-1-web` si la PR #1 sigue abierta), con lo hecho, las capturas, lo que quedó sin probar y las decisiones D1 a D7 tal como se usaron.

## Fuera de este plan

Las tarjetas de repaso y la pestaña Repaso (Fase 2), el contenido de las otras 57 secciones (Fase 2), la regla de «Para reforzar» (abierta), las entrevistas y la pestaña Practicar (Fase 4), los exámenes (Fase 5), el APK y Gemma.
