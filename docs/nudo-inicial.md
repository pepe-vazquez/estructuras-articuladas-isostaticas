# Método de los nudos · Elección del nudo inicial (v.11.1)

## Qué cambia
- Junto al orden de resolución («1 A → 2 C → …», que sigue sirviendo para ir a cada paso) aparece «Nudo inicial: X (automático | elegido por ti)» y el botón «Elegir nudo inicial».
- Al pulsarlo: «Selecciona el nudo por el que empezarías» y «Cancelar». En el esquema del apartado 3 se puede pulsar cualquier nudo; no se marca de antemano cuáles son válidos. El esquema no es el editor: no se mueve nada ni cambia el modelo.
- Mientras se elige, todos los círculos de nudo se resaltan igual (borde azul y mayores): se pulsa el círculo, no la letra.
- Elección válida: la secuencia se rehace desde cero (cargas y reacciones del apartado 2, sin axiles de la secuencia anterior), el círculo del nudo elegido se dibuja relleno en azul y mayor, y es el paso 1 («elegido por ti»). La página no se desplaza: el alumno va después al paso que quiera ver con los números del orden. El resto sigue el orden automático. Con «Ocultar resultados», los valores nuevos salen tapados y pulsar en el esquema no destapa nada.
- Elección no válida: aviso junto al nudo, la secuencia anterior se conserva y se puede pulsar otro nudo:
  - «En C hay tres esfuerzos desconocidos y solo dos ecuaciones de equilibrio. Prueba con otro nudo.» (cuatro, cinco… según el caso)
  - «En D las dos barras desconocidas están alineadas y no puedes separar sus esfuerzos. Prueba con otro nudo.»
  - Casos que no deberían darse en una estructura válida, con su texto: nudo sin barras (solo comprobación) y una incógnita cuyas dos ecuaciones no se cumplen a la vez.
- «Volver al inicio automático». Los chips «También se podía resolver aquí» siguen funcionando; uno del paso 1 cuenta como elección del nudo inicial, y «Volver al orden automático» conserva el inicio elegido.
- Al editar la estructura se revalida el inicio. Si ya no es posible (o el nudo ya no existe), se dice por qué y se vuelve al automático. Mientras la estructura no es válida no hay secuencia; la revalidación se hace cuando vuelve a haberla.

## Criterio de cálculo
- Se reutiliza el orden alternativo de la fase 4 (`recorrido(T, prefijo)`), con el nudo elegido como prefijo: no hay un segundo algoritmo.
- Validación (`Nudos.validarInicio`): todas las barras del nudo son incógnitas; se admiten una o dos de direcciones independientes (|u₁ × u₂| ≥ 1e-9, la tolerancia existente). Se resuelve el nudo y se exige que ΣFx y ΣFy se cumplan con los valores sin redondear (tolerancia 1e-6 de la mayor fuerza del nudo, la misma de «el polígono cierra»).
- No intervienen los axiles del motor (prueba con axiles falsos: mismo resultado).
- Plena precisión entre pasos; redondeo solo al escribir.
- **Un matiz:** un nudo sin cargas ni reacciones con dos barras no alineadas se admite como inicio (sus dos ecuaciones dan esfuerzos nulos, y el paso lo explica). El orden automático no cambia: sigue sin empezar por un nudo sin fuerzas conocidas.
- Si la secuencia se detiene tras un inicio válido, se conservan los pasos y se explica la parada (mensaje de la fase 6, con el motivo de cada nudo).
- Sin límite de tamaño.

## Pruebas
- `pruebas/inicio.test.js` (9 pruebas):
  - triángulo A(0,0), B(8,0), C(4,3) iniciado en A, B y C: el nudo es el paso 1, sin esfuerzos previos; AC = BC = −25/3 y AB = 20/3 (error < 1e-12), que se escriben −8,33 y 6,67; desde C, AC y BC se deducen antes que AB;
  - un nuevo inicio no hereda esfuerzos;
  - avisos de tres y cuatro incógnitas y de dos alineadas;
  - nudo sin fuerzas conocidas;
  - todos los nudos de los ejemplos y de una Pratt de 36 nudos: los válidos dan pasos en equilibrio (error < 1e-9) y coinciden con el motor; los no válidos lo son por su motivo;
  - independencia de los axiles del motor.
- `pruebas/editor.e2e.js`: 9 pruebas nuevas en Chrome:
  - acción visible;
  - triángulo A, B y C desde el último paso;
  - navegar sin cambiar el inicio;
  - volver al automático;
  - tres incógnitas con aviso junto al nudo y elegir otro;
  - dos alineadas y «Cancelar»;
  - revalidación al editar;
  - ocultar resultados;
  - Pratt de 36 nudos (elección y repintado en unos 0,3–0,4 s).
- Regresión completa en el navegador: 100 de 100 (91 anteriores y 9 nuevas). Tras los ajustes de la revisión (círculo del nudo y sin desplazamiento), las 11 pruebas desde el nudo inicial se repitieron y se superan; ahora comprueban también que la página no se desplaza y que solo el nudo elegido aparece relleno.
- Regresión: motor, modelo, resultados, nudos, secciones, presentación, tipologías y aleatorio sin fallos. Repositorios de las otras dos aplicaciones sin cambios.

## Ajustes tras la primera revisión
- El círculo del nudo indica dónde pulsar: al elegir, todos los círculos se resaltan igual; el nudo inicial queda relleno en azul.
- Elegir el nudo no desplaza la página: el alumno va después al paso que quiera visualizar con los números del orden de resolución.

## Capturas
- `capturas-v11-1/ini-paso1.png`: primer paso tras cambiar al nudo C.
- `capturas-v11-1/ini-eligiendo.png`: modo de elección.
- `capturas-v11-1/ini-invalido.png`: aviso de una elección no válida.
