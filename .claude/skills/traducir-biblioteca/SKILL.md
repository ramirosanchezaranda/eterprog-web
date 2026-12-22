---
name: traducir-biblioteca
description: Traduce al español toda la biblioteca de System Design (213 artículos de ByteByteGo) en una sola pasada, con agentes Haiku en paralelo. Usala cuando Ramiro escriba «TRADUCIR», o diga "traducí la biblioteca" o "traducí System Design".
---

# Traducir la biblioteca

Palabra clave: **TRADUCIR**. Cuando Ramiro la escribe, se hace todo esto sin preguntar.

## Pasos

1. En una rama nueva desde `main` (`traduccion-AAAA-MM-DD`), corré:
   `node scripts/traduccion.mjs preparar --lotes 11`
   Arma en `lib/biblioteca/es/_lotes/` un lote por agente con lo que falta (salta lo ya traducido y bien). Si dice «0 pendientes», saltá al paso 4.
2. **En un solo mensaje**, lanzá un agente `traductor-biblioteca` por cada lote que listó el comando, todos en paralelo (Agent con `subagent_type: "traductor-biblioteca"`; el modelo, Haiku, ya está en su definición). Prompt de cada uno, solo esto:
   `Traducí el lote lib/biblioteca/es/_lotes/lote-NN.json siguiendo tus instrucciones.`
   Esperá a que terminen todos.
3. Corré `node scripts/traduccion.mjs verificar`. Si marca problemas (falta, JSON roto, texto corto o que sigue en inglés), repetí el paso 1 con `--lotes` igual a la cantidad de pendientes dividido 10 (mínimo 1) y el paso 2 **una sola vez más**. Lo que siga mal después, anotalo para Ramiro; no reintentes en bucle.
4. `npm test` y `npx vite build`. Abrí 3 traducciones al azar y compará con el original: que no falten párrafos y que los términos técnicos sigan en inglés.
5. `node scripts/traduccion.mjs limpiar`, commit `feat(biblioteca): traducción al español (N de 213)`, push y PR contra `main` por REST (`gh api repos/ramirosanchezaranda/eterprog-web/pulls`).

## Resultado

`lib/biblioteca/es/SD.001.json` … `SD.213.json` con `{id, titulo, texto}`. La app los muestra sola: el lector abre en español y tiene «Ver original»; el buscador busca en los dos idiomas.

## Verificación

- `verificar` termina con «213 de 213 traducciones bien», o el resumen a Ramiro lista los ids que quedaron mal y por qué.
- Los rótulos de los diagramas siguen en inglés: están dibujados en la imagen.
- El profe sigue citando el original en inglés (la cita se verifica contra ese texto).
