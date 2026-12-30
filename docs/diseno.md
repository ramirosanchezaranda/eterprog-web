# eterProg · diseño

Aprobado por Ramiro el 2026-12-14. Desde ahora este archivo es la fuente de verdad; la versión con comentarios del día está en https://claude.ai/artifact/NZoWeQ7CWhdJh9oKQRdnHa.

## Qué es y por qué existe

eterProg es una app para Android (APK) donde un profe de IA te enseña programación y te prepara para entrevistas. Su única base es el Tech Career Manual, Edición 05.

- Para quién: para Ramiro, como herramienta de estudio propia.
- Por qué: para estudiar el manual de forma activa, con preguntas, ejercicios y voz, y no solo leerlo. También para practicar entrevistas reales a partir del aviso de un puesto.
- Forma: la misma idea y el mismo estilo visual que eterIng (un chat con un profe que habla), más ejercicios al estilo Duolingo y un dashboard de progreso.
- Lugar en los proyectos: eterProg pasa a ser el proyecto principal. AutoCompleteHelp se discontinúa y lo que sirva se suma a eterProg.

Bocetos de las cinco pantallas: https://claude.ai/artifact/HDwgcvD1qGHoLjcngWjU7j. La interfaz se construye igual a ellos, con el estilo visual de eterIng.

## Objetivos, no objetivos y anti-objetivos

La primera versión está lista cuando Ramiro puede estudiar las Partes I, II, III y VIII del manual y hacer una entrevista de práctica desde su celular.

Objetivos
1. Recorrer el manual en sesiones cortas: diagnóstico, elección de tema, cartas, ejercicios y repaso.
2. Practicar entrevistas a partir de la captura de un aviso, con habilidades blandas, técnicas y del día a día, y una devolución al final.
3. Ver el avance en cada parte del manual y saber qué reforzar.
4. Funcionar como APK en el OPPO Reno12 F 5G, con las lecciones disponibles sin internet.

No objetivos (propuesta de Claude)
- Cuentas de usuario, inicio de sesión o sincronización en la nube.
- Publicación en Play Store o versión para iPhone.
- Uso por varias personas.

Anti-objetivos: lo que la haría fracasar aunque funcione.
- Que el profe invente o contradiga contenido del manual. El manual es la base de toda la app.
- Que se aleje del concepto y del estilo visual de eterIng.
- Que los ejercicios de código dependan de la voz.
- Que sea un lector del manual en el celular, sin práctica activa (propuesta de Claude).

## La experiencia

Todo pasa en una conversación con el profe. Las cartas, los ejercicios y las entrevistas aparecen dentro de ese chat.

Los temas llevan a partes del manual (propuesta de Claude): React, Python y Lógica, a la Parte I; Soporte IT, a la Parte II; Problemas de negocio, a la Parte III. El progreso se mide por parte.

### Sesión de estudio
1. Diagnóstico: el profe pregunta nociones básicas. Supuesto: solo la primera vez, como la prueba de nivel de Duolingo.
2. Elección de tema: el profe pregunta qué proyecto o tecnología querés aprender. Opciones de los bocetos: React, Python, Soporte IT, Lógica, Problemas de negocio y Entrevista.
3. Cartas para leer: concepto, ejemplo de código, analogía y la sección del manual de donde sale. En medio de una carta se le puede preguntar al profe.
4. Ejercicios estilo Duolingo: elegir la correcta, completar la frase y completar el código para obtener un resultado, con fichas o teclado. Todo el código lleva un comentario arriba de cada línea, y en los ejercicios Ramiro también escribe comentarios.
5. Error: el profe explica por qué y ofrece volver a la carta. Supuesto: lo que fallaste vuelve más tarde en el repaso.

### Voz
- El profe habla en la presentación, en las frases de guía («completemos este ejercicio») y en las preguntas teóricas.
- Las preguntas teóricas se responden hablando o escribiendo.
- Los ejercicios de código se resuelven con fichas o teclado, nunca por voz.
- Supuesto, como en eterIng: un botón silencia al profe y deja subtítulos.

