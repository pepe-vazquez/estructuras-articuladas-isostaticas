/* Pruebas de la presentación de los procedimientos (fase 6), sin navegador:
     · cada división escrita («Despeje», «De ΣF…», «En ΣF…») da, operada con los números
       escritos, el resultado que se muestra (a dos decimales);
     · en ningún texto aparecen −0,00, NaN, Infinity ni undefined;
     · la comprobación del método de las secciones incluye ΣM;
     · los ángulos escritos en las ecuaciones son los de la geometría.
   Recorre los ejemplos (todos sus cortes válidos) y cerchas de varias tipologías.
   Ejecutar:  node pruebas/presentacion.test.js */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
globalThis.EA = { Modelo: M };
globalThis.EA.Svg = require('../js/graficos/svg.js');
const Calculo = require('../js/didactica/calculo.js');
const Eq = require('../js/didactica/equilibrio.js');
const Nudos = require('../js/didactica/nudos.js');
const Sec = require('../js/didactica/secciones.js');
const R = require('../js/graficos/resultados.js');
globalThis.EA.Resultados = R;
const NG = require('../js/graficos/nudos.js');
const SG = require('../js/graficos/secciones.js');
const EJEMPLOS = require('../datos/ejemplos.js');

let ok = 0;
const fallos = [];
function prueba(nombre, fn) {
  try { fn(); ok += 1; console.log('✓ ' + nombre); } catch (err) { fallos.push(nombre); console.error('✗ ' + nombre + '\n  ' + err.message); }
}

const plano = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<sub>(.*?)<\/sub>/g, '$1').replace(/<\/(p|div|h4|h3)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ');
const n = (t) => Number(t.replace('−', '-').replace(',', '.'));
const NUM = '−?\\d+(?:,\\d+)?';

// Comprueba las divisiones escritas de un texto: cada línea «X = a / b» (o «/ (b)») va seguida,
// en el mismo paso, de «X = v kN».
function divisiones(txt, ctx) {
  let k = 0;
  const re = new RegExp(`(N[A-Z0-9]+) = (${NUM}) \\/ \\(?(${NUM})\\)?`, 'g');
  let m;
  while ((m = re.exec(txt))) {
    const res = new RegExp(`\\b${m[1]} = (${NUM}) kN`).exec(txt.slice(m.index));
    assert.ok(res, `${ctx}: falta el resultado de ${m[1]}`);
    const q = n(m[2]) / n(m[3]);
    assert.strictEqual(EA.Svg.num(q), res[1], `${ctx}: ${m[0]} no da ${res[1]}`);
    k += 1;
  }
  return k;
}
function limpio(txt, ctx) {
  assert.doesNotMatch(txt, /−0,0+\b(?!\d)|NaN|Infinity|undefined/, ctx);
}

const estructuras = [];
EJEMPLOS.forEach((ej, i) => estructuras.push({ nombre: `ejemplo ${i}`, e: M.desdeEjemplo(ej) }));
// cerchas de las tipologías (datos de pruebas/tipologias.test.js, en pequeño)
const pratt = { nombre: 'Pratt', nudos: [['A', 0, 0], ['B', 3, 0], ['C', 6, 0], ['D', 9, 0], ['E', 12, 0], ['F', 0, 2.5], ['G', 3, 2.5], ['H', 6, 2.5], ['I', 9, 2.5], ['J', 12, 2.5]], barras: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['F', 'G'], ['G', 'H'], ['H', 'I'], ['I', 'J'], ['A', 'F'], ['B', 'G'], ['C', 'H'], ['D', 'I'], ['E', 'J'], ['F', 'B'], ['G', 'C'], ['C', 'I'], ['D', 'J']], apoyos: [['A', 'fijo'], ['E', 'movil', 60]], cargas: [['G', 12, -90], ['H', 7, -60], ['C', 5, 0]] };
estructuras.push({ nombre: 'Pratt', e: M.desdeEjemplo(pratt) });
const cubierta = { nombre: 'cubierta', nudos: [['A', 0, 0], ['B', 3, 0], ['C', 6, 0], ['D', 9, 0], ['E', 12, 0], ['F', 3, 1.25], ['G', 6, 2.5], ['H', 9, 1.25]], barras: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['A', 'F'], ['F', 'G'], ['G', 'H'], ['H', 'E'], ['B', 'F'], ['C', 'G'], ['D', 'H'], ['F', 'C'], ['C', 'H']], apoyos: [['A', 'fijo'], ['E', 'movil', 90]], cargas: [['F', 8, -100], ['G', 10, -90], ['H', 6, -45]] };
estructuras.push({ nombre: 'cubierta', e: M.desdeEjemplo(cubierta) });

