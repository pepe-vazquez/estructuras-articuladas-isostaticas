/* =====================================================================
   Estructuras articuladas planas · Método de los nudos (cálculo)
   Adaptado del módulo de estructuras articuladas (TR: joints, zeroBars)
   de la aplicación «Diagramas de esfuerzos de estructuras isostáticas»,
   v.06.3, del mismo autor (licencia MIT). Copia propia: no depende de ella.
   Criterios de la referencia:
     · cada barra se supone a tracción (la fuerza sobre el nudo sale de él);
       un valor negativo es compresión;
     · se resuelve un nudo con alguna fuerza conocida y como máximo dos
       incógnitas no alineadas; entre los posibles, los de dos incógnitas y,
       después, el vecino del último resuelto (recorrido continuo, como en clase);
     · con una incógnita se usa la ecuación de mayor coeficiente y la otra
       sirve de comprobación; un nudo con todo conocido es de comprobación;
     · barras nulas reconocibles sin calcular (casos particulares).
   Diferencia: las reacciones llegan ya calculadas (apartado 2), también
   cuando hay más de tres y la estructura se separa por la rótula.
   Orden alternativo: «prefijo» fija los primeros nudos del recorrido (los que
   elige el estudiante); el resto sigue el criterio automático. En cada paso se
   guardan los otros nudos que también se podían resolver en ese momento.
   ===================================================================== */