### Entrevista de práctica
1. Ramiro sube la captura del aviso y su CV. El profe extrae los requisitos y se los muestra para confirmar.
2. El profe busca información de la empresa y del puesto, y muestra de dónde la sacó.
3. Compara el aviso con el progreso y ofrece repasar antes lo que falta.
4. Entrevista por voz en tres bloques: habilidades blandas (método STAR), técnicas (la parte del manual que corresponde al puesto) y del día a día (el profe actúa una situación real; en soporte, hace de usuario con un problema).
5. Supuesto: durante la entrevista el profe solo entrevista y guarda las correcciones para el final.
6. Devolución: nota por bloque, qué salió bien y qué mejorar. Los puntos flojos pasan a «Para reforzar» con su sección del manual.

Idioma (propuesta de Claude): la entrevista es en español aunque el aviso esté en inglés.

### Exámenes (después de la v1)
Cada parte del manual cierra con un «checkpoint sin red»: una prueba sin internet ni IA, con tiempo (90 minutos en la Parte II). La app los convierte en exámenes: lo cerrado se corrige con código y lo abierto con IA y una rúbrica. El resultado va al dashboard. La Parte I no tiene checkpoint.

### Problemas de lógica y de negocio
Ramiro los pidió pero no los definió. Propuesta de Claude:
- Lógica: ejercicios de razonamiento y de predecir qué hace un código, con los mismos formatos de la sesión de estudio.
- Negocio: un caso de análisis funcional de la Parte III. El profe hace de cliente con un problema y Ramiro arma requisitos, historias de usuario o un flujo. El profe lo corrige al final.

### Dashboard
Pestañas Inicio, Repaso y Progreso (se sacó «Practicar» el 2026-12-15 [Ramiro]; antes eran Aprender, Practicar, Repaso y Progreso). Progreso muestra la racha, las tarjetas dominadas de 236, el porcentaje de aciertos, el avance en cada parte del manual, los temas para reforzar y el reto de 21 días.

## El manual como base del contenido

Todo lo que la app enseña, pregunta y corrige sale del Tech Career Manual, Edición 05 (diciembre de 2026). Si algo no está en el manual, el profe lo dice en vez de inventarlo.

La v1 trae las Partes I, II, III y VIII (58 secciones); las Partes IV a VII llegan después. Primero se prueba el armado de contenido con una sección (I.7) y después se generan las demás.

Qué trae el manual
- Parte 0 (cómo usarlo) y ocho partes: I Fundamentos de programación, II Soporte técnico e ITSM, III Análisis funcional, IV Diseño de interfaces, V Frontend creativo, VI De local a producción, VII AI engineering y VIII Carrera.
- 37 plantillas y el Cuaderno de consulta rápida.
- Tarjetas de repaso y un checkpoint al final de cada parte, dentro del PDF (sección «Repaso de la Parte …»). También existen en un CSV aparte, que no hace falta.
- Etiquetas de vigencia: P (principios), T (formas de trabajo) y H (datos con fecha y fuente).

Cómo entra a la app (propuesta de Claude)
1. Las cartas y los ejercicios se arman antes, durante el desarrollo, y no en vivo. Cada sección del manual da cartas y ejercicios con su respuesta correcta y la referencia a la sección.
2. Ese contenido se genera con IA, se revisa y viaja dentro del APK como archivos de datos. Así funciona sin internet y siempre igual.
3. Las 236 tarjetas entran como mazo inicial del repaso.
4. Las secciones H muestran la fecha en que se verificó el dato.
5. Cuando el profe conversa, recibe como contexto la sección del manual de la que se está hablando.

Control y actualización (propuesta de Claude)
- Cada carta y cada ejercicio guarda el fragmento literal del manual en el que se basa. Un script comprueba que el fragmento esté en el manual, y Ramiro revisa una muestra.
- Cada sección tiene un identificador fijo (I.7, II.6…), así una edición nueva del manual no borra el progreso ni el repaso.
- Si el manual cambia, se regenera solo lo que cambió. En la v1, el contenido nuevo llega con un APK nuevo.
- En la v1 todo el contenido sale del manual.

El manual está en `contenido/manual/`, partido en 124 secciones con `indice.json`.

