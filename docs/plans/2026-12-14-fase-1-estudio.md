# Fase 1 · Estudio sin IA, en el APK — plan de implementación

> **Para quien lo ejecute:** implementá este plan tarea por tarea (en Claude Code: desarrollo con subagentes o ejecución del plan). Los pasos usan casillas (`- [ ]`) para ir tildando.

**Objetivo:** que Ramiro instale un APK en su celular y estudie la sección I.7 del manual (cartas y ejercicios) sin internet, con el avance en un dashboard.

**Arquitectura:** se copia eterIng y se le suman tres módulos de lógica pura (`contenido`, `ejercicios`, `avance`), con test cada uno, más dos pantallas (estudio y dashboard). El contenido de cada sección es un JSON que viaja dentro del APK y se valida contra el texto del manual antes de commitear. Capacitor envuelve el build de Vite.

**Stack:** JavaScript sin framework + Vite 7 (lo de eterIng), IndexedDB, `node --test`, Capacitor 8.

**Diseño:** `docs/diseno.md`. Bocetos: https://claude.ai/artifact/HDwgcvD1qGHoLjcngWjU7j

## Restricciones globales

- Node 22. Tests con `npm test` (`node --test "tests/**/*.test.js"`).
- Sin dependencias nuevas salvo las de Capacitor en la Tarea 9.
- Textos en español rioplatense, con voseo, escritos directo en español.
- Código mostrado al alumno: un comentario arriba de cada línea.
- Base de datos del navegador: `eterProg` (no `eterIng`).
- Pantallas iguales a los bocetos, con las clases y tokens de `src/style.css`.
- La v1 son las Partes I, II, III y VIII. En esta fase solo hay contenido de I.7.
- `ponytail`: el cambio más chico que resuelve todo, reutilizando eterIng.

## Foco de revisión

1. Una respuesta de «frase» con otra mayúscula, tilde o espacios («Estado ») se acepta como correcta. Test en la Tarea 3.
2. Las secciones sin contenido no se ofrecen para estudiar, pero cuentan en el total de su parte (I.7 completa = 1 de 18). Test en la Tarea 5.
3. Un JSON de sección incompleto o roto no tira la app: `validarSeccion` devuelve errores y nunca lanza excepción, y la pantalla saltea esa sección. Test en la Tarea 2.
4. Una cita cortada por el PDF en dos renglones o con guion de corte («per-» / «mitido») se encuentra igual. Test en la Tarea 2.
5. Un ejercicio que se respondió mal y después bien sale de «Para reforzar», y la sección cuenta como completa. Test en la Tarea 5.

---

### Tarea 1: Base copiada de eterIng

**Archivos:** todo eterIng (sin `.git`, `node_modules` ni `dist`) a la raíz del repo, sin pisar `CLAUDE.md`, `CONTEXT.md`, `.gitignore`, `.claude/`, `contenido/` ni `docs/`.
- Modificar: `index.html` (título y `<h1>`), `public/manifest.webmanifest` (`name`, `short_name`, `description`, `lang: "es"`), `package.json` (`name: "eterprog"`, `description`), `src/db.js` (`DB_NAME = 'eterProg'`), `public/sw.js` (prefijo de caché `eterprog-`, también en el filtro de `activate`).

- [ ] **Paso 1:** copiar con `rsync -a --exclude .git --exclude node_modules --exclude dist ../etering/ ./` y verificar que no pisó nada de la lista.
- [ ] **Paso 2:** hacer los cambios de nombre de arriba. Buscar `eterIng` y `etering-` con `grep -rn` y dejar solo los que hablan del proyecto original.
- [ ] **Paso 3:** `npm ci && npm test`. Esperado: 118 tests pasan.
- [ ] **Paso 4:** commit `feat: base de eterProg copiada de eterIng`.

### Tarea 2: Formato de contenido y verificador de citas

**Archivos:**
- Crear: `src/domain/contenido.js`, `contenido/verificar.mjs`, `tests/contenido.test.js`

**Interfaces:**
- Produce: `normalizar(texto: string): string`, `comentarioPorLinea(codigo: string): string[]`, `validarSeccion(seccion: unknown, textoManual: string | null): { ok: boolean, errores: string[] }`.
- El formato del JSON es el de `.claude/skills/contenido-seccion/SKILL.md`.

- [ ] **Paso 1: tests que fallan**

