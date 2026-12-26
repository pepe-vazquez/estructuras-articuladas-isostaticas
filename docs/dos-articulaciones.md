# Equilibrio con dos articulaciones interiores (v.11.2)

Prueba: la cercha del examen de 2002, ya en la biblioteca de ejemplos («Estructuras compuestas · Tres subestructuras unidas por dos articulaciones (examen de 2002)»). La carga se introduce directamente en el nudo (30 kN); la polea queda fuera.

## Qué admitía la versión anterior
Con más de tres reacciones, el apartado 2 separaba la estructura por sus rótulas. Cada rótula daba una ecuación de momentos nulos de una parte, sin fuerzas de enlace: con cinco reacciones bastaban las tres globales y las dos de las rótulas. El motor ya resolvía bien esta cercha (Ax = 5, Ay = 15, Ex = −5, Ey = 15, Dx = 0 kN). Lo que faltaba era la presentación por cuerpos con las fuerzas de enlace. Ese procedimiento se conserva para una sola articulación (la triarticulada) y para cualquier caso en que la nueva presentación no sea aplicable.

## 1. Identificación de las tres partes
- **Por conectividad.** Se buscan los bloques del grafo de barras (algoritmo de Tarjan) y los nudos de articulación, sobre el modelo y sin tocar el dibujo.
- **Cadena de tres partes.** Tiene que haber exactamente tres bloques. Dos nudos son compartidos, cada uno por dos partes, y la parte central contiene los dos. Cada barra pertenece a una sola parte.
- **Rigidez.** Cada parte tiene que ser rígida: rango de su matriz de equilibrio = 2n − 3, con la tolerancia del motor. La comprobación de estabilidad e isostatismo del conjunto se mantiene.
- **Independiente del dibujo.** No depende de letras, orientación, simetría ni orden de creación. Los nombres «izquierdo» y «derecho» se dan por la x del centro de cada parte, solo para presentar; si el dibujo se gira 90°, son «inferior» y «superior».
- **Casos no aplicables.** Se usa el procedimiento general con las rótulas y se dice por qué cuando:
  - el número de partes no es tres;
  - las partes no forman una cadena;
  - alguna parte no es rígida;
  - hay un apoyo en una articulación;
  - las nueve ecuaciones no bastan.

## 2. Diagramas de sólido libre
- El conjunto se dibuja con los tres cuerpos en colores (verde oliva, azul grisáceo y marrón) y las articulaciones como círculo hueco.
- Se explica que hay cinco componentes de reacción y solo tres ecuaciones globales.
- Tabla con las fuerzas de cada cuerpo: de apoyo, de enlace y cargas.
- Los tres cuerpos se dibujan por separado, a la misma escala, con sus tres ecuaciones debajo.
- **Fuerzas de enlace.** Bx, By, Cx, Cy son las fuerzas sobre el cuerpo central (supuestas → ↑). Sobre el cuerpo contiguo actúan con signo opuesto y se dibujan en sentido contrario.
- **Colores.** Las fuerzas de enlace van en naranja: a trazos mientras son incógnitas y con trazo continuo y su valor cuando ya son conocidas. Las reacciones exteriores van en rosa (por calcular) o en azul (ya calculadas). Las cargas, en cian.
- **Carga en una articulación.** Se cuenta una sola vez, se asigna al cuerpo central y se dice.

## 3. Cálculo
- **Ecuaciones.** Por cuerpo: ΣFx, ΣFy y ΣM. El momento es (x − xO)·Fy − (y − yO)·Fx, y cada apoyo móvil se toma en su dirección real.
- **Sistema.** Nueve ecuaciones para nueve incógnitas (cinco exteriores y cuatro de enlace). Se comprueba el rango (9) y se resuelve a plena precisión.
- **Las tres ecuaciones globales** no se añaden al sistema: solo comprueban el resultado al final.
- **Secuencia didáctica:**
  - **Primero las fuerzas de enlace.** Se busca, de una en una, una ecuación con una sola incógnita: primero en el mismo cuerpo del paso anterior (fuerzas y después momentos) y, si no hay, momentos en otro cuerpo.
  - **Después las reacciones de cada cuerpo.** Si todas sus fuerzas tienen ya una sola incógnita, se agrupan en un paso. Si no, se toman momentos en el apoyo donde coinciden más incógnitas.
  - **Ecuaciones acopladas.** Si hiciera falta, se resuelven en un sistema que se muestra.
  - **Valores.** Cada valor se calcula con las ecuaciones de su paso; los del motor solo se contrastan.
- **Cada paso muestra:**
  - la ecuación;
  - la sustitución de los valores ya conocidos;
  - «Operando» y el despeje;
  - el resultado, con su unidad y su sentido. Para las fuerzas de enlace, el sentido sobre los dos cuerpos.

