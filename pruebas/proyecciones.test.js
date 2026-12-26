/* Criterio docente que no se puede perder (docs/criterios.md), sin navegador:
     · el momento de una fuerza inclinada se escribe con la fuerza entera por su distancia
       perpendicular solo si esa distancia está a la vista (va por barras desde el punto hasta un
       nudo de su línea de acción); si no, proyectada en x e y, y cada componente por una
       distancia horizontal o vertical;
     · el esquema de cada ecuación acota exactamente los brazos escritos y dibuja las
       componentes escritas de cada fuerza inclinada;
     · todas las distancias, en ecuaciones y cotas, llevan dos decimales;
     · las proyecciones son siempre en x o en y, nunca en ejes inclinados.
   Recorre los ejemplos y estructuras con apoyos y cargas inclinados: reacciones, equilibrio por
   cuerpos, comprobaciones y método de las secciones.
   Ejecutar:  node pruebas/proyecciones.test.js */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
globalThis.EA = { Modelo: M };
const S = globalThis.EA.Svg = require('../js/graficos/svg.js');
const Calculo = require('../js/didactica/calculo.js');
const Eq = require('../js/didactica/equilibrio.js');
const Sec = globalThis.EA.Secciones = require('../js/didactica/secciones.js');
const R = globalThis.EA.Resultados = require('../js/graficos/resultados.js');
const SG = require('../js/graficos/secciones.js');
const EJEMPLOS = require('../datos/ejemplos.js');

let ok = 0;
function prueba(nombre, fn) {
  try { fn(); ok += 1; } catch (err) { console.error('✗ ' + nombre + '\n  ' + err.message); process.exitCode = 1; }
}

// Cada ejemplo tal cual y con sus cargas y apoyos móviles girados (todas las fuerzas inclinadas)
const casos = [];
EJEMPLOS.forEach((ej) => {
  casos.push({ nombre: ej.nombre, e: M.desdeEjemplo(ej) });
  [20, 35, -25].forEach((g) => casos.push({
    nombre: `${ej.nombre} (girado ${g}°)`,
    e: M.desdeEjemplo(Object.assign({}, ej, {
      cargas: ej.cargas.map(([n, P, a]) => [n, P, a + g]),
      apoyos: ej.apoyos.map((a) => (a[1] === 'movil' ? [a[0], a[1], a[2] + g] : a))
    }))
  }));
});

