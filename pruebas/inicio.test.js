/* Pruebas de la elección del nudo inicial (método de los nudos), sin navegador.
   · Triángulo de la prueba de aceptación: inicio en A, B y C, cada uno como paso 1.
   · El nuevo recorrido parte solo de cargas y reacciones: no hereda esfuerzos.
   · Elecciones no válidas: tres incógnitas, dos alineadas; texto del motivo.
   · Todos los nudos de los ejemplos y de una cercha de más de 30 nudos: un inicio válido da
     una secuencia en equilibrio que coincide con el motor; uno no válido lo es por su motivo.
   · Los axiles del motor no intervienen en la validación.
   Ejecutar desde la carpeta de la aplicación:  node pruebas/inicio.test.js */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
globalThis.EA = { Modelo: M };
const S = require('../js/graficos/svg.js');
globalThis.EA.Svg = S;
const Calculo = require('../js/didactica/calculo.js');
const R = require('../js/graficos/resultados.js');
globalThis.EA.Resultados = R;
const Nudos = require('../js/didactica/nudos.js');
const NG = require('../js/graficos/nudos.js');
const EJEMPLOS = require('../datos/ejemplos.js');

let ok = 0;
function prueba(nombre, fn) {
  try { fn(); ok += 1; } catch (err) { console.error('✗ ' + nombre + '\n  ' + err.stack); process.exitCode = 1; }
}
const cerca = (a, b, tol, txt) => assert.ok(Math.abs(a - b) <= (tol || 1e-9), `${txt || ''} ${a} ≠ ${b}`);
const idx = (T, nombre) => T.nodes.findIndex((n) => n.n === nombre);
const en = (T, x, y) => T.nodes.findIndex((n) => Math.abs(n.x - x) < 1e-9 && Math.abs(n.y - y) < 1e-9);   // los nombres se renumeran al cargar
const barra = (T, a, b) => T.G.find((g) => [T.nodes[g.a].n, T.nodes[g.b].n].sort().join('') === [a, b].sort().join(''));

const TRI = { nombre: 'tri', nudos: [['A', 0, 0], ['B', 8, 0], ['C', 4, 3]], barras: [['A', 'B'], ['A', 'C'], ['B', 'C']], apoyos: [['A', 'fijo'], ['B', 'movil', 90]], cargas: [['C', 10, -90]] };

function preparar(spec) {
  const e = M.desdeEjemplo(spec), r = Calculo.calcular(e);
  assert.ok(r.valido, 'estructura válida');
  return { e, r, T: Nudos.modelo(e, r) };
}

prueba('triángulo: inicio en A, B y C (paso 1, mismos esfuerzos)', () => {
  const { e, r, T } = preparar(TRI);
  ['A', 'B', 'C'].forEach((n) => {
    const k = idx(T, n), v = Nudos.validarInicio(T, k);
    assert.ok(v.ok, `inicio en ${n} válido`);
    const T2 = Nudos.resolver(e, r, [k]);
    assert.strictEqual(T2.J.orden[0].k, k, `${n} es el paso 1`);
    assert.ok(T2.J.orden[0].elegido, `${n} marcado como elegido`);
    assert.ok(T2.J.completo && T2.ok, `${n}: secuencia completa y coincide con el motor`);
    assert.ok(!T2.J.orden[0].conocidas.some((f) => f.tipo === 'N'), `${n}: el paso 1 no lleva esfuerzos previos`);
    const N = (a, b) => T2.J.N[barra(T2, a, b).i];
    cerca(N('A', 'C'), -25 / 3, 1e-12, `${n} AC`);
    cerca(N('B', 'C'), -25 / 3, 1e-12, `${n} BC`);
    cerca(N('A', 'B'), 20 / 3, 1e-12, `${n} AB`);
    assert.strictEqual(S.num(N('A', 'C')), '−8,33');
    assert.strictEqual(S.num(N('A', 'B')), '6,67');
    if (n === 'C') {
      const o = T2.J.orden[0];
      assert.deepStrictEqual(o.U.map((u) => u.n).sort(), [barra(T2, 'A', 'C').name, barra(T2, 'B', 'C').name].sort(), 'en C se deducen AC y BC');
      const q = T2.J.orden.findIndex((x) => x.U.some((u) => u.i === barra(T2, 'A', 'B').i));
      assert.ok(q > 0, 'AB después');
    }
    // los valores no se redondean entre pasos
    assert.strictEqual(T2.J.N[barra(T2, 'A', 'C').i], N('A', 'C'));
  });
});