## IA en tres capas

Las lecciones funcionan sin internet porque no dependen de ningún modelo. La IA entra solo donde hay que conversar o leer. Ramiro pidió Gemma dentro de la app y decidió sumarlo después de la v1. El reparto en capas es propuesta de Claude.

[Diagrama: eterProg en el celular → (1) Sin IA, en el teléfono, siempre: cartas y ejercicios del manual, corrige opción y completar, repaso/racha/progreso. (2) Gemma 4 E2B en el teléfono, sin internet, más lento: charla sobre las cartas, preguntas teóricas, se descarga una vez 2,58 GB. (3) Nube: Groq vía Vercel, con internet: entrevistas y devolución, lee la captura del aviso, busca datos de la empresa, corrige respuestas largas, voz a texto con Whisper.]

La v1 usa dos capas: sin IA y nube. Sin internet se estudia con cartas, ejercicios y repaso, pero el profe no conversa y no hay entrevistas. Cuando llegue Gemma, el profe va a poder conversar sin internet.
- Sin IA: las cartas y los ejercicios vienen armados. Corregir una opción o un «completá» lo hace el código.
- Gemma en el teléfono: conversa sobre la carta y responde preguntas teóricas cortas. Si en el Reno12 F resulta muy lento, se prueba un modelo más chico o esa tarea pasa a la nube.
- Nube: Groq, a través del servidor de eterIng en Vercel. Hace las entrevistas, lee la captura, corrige respuestas largas y pasa la voz a texto. La búsqueda de la empresa usa un servicio aparte.

## Plataforma y stack

eterProg parte de una copia del código de eterIng, empaquetada como APK con Capacitor. Es decisión de Claude: eterIng ya resuelve el chat, la voz, el repaso y el progreso que pide eterProg.

eterIng hoy: JavaScript sin framework + Vite (index.html, src/main.js, chat.js cliente LLM con streaming, audio.js MediaRecorder + fallback Web Speech, tts.js SpeechSynthesis, db.js IndexedDB, prompts.js con contrato JSON v1.0 estricto validado por domain/contracts.js, work/ con roles y escenarios incluida entrevista y entrevista con nota STAR, lessons/ incluida lectura de foto con modelo de visión, domain/srs.js repaso espaciado, streak.js, progress.js, reto de 21 días), backend en lib/handlers.js (/api/chat, /api/stt con whisper-large-v3 en Groq, /api/config), con api/ para Vercel y server.js Express para dev, rate limit con Upstash/Vercel KV o en memoria. PWA con service worker. Proveedor Groq (clave compartida del servidor o propia) o LM Studio local. Tests con node --test.

Qué se toma de eterIng
| Pieza | En eterIng | En eterProg |
| Interfaz | JavaScript + Vite, tema claro y oscuro, Inter Tight | Igual, con los mismos colores y componentes |
| Chat con el profe | Respuesta en JSON estricto validada en el cliente | Igual, con un contrato nuevo para cartas, ejercicios y devoluciones |
| Voz | Grabación + Whisper en el servidor; voz del navegador para hablar | Igual; dentro del APK hay que verificar micrófono y voz |
| Entrevistas | Modo entrevista y entrevista con nota, con aviso y CV | Base de la entrevista en tres bloques |
| Repaso, racha y reto de 21 días | Repaso espaciado, racha y reto en IndexedDB | Igual, con las 236 tarjetas como mazo inicial |
| Fotos | Lee fotos con un modelo de visión | Base para leer la captura del aviso |
| Servidor | Funciones en Vercel con límite de uso; Groq | Igual; el APK llama a la URL publicada |
| Copia de seguridad | Exportar e importar el progreso | Igual |

Qué se toma de AutoCompleteHelp (propuesta de Claude; Ramiro dijo «lo que sirva»). AutoCompleteHelp es una extensión de VS Code + PWA (React 19 + Vite + CodeMirror 6) para aprender a programar escribiendo cada línea, con cursos sin IA (Fundamentos de programación, Lógica, Matemáticas, Diseño con JavaScript), ejercicios "Arreglá esto" estilo rustlings, proyectos "Explicá el código", ejecución de tests en el navegador.
- Más adelante, el contenido de los cursos de Lógica y Matemáticas, marcado como contenido de fuera del manual.
- El tipo de ejercicio «Arreglá esto» (encontrar y corregir un error), como cuarto formato.
- Queda afuera la extensión de VS Code. El editor de código completo queda para una versión posterior.

