# Estructuras articuladas planas · Resumen de la fase 6 (v.11)

Revisión didáctica, gráfica y matemática de la aplicación. No se ha añadido ningún método de cálculo, no se han cambiado las limitaciones docentes acordadas, no se ha rediseñado la interfaz ni se ha eliminado ninguna función. La v.10 se conserva en `estructuras-articuladas-v10`. Los repositorios de las otras dos aplicaciones siguen sin cambios: `git status` da 0 cambios en ambos.

Cada apartado distingue entre:
- **Comprobado:** lo que se ha verificado con pruebas automáticas o a la vista.
- **No comprobado:** lo que no ha sido posible verificar.
- **Para tu revisión:** cuestiones que necesitan tu decisión o tu mirada.

---

## 1. Problemas detectados

| # | Problema | Dónde |
|---|---|---|
| 1 | En los métodos de los nudos y de las secciones, un esfuerzo muy pequeño se ponía a 0 antes de pasarlo a los pasos siguientes. El error resultante era mínimo, pero contradice el criterio de calcular con toda la precisión y redondear solo al presentar. | `didactica/nudos.js`, `didactica/secciones.js` |
| 2 | Había tres criterios distintos para decidir que un esfuerzo es nulo:<br>• el motor usaba 10⁻⁵ veces la mayor carga;<br>• los nudos, 5·10⁻⁵ veces la mayor carga o reacción;<br>• las secciones, otro parecido. | ídem |
| 3 | El redondeo de JavaScript (`toFixed`) da 10,625 → «10,62», porque internamente el número es 10,62499…. Los distintos apartados podían escribir la última cifra de forma diferente. | `graficos/svg.js`, `equilibrio.js`, `resultados.js` |
| 4 | En los despejes de las secciones:<br>• el divisor negativo se escribía sin paréntesis («41,67 / −2,57»);<br>• los números escritos se redondeaban a dos decimales, de modo que al dividirlos a mano la última cifra podía no coincidir con el resultado. Por ejemplo, el nudo A de la cubierta daba 8,88 / 0,6 = 14,80, pero el resultado mostrado es 14,79. | `graficos/secciones.js` |
| 5 | En el método de los nudos se pasaba de las ecuaciones con «·cos θ» y «·sen θ» al resultado sin ningún paso intermedio. Faltaban la ecuación agrupada y el despeje. | `graficos/nudos.js` |
| 6 | La comprobación de un corte solo usaba ΣFx y ΣFy de la parte; no comprobaba los momentos. | secciones |
| 7 | Un corte con las tres barras casi concurrentes daba resultados correctos pero muy sensibles a la geometría, y no se avisaba. | secciones |
| 8 | **Solapes de rótulos.** Una auditoría automática en el navegador, que mide la caja real de cada texto, encontró **52 solapes** en los croquis de los ejemplos:<br>• el rótulo de θ y el de φ tenían una posición fija y podían pisar el nombre de un nudo (era el problema pendiente de la fase 5);<br>• en el esquema de resultados, «R = −20,00 kN» tapaba el nudo C de la ménsula;<br>• los rótulos del polígono de fuerzas se superponían entre sí;<br>• los rótulos de las fuerzas en los croquis de los nudos chocaban con la Y de los ejes;<br>• el rótulo del punto de momentos y los de las cotas no se tenían en cuenta al colocar los demás. | croquis |
| 9 | **Rendimiento.** En cada actualización se hacían cuatro descomposiciones SVD de la misma matriz de equilibrio. Con 30 nudos, arrastrar un nudo costaba 157 ms por fotograma. | `nucleo/motor.js` |
| 10 | Cuando el método de los nudos se detenía, no se decía por qué no podía resolverse cada uno de los nudos que quedaban. | nudos |
| 11 | **Generador de estructuras al azar.** Producía casi siempre cerchas de 1 a 4 barras, de modo que la validación de la fase 4 era más débil de lo que decía su resumen. Se detectó y corrigió al cerrar la fase 5 (ya comunicado en su resumen). | `pruebas/aleatorio.test.js` |

No se ha encontrado ningún error de cálculo. Todos los resultados de la v.10 eran correctos; los problemas eran de presentación, precisión interna, coherencia o rendimiento.

## 2. Correcciones realizadas

1. **Precisión.**
   - Nudos y secciones guardan cada esfuerzo sin redondear (`vx`) y lo usan en los pasos siguientes, en las comprobaciones y en los contrastes.
   - El valor que se presenta (`v`) es 0 solo si |N| ≤ 10⁻⁵ veces la mayor carga aplicada, con un mínimo de 10⁻⁹ kN. Es el mismo criterio que el motor (`TOL_NULO`), ahora común a toda la aplicación (`Nudos.umbralNulo`).
