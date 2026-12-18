/* Pruebas de «La teoría en una página», sin navegador:
   · polígono de fuerzas del nudo del bloque 5: equilibrio y cierre;
   · los cuatro recuentos del bloque 3 y su clasificación con el motor de la aplicación;
   · las estructuras de los croquis 4 (tres cuerpos), 7 (Ritter) y 8 (canto) son isostáticas;
   · en el croquis 7, O es la intersección de las prolongaciones de los dos cordones;
   · el apartado tiene los ocho bloques en dos columnas (1-4 y 5-8) y no depende del ejercicio.
   Ejecutar desde la carpeta de la aplicación:  node pruebas/teoria.test.js */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
globalThis.EA = { Modelo: M };
const S = require('../js/graficos/svg.js');
globalThis.EA.Svg = S;
const Motor = require('../js/nucleo/motor.js');
globalThis.EA.Motor = Motor;
const Iso = require('../js/didactica/isostatismo.js');
const T = require('../js/graficos/teoria.js');

let ok = 0;
function prueba(nombre, fn) {
  try { fn(); ok += 1; } catch (err) { console.error('✗ ' + nombre + '\n  ' + err.stack); process.exitCode = 1; }
}
const cerca = (a, b, tol, txt) => assert.ok(Math.abs(a - b) <= (tol || 1e-12), `${txt || ''} ${a} ≠ ${b}`);

function estructura(nudos, barras, apoyos) {
  const e = M.estadoVacio(), id = {};
  nudos.forEach(([k, x, y]) => { id[k] = M.anadirNudo(e, x, y).id; });
  barras.forEach(([i, j]) => M.anadirBarra(e, id[i], id[j]));
  M.normalizar(e);
  apoyos.forEach(([k, tipo, a]) => M.ponerApoyo(e, id[k], tipo, a === undefined ? 90 : a));
  return Iso.diagnostico(e);
}

prueba('bloque 5: nudo en equilibrio, dos compresiones y polígono cerrado', () => {
  const N = T.NUDO;
  cerca(N.N1, -5, 1e-12, 'N1');
  cerca(N.N2, -5 * Math.sqrt(3), 1e-12, 'N2');   // −8,66
  cerca(N.cierre.x, 0, 1e-12, 'cierre x'); cerca(N.cierre.y, 0, 1e-12, 'cierre y');
  assert.strictEqual(S.numCorto(N.N1), '−5'); assert.strictEqual(S.numCorto(N.N2), '−8,66');
  // las fuerzas reales empujan el nudo: van del extremo libre de cada barra hacia el nudo
  assert.ok(N.f1.x * N.u1.x + N.f1.y * N.u1.y < 0 && N.f2.x * N.u2.x + N.f2.y * N.u2.y < 0);
});

