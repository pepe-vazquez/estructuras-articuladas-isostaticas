# v1.1 · Exámenes, idiomas y archivos

Estructuras articuladas planas, versión 1.1 (18-12-2026). Este documento resume lo que se ha hecho, lo que está comprobado y lo que queda pendiente. **No se ha publicado nada.** Los repositorios de *Ejes principales de inercia* y de *Diagramas de esfuerzos* solo se han leído.

## 1. Qué hay nuevo

### Exámenes

- El selector tiene el grupo «Exámenes», como en la aplicación de inercias, con cinco exámenes reales: 1988, 1990, 2000, 2015 y 2025.
- Cada examen trae su enunciado y unas aclaraciones docentes: conversión de unidades, erratas corregidas y equivalencia de las letras.
- Las letras de los nudos son las que pone la aplicación. Así no se toca la función de nombrado, que ya estaba comprobada. Las aclaraciones dan la equivalencia con las letras del original.
- En el examen de 2015, la carga de 10 kN es perpendicular a los cordones.
- Los exámenes se abren con «Ocultar resultados» activado.
- Los ejemplos anteriores se conservan, también el examen de 2002 en «Estructuras compuestas». No hay exámenes ficticios.

### «Ocultar resultados», destacado y activado al abrir

- La casilla está justo debajo del selector de ejemplos, a todo el ancho y con un recuadro de color que llama la atención. En el móvil, también debajo del selector.
- Viene activada al abrir la aplicación: primero se resuelve a mano.
- Mientras está activada, una línea explica por qué no se ven los resultados: «Los resultados aparecen tapados: pulsa cada valor para descubrirlo, o desmarca esta casilla para verlos todos».
- Si se desmarca, el recuadro pasa a un borde gris discreto. Las casillas de los apartados 2 y 3 siguen sincronizadas con esta.

### Idiomas

- Hay tres idiomas: castellano, galego e English. El selector ES · GL · EN está en la cabecera, como en inercias.
- Idioma al abrir:
  1. `?lang=` en la dirección;
  2. la elección guardada;
  3. el idioma del navegador;
  4. si no hay ninguno de los anteriores, inglés.
- Separador decimal: coma en castellano y gallego, punto en inglés.
- Cambiar de idioma no pierde nada del trabajo: se conservan la estructura, el método, el corte, la parte, el orden de los nudos, el nudo inicial, «Ocultar resultados» y los valores ya descubiertos.
- Están traducidos los pasos de resolución, los croquis, la teoría, los ejemplos y los exámenes, los mensajes, los archivos y el PDF.

### Mis estructuras, exportar e importar

- **Guardar** en «Mis estructuras» de este navegador.
  - Si el nombre ya existe, pregunta «¿Sobrescribir?».
  - La papelera pide confirmación y deja la estructura en el editor.
  - Las estructuras guardadas aparecen en el selector con su número de nudos y barras.
- **Exportar** ofrece cuatro opciones:
  - **Estructura actual · SVG**
    - Escala 1:100 en mm (1 m = 10 mm).
    - Capas de Inkscape: BARRAS, NUDOS, APOYOS, CARGAS, COTAS y RÓTULOS. Los nombres de las capas van en el idioma de la página.
    - El modelo completo va en `<metadata>`, para volver a abrirlo aquí sin pérdidas.
  - **Estructura actual · JSON**: la estructura y el estado del ejercicio (ejemplo de origen, método, corte, parte, orden de los nudos, nudo inicial y «Ocultar resultados»).
  - **Ejercicio · PDF**: se describe más abajo.
  - **Todas mis estructuras · JSON**: copia de seguridad.
- **Importar** tiene un solo control:
  - Abre una estructura en JSON, un SVG exportado desde aquí o una copia de seguridad.
  - La copia de seguridad se añade sin sobrescribir nada:
    - lo idéntico se salta, también al importar la misma copia dos veces;
    - un nombre repetido con otra estructura se guarda como «nombre (2)».
  - Abrir una estructura se puede deshacer, como en inercias.