```js
test('normalizar une los cortes de renglón y de palabra del PDF', () => {
  assert.equal(normalizar('supera el margen per-\n   mitido (5 minutos)'), 'supera el margen permitido (5 minutos)');
});
test('comentarioPorLinea devuelve las líneas sin comentario arriba', () => {
  assert.deepEqual(comentarioPorLinea('// guarda el turno\nconst a = 1;\nconst b = 2;'), ['const b = 2;']);
  assert.deepEqual(comentarioPorLinea('# suma\nx = 1'), []);
});
test('validarSeccion acepta una sección válida', () => {
  assert.deepEqual(validarSeccion(seccionValida, textoFixture), { ok: true, errores: [] });
});
test('validarSeccion nunca lanza: devuelve errores', () => {
  for (const malo of [null, {}, { id: 'I.7', cartas: 'x' }, { ...seccionValida, ejercicios: [{ tipo: 'opcion' }] }]) {
    const r = validarSeccion(malo, textoFixture);
    assert.equal(r.ok, false);
    assert.ok(r.errores.length > 0);
  }
});
test('validarSeccion marca una cita que no está en el manual', () => { /* cita inventada → error que nombra el id */ });
test('validarSeccion exige que cada hueco esté en fichas y que la cantidad de ___ coincida', () => { /* … */ });
test('validarSeccion exige un hueco en un comentario en los ejercicios de código', () => { /* … */ });
test('validarSeccion con textoManual null no revisa citas', () => { /* cita inventada → ok */ });
```

`seccionValida` y `textoFixture` van en el mismo archivo de test: una sección chica con 1 carta y los 3 tipos de ejercicio, y un texto que contiene sus citas.

- [ ] **Paso 2:** `npm test` → los nuevos fallan (no existe el módulo).
- [ ] **Paso 3: implementar** en `src/domain/contenido.js`. Reglas de `validarSeccion`: `id` y `titulo` de texto; al menos una carta, cada una con `id`, `titulo`, `texto` y `cita`; al menos un ejercicio `opcion` y uno `frase`; `opcion` con 3 o 4 `opciones` y `correcta` dentro de rango; `frase` y `codigo` con tantos `___` en `texto` como valores en `huecos`, y cada hueco en `fichas`; `codigo` con `resultado` y al menos un hueco en una línea de comentario; cada `codigo` y cada `texto` de tipo `codigo` sin líneas en `comentarioPorLinea`; cada `carta` de ejercicio apunta a una carta existente; con `textoManual`, cada `cita` aparece en `normalizar(textoManual)`. Un comentario es una línea que empieza con `//`, `#`, `--`, `/*`, `*`, `<!--` o `{/*`.
- [ ] **Paso 4:** `contenido/verificar.mjs <id>` lee `contenido/secciones/<id>.json` y `contenido/manual/secciones/<id>.txt`, imprime `OK` o un error por línea y sale con código 1 si hay errores.
- [ ] **Paso 5:** `npm test` → todo pasa.
- [ ] **Paso 6:** commit `feat: formato de contenido y verificador de citas`.

### Tarea 3: Corrección de ejercicios

**Archivos:** crear `src/domain/ejercicios.js`, `tests/ejercicios.test.js`.

**Interfaces:**
- Produce: `corregir(ejercicio, respuesta): { correcto: boolean, esperado: string }`. `respuesta` es un índice para `opcion` y un `string[]` (un valor por hueco) para `frase` y `codigo`. `esperado` es la opción correcta, o los huecos unidos con ` · `.
- Produce: `separarEscrito(texto: string): string[]` para el modo «Escribir»: separa por comas y recorta espacios.

- [ ] **Paso 1: tests que fallan**

```js
test('opcion: compara el índice', () => {
  assert.deepEqual(corregir(opcion, 2), { correcto: true, esperado: 'Siguiente: 3' });
  assert.equal(corregir(opcion, 0).correcto, false);
});
test('frase: ignora mayúsculas, tildes y espacios', () => {
  assert.equal(corregir(frase, [' Estado ']).correcto, true);
  assert.equal(corregir(fraseConTilde, ['funcion']).correcto, true);
});
test('codigo: compara exacto, sin espacios alrededor', () => {
  assert.equal(corregir(codigo, ['actual', 'setTurno']).correcto, true);
  assert.equal(corregir(codigo, ['actual', 'setturno']).correcto, false);
});
test('separarEscrito', () => {
  assert.deepEqual(separarEscrito(' setTurno , + '), ['setTurno', '+']);
});
```

