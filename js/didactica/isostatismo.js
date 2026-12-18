/* =====================================================================
   Estructuras articuladas planas · Procedimiento docente: isostatismo
   Traduce la estructura del editor al modelo de cálculo, pide al motor la
   validación y la clasificación, y las explica con mensajes breves:
   recuento b + r = 2n (necesario, no suficiente) y rango de la matriz de
   equilibrio (m mecanismos, h redundancias).
   ===================================================================== */
(function (raiz) {
  'use strict';

  const M = raiz.EA.Modelo || require('../editor/modelo.js');
  const Motor = raiz.EA.Motor || require('../nucleo/motor.js');
  const GRAD = Math.PI / 180;

  // Estado del editor → modelo de cálculo (índices de nudo y direcciones de las reacciones).
  // Cada reacción guarda su apoyo y su nombre: R_Ax y R_Ay en un apoyo fijo, R_B en uno móvil.
  function aModeloCalculo(e) {
    const indice = new Map(e.nudos.map((n, i) => [n.id, i]));
    const reacciones = [];
    e.apoyos.forEach((a) => {
      const k = indice.get(a.nudo);
      const nom = M.nudo(e, a.nudo).nombre;
      if (a.tipo === 'fijo') {
        reacciones.push({ k, ux: 1, uy: 0, apoyo: a.id, nombre: `R${nom}x`, eje: 'x' });
        reacciones.push({ k, ux: 0, uy: 1, apoyo: a.id, nombre: `R${nom}y`, eje: 'y' });
      } else {
        let ux = Math.cos(a.angulo * GRAD), uy = Math.sin(a.angulo * GRAD);
        if (Math.abs(ux) < 1e-12) ux = 0;
        if (Math.abs(uy) < 1e-12) uy = 0;
        reacciones.push({ k, ux, uy, apoyo: a.id, nombre: `R${nom}`, angulo: a.angulo });
      }
    });
    return {
      nudos: e.nudos.map((n) => ({ x: n.x, y: n.y })),
      barras: e.barras.map((b) => ({ a: indice.get(b.a), b: indice.get(b.b) })),
      reacciones,
      cargas: e.cargas.map((c) => {
        const { fx, fy } = M.componentes(c);
        return { k: indice.get(c.nudo), fx, fy };
      })
    };
  }

  const plural = (v, uno, varios) => `${v} ${v === 1 ? uno : varios}`;

  // Mensajes breves de la validación de la geometría.
  function textoValidacion(e, v) {
    const nn = (k) => e.nudos[k].nombre;
    const nb = (i) => M.nombreBarra(e, e.barras[i]);
    switch (v.codigo) {
      case 'barra-nula': return `La barra ${nb(v.barras[0])} tiene longitud nula.`;
      case 'barra-duplicada': return `Las barras ${nb(v.barras[0])} y ${nb(v.barras[1])} están repetidas.`;
      case 'nudos-coincidentes': return `Los nudos ${nn(v.nudos[0])} y ${nn(v.nudos[1])} están en el mismo punto sin estar unidos.`;
      case 'nudo-aislado': return `El nudo ${nn(v.nudos[0])} no tiene barras.`;
      case 'desconectada': return `La estructura tiene ${v.partes} partes que no están unidas por barras.`;
      case 'alineada': return 'Todos los nudos están en una misma recta: las barras no pueden resistir fuerzas perpendiculares a ella.';
      case 'sin-apoyos': return 'No hay apoyos: la estructura puede moverse libremente.';
      case 'pocas-reacciones': return 'Con menos de tres reacciones, la estructura puede moverse como un sólido rígido.';
      case 'reacciones-concurrentes': return 'Las reacciones son concurrentes en un punto o paralelas: no impiden todos los movimientos de sólido rígido.';
      default: return '';
    }
  }

  // Diagnóstico para el estudiante: { tipo, clase ('ok' | 'err' | ''), texto (HTML), C, avisos[] }.
  const ADVERTENCIA_INESTABLE = 'Advertencia: la geometría de la estructura está próxima a una configuración inestable.';

  function diagnostico(e) {
    const modelo = aModeloCalculo(e);
    const C = Motor.clasificar(modelo);
    const val = Motor.validar(modelo);
    if (C.tipo === 'vacia') return { tipo: C.tipo, clase: '', texto: '', C, validacion: val };
    const { n, b, r } = C;
    const rel = b + r === 2 * n ? '=' : b + r < 2 * n ? '&lt;' : '&gt;';
    const recuento = `b + r = ${b} + ${r} = ${b + r} ${rel} 2n = ${2 * n}`;
    const rango = `rango q = ${C.rango}: m = 2n − q = ${C.m}, h = b + r − q = ${C.h}`;
    let texto;
    let clase = C.tipo === 'isostatica' && !val.some((v) => v.grave) ? 'ok' : 'err';
    if (clase === 'ok' && C.casiMecanismo) clase = 'wa';
    const detM = () => [C.mInt ? plural(C.mInt, 'interno', 'internos') : '', C.mExt ? plural(C.mExt, 'externo', 'externos') : ''].filter(Boolean).join(' y ');
    const detH = () => [C.hInt ? plural(C.hInt, 'interna (barra sobrante)', 'internas (barras sobrantes)') : '', C.hExt ? plural(C.hExt, 'externa (vínculo sobrante)', 'externas (vínculos sobrantes)') : ''].filter(Boolean).join(' y ');
    // hiperestática internamente: sobran barras; externamente: sobran vínculos (reacciones)
    const tipoH = () => (C.hInt && C.hExt ? 'Hiperestática interna y externamente' : C.hInt ? 'Hiperestática internamente' : 'Hiperestática externamente');
    if (C.tipo === 'isostatica') {
      // isostática; si su geometría está próxima a una configuración inestable, con advertencia
      texto = `<b>Estructura isostática.</b> ${recuento}; ${rango}.`;
    } else if (C.tipo === 'hiperestatica') {
      texto = `<b>${tipoH()}.</b> ${recuento}; ${rango}: ${plural(C.h, 'redundancia', 'redundancias')} (${detH()}). Solo se calculan estructuras isostáticas.`;
    } else if (C.tipo === 'mecanismo') {
      texto = `<b>Mecanismo.</b> ${recuento}; ${rango} (${detM()}). La estructura ${C.mInt ? 'no está bien triangulada' : 'no está bien sujeta'}${C.mInt && C.mExt ? ' ni bien sujeta' : ''}.`;
    } else {
      texto = `<b>${C.cumpleRecuento ? 'Forma crítica' : 'Inestable y con redundancias'}.</b> ${recuento}; ${rango}: ${plural(C.m, 'mecanismo', 'mecanismos')} (${detM()}) y ${plural(C.h, 'redundancia', 'redundancias')} (${detH()}).`;
    }
    if (C.cumpleRecuento && C.tipo !== 'isostatica') texto += ' Cumplir b + r = 2n es necesario, pero no suficiente.';
    const avisos = val.map((v) => textoValidacion(e, v)).filter(Boolean);
    if (C.casiMecanismo) avisos.unshift(ADVERTENCIA_INESTABLE);
    return { tipo: C.tipo, clase, texto, C, validacion: val, avisos };
  }

  const Isostatismo = { aModeloCalculo, diagnostico, textoValidacion };

  raiz.EA = raiz.EA || {};
  raiz.EA.Isostatismo = Isostatismo;
  if (typeof module !== 'undefined') module.exports = Isostatismo;
})(typeof window !== 'undefined' ? window : globalThis);
