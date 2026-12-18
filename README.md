# Estructuras articuladas planas

Aplicación web docente para definir estructuras articuladas planas isostáticas y estudiar su resolución por el método de los nudos y el método de las secciones. Se prepara como herramienta de aprendizaje para la materia **Fundamentos Físicos para la Arquitectura 1** de la Escuela Técnica Superior de Arquitectura de A Coruña (Universidade da Coruña).

Comparte la identidad gráfica, los criterios de interacción y la filosofía docente de «Ejes principales de inercia» y «Diagramas de esfuerzos en estructuras isostáticas planas», pero es una aplicación independiente.

Es una web estática: funciona en GitHub Pages y también abriendo `index.html` directamente desde el disco, sin instalación ni servidor.

## Estado: v1.1

v1.1: tres idiomas, exámenes y archivos, como en la aplicación de inercias (detalle en `docs/idiomas-examenes-archivos.md`).

- **Exámenes**: grupo «Exámenes» del selector con cinco exámenes reales (1988, 1990, 2000, 2015 y 2025), cada uno con su enunciado y unas aclaraciones docentes. Se abren con «Ocultar resultados» activado. Los ejemplos anteriores se conservan (también el de 2002, en «Estructuras compuestas»). Las letras de los nudos son las de la aplicación; las aclaraciones dan la equivalencia con las del original.
- **«Ocultar resultados»** activado al abrir, destacado y justo debajo del selector de ejemplos, con una línea que explica que los resultados están tapados.
- **Idiomas** castellano, galego e English (selector en la cabecera). Al abrir: `?lang=` en la dirección, después la elección guardada, después el idioma del navegador y, si no se admite, inglés. Coma decimal en castellano y gallego, punto en inglés. Cambiar de idioma conserva la estructura, el método, el corte, el orden de los nudos, «Ocultar resultados» y los valores ya descubiertos.
- **Mis estructuras** (guardadas en el navegador), **Exportar** (estructura actual en SVG a escala 1:100 en mm con capas y metadatos, estructura actual en JSON, ejercicio en PDF, copia de seguridad de todas en JSON) e **Importar** (un solo control para JSON, copias de seguridad y SVG; un SVG dibujado en otro programa se abre con vista previa y escala). Abrir un archivo o una estructura guardada se puede deshacer.
- **PDF del ejercicio**: enunciado (texto, esquema acotado vectorial, tabla de datos, aclaraciones y lo que se pide) y, si se marcan, reacciones, método de los nudos, método de las secciones y tabla de axiles con el esquema final. Con «Ocultar resultados» activado ningún apartado viene marcado. Siempre en colores claros, aunque la página esté en modo oscuro.

v1.0: primera versión completa para publicar. Reúne todo lo desarrollado hasta la v.11.2 e incorpora el apartado «La teoría en una página» (`js/graficos/teoria.js`): ocho bloques de consulta rápida con croquis fijos, independientes del ejercicio activo, en dos columnas en pantallas amplias y en una en las estrechas. Solo en castellano en la v1.0; traducida al gallego y al inglés en la v1.1 (detalle en `docs/teoria.md`). Autoría: Pepe Vázquez-Rodríguez, con Claude como principal desarrollador y ChatGPT como supervisor del trabajo.

Ajustes de la v1.0: el nombre del ejemplo cargado (y su enunciado, si lo tiene) queda a la vista junto al editor, con el aviso «Modificación del ejemplo» si la estructura cambia; la opción «Ocultar resultados para resolver primero a mano» está también junto al selector de ejemplos, sincronizada con las de los apartados 2 y 3; el método de las secciones explica su alcance general frente al de la aplicación (cortes de exactamente tres barras) y avisa cuando la estructura no admite ningún corte válido de tres barras.