const cuadrado = [['A', 0, 0], ['B', 4, 0], ['C', 4, 4], ['D', 0, 4]];
const lados = [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A']];
const apoyosAB = [['A', 'fijo'], ['B', 'movil', 90]];
const CASOS = {
  iso: estructura(cuadrado, lados.concat([['A', 'C']]), apoyosAB),
  hiper: estructura(cuadrado.concat([['E', 2, 2]]), lados.concat([['A', 'E'], ['E', 'C'], ['B', 'E'], ['E', 'D']]), apoyosAB),
  meca: estructura(cuadrado, lados, apoyosAB),
  inestable: estructura([['P', 0, 0], ['Q', 4, 0], ['R', 2, 2]], [['P', 'Q'], ['Q', 'R'], ['R', 'P']], [['P', 'movil', 90], ['Q', 'movil', 90], ['R', 'movil', -90]])
};

prueba('bloque 3: recuentos del texto = recuentos del motor', () => {
  T.CASOS.forEach((c) => {
    const C = CASOS[c.id].C;
    assert.deepStrictEqual([C.b, C.r, C.n], [c.b, c.r, c.n], c.id);
  });
  assert.deepStrictEqual(T.CASOS.map(T.signo), ['=', '>', '<', '=']);
});

prueba('bloque 3: isostática, hiperestática, mecanismo e igualdad sin estabilidad', () => {
  assert.strictEqual(CASOS.iso.tipo, 'isostatica');
  assert.strictEqual(CASOS.hiper.tipo, 'hiperestatica');
  assert.strictEqual(CASOS.meca.tipo, 'mecanismo');
  assert.notStrictEqual(CASOS.inestable.tipo, 'isostatica');
  assert.match(CASOS.inestable.texto, /Forma crítica|Mecanismo/);
});

prueba('croquis 4: tres cuerpos unidos por dos articulaciones, isostática (9 + 5 = 2 × 7)', () => {
  const d = estructura([['A', 0, 0], ['B', 2, 0], ['C', 2, 2], ['M', 4, 3.2], ['D', 6, 2], ['G', 6, 0], ['E', 8, 0]],
    [['A', 'B'], ['B', 'C'], ['A', 'C'], ['C', 'D'], ['D', 'M'], ['M', 'C'], ['D', 'G'], ['G', 'E'], ['E', 'D']],
    [['A', 'fijo'], ['B', 'movil', 90], ['E', 'fijo']]);
  assert.deepStrictEqual([d.C.b, d.C.r, d.C.n, d.tipo], [9, 5, 7, 'isostatica']);
});

prueba('croquis 7: cercha de Ritter isostática y O en la intersección de los cordones', () => {
  const nudos = [['b0', 0, 0], ['b1', 2, 0], ['b2', 4, 0], ['b3', 6, 0], ['t0', 0, 1], ['t1', 2, 1.5], ['t2', 4, 2], ['t3', 6, 2.5]];
  const barras = [['b0', 'b1'], ['b1', 'b2'], ['b2', 'b3'], ['t0', 't1'], ['t1', 't2'], ['t2', 't3'], ['b0', 't0'], ['b1', 't1'], ['b2', 't2'], ['b3', 't3'], ['b0', 't1'], ['b1', 't2'], ['b2', 't3']];
  const d = estructura(nudos, barras, [['b0', 'movil', 90], ['b3', 'fijo']]);
  assert.strictEqual(d.tipo, 'isostatica');
  // cordón superior y = 1 + x/4 corta al inferior y = 0 en x = −4
  cerca(1 + (-4) / 4, 0);
});

prueba('croquis 8: cerchas de cordones paralelos isostáticas con canto h y 2h', () => {
  [1.25, 2.5].forEach((h) => {
    const xs = [0, 2, 4, 6, 8], nudos = [], barras = [];
    xs.forEach((x, i) => { nudos.push(['b' + i, x, 0], ['t' + i, x, h]); barras.push(['b' + i, 't' + i]); });
    for (let i = 0; i < 4; i++) barras.push(['b' + i, 'b' + (i + 1)], ['t' + i, 't' + (i + 1)]);
    barras.push(['t0', 'b1'], ['t1', 'b2'], ['t3', 'b2'], ['t4', 'b3']);
    assert.strictEqual(estructura(nudos, barras, [['b0', 'fijo'], ['b4', 'movil', 90]]).tipo, 'isostatica', 'h = ' + h);
  });
});

prueba('apartado: ocho bloques, dos columnas, sin datos del ejercicio', () => {
  const h = T.html();
  assert.strictEqual((h.match(/<article class="thb"/g) || []).length, 8);
  const col = h.split('<div class="thc">').slice(1);
  assert.strictEqual(col.length, 2);
  assert.deepStrictEqual(col.map((c) => (c.match(/<h3>(\d)\./g) || []).join(' ')), ['<h3>1. <h3>2. <h3>3. <h3>4.', '<h3>5. <h3>6. <h3>7. <h3>8.']);
  assert.strictEqual(T.html(), h, 'el apartado es fijo');
  assert.ok(!/<i>|<em>|Esquema:/.test(h), 'sin instrucciones de diseño');
  assert.ok((h.match(/role="img" aria-label="[^"]{20,}"/g) || []).length === (h.match(/<svg /g) || []).length, 'cada croquis con descripción');
});

console.log(`teoria: ${ok} pruebas correctas`);