let nDiv = 0, nCortes = 0;
estructuras.forEach(({ nombre, e }) => {
  const r = Calculo.calcular(e);
  if (!r.valido) return;
  prueba(`${nombre}: método de los nudos`, () => {
    const T = Nudos.resolver(e, r, []);
    const txt = plano(NG.pasos(T, { elegido: -1 }));
    limpio(txt, nombre);
    nDiv += divisiones(txt, nombre);
    // los ángulos escritos son los de la geometría (θ agudo de cada barra con X)
    const angs = new Set(T.G.map((g) => EA.Svg.numCorto(Math.atan2(Math.abs(g.uy), Math.abs(g.ux)) * 180 / Math.PI, 2)));
    (txt.match(/(?:cos|sen) ([\d,]+)°/g) || []).forEach((a) => assert.ok(angs.has(a.split(' ')[1].replace('°', '')), `${nombre}: ángulo ${a}`));
  });
  prueba(`${nombre}: método de las secciones (todos los cortes válidos)`, () => {
    const b = e.barras.length;
    for (let x = 0; x < b; x += 1) for (let y = x + 1; y < b; y += 1) for (let z = y + 1; z < b; z += 1) {
      const A0 = Sec.analizar(e, r, [x, y, z], null);
      if (!A0.ok) continue;
      [0, 1].forEach((s0) => {
        const A = Sec.analizar(e, r, [x, y, z], A0.partes[s0][0]);
        const txt = plano(SG.html(e, r, A, R, { sel: [x, y, z] }));
        const ctx = `${nombre}, corte ${A.U.map((u) => u.n)}, parte ${s0}`;
        limpio(txt, ctx);
        nDiv += divisiones(txt, ctx);
        assert.match(txt, /ΣM[A-Z0-9]+ = .* ✓/, `${ctx}: comprobación de momentos`);
        assert.strictEqual((txt.match(/✓/g) || []).length, 4, `${ctx}: ΣFx, ΣFy, ΣM y contraste`);
        nCortes += 1;
      });
    }
  });
});

prueba('nudos: si el método se detiene, se dice por qué no se puede resolver cada nudo que queda', () => {
  // triángulo dentro de otro triángulo (hace falta el método de las secciones)
  const e = M.desdeEjemplo({ nombre: 'd', nudos: [['A', 0, 0], ['B', 6, 0], ['C', 3, 5.2], ['D', 2, 0.8], ['E', 4.2, 1.3], ['F', 2.6, 2.9]], barras: [['A', 'B'], ['B', 'C'], ['C', 'A'], ['D', 'E'], ['E', 'F'], ['F', 'D'], ['A', 'D'], ['B', 'E'], ['C', 'F']], apoyos: [['A', 'fijo'], ['B', 'movil', 90]], cargas: [['C', 10, -90]] });
  const r = Calculo.calcular(e);
  assert.ok(r.valido);
  const T = Nudos.resolver(e, r, []);
  assert.ok(!T.J.completo && T.J.motivos.length === T.J.atascados.length);
  const txt = plano(NG.html(e, r, Eq.procedimiento(e, r), T, R, { prefijo: [] }));
  assert.match(txt, /se detiene aquí/);
  T.J.atascados.forEach((k) => assert.match(txt, new RegExp(`${e.nudos[k].nombre}: 3 incógnitas`)));
});

console.log(`\n${ok} pruebas de presentación superadas (${nDiv} divisiones escritas comprobadas, ${nCortes} cortes).`);
if (fallos.length) { console.error('Fallos: ' + fallos.join(', ')); process.exitCode = 1; }