v.11.2: cuando la estructura son tres partes rígidas unidas en cadena por dos articulaciones interiores (como la cercha del examen de 2002, en la biblioteca de ejemplos), el apartado 2 la separa en tres cuerpos con sus fuerzas de enlace: diagramas de sólido libre, nueve ecuaciones, una secuencia para resolver a mano y comprobaciones (detalle en `docs/dos-articulaciones.md`).


v.11.1: junto al orden de resolución se muestra el nudo inicial y la acción «Elegir nudo inicial». El estudiante pulsa en el esquema el nudo por el que empezaría; si se puede (una o dos incógnitas de direcciones independientes y las dos ecuaciones cumplidas), la secuencia se rehace desde cero con las cargas y las reacciones del apartado 2 y ese nudo es el paso 1; si no, se explica el motivo junto al nudo y se conserva la secuencia. «Volver al inicio automático» y revalidación al editar la estructura. Base: v.11 (revisión didáctica, gráfica y matemática).

Fases 1 y 2 cerradas en v.07 (editor y motor de cálculo), fase 3 en v.08 (representación de los resultados), fase 4 en v.09 (método de los nudos), fase 5 en v.10 (método de las secciones). Fase 6: revisión del conjunto, sin funciones nuevas (detalle en `docs/resumen-fase-6.md`).

### Revisión (fase 6)

- Precisión: los métodos de los nudos y de las secciones calculan con todos los decimales; un esfuerzo es nulo con el mismo criterio que el motor (|N| ≤ 10⁻⁵ veces la mayor carga) y el redondeo (dos decimales, la mitad hacia fuera, nunca −0,00) es el mismo en toda la aplicación.
- Ecuaciones sin saltos: cada paso escribe la ecuación agrupada («Operando») y el despeje, con los decimales justos para que la división escrita dé el resultado mostrado. En los nudos, con dos incógnitas, se despeja primero la que está sola en una ecuación y se sustituye en la otra; si no, se indica que se resuelven juntas. Si el método de los nudos se detiene, se dice por qué no se puede resolver cada nudo que queda.
- Secciones: la comprobación incluye ΣM respecto a otro nudo de la parte; un corte cuyas barras casi concurren (o con la estructura cerca de poder moverse) se avisa como «muy sensible».
- Croquis: un único criterio para colocar los rótulos sin solaparse (`EA.Svg.rotulador`), en los croquis de los nudos, el polígono de fuerzas, las secciones y el esquema de resultados; el rótulo de φ ya no pisa los nombres de los nudos.
- Rendimiento: una sola descomposición SVD por clasificación, reutilizada para el rango y la amplificación, y recordada mientras no cambie la geometría.

### Método de las secciones (fase 5)

En el apartado 3, un selector «Nudos / Secciones / Ambos» (por defecto, Nudos). El corte, la parte elegida y el orden elegido en los nudos se conservan al cambiar de opción.

- Corte: se pulsan en el esquema exactamente tres barras (se dice cuántas faltan; una cuarta se rechaza con un aviso; pulsar una barra la quita; «Nuevo corte» empieza de cero). El corte se rechaza, diciendo por qué, si no separa la estructura en dos partes, si alguna barra cortada tiene los dos extremos en la misma parte, si dos barras están en la misma recta, si las tres son paralelas o si concurren en un punto. Dos barras paralelas y una tercera que no lo es sí se admiten.
- Parte: se propone la más sencilla (sin apoyos si la hay; si no, la de menos cargas y reacciones) y se puede elegir la otra; los esfuerzos son los mismos.
- Pasos: una ecuación por incógnita en la que no aparecen las otras dos. Momentos (Ritter) respecto al punto donde se cortan las otras dos rectas, sea un nudo o no; si las otras dos son paralelas, proyección en x, en y o perpendicular a ellas. Momentos por componentes horizontales y verticales con su brazo, ecuación simbólica, sustitución, despeje y resultado; comprobación con ΣFx y ΣFy de la parte, y contraste con el cálculo global (y con el método de los nudos en «Ambos»), que no interviene en la resolución.
- Croquis de cada ecuación: la parte, las barras cortadas (incógnitas a tracción, verde a trazos), cargas en cian, reacciones en azul, monigote en el punto de momentos, prolongaciones de las rectas hasta él (si queda lejos, se indica su posición) y cotas de los brazos con el color de la fuerza. Figura final con los esfuerzos en su sentido real.
- «Ocultar resultados»: los croquis de los pasos no llevan resultados; ecuaciones, despejes, comprobación y contraste se tapan y la figura final se oculta hasta pulsarla.

