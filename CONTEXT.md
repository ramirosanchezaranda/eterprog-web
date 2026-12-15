# Contexto de eterProg

Fecha de última revisión: 2026-12-14

## Qué es

App web donde un profe de IA enseña programación y prepara entrevistas, con el Tech Career Manual como única base. Es el proyecto principal de Ramiro y reemplaza a AutoCompleteHelp. Uso propio. Diseño completo: `docs/diseno.md`.

## El manual

- Tech Career Manual, Edición 05 (diciembre de 2026): 339 páginas, Parte 0, ocho partes y seis apéndices, 124 secciones en total.
- Original y texto en `contenido/manual/`. Índice de secciones: `contenido/manual/indice.json`.
- La v1 trae las Partes I (18 secciones), II (18), III (11) y VIII (11): 58 secciones.
- Las tarjetas de repaso y los «checkpoints sin red» están dentro del PDF, en la última sección de cada parte («Repaso de la Parte …»). La Parte I no tiene tarjetas ni checkpoint.
- Etiquetas de vigencia: P (principio), T (patrón), H (herramienta fechada, con sello de verificación).

## El celular

La web también se prueba en el celular de Ramiro: OPPO Reno12 F 5G: 12 GB de RAM, MediaTek Dimensity 6300 (gama de entrada), Android 14 actualizable a 15. Todo se prueba ahí.

## Stack

- Base: de eterIng (`github.com/ramirosanchezaranda/etering`) se toma solo el estilo. La app es propia: un chat con el profe, cartas y ejercicios, progreso y reto de 21 días. JavaScript sin framework + Vite e IndexedDB.
- Servidor: funciones de Vercel en el proyecto `eterprog-web` (no el de eterIng), con su propia clave de Groq, que vive solo en Vercel y en `.env`.
- Modelos de Groq: `openai/gpt-oss-120b` (chat), `openai/gpt-oss-20b` (rápido), `whisper-large-v3` (voz a texto), `qwen/qwen3.8-27b` (imágenes, en preview).
- Web: sitio estático de Vite en Vercel (proyecto `eterprog-web`). El APK con Capacitor vive en el repo `eterprog`.
- Gemma en el teléfono: después de la v1.

## Presupuesto

Un gasto chico por mes: Groq en plan pago y un servicio de búsqueda para las entrevistas. Nada más sin preguntar.

## Estilo

- Visual: el estilo de eterIng (tokens en `src/style.css`, tipografía Inter Tight). Bocetos: https://claude.ai/artifact/HDwgcvD1qGHoLjcngWjU7j
- Textos y voz del profe: español rioplatense con voseo, directo. Si algo no está en el manual, el profe lo dice en vez de inventarlo.
- Código mostrado o pedido: un comentario arriba de cada línea; en los ejercicios, Ramiro también escribe comentarios.

## Fuera de la v1

Gemma en el teléfono, Partes IV a VII, cursos de AutoCompleteHelp y exámenes (checkpoints). Están en `docs/roadmap.md`.
