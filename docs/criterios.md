# Criterios docentes que no se deben perder

La aplicación reproduce el cálculo a mano del estudiante. Lo que escribe y dibuja tiene que poder
obtenerse a mano con los datos del enunciado. Antes de cambiar un procedimiento o un esquema, lee
esto y ejecuta `node pruebas/proyecciones.test.js`.

1. **El brazo más fácil.** (Pepe, 26 de diciembre de 2026.) Si la distancia perpendicular del punto
   de momentos a la fuerza es fácil de ver, se usa. Si no, la fuerza se proyecta en x e y, y cada
   componente se multiplica por su distancia horizontal o vertical. En concreto:
   - fuerza vertical u horizontal: su distancia horizontal o vertical, en las cotas;
   - fuerza inclinada: la distancia perpendicular es fácil solo si su línea de acción pasa por un nudo
     unido al punto por barras en línea recta y perpendiculares a ella. Se escribe la fuerza entera
     por esa distancia, y se dice de dónde sale: AF = √(6,00² + 4,50²) = 7,50 m;
   - cualquier otra fuerza inclinada: por componentes. No se calcula a mano una distancia que no va
     sobre barras.

   La regla está en un solo sitio, `js/didactica/brazos.js`.
2. **El esquema dibuja lo que dice la ecuación.** Las componentes que entran en ella van a trazos,
   con su rótulo (R·cos 60°, R·sen 60°; en las cargas, su valor).
3. **Cada brazo escrito está acotado en su esquema**, medido desde el punto de momentos. También en
   las comprobaciones, el equilibrio por cuerpos y el método de las secciones.
4. **Todas las cotas y distancias van en metros y con dos decimales** (6,00; no 6).
5. **Un punto de momentos que no es un nudo se sitúa** con las rectas de las dos barras que lo definen.
6. **Las proyecciones son siempre en x o en y**, nunca en ejes inclinados. En las secciones, si dos
   barras cortadas son paralelas e inclinadas, primero se calculan esas dos por momentos y después
   la tercera con ΣFx o ΣFy.

La prueba recorre todos los ejemplos, también con cargas y apoyos girados, y falla si aparece un
brazo que no cumple la regla, si no está acotado, si le faltan decimales o si falta una componente
en el dibujo.
