---
name: app-pantalla
description: Hace o cambia una pantalla de eterProg igual a su boceto, con los tokens de eterIng. Usala cuando Ramiro pida "hacé la pantalla de…", "cambiá el dashboard", "que la carta se vea como el boceto", aunque no la nombre.
---

# Hacer una pantalla

## Antes de empezar

Leé `src/CLAUDE.md`. Abrí el boceto de la pantalla en el lienzo (https://claude.ai/artifact/HDwgcvD1qGHoLjcngWjU7j) y usá la skill `clon-fiel`: la pantalla tiene que quedar idéntica al boceto, no reinterpretada. Si la pantalla no tiene boceto, preguntá antes de inventar uno.

## Pasos

1. Buscá en `src/style.css` las clases de eterIng que ya resuelven la pieza (burbujas, `.btn-primary`, `.setup-nav`, `.stat-box`, `.challenge-grid`) y usalas antes de crear clases nuevas.
2. Escribí la pantalla en `src/ui/<pantalla>.js`, con una función `init<Pantalla>(root, deps)` o `render<Pantalla>(root)` como las que ya existen.
3. Lo que calcule algo (corregir, sumar, ordenar) va en `src/domain/` con su test, no en la pantalla.
4. Botones e inputs reales, con `aria-label` si solo tienen ícono y al menos 44 px de alto en lo que se toca.
5. Corré la app (`npm run dev`) y sacá una captura a 390 × 844, el tamaño del boceto.

## Resultado

La pantalla en `src/ui/`, sus estilos en `src/style.css` y la captura comparada con el boceto.

## Verificación

- La captura y el boceto coinciden en colores, tipografía, espaciado y textos.
- `npm test` y `npx vite build` pasan.
