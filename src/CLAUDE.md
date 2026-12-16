# src · la app

La app que corre en el navegador: sesión de estudio, chat con el profe, voz, repaso y dashboard. Parte del código de eterIng.

## Qué hay acá

- `main.js`: arranque y pestañas. `style.css`: los tokens visuales de eterIng.
- `domain/`: lógica sin pantalla, cada archivo con su test en `tests/`.
- `ui/`: una pantalla o pestaña por archivo.
- `db.js`: IndexedDB (todo queda en el celular).
- El servidor vive en `lib/` (lógica) y `api/` (entradas de Vercel). La app lo llama en el mismo origen (`/api/...`).

## Tareas

| Tarea | Skill | Cada cuánto | Entra | Sale |
|---|---|---|---|---|
| Hacer o cambiar una pantalla | `app-pantalla` | Por pantalla | Boceto del lienzo | Pantalla igual al boceto, con captura |

## Reglas del área

- El cambio más chico que resuelve todo (`ponytail`). Primero se reutiliza lo que ya hace eterIng.
- Las pantallas son iguales a los bocetos, con los tokens de `style.css`. Sin librerías nuevas de interfaz.
- La lógica va en `domain/` con su test (`npm test`). Las pantallas, en `ui/`.
- Textos en español rioplatense, escritos directo en español.
- Los modelos de Groq se cambian solo en `lib/config.js`.