- **SVG dibujado en otro programa** (Rhino, Inkscape, Illustrator…):
  - Antes de abrirlo se muestra una vista previa con las barras reconocidas, la escala propuesta y las medidas resultantes, y se dice qué se ha ignorado.
  - Solo se toman como barras los trazos rectos continuos.
  - Se ignoran los textos, las flechas, las figuras rellenas, los trazos discontinuos, las curvas y las capas de cotas, cargas o apoyos.
  - No se inventan apoyos ni cargas.
  - Si se cancela, no cambia nada.
- Archivos que no se pueden abrir, con un error claro y sin cambiar nada:
  - un archivo de la aplicación de inercias;
  - un archivo de una versión más moderna;
  - un archivo dañado;
  - una estructura no válida.

### PDF del ejercicio

- **Enunciado:**
  - el enunciado del examen o un texto general;
  - el esquema acotado, vectorial, con apoyos y cargas y sin ningún resultado;
  - la tabla de datos (nudo, x, y, apoyo, cargas);
  - las aclaraciones;
  - «Se pide».
- **Apartados que se pueden marcar:**
  - reacciones y ecuaciones de equilibrio;
  - método de los nudos, en el orden elegido;
  - método de las secciones, con el corte y la parte elegidos;
  - tabla de axiles y esquema final.
- Sin ningún apartado marcado, se descarga solo el enunciado.
- Con «Ocultar resultados» activado, ninguna casilla viene marcada: la solución se incluye solo si se elige expresamente.
- Si no hay un corte válido elegido, el método de las secciones queda desactivado y se explica por qué.
- El PDF siempre sale en colores claros, también desde el modo oscuro.
- Todas las figuras son vectoriales: no hay ninguna imagen JPEG.
- La fuente DejaVu Sans va incrustada (solo los caracteres necesarios).
- Formato A4, con la materia en la cabecera y la fecha y «Página n de m» en el pie. Las tablas largas se parten y repiten la cabecera.

## 2. Verificado

| Qué | Cómo | Resultado |
|---|---|---|
| Cálculo, métodos y presentación sin cambios | 11 pruebas unitarias anteriores (modelo, motor, resultados, nudos, secciones, tipologías, presentación, cuerpos, inicio, teoría, aleatorio) | Todas superadas |
| Traducciones completas | `idiomas.test.js`: 856 textos con gallego e inglés, `{0}` y etiquetas HTML conservados; idioma al abrir en los cinco casos; decimales; los pasos cambian de idioma y los valores no | 7 de 7 |
| Archivos | `archivos.test.js` (nueva): JSON de ida y vuelta de los 13 ejemplos y exámenes exportado en cada idioma y abierto en los otros dos; SVG a 1:100 con capas y metadatos; errores claros; copia de seguridad sin duplicar al repetirla; SVG ajeno | 7 de 7 |
| Aplicación real en Chrome | `editor.e2e.js`: las 112 pruebas anteriores y las nuevas de idiomas, Mis estructuras, JSON, SVG, copia de seguridad, importaciones no válidas, SVG ajeno con vista previa y cancelación, PDF del enunciado solo (sin resultados, ninguna casilla marcada en modo oculto, fuente incrustada, sin imágenes) y PDF completo en inglés desde el modo oscuro (varias páginas, trazos oscuros sobre papel blanco) | 121 de 121, sin errores de JavaScript (incluida una prueba de la casilla «Ocultar resultados»: activada al abrir, entre el selector y Guardar, a todo el ancho) |
| Muestras | Generadas con la propia aplicación y vueltas a abrir en los tres idiomas: el SVG exportado en inglés, el JSON y la copia de seguridad, y el SVG de otro programa (8 nudos y 13 barras, todo lo demás ignorado) | Correcto |
| Revisión visual | PDF en castellano y en gallego, diálogo del PDF a 390 px y a 1300 px, botones en móvil | Correcto |

## 3. Pendiente o para revisar