### Método de los nudos (fase 4)

Adaptación del método de los nudos de la aplicación «Diagramas de esfuerzos en estructuras isostáticas planas» (v.06.3, mismo autor, MIT), copiada y adaptada sin crear ninguna dependencia entre las dos aplicaciones.

- Apartado 3. Planteamiento: b + r = 2n, hipótesis de tracción, barras nulas reconocibles sin calcular (nudo sin cargas ni apoyo con dos barras no alineadas, o con tres de las que dos están alineadas, también en cascada) y esquema de la estructura con el orden de resolución numerado (cada número lleva a su paso). Las reacciones son las del apartado 2, también cuando hay más de tres y la estructura se separa por la rótula.
- Cada paso: fuerzas conocidas y de dónde vienen, ΣFx = 0 y ΣFy = 0 con los valores ya sustituidos, resultado con (tracción) o (compresión), la razón de una barra nula, la comprobación (con una incógnita, la otra ecuación; con ninguna, el nudo entero; el último nudo cierra la resolución). Las barras nulas ya calculadas entran en los pasos siguientes como conocidas (se dice que no aportan nada).
- Figuras de la referencia: equilibrio del nudo con ejes X e Y, ángulo agudo θ de cada barra, proyecciones N·cos θ y N·sen θ, incógnitas supuestas a tracción (verde, a trazos) y fuerzas conocidas en su sentido real (gris), y polígono de fuerzas cerrado a escala. Cargas en cian y reacciones en azul, como en el resto de esta aplicación.
- Orden automático (el de la referencia: nudo con alguna fuerza conocida y como máximo dos incógnitas no alineadas; primero los de dos incógnitas y los vecinos del último resuelto). Debajo de cada paso, los otros nudos que también se podían resolver en ese momento: al pulsar uno, los pasos anteriores se mantienen y el resto se rehace; «Volver al orden automático» deshace la elección.
- «Ocultar resultados para resolver primero a mano» (apartados 2 y 3, como en la referencia): cada valor se tapa y se descubre al pulsarlo. Sin pistas indirectas: el texto tapado pierde su color, el dibujo de la estructura no lleva resultados ni leyenda, las figuras con fuerzas ya calculadas muestran un planteamiento (todo supuesto, sin valores, con todas las reacciones del nudo) y el polígono de fuerzas y el esquema final se ocultan del todo hasta que se pulsan.

### Resultados (fase 3)