prueba('el nuevo paso 1 no hereda esfuerzos del recorrido anterior', () => {
  const { e, r, T } = preparar(EJEMPLOS[2]);
  const T1 = Nudos.resolver(e, r, []);
  const ult = T1.J.orden[T1.J.orden.length - 1].k;
  // se elige como inicio un nudo válido distinto del primero automático
  const cands = T.nodes.map((_, k) => k).filter((k) => k !== T1.J.orden[0].k && Nudos.validarInicio(T, k).ok);
  assert.ok(cands.length, 'hay otro inicio válido');
  [ult, ...cands].forEach((k) => {
    const v = Nudos.validarInicio(T, k);
    if (!v.ok) return;
    const T2 = Nudos.resolver(e, r, [k]);
    assert.strictEqual(T2.J.orden[0].k, k);
    assert.ok(!T2.J.orden[0].conocidas.some((f) => f.tipo === 'N'), 'sin esfuerzos previos');
    assert.ok(T2.J.completo && T2.ok);
  });
});

prueba('tres incógnitas: motivo y texto', () => {
  const { T } = preparar(EJEMPLOS[1]);           // ménsula: (2, 2) con tres barras, (2, 1) con cuatro
  const k3 = en(T, 2, 2), v = Nudos.validarInicio(T, k3), nm = T.nodes[k3].n;
  assert.ok(!v.ok && v.motivo === 'muchas' && v.incognitas === 3);
  assert.strictEqual(NG.motivoInicio(T, v), `En ${nm} hay tres esfuerzos desconocidos y solo dos ecuaciones de equilibrio. Prueba con otro nudo.`);
  const k4 = en(T, 2, 1), v4 = Nudos.validarInicio(T, k4);
  assert.ok(new RegExp(`^En ${T.nodes[k4].n} hay cuatro esfuerzos desconocidos`).test(NG.motivoInicio(T, v4)));
});

const ALIN = { nombre: 'alin', nudos: [['A', 0, 0], ['D', 4, 0], ['C', 8, 0], ['E', 4, 3]], barras: [['A', 'D'], ['D', 'C'], ['A', 'E'], ['E', 'C']], apoyos: [['A', 'fijo'], ['C', 'movil', 90], ['D', 'movil', 90]], cargas: [['E', 10, -90], ['D', 6, -90]] };
prueba('dos incógnitas alineadas: motivo y texto', () => {
  const { T } = preparar(ALIN);
  const k = en(T, 4, 0), v = Nudos.validarInicio(T, k);
  assert.ok(!v.ok && v.motivo === 'alineadas');
  assert.strictEqual(NG.motivoInicio(T, v), `En ${T.nodes[k].n} las dos barras desconocidas están alineadas y no puedes separar sus esfuerzos. Prueba con otro nudo.`);
  assert.ok(Nudos.validarInicio(T, en(T, 4, 3)).ok, 'después se puede elegir otro');
});

prueba('nudo sin cargas ni reacciones con dos barras: inicio válido, esfuerzos nulos', () => {
  const spec = { nombre: 'z', nudos: [['A', 0, 0], ['B', 4, 0], ['C', 2, 3], ['D', 6, 3]], barras: [['A', 'B'], ['A', 'C'], ['B', 'C'], ['B', 'D'], ['C', 'D']], apoyos: [['A', 'fijo'], ['B', 'movil', 90]], cargas: [['C', 10, -90]] };
  const { e, r, T } = preparar(spec);
  const k = en(T, 6, 3), v = Nudos.validarInicio(T, k);
  assert.ok(v.ok);
  const T2 = Nudos.resolver(e, r, [k]);
  assert.strictEqual(T2.J.orden[0].k, k);
  assert.ok(T2.J.orden[0].U.every((u) => u.v === 0) && T2.J.completo && T2.ok);
  assert.ok(/no hay cargas ni reacciones/.test(NG.pasos(T2, { elegido: 0 })));
  // el orden automático no cambia (no empieza por un nudo sin fuerzas conocidas)
  const Ta = Nudos.resolver(e, r, []);
  assert.ok(Ta.J.orden[0].conocidas.length);
});

// Cercha Pratt de p recuadros (2p nudos).
function pratt(p) {
  const nudos = [], barras = [], a = 3, h = 3;
  for (let i = 0; i <= p; i += 1) nudos.push(['I' + i, i * a, 0]);
  for (let i = 1; i < p; i += 1) nudos.push(['S' + i, i * a, h]);
  for (let i = 0; i < p; i += 1) barras.push(['I' + i, 'I' + (i + 1)]);
  for (let i = 1; i < p - 1; i += 1) barras.push(['S' + i, 'S' + (i + 1)]);
  barras.push(['I0', 'S1'], ['I' + p, 'S' + (p - 1)]);
  for (let i = 1; i < p; i += 1) barras.push(['I' + i, 'S' + i]);
  for (let i = 1; i < p - 1; i += 1) barras.push(i < p / 2 ? ['S' + i, 'I' + (i + 1)] : ['I' + i, 'S' + (i + 1)]);
  const cargas = [];
  for (let i = 1; i < p; i += 1) cargas.push(['S' + i, 10, -90]);
  return { nombre: 'pratt', nudos, barras, apoyos: [['I0', 'fijo'], ['I' + p, 'movil', 90]], cargas };
}

