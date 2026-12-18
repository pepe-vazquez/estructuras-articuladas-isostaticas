/* =====================================================================
   Estructuras articuladas planas · Biblioteca de ejemplos (provisional)
   Solo datos. Unidades: m y kN. Ángulos en grados.
     nudos:  ['letra', x, y]
     barras: ['nudo inicial', 'nudo final']
     apoyos: ['nudo', 'fijo'] o ['nudo', 'movil', α]   α: dirección de la reacción
             respecto a la horizontal (90 = vertical)
     cargas: ['nudo', P, θ]   θ: dirección de la fuerza, antihorario desde x
             (−90 = hacia abajo, 0 = hacia la derecha)
   Para añadir un ejemplo, copia uno y cambia sus datos.
   ===================================================================== */
(function (raiz) {
  'use strict';

  const EJEMPLOS = [
    {
      grupo: 'Ejemplos sencillos',
      nombre: 'Triángulo con carga en el vértice',
      nudos: [['A', 0, 0], ['B', 4, 0], ['C', 2, 2]],
      barras: [['A', 'B'], ['B', 'C'], ['A', 'C']],
      apoyos: [['A', 'fijo'], ['B', 'movil', 90]],
      cargas: [['C', 10, -90]]
    },
    {
      grupo: 'Ejemplos sencillos',
      nombre: 'Ménsula apoyada en un muro',
      nudos: [['A', 0, 0], ['B', 0, 2], ['C', 2, 2], ['D', 2, 1], ['E', 4, 2]],
      barras: [['A', 'B'], ['B', 'C'], ['C', 'E'], ['A', 'D'], ['D', 'E'], ['B', 'D'], ['C', 'D']],
      apoyos: [['A', 'fijo'], ['B', 'movil', 0]],
      cargas: [['E', 10, -90]]
    },
    {
      grupo: 'Cerchas',
      nombre: 'Cercha de cuatro recuadros',
      nudos: [['A', 0, 0], ['B', 3, 0], ['C', 6, 0], ['D', 9, 0], ['E', 12, 0],
              ['F', 3, 3], ['G', 6, 3], ['H', 9, 3]],
      barras: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['F', 'G'], ['G', 'H'],
               ['A', 'F'], ['B', 'F'], ['B', 'G'], ['C', 'G'], ['D', 'G'], ['D', 'H'], ['E', 'H']],
      apoyos: [['A', 'fijo'], ['E', 'movil', 90]],
      cargas: [['B', 10, -90], ['C', 10, -90], ['D', 10, -90]]
    },
    {
      grupo: 'Cerchas',
      nombre: 'Celosía Warren',
      nudos: [['A', 0, 0], ['B', 4, 0], ['C', 8, 0], ['D', 12, 0],
              ['E', 2, 3], ['F', 6, 3], ['G', 10, 3]],
      barras: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['E', 'F'], ['F', 'G'],
               ['A', 'E'], ['E', 'B'], ['B', 'F'], ['F', 'C'], ['C', 'G'], ['G', 'D']],
      apoyos: [['A', 'fijo'], ['D', 'movil', 90]],
      cargas: [['E', 5, -90], ['F', 5, -90], ['G', 5, -90]]
    },
    {
      grupo: 'Cerchas',
      nombre: 'Cubierta a dos aguas con apoyo móvil inclinado',
      nudos: [['A', 0, 0], ['B', 4, 0], ['C', 8, 0], ['D', 2, 1.5], ['E', 4, 3], ['F', 6, 1.5]],
      barras: [['A', 'B'], ['B', 'C'], ['A', 'D'], ['D', 'E'], ['E', 'F'], ['F', 'C'],
               ['D', 'B'], ['B', 'E'], ['B', 'F']],
      apoyos: [['A', 'fijo'], ['C', 'movil', 60]],
      cargas: [['D', 5, -90], ['E', 10, -90], ['F', 5, -90], ['E', 3, 0]]
    },
    {
      grupo: 'Cerchas',
      nombre: 'Cercha triarticulada (dos partes unidas por una rótula)',
      nudos: [['A', 0, 0], ['B', 9, 0], ['C', 4.5, 2.5], ['D', 3, 0], ['E', 1.5, 2.5], ['F', 7.5, 2.5], ['G', 6, 0]],
      barras: [['A', 'D'], ['A', 'E'], ['D', 'E'], ['E', 'C'], ['D', 'C'],
               ['B', 'G'], ['B', 'F'], ['G', 'F'], ['F', 'C'], ['G', 'C']],
      apoyos: [['A', 'fijo'], ['B', 'fijo']],
      cargas: [['E', 10, -90], ['C', 10, -90], ['F', 10, -90], ['E', 4, 0]]
    },
    {
      grupo: 'Para revisar la definición',
      nombre: 'Recuadro sin diagonal (mecanismo)',
      nudos: [['A', 0, 0], ['B', 4, 0], ['C', 4, 3], ['D', 0, 3]],
      barras: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A']],
      apoyos: [['A', 'fijo'], ['B', 'movil', 90]],
      cargas: [['D', 6, 0], ['C', 8, -90]]
    },
    {
      grupo: 'Estructuras compuestas',
      nombre: 'Tres partes unidas por dos articulaciones (examen de 2002)',
      nudos: [['A', 0, 0], ['P', 0, 3], ['Q', 0.8, 2.4], ['B', 2, 6], ['F', 5, 6], ['G', 8, 6], ['H', 11, 6], ['C', 14, 6],
              ['I', 5, 4.5], ['J', 8, 3], ['K', 11, 4.5], ['D', 16, 3], ['R', 15.2, 2.4], ['E', 16, 0]],
      barras: [['A', 'P'], ['P', 'B'], ['A', 'Q'], ['Q', 'B'], ['P', 'Q'],
               ['B', 'F'], ['F', 'G'], ['G', 'H'], ['H', 'C'], ['B', 'I'], ['I', 'J'], ['J', 'K'], ['K', 'C'],
               ['F', 'I'], ['G', 'J'], ['H', 'K'], ['I', 'G'], ['G', 'K'],
               ['C', 'D'], ['D', 'E'], ['C', 'R'], ['R', 'E'], ['D', 'R']],
      apoyos: [['A', 'fijo'], ['E', 'fijo'], ['D', 'movil', 0]],
      cargas: [['J', 30, -90]]
    }
  ];

  raiz.EA = raiz.EA || {};
  raiz.EA.EJEMPLOS = EJEMPLOS;
  if (typeof module !== 'undefined') module.exports = EJEMPLOS;
})(typeof window !== 'undefined' ? window : globalThis);