2. **Redondeo uniforme.** `EA.Svg.num` y los formateadores de los apartados 2 y 3 redondean igual:
   - la mitad hacia fuera, con un margen relativo de 10⁻¹² para el error de representación (10,625 → 10,63);
   - nunca escriben «−0,00».
3. **Despejes exactos.** La división escrita lleva los decimales justos (de 2 a 4) para que, operada a mano, dé el resultado mostrado.
   - Ejemplo: «N_AD = −8,875 / 0,6» da −14,79.
   - El divisor negativo va entre paréntesis.
   - Se comprueba automáticamente en 185 divisiones (ver la sección 10).
4. **Comprobación de ΣM** en el método de las secciones, respecto a un nudo de la parte que no se haya usado como punto de momentos.
5. **Aviso de corte muy sensible.** Aparece cuando una fuerza unidad produce en las barras cortadas más de 20 veces su valor. Es el mismo límite orientativo que el motor usa para «casi mecanismo».
6. **Motivo de parada del método de los nudos**, nudo a nudo. Ejemplo: «A: 3 incógnitas; D: sus dos incógnitas están alineadas».
7. **Rendimiento.**
   - Una sola SVD por clasificación, que se reutiliza para el rango y para la amplificación, y que se recuerda mientras la geometría no cambie.
   - El rango de la matriz de las barras solas no se calcula si el conjunto es isostático, porque entonces vale b.
   - La SVD (método de Jacobi) trabaja por columnas en memoria contigua. Hace las mismas operaciones y da el mismo resultado.

## 3. Mejoras gráficas

- **Colocación de rótulos con un único criterio general** (`EA.Svg.rotulador`), común a:
  - los croquis de las secciones;
  - los croquis de equilibrio de los nudos;
  - el polígono de fuerzas;
  - el esquema de resultados.
- **Cómo funciona:**
  1. Cada rótulo prueba varias posiciones candidatas.
  2. Se queda con la primera que no se sale del dibujo y no pisa nada ya colocado: nudos, flechas, barras, cotas, el monigote ni otros rótulos.
  3. Si ninguna está libre, prueba más lejos.
  4. En último caso, elige la que menos tapa.
- **Orden de colocación:**
  1. Primero, todas las flechas y las barras.
  2. Después, los nombres de los nudos.
  3. Por último, los rótulos de las fuerzas, las componentes y los ángulos.
- **Tamaño de las cajas:** se estima con el tamaño de letra de cada clase y deja margen para los subíndices.
- **Rótulos de θ y φ:** tienen varias posiciones a lo largo de la bisectriz del arco y a sus lados. Así queda corregido el problema pendiente de la fase 5.
- **Resultado:** 0 solapes en todos los croquis de los 7 ejemplos (nudos, resultados y todos los cortes válidos por las dos partes). Queda como prueba de navegador permanente.
- **Modo claro y oscuro:** revisados a la vista con capturas; los colores de siempre.
- **Tamaño de la ventana:** sin desbordamiento horizontal a 500, 800, 1024 y 1440 px, con una cercha de 30 nudos y los dos métodos abiertos.

## 4. Mejoras didácticas

- **Método de los nudos.** Después de ΣFx y ΣFy:
  - Se añade la ecuación agrupada, «Operando (ΣFx): −9,42 + N_AB + 0,8·N_AD = 0», cuando la original tiene senos, cosenos o varios términos conocidos.
  - Después viene el despeje:
    - Con una incógnita: «Despeje: N = … / …».
    - Con dos incógnitas, si una ecuación tiene solo una: «De ΣFy: N_AD = −8,875 / 0,6» y «En ΣFx: N_AB = 21,26 (con N_AD = −14,79)».
    - Si las dos ecuaciones tienen las dos incógnitas, se dice que se resuelven juntas.
- **Método de las secciones.**
  - Se añade la línea «Operando: −41,67 − 2,572·N_AE = 0» antes del despeje.
  - El texto inicial explica el significado de un resultado negativo: compresión, es decir, la fuerza actúa en sentido contrario al supuesto.
- **Nota sobre el redondeo.** En los dos métodos se explica que los cálculos se hacen con todos los decimales y que, al operar a mano con valores redondeados de pasos anteriores, puede cambiar la última cifra.
- **Se ha comprobado automáticamente que:**
  - los ángulos escritos en las ecuaciones son los de la geometría;
  - las cotas dibujadas coinciden con los brazos usados (desde la fase 5);
  - ninguna ecuación escrita tiene un residuo mayor que 10⁻⁹.