## 4. Secuencia obtenida para el examen de 2002
Las letras son las de la aplicación, que nombra los nudos por su posición. Equivalencias con el examen: A → A, B → J, C → N, D → G, E → B. Las ecuaciones salen de las coordenadas, cargas y apoyos; no hay coeficientes programados.

| Paso | Cuerpo y ecuación (aplicación) | Deducción |
|---|---|---|
| 1 | Central, ΣM_J: Ny·12 − 30·6 = 0 | Ny = Cy = 15 kN |
| 2 | Central, ΣFy: Jy + Ny − 30 = 0 | Jy = By = 15 kN |
| 3 | Izquierdo, ΣM_A: Jx·6 − Jy·2 = 0 | Jx = Bx = 5 kN |
| 4 | Central, ΣFx: Jx + Nx = 0 | Nx = Cx = −5 kN |
| 5 | Izquierdo, ΣFx y ΣFy | RAx = 5, RAy = 15 kN |
| 6 | Derecho, ΣM_B: −RG·3 + Nx·6 + Ny·2 = 0 | RG = Dx = 0 kN (nula con este caso de carga; el apoyo se mantiene) |
| 7 | Derecho, ΣFx y ΣFy | RBx = Ex = −5, RBy = Ey = 15 kN |

Es la misma secuencia de las instrucciones, paso por paso.

## 5. Integración y comprobaciones
- **Comprobación en pantalla:**
  - cada cuerpo cumple ΣFx, ΣFy y ΣM en todos sus puntos de apoyo y de articulación;
  - en el conjunto, las fuerzas de enlace se anulan (+1 − 1) y se cumplen las tres ecuaciones globales;
  - las reacciones coinciden con el cálculo global (diferencia ≈ 1,8·10⁻¹⁵ kN);
  - las fuerzas de las barras de cada lateral sobre su articulación coinciden con (Bx, By) y (Cx, Cy) (≈ 5·10⁻¹⁵ kN).
- **Resumen final.** «Reacciones tras el cálculo» añade las fuerzas en las articulaciones, con su sentido sobre cada cuerpo.
- **Nudos y secciones.** Siguen con las reacciones exteriores a plena precisión. B y C no se añaden como cargas y no se dan por conocidos axiles de barras.
- **Ocultar resultados.** Los valores de los pasos y de las comprobaciones se tapan, y los esquemas con valores tienen su versión sin valores.
- **Edición.** Al editar la estructura se recalculan la descomposición y los pasos. Si deja de haber tres partes, se vuelve al procedimiento general.

## Pruebas
- `pruebas/cuerpos.test.js` (8):
  - partes, rigidez y rango 9;
  - secuencia de referencia y coeficientes de los pasos 1 y 6;
  - comprobaciones de cada cuerpo, del conjunto, del motor y de las barras sobre las articulaciones;
  - letras y orden de creación cambiados: mismos valores;
  - carga horizontal de 6 kN en (8, 6): Bx = 5, By = 15, Cx = −11, Cy = 15, Dx = −12, Ex = 1, Ey = 15 kN (también con las letras cambiadas);
  - presentación (siete pasos, tres diagramas, sin «−0,00» ni NaN, esquemas sin valores en el planteamiento);
  - casos no aplicables y ejemplos anteriores sin cambios;
  - giro de 90°.
- `pruebas/editor.e2e.js`, cuatro pruebas nuevas en Chrome:
  - conjunto, tabla, diagramas y pasos;
  - carga de 6 kN;
  - edición y vuelta al procedimiento general (y deshacer);
  - «Ocultar resultados».
- **Regresión:** motor, modelo, resultados, nudos, secciones, presentación, nudo inicial, tipologías y aleatorio, sin fallos.

## Ajustes en otras partes (para que el nuevo ejemplo se vea limpio)
La auditoría de rótulos encontró solapes en este ejemplo, que tiene nudos muy próximos. Lo que se cambió:
- el esquema para elegir las barras del corte coloca los nombres de nudos y barras sin solaparse;
- las leyendas sen θ y cos θ de cada nudo buscan hueco;
- el colocador de rótulos prueba posiciones algo más lejanas antes de aceptar un solape.

No cambia ningún cálculo.

## Limitaciones
- Las letras del examen no se conservan: el editor nombra los nudos por su posición (regla existente).
- La forma del cuerpo central (h = 1,5 m) es la elegida para el ejemplo; las reacciones no dependen de h.
- Solo se presenta por cuerpos la cadena de exactamente tres partes. Otras composiciones siguen con el procedimiento general.