const texto = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<sub>(.*?)<\/sub>/g, '$1').replace(/<sup>(.*?)<\/sup>/g, '$1').replace(/<[^>]+>/g, '');
const orden = (c) => [...new Set(c)].sort();
const cotasDe = (svg) => orden([...svg.matchAll(/class="sc-ct [^"]*"[^>]*>([^<]+)</g)].map((m) => m[1]));
const compsDe = (svg) => (svg.match(/<line[^>]*sc-comp"/g) || []).length;
const ecuaciones = (h) => [...h.matchAll(/<div class="eq"><span class="eql"[^>]*>(ΣM<sub>.*?)<\/span> <span class="rv">(.*?)<\/div>/g)].map((m) => texto(m[2]));
// factores que son distancias en una ecuación de momentos: el último de cada producto
const brazosDe = (t) => t.replace(/=.*$/, '').split(/ [+−] /).map((x) => x.trim().replace(/^−/, '')).filter((x) => x.includes('·')).map((x) => x.split('·').pop());

// un paso = su texto y el último esquema (el completo)
const pasosDe = (h) => h.split('<div class="paso conesq').slice(1).map((b) => {
  const svgs = b.match(/<svg[^>]*class="croquis[\s\S]*?<\/svg>/g) || [];
  // distancias perpendiculares directas: las que el paso justifica con palabras
  const directas = [...b.matchAll(/√\([^)]*\) = (\d+,\d\d) m/g)].map((m) => m[1]);
  return { html: b.slice(0, b.indexOf('<figure')), directas, svg: svgs.find((s) => /Esquema/.test(s)) || '' };
});

let nEc = 0, nComp = 0, nDir = 0;
function revisar(h, ctx, distancias) {
  pasosDe(h).forEach((p, k) => {
    const ecs = ecuaciones(p.html);
    if (!ecs.length) return;
    const br = ecs.flatMap(brazosDe);
    br.forEach((b) => {
      assert.match(b, /^\d+,\d\d$/, `${ctx}, paso ${k + 1}: distancia «${b}» sin dos decimales`);
      assert.ok(distancias.has(b) || p.directas.includes(b), `${ctx}, paso ${k + 1}: ${b} no es una distancia horizontal o vertical ni una perpendicular justificada`);
    });
    if (!/fuera del dibujo/.test(p.svg)) assert.deepStrictEqual(cotasDe(p.svg), orden(br), `${ctx}, paso ${k + 1}: cotas del esquema y brazos de la ecuación`);
    assert.doesNotMatch(p.svg, />n<\/tspan> = /, `${ctx}, paso ${k + 1}: componente «n» dibujada`);
    p.directas.forEach((d) => assert.ok(br.includes(d), `${ctx}, paso ${k + 1}: ${d} justificada pero no usada`));
    nDir += p.directas.length;
    nEc += 1;
  });
}
function distancias(e, extra) {
  const d = new Set(), P = e.nudos.concat(extra || []);
  P.forEach((a) => P.forEach((b) => { d.add(S.num(Math.abs(a.x - b.x))); d.add(S.num(Math.abs(a.y - b.y))); }));
  return d;
}

prueba('reacciones: brazos del criterio, con dos decimales y acotados en el esquema', () => {
  let inclinadas = 0;
  casos.forEach(({ nombre, e }) => {
    const r = Calculo.calcular(e);
    if (!r.valido) return;
    const p = Eq.procedimiento(e, r);
    inclinadas += p.datos.reac.filter((u) => !u.eje && Math.abs(u.ux) > 1e-9 && Math.abs(u.uy) > 1e-9).length;
    revisar(R.equilibrioHTML(e, r, p), nombre, distancias(e));
  });
  assert.ok(inclinadas > 15, 'hay reacciones inclinadas');
});

prueba('reacciones: el esquema dibuja cada componente escrita de las fuerzas inclinadas', () => {
  casos.forEach(({ nombre, e }) => {
    const r = Calculo.calcular(e);
    if (!r.valido) return;
    const p = Eq.procedimiento(e, r);
    if (!p.pasos) return;
    const incl = (x, y) => Math.abs(x) > 1e-6 * Math.hypot(x, y) && Math.abs(y) > 1e-6 * Math.hypot(x, y);
    p.pasos.map((s) => ({ ec: s.ec, O: s.O, trozo: s.trozo, con: s.conocidasAntes })).concat([{ ec: p.comprobacion, O: p.Ocomprobacion, con: new Set() }]).forEach((s) => {
      const T = R.trazado(s.ec.terminos, () => false);
      const esperadas = s.ec.terminos.filter((t) => t.comp !== 'n' && (t.inc ? incl(t.inc.ux, t.inc.uy) : incl(t.carga.fx, t.carga.fy))).length;
      const svg = R.esquema(e, p, { O: s.O, trozo: s.trozo, conocidas: s.con, trazo: T, W: 520 });
      assert.strictEqual(compsDe(svg), esperadas, `${nombre}, ${s.ec.lhs}: componentes dibujadas`);
      nComp += esperadas;
    });
  });
  assert.ok(nComp > 100, `componentes comprobadas: ${nComp}`);
});

prueba('distancia perpendicular directa: solo si va por barras y es perpendicular; entonces, siempre', () => {
  // comprobación independiente de brazos.js: camino de nudos alineados unidos por barras
  let si = 0, no = 0;
  casos.forEach(({ nombre, e }) => {
    const r = Calculo.calcular(e);
    if (!r.valido) return;
    const D = Eq.procedimiento(e, r).datos, porId = new Map(e.nudos.map((n) => [n.id, n]));
    const camino = (O, Q) => {
      const L = Math.hypot(Q.x - O.x, Q.y - O.y), u = [(Q.x - O.x) / L, (Q.y - O.y) / L];
      const visto = new Set([O.id]), cola = [O];
      while (cola.length) {
        const a = cola.pop();
        e.barras.filter((b) => b.a === a.id || b.b === a.id).forEach((b) => {
          const c = porId.get(b.a === a.id ? b.b : b.a), vx = c.x - O.x, vy = c.y - O.y, s = vx * u[0] + vy * u[1];
          if (visto.has(c.id) || Math.abs(vx * u[1] - vy * u[0]) > 1e-6 || s < 0 || s > L + 1e-6) return;
          visto.add(c.id); cola.push(c);
        });
      }
      return visto.has(Q.id);
    };
    e.nudos.forEach((O) => {
      const T = Eq.terminosM(D, O);
      D.reac.map((u) => ({ q: u, fx: u.ux, fy: u.uy })).concat(D.cargas.map((f) => ({ q: f, fx: f.fx, fy: f.fy }))).forEach(({ q, fx, fy }) => {
        const F = Math.hypot(fx, fy), t = T.filter((x) => x.inc === q || x.carga === q);
        if (Math.min(Math.abs(fx), Math.abs(fy)) < 1e-9 * F) { assert.ok(t.every((x) => x.comp !== 'n')); return; }
        const M0 = Math.abs((q.P.x - O.x) * fy - (q.P.y - O.y) * fx) / F;
        const hay = M0 > 1e-6 && e.nudos.some((Q) => Q !== O && Math.abs(Math.hypot(Q.x - O.x, Q.y - O.y) - M0) < 1e-5 &&
          Math.abs((Q.x - q.P.x) * fy - (Q.y - q.P.y) * fx) / F < 1e-5 && camino(O, Q));
        assert.strictEqual(t.some((x) => x.comp === 'n'), hay, `${nombre}: ${q.nombre} respecto a ${O.nombre}`);
        if (hay) { si += 1; assert.strictEqual(t.length, 1); assert.ok(Math.abs(t[0].d - M0) < 1e-5); } else no += 1;
      });
    });
  });
  assert.ok(si > 15 && no > 100, `directas ${si}, por componentes ${no}`);
});

prueba('examen de 2015: RF entera por AF = 7,50 m; la carga, por componentes', () => {
  const e = casos.find((c) => /2015/.test(c.nombre)).e, r = Calculo.calcular(e), h = R.equilibrioHTML(e, r, Eq.procedimiento(e, r));
  assert.match(texto(h), /RF·7,50 − 8,00·4,00 − 6,00·5,50 − 5,00·10,00 = 0/);
  assert.match(texto(h), /RF es perpendicular a la recta AF.*AF = √\(6,00² \+ 4,50²\) = 7,50 m/);
  assert.match(h, /class="sc-recto"/, 'ángulo recto en el esquema');
});

prueba('una reacción a 60° sin perpendicular a la vista se proyecta', () => {
  const e = casos.find((c) => /apoyo móvil inclinado$/.test(c.nombre)).e, r = Calculo.calcular(e);
  const h = R.equilibrioHTML(e, r, Eq.procedimiento(e, r)), t = texto(h);
  assert.match(t, /RC·sen 60°·8,00/);
  assert.doesNotMatch(t, /RC·\d/);
  assert.match(h, /·sen 60°<\/tspan>/, 'la componente, rotulada en el esquema');
  assert.match(texto(R.reaccionesFinales(Eq.procedimiento(e, r), e)), /RCx = 12,85·cos 60° = 6,42 kN/);
});

prueba('secciones: pasos y comprobación con los brazos del criterio, acotados', () => {
  casos.forEach(({ nombre, e }) => {
    const r = Calculo.calcular(e);
    if (!r.valido) return;
    const b = e.barras.length;
    for (let i = 0; i < b; i += 1) for (let j = i + 1; j < b; j += 1) for (let k = j + 1; k < b; k += 1) {
      const A0 = Sec.analizar(e, r, [i, j, k], null);
      if (!A0.ok) continue;
      A0.partes.forEach((pt) => {
        const A = Sec.analizar(e, r, [i, j, k], pt[0]);
        revisar(SG.html(e, r, A, R, { sel: [i, j, k] }), `${nombre}, corte ${A.U.map((u) => u.n)}`, distancias(e, A.pasos.filter((p) => p.O).map((p) => p.O)));
      });
    }
  });
});

prueba('un punto de momentos que no es un nudo se sitúa con las rectas de las dos barras', () => {
  const e = M.desdeEjemplo({ nombre: 't', nudos: [['A', 0, 0], ['B', 3, 0], ['C', 6, 0], ['D', 9, 0], ['E', 3, 2], ['F', 6, 3]], barras: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['A', 'E'], ['E', 'F'], ['F', 'D'], ['B', 'E'], ['C', 'F'], ['B', 'F']], apoyos: [['A', 'fijo'], ['D', 'movil', 60]], cargas: [['E', 10, -70]] });
  const r = Calculo.calcular(e);
  assert.ok(r.valido);
  const c = ['BC', 'EF', 'BF'].map((n) => r.barras.findIndex((b) => b.nombre === n));
  const A = Sec.analizar(e, r, c, null);
  assert.ok(A.pasos.some((p) => p.O && p.nudoO == null));
  const h = SG.html(e, r, A, R, { sel: c });
  assert.match(texto(h), /Para situar O se cortan las dos rectas/);
  revisar(h, 'O fuera', distancias(e, A.pasos.filter((p) => p.O).map((p) => p.O)));
});

console.log(process.exitCode ? 'Hay pruebas del criterio de proyecciones con fallos.' : `${ok} pruebas del criterio de proyecciones superadas (${nEc} ecuaciones de momentos, ${nDir} brazos perpendiculares directos y ${nComp} componentes dibujadas).`);
