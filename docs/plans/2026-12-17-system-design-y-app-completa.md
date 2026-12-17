# System Design y app completa · plan de implementación

> **Para quien ejecuta:** una tarea por vez, en orden, con un commit por tarea. Los pasos usan `- [ ]`.

**Objetivo:** que eterProg funcione de punta a punta y sume el «System Design 2025 Archive» de ByteByteGo con la web cerrada.

**Arquitectura:** la biblioteca es un JSON en `contenido/system-design/`, generado una vez desde el PDF por un script que no entra al bundle. Búsqueda y fuentes en `src/domain/`; pantalla nueva en `src/ui/biblioteca.js`. Cierre por Vercel Authentication o, si no alcanza el plan, con una puerta propia en `/api/biblioteca`.

**Stack:** Vite 7 + JS sin framework, IndexedDB, `node --test`, funciones de Vercel con Groq. Sin librerías nuevas en la app; el script de extracción usa Python con `pypdf`, solo en la PC.

**Spec:** `docs/diseno.md`, sección «System Design de ByteByteGo y app completa (2026-12-17)».

## Restricciones globales

- El PDF no entra al repo. Entra solo el JSON derivado, y en ningún archivo público hasta que la web esté cerrada (Tarea 3 terminada).
- El profe cita de una fuente por respuesta: `Manual · p. N` o `ByteByteGo · p. N`, verificada contra el texto.
- Secretos (`GROQ_API_KEY`, `ACCESO_CODIGO`) solo en Vercel o `.env`.
- Pantallas nuevas con boceto aprobado por Ramiro antes del código (`app-pantalla`, `clon-fiel`).
- Cambiar la protección de Vercel lo aprueba Ramiro en el momento.

## Qué revisar especialmente

1. Sin clave de Groq y sin red, cada tema lleva a algo útil (cartas o un aviso claro), nunca a un callejón.
2. Un artículo solo de diagrama (31 páginas casi sin texto) se muestra con su página y no rompe el buscador.
3. Buscar con o sin tildes y en mayúsculas («caché», «CACHE») da lo mismo.
4. Con la web cerrada, el celular de Ramiro sigue entrando (sesión de Vercel o código) y la PWA no queda en blanco.
5. Una cita de ByteByteGo que no está en el texto del artículo se descarta, igual que con el manual.

---

## Etapa 1 · Que funcione hoy

### Tarea 0 (Ramiro): clave y PR pendiente
- [ ] Cargar `GROQ_API_KEY` en Vercel (Production y Preview) y hacer Redeploy, o cargarla en Configuración.
- [ ] Revisar y fusionar la PR #6 (diagnóstico basado en el manual).

### Tarea 1: sin profe, a las cartas
**Archivos:** `src/domain/sesion.js`, `src/ui/chat.js`, `tests/sesion.test.js`
- Produce: `caminoSinProfe(seccion: string|null, contenidos: object) -> {tipo: 'cartas'|'sin-cartas'|'nada', seccion}`.
- [ ] Test: con `I.7` (tiene cartas) → `{tipo:'cartas', seccion:'I.7'}`; con `I.9` (sin cartas) → `sin-cartas`; con `null` → `nada`.
- [ ] Verlo fallar; implementar; verlo pasar.
- [ ] En `chat.js`, al fallar un pedido: `cartas` agrega el chip «Abrir las cartas de I.7»; `sin-cartas` agrega el texto «Esta sección todavía no tiene cartas.» junto a «Reintentar».
- [ ] Recorrido en Chromium a 390 × 844 sin clave: tema React → error → chip → carta 01.
- [ ] Commit `fix(chat): sin profe, la sesión lleva a las cartas`.

## Etapa 2 · Cerrar la web

### Tarea 2: probar Vercel Authentication en todo el proyecto
> Descartada el 2026-12-17: Ramiro eligió contraseña; se hace la Tarea 3 (también cubre `/api/chat` y `/api/stt`).
- [ ] Con el OK de Ramiro, pasar `ssoProtection` a `deploymentType: "all"`.
- [ ] Verificar: sin sesión, eterprog-web.vercel.app pide login; con la sesión de Ramiro, la app y `/api/chat` andan en PC y en el celular (PWA incluida).
- [ ] Si Vercel lo rechaza por el plan, volver a `all_except_custom_domains` y seguir con la Tarea 3.

### Tarea 3: puerta propia con contraseña
**Archivos:** `lib/handlers.js`, `api/biblioteca.js`, `src/api.js`, `src/main.js`, `index.html`, `tests/server.test.js`
- Produce: `GET /api/biblioteca` → el JSON de artículos si `X-Acceso` coincide con `ACCESO_CODIGO` (comparación en tiempo constante); 401 si no; 503 si el servidor no tiene código.
- [ ] Tests: código correcto → 200 con 213 artículos; incorrecto → 401; sin `ACCESO_CODIGO` → 503.
- [ ] Campo «Código de acceso» en Configuración, como el de la clave de Groq.
- [ ] El JSON vive en `lib/` (lo empaqueta la función), nunca en `public/` ni importado desde `src/`.
- [ ] Commit `feat(api): biblioteca detrás de un código de acceso`.