Repositorio: `github.com/ramirosanchezaranda/eterprog` (privado).

## Versión web (repo `eterprog-web`)

Fecha: 2026-12-15. Ramiro pidió la misma app en el navegador, en PC y en celular, en un repo aparte.

- Es la app de la Fase 1 sin el envoltorio de Capacitor: se sacan `android/`, `capacitor.config.json`, el workflow del APK y la skill `app-apk`. Todo lo demás (`src/`, `lib/`, `api/`, `contenido/`, `tests/`) se porta sin cambios, con el mismo stack (Vite y JavaScript sin framework). Es el cambio más chico que da una web.
- Se publica en Vercel como sitio estático. Las funciones de `api/` ya están en el repo, pero hasta la Fase 3 no hay clave de Groq y la app no las usa.
- La app llama a `/api/...` en el mismo origen: no hace falta `VITE_API_BASE`.
- Sin internet funciona por el service worker que ya trae `public/sw.js` (propuesta de la especificación).
- Los datos viven en IndexedDB de cada navegador: PC y celular no se comparten salvo con exportar e importar (abierto).
- Fuente de verdad del contenido: **abierto**. Mientras existan los dos repos (`eterprog` y `eterprog-web`), cada sección nueva hay que cargarla en los dos.
- Lo que dice este documento sobre el APK sigue valiendo para el repo `eterprog`.

## Rediseño: el profe en el chat (2026-12-15)

Ramiro, al revisar la web: «se copió demasiado de eterIng; yo lo que quería era el estilo, solamente. Necesito que sea un profesor tipo chat para estudiar programación con el libro». Esta sección reemplaza «Plataforma y stack» en lo que se contradigan. Plan: `docs/plans/2026-12-15-profe-en-el-chat.md`.

**De eterIng queda solo el estilo [Ramiro]:** los tokens y las clases de `src/style.css`, Inter Tight y el tema claro y oscuro. Se borra el código para aprender idiomas: idiomas, pronunciación, vocabulario, modos (charla libre, eco, shadowing, entrevista en inglés), roles de trabajo, traducción de la interfaz, clave propia de Groq y proveedor local. Copiar ese código fue decisión de Claude y queda corregida.

**La pantalla principal es el chat con el profe (boceto 1).** Ramiro ya lo había decidido («todo pasa en una conversación con el profe»), pero la Fase 1 armó la lista de secciones con el menú de eterIng.

**Se conserva lo hecho para eterProg:** el formato de contenido y el verificador de citas, la corrección de ejercicios, el avance por parte, las pantallas de carta y ejercicios (bocetos 2 a 4), Progreso (boceto 5), la racha, el reto de 21 días y el servidor que habla con Groq.

Cómo enseña el profe
- Cada momento de la conversación está anclado en una sección del manual. El profe recibe el texto de esa sección y el índice de la v1, y nada más.
- Si algo no está en la sección, lo dice y nombra la sección del índice que lo trata. Si no está en el manual, dice que no está.
- Cada explicación o corrección trae una cita literal de la sección. La app la busca en el texto del manual: si la encuentra, muestra la fuente («Manual · I.2 · p. 15»); si no, muestra «Sin cita del manual».
- Primera vez: diagnóstico de 5 preguntas, una por sección: I.2, I.4, I.9, I.15 y II.3 **[propuesta]**. Al final, qué está firme, qué está flojo y los temas para elegir.
- Temas → secciones **[propuesta]**: React I.7–I.8; Python I.9–I.11; Lógica I.1–I.5; Soporte IT II.1–II.17; Problemas de negocio III.1–III.10; Entrevista VIII.1–VIII.10, hasta que la Fase 4 traiga la entrevista de práctica. Cualquier otra sección de la v1 se pide escribiendo.
- Dentro de un tema, la próxima sección es la primera floja del diagnóstico y, si no hay, la primera sin dominar.
- Las secciones con cartas y ejercicios (hoy solo I.7) se abren desde el chat y, al terminar, el profe comenta el resultado. Las demás se estudian conversando.
- Cada respuesta que el profe evalúa se guarda como intento (`<id>-profe`). Una sección sin cartas cuenta como dominada con 3 respuestas correctas **[propuesta]**, y así se mueve la barra de su parte en Progreso.
- Cuenta como día de práctica también responderle 5 preguntas al profe en el día **[propuesta]**.
- Voz: como en «Voz», arriba. Whisper siempre en español.
- Sin internet, el chat lo avisa y ofrece las cartas de las secciones que ya están cargadas.

