# Rediseño con tarjetas, sombras y movimiento · Plan

> **Para quien lo ejecute:** hacé las tareas en orden. Los pasos usan casillas (`- [ ]`). Las tareas 2 y 3 son TDD: el test se ve fallar antes de escribir el código.

**Meta:** que eterProg deje de parecerse a eterIng: con pantallas de tarjetas grandes, sombras marcadas y animaciones estilo iOS, con la paleta de hoy.

**Arquitectura:** JavaScript sin framework y Vite, como ahora. La lógica nueva va en `src/domain/` con test. El movimiento sale de CSS puro más la View Transitions API, con un único envoltorio de JS (`src/ui/transicion.js`). No cambian `src/domain/` (salvo el archivo nuevo), el contrato del profe, el servidor, el contenido, la voz ni IndexedDB.

**Stack:** Vite 7, JS, `node --test`, Playwright (solo para capturas, como en la Fase 3). Sin dependencias nuevas.

**Antes de empezar:** los modos de eterIng (charla libre, shadowing, idioma) ya no existen en esta rama; si aparecen en eterprog-web.vercel.app es porque producción sigue en `6bc7ec9` hasta que Ramiro fusione las PR #1 y #2. No hay que borrar nada más de eterIng.

**Diseño:** `docs/diseno.md`, sección «Rediseño: tarjetas, sombras y movimiento (2026-12-15)». Parte de la rama `profe-chat` (PR #2, sin fusionar): esta rama sale de ahí.

## Restricciones globales

- Paleta y tipografía: las de `src/style.css` (naranja `#f47520`, Inter Tight, tema claro y oscuro). No se agregan colores.
- Sin librerías de animación ni de interfaz.
- Vidrio solo en lo que flota (barra de navegación, caja de texto del chat, botón «Volver»), con la clase `.vidrio`. Las tarjetas son sólidas. Sin `backdrop-filter` o con `prefers-reduced-transparency`, fondo sólido.
- Curva `cubic-bezier(.32,.72,0,1)`. Cambio de pantalla 320 ms, toque 120 ms ida y 400 ms vuelta, barras 700 ms, escalonado de 40 ms.
- Con `prefers-reduced-motion: reduce` no hay movimiento, solo un fundido de 100 ms.
- Sin View Transitions, `linear()` o `@property`, la app cambia sin animar y sigue andando.
- Botones e inputs reales, con `aria-label` si solo tienen ícono y al menos 44 px de alto en lo que se toca.
- Un comentario arriba de cada línea de código que ve el alumno (ejercicios). Textos en español rioplatense.
- No hay «Practicar». Repaso sigue oculto hasta la Fase 2.
- Captura a 390 × 844 de cada pantalla, en claro y en oscuro.

## Foco de revisión

Entradas o condiciones que el diseño implica y ninguna tarea nombra, de la más probable a la menos:

1. Primera vez, sin perfil ni intentos: Inicio muestra «Hacé el diagnóstico», no «Seguí con undefined» (Tarea 3).
2. Todos los temas al 100 %: la tarjeta principal no apunta a una sección ya dominada (Tarea 3).
3. Doble toque mientras corre una transición: no se duplica el cambio y no queda `data-nav` colgado (Tarea 2).
4. `prefers-reduced-motion` activo: no hay desplazamientos ni rebotes (Tareas 1 y 2).
5. Sin internet: Inicio y Progreso andan igual, sin llamar al servidor (Tarea 4).

---

### Tarea 1: Bocetos y aprobación

**Archivos:** ninguno del repo. Salen cuatro bocetos (Inicio, Sesión con el profe, Carta con niveles 01–06, Progreso), en claro y en oscuro, a 390 × 844, con los tokens de hoy, como artifact del tipo Design.

- [ ] **Paso 1:** armar los cuatro bocetos desde las capturas de referencia y el diseño. Los números y textos salen de datos reales de la app (por ejemplo la sección I.7 y sus 6 cartas).
- [ ] **Paso 2:** mandárselos a Ramiro. Esperar su OK o sus cambios. Si cambia algo, se anota en `docs/diseno.md` antes de seguir.

Verificación: Ramiro aprueba los cuatro. Sin ese OK no se pasa a la Tarea 2.

### Tarea 2: Tokens de sombra y movimiento

**Archivos:** modificar `src/style.css`. Test: `tests/estilos.test.js`.

**Produce:** la clase `.vidrio` con sus tokens `--vidrio-bg`, `--vidrio-borde`, `--vidrio-brillo` y `--vidrio-blur`, y un respaldo sólido (`@supports not` y `prefers-reduced-transparency`); variables `--shadow-sm`, `--shadow-md`, `--shadow-lg` (ya existen, se rehacen con dos capas) y `--shadow-xl`; `--ease-ios`, `--dur-toque`, `--dur-pantalla`, `--dur-barra`, `--resorte` (un `linear()` con rebote); clases `.tarjeta` y `.presionable`; `@keyframes entrar`, `pulso` y `sacudir`; un bloque `@media (prefers-reduced-motion: reduce)`. En oscuro, `.tarjeta` suma un borde de luz de 1 px por dentro.

- [ ] **Paso 1:** escribir `tests/estilos.test.js` con dos pruebas sobre el texto de `src/style.css`: `incluye el bloque de movimiento reducido` (busca `@media (prefers-reduced-motion: reduce)`) y `define los tokens de movimiento` (busca `--ease-ios`, `--resorte` y `--shadow-xl`).
- [ ] **Paso 2:** `node --test tests/estilos.test.js`. Esperado: FALLA porque faltan.
- [ ] **Paso 3:** agregar los tokens, las clases y el bloque de movimiento reducido en `src/style.css`. `.presionable:active` baja a `scale(.97)`; al soltar vuelve con `--resorte`.
- [ ] **Paso 4:** `npm test` y `npx vite build`. Esperado: todo pasa.
- [ ] **Paso 5:** commit `feat(estilo): sombras en capas y tokens de movimiento`.

### Tarea 3: Transición entre pantallas

**Archivos:** crear `src/ui/transicion.js`. Modificar `src/style.css` (estilos de `::view-transition-old(root)` y `::view-transition-new(root)`). Test: `tests/transicion.test.js`.

**Produce:** `transicion(cambio: () => void | Promise<void>, opciones?: { volver?: boolean, doc?: Document, reducir?: boolean }): Promise<void>`. `doc` y `reducir` existen para poder probarla con un documento falso.

Comportamiento: con `reducir` verdadero (por defecto sale de `matchMedia('(prefers-reduced-motion: reduce)')`) o sin `doc.startViewTransition`, ejecuta `cambio` directo. Si no, pone `doc.documentElement.dataset.nav` en `'atras'` o `'adelante'`, llama a `startViewTransition(cambio)`, espera `finished` (aunque falle) y borra `data-nav`. Si ya hay una transición en curso, la nueva espera a que termine y recién ahí corre.

- [ ] **Paso 1:** escribir tres pruebas con un `doc` falso: `sin startViewTransition ejecuta el cambio directo`, `con movimiento reducido no llama a startViewTransition` y `dos llamadas seguidas ejecutan cada cambio una sola vez y dejan data-nav vacío`.
- [ ] **Paso 2:** `node --test tests/transicion.test.js`. Esperado: FALLA con «transicion no está definida».
- [ ] **Paso 3:** implementar `transicion`. En CSS, `[data-nav="adelante"]` entra desde la derecha y `[data-nav="atras"]` desde la izquierda, 320 ms con `--ease-ios`.
- [ ] **Paso 4:** `npm test`. Esperado: todo pasa.
- [ ] **Paso 5:** commit `feat(ui): transición entre pantallas con View Transitions`.

### Tarea 4: Resumen de Inicio

**Archivos:** crear `src/domain/inicio.js`. Test: `tests/inicio.test.js`.

**Usa:** `TEMAS`, `siguienteSeccion` (`src/domain/sesion.js`); `seccionDominada` (`src/domain/avance.js`); `computeStreak` (`src/domain/streak.js`). `indice` es `contenido/manual/indice.json`: lista de `{ id, parte, titulo, pagina, archivo }`.

**Produce:**

```
resumenInicio({ indice, contenidos, intentos, fechas, perfil }) → {
  principal: { tipo: 'diagnostico' | 'seguir', seccion: string | null, titulo: string, porcentaje: number },
  racha: number,
  dominadas: number,
  total: number,
  temas: Array<{ id: string, nombre: string, porcentaje: number, siguiente: string | null }>
}
```

Reglas: `porcentaje` de un tema es el entero redondeado de secciones dominadas sobre las que tiene en el índice de la v1. Sin `perfil` el principal es `diagnostico`. Con `perfil`, el tema sugerido es el primero con alguna sección en `perfil.flojas` y, si no hay, el primero por debajo de 100 %; `seccion` es su `siguiente`. Si todos están en 100 %, `principal` es `{ tipo: 'seguir', seccion: null, titulo: 'Elegí un tema para repasar', porcentaje: 100 }`.

- [ ] **Paso 1:** escribir las pruebas: `sin perfil sugiere el diagnóstico`, `con flojas en I.9 sugiere Python`, `un tema con 1 de 3 secciones dominadas da 33`, `con todo dominado no apunta a ninguna sección`, `la racha sale de las fechas`. Las secciones sin cartas cuentan como dominadas con 3 intentos correctos de `<id>-profe`.
- [ ] **Paso 2:** `node --test tests/inicio.test.js`. Esperado: FALLA porque no existe `resumenInicio`.
- [ ] **Paso 3:** implementar `resumenInicio` reutilizando las funciones de arriba.
- [ ] **Paso 4:** `npm test`. Esperado: todo pasa.
- [ ] **Paso 5:** commit `feat(inicio): resumen de la pantalla de inicio`.

### Tarea 5: Pantalla Inicio y barra flotante

**Archivos:** crear `src/ui/inicio.js`. Modificar `index.html`, `src/main.js`, `src/style.css`.

**Consume:** `resumenInicio` (Tarea 4), `transicion` (Tarea 3), `getIntentos`, `getPracticeDates`, `getSetting('perfil')`.

**Produce:** `initInicio(root: HTMLElement, deps: { abrirDiagnostico(): void, abrirTema(id: string): void, abrirSeccion(id: string): void }): { render(): Promise<void> }`.

- [ ] **Paso 1:** en `index.html`, reemplazar `#pantalla-aprender` (con su `nav.chat-nav`) por `#pantalla-inicio` y `#pantalla-sesion`; sacar las dos `.setup-nav`; agregar `nav.barra-flotante` con «Inicio» y «Progreso». Inicio y Progreso comparten la barra; la sesión la oculta.
- [ ] **Paso 2:** escribir `src/ui/inicio.js`: tarjeta principal naranja, dos tarjetas de números, seis tarjetas de tema con barra. Todo con `.tarjeta` y `.presionable`, entrada escalonada con `--i` por tarjeta. Lee los datos en el dispositivo: no llama al servidor.
- [ ] **Paso 3:** en `src/main.js`, que `mostrarTab` y `showScreen` pasen por `transicion` (`volver: true` al ir de Progreso a Inicio y al salir de una sesión).
- [ ] **Paso 4:** correr `npm run dev`, sacar captura a 390 × 844 en claro y en oscuro y compararla con el boceto aprobado. Apagar la red del navegador y comprobar que Inicio y Progreso siguen abriendo. Parar solo lo que arrancaste, por pid.
- [ ] **Paso 5:** `npm test` y `npx vite build`. Commit `feat(inicio): pantalla de tarjetas y barra flotante`.

### Tarea 6: Sesión con el profe

**Archivos:** modificar `src/ui/chat.js`, `src/main.js`, `src/style.css`. Leer antes `src/CLAUDE.md` y el flujo actual de `initChat`.

**Cambia:** `initChat(root, deps)` devuelve `{ arrancar(destino), volverDeEstudio }`, donde `destino` es `{ tipo: 'diagnostico' } | { tipo: 'tema', id: string } | { tipo: 'seccion', id: string }`. Ya no hay pestaña «Aprender» ni chips de temas dentro del chat; la caja de texto y las preguntas al profe se quedan: al terminar el diagnóstico, «Volver» lleva a Inicio con los temas. Lo que dice el profe se dibuja como `.tarjeta-profe` (aparece creciendo desde 0,96, con puntos mientras llega); lo del alumno, como etiqueta a la derecha. La lógica del profe, la evaluación, las citas y la voz no cambian.

- [ ] **Paso 1:** adaptar `chat.js` a `arrancar(destino)` y sacar los chips de temas del chat (ahora están en Inicio). La caja de texto se queda: el alumno puede preguntarle al profe dentro de la sesión. Conectar Inicio: `abrirDiagnostico`, `abrirTema` y `abrirSeccion` llaman a `arrancar`.
- [ ] **Paso 2:** estilos de `.tarjeta-profe` y de la etiqueta del alumno; botón «‹ Volver» arriba.
- [ ] **Paso 3:** repetir con `/api/chat` simulado el recorrido de `/home/claude/scratch/chat_flow.py`, ajustado a las pantallas nuevas: diagnóstico, cita verificada, tema, «Abrir las cartas», error 429 con «Reintentar». Esperado: 0 errores en consola.
- [ ] **Paso 4:** capturas a 390 × 844 en claro y en oscuro; comparar con el boceto aprobado.
- [ ] **Paso 5:** `npm test`. Commit `feat(chat): sesión con el profe en tarjetas`.

### Tarea 7: Cartas y ejercicios con niveles

**Archivos:** modificar `src/ui/estudio.js` y `src/style.css`.

- [ ] **Paso 1:** arriba de la carta y del ejercicio, una fila de niveles (01, 02, …): hechos con tilde, el actual resaltado. Sale de `CONTENIDOS[id]`, sin lógica nueva.
- [ ] **Paso 2:** pasar entre cartas y ejercicios con `transicion`. Acierto: `pulso` verde. Error: `sacudir`. Botones con `.presionable`.
- [ ] **Paso 3:** correr el recorrido de I.7 (`/home/claude/scratch/recorrido2.py`), con los eventos `preguntar`, `volver`, `terminar` y `progreso` iguales que hoy. Capturas en claro y en oscuro.
- [ ] **Paso 4:** `npm test`. Commit `feat(estudio): niveles y animaciones en cartas y ejercicios`.

### Tarea 8: Progreso con tarjetas

**Archivos:** modificar `src/ui/progress.js` y `src/style.css`.

- [ ] **Paso 1:** una `.tarjeta` por parte con el número grande y una barra que se llena de 0 al valor en 700 ms. Los números cuentan con `@property`. Racha y reto de 21 días debajo, con el mismo estilo. Los datos salen de `avancePorParte`, sin tocar `src/domain/`.
- [ ] **Paso 2:** capturas a 390 × 844 en claro y en oscuro. Con `prefers-reduced-motion` activo, comprobar que las barras aparecen llenas sin moverse.
- [ ] **Paso 3:** `npm test`. Commit `feat(progreso): tarjetas con barras que se llenan`.

### Tarea 9: Cierre

**Archivos:** modificar `docs/roadmap.md`, `src/CLAUDE.md`, `CONTEXT.md` si habla de pestañas.

- [ ] **Paso 1:** `src/CLAUDE.md`: reemplazar «Aprender» por Inicio y la sesión con el profe; nombrar `transicion.js`; aclarar que los bocetos son los aprobados en la Tarea 1.
- [ ] **Paso 2:** `docs/roadmap.md`: agregar la tarea «Rediseño con tarjetas» tildada con fecha y evidencia (commits y capturas).
- [ ] **Paso 3:** `npm test`, `npx vite build` y revisión final de las capturas contra los bocetos con la skill `verification-before-completion`. Anotar lo que no se pudo probar (WebView del OPPO, Safari).
- [ ] **Paso 4:** push de la rama y PR contra `profe-chat`, por REST (`gh api repos/.../pulls`). Las fusiona Ramiro.