- **Revisión de las traducciones por el profesor.** El gallego y el inglés los he escrito yo. En inglés he usado *joint*, *member*, *pinned support*, *roller support*, *method of joints / sections*, *tension / compression* y *zero-force member*.
- **Publicación.** No se ha subido nada a GitHub. La carpeta `estructuras-articuladas-github` no se ha tocado: la versión nueva está en `estructuras-articuladas-v1.1/app`.
- **SVG de otros programas.** Los extremos se unen si quedan a menos de 1 cm del modelo, es decir, 0,1 mm del dibujo a 1:100. Con un dibujo sin referencias a objetos, la aplicación avisa de que hay nudos demasiado cerca y no los une en silencio. Si se quiere más tolerancia, es una decisión docente.
- **Enunciado del examen de 2015.** Ocupa dos páginas: la figura es alta y las aclaraciones pasan a la segunda. El resto de los enunciados caben en una página.
- **Nombre de la estructura en el PDF.** Al cargar un ejemplo se conserva el nombre escrito en «Nombre para guardar», como en inercias. Si había un nombre de antes, el PDF lo añade al título y al nombre del archivo.
- **Pruebas en otros navegadores.** Solo se ha probado en Chrome: falta Safari y Firefox, y un móvil real.

## 4. Diferencias con *Ejes principales de inercia*

| Aspecto | Inercias | Articuladas | Por qué |
|---|---|---|---|
| Selector de idioma, orden al abrir, coma o punto | ES · GL · EN; `?lang`, guardado, navegador, inglés | Igual | — |
| Claves de traducción | Claves cortas (`ms.save`) | El texto en castellano es la clave | Muchos textos se generan en los pasos de resolución; así no se pierde ninguno (la prueba los busca en el código) |
| Si falta una traducción | Castellano | Castellano, y la prueba de idiomas falla | — |
| Guardar, sobrescribir, borrar | «Mis secciones» | «Mis estructuras», igual | — |
| En el selector | Número de piezas | Número de nudos y barras | — |
| Menú Exportar | SVG, JSON, PDF, separador, todas | Igual | — |
| SVG | mm a escala real, capas PIEZAS, HUECOS… | mm a escala 1:100, capas BARRAS, NUDOS, APOYOS, CARGAS, COTAS, RÓTULOS | Una cercha mide metros: a 1:1 no cabe en un plano |
| JSON | `{app, v, BP}` | `{app, v, unidades, estructura, ejercicio}` | Se guarda también el estado del ejercicio |
| Copia de seguridad | Salta lo idéntico, renombra «nombre (2)» | Igual, y además no duplica al importar la misma copia otra vez | — |
| Un archivo de la otra aplicación | — | Error claro: «Es un archivo de la aplicación de momentos de inercia…» | Las dos aplicaciones siguen sin depender una de otra |
| SVG de otros programas | Contornos cerrados → piezas | Trazos rectos → barras, con vista previa y escala; no inventa apoyos ni cargas | El modelo es distinto |
| Abrir un archivo | Se puede deshacer | Igual | — |
| PDF: apartados | Hay que marcar al menos uno | Sin ninguno se descarga el enunciado solo | Lo pide la especificación |
| PDF: modo oculto | — | Ninguna casilla marcada: hay que elegir la solución expresamente | Lo pide la especificación |
| PDF: figuras | Imágenes JPEG | Vectoriales | Más nítidas al imprimir y más ligeras |
| PDF: fuente | DejaVu Sans incrustada | Igual (DejaVu Sans y DejaVu Sans Bold, subconjunto) | — |
| PDF desde modo oscuro | — | Siempre en colores claros | Legible en papel blanco |

## 5. Archivos

- `js/archivos/formato.js`: formato JSON y SVG, validación, copia de seguridad y lectura de SVG de otros programas.
- `js/archivos/pdf.js` y `js/archivos/fuente-pdf.js`: PDF.
- `js/i18n.js`, `js/idiomas/gl.js` y `js/idiomas/en.js`: idiomas.
- `pruebas/idiomas.test.js` y `pruebas/archivos.test.js`: pruebas nuevas. `pruebas/claves.js` reúne los textos que hay que traducir.
