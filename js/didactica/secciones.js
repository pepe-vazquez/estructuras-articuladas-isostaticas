/* =====================================================================
   Estructuras articuladas planas · Método de las secciones (cálculo)
   Adaptado del método de las secciones (TR.sections, lineX, mom) de la
   aplicación «Diagramas de esfuerzos de estructuras isostáticas», v.06.3, del
   mismo autor (licencia MIT). Copia propia: no depende de ella.
   Alcance docente (decisión del profesor): cortes de exactamente tres barras,
   sin dos paralelas y no concurrentes, que separen la estructura en dos partes
   con cada barra cortada uniendo las dos, y con las tres ecuaciones de
   equilibrio de la parte independientes.
   Procedimiento (Ritter, como en la referencia): cada esfuerzo se obtiene con
   ΣM respecto al punto donde se cortan las rectas de las otras dos barras. El
   brazo de cada fuerza, con el criterio de brazos.js (como en las reacciones).
   Si las otras dos son paralelas, con ΣFx o ΣFy: nunca con ejes inclinados.
   El esfuerzo de una barra cortada se supone a tracción: sale de la parte
   considerada y se aplica en el extremo de la barra que está en esa parte.
   El cálculo solo usa la geometría, las cargas y, si la parte tiene apoyos, las
   reacciones del apartado 2: nunca los axiles del motor ni los de los nudos
   (estos solo sirven para el contraste posterior).
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));

  const Bz = (raiz.EA && raiz.EA.Brazos) || require('./brazos.js');
  const Nudos = (raiz.EA && raiz.EA.Nudos) || require('./nudos.js');

  const cruz = (ax, ay, bx, by) => ax * by - ay * bx;
  // Corte sensible: un esfuerzo unidad en la ecuación da más de LIM_AMPLIF veces la fuerza
  // (el mismo límite orientativo que el motor usa para avisar de una configuración casi inestable).
  const LIM_AMPLIF = 20;

  // Intersección de las rectas P + t·u y Q + s·v (null si son paralelas).
  function lineX(P, u, Q, v) {
    const d = cruz(u.x, u.y, v.x, v.y);
    if (Math.abs(d) < 1e-12) return null;
    const t = cruz(Q.x - P.x, Q.y - P.y, v.x, v.y) / d;
    return { x: P.x + t * u.x, y: P.y + t * u.y };
  }

  // Rango de una matriz pequeña (eliminación con pivote).
  function rango(A) {
    const M = A.map((f) => f.slice());
    let r = 0;
    const nc = M[0] ? M[0].length : 0;
    const esc = Math.max(1e-12, ...M.flat().map(Math.abs));
    for (let c = 0; c < nc && r < M.length; c += 1) {
      let p = r;
      for (let i = r + 1; i < M.length; i += 1) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
      if (Math.abs(M[p][c]) < 1e-9 * esc) continue;
      [M[r], M[p]] = [M[p], M[r]];
      for (let i = 0; i < M.length; i += 1) {
        if (i === r) continue;
        const f = M[i][c] / M[r][c];
        for (let j = c; j < nc; j += 1) M[i][j] -= f * M[r][j];
      }
      r += 1;
    }
    return r;
  }

  // Validación del corte (índices de barra) y partes. Devuelve { ok, motivo, partes, ladoDe }.
  function validar(T, corte) {
    const { G, nodes } = T, n = nodes.length, nombre = (i) => G[i].name;
    if (corte.length !== 3) return { ok: false, faltan: Math.max(0, 3 - corte.length), motivo: corte.length < 3 ? null : _t('El corte debe tener exactamente tres barras.') };
    // partes al quitar las barras cortadas
    const cs = new Set(corte), par = [...Array(n).keys()];
    const fd = (x) => (par[x] === x ? x : (par[x] = fd(par[x])));
    G.forEach((g) => { if (!cs.has(g.i)) par[fd(g.a)] = fd(g.b); });
    const comps = new Map();
    for (let k = 0; k < n; k += 1) { const r0 = fd(k); if (!comps.has(r0)) comps.set(r0, []); comps.get(r0).push(k); }
    if (comps.size < 2) return { ok: false, motivo: _t('El corte no separa la estructura en dos partes: al quitar esas tres barras sigue unida.') };
    if (comps.size > 2) return { ok: false, motivo: _t('El corte deja la estructura en {0} trozos, no en dos.', comps.size) };
    const partes = [...comps.values()];
    const ladoDe = (k) => (partes[0].includes(k) ? 0 : 1);
    const mal = corte.filter((i) => ladoDe(G[i].a) === ladoDe(G[i].b));
    if (mal.length) return { ok: false, motivo: _t('La barra {0} tiene sus dos extremos en la misma parte: no une las dos partes del corte.', nombre(mal[0])) };
    // barras paralelas: se admiten dos paralelas (no alineadas) con la tercera no paralela;
    // las tres paralelas, no (decisión del profesor)
    const P0 = (i) => nodes[G[i].a];
    for (let a = 0; a < 3; a += 1) {
      for (let b = a + 1; b < 3; b += 1) {
        const g = G[corte[a]], h = G[corte[b]];
        if (Math.abs(cruz(g.ux, g.uy, h.ux, h.uy)) >= 1e-9) continue;
        const na = nombre(corte[a]), nb = nombre(corte[b]);
        if (Math.abs(cruz(P0(corte[b]).x - P0(corte[a]).x, P0(corte[b]).y - P0(corte[a]).y, g.ux, g.uy)) < 1e-9) {
          return { ok: false, motivo: _t('Las barras {0} y {1} están en la misma recta: sus esfuerzos no se pueden obtener por separado.', na, nb) };
        }

        const t = corte.find((i) => i !== corte[a] && i !== corte[b]);
        if (Math.abs(cruz(g.ux, g.uy, G[t].ux, G[t].uy)) < 1e-9) return { ok: false, motivo: _t('Las tres barras cortadas son paralelas: sus esfuerzos no se pueden obtener por separado.') };
      }
    }
    // no concurrentes
    const P = (i) => nodes[G[i].a], u = (i) => ({ x: G[i].ux, y: G[i].uy });
    const X = lineX(P(corte[0]), u(corte[0]), P(corte[1]), u(corte[1])) || lineX(P(corte[0]), u(corte[0]), P(corte[2]), u(corte[2]));
    const tam = Math.max(1, ...nodes.map((p) => Math.abs(p.x)), ...nodes.map((p) => Math.abs(p.y)));
    const enRecta = (i) => Math.abs(cruz(X.x - P(i).x, X.y - P(i).y, G[i].ux, G[i].uy)) < 1e-7 * tam;
    if (corte.every(enRecta)) {
      const nd = nodes.find((p) => Math.hypot(p.x - X.x, p.y - X.y) < 1e-7 * tam);
      return { ok: false, motivo: _t('Las rectas de las tres barras cortadas concurren en {0}: sus tres esfuerzos no se pueden obtener por separado.', nd ? 'el nudo ' + nd.n : _t('un mismo punto')) };
    }
    // independencia de las tres ecuaciones (ΣFx, ΣFy, ΣM respecto a un punto cualquiera)
    const O = nodes[0];
    const A = [corte.map((i) => G[i].ux), corte.map((i) => G[i].uy), corte.map((i) => cruz(P(i).x - O.x, P(i).y - O.y, G[i].ux, G[i].uy))];
    if (rango(A) < 3) return { ok: false, motivo: _t('Las tres ecuaciones de equilibrio de la parte no son independientes: el corte no permite obtener los tres esfuerzos.') };
    return { ok: true, partes, ladoDe };
  }

  // Parte más sencilla (criterio de la referencia): sin apoyos; si no, con menos cargas y
  // reacciones; a igualdad, la de menos nudos.
  function propuesta(T, partes, ladoDe) {
    const cnt = (s) => ({
      F: T.F.filter((f) => ladoDe(f.k) === s && Math.hypot(f.fx, f.fy) > 1e-12).length,
      R: T.R.filter((x) => ladoDe(x.k) === s).length
    });
    const c0 = cnt(0), c1 = cnt(1);
    if ((c0.R === 0) !== (c1.R === 0)) return c0.R === 0 ? 0 : 1;
    if (c0.F + c0.R !== c1.F + c1.R) return c0.F + c0.R < c1.F + c1.R ? 0 : 1;
    return partes[0].length <= partes[1].length ? 0 : 1;
  }

  // Análisis completo de un corte. e: estructura; r: cálculo; corte: índices de barra;
  // parte: índice de un nudo de la parte elegida (o null: la propuesta).
  function analizar(e, r, corte, parte) {
    const T = Nudos.modelo(e, r);
    const V = validar(T, corte);
    if (!V.ok) return { T, ok: false, faltan: V.faltan || 0, motivo: V.motivo };
    const { partes, ladoDe } = V;
    const prop = propuesta(T, partes, ladoDe);
    const lado = parte != null && parte >= 0 && parte < T.nodes.length ? ladoDe(parte) : prop;
    const N = T.nodes;
    // fuerzas exteriores de la parte: cargas y reacciones (con su valor del apartado 2)
    const ext = [];
    T.F.forEach((f) => { if (ladoDe(f.k) === lado && Math.hypot(f.fx, f.fy) > 1e-12) ext.push({ tipo: 'F', n: f.n, k: f.k, P: N[f.k], fx: f.fx, fy: f.fy }); });
    const reac = T.R.filter((x) => ladoDe(x.k) === lado);
    reac.forEach((x) => ext.push({ tipo: 'R', n: x.name, k: x.k, P: N[x.k], ux: x.ux, uy: x.uy, v: x.v, fx: x.v * x.ux, fy: x.v * x.uy }));
    // incógnitas: esfuerzo de cada barra cortada, saliendo de la parte (tracción), aplicado en su
    // extremo dentro de la parte
    const U = corte.map((i, q) => {
      const g = T.G[i], enA = ladoDe(g.a) === lado, k = enA ? g.a : g.b, kf = enA ? g.b : g.a;
      return { q, i, n: g.name, id: g.id, k, kf, P: N[k], Q: N[kf], ux: enA ? g.ux : -g.ux, uy: enA ? g.uy : -g.uy };
    });
    const tam = Math.max(1, ...N.map((p) => Math.abs(p.x)), ...N.map((p) => Math.abs(p.y)));
    // nulo: el mismo criterio que el motor y los nudos; solo para presentar (vx: sin redondear)
    const tolN = Nudos.umbralNulo(T.F), pres = (v) => (Math.abs(v) <= tolN ? 0 : v);
    // ecuación de proyección en un eje, con la incógnita u y las fuerzas conocidas fs
    const proyeccion = (u, otras, eje, fs) => {
      const pr = (x, y) => (eje === 'x' ? x : y);
      const terminos = [];
      fs.forEach((f) => {
        if (f.tipo === 'F') { const v = pr(f.fx, f.fy); if (Math.abs(v) > 1e-9 * Math.hypot(f.fx, f.fy)) terminos.push({ f, comp: eje, m: v }); } else {
          const un = pr(f.ux, f.uy);
          if (Math.abs(un) > 1e-9) terminos.push({ f, comp: eje, coef: un, m: un * f.v });
        }
      });
      const c = pr(u.ux, u.uy), suma = terminos.reduce((a, t) => a + t.m, 0), vx = -suma / c;
      return { u, tipo: 'P', eje, n: { x: pr(1, 0), y: pr(0, 1) }, O: null, nudoO: null, otras, terminos, ti: [{ comp: eje, coef: c }], c, suma, vx, v: pres(vx) };
    };
    const tramos = T.G.map((g) => [N[g.a], N[g.b]]);
    const momento = (O, f) => Bz.terminos(tramos, O, f.P, f.ux, f.uy);
    // un paso por incógnita: ΣM en la intersección de las otras dos (Ritter). Si las otras dos son
    // paralelas e inclinadas, su paso va al final, con ellas ya conocidas (paralelas, más abajo).
    const pasos = [];
    let pendiente = null;
    U.forEach((u) => {
      const o = U.filter((x) => x !== u);
      const O = lineX(o[0].P, { x: o[0].ux, y: o[0].uy }, o[1].P, { x: o[1].ux, y: o[1].uy });
      if (!O) {
        // las otras dos son paralelas: no aparecen en ΣFy si son horizontales ni en ΣFx si son verticales
        const eje = Math.abs(o[0].uy) < 1e-12 ? 'y' : Math.abs(o[0].ux) < 1e-12 ? 'x' : null;
        if (eje) pasos.push(proyeccion(u, o, eje, ext)); else pendiente = { u, o };
        return;
      }
      const nd = N.findIndex((p) => Math.hypot(p.x - O.x, p.y - O.y) < 1e-7 * tam);
      const terminos = [];
      ext.forEach((f) => {
        if (f.tipo === 'F') {
          Bz.terminos(tramos, O, f.P, f.fx, f.fy).forEach((t) => terminos.push(Object.assign({ f }, t)));
        } else {
          // reacción: por su dirección supuesta (aparece aunque valga 0: no se delata su valor)
          momento(O, f).forEach((t) => terminos.push({ f, comp: t.comp, P: t.P, de: t.de, d: t.d, coef: t.m, m: t.m * f.v }));
        }
      });
      // la incógnita
      const ti = momento(O, u).map((t) => ({ comp: t.comp, P: t.P, de: t.de, d: t.d, coef: t.m }));
      const c = ti.reduce((a, t) => a + t.coef, 0);
      const suma = terminos.reduce((a, t) => a + t.m, 0);
      const vx = -suma / c;
      // otras dos: pasan por O (brazo nulo)
      pasos.push({ u, tipo: 'M', O, nudoO: nd >= 0 ? nd : null, otras: o, terminos, ti, c, suma, vx, v: pres(vx) });
    });
    if (pendiente) {
      // las otras dos, ya calculadas por momentos, entran como fuerzas conocidas en ΣFx o ΣFy: la
      // de menos términos y, a igualdad, la que da más peso a la incógnita
      const { u, o } = pendiente;
      const otras = o.map((x) => { const v = pasos.find((p) => p.u === x).vx; return { tipo: 'U', n: x.n, k: x.k, P: x.P, ux: x.ux, uy: x.uy, v, fx: v * x.ux, fy: v * x.uy }; });
      const op = ['x', 'y'].map((eje) => proyeccion(u, o, eje, ext.concat(otras))).filter((p) => Math.abs(p.c) > 0.05);
      op.sort((a, b) => a.terminos.length - b.terminos.length || Math.abs(b.c) - Math.abs(a.c));
      pasos.push(Object.assign(op[0], { conocidas: o, amplif: 1 / Math.abs(cruz(u.ux, u.uy, o[0].ux, o[0].uy)) }));
    }
    const val = new Map(pasos.map((p) => [p.u.i, p.v]));     // para presentar
    const valx = new Map(pasos.map((p) => [p.u.i, p.vx]));   // sin redondear
    // comprobación con las ecuaciones que no se han usado: ΣFx, ΣFy y ΣM respecto a un nudo de la
    // parte que no haya sido punto de momentos (el más alejado de ellos, para que ningún término
    // se anule por estar en él)
    const sx = ext.reduce((a, f) => a + f.fx, 0) + U.reduce((a, u) => a + valx.get(u.i) * u.ux, 0);
    const sy = ext.reduce((a, f) => a + f.fy, 0) + U.reduce((a, u) => a + valx.get(u.i) * u.uy, 0);
    const parteM = partes[lado];
    const usados = pasos.filter((p) => p.tipo === 'M' && p.nudoO != null).map((p) => p.nudoO);
    const libres = parteM.filter((k) => !usados.includes(k));
    const dist = (k) => Math.min(Infinity, ...pasos.filter((p) => p.O).map((p) => Math.hypot(N[k].x - p.O.x, N[k].y - p.O.y)));
    const kM = (libres.length ? libres : parteM).reduce((a, k) => (dist(k) > dist(a) ? k : a), (libres.length ? libres : parteM)[0]);
    const OM = N[kM];
    const mom = (P, fx, fy) => (P.x - OM.x) * fy - (P.y - OM.y) * fx;
    const sm = ext.reduce((a, f) => a + mom(f.P, f.fx, f.fy), 0) + U.reduce((a, u) => a + mom(u.P, valx.get(u.i) * u.ux, valx.get(u.i) * u.uy), 0);
    const escala = Math.max(1, ...ext.map((f) => Math.hypot(f.fx, f.fy)), ...pasos.map((p) => Math.abs(p.vx)));
    const tolF = 1e-9 * escala, tolM = tolF * tam;
    // contraste (posterior y aparte): cálculo global
    const motor = U.map((u) => r.barras[u.i].N);
    const difMotor = Math.max(...U.map((u, q) => Math.abs(valx.get(u.i) - motor[q])));
    // sensibilidad del corte: con las tres barras casi concurrentes o casi paralelas, una
    // fuerza unidad produce esfuerzos muy grandes en las barras cortadas
    const amplif = Math.max(...pasos.map((p) => (p.amplif || Math.abs(1 / p.c)) * (p.tipo === 'M' ? tam : 1)));
    return {
      T, tramos, ok: true, partes, lado, propuesta: prop, ladoDe, ext, reac, U, pasos, val, valx,
      comprobacion: { sx, sy, sm, nudoM: kM, ok: Math.abs(sx) <= tolF && Math.abs(sy) <= tolF && Math.abs(sm) <= tolM },
      motor, okMotor: difMotor <= 1e-8 * escala, difMotor, sinApoyos: reac.length === 0,
      amplif, sensible: amplif > LIM_AMPLIF
    };
  }

  // ¿Hay algún corte válido de tres barras? Solo informa (aviso al estudiante); no cambia el
  // procedimiento. Se prueban las ternas de barras hasta encontrar la primera válida.
  function hayCorte(T) {
    const b = T.G.length;
    for (let i = 0; i < b; i += 1) for (let j = i + 1; j < b; j += 1) for (let k = j + 1; k < b; k += 1) {
      if (validar(T, [T.G[i].i, T.G[j].i, T.G[k].i]).ok) return true;
    }
    return false;
  }

  const Secciones = { analizar, validar, propuesta, lineX, rango, hayCorte };

  raiz.EA = raiz.EA || {};
  raiz.EA.Secciones = Secciones;
  if (typeof module !== 'undefined') module.exports = Secciones;
})(typeof window !== 'undefined' ? window : globalThis);
