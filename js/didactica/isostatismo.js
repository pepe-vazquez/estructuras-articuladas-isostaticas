/* =====================================================================
   Estructuras articuladas planas · Procedimiento docente: isostatismo
   Traduce la estructura del editor al modelo de cálculo, pide al motor la
   validación y la clasificación, y las explica con mensajes breves:
   recuento b + r = 2n (necesario, no suficiente) y rango de la matriz de
   equilibrio (m mecanismos, h redundancias).
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));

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
      case 'barra-nula': return _t('La barra {0} tiene longitud nula.', nb(v.barras[0]));
      case 'barra-duplicada': return _t('Las barras {0} y {1} están repetidas.', nb(v.barras[0]), nb(v.barras[1]));
      case 'nudos-coincidentes': return _t('Los nudos {0} y {1} están en el mismo punto sin estar unidos.', nn(v.nudos[0]), nn(v.nudos[1]));
      case 'nudo-aislado': return _t('El nudo {0} no tiene barras.', nn(v.nudos[0]));
      case 'desconectada': return _t('La estructura tiene {0} subestructuras que no están unidas por barras.', v.partes);
      case 'alineada': return _t('Todos los nudos están en una misma recta: las barras no pueden resistir fuerzas perpendiculares a ella.');
      case 'sin-apoyos': return _t('No hay apoyos: la estructura puede moverse libremente.');
      case 'pocas-reacciones': return _t('Con menos de tres reacciones, la estructura puede moverse como un sólido rígido.');
      case 'reacciones-concurrentes': return _t('Las reacciones son concurrentes en un punto o paralelas: no impiden todos los movimientos de sólido rígido.');
      default: return '';
    }
  }

  // Diagnóstico para el estudiante: { tipo, clase ('ok' | 'err' | ''), texto (HTML), C, avisos[] }.
  const ADVERTENCIA_INESTABLE = _t('Advertencia: la geometría de la estructura está próxima a una configuración inestable.');

  function diagnostico(e) {
    const modelo = aModeloCalculo(e);
    const C = Motor.clasificar(modelo);
    const val = Motor.validar(modelo);
    if (C.tipo === 'vacia') return { tipo: C.tipo, clase: '', texto: '', C, validacion: val };
    const { n, b, r } = C;
    const rel = b + r === 2 * n ? '=' : b + r < 2 * n ? '&lt;' : '&gt;';
    const recuento = `b + r = ${b} + ${r} = ${b + r} ${rel} 2n = ${2 * n}`;
    const rango = _t('rango q = {0}: m = 2n − q = {1}, h = b + r − q = {2}', C.rango, C.m, C.h);
    let texto;
    let clase = C.tipo === 'isostatica' && !val.some((v) => v.grave) ? 'ok' : 'err';
    if (clase === 'ok' && C.casiMecanismo) clase = 'wa';
    const detM = () => [C.mInt ? plural(C.mInt, _t('interno'), _t('internos')) : '', C.mExt ? plural(C.mExt, _t('externo'), _t('externos')) : ''].filter(Boolean).join(_t(' y '));
    const detH = () => [C.hInt ? plural(C.hInt, _t('interna (barra sobrante)'), _t('internas (barras sobrantes)')) : '', C.hExt ? plural(C.hExt, _t('externa (vínculo sobrante)'), _t('externas (vínculos sobrantes)')) : ''].filter(Boolean).join(_t(' y '));
    // hiperestática internamente: sobran barras; externamente: sobran vínculos (reacciones)
    const tipoH = () => (C.hInt && C.hExt ? _t('Hiperestática interna y externamente') : C.hInt ? _t('Hiperestática internamente') : _t('Hiperestática externamente'));
    if (C.tipo === 'isostatica') {
      // isostática; si su geometría está próxima a una configuración inestable, con advertencia
      texto = _t('<b>Estructura isostática.</b> {0}; {1}.', recuento, rango);
    } else if (C.tipo === 'hiperestatica') {
      texto = _t('<b>{0}.</b> {1}; {2}: {3} ({4}). Solo se calculan estructuras isostáticas.', tipoH(), recuento, rango, plural(C.h, _t('redundancia'), _t('redundancias')), detH());
    } else if (C.tipo === 'mecanismo') {
      texto = C.mInt && C.mExt ? _t('<b>Mecanismo.</b> {0}; {1} ({2}). La estructura no está bien triangulada ni bien sujeta.', recuento, rango, detM())
        : C.mInt ? _t('<b>Mecanismo.</b> {0}; {1} ({2}). La estructura no está bien triangulada.', recuento, rango, detM())
          : _t('<b>Mecanismo.</b> {0}; {1} ({2}). La estructura no está bien sujeta.', recuento, rango, detM());
    } else {
      texto = _t('<b>{0}.</b> {1}; {2}: {3} ({4}) y {5} ({6}).', C.cumpleRecuento ? _t('Forma crítica') : _t('Inestable y con redundancias'), recuento, rango, plural(C.m, _t('mecanismo'), _t('mecanismos')), detM(), plural(C.h, _t('redundancia'), _t('redundancias')), detH());
    }
    if (C.cumpleRecuento && C.tipo !== 'isostatica') texto += _t(' Cumplir b + r = 2n es necesario, pero no suficiente.');
    const avisos = val.map((v) => textoValidacion(e, v)).filter(Boolean);
    if (C.casiMecanismo) avisos.unshift(ADVERTENCIA_INESTABLE);
    return { tipo: C.tipo, clase, texto, C, validacion: val, avisos };
  }

  const Isostatismo = { aModeloCalculo, diagnostico, textoValidacion };

  raiz.EA = raiz.EA || {};
  raiz.EA.Isostatismo = Isostatismo;
  if (typeof module !== 'undefined') module.exports = Isostatismo;
})(typeof window !== 'undefined' ? window : globalThis);