// Todos los nudos de una estructura: un inicio válido da una secuencia en equilibrio que
// coincide con el motor; uno no válido lo es por un motivo comprobable a mano.
function todos(spec, txt) {
  const { e, r, T } = preparar(spec);
  const cuenta = { validos: 0, invalidos: 0 };
  T.nodes.forEach((nd, k) => {
    const v = Nudos.validarInicio(T, k);
    const nb = T.G.filter((g) => g.a === k || g.b === k);
    if (!v.ok) {
      cuenta.invalidos += 1;
      assert.ok(nb.length > 2 || (nb.length === 2 && Math.abs(nb[0].ux * nb[1].uy - nb[0].uy * nb[1].ux) < 1e-9) || !nb.length, `${txt} ${nd.n}: motivo ${v.motivo}`);
      return;
    }
    cuenta.validos += 1;
    const T2 = Nudos.resolver(e, r, [k]);
    assert.strictEqual(T2.J.orden[0].k, k, `${txt} ${nd.n} paso 1`);
    T2.J.orden.forEach((o) => {
      const esc = Math.max(1, ...o.conocidas.map((f) => Math.hypot(f.fx, f.fy)));
      assert.ok(Math.abs(o.resX) < 1e-9 * esc && (o.U.length < 2 || Math.abs(o.resY) < 1e-9 * esc), `${txt} ${nd.n}: equilibrio del paso`);
    });
    if (T2.J.completo) assert.ok(T2.ok, `${txt} ${nd.n}: coincide con el motor`);
    else assert.ok(T2.J.atascados.length && T2.J.motivos.length, `${txt} ${nd.n}: parada explicada`);
  });
  return cuenta;
}

let resumen = [];
prueba('todos los nudos de los ejemplos válidos', () => {
  EJEMPLOS.forEach((ej, i) => {
    const e = M.desdeEjemplo(ej);
    if (!Calculo.calcular(e).valido) return;
    const c = todos(ej, 'ejemplo ' + i);
    resumen.push(`ej${i}: ${c.validos}/${c.validos + c.invalidos}`);
  });
});

prueba('cercha de más de 30 nudos (Pratt de 18 recuadros, 36 nudos)', () => {
  const spec = pratt(18);
  assert.ok(spec.nudos.length > 30);
  const c = todos(spec, 'pratt');
  assert.ok(c.validos >= 2);
  resumen.push(`pratt36: ${c.validos}/${c.validos + c.invalidos}`);
});

prueba('los axiles del motor no intervienen', () => {
  const { e, r, T } = preparar(EJEMPLOS[2]);
  const falso = Object.assign({}, r, { barras: r.barras.map((b) => Object.assign({}, b, { N: 999 })) });
  const Tf = Nudos.modelo(e, falso);
  T.nodes.forEach((_, k) => {
    const a = Nudos.validarInicio(T, k), b = Nudos.validarInicio(Tf, k);
    assert.strictEqual(a.ok, b.ok);
    if (a.ok) assert.deepStrictEqual(a.J.N, b.J.N);
  });
});

prueba('la página del método lleva el nudo inicial y la acción de elegir', () => {
  const { e, r } = preparar(TRI);
  const Eq = require('../js/didactica/equilibrio.js');
  const p = Eq.procedimiento ? Eq.procedimiento(e, r) : null;
  if (!p) return;
  const T = Nudos.resolver(e, r, [2]);
  const h = NG.html(e, r, p, T, R, { prefijo: [2], inicio: { id: e.nudos[2].id } });
  assert.ok(/Nudo inicial: <b>C<\/b>/.test(h) && /elegido por ti/.test(h) && /id="ndiniauto"/.test(h));
  const h2 = NG.html(e, r, p, T, R, { prefijo: [2], inicio: { id: e.nudos[2].id, eligiendo: true } });
  assert.ok(/Selecciona el nudo por el que empezarías/.test(h2) && /class="cr-hit"/.test(h2) && /id="ndcancelar"/.test(h2));
});

console.log(`${ok} pruebas de la elección del nudo inicial superadas (${resumen.join(', ')}).`);
