/* =====================================================================
   Estructuras articuladas planas · Equilibrio por cuerpos (dos articulaciones interiores)
   Estructura compuesta de tres partes rígidas unidas en cadena por dos articulaciones
   interiores (como la cercha del examen de 2002). Sin dibujar nada:
     · identifica las partes por la conectividad de las barras (nudos de articulación y
       bloques del grafo), sin depender de letras, orientación ni orden de creación, y
       comprueba que cada parte es rígida (rango 2n − 3 de su matriz de equilibrio);
     · plantea ΣFx, ΣFy y ΣM de cada cuerpo con las reacciones exteriores y las fuerzas de
       enlace (Bx, By sobre el cuerpo central; −Bx, −By sobre el contiguo): nueve ecuaciones;
     · comprueba el rango del sistema y lo resuelve a plena precisión;
     · ordena una secuencia para resolverlo a mano (primero las fuerzas de enlace, después
       las reacciones de cada cuerpo) y calcula cada valor con las ecuaciones de su paso;
     · comprueba cada cuerpo, el conjunto (las fuerzas de enlace se anulan) y el motor.
   Convenio: x hacia la derecha, y hacia arriba, momentos antihorarios positivos;
   momento respecto a O: (x − xO)·Fy − (y − yO)·Fx.
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));

  const M = (raiz.EA && raiz.EA.Modelo) || require('../editor/modelo.js');
  const Bz = (raiz.EA && raiz.EA.Brazos) || require('./brazos.js');
  const Motor = (raiz.EA && raiz.EA.Motor) || require('../nucleo/motor.js');

  const EPS = 1e-9;

  // ---------------------------------------------------------------------
  // 1. Partes: bloques del grafo de barras (Tarjan) y nudos de articulación.
  function bloques(e) {
    const ids = e.nudos.map((n) => n.id);
    const ady = new Map(ids.map((id) => [id, []]));
    e.barras.forEach((b) => { ady.get(b.a).push(b); ady.get(b.b).push(b); });
    const disc = new Map(), low = new Map(), pila = [], out = [];
    let t = 0;
    const dfs = (u, barraPadre) => {
      disc.set(u, t); low.set(u, t); t += 1;
      ady.get(u).forEach((b) => {
        if (b === barraPadre) return;
        const v = b.a === u ? b.b : b.a;
        if (!disc.has(v)) {
          pila.push(b);
          dfs(v, b);
          low.set(u, Math.min(low.get(u), low.get(v)));
          if (low.get(v) >= disc.get(u)) {
            const blq = [];
            let x;
            do { x = pila.pop(); blq.push(x); } while (x !== b);
            out.push(blq);
          }
        } else if (disc.get(v) < disc.get(u)) {
          pila.push(b);
          low.set(u, Math.min(low.get(u), disc.get(v)));
        }
      });
    };
    ids.forEach((id) => { if (!disc.has(id)) dfs(id, null); });
    return out;
  }

  // ¿Es rígida la parte? Rango de la matriz de equilibrio de sus barras = 2n − 3.
  function rigida(e, ids, barras) {
    const lista = [...ids], k = new Map(lista.map((id, i) => [id, i]));
    const m = {
      nudos: lista.map((id) => { const n = M.nudo(e, id); return { x: n.x, y: n.y }; }),
      barras: barras.map((b) => ({ a: k.get(b.a), b: k.get(b.b) })),
      reacciones: []
    };
    return Motor.rango(Motor.matrizEquilibrio(m, true)) === 2 * lista.length - 3;
  }

  // Devuelve { ok, motivo } o { ok, partes: [extremo, central, extremo], rotulas: [id, id] }.
  function descomponer(e) {
    if (e.nudos.length < 3 || !e.barras.length) return { ok: false, motivo: _t('no hay subestructuras que separar') };
    const B = bloques(e);
    if (B.length !== 3) return { ok: false, motivo: (B.length === 1 ? _t('la estructura no se separa en tres subestructuras por dos articulaciones interiores (tiene {0} subestructura)', B.length) : _t('la estructura no se separa en tres subestructuras por dos articulaciones interiores (tiene {0} subestructuras)', B.length)) };
    const partes = B.map((bs) => {
      const ids = new Set();
      bs.forEach((b) => { ids.add(b.a); ids.add(b.b); });
      return { ids, barras: new Set(bs.map((b) => b.id)), lista: bs };
    });
    // nudos compartidos: deben ser dos, cada uno entre dos partes consecutivas
    const cuenta = new Map();
    partes.forEach((p) => p.ids.forEach((id) => cuenta.set(id, (cuenta.get(id) || 0) + 1)));
    const comp = [...cuenta].filter(([, c]) => c > 1);
    if (comp.length !== 2 || comp.some(([, c]) => c !== 2)) return { ok: false, motivo: _t('las subestructuras no forman una cadena unida por dos articulaciones') };
    const central = partes.find((p) => comp.every(([id]) => p.ids.has(id)));
    if (!central) return { ok: false, motivo: _t('ninguna subestructura contiene las dos articulaciones') };
    const ext = partes.filter((p) => p !== central);
    if (ext.some((p) => comp.filter(([id]) => p.ids.has(id)).length !== 1)) return { ok: false, motivo: _t('las subestructuras no forman una cadena') };
    for (const p of partes) if (!rigida(e, p.ids, p.lista)) return { ok: false, motivo: _t('alguna de las subestructuras no es rígida por sí sola') };
    const rot = comp.map(([id]) => id);
    if (e.apoyos.some((a) => rot.includes(a.nudo))) return { ok: false, motivo: _t('hay un apoyo en una articulación interior') };
    // orden de presentación (solo para nombrar): los extremos por la x de su centro
    const centro = (p) => { const ns = [...p.ids].map((id) => M.nudo(e, id)); return { x: ns.reduce((a, n) => a + n.x, 0) / ns.length, y: ns.reduce((a, n) => a + n.y, 0) / ns.length }; };
    ext.sort((a, b) => centro(a).x - centro(b).x || centro(a).y - centro(b).y);
    const horiz = Math.abs(centro(ext[0]).x - centro(ext[1]).x) > EPS;
    ext[0].rol = horiz ? 'izquierdo' : 'inferior';
    ext[1].rol = horiz ? 'derecho' : 'superior';
    central.rol = 'central';
    const hDe = (p) => rot.find((id) => p.ids.has(id));
    return { ok: true, partes: [ext[0], central, ext[1]], rotulas: [hDe(ext[0]), hDe(ext[1])] };
  }

  // ---------------------------------------------------------------------
  // Resolución de un sistema lineal pequeño (Gauss con pivote parcial). null si es singular.
  function resolverSistema(A, b) {
    const n = A.length, m = A[0].length;
    const F = A.map((f, i) => f.concat([b[i]]));
    const piv = [];
    let fila = 0;
    const esc = Math.max(1e-300, ...A.map((f) => Math.max(...f.map(Math.abs))));
    for (let c = 0; c < m && fila < n; c += 1) {
      let p = fila;
      for (let i = fila + 1; i < n; i += 1) if (Math.abs(F[i][c]) > Math.abs(F[p][c])) p = i;
      if (Math.abs(F[p][c]) <= EPS * esc) continue;
      [F[fila], F[p]] = [F[p], F[fila]];
      for (let i = 0; i < n; i += 1) {
        if (i === fila) continue;
        const f = F[i][c] / F[fila][c];
        if (f) for (let k = c; k <= m; k += 1) F[i][k] -= f * F[fila][k];
      }
      piv.push(c);
      fila += 1;
    }
    const rango = piv.length;
    if (rango < m) return { rango, x: null };
    const x = new Array(m).fill(0);
    piv.forEach((c, i) => { x[c] = F[i][m] / F[i][c]; });
    return { rango, x };
  }

  // ---------------------------------------------------------------------
  // 2 y 3. Procedimiento. D: datos del equilibrio (reacciones y cargas, como en equilibrio.js).
  // Devuelve null si la presentación no es aplicable (con el motivo en .motivo de la función).
  function procedimiento(e, r, D) {
    const dec = descomponer(e);
    if (!dec.ok) return { aplicable: false, motivo: dec.motivo };
    const nudoN = (id) => M.nudo(e, id);
    const idDe = new Map(e.nudos.map((n) => [n.nombre, n.id]));
    // incógnitas: reacciones exteriores y fuerzas de enlace (sobre el cuerpo central)
    const U = [];
    D.reac.forEach((u) => U.push({ tipo: 'R', j: u.j, nombre: u.nombre, ux: u.ux, uy: u.uy, eje: u.eje, P: u.P, nodo: idDe.get(u.nudo), nudo: u.nudo, reac: u }));
    dec.rotulas.forEach((id) => {
      const n = nudoN(id);
      U.push({ tipo: 'E', nombre: n.nombre + 'x', comp: 'x', ux: 1, uy: 0, eje: 'x', P: { x: n.x, y: n.y }, nodo: id, nudo: n.nombre });
      U.push({ tipo: 'E', nombre: n.nombre + 'y', comp: 'y', ux: 0, uy: 1, eje: 'y', P: { x: n.x, y: n.y }, nodo: id, nudo: n.nombre });
    });
    U.forEach((u, i) => { u.i = i; });
    const nU = U.length;
    // cuerpos: fuerzas de cada uno
    const central = dec.partes[1];
    const cuerpos = dec.partes.map((p, ib) => {
      const fz = [];   // { u (incógnita) | null, s (signo), fx, fy, P, carga }
      U.forEach((u) => {
        if (!p.ids.has(u.nodo)) return;
        if (u.tipo === 'R') fz.push({ u, s: 1 });
        else fz.push({ u, s: p === central ? 1 : -1 });
      });
      const cargas = [];
      D.cargas.forEach((f, ic) => {
        const id = idDe.get(f.nudo);
        if (!p.ids.has(id)) return;
        if (dec.rotulas.includes(id) && p !== central) return;   // la carga en una articulación va al cuerpo central
        if (Math.hypot(f.fx, f.fy) < 1e-12) return;
        cargas.push(ic);
        fz.push({ u: null, fx: f.fx, fy: f.fy, P: f.P, carga: f, ic });
      });
      // puntos de momentos: nudos del cuerpo con incógnitas aplicadas (apoyos y articulaciones),
      // primero los que reúnen más componentes desconocidas
      const pts = [];
      fz.forEach((f) => { if (f.u && !pts.some((q) => q.id === f.u.nodo)) pts.push({ id: f.u.nodo, P: f.u.P, nombre: f.u.nudo, n: 0, rot: dec.rotulas.indexOf(f.u.nodo) }); });
      pts.forEach((q) => { q.n = fz.filter((f) => f.u && f.u.nodo === q.id).length; });
      pts.sort((a, b) => b.n - a.n || (a.rot < 0) - (b.rot < 0) || (a.rot - b.rot) || a.P.x - b.P.x || a.P.y - b.P.y);
      return { ib, rol: p.rol, ids: p.ids, barras: p.barras, fz, cargas, pts, rotulas: dec.rotulas.filter((id) => p.ids.has(id)) };
    });
    const cargaEnRotula = D.cargas.filter((f) => dec.rotulas.includes(idDe.get(f.nudo)) && Math.hypot(f.fx, f.fy) >= 1e-12);
    // ecuaciones de un cuerpo
    const tramos = Bz.tramosDe(e);
    const ecuacion = (cb, tipo, O) => {
      const coef = new Array(nU).fill(0);
      let cte = 0;
      const terms = [];
      cb.fz.forEach((f) => {
        if (tipo === 'Fx' || tipo === 'Fy') {
          const c = tipo === 'Fx' ? 'x' : 'y';
          if (f.u) {
            const k = f.s * (c === 'x' ? f.u.ux : f.u.uy);
            if (Math.abs(k) < EPS) return;
            coef[f.u.i] += k;
            terms.push({ u: f.u, k, comp: c, s: f.s });
          } else {
            const v = c === 'x' ? f.fx : f.fy;
            if (Math.abs(v) < EPS * Math.max(1, Math.hypot(f.fx, f.fy))) return;
            cte += v;
            terms.push({ v, comp: c, f: f.carga });
          }
        } else {
          // criterio de brazos.js: entera por su distancia perpendicular, si está a la vista, o por componentes
          Bz.terminos(tramos, O.P, f.u ? f.u.P : f.P, f.u ? f.s * f.u.ux : f.fx, f.u ? f.s * f.u.uy : f.fy).forEach((t) => {
            if (f.u) {
              coef[f.u.i] += t.m;
              terms.push({ u: f.u, k: t.m, comp: t.comp, d: t.d, P: t.P, de: t.de, s: f.s });
            } else {
              cte += t.m;
              terms.push({ v: t.m, comp: t.comp, d: t.d, P: t.P, de: t.de, fv: t.comp === 'n' ? Math.hypot(f.fx, f.fy) : t.comp === 'x' ? f.fx : f.fy, f: f.carga });
            }
          });
        }
      });
      return { cb, tipo, O: O || null, coef, cte, terms };
    };
    // las nueve ecuaciones (ΣM en el primer punto de cada cuerpo): rango y solución completa
    const nueve = [];
    cuerpos.forEach((cb) => { nueve.push(ecuacion(cb, 'Fx'), ecuacion(cb, 'Fy'), ecuacion(cb, 'M', cb.pts[0] || { P: { x: 0, y: 0 }, nombre: '' })); });
    const sis = resolverSistema(nueve.map((q) => q.coef), nueve.map((q) => -q.cte));
    if (!sis.x) return { aplicable: false, motivo: _t('las {0} ecuaciones de los tres cuerpos no bastan para las {1} incógnitas (rango {2})', nueve.length, nU, sis.rango) };

    // secuencia para resolver a mano
    const pool = [];
    cuerpos.forEach((cb) => {
      pool.push(ecuacion(cb, 'Fx'), ecuacion(cb, 'Fy'));
      cb.pts.forEach((O) => pool.push(ecuacion(cb, 'M', O)));
    });
    const tolC = (q) => 1e-9 * Math.max(1, ...q.coef.map(Math.abs));
    const val = new Array(nU).fill(null);
    const quedan = (q) => q.coef.map((c, i) => (Math.abs(c) > tolC(q) && val[i] === null ? i : -1)).filter((i) => i >= 0);
    const usada = new Set();
    const pasos = [];
    const despejar = (q) => {
      const [i] = quedan(q);
      let s = q.cte;
      q.coef.forEach((c, k) => { if (k !== i && val[k] !== null) s += c * val[k]; });
      return { i, a: q.coef[i], b: s, v: -s / q.coef[i] };
    };
    const conocidasAntes = () => new Set(val.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0));
    const paso = (cb, qs, tipo) => {
      const antes = conocidasAntes();
      const res = [];
      if (tipo === 'sistema') {
        const inc = [...new Set(qs.flatMap(quedan))];
        const A = qs.map((q) => inc.map((i) => q.coef[i]));
        const b = qs.map((q) => { let s = q.cte; q.coef.forEach((c, k) => { if (val[k] !== null) s += c * val[k]; }); return -s; });
        const x = resolverSistema(A, b).x;
        inc.forEach((i, k) => { res.push({ i, v: x[k] }); });
        res.forEach((o) => { val[o.i] = o.v; });
      } else {
        qs.forEach((q) => { const d = despejar(q); q.despeje = d; res.push(d); val[d.i] = d.v; });
      }
      qs.forEach((q) => usada.add(q));
      pasos.push({ cuerpo: cb, ecs: qs, tipo, resueltas: res.map((o) => U[o.i]), conocidasAntes: antes, O: (qs.find((q) => q.tipo === 'M') || {}).O || null });
    };
    const orden = [cuerpos[1], cuerpos[0], cuerpos[2]];   // cuerpos: central, extremos
    const libres = () => pool.filter((q) => !usada.has(q));
    const unica = (q) => quedan(q).length === 1;
    let prev = null;
    for (let guarda = 0; guarda < 40 && val.some((v) => v === null); guarda += 1) {
      const L = libres();
      const enlaceSin = U.some((u) => u.tipo === 'E' && val[u.i] === null);
      if (enlaceSin) {
        // primero las fuerzas de enlace, una a una
        const da = (q) => unica(q) && U[quedan(q)[0]].tipo === 'E';
        const enOrden = (lst) => lst.sort((a, b) => orden.indexOf(a.cb) - orden.indexOf(b.cb) || a.cb.pts.indexOf(a.O) - b.cb.pts.indexOf(b.O));
        let q = null;
        if (prev) q = L.find((x) => x.cb === prev && x.tipo !== 'M' && da(x)) || L.find((x) => x.cb === prev && x.tipo === 'M' && da(x));
        if (!q) q = enOrden(L.filter((x) => x.tipo === 'M' && da(x)))[0] || enOrden(L.filter((x) => x.tipo !== 'M' && da(x)))[0];
        if (q) { paso(q.cb, [q], 'una'); prev = q.cb; continue; }
      }
      // reacciones de cada cuerpo (o lo que quede): el anterior si le faltan, si no el siguiente
      const faltan = (cb) => cb.fz.some((f) => f.u && val[f.u.i] === null);
      let cb = prev && faltan(prev) ? prev : orden.find(faltan) || null;
      if (!cb) break;
      const pend = [...new Set(cb.fz.filter((f) => f.u && val[f.u.i] === null).map((f) => f.u.i))];
      const fuerzas = L.filter((x) => x.cb === cb && x.tipo !== 'M' && unica(x));
      const cubren = new Set(fuerzas.map((x) => quedan(x)[0]));
      if (fuerzas.length && cubren.size === fuerzas.length && pend.every((i) => cubren.has(i))) { paso(cb, fuerzas, fuerzas.length > 1 ? 'grupo' : 'una'); prev = cb; continue; }
      const mom = L.find((x) => x.cb === cb && x.tipo === 'M' && unica(x));
      if (mom) { paso(cb, [mom], 'una'); prev = cb; continue; }
      if (fuerzas.length) { paso(cb, [fuerzas[0]], 'una'); prev = cb; continue; }
      const otra = L.find(unica);
      if (otra) { paso(otra.cb, [otra], 'una'); prev = otra.cb; continue; }
      // dos ecuaciones del mismo cuerpo con las mismas dos incógnitas
      let par = null;
      const dos = L.filter((x) => quedan(x).length === 2);
      for (let a = 0; a < dos.length && !par; a += 1) {
        for (let b = a + 1; b < dos.length && !par; b += 1) {
          const ia = quedan(dos[a]), ib = quedan(dos[b]);
          if (dos[a].cb !== dos[b].cb || ia[0] !== ib[0] || ia[1] !== ib[1]) continue;
          const det = dos[a].coef[ia[0]] * dos[b].coef[ia[1]] - dos[a].coef[ia[1]] * dos[b].coef[ia[0]];
          const m = Math.max(...[dos[a].coef[ia[0]], dos[a].coef[ia[1]], dos[b].coef[ia[0]], dos[b].coef[ia[1]]].map(Math.abs));
          if (Math.abs(det) > 1e-9 * m * m) par = [dos[a], dos[b]];
        }
      }
      if (par) { paso(par[0].cb, par, 'sistema'); prev = par[0].cb; continue; }
      // lo que quede: ecuaciones independientes resueltas juntas
      const resto = val.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
      const elegidas = [];
      L.forEach((x) => {
        if (elegidas.length >= resto.length) return;
        const prueba = elegidas.concat([x]);
        const rg = resolverSistema(prueba.map((y) => resto.map((i) => y.coef[i])), prueba.map(() => 0)).rango;
        if (rg === prueba.length) elegidas.push(x);
      });
      if (elegidas.length < resto.length) break;
      paso(null, elegidas, 'sistema');
      prev = null;
    }
    if (val.some((v) => v === null)) return { aplicable: false, motivo: _t('no se ha encontrado una secuencia de ecuaciones para todas las incógnitas') };

    // comprobaciones: cada cuerpo (ΣFx, ΣFy y ΣM en todos sus puntos), el conjunto y el motor
    const resid = (q) => q.cte + q.coef.reduce((a, c, i) => a + c * val[i], 0);
    const escF = Math.max(1, ...D.cargas.map((f) => Math.hypot(f.fx, f.fy)), ...val.map(Math.abs));
    const tam = Math.max(1, ...e.nudos.map((n) => Math.hypot(n.x, n.y)));
    const compCuerpos = cuerpos.map((cb) => {
      const qs = [ecuacion(cb, 'Fx'), ecuacion(cb, 'Fy'), ...cb.pts.map((O) => ecuacion(cb, 'M', O))];
      return { cb, ecs: qs.map((q) => ({ q, r: resid(q), ok: Math.abs(resid(q)) <= 1e-9 * escF * (q.tipo === 'M' ? tam : 1) })) };
    });
    // conjunto: las fuerzas de enlace aparecen con signos opuestos y se anulan
    const sumaEnlaces = U.filter((u) => u.tipo === 'E').map((u) => {
      let s = 0;
      cuerpos.forEach((cb) => cb.fz.forEach((f) => { if (f.u === u) s += f.s; }));
      return { u, s };
    });
    const difSistema = Math.max(...val.map((v, i) => Math.abs(v - sis.x[i])));
    const difMotor = Math.max(0, ...U.filter((u) => u.tipo === 'R').map((u) => Math.abs(val[u.i] - u.reac.valor)));
    // fuerza que las barras de cada parte extrema hacen sobre el nudo de articulación (con los
    // axiles del motor): debe ser la fuerza de enlace con su signo
    const enlaceBarras = dec.rotulas.map((id, k) => {
      const p = dec.partes[k === 0 ? 0 : 2];
      const n = nudoN(id);
      let fx = 0, fy = 0;
      e.barras.forEach((b, ib) => {
        if (!p.barras.has(b.id) || (b.a !== id && b.b !== id)) return;
        const o = nudoN(b.a === id ? b.b : b.a), L = Math.hypot(o.x - n.x, o.y - n.y);
        const N = r.barras[ib].N;
        fx += N * (o.x - n.x) / L; fy += N * (o.y - n.y) / L;
      });
      return { id, fx, fy };
    });
    const ux = U.filter((u) => u.tipo === 'E');
    const difBarras = Math.max(...enlaceBarras.map((q) => {
      const ex = ux.find((u) => u.nodo === q.id && u.comp === 'x'), ey = ux.find((u) => u.nodo === q.id && u.comp === 'y');
      return Math.max(Math.abs(q.fx - val[ex.i]), Math.abs(q.fy - val[ey.i]));
    }));
    U.forEach((u) => { u.valor = val[u.i]; });
    return {
      aplicable: true, metodo: 'cuerpos', dec, cuerpos, U, pasos, nueve, rangoSistema: sis.rango, solucion: sis.x,
      val, compCuerpos, sumaEnlaces, cargaEnRotula,
      difSistema, difMotor, difBarras, enlaceBarras, escala: escF
    };
  }

  const Cuerpos = { bloques, descomponer, rigida, resolverSistema, procedimiento };

  raiz.EA = raiz.EA || {};
  raiz.EA.Cuerpos = Cuerpos;
  if (typeof module !== 'undefined') module.exports = Cuerpos;
})(typeof window !== 'undefined' ? window : globalThis);
