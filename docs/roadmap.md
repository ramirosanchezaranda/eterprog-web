# Roadmap de eterProg

Cada fase deja algo que se puede usar en el celular. La v1 queda completa al cerrar la Fase 4. Una tarea se tilda con la fecha y la evidencia (commit, test o captura).

## Fase 0 · Oficina del proyecto

- [x] Repo con mapa de áreas, contexto, skills y reglas (2026-12-14)
- [x] Manual partido en 124 secciones con índice (`contenido/manual/`, 2026-12-14)
- [x] Diseño aprobado (`docs/diseno.md`, 2026-12-14)

## Fase 1 · Estudio sin IA, en el APK

Plan: `docs/plans/2026-12-14-fase-1-estudio.md`. Se usa sin internet y sin clave de Groq.

- [x] Base copiada de eterIng y renombrada (2026-12-14, commit fa7fced)
- [x] Formato de contenido y verificador de citas (2026-12-14, 2ace70a, tests/contenido.test.js)
- [x] Corrección de ejercicios (2026-12-14, adbcb5c, tests/ejercicios.test.js)
- [x] Contenido de la sección I.7 (React) (2026-12-14, 0d5d0ae, `verificar.mjs I.7`: OK; falta el OK de Ramiro a la muestra)
- [x] Avance por parte y datos del dashboard (2026-12-14, ff54803, tests/avance.test.js)
- [x] Pantallas de estudio: elegir sección, cartas y ejercicios (2026-12-14, c80d4fb, recorrido completo de I.7 en Chrome a 390 × 844)
- [x] Dashboard de progreso (2026-12-14, 79f07c9, capturas comparadas con el boceto 5)
- [x] Quitar lo de eterIng que eterProg no usa (2026-12-14, bcd94e2)
- [x] Proyecto Android con Capacitor 8 (2026-12-14, cb75389, `cap sync android` OK)
- [ ] APK instalado en el celular (Ramiro, skill `app-apk`)

## Web (repo `eterprog-web`)

- [x] App de la Fase 1 portada sin Capacitor (2026-12-15, `npm test` y `npm run build` verdes)
- [x] Deploy en Vercel (2026-12-15, proyecto `eterprog-web`, `eterprog-web.vercel.app`, deployment `dpl_F8Ger5ihge9he6FXB6LHvTyS2T9Y` en READY; sirve el mismo bundle que el build local)
- [x] Rediseño con tarjetas, sombras, vidrio y movimiento; se saca Practicar (2026-12-15, rama `rediseno-tarjetas`; `npm test` 125/125, `vite build` OK; recorrido en Chromium a 390 × 844 en claro y oscuro, con movimiento reducido y sin red; bocetos aprobados por Ramiro; falta probarlo en Safari y en el WebView del OPPO)
- [ ] Probar en Chrome y Safari, PC y celular: voz y service worker sin internet
- [ ] Decidir la fuente de verdad del contenido entre `eterprog` y `eterprog-web`

## Fase 2 · Contenido de la v1

- [ ] Las 58 secciones de las Partes I, II, III y VIII
  - [x] I.17 · Testing moderno, con TDD (2026-12-27, `verificar.mjs` OK)
- [x] CL.1 · Código limpio, primer apunte propio (2026-12-27, `verificar.mjs` OK)
- [x] Tema «IA y agentes»: VII.2, VII.3, VII.6, VII.7, VII.8 y AG.1, y cursos de Anthropic en Biblioteca (2026-12-29, `npm test` verde)
- [ ] Tarjetas de repaso de las Partes II, III y VIII, sacadas del manual, en el repaso espaciado
- [ ] «Para reforzar» conectado al repaso

## Fase 3 · El profe

- [ ] Proyecto `eterprog-web` en Vercel con su clave de Groq (falta cargar `GROQ_API_KEY`: la carga Ramiro)
- [x] Chat con el profe que usa la sección como contexto y no inventa (2026-12-15, `src/ui/chat.js`, `domain/profe.js`; `npm test` 114/114; recorrido en el navegador con `/api/chat` simulado, citas verificadas contra el texto de la sección; falta probarlo contra Groq real)
- [x] Diagnóstico inicial y elección de tema (2026-12-15, `domain/sesion.js` con test; diagnóstico de 5 preguntas y 6 temas recorridos en el navegador con el servidor simulado; falta probarlo con Groq real)
- [x] Voz: el profe habla y las preguntas teóricas se responden hablando (2026-12-15, `tts.js` con `elegirVoz` y `audio.js`; dictado de un toque, corte a los 60 s y sin permiso probados en Chromium con micrófono falso y `/api/stt` simulado; falta probar la voz real y Whisper con clave, y en Safari y celular)

## Fase 4 · Entrevistas (cierra la v1)

- [ ] Captura del aviso y CV: requisitos para confirmar
- [ ] Búsqueda de información de la empresa, con fuentes
- [ ] Comparación del aviso con el progreso
- [ ] Entrevista por voz en tres bloques y devolución con nota

## Fase 5 · Exámenes

- [ ] Checkpoint de cada parte como examen dentro de la app, con el tiempo que indica el manual
- [ ] Corrección: lo cerrado con el código, lo abierto con IA y rúbrica
- [ ] Resultado de cada examen en el dashboard

## Después

- [ ] Gemma 4 en el teléfono (medir antes en el Reno12 F)
- [ ] Partes IV a VII
- [ ] Cursos de Lógica y Matemáticas de AutoCompleteHelp, marcados como fuera del manual

## System Design de ByteByteGo (plan 2026-12-17)

- [ ] Sin profe, la sesión lleva a las cartas
- [x] ~~Web cerrada~~ Contraseña opcional (`ACCESO_CODIGO`); por decisión de Ramiro la web queda abierta (2026-12-17, PR #8 y rama `traduccion`)
- [x] Biblioteca: 213 artículos, 224 diagramas, buscador y lector (2026-12-17, PR #8; `npm test` 153/153; recorrido en Chromium claro y oscuro)
- [ ] Traducción al español (lista para lanzar con «TRADUCIR»)
- [x] Profe de System Design con citas de ByteByteGo verificadas (2026-12-17, PR #8)
- [ ] Cartas y ejercicios por tandas de 10
- [ ] Preguntas de system design en la entrevista (con la Fase 4)