## 5. Resultados de las pruebas matemáticas

Cada estructura se comprueba de forma independiente con:

- **Resolución propia de la prueba.** La matriz de equilibrio y su eliminación gaussiana están escritas en la propia prueba, sin usar el motor, y se comparan con el motor.
- **Equilibrio** global de fuerzas y de momentos, y equilibrio de todos los nudos.
- **Ecuaciones del apartado 2:** cada una debe sumar cero.
- **Método de los nudos:**
  - equilibrio de cada paso;
  - coincidencia con el motor;
  - órdenes alternativos: 463 probados, todos con los mismos resultados.
- **Método de las secciones:**
  - cada corte válido, resuelto por las dos partes;
  - ΣFx, ΣFy y ΣM de cada parte;
  - coincidencia con el motor y con el método de los nudos.
- **Referencia analítica** independiente del motor, por la analogía de la viga, en 45 cerchas de cordones paralelos (Pratt, Howe y Warren) con cargas verticales:
  - cordón = ±M/h;
  - diagonal = −V/sen α.
- **Ejemplos resueltos a mano:**
  - triángulo simétrico: N = −P/(2·sen α) y tirante = P/(2·tan α), con 4 geometrías;
  - ménsula de dos barras;
  - cercha de tres recuadros (32/3, −16/3 y −20/3).
- **Independencia de los métodos.** Se sustituyen los axiles del motor por valores falsos:
  - los nudos y las secciones dan exactamente lo mismo;
  - el contraste lo detecta (✗).

  Esto demuestra que ninguno de los dos métodos usa los axiles del motor.
- **Clasificación:**
  - 27 mecanismos: se quita una barra;
  - 27 hiperestáticas: se añade una barra, y h = 1;
  - 3 formas críticas con b + r = 2n: un nudo con dos barras alineadas, reacciones concurrentes y un recuadro sin diagonal;
  - 5 triángulos casi planos, con alturas de 0,5 a 0,001 m: el resultado coincide con la fórmula exacta (error relativo ≤ 3·10⁻¹⁶) y se avisa de «casi mecanismo» a partir de h = 0,05 m.
- **Casos casi singulares en las secciones:**
  - cordón superior con pendiente de 0,1 a 10⁻⁴, de modo que el punto de momentos queda muy alejado;
  - tres barras casi concurrentes: se avisa de corte sensible y el motor avisa de configuración casi inestable.
- **Escala:**
  - la misma cercha en mm y en km, y con cargas de 10⁻³ a 10⁴ kN, da los mismos resultados relativos;
  - una barra de 1 cm en una cercha de 12 m se resuelve y se comprueba.

**Resultado: 0 fallos.**

## 6. Número y tamaño de las estructuras ensayadas

| Conjunto | Estructuras | Tamaño |
|---|---|---|
| Tipologías (`pruebas/tipologias.test.js`) | **135**: 15 de cada una de estas 9 tipologías:<br>• Pratt<br>• Howe<br>• Warren<br>• cordones paralelos<br>• triangular<br>• voladizo<br>• asimétrica (cordón inclinado y recuadros desiguales)<br>• triarticulada<br>• irregular | De 4 a 31 nudos y de 5 a 59 barras. Incluye los tamaños pedidos: 5 nudos (3 estructuras), 10 (18), 15 (6), 20 (21) y 30 (18). |
| Al azar (`pruebas/aleatorio.test.js`) | 400 generadas, de las que 324 se resuelven (las demás son mecanismos o tienen reacciones concurrentes) | De 3 a 7 nudos |
| Ejemplos de la aplicación | 7 | De 3 a 8 nudos |
| Casos especiales | Triángulos casi planos, cerchas con cordón casi paralelo, cortes casi concurrentes, cambios de escala, barra de 1 cm, formas críticas | — |

Las tipologías incluyen:
- **cargas** verticales, horizontales e inclinadas (de −120° a 90°) en varios nudos;
- **apoyos** móviles inclinados (45°, 60°, 75°, 80°, 100°, 110°, 120° y 135°) y horizontales (en el voladizo);
- **barras** horizontales, verticales e inclinadas;
- **barras nulas**;
- **geometrías próximas a configuraciones singulares.**

El **método de los nudos** se completa en 133 de las 135 tipologías y en 322 de las 324 estructuras al azar. En las restantes se detiene, explicando por qué, y hace falta el método de las secciones. El motor las resuelve todas.

