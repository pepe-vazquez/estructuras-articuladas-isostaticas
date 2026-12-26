/* =====================================================================
   Estructuras articuladas planas · Brazo de una fuerza respecto a un punto
   CRITERIO DOCENTE (no cambiar; docs/criterios.md): el momento de una fuerza se escribe por el
   camino más fácil para quien lo hace a mano.
     · Fuerza horizontal o vertical: su distancia vertical u horizontal al punto, en las cotas.
     · Fuerza inclinada con la distancia perpendicular a la vista: su línea de acción pasa por un
       nudo unido al punto de momentos por barras en línea recta, y es perpendicular a ellas.
       Entonces, la fuerza entera por esa distancia, medida sobre las barras.
     · Cualquier otra fuerza inclinada: se proyecta en x e y, y cada componente va por su
       distancia horizontal o vertical al punto.
   Esta es la única regla: la usan las reacciones, el equilibrio por cuerpos y las secciones.
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));

  // Perpendicularidad: 0,01°, para admitir ángulos escritos con dos decimales (53,13°). Paso de la
  // línea de acción por el nudo: 0,001°. El momento se calcula siempre exacto.
  const TOL_PERP = 0.01 * Math.PI / 180, TOL_PASO = 0.001 * Math.PI / 180;
  const EPS = 1e-7;

  const inclinada = (fx, fy) => { const F = Math.hypot(fx, fy); return Math.abs(fx) > 1e-9 * F && Math.abs(fy) > 1e-9 * F; };

  // ¿El segmento de O a P va entero por barras? tramos: [[A, B], …] con los extremos de cada barra.
  function porBarras(tramos, O, P) {
    const dx = P.x - O.x, dy = P.y - O.y, L = Math.hypot(dx, dy);
    if (L < EPS) return false;
    const pos = (Q) => {   // posición sobre OP (0 en O, 1 en P); null si no está en su recta
      const x = Q.x - O.x, y = Q.y - O.y;
      return Math.abs(x * dy - y * dx) / L > EPS * Math.max(1, L) ? null : (x * dx + y * dy) / (L * L);
    };
    const t = tramos.map(([A, B]) => [pos(A), pos(B)]).filter(([a, b]) => a !== null && b !== null)
      .map(([a, b]) => [Math.min(a, b), Math.max(a, b)]).sort((a, b) => a[0] - b[0]);
    // O y P tienen que ser nudos: extremos de alguna de esas barras
    if (![0, 1].every((v) => t.some(([a, b]) => Math.abs(a - v) < EPS || Math.abs(b - v) < EPS))) return false;
    let hasta = 0;
    t.forEach(([a, b]) => { if (a <= hasta + EPS) hasta = Math.max(hasta, b); });
    return hasta >= 1 - EPS;
  }

  // Pie de la perpendicular fácil de O a la fuerza (fx, fy) aplicada en P: el nudo, o null.
  function pie(tramos, O, P, fx, fy) {
    if (!inclinada(fx, fy)) return null;
    const F = Math.hypot(fx, fy);
    const vale = (Q) => {
      const dx = Q.x - O.x, dy = Q.y - O.y, L = Math.hypot(dx, dy), ax = Q.x - P.x, ay = Q.y - P.y;
      return L > EPS && Math.abs(dx * fx + dy * fy) <= TOL_PERP * L * F &&
        Math.abs(ax * fy - ay * fx) <= F * Math.max(EPS, TOL_PASO * Math.hypot(ax, ay)) && porBarras(tramos, O, Q);
    };
    return vale(P) ? P : tramos.flat().find(vale) || null;
  }

  // Momento respecto a O (antihorario +) de la fuerza (fx, fy) en P, como se escribe a mano:
  //   [{ comp: 'n', P, d, m }]        la fuerza entera por su distancia perpendicular d (P: el pie);
  //   [{ comp: 'y' | 'x', P, d, m }]  cada componente por su brazo (con signo).
  function terminos(tramos, O, P, fx, fy) {
    const F = Math.hypot(fx, fy), N = pie(tramos, O, P, fx, fy);
    if (N) return [{ comp: 'n', P: N, de: P, d: Math.hypot(N.x - O.x, N.y - O.y), m: (P.x - O.x) * fy - (P.y - O.y) * fx }];
    const out = [];
    [['y', fy, P.x - O.x], ['x', fx, -(P.y - O.y)]].forEach(([comp, f, d]) => {
      if (Math.abs(f) < 1e-9 * Math.max(1, F) || Math.abs(d) < 1e-9) return;
      out.push({ comp, P, d, m: f * d });
    });
    return out;
  }

  // Frase que justifica un brazo directo (t, término 'n'): de dónde sale la distancia. fuerza:
  // nombre (HTML); nombreO y nombreP: nombres de los nudos que une; num: formato de los números.
  function explica(t, fuerza, O, nombreO, nombreP, num) {
    const a = num(Math.abs(t.P.x - O.x)), b = num(Math.abs(t.P.y - O.y)), recta = nombreO + nombreP;
    return Math.hypot(t.P.x - t.de.x, t.P.y - t.de.y) < EPS
      ? _t('{0} es perpendicular a la recta {1}: no hace falta proyectarla. Su brazo es la distancia {1} = √({2}² + {3}²) = {4} m.', fuerza, recta, a, b, num(t.d))
      : _t('La línea de acción de {0} pasa por {5} y es perpendicular a la recta {1}: no hace falta proyectarla. Su brazo es la distancia {1} = √({2}² + {3}²) = {4} m.', fuerza, recta, a, b, num(t.d), nombreP);
  }

  const tramosDe = (e) => { const m = new Map(e.nudos.map((n) => [n.id, n])); return e.barras.map((b) => [m.get(b.a), m.get(b.b)]); };

  const Brazos = { pie, porBarras, terminos, explica, tramosDe };

  raiz.EA = raiz.EA || {};
  raiz.EA.Brazos = Brazos;
  if (typeof module !== 'undefined') module.exports = Brazos;
})(typeof window !== 'undefined' ? window : globalThis);