- [ ] **Paso 2:** `npm test` → fallan.
- [ ] **Paso 3:** implementar. Para `frase`: `normalize('NFD')`, sacar marcas diacríticas, minúsculas y espacios colapsados.
- [ ] **Paso 4:** `npm test` → pasan.
- [ ] **Paso 5:** commit `feat: corrección de ejercicios`.

### Tarea 4: Contenido de la sección I.7

**Archivos:** crear `contenido/secciones/I.7.json`.

- [ ] **Paso 1:** usar la skill `contenido-seccion` con la sección I.7 (React: componentes, JSX, estado y hooks).
- [ ] **Paso 2:** `node contenido/verificar.mjs I.7` → `OK`.
- [ ] **Paso 3:** mostrarle a Ramiro la muestra que pide la skill y esperar su OK.
- [ ] **Paso 4:** commit `content: sección I.7`.

### Tarea 5: Avance por parte y datos del dashboard

**Archivos:**
- Modificar: `src/db.js` (`DB_VERSION` 4; store `intentos` con `keyPath: 'id'`, `autoIncrement: true` e índice `fecha`; `saveIntento(intento)` y `getIntentos()`).
- Crear: `src/domain/avance.js`, `tests/avance.test.js`.

**Interfaces:**
- Un intento es `{ seccion: 'I.7', ejercicio: 'I.7-e1', correcto: boolean, fecha: ISOString }`.
- Produce: `PARTES_V1 = ['I', 'II', 'III', 'VIII']` y `NOMBRES_PARTE` (`I: 'Fundamentos de programación'`, `II: 'Soporte técnico, ITSM y Jira'`, `III: 'Análisis y soporte funcional'`, `VIII: 'Carrera'`).
- Produce: `seccionCompleta(seccion, intentos): boolean` (cada ejercicio tiene al menos un intento correcto).
- Produce: `avancePorParte(indice, contenidos, intentos, partes = PARTES_V1): { parte, nombre, total, completadas, porcentaje }[]`. `indice` es `contenido/manual/indice.json`; `contenidos` es `{ [id]: seccion }`.
- Produce: `aciertos(intentos, hoy = new Date(), dias = 7): number | null` (porcentaje entero, `null` sin intentos).
- Produce: `paraReforzar(contenidos, intentos): { seccion, ejercicio, titulo }[]` (ejercicios cuyo último intento es incorrecto; `titulo` es el de la carta).

- [ ] **Paso 1: tests que fallan**

```js
test('las secciones sin contenido cuentan en el total de su parte', () => {
  const [I] = avancePorParte(indice, { 'I.7': seccion }, intentosTodoBien);
  assert.deepEqual(I, { parte: 'I', nombre: 'Fundamentos de programación', total: 18, completadas: 1, porcentaje: 6 });
});
test('mal y después bien: sale de reforzar y la sección queda completa', () => {
  const intentos = [mal('I.7-e1', '2026-12-14T10:00'), bien('I.7-e1', '2026-12-14T10:05'), ...restoBien];
  assert.deepEqual(paraReforzar({ 'I.7': seccion }, intentos), []);
  assert.equal(seccionCompleta(seccion, intentos), true);
});
test('aciertos de los últimos 7 días', () => {
  assert.equal(aciertos([bien(…), mal(…), bien(…), bien(…)], hoy), 75);
  assert.equal(aciertos([], hoy), null);
});
```

El `indice` del test se lee de `contenido/manual/indice.json`.

- [ ] **Paso 2:** `npm test` → fallan.
- [ ] **Paso 3:** implementar `avance.js` y los cambios de `db.js` (el store nuevo se crea en `onupgradeneeded` solo si no existe, como los demás).
- [ ] **Paso 4:** `npm test` → pasan.
- [ ] **Paso 5:** commit `feat: avance por parte y datos del dashboard`.

### Tarea 6: Pantallas de estudio

**Archivos:** crear `src/ui/estudio.js`; modificar `index.html` (pestaña «Aprender» primera y activa), `src/main.js` (iniciarla), `src/style.css`.

**Interfaces:**
- Consume: `validarSeccion(s, null)`, `corregir`, `separarEscrito`, `saveIntento`, `recordPracticeDay` y el `speak` de `tts.js`.
- Produce: `initEstudio(root, { speak, onPracticeDay })`.
- Las secciones se cargan con `import.meta.glob('../contenido/secciones/*.json', { eager: true })`; las que no validan se saltean.