## 7. Número de cortes comprobados

| Conjunto | Combinaciones de tres barras | Cortes válidos | Resoluciones (por las dos partes) |
|---|---|---|---|
| Tipologías | 141.426 | **1.367** | 2.734 |
| Estructuras al azar | 19.440 | 888 | 1.776 |
| Ejemplos | Todas | 26 | 52 |

En las tipologías:
- 472 ecuaciones tienen el punto de momentos fuera de los nudos;
- 1.546 son ecuaciones de proyección.

Los cortes de las cerchas grandes salen de dos fuentes: combinaciones al azar y rectas, verticales y al azar, que atraviesan exactamente tres barras. Así es como el estudiante dibuja un corte.

## 8. Errores máximos de equilibrio y tolerancias

### Errores máximos obtenidos

Errores relativos a la mayor fuerza en juego; los de momentos, también al tamaño de la estructura.

| Comprobación | Error máximo |
|---|---|
| Resolución propia frente al motor | 1,8·10⁻¹⁵ |
| ΣF global / ΣM global | 5,7·10⁻¹⁶ / 2,5·10⁻¹⁶ |
| Equilibrio de los nudos | 1,3·10⁻¹⁵ |
| Ecuaciones del apartado 2 | 1,9·10⁻¹⁴ |
| Nudos frente al motor / orden alternativo frente al automático | 3,7·10⁻¹⁵ / 3,7·10⁻¹⁵ |
| Equilibrio de cada paso de los nudos | 2,3·10⁻¹⁵ |
| Analogía de la viga: diagonales / cordones | 4,3·10⁻¹⁵ / 1,4·10⁻¹⁴ |
| Secciones: ΣFx y ΣFy de la parte / ΣM de la parte | 2,5·10⁻¹⁵ / 7,1·10⁻¹⁶ |
| Secciones frente al motor / frente a los nudos / una parte frente a la otra | 6,9·10⁻¹⁵ / 6,8·10⁻¹⁵ / 6,7·10⁻¹⁵ |
| Casi paralelas / casi concurrentes (secciones frente al motor) | 1,3·10⁻¹⁵ / 4,4·10⁻¹⁵ |
| Cambio de escala | 7,1·10⁻¹⁶ |

Todos los errores están en el orden del redondeo de la aritmética de doble precisión (unos 10⁻¹⁶ por operación). **No se ha detectado ninguna discrepancia.**

### Tolerancias utilizadas

| Tolerancia | Valor | Justificación |
|---|---|---|
| Rango numérico (SVD) | σ < 10⁻⁹·σmax | Muy por encima del ruido numérico (10⁻¹⁵) y muy por debajo de cualquier rigidez real de las geometrías docentes. Las formas casi críticas no se detectan por el rango, sino por la amplificación. |
| Amplificación (aviso de casi mecanismo / corte sensible) | > 20 | Criterio de la fase 2: en cerchas habituales (luz/canto ≤ 15), λ < 12. |
| Esfuerzo nulo (presentación) | ≤ 10⁻⁵·Fmax (mínimo 10⁻⁹ kN) | Mil veces por debajo del último decimal mostrado con cargas de 1 kN o más. Absorbe los ángulos escritos con decimales. |
| Comprobaciones del motor | 10⁻⁷ relativo | Fase 2 |
| Comprobación de los cortes (ΣF / ΣM) | 10⁻⁹·escala / 10⁻⁹·escala·tamaño | — |
| Contrastes (secciones o nudos frente al motor) | 10⁻⁸ relativo | — |
| Pruebas: equilibrio / entre métodos | 10⁻⁹ / 10⁻⁸ relativos | Los errores reales son al menos 10⁵ veces menores. |

## 9. Resultados de las pruebas de rendimiento

Mediciones en Chrome, en el contenedor de pruebas, con cerchas Pratt con cargas en todos los nudos superiores. Los tiempos de un ordenador de sobremesa normal serán parecidos o menores.

| Nudos / barras | Cargar | Actualizar (nudos) | Actualizar (ambos, con corte) | Arrastrar un nudo (por fotograma) | Cambio de método |
|---|---|---|---|---|---|
| 10 / 17 | 76 → 74 ms | 18 → 15 ms | 15 → 15 ms | 22 → 19 ms | 39 → 48 ms |
| 20 / 37 | 121 → 93 ms | 52 → 31 ms | 40 → 26 ms | 67 → 38 ms | 50 → 45 ms |
| **30 / 57** | 228 → 116 ms | 96 → 42 ms | 105 → 42 ms | **157 → 59 ms** | 71 → 58 ms |
| 40 / 77 | 467 → 188 ms | 204 → 77 ms | 197 → 69 ms | 350 → 101 ms | 73 → 78 ms |

