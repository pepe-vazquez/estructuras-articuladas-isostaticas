/* =====================================================================
   Estructuras articuladas planas · Cálculo de la estructura del editor
   Pasa la estructura del editor al motor y devuelve los resultados con los
   nombres que ve el estudiante (barras AB…, reacciones R_Ax…). Si la
   estructura no es isostática o está mal definida, no devuelve esfuerzos:
   así nunca quedan a la vista resultados de una configuración anterior.
   ===================================================================== */
(function (raiz) {
  'use strict';

  const M = raiz.EA.Modelo || require('../editor/modelo.js');
  const Motor = raiz.EA.Motor || require('../nucleo/motor.js');
  const Iso = raiz.EA.Isostatismo || require('./isostatismo.js');

  const MOTIVO = {
    vacia: 'Dibuja una estructura para calcularla.',
    hiperestatica: 'No se muestran resultados: la estructura es hiperestática y aquí solo se resuelven estructuras isostáticas.',
    mecanismo: 'No se muestran resultados: la estructura es un mecanismo (puede moverse).',
    mixta: 'No se muestran resultados: la estructura no es estable.'
  };

  // Dirección de una reacción, para la tabla.
  function direccion(r) {
    if (r.eje === 'x') return 'horizontal (→ +)';
    if (r.eje === 'y') return 'vertical (↑ +)';
    return `α = ${String(Number(r.angulo.toFixed(2))).replace('.', ',')}°`;
  }

  function calcular(e) {
    const modelo = Iso.aModeloCalculo(e);
    const sol = Motor.resolver(modelo);
    if (!sol.valido) {
      const grave = sol.validacion.find((v) => v.grave);
      const motivo = grave ? 'No se muestran resultados: ' + Iso.textoValidacion(e, grave).replace(/^./, (c) => c.toLowerCase())
        : (MOTIVO[sol.C.tipo] || 'No se muestran resultados: la estructura no se puede resolver.');
      return { valido: false, motivo, C: sol.C };
    }
    return {
      valido: true,
      C: sol.C,
      metodoReacciones: sol.metodoReacciones,
      comprobaciones: sol.comprobaciones,
      reacciones: modelo.reacciones.map((r, j) => ({
        nombre: r.nombre, apoyo: r.apoyo, direccion: direccion(r),
        valor: sol.R[j], fx: sol.R[j] * r.ux, fy: sol.R[j] * r.uy
      })),
      barras: e.barras.map((b, i) => ({
        id: b.id, nombre: M.nombreBarra(e, b), L: M.longitudBarra(e, b), N: sol.N[i], estado: sol.estados[i]
      }))
    };
  }

  const Calculo = { calcular };

  raiz.EA = raiz.EA || {};
  raiz.EA.Calculo = Calculo;
  if (typeof module !== 'undefined') module.exports = Calculo;
})(typeof window !== 'undefined' ? window : globalThis);