- Barras según su axil N (N > 0 tracción, N < 0 compresión, N = 0 nula): tracción en el verde azulado del axil de la aplicación de diagramas, compresión en el rojo anaranjado de su paleta y nula en gris discontinuo con dos rayitas que la cruzan (la marca de barra nula de aquella aplicación).
- Botones independientes: colores, valores y grosor proporcional a |N| (entre 2,5 y 13 px; representa el esfuerzo, no la sección). El valor (kN, con signo y dos decimales; un valor no nulo demasiado pequeño se escribe con las cifras necesarias, nunca como 0,00) va debajo del nombre de la barra, centrado y con su mismo giro. «Mostrar» oculta o muestra todos los resultados; la definición de la estructura queda siempre a la vista. Leyenda bajo el dibujo.
- Nombres y valores no pisan nudos, cotas, cargas, ángulos ni reacciones ni cortan barras. Si el valor de una barra no cabe a la escala del dibujo no se escribe y se dice cuál (se ve ampliando, pulsando la barra o en la tabla).
- Tabla compacta (barra, N, estado) sincronizada con el dibujo en los dos sentidos; seleccionar no cambia la geometría ni interfiere con las herramientas.
- Reacciones dibujadas en su sentido real con su módulo, y equilibrio global como en la aplicación de diagramas: ΣM en el apoyo con más incógnitas, ΣFy, ΣFx y comprobación con ΣM en otro punto, cada paso con su esquema (reacciones por calcular en su color y sentido supuesto, las ya calculadas en azul con su valor, y el monigote de pie en el punto de momentos), y el criterio positivo de signos. «Reacciones tras el cálculo», a todo el ancho, con las cotas, las cargas y las reacciones en su sentido real. Con más de tres reacciones, la estructura se separa por su rótula común, como los pórticos triarticulados de la aplicación de diagramas: cada parte da una ecuación más (ΣM nulo en la rótula con las fuerzas de esa parte), con su esquema (la otra parte a trazos y la rótula marcada); si dos ecuaciones comparten dos incógnitas se resuelven juntas. Ejemplo «Cercha triarticulada». Las cargas se dibujan en cian, algo más gruesas (se ven sobre las barras) y las reacciones nulas se indican con «= 0». Si ni así se pueden obtener las reacciones (no hay rótula que separe la estructura), se dice y no se plantea el procedimiento.
- Los resultados se recalculan con cualquier cambio y desaparecen si la estructura deja de ser resoluble. Se mantienen los avisos de estabilidad y de configuración próxima a la inestable.

### Editor (fase 1)

**Definición de la estructura** y comprobación de isostatismo. El método de los nudos y el de las secciones, paso a paso, llegarán en las fases 4 y 5.

