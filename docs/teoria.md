# v1.0 · La teoría en una página

## Qué se ha hecho

- **Versión.** La cabecera muestra «v1.0» y el README describe la v1.0.
- **Créditos.** La primera frase del recuadro final dice ahora: «Aplicación realizada por Pepe Vázquez-Rodríguez, con Claude como principal desarrollador y ChatGPT como supervisor del trabajo, como herramienta de aprendizaje para el estudiantado de la materia Fundamentos Físicos para la Arquitectura 1 de la Escuela Técnica Superior de Arquitectura de A Coruña.» El resto del recuadro no cambia.
- **«La teoría en una página».** Es un apartado nuevo, situado al final de la página antes del pie, como en *Ejes principales de inercia*. Tiene los ocho bloques del encargo, con los textos de las instrucciones y 14 croquis. Las notas de diseño en cursiva no se muestran.

## Decisión tomada

La aplicación no tiene sistema de idiomas. Solo *Ejes principales de inercia* tiene selector; *Diagramas de esfuerzos* está en castellano. Pepe eligió **solo castellano por ahora**. Los textos están reunidos en `js/graficos/teoria.js`, para poder traducirlos más adelante.

*Actualización v1.1:* la aplicación ya tiene castellano, gallego e inglés (como la de inercias) y la teoría está traducida a los tres idiomas (ver `docs/idiomas-examenes-archivos.md`).

## Cómo se presenta

- **Estilo.** Se siguen los criterios de *Ejes principales de inercia*:
  - banda con filete superior;
  - título h2 «La teoría en una página.»;
  - títulos h3;
  - texto en gris;
  - fórmulas en bloque monoespaciado sobre fondo de panel.
- **Fracciones.** Se escriben apiladas y con valor absoluto: |N<sub>cordón</sub>| ≈ |M| / h y |N<sub>diagonal</sub>| = |V| / |sen θ|.
- **Columnas.** Desde 1000 px de ancho hay dos columnas, con los bloques 1–4 a la izquierda y 5–8 a la derecha. Por debajo hay una sola columna, del 1 al 8. No se reduce el tamaño de letra.
- **Convenio gráfico de la aplicación:**
  - tracción en verde;
  - compresión en naranja;
  - esfuerzo nulo a trazos, con las dos rayitas;
  - cargas en cian;
  - reacciones en rosa;
  - fuerzas de enlace en naranja oscuro;
  - colores de los tres cuerpos de la v.11.2.
- **Identificación de las fuerzas.** Cada fuerza lleva flecha y rótulo, no solo color.
- **Accesibilidad.** Cada croquis tiene una descripción (`aria-label`).
- **Independencia del ejercicio.** Los croquis son fijos: no leen ni cambian el modelo y no muestran resultados del ejercicio activo.
- **Dependencias.** No se añade ninguna dependencia externa. Se reutilizan las primitivas de dibujo de la aplicación: flechas, apoyos y arcos.

## Croquis

1. **Cercha triangular.** La barra BC se dibuja aislada, con dos fuerzas N en la dirección de su eje.
2. **Tracción y compresión.** En cada fila hay dos dibujos:
   - la barra aislada, con fuerzas hacia fuera (tracción) o hacia dentro (compresión);
   - el nudo de su extremo derecho aislado, con la fuerza opuesta. Cada dibujo se rotula «sobre la barra» o «sobre el nudo».
3. **Cuatro casos de estabilidad**, con su recuento debajo:
   - cuadrado ABCD con una diagonal, apoyo fijo en A y móvil en B: isostática, 5 + 3 = 2 × 4;
   - cuadrado con las dos diagonales y nudo E en el cruce: hiperestática, 8 + 3 > 2 × 5;
   - cuadrado sin diagonales, con la forma desplazada a trazos: mecanismo, 4 + 3 < 2 × 4;
   - triángulo con tres apoyos móviles de reacción vertical (el de arriba, colgado) y una flecha de desplazamiento horizontal: igualdad sin estabilidad, 3 + 3 = 2 × 3.