- [ ] **Paso 1:** usar la skill `app-pantalla` con los bocetos 2 (carta), 3 (elegí la correcta) y 4 (completá el código).
- [ ] **Paso 2:** flujo: lista de secciones con contenido, agrupadas por parte → cartas de a una (Siguiente, Escuchar) → ejercicios con «Comprobar» y el panel verde o rojo → si está mal, «Releer la carta» o «Reintentar» → al terminar, `onPracticeDay('estudio')` y vuelta a la lista. Cada respuesta guarda un intento.
- [ ] **Paso 3:** «Completá el código» tiene los modos «Fichas» y «Escribir», como en el boceto.
- [ ] **Paso 4:** captura a 390 × 844 de cada pantalla, comparada con su boceto, y una pasada completa por I.7.
- [ ] **Paso 5:** `npm test && npx vite build` → pasan.
- [ ] **Paso 6:** commit `feat: pantallas de estudio`.

### Tarea 7: Dashboard de progreso

**Archivos:** modificar `src/ui/progress.js` (`renderProgress(root)`), `index.html` (pestañas Aprender, Practicar, Repaso y Progreso, como el boceto 5) y `src/style.css`.

**Interfaces:**
- Consume: `avancePorParte`, `aciertos`, `paraReforzar`, `getIntentos`, `computeStreak` y `getPracticeDates`, y `renderChallenge` para el reto de 21 días.

- [ ] **Paso 1:** usar la skill `app-pantalla` con el boceto 5. Única diferencia con el boceto: el segundo número es «Secciones · de 58» en lugar de «Tarjetas dominadas», porque las tarjetas llegan en la Fase 2.
- [ ] **Paso 2:** tocar un tema de «Para reforzar» abre esa sección en Aprender.
- [ ] **Paso 3:** captura a 390 × 844 comparada con el boceto 5, con datos reales después de estudiar I.7 en el navegador.
- [ ] **Paso 4:** `npm test && npx vite build` → pasan.
- [ ] **Paso 5:** commit `feat: dashboard de progreso`.

### Tarea 8: Quitar lo de eterIng que eterProg no usa

**Archivos:** borrar la pestaña Lecciones y su código (`src/lessons/`, `src/ui/lessons.js`, `src/ui/listening.js`, `src/domain/lessons-contracts.js` y sus tests) y el selector de idioma (el idioma queda fijo en español). Antes de borrar cada archivo, `grep -rn` de sus importaciones.

- [ ] **Paso 1:** borrar y arreglar las importaciones que queden.
- [ ] **Paso 2:** `npm test && npx vite build` → pasan. La cantidad de tests baja solo por los archivos borrados.
- [ ] **Paso 3:** commit `chore: quitar lo de eterIng que eterProg no usa`.

### Tarea 9: APK

**Archivos:**
- Crear: `src/api.js`, `tests/api.test.js`, `capacitor.config.json` (`appId: "com.etercore.eterprog"`, `appName: "eterProg"`, `webDir: "dist"`), `android/` (con `npx cap add android`).
- Modificar: los `fetch('/api/…')` de `src/chat.js`, `src/audio.js` y `src/main.js`; `package.json` (`@capacitor/core` y `@capacitor/android` ^8, `@capacitor/cli` ^8 en dev); `.env.example` (`VITE_API_BASE=`); `android/app/src/main/AndroidManifest.xml` (permiso `RECORD_AUDIO`).

**Interfaces:**
- Produce: `apiUrl(path: string): string` = `(import.meta.env?.VITE_API_BASE ?? '') + path`.

- [ ] **Paso 1: test que falla**

```js
test('apiUrl sin base devuelve la ruta relativa', () => {
  assert.equal(apiUrl('/api/chat'), '/api/chat');
});
```

- [ ] **Paso 2:** implementar `apiUrl` y usarla en los cuatro `fetch`.
- [ ] **Paso 3:** instalar Capacitor, `npm run build`, `npx cap add android`, agregar el permiso.
- [ ] **Paso 4:** `npm test && npx vite build && npx cap sync android` → pasan.
- [ ] **Paso 5:** commit `feat: APK con Capacitor` y PR.
- [ ] **Paso 6 (Ramiro, en su PC):** skill `app-apk`. Esperado: la app abre en el OPPO, se estudia I.7 entera y funciona en modo avión.
