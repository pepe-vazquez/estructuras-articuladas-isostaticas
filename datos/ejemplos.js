/* =====================================================================
   Estructuras articuladas planas · Biblioteca de ejemplos (provisional)
   Solo datos. Unidades: m y kN. Ángulos en grados.
     nudos:  ['letra', x, y]
     barras: ['nudo inicial', 'nudo final']
     apoyos: ['nudo', 'fijo'] o ['nudo', 'movil', α]   α: dirección de la reacción
             respecto a la horizontal (90 = vertical)
     cargas: ['nudo', P, θ]   θ: dirección de la fuerza, antihorario desde x
             (−90 = hacia abajo, 0 = hacia la derecha)
     antes:  nombre anterior (opcional), para reconocer los ejercicios ya guardados
     nota:   texto opcional (enunciado o descripción) que se muestra junto al editor
     enunciado, aclaraciones, ocultar: en los exámenes, enunciado adaptado, notas docentes
             (aparte) y resultados ocultos al abrir
   Para añadir un ejemplo, copia uno y cambia sus datos.
   ===================================================================== */
(function (raiz) {
  'use strict';

  const R3 = Math.sqrt(3), GR = 180 / Math.PI;   // para los exámenes con ángulos exactos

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
      nombre: 'Cercha triarticulada (dos subestructuras unidas por una rótula)',
      antes: 'Cercha triarticulada (dos partes unidas por una rótula)',
      nudos: [['A', 0, 0], ['B', 9, 0], ['C', 4.5, 2.5], ['D', 3, 0], ['E', 1.5, 2.5], ['F', 7.5, 2.5], ['G', 6, 0]],
      barras: [['A', 'D'], ['A', 'E'], ['D', 'E'], ['E', 'C'], ['D', 'C'],
               ['B', 'G'], ['B', 'F'], ['G', 'F'], ['F', 'C'], ['G', 'C']],
      apoyos: [['A', 'fijo'], ['B', 'fijo']],
      cargas: [['E', 10, -90], ['C', 10, -90], ['F', 10, -90], ['E', 4, 0]]
    },
    {
      grupo: 'Para revisar la definición',
      nombre: 'Recuadro sin diagonal (mecanismo)',
      nota: 'Ejemplo para revisar la definición: sin diagonal, el recuadro puede deformarse y la aplicación no lo calcula. Añade una diagonal para hacerlo isostático.',
      nudos: [['A', 0, 0], ['B', 4, 0], ['C', 4, 3], ['D', 0, 3]],
      barras: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A']],
      apoyos: [['A', 'fijo'], ['B', 'movil', 90]],
      cargas: [['D', 6, 0], ['C', 8, -90]]
    },
    {
      grupo: 'Estructuras compuestas',
      nombre: 'Tres subestructuras unidas por dos articulaciones (examen de 2002)',
      antes: 'Tres partes unidas por dos articulaciones (examen de 2002)',
      nota: 'Cercha de examen (2002): tres subestructuras rígidas unidas por dos articulaciones interiores, con apoyos fijos en los dos extremos, un apoyo móvil de reacción horizontal y una carga de 30 kN. Las letras de los nudos no son las del enunciado: la aplicación las asigna según su posición.',
      nudos: [['A', 0, 0], ['P', 0, 3], ['Q', 0.8, 2.4], ['B', 2, 6], ['F', 5, 6], ['G', 8, 6], ['H', 11, 6], ['C', 14, 6],
              ['I', 5, 4.5], ['J', 8, 3], ['K', 11, 4.5], ['D', 16, 3], ['R', 15.2, 2.4], ['E', 16, 0]],
      barras: [['A', 'P'], ['P', 'B'], ['A', 'Q'], ['Q', 'B'], ['P', 'Q'],
               ['B', 'F'], ['F', 'G'], ['G', 'H'], ['H', 'C'], ['B', 'I'], ['I', 'J'], ['J', 'K'], ['K', 'C'],
               ['F', 'I'], ['G', 'J'], ['H', 'K'], ['I', 'G'], ['G', 'K'],
               ['C', 'D'], ['D', 'E'], ['C', 'R'], ['R', 'E'], ['D', 'R']],
      apoyos: [['A', 'fijo'], ['E', 'fijo'], ['D', 'movil', 0]],
      cargas: [['J', 30, -90]]
    },

    // ---------- Exámenes reales (capturas originales en las fichas de revisión) ----------
    // enunciado: enunciado adaptado (kN, letras de la aplicación). aclaraciones: notas docentes,
    // separadas del enunciado. ocultar: los resultados empiezan ocultos al abrir el ejercicio.
    {
      grupo: 'Exámenes',
      nombre: 'Examen de 1988',
      ocultar: true,
      enunciado: 'Resolver la cercha de la figura, sometida a tres cargas verticales de 100 kN, indicando en un cuadro la cuantía (valor del esfuerzo axil, en kN) y la forma de trabajo (tracción o compresión) de cada barra.',
      aclaraciones: ['Carga original: 10 T₀ en cada nudo superior. Conversión docente aproximada: 1 tf ≈ 10 kN.',
        'Los dos apoyos son articulados fijos, como en el original.',
        'El original no tiene letras: la aplicación nombra los nudos según su posición.'],
      nudos: [['A', 4, 0], ['B', 12, 0], ['C', 0, 4], ['D', 8, 4], ['E', 16, 4]],
      barras: [['C', 'D'], ['D', 'E'], ['C', 'A'], ['A', 'D'], ['D', 'B'], ['B', 'E']],
      apoyos: [['A', 'fijo'], ['B', 'fijo']],
      cargas: [['C', 100, -90], ['D', 100, -90], ['E', 100, -90]]
    },
    {
      grupo: 'Exámenes',
      nombre: 'Examen de 1990',
      ocultar: true,
      enunciado: 'Calcular por el método de los nudos la estructura de la figura. Indicar claramente qué barras podrían sustituirse por cables bajo este estado de cargas. Si el área de los cables es de 4 cm², ¿con qué tensión normal (en MPa) trabajan dichos cables?',
      aclaraciones: ['Cargas originales: 2 T en G; 1 T y 6 T en C; 4 T en F. Conversión docente aproximada: 1 tf ≈ 10 kN.',
        'Tensión normal σ = N / A, con A = 4 cm²; 1 kN/cm² = 10 MPa. No confundas la tensión (MPa) con el esfuerzo axil (kN).',
        'Las letras coinciden con las del original.'],
      nudos: [['A', 2, 0], ['B', 4, 0], ['C', 0, 3], ['D', 2, 3], ['E', 4, 3], ['F', 7, 3], ['G', 0, 5], ['H', 2, 5], ['I', 4, 5]],
      barras: [['G', 'H'], ['H', 'I'], ['G', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F'], ['H', 'D'], ['D', 'A'], ['I', 'E'], ['E', 'B'],
               ['A', 'B'], ['G', 'D'], ['H', 'E'], ['I', 'F'], ['D', 'B']],
      apoyos: [['A', 'fijo'], ['B', 'movil', 90]],
      cargas: [['G', 20, 0], ['C', 10, 0], ['C', 60, -90], ['F', 40, -90]]
    },
    {
      grupo: 'Exámenes',
      nombre: 'Examen de 2000',
      ocultar: true,
      enunciado: 'Resolver la estructura articulada de la figura por el método de los nudos.',
      aclaraciones: ['Cargas originales: 2,00 Tn, 3,00 Tn y 1,00 Tn. Conversión docente aproximada: 1 tf ≈ 10 kN.',
        'Letras: la aplicación nombra los nudos según su posición. Del original a la aplicación: C → D, D → E, E → G, G → C (A, B y F no cambian).'],
      nudos: [['A', 3, 0], ['B', 9, 0], ['C', 3, 8], ['D', 0, 11], ['E', 6, 11], ['F', 3, 14], ['G', 3, 22]],
      barras: [['D', 'G'], ['G', 'E'], ['D', 'F'], ['F', 'E'], ['D', 'E'], ['D', 'C'], ['C', 'E'], ['D', 'A'], ['E', 'A'], ['E', 'B'], ['A', 'B']],
      apoyos: [['A', 'movil', 90], ['B', 'fijo']],
      cargas: [['G', 20, 180], ['F', 30, 0], ['C', 10, 180]]
    },
    {
      grupo: 'Exámenes',
      nombre: 'Examen de 2015',
      ocultar: true,
      enunciado: 'Dada la estructura articulada de la figura se pide: 1. Determinación de las reacciones de vínculo. 2. Evaluación de los esfuerzos axiles de las barras GI, GF y DF exclusivamente por el método de las secciones. 3. Evaluación de los esfuerzos axiles de las barras AC y AB exclusivamente por el método de los nudos.',
      aclaraciones: ['Errata corregida: el original pide DK dentro del corte; el corte correcto es el de las tres barras resaltadas en la figura original (JK, JD y CD con sus letras).',
        'Letras: la aplicación nombra los nudos según su posición. Del original a la aplicación: C → D, D → F, F → H, G → J, H → C, I → E, J → G, K → I, L → K (A y B no cambian).',
        'Cargas en kN, como en el original. La carga de 10 kN es perpendicular a los cordones y el apoyo móvil rueda sobre un plano paralelo a ellos.'],
      nudos: [['A', 0, 0], ['B', 2, 1.5], ['C', 0, 2.5], ['D', 4, 3], ['E', 2, 4], ['F', 6, 4.5], ['G', 4, 5.5], ['H', 8, 6], ['I', 6, 7], ['J', 10, 7.5], ['K', 8, 8.5]],
      barras: [['A', 'B'], ['B', 'D'], ['D', 'F'], ['F', 'H'], ['H', 'J'], ['C', 'E'], ['E', 'G'], ['G', 'I'], ['I', 'K'],
               ['A', 'C'], ['B', 'E'], ['D', 'G'], ['F', 'I'], ['H', 'K'], ['C', 'B'], ['E', 'D'], ['G', 'F'], ['I', 'H'], ['K', 'J']],
      apoyos: [['A', 'fijo'], ['F', 'movil', 90 + Math.atan2(3, 4) * GR]],
      cargas: [['G', 10, -Math.atan2(4, 3) * GR], ['J', 5, -90]]
    },
    {
      grupo: 'Exámenes',
      nombre: 'Examen de 2025',
      ocultar: true,
      enunciado: 'Dada la estructura de la figura, se pide: a) Cálculo de las reacciones de vínculo en H y K. b) Cálculo y tabla de resultados por el método de las secciones, de las barras HI, DI y DB. c) Cálculo y tabla de resultados por el método de los nudos, de las barras IJ, IE e IB. Los resultados se anotarán en la tabla de resultados.',
      aclaraciones: ['Errata corregida: el original pide BG por nudos, pero esos nudos no están unidos por una sola barra; se pide el tramo que llega a B (IE con las letras de la aplicación).',
        'Letras: la aplicación nombra los nudos según su posición. Del original a la aplicación: A → H, B → I, C → J, D → K, E → D, F → B, G → A, H → C, I → G, J → E, K → F.',
        'La tabla adjunta que cita el original no aparece en la captura: usa la tabla de resultados de la aplicación.',
        'Se toman como exactos los ángulos de 30° y 60°; las cotas del original están redondeadas (4,62 m = 8/√3; 2,67 m = 8/3). Cargas en kN, perpendiculares a su cordón.'],
      nudos: [['A', 4 * R3, -4], ['B', 8 / R3, -8 / 3], ['C', 16 / R3, -8 / 3], ['D', 2 * R3, -2], ['E', 10 / R3, -2], ['F', 14 / R3, -2],
              ['G', 24 / R3 - 2 * R3, -2], ['H', 0, 0], ['I', 8 / R3, 0], ['J', 16 / R3, 0], ['K', 24 / R3, 0]],
      barras: [['H', 'I'], ['I', 'J'], ['J', 'K'], ['H', 'D'], ['D', 'B'], ['B', 'A'], ['A', 'C'], ['C', 'G'], ['G', 'K'], ['D', 'I'],
               ['I', 'B'], ['I', 'E'], ['E', 'A'], ['B', 'E'], ['J', 'F'], ['F', 'A'], ['C', 'F'], ['J', 'C'], ['J', 'G']],
      apoyos: [['H', 'fijo', -90], ['K', 'movil', -90]],
      cargas: [['D', 10, 60], ['A', 5, 60], ['G', 8, -60]]
    }
  ];

  raiz.EA = raiz.EA || {};
  raiz.EA.EJEMPLOS = EJEMPLOS;
  if (typeof module !== 'undefined') module.exports = EJEMPLOS;
})(typeof window !== 'undefined' ? window : globalThis);
