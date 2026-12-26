**Castellano** · [Galego](README.gl.md) · [English](README.en.md)

# Estructuras articuladas planas

Aplicación web interactiva para definir estructuras articuladas planas isostáticas y estudiar su resolución paso a paso: reacciones, método de los nudos y método de las secciones. Se ha preparado como herramienta de aprendizaje para el estudiantado de la materia **Fundamentos Físicos para la Arquitectura 1** de la Escuela Técnica Superior de Arquitectura de A Coruña (Universidade da Coruña).

**Abrir la aplicación:** [pepe-vazquez.github.io/estructuras-articuladas-isostaticas](https://pepe-vazquez.github.io/estructuras-articuladas-isostaticas/)/

Es una web estática: no necesita instalación ni conexión a ningún servidor propio. Funciona en cualquier navegador actual, en ordenador, tableta o móvil, y también abriendo `index.html` directamente desde el disco.

## Qué permite hacer

- **Definir la estructura en el dibujo:** nudos, barras, apoyos fijos y móviles (también inclinados) y cargas puntuales en los nudos, en cualquier dirección.
  - Con «Seleccionar», al pulsar un elemento se abre su ventana de edición. Los nudos, las barras, los apoyos y las cargas se arrastran. Los apoyos y las cargas se giran con su tirador.
  - Imán a la rejilla, al punto medio de las barras, a las perpendiculares y a líneas guía horizontales y verticales por los nudos.
  - Las cotas se editan en su sitio, tecleando o con la rueda del ratón. Las cotas y los nudos se pueden bloquear con un candado.
  - Selección múltiple, deshacer y rehacer, zoom y encuadre.
- **Comprobar el isostatismo:** la estructura se clasifica en directo como isostática, mecanismo, hiperestática (interna o externamente) o forma crítica. También se avisa cuando está cerca de una configuración inestable.
- **Reacciones y equilibrio global** paso a paso, con un esquema en cada ecuación.
  - Con más de tres reacciones, la estructura se separa por su rótula, como en los pórticos triarticulados.
  - Con dos articulaciones interiores, se separa en tres cuerpos.
- **Método de los nudos:**
  - barras nulas reconocibles sin calcular;
  - orden de resolución automático, o elegido por el estudiante (también el nudo inicial);
  - en cada paso, ΣFx = 0 y ΣFy = 0, el despeje y la comprobación;
  - figura del equilibrio del nudo y polígono de fuerzas a escala.
- **Método de las secciones:**
  - corte de tres barras elegido en el esquema; si el corte no es válido, se explica por qué;
  - parte propuesta, que se puede cambiar;
  - ecuaciones de momentos (Ritter) o de proyección, con croquis acotados y comprobación.
- **Resultados:** barras a tracción, a compresión y nulas, con colores, valores y un grosor proporcional al axil. La tabla de axiles está sincronizada con el dibujo.
- **Ocultar resultados para resolver primero a mano:** viene activado al abrir. Cada valor se descubre al pulsarlo.
- **Ejemplos y exámenes:** ejemplos sencillos, cerchas y estructuras compuestas. También cinco exámenes reales (1988, 1990, 2000, 2015 y 2025), con su enunciado y aclaraciones docentes.
- **La teoría en una página:** ocho bloques de consulta rápida con croquis.
- **Guardar, exportar e importar:**
  - «Guardar» deja la estructura en «Mis estructuras» de este navegador.
  - «Exportar» descarga la estructura actual en SVG o en JSON, o una copia de seguridad de todas las estructuras guardadas. El SVG está a escala 1:100 y en milímetros, con capas de barras, nudos, apoyos, cargas, cotas y rótulos.
  - «Importar» abre cualquiera de esos archivos.
  - También se pueden importar estructuras dibujadas en SVG con otros programas. Antes de abrirlas se muestra una vista previa con la escala.
- **PDF del ejercicio** (Exportar → Ejercicio · PDF): un documento para que el alumnado compruebe un ejercicio resuelto a mano.
  - Contiene el enunciado: esquema acotado, tabla de datos y lo que se pide.
  - Añade los apartados de la solución que se marquen: reacciones, método de los nudos, método de las secciones, y tabla de axiles con el esquema final. Sin ninguno marcado, se descarga solo el enunciado.
  - Se genera en el propio navegador, en el idioma activo, con figuras vectoriales y siempre en colores claros.
- **Tres idiomas:** castellano, gallego e inglés, con el selector de la cabecera (ES · GL · EN). Ver el apartado «Idiomas».
- **Modo claro y oscuro.**

Unidades: m y kN. Los resultados deben revisarse con la documentación de la materia disponible en el campus virtual y en el equipo de Teams.

## Idiomas

- La primera vez, la aplicación se abre en el idioma del navegador: castellano, gallego o inglés. Con otros idiomas, se abre en inglés. Después recuerda el idioma elegido.
- Se puede enlazar directamente a un idioma añadiendo `?lang=es`, `?lang=gl` o `?lang=en` a la dirección. Por ejemplo: https://pepe-vazquez.github.io/estructuras-articuladas-isostaticas/?lang=en
- Los números se escriben con el formato de cada idioma: coma decimal en castellano y gallego, punto decimal en inglés.
- Cambiar de idioma no pierde el trabajo en curso.
- Los archivos exportados en cualquier idioma se abren con la aplicación en cualquier otro.

**Añadir un idioma nuevo.** Las traducciones están en `js/idiomas/`, un archivo por idioma. La clave de cada texto es el propio texto en castellano.

1. Copia `gl.js` con el código del idioma nuevo: `pt.js`, `fr.js`…
2. Traduce los valores, nunca las claves.
3. Añade el idioma a la lista `IDIOMAS` de `js/i18n.js` y el archivo a `index.html`.

`{0}`, `{1}`… son huecos que se rellenan con valores. Si falta alguna traducción, se muestra el texto en castellano. `node pruebas/idiomas.test.js` lista los textos que faltan.

## Estructura del repositorio

| Archivo o carpeta | Contenido |
|---|---|
| `index.html` | La página y el orden de carga de los scripts |
| `css/estilos.css` | Estilos |
| `js/` | Código: núcleo de cálculo, editor, procedimientos docentes, gráficos, archivos y PDF, idiomas |
| `datos/ejemplos.js` | Ejemplos y exámenes (solo datos) |
| `img/` | Logotipos |
| `docs/` | Notas de desarrollo y documentación de cada fase |
| `pruebas/` | Pruebas automáticas (Node y navegador) |
| `README.md` | Este documento, en castellano |
| `README.gl.md` | Este documento, en gallego |
| `README.en.md` | Este documento, en inglés |
| `LICENSE` | Licencia MIT |

El detalle técnico de cada parte está en `docs/desarrollo.md`.

## Publicar una versión nueva

1. Sube los archivos y las carpetas de la versión nueva con **Add file → Upload files**, conservando las carpetas.
2. En el mensaje del cambio, indica la versión y las novedades. Por ejemplo: `v1.1 – …`.
3. Opcionalmente, crea un **Release** con la etiqueta de la versión.

GitHub Pages actualiza la página publicada en uno o dos minutos.

## Historial de versiones

| Versión | Fecha | Novedades |
|---|---|---|
| v.07 | Diciembre 2026 | Editor de la estructura y motor de cálculo: clasificación, reacciones y axiles |
| v.08 | Diciembre 2026 | Representación de los resultados: colores, valores, grosores, tabla y equilibrio global paso a paso |
| v.09 | Diciembre 2026 | Método de los nudos paso a paso, con barras nulas, figuras del equilibrio y polígono de fuerzas |
| v.10 | Diciembre 2026 | Método de las secciones: corte de tres barras, ecuaciones de Ritter o de proyección, y croquis |
| v.11 | Diciembre 2026 | Revisión didáctica, gráfica y matemática; elección del nudo inicial; estructuras con dos articulaciones interiores |
| v1.0 | Diciembre 2026 | Primera versión completa: «La teoría en una página», ejemplo cargado a la vista y «Ocultar resultados» junto al selector |
| v1.1 | Diciembre 2026 | Castellano, gallego e inglés; cinco exámenes reales; «Mis estructuras», exportar e importar en SVG y JSON; PDF del ejercicio; «Ocultar resultados» destacado y activado al abrir; README en los tres idiomas |
| v1.2 | Diciembre 2026 | Los esquemas de las ecuaciones dibujan las componentes x e y de las fuerzas inclinadas y acotan cada brazo en metros y con dos decimales: la distancia perpendicular si está a la vista y, si no, las horizontales y verticales; también en las comprobaciones, el equilibrio por cuerpos y las secciones |

## Pruebas

```
node pruebas/modelo.test.js        # y el resto de los archivos pruebas/*.test.js
node pruebas/editor.e2e.js <ruta a playwright> <ruta a Chrome>
```

## Autoría y créditos

- **Autor:** Pepe Vázquez-Rodríguez, doctor arquitecto, integrado en el Grupo de innovación educativa Diseño de Estructuras Arquitectónicas. Profesor titular del área de Estructuras Arquitectónicas de la Escuela Técnica Superior de Arquitectura, Universidade da Coruña.
- La aplicación se ha desarrollado con Claude (Anthropic) como principal desarrollador y ChatGPT como supervisor del trabajo.
- El método de los nudos se adaptó de la aplicación «Diagramas de esfuerzos en estructuras isostáticas planas», del mismo autor. Se copió y adaptó sin crear ninguna dependencia entre las dos aplicaciones.

## Licencia

Distribuido bajo la **licencia MIT** (ver `LICENSE`). Se permite copiar, modificar y redistribuir la aplicación libremente, siempre que se mantenga el aviso de autoría original.

Los logotipos institucionales que aparecen en la aplicación pertenecen a sus respectivos titulares y no están incluidos en esta licencia:

- Departamento de Construcciones y Estructuras Arquitectónicas, Civiles y Aeronáuticas
- Escuela Técnica Superior de Arquitectura
- Universidade da Coruña

El PDF incluye un subconjunto de la fuente **DejaVu Sans**, de licencia libre (Bitstream Vera / DejaVu), que permite incrustarla y redistribuirla.
