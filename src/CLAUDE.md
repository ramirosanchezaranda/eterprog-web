# src · la app

La app que corre en el navegador: chat con el profe, cartas y ejercicios, voz y progreso. De eterIng solo se toma el estilo.

## Qué hay acá

- `main.js`: arranque, pestañas (Aprender y Progreso), cronómetro y configuración. `style.css`: los tokens visuales.
- `chat.js`: pedido con streaming a `/api/chat`. `manual.js`: índice del manual y texto de cada sección, que baja solo cuando se usa. `audio.js`: dictado. `tts.js`: voz del profe.
- `domain/`: lógica sin pantalla, cada archivo con su test en `tests/`. `profe.js`: instrucciones, contrato JSON y citas verificadas. `sesion.js`: diagnóstico, temas y sección siguiente. `avance.js`: progreso por parte.
- `ui/`: una pantalla o pestaña por archivo. `chat.js` (Aprender), `estudio.js` (cartas y ejercicios), `progress.js` y `challenge.js` (Progreso).
- `db.js`: IndexedDB (todo queda en el celular).
- El servidor vive en `lib/` (lógica) y `api/` (entradas de Vercel). La app lo llama en el mismo origen (`/api/...`).

## Tareas

| Tarea | Skill | Cada cuánto | Entra | Sale |
|---|---|---|---|---|
| Hacer o cambiar una pantalla | `app-pantalla` | Por pantalla | Boceto del lienzo | Pantalla igual al boceto, con captura |

## Reglas del área

- El cambio más chico que resuelve todo (`ponytail`). Primero se reutiliza lo que ya hay en este repo.
- Las pantallas son iguales a los bocetos, con los tokens de `style.css`. Sin librerías nuevas de interfaz.
- La lógica va en `domain/` con su test (`npm test`). Las pantallas, en `ui/`.
- Textos en español rioplatense, escritos directo en español.
- Los modelos de Groq se cambian solo en `lib/config.js`.