- Con «Seleccionar» todo se edita directamente en el dibujo: pulsar un elemento abre su ventana de edición; se arrastran nudos (soltar un nudo sobre otro los une), barras, apoyos y cargas (hasta otro nudo); apoyos y cargas se giran con su tirador (imán de 5°).
- Los botones de la columna derecha solo añaden: nudo, barra, apoyo fijo, apoyo móvil y carga. Los de nudo, apoyos y carga también se arrastran hasta el dibujo.
- Nudos con imán a la rejilla y a las barras. Un nudo sobre una barra la parte en dos, y dos barras que se cruzan se unen con un nudo en el punto de cruce: en una estructura articulada no hay barras continuas a través de un nudo ni cruces sin nudo.
- Barras nombradas con las letras de su nudo inicial y final. Al borrar una barra se borran sus nudos que quedan sueltos.
- Apoyos fijos y móviles con orientación α de 0° a 360° (dirección del suelo hacia el nudo; en el móvil, dirección de la reacción).
- Cargas puntuales en los nudos con cualquier dirección: valor P (kN) y ángulo θ; la rueda del ratón cambia los valores de la ventana.
- Clasificación en directo: isostática, mecanismo, hiperestática internamente (sobran barras), externamente (sobran vínculos) o interna y externamente, o forma crítica (b + r = 2n y rango de la matriz de equilibrio).
- Letras de los nudos automáticas: de abajo arriba y, en cada altura, de izquierda a derecha.
- Cotas que se editan en su sitio, como en las otras aplicaciones: al pulsarlas aparece un cuadro sobre la cota donde se teclea el valor o se cambia con la rueda, de 0,05 en 0,05 m con o sin imán (con Mayús, de 0,50 en 0,50 m; Intro o salir aplica, Esc cancela; se desplaza lo de la derecha o lo de arriba, o el otro lado si allí hay algo bloqueado) y candados en las cotas y en los nudos, como en la aplicación de isostáticas. Una cota entre dos nudos con candado queda fijada. Una cota 0 alinea los nudos en vertical u horizontal. Al cambiar una cota que abarca varias parciales (por ejemplo, la luz total), el cambio se reparte entre ellas en proporción a su longitud; las que tienen candado no cambian.
- Quitar un nudo al que llegan dos barras deja una barra recta entre los otros extremos; al borrar una barra, dos barras que quedan en línea se unen. Herramienta «Tramo recto» (R): dos nudos pulsados (o una barra) fijan la recta de referencia y cada nudo que se pulsa después pasa a esa recta (al punto más próximo), sin borrar nudos.
- Al girar una carga, se pega a la dirección de las barras del nudo y a su perpendicular. Una carga nueva en un nudo que ya tiene otra sale girada para no superponerse.
- Referencias al dibujar, como en isostáticas: punto medio de una barra, pie de la perpendicular desde el nudo inicial y perpendicular a una barra por el nudo inicial. Líneas guía horizontales y verticales por los nudos (primero el último colocado) para poner un nudo a la misma altura o en la misma vertical, también donde la guía corta otra barra. Al arrastrar un nudo, se pega a la vertical o la horizontal de cualquier otro nudo.
- Distancia mínima de 0,50 m entre nudos (limitación docente): un nudo que al terminar de moverse queda a menos de otro se une al más próximo, que conserva su posición, barras y cargas (con aviso, un solo paso de deshacer). No se unen si los dos tienen apoyo o si cambiaría una cota bloqueada; los cruces, cotas o desplazamientos que dejarían dos nudos más cerca no se admiten.
- Advertencia cuando la estructura isostática está próxima a una configuración inestable: con la SVD de la matriz de equilibrio se calcula la mayor amplificación de una fuerza unidad en un nudo (axiles y reacciones); por encima de 20 se avisa. Solo depende de la geometría y de los apoyos.
- Ángulo de cargas y apoyos en ejes globales o en ejes locales de una barra que llega al nudo (botones ∥ y ⊥); en locales giran con la barra. Al girarlos con el tirador se pegan a la dirección de las barras del nudo y a su perpendicular.
- Selección múltiple como en la aplicación de ejes principales: botón junto a «Encuadrar», Ctrl+clic o Mayús+clic en barras o nudos, Mayús+arrastrar el fondo (rectángulo) y Ctrl+A. Arrastrar un elemento de la selección (o las flechas) mueve todos sus nudos a la vez: las barras seleccionadas conservan longitud y orientación (un cordón entero, por ejemplo). Supr borra la selección y Esc la quita.
- Cotas con dos decimales, ver u ocultar cargas, cotas, ángulos y nombres de barras; deshacer y rehacer, zoom, desplazar y encuadrar (también con doble clic de la rueda); la ventana flotante se arrastra por su título; ejemplos; modo claro y oscuro.

Unidades: m y kN.

## Estructura del repositorio