## Etapa 3 · Biblioteca de System Design

### Tarea 4: extraer los artículos
**Archivos:** `scripts/extraer-bytebytego.py`, `lib/biblioteca/articulos.json` (en `lib/` para que no quede público), `tests/system-design.test.js`
- Produce: `[{id:'SD.001', titulo, paginas:[inicio, fin], texto, soloDiagrama:boolean}]`, en el orden del índice del PDF (páginas 1–8).
- [ ] Test: 213 artículos, ids únicos y correlativos, páginas crecientes y sin solaparse, `texto` vacío solo si `soloDiagrama`.
- [ ] Correr el script con el PDF desde fuera del repo; verlo pasar.
- [ ] Commit `feat(contenido): biblioteca de System Design (texto, sin el PDF)`.

### Tarea 4b: diagramas
> Pedido de Ramiro el 2026-12-17: 224 diagramas en WebP (16 MB) en `lib/biblioteca/diagramas/`, servidos por `/api/biblioteca?diagrama=` con la contraseña. Los rótulos de las imágenes quedan en inglés.

### Tarea 5: buscador
**Archivos:** `src/domain/biblioteca.js`, `tests/biblioteca.test.js`
- Produce: `buscar(articulos, consulta: string, limite = 20) -> [{id, titulo, paginas, fragmento}]`; el título pesa más que el texto; sin tildes ni mayúsculas; consulta vacía → `[]`.
- [ ] Tests: «caché» y «CACHE» devuelven lo mismo; «jwt» trae primero «JWT 101…»; un artículo `soloDiagrama` aparece por título.
- [ ] Commit `feat(biblioteca): buscador`.

### Tarea 6: bocetos de Biblioteca y lector
- [ ] Dos artboards por tema (oscuro y claro) a 390 × 844 en el lienzo de bocetos: lista con buscador y lector de un artículo (título, «ByteByteGo · p. N», texto, «Preguntale al profe», «Abrir cartas» si hay).
- [ ] OK de Ramiro antes de la Tarea 7.

### Tarea 7: pantalla Biblioteca
**Archivos:** `src/ui/biblioteca.js`, `index.html`, `src/main.js`, `src/style.css`
- Produce: `initBiblioteca(root, {preguntar(idArticulo), abrirCartas(idArticulo)}) -> {render()}`; pestaña «Biblioteca» en la barra flotante.
- [ ] Igual al boceto (`clon-fiel`); captura a 390 × 844 en claro y oscuro; sin red abre si el contenido ya cargó.
- [ ] Commit `feat(biblioteca): pantalla con buscador y lector`.

### Tarea 8: tema System Design y profe con dos fuentes
> Hecha el 2026-12-17 con un cambio: el acceso a System Design es la pestaña Biblioteca (boceto aprobado), no una tarjeta más en Inicio. «Preguntar» en el lector abre al profe con ese artículo.
**Archivos:** `src/domain/sesion.js`, `src/domain/profe.js`, `src/ui/chat.js`, `src/domain/inicio.js`, tests
- Produce: `TEMAS` suma `{id:'system-design', nombre:'System Design', fuente:'bytebytego'}`; `instrucciones({fuente})` y la verificación de citas aceptan el texto de un artículo; la etiqueta sale como `ByteByteGo · p. N`.
- [ ] Tests: una cita literal de un artículo pasa con su página; una inventada se descarta; el tema manual sigue citando `Manual · p. N`.
- [ ] Actualizar la regla de `CLAUDE.md` («el manual es la base») para incluir la biblioteca, con el OK de Ramiro.
- [ ] Commit `feat(profe): tema System Design con citas de ByteByteGo`.

## Etapa 4 · Contenido por tandas

### Tarea 9: cartas y ejercicios, tanda 1
- [ ] Ramiro elige los 10 primeros artículos (propuesta: los de entrevista, como «12 Algorithms for System Design Interviews»).
- [ ] Con la skill `contenido-seccion`, cartas y ejercicios por artículo en `contenido/system-design/cartas/SD.0NN.json`, con citas verificadas.
- [ ] Una PR por tanda. Las tandas siguientes repiten esta tarea.

### Tarea 10: entrevistas
- [ ] Cuando llegue la Fase 4 (entrevista), el bloque técnico de system design toma preguntas de la biblioteca. Queda anotado en `docs/roadmap.md`; no se construye ahora.

### Tarea 11: cierre
- [ ] `src/CLAUDE.md`, `docs/roadmap.md` (tildar con fecha y evidencia), `npm test`, `npx vite build`, `verification-before-completion`, PR.