Pantallas
- La barra de pestañas del boceto 5 va también arriba del chat **[propuesta]**: el boceto 1 no muestra cómo llegar a Progreso.
- «Practicar» se saca [Ramiro, 2026-12-15]. Repaso no se muestra hasta la Fase 2 **[propuesta]**: hoy no tiene nada propio de eterProg. La entrevista de práctica (Fase 4) entra por el tema «Entrevista» de Inicio **[propuesta]**.
- Cuando la sección tiene contenido, el mensaje del profe lleva el botón «Abrir las cartas (N)» **[propuesta]**: ningún boceto muestra el paso del chat a la carta.

Stack y repo
- Sigue JavaScript sin framework con Vite y sin librerías nuevas de interfaz (`src/CLAUDE.md`). Pasar a React o Next.js sería otro plan.
- `eterprog-web` pasa a ser la fuente de verdad del producto y del contenido **[propuesta]**. El repo `eterprog` (APK) se congela; más adelante el APK puede envolver esta web con Capacitor.

## Rediseño: tarjetas, sombras y movimiento (2026-12-15)

Ramiro, al ver la PR #2: «eterProg tiene dentro la app de eterIng. Hay que sacar la charla libre y que tenga otro diseño». Pasó tres capturas de referencia (apps de finanzas y fitness: tarjetas grandes y redondeadas, números grandes, barras de porcentaje, barra de navegación flotante). Pidió algo parecido, no una copia, con sombras marcadas y animaciones al cambiar de pantalla y al tocar botones, estilo iOS. Esta sección corrige «Rediseño: el profe en el chat» en lo que se contradigan. Plan: `docs/plans/2026-12-15-rediseno-tarjetas.md`.

**Decidido [Ramiro]**
- Paleta y tipografía: las de hoy (tokens de `src/style.css`: naranja `#f47520`, Inter Tight, tema claro y oscuro). Las capturas guían solo la forma.
- Animaciones con la View Transitions API y CSS puro. Sin librerías de animación: se descartó Motion.
- Sombras marcadas y movimiento en los cambios de pantalla y en cada toque.