Cada celda da el valor de la v.10 → el de la v.11.

- Deshacer y rehacer 10 veces con 40 nudos: 1.155 → 540 ms.
- El cambio de método y la generación de croquis y ecuaciones no eran un problema: se han medido y no se han tocado.
- Con 30 nudos, arrastrar va a unos 17 fotogramas por segundo, y el método de los nudos genera 30 pasos con sus figuras en unos 20 ms.

## 10. Pruebas de regresión de las fases anteriores

| Suite | Resultado |
|---|---|
| `motor.test.js` | 28 de 28 |
| `modelo.test.js` | 39 de 39 |
| `resultados.test.js` | 13 de 13 |
| `nudos.test.js` | 10 de 10 (dos comprobaciones usan ahora el valor presentado) |
| `secciones.test.js` | 7 de 7 |
| `presentacion.test.js` (nueva) | 17 de 17 (185 divisiones escritas, 52 cortes; ningún «−0,00», NaN ni undefined) |
| `tipologias.test.js` (nueva) | 0 fallos (ver las secciones 5 a 8) |
| `aleatorio.test.js` | 0 fallos |
| `editor.e2e.js` (Chrome) | **91 de 91**. Las 87 anteriores siguen pasando; una se ha actualizado porque ahora hay tres ✓ en la comprobación de un corte (ΣFx, ΣFy y ΣM). Hay 4 nuevas: rótulos sin solapes, ecuaciones de las secciones, modo ocultar al cambiar la estructura y aviso de corte sensible. |

## 11. Limitaciones que permanecen

### Para tu revisión

1. **Editor (fase 1) con estructuras grandes.** Con unos 30 nudos, en el dibujo del editor se superponen los rótulos de las cargas («P₁ = 10 P₂ = 10…»), los de los ángulos y los nombres de las barras. Los valores de los resultados ya avisan («57 valores sin sitio. Amplía (+) o mira la tabla»). No lo he tocado porque es el editor, y pediste no modificarlo salvo que fuera imprescindible. Se puede ampliar el dibujo o desactivar Cargas, Ángulos y Barras. Si quieres, en una fase posterior se le puede aplicar el mismo criterio de colocación.
2. **Procedencia de las reacciones.** Las reacciones que usan los dos métodos son las del apartado 2. El apartado 2 las toma del cálculo global (el motor) y escribe y verifica con ellas cada ecuación de equilibrio. Las ecuaciones se cumplen con un error de 2·10⁻¹⁴. Los axiles, en cambio, los obtienen los propios métodos. Si prefieres que el apartado 2 despeje cada reacción de su propia ecuación, es un cambio pequeño, pero afecta a una funcionalidad comprobada en la fase 3.
3. **Sistema de dos ecuaciones en un nudo.** Cuando las dos incógnitas aparecen en las dos ecuaciones, se escribe el sistema agrupado y el resultado, sin mostrar la reducción. Se podría añadir.
4. **Corte sensible.** El límite de 20 para el aviso es orientativo.

### No comprobado

- **Navegadores.** Solo se ha probado en Chrome (en el contenedor). No se ha probado en Safari, Firefox, ni en tabletas o móviles reales; en móvil solo se ha comprobado que no hay desbordamiento a 500 px.
- **Revisión visual.** Las capturas se han hecho sobre los ejemplos y algunas cerchas. La auditoría automática de solapes cubre todos los croquis de los ejemplos, pero no los de las 135 tipologías.
- **Proyección perpendicular (⊥).** Las capturas no muestran ningún solape, pero la flecha del eje en la esquina del croquis es pequeña.

## 12. Recomendaciones para las siguientes fases

1. Antes de la biblioteca de ejemplos, decidir lo que planteo en los puntos 1 y 2 de la sección 11 (rótulos del editor con muchas barras y procedencia de las reacciones).
2. La biblioteca de ejemplos puede reutilizar los generadores de `pruebas/tipologias.test.js` (Pratt, Howe, Warren, triangular, voladizo, triarticulada) como plantillas paramétricas, con el número de recuadros, la luz y el canto como parámetros.
3. Para la impresión o exportación, los croquis ya no tienen solapes y su tamaño es fijo: se pueden exportar tal cual como SVG.
4. Mantener las suites `tipologias`, `presentacion` y la auditoría de rótulos del e2e como pruebas de regresión de cualquier cambio futuro.