(function (raiz) {
  'use strict';

  const M = (raiz.EA && raiz.EA.Modelo) || require('../editor/modelo.js');
  const Iso = (raiz.EA && raiz.EA.Isostatismo) || require('./isostatismo.js');

  // Esfuerzo nulo: el mismo criterio que el motor (js/nucleo/motor.js, TOL_NULO y TOL_NULO_ABS):
  // |N| ≤ 1e-5 veces la mayor carga aplicada (1e-9 kN como mínimo). Solo decide cómo se
  // presenta (0,00 y «nula»): los cálculos siguen con el valor sin redondear.
  const TOL_NULO = 1e-5, TOL_NULO_ABS = 1e-9;
  const umbralNulo = (F) => Math.max(TOL_NULO * Math.max(0, ...F.map((f) => Math.hypot(f.fx, f.fy))), TOL_NULO_ABS);
  const CERO = TOL_NULO;   // compatibilidad

  // Modelo del método a partir de la estructura y del resultado del cálculo (r).
  function modelo(e, r) {
    const mod = Iso.aModeloCalculo(e);
    const nodes = e.nudos.map((n) => ({ n: n.nombre, id: n.id, x: n.x, y: n.y }));
    const G = mod.barras.map((b, i) => {
      const A = nodes[b.a], B = nodes[b.b], dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy);
      return { i, a: b.a, b: b.b, L, ux: dx / L, uy: dy / L, name: r.barras[i].nombre, id: r.barras[i].id };
    });
    const R = mod.reacciones.map((x, j) => ({ k: x.k, ux: x.ux, uy: x.uy, name: x.nombre, v: r.reacciones[j].valor }));
    const F = mod.cargas.map((c, i) => ({ k: c.k, fx: c.fx, fy: c.fy, n: M.nombreCarga(e, e.cargas[i]) }));
    return { nodes, G, R, F, Nmotor: r.barras.map((b) => b.N) };
  }

  const cruz = (a, b) => a.ux * b.uy - a.uy * b.ux;

  // Barras nulas sin calcular: nudo sin cargas ni reacciones con dos barras no alineadas
  // (las dos nulas), o con tres de las que dos están alineadas (la tercera nula).
  function barrasNulas(T) {
    const { G, nodes } = T, n = nodes.length, cargado = new Array(n).fill(false);
    T.F.forEach((f) => { if (Math.hypot(f.fx, f.fy) > 1e-12) cargado[f.k] = true; });
    T.R.forEach((x) => { cargado[x.k] = true; });
    const nula = new Set(), por = [];
    let cambio = true;
    while (cambio) {
      cambio = false;
      for (let k = 0; k < n; k += 1) {
        if (cargado[k]) continue;
        const todas = G.filter((g) => g.a === k || g.b === k);
        const bs = todas.filter((g) => !nula.has(g.i));
        const previas = todas.filter((g) => nula.has(g.i)).map((g) => g.i);   // ya descartadas antes
        const par = (g, h) => Math.abs(cruz(g, h)) < 1e-9;
        if (bs.length === 2 && !par(bs[0], bs[1])) {
          bs.forEach((g) => nula.add(g.i));
          por.push({ k, barras: bs.map((g) => g.i), caso: 2, previas });
          cambio = true;
        } else if (bs.length === 3) {
          for (let q = 0; q < 3; q += 1) {
            const o = bs.filter((_, j) => j !== q);
            if (par(o[0], o[1]) && !par(o[0], bs[q])) {
              nula.add(bs[q].i);
              por.push({ k, barras: [bs[q].i], alineadas: o.map((g) => g.i), caso: 3, previas });
              cambio = true;
              break;
            }
          }
        }
      }
    }
    return { nula, por };
  }

  // Recorrido del método de los nudos. prefijo: índices de nudo que se resuelven primero, en
  // ese orden (si alguno no se puede resolver en su momento, se ignora desde ahí).
  function recorrido(T, prefijo) {
    const { G, R, F, nodes } = T, n = nodes.length;
    const Nb = new Array(G.length).fill(null), hecho = new Array(n).fill(false), orden = [];
    const tol = umbralNulo(F), pres = (v) => (Math.abs(v) <= tol ? 0 : v);
    const barrasDe = (k) => G.filter((g) => g.a === k || g.b === k);
    const uEn = (g, k) => (g.a === k ? [g.ux, g.uy] : [-g.ux, -g.uy]);
    const incognitas = (k) => barrasDe(k).filter((g) => Nb[g.i] === null).map((g) => { const [ux, uy] = uEn(g, k); return { i: g.i, n: g.name, ux, uy }; });
    const fuerzas = (k) => {
      let sx = 0, sy = 0;
      const conocidas = [];
      F.forEach((f) => { if (f.k === k && Math.hypot(f.fx, f.fy) > 1e-12) { sx += f.fx; sy += f.fy; conocidas.push({ tipo: 'F', n: f.n, fx: f.fx, fy: f.fy }); } });
      R.forEach((x) => { if (x.k === k && Math.abs(x.v) > 1e-12) { sx += x.v * x.ux; sy += x.v * x.uy; conocidas.push({ tipo: 'R', n: x.name, fx: x.v * x.ux, fy: x.v * x.uy, v: x.v, ux: x.ux, uy: x.uy }); } });
      barrasDe(k).forEach((g) => {
        if (Nb[g.i] === null) return;
        const [ux, uy] = uEn(g, k);
        sx += Nb[g.i] * ux; sy += Nb[g.i] * uy;
        // v: valor para presentar (0 si es nulo); fx, fy: con toda la precisión
        conocidas.push({ tipo: 'N', i: g.i, n: g.name, v: pres(Nb[g.i]), vx: Nb[g.i], ux, uy, fx: Nb[g.i] * ux, fy: Nb[g.i] * uy });
      });
      return { sx, sy, conocidas };
    };
    // ¿se puede resolver el nudo k ahora? (criterio de la referencia)
    // relajado (solo para el nudo inicial que elige el estudiante): se admite un nudo sin
    // fuerzas conocidas; sus ecuaciones dan esfuerzos nulos.
    const posible = (k, relajado) => {
      if (hecho[k]) return null;
      const U = incognitas(k), fo = fuerzas(k);
      if (U.length > 2 || (!relajado && !fo.conocidas.length && U.length)) return null;
      if (U.length === 2 && Math.abs(cruz(U[0], U[1])) < 1e-9) return null;
      return U;
    };
    const pref = (prefijo || []).slice();
    let forzadoHasta = 0, prefijoRoto = null;
    for (let guarda = 0; guarda < n + 2; guarda += 1) {
      const prev = orden.length ? orden[orden.length - 1].k : -1;
      const cands = [];
      for (let k = 0; k < n; k += 1) {
        const U = posible(k);
        if (!U) continue;
        const ady = prev >= 0 && barrasDe(k).some((g) => g.a === prev || g.b === prev) ? 0 : 1;
        cands.push({ k, U, sc: (U.length === 2 ? 0 : U.length === 1 ? 2 : 4) + ady });
      }
      if (!cands.length && !(pref.length && !orden.length && prefijoRoto === null)) break;
      let mejor = null;
      if (pref.length && prefijoRoto === null) {
        const k = pref.shift();
        mejor = cands.find((c) => c.k === k) || null;
        if (!mejor && !orden.length) {
          const U = posible(k, true);
          if (U && U.length) mejor = { k, U, sc: 0 };
        }
        if (mejor) forzadoHasta = orden.length + 1;
        else prefijoRoto = k;
      }
      if (!mejor) cands.forEach((c) => { if (!mejor || c.sc < mejor.sc) mejor = c; });
      if (!mejor) break;
      // otros nudos que también se podían resolver aquí (los de comprobación no se ofrecen)
      const otros = cands.filter((c) => c.k !== mejor.k && c.U.length > 0).map((c) => c.k);
      const k = mejor.k, { sx, sy, conocidas } = fuerzas(k), U = mejor.U;
      let resto = null;
      if (U.length === 2) {
        const d = cruz(U[0], U[1]);
        U[0].v = (-sx * U[1].uy + sy * U[1].ux) / d;
        U[1].v = (-sy * U[0].ux + sx * U[0].uy) / d;
      } else if (U.length === 1) {
        const u = U[0], enX = Math.abs(u.ux) >= Math.abs(u.uy);
        u.v = enX ? -sx / u.ux : -sy / u.uy;
        u.ec = enX ? 'x' : 'y';
        resto = enX ? sy + u.v * u.uy : sx + u.v * u.ux;
      } else resto = Math.hypot(sx, sy);
      // se guarda el valor sin redondear (vx) para los pasos siguientes; v es el que se presenta
      U.forEach((u) => { u.vx = u.v; u.v = pres(u.vx); Nb[u.i] = u.vx; });
      // las dos ecuaciones del nudo con los valores obtenidos (sin redondear)
      const resX = sx + U.reduce((a, u) => a + u.vx * u.ux, 0), resY = sy + U.reduce((a, u) => a + u.vx * u.uy, 0);
      hecho[k] = true;
      orden.push({ k, conocidas, U, comprobacion: U.length < 2, resto, resX, resY, otros, ultimo: false, elegido: forzadoHasta === orden.length + 1 });
    }
    const completo = Nb.every((v) => v !== null);
    const Nv = Nb.map((v) => (v === null ? null : pres(v)));
    const atascados = [], motivos = [];
    for (let k = 0; k < n; k += 1) {
      if (hecho[k]) continue;
      atascados.push(k);
      // por qué no se puede resolver todavía
      const U = incognitas(k), fo = fuerzas(k);
      motivos.push({ k, incognitas: U.length, alineadas: U.length === 2 && Math.abs(cruz(U[0], U[1])) < 1e-9, sinFuerzas: !fo.conocidas.length });
    }
    if (orden.length) orden[orden.length - 1].ultimo = true;
    return { N: Nb, Nv, orden, completo, atascados, motivos, prefijoRoto, tolNulo: tol };
  }

  // ¿Se puede empezar el método por el nudo k? Al empezar, solo se conocen las cargas y las
  // reacciones del apartado 2: todas las barras del nudo son incógnitas. Se pueden despejar
  // una o dos de direcciones independientes (mismo criterio de rango que el recorrido) y las
  // dos ecuaciones de equilibrio deben cumplirse con los valores obtenidos. No se usan los
  // axiles del motor. Devuelve { ok, k, motivo, incognitas, barras, J }.
  function validarInicio(T, k) {
    const bs = T.G.filter((g) => g.a === k || g.b === k);
    const base = { k, incognitas: bs.length, barras: bs.map((g) => g.name) };
    if (!bs.length) return Object.assign(base, { ok: false, motivo: 'sinBarras' });
    if (bs.length > 2) return Object.assign(base, { ok: false, motivo: 'muchas' });
    if (bs.length === 2 && Math.abs(cruz(bs[0], bs[1])) < 1e-9) return Object.assign(base, { ok: false, motivo: 'alineadas' });
    const J = recorrido(T, [k]);
    const o = J.orden[0];
    if (!o || o.k !== k) return Object.assign(base, { ok: false, motivo: 'noResoluble' });
    const tolEq = 1e-6 * Math.max(1, ...o.conocidas.map((f) => Math.hypot(f.fx, f.fy)));
    if (Math.abs(o.resX) > tolEq || Math.abs(o.resY) > tolEq) return Object.assign(base, { ok: false, motivo: 'noCierra', J });
    return Object.assign(base, { ok: true, J });
  }

  function escala(T) {
    return Math.max(1, ...T.F.map((f) => Math.hypot(f.fx, f.fy)), ...T.R.map((x) => Math.abs(x.v)));
  }

  // Resolución completa: modelo, barras nulas y recorrido; contraste con el motor.
  function resolver(e, r, prefijo) {
    const T = modelo(e, r);
    T.Z = barrasNulas(T);
    T.J = recorrido(T, prefijo);
    let dif = 0;
    T.J.N.forEach((v, i) => { if (v !== null) dif = Math.max(dif, Math.abs(v - T.Nmotor[i])); });
    T.dif = dif;
    T.ok = dif <= 1e-6 * escala(T);
    return T;
  }

  // Nudos que se pueden resolver al empezar (para elegir el primero).
  function iniciales(e, r) {
    const T = modelo(e, r);
    const J = recorrido(T, []);
    return J.orden.length ? [J.orden[0].k, ...J.orden[0].otros] : [];
  }

  const Nudos = { modelo, barrasNulas, recorrido, resolver, iniciales, validarInicio, CERO, TOL_NULO, umbralNulo };

  raiz.EA = raiz.EA || {};
  raiz.EA.Nudos = Nudos;
  if (typeof module !== 'undefined') module.exports = Nudos;
})(typeof window !== 'undefined' ? window : globalThis);