**«Charla libre» [Ramiro, con captura de producción]**: era el modo de práctica de eterIng (Charla libre, Entrevista en inglés, Repetición, Shadowing, Idioma, «El tutor habla»). Ese código ya se borró en la rama `profe-chat` (PR #2, Tarea 1). Se sigue viendo en eterprog-web.vercel.app porque producción quedó en el primer commit de la Fase 1 (`6bc7ec9`): se corrige al fusionar las PR #1 y #2. El chat con el profe se queda: es la sesión de estudio. Lo que cambia es que se entra desde Inicio, no desde una pestaña «Aprender».

**Pantallas [propuesta]**. Las capturas no son bocetos del proyecto: antes de codear se arman bocetos nuevos de estas cuatro y Ramiro los aprueba.
- **Inicio** (reemplaza a Aprender): saludo; tarjeta principal naranja «Seguí con <sección>» con su porcentaje, o «Hacé el diagnóstico» la primera vez; dos tarjetas de números (racha y secciones dominadas); los 6 temas como tarjetas apiladas, cada una con su porcentaje y una barra.
- **Sesión con el profe**: pantalla completa con «‹ Volver». Lo que dice el profe va en tarjetas, no en burbujas; lo del alumno, en una etiqueta chica a la derecha. La cita del manual y «Abrir las cartas (N)» siguen como hoy.
- **Cartas y ejercicios**: las cartas de la sección arriba como niveles 01–06, con tilde las hechas (como «Levels» de la tercera captura). Los ejercicios igual.
- **Progreso**: una tarjeta por parte del manual con número grande y barra que se llena; racha y reto de 21 días debajo.
- **Navegación**: barra flotante abajo (Inicio y Progreso) con sombra fuerte. Ajustes y tema siguen en el encabezado. Sin «Practicar»; Repaso queda oculto hasta la Fase 2.

**Sombras**: cuatro niveles hechos de dos capas (una cercana y nítida, otra lejana y suave). La tarjeta principal lleva sombra teñida de naranja. En el tema oscuro una sombra negra casi no se ve sobre `#111115`, así que ahí se suma un borde de luz de 1 px por dentro.

**Movimiento** (curva de iOS `cubic-bezier(.32,.72,0,1)`)
- Cambio de pantalla: View Transitions. Desliza desde la derecha al entrar y hacia la izquierda al volver, 320 ms.
- Toque en botón o tarjeta: baja a 0,97 en 120 ms y vuelve con rebote (resorte con `linear()` de CSS, 400 ms).
- Entrada de tarjetas: suben 12 px y aparecen, escalonadas de a 40 ms.
- Barras de porcentaje: se llenan de 0 al valor en 700 ms. Los números cuentan con `@property`.
- Mensaje del profe: aparece creciendo desde 0,96, con puntos de «escribiendo» mientras llega.
- Ejercicio: acierto = pulso verde; error = sacudida de 300 ms.
- Con `prefers-reduced-motion`: sin movimiento, solo un fundido de 100 ms.
- Si el navegador no tiene View Transitions, `linear()` o `@property`, la pantalla cambia sin animar y todo sigue andando. **Abierto:** probarlo en el WebView del OPPO.

**Vidrio [Ramiro, 2026-12-15]**: detalles de vidrio como en iOS, solo en lo que flota sobre el contenido: la barra de navegación, la caja de texto del chat y el botón «Volver». Es un fondo translúcido (72 % de opacidad) con desenfoque y saturación del fondo, borde de luz de 1 px y un brillo en el canto de arriba. Las tarjetas de contenido siguen sólidas: el texto tiene que leerse sobre un fondo parejo. Sin `backdrop-filter`, o con «reducir transparencia» activado en el sistema, el vidrio pasa a color sólido y todo se lee igual. Los bocetos se actualizaron con esto.

**Modelos por API [Ramiro, 2026-12-15]**: el profe se conecta por API a los modelos conocidos, principalmente Groq, y más adelante también a un modelo en el celular (Gemma de Google). El rediseño no toca eso: `src/chat.js` (`enviar(mensajes, onParcial, opciones)`) sigue siendo el único punto por el que la app habla con un modelo, y el servidor (`lib/config.js`) decide qué modelos de Groq se permiten. **[propuesta]** Cuando llegue Gemma, entra como otra implementación con la misma firma de `enviar`, elegida por un ajuste; la pantalla no cambia. No se construye ahora: lo pide la fase de Gemma (después de la v1) y antes hay que medir el modelo en el OPPO.

**No cambia**: la lógica de `src/domain/`, el contrato JSON del profe, el servidor, el contenido, la voz y IndexedDB.

## System Design de ByteByteGo y app completa (2026-12-17)

Pedido de Ramiro: sumar el «System Design 2025 Archive» de ByteByteGo (442 páginas, 213 artículos) y que la app funcione de punta a punta.

Decidido [Ramiro, 2026-12-17]
- El documento va en el repo (privado) y la web se cierra: solo entra Ramiro. Es material con derechos de autor de ByteByteGo; no se publica en una web abierta.
- Usos: tema «System Design» en Inicio, cartas y ejercicios, lector con buscador y preparación de entrevistas.

Cómo (propuesta de Claude, a aprobar)
- **Cierre de la web.** Primero, Vercel Authentication para todo el proyecto, producción incluida: entra solo quien tenga sesión en la cuenta de Vercel de Ramiro. Si el plan Hobby no lo permite, una puerta propia: el contenido de ByteByteGo no va en los archivos públicos sino detrás de `/api/biblioteca`, que pide un código de acceso guardado en Vercel (`ACCESO_CODIGO`) y cargado una vez en Configuración. La contraseña de Vercel (Password Protection) es paga y queda como última opción.
- **Biblioteca.** El PDF se procesa una vez en la PC (no se sube el PDF) a `contenido/system-design/articulos.json`: id `SD.001`…`SD.213`, título, páginas y texto. Los diagramas quedan como referencia de página; no se suben imágenes en esta etapa.
- **Dos fuentes, sin mezclar.** El manual sigue siendo la base de las Partes I, II, III y VIII. La biblioteca solo alimenta el tema System Design. El profe cita de una sola fuente por respuesta («Manual · p. N» o «ByteByteGo · p. N») y la cita se verifica contra el texto del artículo, igual que con el manual.
- **Pantalla nueva: Biblioteca**, tercera pestaña de la barra flotante, con buscador y lector de artículos. Lleva boceto aprobado antes del código.
- **Cartas y ejercicios por tandas** de 10 artículos, cada tanda en su PR, empezando por los de entrevistas.
- **Que funcione sin el profe.** Si el profe no responde (sin clave o sin red), la sesión ofrece abrir las cartas de la sección; si la sección no tiene cartas todavía, lo dice.

- **Cierre con contraseña propia [Ramiro, 2026-12-17].** Ramiro eligió contraseña. La de Vercel es paga, así que se usa la puerta propia: `ACCESO_CODIGO` en Vercel; sin ella no andan el profe (protege la clave de Groq) ni `/api/biblioteca`. La contraseña se carga una vez en Configuración.
- **Orden del contenido [Ramiro, 2026-12-17]:** se alterna una tanda del manual y una de System Design.

- **Seguridad sacada [Ramiro, 2026-12-17].** Se desactivó el login de Vercel (también en previews) y la biblioteca abre sin `ACCESO_CODIGO`. Ramiro lo decidió sabiendo que el libro de ByteByteGo queda público y que, con `GROQ_API_KEY` cargada, cualquiera puede usar el profe (sigue el límite por IP). Cargar `ACCESO_CODIGO` vuelve a cerrar el profe y la biblioteca.
- **Diagramas [Ramiro, 2026-12-17].** Cada artículo muestra sus diagramas (224 en WebP). Los rótulos quedan en inglés.
- **Traducción [Ramiro, 2026-12-17].** Toda la biblioteca al español con agentes Haiku (el modelo más barato de Claude) en una sola pasada, 11 lotes en paralelo. Se lanza escribiendo «TRADUCIR» (skill `traducir-biblioteca`, agente `traductor-biblioteca`). El lector abre en español con «Ver original»; el buscador busca en los dos idiomas; el profe sigue citando el original.

Lo que queda abierto
- Orden entre las 57 secciones del manual que faltan (Fase 2) y las tandas de System Design.
- Imágenes de los diagramas: se decide después de usar el lector solo con texto.

## Restricciones

La más dura es el procesador del celular: tiene RAM de sobra para Gemma, pero es de gama de entrada y puede hacer lento al profe sin internet.
- Celular: OPPO Reno12 F 5G, 12 GB de RAM (LPDDR4X), MediaTek Dimensity 6300 (2 núcleos Cortex-A76 + 6 Cortex-A55, GPU Mali-G57 MC2), Android 14 actualizable a 15.
- Modelo en el teléfono: Gemma 4 E2B pesa 2,58 GB. No entra en el APK: se descarga la primera vez. Las velocidades que publica Google son de equipos de gama alta, así que en este celular hay que medirla. Opciones conocidas para Capacitor: @capgo/capacitor-llm (MediaPipe tasks-genai en Android), LiteRT-LM directo.
- Voz dentro del APK: el micrófono necesita permiso de Android. La voz del navegador y el reconocimiento de voz pueden no andar igual dentro de la app que en Chrome; si fallan, se usan plugins nativos.
- Costos: Ramiro acepta un gasto chico por mes: Groq en plan pago y un servicio aparte para buscar información de empresas.
- Groq hoy: Llama 3.3 70B y Llama 3.1 8B figuran como Enterprise y Llama 4 Scout ya no aparece. Se usan `openai/gpt-oss-120b` y `gpt-oss-20b` para chat y `qwen/qwen3.8-27b` (preview) para imágenes. eterIng se actualizó igual en su PR #6.
- Datos: todo queda en el celular, como en eterIng, con exportar e importar. Sin cuentas.
- Instalación: APK instalado a mano, sin Play Store (propuesta de Claude).
- Idioma: español rioplatense con voseo (propuesta de Claude).

## Decisiones y lo que queda abierto

- **Clave de Groq en Configuración [Ramiro, 2026-12-15].** Si el servidor no tiene `GROQ_API_KEY`, el profe y el dictado usan la clave que el alumno carga en Configuración. Queda solo en ese navegador (IndexedDB), viaja en `X-Groq-Key` y el servidor solo acepta el formato `gsk_…`. La del servidor siempre tiene prioridad. El límite por IP y la lista de modelos valen igual.

Ramiro decidió: nombre eterProg, proyecto principal, absorbe AutoCompleteHelp; APK para Android; v1 con las Partes I, II, III y VIII; Gemma después de la v1; gasto chico por mes para Groq pago y búsqueda; un comentario arriba de cada línea de código; exámenes después de la v1; chat con un profe de IA que habla, como eterIng, mismo estilo visual; el manual es la base de toda la app; diagnóstico, elección de tema, cartas y ejercicios estilo Duolingo; dashboard; voz en presentación, frases de guía y preguntas teóricas; entrevista desde la captura del aviso con búsqueda y tres bloques; Gemma dentro de la app.
Claude decidió: esquema híbrido; temas → partes; entrevista en español; citas verificadas por script y revisión por muestra; contenido nuevo con APK nuevo; cursos de AutoCompleteHelp fuera de la v1; copia del código de eterIng + Capacitor; contenido armado antes y empaquetado; ejercicios de código sin voz; comparación del aviso con el progreso; devolución al final; qué se trae de AutoCompleteHelp; formato de lógica y negocio.

2026-12-15, Ramiro decidió: de eterIng solo el estilo; la app es un profe en el chat que enseña con el manual. Esto corrige «copia del código de eterIng». Detalle y propuestas de Claude en «Rediseño: el profe en el chat».

2026-12-15 (más tarde), Ramiro decidió: sacar la charla libre y darle otro diseño, con tarjetas, sombras marcadas y animaciones estilo iOS hechas con View Transitions y CSS puro (sin librerías), y la paleta que ya tiene la app. Detalle y propuestas de Claude en «Rediseño: tarjetas, sombras y movimiento».

2026-12-27, Ramiro decidió: sumar una tercera fuente, apuntes propios (`contenido/propio/`, ids `CL.*`), para temas que el manual no trae. La primera es CL.1, código limpio, como tema aparte. TDD va en I.17 porque el manual ya lo trae, y I.17 se suma al tema Lógica. Propuesta de Claude: en el progreso cuentan como una parte más, «CL · Código limpio».

2026-12-29, Ramiro decidió: sumar los conceptos de IA de un reel (MCP, ventana de contexto, memoria, subagentes, human in the loop, modo sombra, evals, logs, Git y webhooks) y cursos de Anthropic. Propuesta de Claude: tema «IA y agentes» con VII.2, VII.3, VII.7, VII.8 y VII.6 del manual, más el apunte AG.1 para lo que el manual no desarrolla; los cursos, como enlaces en Biblioteca. La Parte VII entra al progreso con sus 15 secciones.

Para quien construya
- El plugin para correr Gemma y el tamaño del modelo, después de medir en el celular.
- El servicio de búsqueda para la información de empresas.
- El formato de los archivos de contenido y el contrato JSON del profe.
- La forma de generar y revisar las cartas y los ejercicios a partir del manual.

Abierto
- Medir Gemma 4 E2B en el Reno12 F antes de la fase que lo suma. Una forma rápida es la app Google AI Edge Gallery.
