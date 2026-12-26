/* =====================================================================
   Estructuras articuladas planas · Equilibrio global de la estructura
   Prepara, sin dibujar nada, el procedimiento con el que se obtienen las
   reacciones a partir de las tres ecuaciones del equilibrio global
   (ΣFx = 0, ΣFy = 0, ΣM = 0), como en la aplicación de diagramas:
     · cada reacción se supone en su sentido positivo (Rx →, Ry ↑; la de un
       apoyo móvil, en la dirección α del apoyo);
     · primero ΣM en el punto por el que pasan más incógnitas, después ΣFy y ΣFx
       (si una ecuación tiene más de una incógnita, se resuelven juntas);
     · por último, comprobación con ΣM en otro punto y sentido real de cada reacción.
   Los valores salen del motor (con toda su precisión); aquí solo se ordenan y
   se escriben. Con más de tres reacciones, la estructura se separa por sus
   rótulas (nudos donde se unen partes que solo están unidas en ese nudo), como
   en los pórticos triarticulados de la aplicación de diagramas: cada parte da
   una ecuación más (ΣM nulo en la rótula). Si ni así se pueden obtener, se dice
   y solo se comprueba el equilibrio.
   Convenio: x hacia la derecha, y hacia arriba, momentos antihorarios positivos.
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));
  const _dec = () => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.dec() : ',');

  const M = raiz.EA.Modelo || require('../editor/modelo.js');
  const Bz = raiz.EA.Brazos || require('./brazos.js');
  const Iso = raiz.EA.Isostatismo || require('./isostatismo.js');

  const EPS = 1e-9;
  const GRAD = 180 / Math.PI;

  // Ángulo agudo con la horizontal de la dirección (ux, uy), en grados.
  const agudo = (ux, uy) => Math.atan2(Math.abs(uy), Math.abs(ux)) * GRAD;
  // Factor «·cos θ» o «·sen θ» de una reacción (nada si es horizontal o vertical).
  const trigo = (u, comp) => {
    if (u.eje || Math.abs(u.ux) < EPS || Math.abs(u.uy) < EPS) return '';
    return `·${comp === 'x' ? _t('cos') : _t('sen')} ${fmtAng(agudo(u.ux, u.uy))}`;
  };

  // Datos de partida: reacciones (incógnitas) y cargas, con nombres y posiciones.
  function datos(e, r) {
    const mod = Iso.aModeloCalculo(e);
    const reac = mod.reacciones.map((x, j) => ({
      j, nombre: x.nombre, apoyo: x.apoyo, eje: x.eje || null, ux: x.ux, uy: x.uy,
      P: mod.nudos[x.k], nudo: e.nudos[x.k].nombre, valor: r.reacciones[j].valor
    }));
    const cargas = e.cargas.map((c, i) => {
      const k = mod.cargas[i];
      return { nombre: M.nombreCarga(e, c), P: mod.nudos[k.k], nudo: e.nudos[k.k].nombre, fx: k.fx, fy: k.fy, valor: c.P, angulo: c.angulo };
    });
    return { reac, cargas, nudos: e.nudos, tramos: Bz.tramosDe(e) };
  }

  // Términos de una ecuación. Cada término: { signo: +1 | −1, simb, num, inc (reacción o null) }.
  //   simb: texto con las reacciones como incógnitas; num: con los valores ya calculados.
  function terminosF(D, comp) {
    const T = [];
    D.reac.forEach((u) => {
      const c = comp === 'x' ? u.ux : u.uy;
      if (Math.abs(c) < EPS) return;
      T.push({ signo: Math.sign(c), simb: `{${u.nombre}}${trigo(u, comp)}`, inc: u, coef: c, comp });
    });
    D.cargas.forEach((f) => {
      const v = comp === 'x' ? f.fx : f.fy;
      if (Math.abs(v) < EPS * Math.max(1, f.valor)) return;
      T.push({ signo: Math.sign(v), simb: fmt(Math.abs(v)), inc: null, valor: v, comp, carga: f });
    });
    return T;
  }

  // Momento respecto a O (antihorario +), con el criterio docente de brazos.js: la fuerza entera si
  // su distancia perpendicular está a la vista; si no, por componentes x e y. Cada término lleva
  // comp ('x', 'y' o 'n': entera), P y d para que el esquema dibuje y acote lo mismo que se escribe
  // (docs/criterios.md; pruebas/proyecciones.test.js).
  function terminosM(D, O) {
    const T = [];
    D.reac.forEach((u) => {
      Bz.terminos(D.tramos, O, u.P, u.ux, u.uy).forEach((t) => {
        T.push({ signo: Math.sign(t.m), simb: `{${u.nombre}}${t.comp === 'n' ? '' : trigo(u, t.comp)}·${fmt(Math.abs(t.d))}`, inc: u, coef: t.m, comp: t.comp, P: t.P, de: t.de, d: t.d });
      });
    });
    D.cargas.forEach((f) => {
      Bz.terminos(D.tramos, O, f.P, f.fx, f.fy).forEach((t) => {
        const v = t.comp === 'n' ? Math.hypot(f.fx, f.fy) : t.comp === 'x' ? f.fx : f.fy;
        T.push({ signo: Math.sign(t.m), simb: `${fmt(Math.abs(v))}·${fmt(Math.abs(t.d))}`, inc: null, valor: t.m, comp: t.comp, P: t.P, de: t.de, d: t.d, carga: f });
      });
    });
    return T;
  }

  // dos decimales, la mitad hacia fuera y sin «−0,00» (el mismo criterio que EA.Svg.num)
  const fmt = (v) => {
    const x = Math.abs(v) * 100, a = Math.round(x + x * 1e-12) / 100;
    return (a && v < 0 ? '−' : '') + a.toFixed(2).replace('.', _dec());
  };
  const fmtAng = (a) => String(Math.round(a * 100) / 100).replace('.', _dec()) + '°';

  // Una ecuación lista para escribir: lado izquierdo, términos y suma numérica.
  function ecuacion(lhs, T, conocidas) {
    const incs = [...new Set(T.filter((t) => t.inc && !conocidas.has(t.inc.j)).map((t) => t.inc))];
    let suma = 0;
    T.forEach((t) => { suma += t.inc ? t.coef * t.inc.valor : t.valor; });
    return { lhs, terminos: T, incognitas: incs, suma };
  }

  // Procedimiento completo. r: resultado de Calculo.calcular (válido).
  function procedimiento(e, r) {
    const D = datos(e, r);
    const n = D.reac.length;
    const sinCargas = !D.cargas.length;
    if (r.metodoReacciones !== 'global') {
      // más de tres reacciones: se separa la estructura por sus rótulas (como en los pórticos
      // triarticulados de la aplicación de diagramas)
      // tres partes rígidas unidas en cadena por dos articulaciones interiores: equilibrio de
      // cada cuerpo con las fuerzas de enlace (js/didactica/cuerpos.js)
      const Cu = raiz.EA.Cuerpos || require('./cuerpos.js');
      const pc = Cu.procedimiento(e, r, D);
      if (pc.aplicable) {
        // los valores de las reacciones son los deducidos en los pasos (el motor solo se contrasta)
        const reac = D.reac.map((u) => Object.assign({}, u, { valor: pc.U.find((x) => x.tipo === 'R' && x.j === u.j).valor }));
        const D2 = Object.assign({}, D, { reac });
        return { metodo: 'cuerpos', r: n, datos: D2, sinCargas, cuerpos: pc, reacciones: reac, O: null };
      }
      const pr = procedimientoRotulas(e, r, D);
      if (pr) {
        if (rotulas(e).length >= 2) pr.notaCuerpos = pc.motivo;
        return pr;
      }
      // sin rótulas que basten: no se plantea el procedimiento
      const O = D.reac.length ? D.reac[0].P : { x: 0, y: 0 };
      const Onom = D.reac.length ? D.reac[0].nudo : '';
      const todas = new Set(D.reac.map((u) => u.j));
      return {
        metodo: 'conjunto', r: n, datos: D, sinCargas,
        comprobacion: [
          ecuacion('ΣF<sub>x</sub>', terminosF(D, 'x'), todas),
          ecuacion('ΣF<sub>y</sub>', terminosF(D, 'y'), todas),
          ecuacion(`ΣM<sub>${Onom}</sub>`, terminosM(D, O), todas)
        ],
        O: { P: O, nombre: Onom },
        reacciones: D.reac
      };
    }
    const conocidas = new Set();
    const pasos = [];
    // 1. ΣM en el nudo de apoyo por el que pasan más incógnitas (queda una sola)
    const candidatos = [];
    D.reac.forEach((u) => { if (!candidatos.some((c) => c.nombre === u.nudo)) candidatos.push({ P: u.P, nombre: u.nudo }); });
    let elegido = null;
    candidatos.forEach((c) => {
      const T = terminosM(D, c.P);
      const incs = new Set(T.filter((t) => t.inc).map((t) => t.inc.j));
      if (incs.size === 1 && (!elegido || elegido.pasan < n - 1)) elegido = { ...c, T, pasan: n - incs.size };
    });
    // cada paso guarda las reacciones ya conocidas antes de él (para su croquis) y, si es de
    // momentos, el punto O
    const resolver = (eq, titulo, nota, O) => {
      const antes = new Set(conocidas);
      const nuevas = eq.incognitas;
      nuevas.forEach((u) => conocidas.add(u.j));
      pasos.push({ titulo, nota, ec: eq, resueltas: nuevas, conocidasAntes: antes, O: O || null });
    };
    if (elegido) {
      resolver(ecuacion(`ΣM<sub>${elegido.nombre}</sub>`, elegido.T, conocidas), `ΣM<sub>${elegido.nombre}</sub> = 0`,
        _t('En {0} se cortan las líneas de acción de las demás reacciones: no generan momento y queda una sola incógnita. Antihorario positivo.', elegido.nombre),
        { P: elegido.P, nombre: elegido.nombre });
    }
    // 2. ΣFy y ΣFx: cada una cuando le queda una sola incógnita
    const pendientes = [['y', 'ΣF<sub>y</sub>'], ['x', 'ΣF<sub>x</sub>']];
    let avance = true;
    while (pendientes.length && avance) {
      avance = false;
      for (let i = 0; i < pendientes.length; i += 1) {
        const [comp, lhs] = pendientes[i];
        const eq = ecuacion(lhs, terminosF(D, comp), conocidas);
        if (eq.incognitas.length <= 1) {
          resolver(eq, `${lhs} = 0`, comp === 'y' ? _t('Suma de fuerzas verticales (↑ positivo).') : _t('Suma de fuerzas horizontales (→ positivo).'));
          pendientes.splice(i, 1);
          avance = true;
          break;
        }
      }
    }
    // 3. lo que quede (ninguna ecuación con una sola incógnita): se resuelven juntas
    let juntas = null;
    if (conocidas.size < n) {
      const O = candidatos[0];
      const eqs = [];
      if (!elegido) eqs.push(ecuacion(`ΣM<sub>${O.nombre}</sub>`, terminosM(D, O.P), conocidas));
      pendientes.forEach(([comp, lhs]) => eqs.push(ecuacion(lhs, terminosF(D, comp), conocidas)));
      const resto = D.reac.filter((u) => !conocidas.has(u.j));
      const antes = new Set(conocidas);
      resto.forEach((u) => conocidas.add(u.j));
      juntas = { ecuaciones: eqs, resueltas: resto, conocidasAntes: antes, O: elegido ? null : { P: O.P, nombre: O.nombre } };
    }
    // 4. comprobación: ΣM en otro nudo con todas las reacciones ya calculadas
    const otro = e.nudos.find((nn) => (!elegido || nn.nombre !== elegido.nombre) && D.reac.every((u) => u.nudo !== nn.nombre)) ||
      e.nudos.find((nn) => !elegido || nn.nombre !== elegido.nombre) || e.nudos[0];
    const comprobacion = ecuacion(`ΣM<sub>${otro.nombre}</sub>`, terminosM(D, otro), new Set(D.reac.map((u) => u.j)));
    return {
      metodo: 'global', r: n, datos: D, sinCargas, pasos, juntas,
      O: elegido ? { P: elegido.P, nombre: elegido.nombre } : null,
      comprobacion, puntoComprobacion: otro.nombre, Ocomprobacion: { P: { x: otro.x, y: otro.y }, nombre: otro.nombre },
      reacciones: D.reac
    };
  }

  // ---------------------------------------------------------------------
  // Rótulas: nudos por los que la estructura se separa en partes que solo están unidas en ese
  // nudo (puntos de articulación del grafo de barras). Cada parte es un sólido libre que la
  // otra solo empuja con una fuerza que pasa por la rótula: el momento en la rótula de las
  // fuerzas que actúan sobre una parte es nulo. Con k partes, k − 1 ecuaciones más.
  function rotulas(e) {
    const ady = new Map(e.nudos.map((n) => [n.id, []]));
    e.barras.forEach((b) => { ady.get(b.a).push(b); ady.get(b.b).push(b); });
    const out = [];
    e.nudos.forEach((C) => {
      if (ady.get(C.id).length < 2) return;
      const comp = new Map();
      let nc = 0;
      ady.get(C.id).forEach((b0) => {
        const ini = b0.a === C.id ? b0.b : b0.a;
        if (comp.has(ini)) return;
        const pila = [ini];
        comp.set(ini, nc);
        while (pila.length) {
          const k = pila.pop();
          ady.get(k).forEach((b) => {
            const o = b.a === k ? b.b : b.a;
            if (o !== C.id && !comp.has(o)) { comp.set(o, nc); pila.push(o); }
          });
        }
        nc += 1;
      });
      if (nc < 2) return;
      const trozos = [];
      for (let i = 0; i < nc; i += 1) {
        const ids = new Set([C.id, ...[...comp].filter(([, c]) => c === i).map(([id]) => id)]);
        const barras = new Set(e.barras.filter((b) => ids.has(b.a) && ids.has(b.b)).map((b) => b.id));
        trozos.push({ ids, barras, nombres: e.nudos.filter((n) => ids.has(n.id)).map((n) => n.nombre) });
      }
      out.push({ C, trozos });
    });
    return out;
  }

  // Fila de coeficientes de una ecuación (en las incógnitas, por su índice j).
  const fila = (eq, n) => { const v = new Array(n).fill(0); eq.terminos.forEach((t) => { if (t.inc) v[t.inc.j] += t.coef; }); return v; };
  // Rango de un conjunto de filas (eliminación gaussiana con pivote).
  function rango(F, tol) {
    const A = F.map((x) => x.slice());
    let rg = 0;
    const nc = A.length ? A[0].length : 0;
    for (let c = 0; c < nc && rg < A.length; c += 1) {
      let p = rg;
      for (let i = rg + 1; i < A.length; i += 1) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
      if (Math.abs(A[p][c]) <= tol) continue;
      [A[rg], A[p]] = [A[p], A[rg]];
      for (let i = 0; i < A.length; i += 1) {
        if (i === rg) continue;
        const f = A[i][c] / A[rg][c];
        for (let k = c; k < nc; k += 1) A[i][k] -= f * A[rg][k];
      }
      rg += 1;
    }
    return rg;
  }

  function procedimientoRotulas(e, r, D) {
    const n = D.reac.length;
    const R = rotulas(e);
    if (!R.length) return null;
    const escala = Math.max(1, ...e.nudos.map((k) => Math.hypot(k.x, k.y)));
    const tol = 1e-9 * escala;
    const pool = [];
    // ecuaciones de las rótulas: ΣM en C de las fuerzas de cada parte
    R.forEach(({ C, trozos }) => {
      trozos.forEach((T) => {
        const Dt = {
          tramos: D.tramos,
          reac: D.reac.filter((u) => T.nombres.includes(u.nudo)),
          cargas: D.cargas.filter((f) => T.nombres.includes(f.nudo) && f.nudo !== C.nombre)
        };
        if (!Dt.reac.some((u) => u.nudo !== C.nombre)) return;
        const xs = e.nudos.filter((k) => T.ids.has(k.id)).map((k) => k.x);
        const lado = xs.every((x) => x <= C.x + 1e-9) ? 'izq' : xs.every((x) => x >= C.x - 1e-9) ? 'der' : '';
        const parte = T.nombres.join('');
        const sup = lado || parte;
        const eq = ecuacion(`ΣM<sub>${C.nombre}</sub><sup>${sup}</sup>`, terminosM(Dt, C), new Set());
        pool.push({
          tipo: 'rotula', eq, C, T, lado, parte,
          cargaEnC: D.cargas.some((f) => f.nudo === C.nombre && T.nombres.includes(f.nudo)),
          titulo: _t('Rótula en {0}: ΣM<sub>{1}</sub> = 0 con las fuerzas de {2}', C.nombre, C.nombre, lado ? (lado === 'izq' ? _t('la subestructura de la izquierda ({0})', parte) : _t('la subestructura de la derecha ({0})', parte)) : _t('la subestructura {0}', parte))
        });
      });
    });
    if (!pool.length) return null;
    // equilibrio global: ΣM en los apoyos y en las rótulas, ΣFy y ΣFx
    const puntos = [];
    D.reac.forEach((u) => { if (!puntos.some((c) => c.nombre === u.nudo)) puntos.push({ P: u.P, nombre: u.nudo }); });
    R.forEach(({ C }) => { if (!puntos.some((c) => c.nombre === C.nombre)) puntos.push({ P: { x: C.x, y: C.y }, nombre: C.nombre }); });
    puntos.forEach((c) => pool.push({ tipo: 'M', eq: ecuacion(`ΣM<sub>${c.nombre}</sub>`, terminosM(D, c.P), new Set()), O: c, titulo: _t('ΣM<sub>{0}</sub> = 0 (toda la estructura)', c.nombre) }));
    pool.push({ tipo: 'Fy', eq: ecuacion('ΣF<sub>y</sub>', terminosF(D, 'y'), new Set()), titulo: 'ΣF<sub>y</sub> = 0' });
    pool.push({ tipo: 'Fx', eq: ecuacion('ΣF<sub>x</sub>', terminosF(D, 'x'), new Set()), titulo: 'ΣF<sub>x</sub> = 0' });
    pool.forEach((q) => { q.fila = fila(q.eq, n); });
    // ¿bastan estas ecuaciones para todas las reacciones?
    if (rango(pool.map((q) => q.fila), 1e-9) < n) return null;

    const conocidas = new Set();
    const pasos = [];
    const quedan = (q) => q.fila.map((c, j) => (Math.abs(c) > tol && !conocidas.has(j) ? j : -1)).filter((j) => j >= 0);
    const usadas = new Set();
    let globalM = 0;
    const paso = (q, nota, resueltas) => {
      const antes = new Set(conocidas);
      resueltas.forEach((u) => conocidas.add(u.j));
      usadas.add(q);
      if (q.tipo === 'M') globalM += 1;
      const eq = ecuacion(q.eq.lhs, q.eq.terminos, antes);
      pasos.push({
        titulo: q.titulo, nota, ec: eq, resueltas, conocidasAntes: antes,
        O: q.tipo === 'rotula' ? { P: { x: q.C.x, y: q.C.y }, nombre: q.C.nombre } : q.O || null,
        trozo: q.tipo === 'rotula' ? { ids: q.T.ids, rotula: q.C.nombre } : null
      });
    };
    const nombres = (js) => js.map((j) => D.reac[j].nombre.replace(/^R(.+?)([xy]?)$/, (m0, a, b) => `R<sub>${a}${b}</sub>`)).join(_t(' y '));
    const notaDe = (q, js) => {
      if (q.tipo === 'rotula') {
        return _t('En una rótula no se transmite momento: la otra subestructura solo empuja a esta con una fuerza que pasa por {0}, así que el momento en {1} de las fuerzas que actúan sobre la subestructura {2} es nulo.', q.C.nombre, q.C.nombre, q.parte) +
          (q.cargaEnC ? _t(' La carga aplicada en {0} pasa por la rótula y no genera momento.', q.C.nombre) : '') + _t(' Antihorario positivo.');
      }
      if (q.tipo === 'M') return _t('Con todas las fuerzas de la estructura. Las reacciones que pasan por {0} no generan momento. Antihorario positivo.', q.O.nombre);
      return q.tipo === 'Fy' ? _t('Suma de fuerzas verticales de toda la estructura (↑ positivo).') : _t('Suma de fuerzas horizontales de toda la estructura (→ positivo).');
    };
    // orden: rótulas, ΣM global (una vez), ΣFy, ΣFx y, después, otros ΣM globales
    // (cada rótula de k partes da k − 1 ecuaciones independientes de las globales)
    const usosC = (q) => pasos.filter((s) => s.trozo && s.trozo.rotula === q.C.nombre).length;
    const maxC = (q) => R.find((x) => x.C.nombre === q.C.nombre).trozos.length - 1;
    const orden = (q) => (q.tipo === 'rotula' ? (usosC(q) < maxC(q) ? 0 : 5) : q.tipo === 'M' ? (globalM ? 4 : 1) : q.tipo === 'Fy' ? 2 : 3);
    let guard = 0;
    while (conocidas.size < n && guard++ < 50) {
      const libres = pool.filter((q) => !usadas.has(q));
      // una ecuación con una sola incógnita
      const una = libres.filter((q) => quedan(q).length === 1).sort((a, b) => orden(a) - orden(b))[0];
      if (una) {
        const js = quedan(una);
        paso(una, notaDe(una, js), js.map((j) => D.reac[j]));
        continue;
      }
      // dos ecuaciones con las mismas dos incógnitas (sistema de dos ecuaciones)
      let par = null;
      const dos = libres.filter((q) => quedan(q).length === 2).sort((a, b) => orden(a) - orden(b));
      for (let i = 0; i < dos.length && !par; i += 1) {
        for (let k = i + 1; k < dos.length && !par; k += 1) {
          const a = quedan(dos[i]), b = quedan(dos[k]);
          if (a[0] !== b[0] || a[1] !== b[1]) continue;
          const det = dos[i].fila[a[0]] * dos[k].fila[a[1]] - dos[i].fila[a[1]] * dos[k].fila[a[0]];
          const m = Math.max(...[dos[i].fila[a[0]], dos[i].fila[a[1]], dos[k].fila[a[0]], dos[k].fila[a[1]]].map(Math.abs));
          if (Math.abs(det) > 1e-9 * m * m) par = [dos[i], dos[k], a];
        }
      }
      if (par) {
        const [q1, q2, js] = par;
        // primero la ecuación de toda la estructura, después la de la rótula
        const [p1, p2] = q2.tipo !== 'rotula' && q1.tipo === 'rotula' ? [q2, q1] : [q1, q2];
        paso(p1, notaDe(p1, js) + _t(' Quedan dos incógnitas, {0}: se resuelve junto con la ecuación siguiente.', nombres(js)), []);
        paso(p2, notaDe(p2, js) + _t(' Con la ecuación anterior forma un sistema de dos ecuaciones con las dos incógnitas {0}.', nombres(js)), js.map((j) => D.reac[j]));
        continue;
      }
      break;
    }
    let juntas = null;
    if (conocidas.size < n) {
      // lo que quede: ecuaciones independientes, resueltas juntas
      const resto = D.reac.filter((u) => !conocidas.has(u.j));
      const elegidas = [];
      const filas = [];
      pool.filter((q) => !usadas.has(q)).sort((a, b) => orden(a) - orden(b)).forEach((q) => {
        if (elegidas.length >= resto.length) return;
        const f = resto.map((u) => q.fila[u.j]);
        if (rango([...filas, f], 1e-9) > filas.length) { filas.push(f); elegidas.push(q); }
      });
      const antes = new Set(conocidas);
      resto.forEach((u) => conocidas.add(u.j));
      const qO = elegidas.find((q) => q.tipo === 'M' || q.tipo === 'rotula');
      juntas = {
        ecuaciones: elegidas.map((q) => ecuacion(q.eq.lhs, q.eq.terminos, antes)), resueltas: resto, conocidasAntes: antes,
        O: qO ? (qO.tipo === 'rotula' ? { P: { x: qO.C.x, y: qO.C.y }, nombre: qO.C.nombre } : qO.O) : null
      };
    }
    // comprobación: ΣM de toda la estructura en un nudo que no se haya usado
    const usadosO = new Set(pasos.map((s) => s.O && s.O.nombre).filter(Boolean));
    const otro = e.nudos.find((k) => !usadosO.has(k.nombre) && D.reac.every((u) => u.nudo !== k.nombre)) || e.nudos.find((k) => !usadosO.has(k.nombre)) || e.nudos[0];
    const comprobacion = ecuacion(`ΣM<sub>${otro.nombre}</sub>`, terminosM(D, otro), new Set(D.reac.map((u) => u.j)));
    const usadasR = [...new Set(pasos.filter((s) => s.trozo).map((s) => s.trozo.rotula))];
    const partes = R.filter((x) => usadasR.includes(x.C.nombre)).map((x) => ({ rotula: x.C.nombre, partes: x.trozos.map((T) => T.nombres.join('')) }));
    return {
      metodo: 'rotulas', r: n, datos: D, sinCargas: !D.cargas.length, pasos, juntas, rotulas: partes,
      O: pasos.length ? pasos[0].O : null,
      comprobacion, puntoComprobacion: otro.nombre, Ocomprobacion: { P: { x: otro.x, y: otro.y }, nombre: otro.nombre },
      reacciones: D.reac
    };
  }

  // Sentido real de una reacción calculada (para el texto final y el dibujo).
  function sentidoReal(u, tol) {
    const v = u.valor;
    if (Math.abs(v) <= (tol || 0)) return 'nula';
    const fx = v * u.ux, fy = v * u.uy;
    if (u.eje === 'x') return fx > 0 ? _t('hacia la derecha →') : _t('hacia la izquierda ←');
    if (u.eje === 'y') return fy > 0 ? _t('hacia arriba ↑') : _t('hacia abajo ↓');
    const T = 1e-9;
    if (Math.abs(u.ux) < T) return fy > 0 ? _t('hacia arriba ↑') : _t('hacia abajo ↓');
    if (Math.abs(u.uy) < T) return fx > 0 ? _t('hacia la derecha →') : _t('hacia la izquierda ←');
    return v > 0 ? _t('en el sentido supuesto') : _t('en sentido contrario al supuesto');
  }

  const Equilibrio = { procedimiento, sentidoReal, terminosF, terminosM, agudo, rotulas };

  raiz.EA = raiz.EA || {};
  raiz.EA.Equilibrio = Equilibrio;
  if (typeof module !== 'undefined') module.exports = Equilibrio;
})(typeof window !== 'undefined' ? window : globalThis);
