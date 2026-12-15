---
name: contenido-seccion
description: Arma y verifica las cartas y los ejercicios de una sección del manual para eterProg. Usala cuando Ramiro diga "armá la sección I.7", "generá el contenido de la Parte II" o "cargá esta sección", aunque no la nombre.
---

# Armar una sección

## Antes de empezar

Leé `contenido/CLAUDE.md`, la fila de la sección en `contenido/manual/indice.json` y su texto completo en `contenido/manual/secciones/<id>.txt`. Si la sección ya tiene `contenido/secciones/<id>.json`, preguntá antes de pisarlo.

## Pasos

1. Leé la sección entera y anotá sus 3 a 6 ideas centrales. Cada idea se convierte en una carta.
2. Escribí las cartas: `titulo`, `texto` (2 a 4 frases), `codigo` opcional, `analogia` opcional y `cita`.
3. Escribí entre 5 y 8 ejercicios. Tiene que haber al menos uno `opcion` y uno `frase`, y uno `codigo` si la sección enseña código. Cada ejercicio apunta a su carta (`carta`), explica la respuesta (`explicacion`) y lleva su `cita`.
4. Guardá el archivo en `contenido/secciones/<id>.json` con el formato de abajo.
5. Corré `node contenido/verificar.mjs <id>` y corregí hasta que diga `OK`.
6. Mostrale a Ramiro una carta y dos ejercicios como muestra, con la página del manual de donde salen.

## Formato

```json
{
  "id": "I.7",
  "titulo": "React: componentes, JSX, estado y hooks",
  "cartas": [
    { "id": "I.7-c1", "titulo": "…", "texto": "…", "codigo": "// …\n…", "analogia": "…", "cita": "…" }
  ],
  "ejercicios": [
    { "id": "I.7-e1", "tipo": "opcion", "carta": "I.7-c1", "pregunta": "…", "codigo": "…", "opciones": ["…", "…", "…"], "correcta": 2, "explicacion": "…", "cita": "…" },
    { "id": "I.7-e2", "tipo": "frase", "carta": "I.7-c1", "texto": "… ___ …", "huecos": ["estado"], "fichas": ["estado", "props", "efecto"], "explicacion": "…", "cita": "…" },
    { "id": "I.7-e3", "tipo": "codigo", "carta": "I.7-c2", "texto": "// guarda el turno ___\nconst [turno, ___] = useState(1);", "huecos": ["actual", "setTurno"], "fichas": ["actual", "setTurno", "turno", "useEffect"], "resultado": "Siguiente: 2", "explicacion": "…", "cita": "…" }
  ]
}
```

- `___` marca un hueco. Los huecos se llenan en orden con `huecos`, y cada valor de `huecos` está en `fichas`.
- `cita`: un fragmento copiado tal cual del texto de la sección, de 8 a 30 palabras. Es lo que prueba que el contenido no se inventó.
- `codigo` y `texto` de los ejercicios de código: un comentario arriba de cada línea. Al menos un hueco cae en un comentario.

## Reglas

- Nada que no esté en la sección. Si para explicar algo hace falta otra sección, nombrala («ver I.5») en vez de traer su contenido.
- Voseo, frases de menos de 25 palabras, analogías de la vida cotidiana en Argentina.
- Opciones incorrectas creíbles: errores que comete alguien que está aprendiendo, nunca absurdos.
- Las secciones «Repaso de la Parte …» no llevan cartas: sus tarjetas y su checkpoint se cargan en la Fase 2 (ver `docs/roadmap.md`).

## Resultado

`contenido/secciones/<id>.json`, verificado.

## Verificación

`node contenido/verificar.mjs <id>` imprime `OK` y `npm test` sigue en verde. Sin eso, la sección no está terminada.