| Archivo | Contenido |
|---|---|
| `index.html` | Página y orden de carga de los scripts |
| `css/estilos.css` | Identidad común y estilos del editor |
| `img/` | Logotipos |
| `js/nucleo/geometria.js` | Geometría plana (sin DOM), compartida por el editor y el futuro motor |
| `js/editor/modelo.js` | Datos de la estructura, operaciones de edición e historial (sin DOM ni cálculo) |
| `js/editor/editor.js` | Dibujo SVG e interacción |
| `js/editor/paneles.js` | Listas de nudos, barras, apoyos y cargas, y ventana flotante de edición |
| `js/nucleo/motor.js` | Motor de cálculo (sin DOM): matriz de equilibrio, rango por SVD, clasificación (m, h), validación, reacciones, axiles y comprobaciones |
| `js/didactica/calculo.js` | Pasa la estructura del editor al motor y nombra los resultados |
| `js/didactica/isostatismo.js` | Explicación del isostatismo para el estudiante |
| `js/didactica/equilibrio.js` | Procedimiento del equilibrio global (orden de las ecuaciones, términos, signos y valores), sin DOM |
| `js/didactica/nudos.js` | Método de los nudos (sin DOM): barras nulas, recorrido (automático o con los nudos elegidos), comprobación con el motor |
| `js/graficos/nudos.js` | Presentación del método de los nudos: pasos, ecuaciones, equilibrio de cada nudo, polígono de fuerzas y apartado 3 |
| `js/didactica/secciones.js` | Método de las secciones (sin DOM): validación del corte, parte propuesta, ecuaciones de Ritter o de proyección, comprobación |
| `js/graficos/secciones.js` | Presentación del método de las secciones: esquema para elegir el corte, croquis de cada ecuación (monigote, prolongaciones, cotas) y resultado |
| `js/graficos/resultados.js` | Representación de los resultados: capa del dibujo, leyenda, tabla, ecuaciones y croquis |
| `js/graficos/svg.js` | Primitivas de dibujo y formato numérico |
| `js/app.js` | Orquestador: barra de herramientas, ejemplos, teclado, tema |
| `js/i18n.js`, `js/idiomas/gl.js`, `js/idiomas/en.js` | Idiomas: elección al abrir, traducción de la página y de los textos generados, formato decimal. La clave de cada texto es el castellano |
| `js/archivos/formato.js` | Formato de los archivos (JSON y SVG), validación, copia de seguridad, lectura de SVG de otros programas (sin DOM salvo `extraerSVG`) |
| `js/archivos/pdf.js`, `js/archivos/fuente-pdf.js` | PDF del ejercicio: captura vectorial de los croquis, composición A4 y fuente incrustada |
| `datos/ejemplos.js` | Biblioteca de ejemplos y exámenes (solo datos) |
| `pruebas/` | Pruebas del modelo, del motor y de los resultados (Node) y del editor en el navegador |

El motor de cálculo (`js/nucleo/`) y los procedimientos docentes (`js/didactica/`) están separados del editor.

## Pruebas

```
node pruebas/modelo.test.js
node pruebas/motor.test.js
node pruebas/resultados.test.js
node pruebas/nudos.test.js       # método de los nudos: ejercicios a mano, ecuaciones escritas, órdenes alternativos, figuras
node pruebas/secciones.test.js   # método de las secciones: ejercicios a mano, validación, todos los cortes de los ejemplos, croquis
node pruebas/tipologias.test.js  # 135 cerchas de 9 tipologías (5 a 31 nudos): resolución propia, analogía de la viga, nudos, secciones, clasificación, casos casi singulares
node pruebas/presentacion.test.js # divisiones escritas, −0,00, ΣM, ángulos y motivos de parada de los nudos
node pruebas/cuerpos.test.js      # dos articulaciones interiores: partes, secuencia del examen de 2002, carga de 6 kN
node pruebas/inicio.test.js       # elección del nudo inicial: triángulo A, B, C; motivos; ejemplos y Pratt de 36 nudos
node pruebas/teoria.test.js       # la teoría en una página: polígono del nudo, recuentos del bloque 3 con el motor, croquis isostáticos, ocho bloques
node pruebas/aleatorio.test.js   # 400 estructuras al azar (también triarticuladas): equilibrio de todos los nudos, método de los nudos y cortes al azar
node pruebas/idiomas.test.js      # todos los textos traducidos al gallego y al inglés, {0} y etiquetas conservados, idioma al abrir, decimales
node pruebas/archivos.test.js     # JSON y SVG de ida y vuelta en los tres idiomas, errores claros, copia de seguridad, SVG de otros programas
node pruebas/editor.e2e.js <ruta a playwright> <ruta a Chrome>
```

## Autoría y licencia

Pepe Vázquez-Rodríguez, Grupo de innovación educativa Diseño de Estructuras Arquitectónicas, ETSAC, Universidade da Coruña. Desarrollada con la ayuda de Claude (Anthropic).

Licencia MIT (ver `LICENSE`). El PDF incluye un subconjunto de la fuente **DejaVu Sans**, de licencia libre (Bitstream Vera / DejaVu), que permite incrustarla y redistribuirla. Los logotipos institucionales pertenecen a sus respectivos titulares y no están incluidos en esta licencia.