4. **Apoyos y estructura compuesta.**
   - Apoyos fijo, móvil y móvil sobre plano inclinado, cada uno con las reacciones que lo sustituyen.
   - Tres cuerpos unidos por las articulaciones C y D, en conjunto y separados:
     - fuerzas de enlace C<sub>x</sub>, C<sub>y</sub>, D<sub>x</sub>, D<sub>y</sub>, por parejas iguales y opuestas;
     - reacciones exteriores A<sub>x</sub>, A<sub>y</sub>, B<sub>y</sub>, E<sub>x</sub>, E<sub>y</sub>.
5. **Nudo con carga y polígono.**
   - Nudo con F = 10 kN y dos barras a 30° y 60°.
   - Resultado: N<sub>1</sub> = −5 kN y N<sub>2</sub> = −8,66 kN. Se dibujan los sentidos reales: las dos barras empujan el nudo.
   - Al lado, el polígono a escala, que cierra.
6. **Barras nulas.** Hay tres miniaturas. La fuerza exterior aparece en la tercera.
7. **Ritter.**
   - Parte izquierda de una cercha de cordón superior inclinado, con apoyo móvil a la izquierda.
   - El corte a trazos atraviesa tres barras, con N<sub>s</sub>, N<sub>d</sub> y N<sub>i</sub> saliendo del sólido libre.
   - Las prolongaciones de los dos cordones se cortan en O, fuera de la cercha. O se marca con una cruz y no como un nudo.
8. **Canto.**
   - Dos cerchas de cordones paralelos con igual luz, recuadros, apoyos y cargas, y cantos h y 2h acotados. En cada una se marca θ.
   - Debajo, la viga equivalente con su ley de momentos M.
   - El pie de figura aclara que M y V son de la viga, no de las barras.

## Comprobaciones

- **Prueba nueva `pruebas/teoria.test.js` (7 pruebas):**
  - el nudo del bloque 5 está en equilibrio y el polígono cierra (error 0);
  - N<sub>1</sub> = −5 y N<sub>2</sub> = −5√3 = −8,66;
  - los cuatro recuentos del bloque 3 coinciden con los del motor de la aplicación, que los clasifica como isostática, hiperestática, mecanismo y forma crítica;
  - las estructuras de los croquis 4, 7 y 8 son isostáticas para el motor;
  - O es la intersección de los dos cordones;
  - hay ocho bloques, en columnas 1–4 y 5–8, sin notas de diseño y con descripción en cada croquis.
- **Pruebas en el navegador (2 nuevas):**
  - el apartado muestra los ocho bloques en dos columnas, sin desborde;
  - consultar la teoría no cambia la estructura, el nudo inicial elegido, el corte, el método ni «Ocultar resultados».
- **Auditoría de rótulos en Chrome:**
  - anchos de 500, 800, 1024 y 1440 px, en modo claro y oscuro;
  - ningún rótulo se sale de su croquis ni pisa otro;
  - ninguna fórmula se corta;
  - no hay desplazamiento horizontal.
- **Regresión:** se han pasado todas las pruebas anteriores. Los resultados están en el mensaje de entrega.
- **Repositorios de las otras dos aplicaciones:** sin cambios.

## Qué no se ha podido verificar

- **Idiomas.** No hay gallego ni inglés, por decisión de Pepe.
- **Solapes de rótulos con líneas.** La auditoría automática compara rótulos con rótulos. Los solapes con líneas y flechas se han revisado a ojo en las capturas.
- **Navegadores.** Solo se ha probado en Chrome. No se ha probado en Safari, Firefox ni en un móvil real.

## Capturas

`capturas-v1-0/teoria-1440.png` (pantalla amplia) y `capturas-v1-0/teoria-500.png` (pantalla estrecha).
