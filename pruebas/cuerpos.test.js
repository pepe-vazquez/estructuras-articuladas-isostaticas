/* Pruebas del equilibrio por cuerpos (tres partes unidas por dos articulaciones interiores),
   sin navegador. Cercha del examen de 2002 (biblioteca de ejemplos):
   · partes por conectividad, rigidez de cada una, articulaciones;
   · secuencia de referencia (pasos 1 a 7) y valores, a plena precisión;
   · las letras y el orden de creación cambiados dan lo mismo;
   · carga horizontal de 6 kN en (8, 6): D trabaja;
   · comprobaciones: cada cuerpo, conjunto, motor y fuerzas de las barras sobre B y C;
   · casos en que la presentación no es aplicable y ejemplos anteriores sin cambios.
   Ejecutar desde la carpeta de la aplicación:  node pruebas/cuerpos.test.js */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
globalThis.EA = { Modelo: M };
const S = require('../js/graficos/svg.js');
globalThis.EA.Svg = S;
const Motor = require('../js/nucleo/motor.js');
const Cu = require('../js/didactica/cuerpos.js');
const Calculo = require('../js/didactica/calculo.js');
const Eq = require('../js/didactica/equilibrio.js');
const R = require('../js/graficos/resultados.js');
const CG = require('../js/graficos/cuerpos.js');
Object.assign(globalThis.EA, { Motor, Cuerpos: Cu, Equilibrio: Eq, Resultados: R, CuerposG: CG });
const EJEMPLOS = require('../datos/ejemplos.js');

let ok = 0;
function prueba(nombre, fn) {
  try { fn(); ok += 1; } catch (err) { console.error('✗ ' + nombre + '\n  ' + err.stack); process.exitCode = 1; }
}
const cerca = (a, b, tol, txt) => assert.ok(Math.abs(a - b) <= (tol || 1e-12), `${txt || ''} ${a} ≠ ${b}`);
const EX = EJEMPLOS.findIndex((x) => /examen de 2002/.test(x.nombre));
const copia = (o) => JSON.parse(JSON.stringify(o));

function preparar(spec) {
  const e = M.desdeEjemplo(spec), r = Calculo.calcular(e);
  assert.ok(r.valido, 'estructura válida');
  return { e, r, p: Eq.procedimiento(e, r) };
}
const en = (e, x, y) => e.nudos.find((n) => Math.abs(n.x - x) < 1e-9 && Math.abs(n.y - y) < 1e-9);
// valores por coordenadas: reacciones de A(0,0), E(16,0) y D(16,3); enlaces en B(2,6) y C(14,6)
function valores(e, p) {
  const pc = p.cuerpos, U = pc.U;
  const reac = (x, y, eje) => U.find((u) => u.tipo === 'R' && u.nodo === en(e, x, y).id && (!eje || u.eje === eje));
  const enl = (x, y, c) => U.find((u) => u.tipo === 'E' && u.nodo === en(e, x, y).id && u.comp === c);
  return {
    Ax: reac(0, 0, 'x').valor, Ay: reac(0, 0, 'y').valor, Ex: reac(16, 0, 'x').valor, Ey: reac(16, 0, 'y').valor, Dx: reac(16, 3).valor,
    Bx: enl(2, 6, 'x').valor, By: enl(2, 6, 'y').valor, Cx: enl(14, 6, 'x').valor, Cy: enl(14, 6, 'y').valor
  };
}
const nombre = (e, x, y) => en(e, x, y).nombre;

prueba('examen de 2002: tres partes rígidas en cadena, articulaciones en B(2,6) y C(14,6)', () => {
  const { e, p } = preparar(EJEMPLOS[EX]);
  assert.strictEqual(p.metodo, 'cuerpos');
  const d = p.cuerpos.dec;
  assert.deepStrictEqual(d.rotulas.map((id) => M.nudo(e, id)).map((n) => [n.x, n.y]), [[2, 6], [14, 6]]);
  assert.deepStrictEqual(d.partes.map((x) => x.rol), ['izquierdo', 'central', 'derecho']);
  assert.deepStrictEqual(d.partes.map((x) => x.ids.size), [4, 8, 4]);
  assert.deepStrictEqual(d.partes.map((x) => x.barras.size), [5, 13, 5]);
  // cada barra en una sola parte
  const todas = d.partes.flatMap((x) => [...x.barras]);
  assert.strictEqual(new Set(todas).size, e.barras.length);
  assert.strictEqual(todas.length, e.barras.length);
  d.partes.forEach((x) => assert.ok(Cu.rigida(e, x.ids, x.lista)));
  assert.strictEqual(p.cuerpos.rangoSistema, 9);
  assert.strictEqual(p.cuerpos.nueve.length, 9);
  assert.strictEqual(p.cuerpos.U.length, 9);
});

prueba('examen de 2002: secuencia de referencia y valores', () => {
  const { e, p } = preparar(EJEMPLOS[EX]);
  const pc = p.cuerpos;
  const B = nombre(e, 2, 6), C = nombre(e, 14, 6), A = nombre(e, 0, 0), E = nombre(e, 16, 0);
  const desc = pc.pasos.map((s) => `${s.cuerpo.rol} ${s.ecs.map((q) => q.tipo + (q.O ? q.O.nombre : '')).join(',')} → ${s.resueltas.map((u) => u.nombre).join(',')}`);
  assert.deepStrictEqual(desc, [
    `central M${B} → ${C}y`,
    `central Fy → ${B}y`,
    `izquierdo M${A} → ${B}x`,
    `central Fx → ${C}x`,
    `izquierdo Fx,Fy → R${A}x,R${A}y`,
    `derecho M${E} → R${nombre(e, 16, 3)}`,
    `derecho Fx,Fy → R${E}x,R${E}y`
  ]);
  const v = valores(e, p);
  const ref = { Cy: 15, By: 15, Bx: 5, Cx: -5, Ax: 5, Ay: 15, Dx: 0, Ex: -5, Ey: 15 };
  Object.keys(ref).forEach((k) => cerca(v[k], ref[k], 1e-12, k));
  // ecuaciones generadas a partir de los datos: paso 1, 12·Cy − 30·6 = 0
  const q1 = pc.pasos[0].ecs[0];
  const cy = pc.U.find((u) => u.tipo === 'E' && u.nudo === C && u.comp === 'y');
  cerca(q1.coef[cy.i], 12); cerca(q1.cte, -180);
  // paso 6: 2·Cy + 6·Cx − 3·Dx = 0
  const q6 = pc.pasos[5].ecs[0], cx = pc.U.find((u) => u.tipo === 'E' && u.nudo === C && u.comp === 'x');
  const dx = pc.U.find((u) => u.tipo === 'R' && u.nudo === nombre(e, 16, 3));
  cerca(q6.coef[cy.i], 2); cerca(q6.coef[cx.i], 6); cerca(q6.coef[dx.i], -3);
});

prueba('comprobaciones: cada cuerpo, conjunto, motor y barras sobre las articulaciones', () => {
  const { r, p } = preparar(EJEMPLOS[EX]);
  const pc = p.cuerpos;
  pc.compCuerpos.forEach((x) => x.ecs.forEach((o) => assert.ok(o.ok, `${x.cb.rol} ${o.q.tipo}`)));
  pc.sumaEnlaces.forEach((x) => assert.strictEqual(x.s, 0));
  assert.ok(pc.difMotor < 1e-12 && pc.difBarras < 1e-12 && pc.difSistema < 1e-12);
  // las reacciones del apartado 2 son las deducidas en los pasos y coinciden con el motor
  p.reacciones.forEach((u, j) => cerca(u.valor, r.reacciones[j].valor, 1e-12));
});

// mismo examen con otras letras y otro orden de creación
function permutado(spec, cargas) {
  const s = copia(spec);
  const letras = 'ZYXWVUTSRQPONM'.split('');
  const mapa = new Map(s.nudos.map((n, i) => [n[0], letras[i]]));
  s.nudos = s.nudos.map((n) => [mapa.get(n[0]), n[1], n[2]]).reverse();
  s.barras = s.barras.map((b) => [mapa.get(b[1]), mapa.get(b[0])]).reverse();
  s.apoyos = s.apoyos.map((a) => [mapa.get(a[0]), ...a.slice(1)]).reverse();
  s.cargas = (cargas || s.cargas).map((c) => [mapa.get(c[0]) || c[0], ...c.slice(1)]);
  return s;
}

prueba('letras y orden de creación cambiados: mismas partes y mismos valores', () => {
  const a = preparar(EJEMPLOS[EX]), b = preparar(permutado(EJEMPLOS[EX]));
  assert.strictEqual(b.p.metodo, 'cuerpos');
  const va = valores(a.e, a.p), vb = valores(b.e, b.p);
  Object.keys(va).forEach((k) => cerca(vb[k], va[k], 1e-12, k));
  assert.strictEqual(b.p.cuerpos.pasos.length, 7);
});

prueba('carga horizontal de 6 kN en (8, 6): D trabaja', () => {
  const s = copia(EJEMPLOS[EX]);
  s.cargas.push(['G', 6, 0]);   // G = (8, 6) en el ejemplo
  assert.deepStrictEqual(s.nudos.find((n) => n[0] === 'G').slice(1), [8, 6]);
  for (const spec of [s, permutado(s)]) {
    const { e, r, p } = preparar(spec);
    assert.strictEqual(p.metodo, 'cuerpos');
    const v = valores(e, p);
    const ref = { Bx: 5, By: 15, Cx: -11, Cy: 15, Dx: -12, Ex: 1, Ey: 15, Ax: 5, Ay: 15 };
    Object.keys(ref).forEach((k) => cerca(v[k], ref[k], 1e-12, k));
    assert.ok(p.cuerpos.difMotor < 1e-12 && p.cuerpos.difBarras < 1e-12);
    void r;
  }
});

prueba('presentación: conjunto, tabla, tres diagramas, pasos y comprobación', () => {
  const { e, r, p } = preparar(EJEMPLOS[EX]);
  const h = R.equilibrioHTML(e, r, p);
  assert.ok(/class="cpo-conj"/.test(h) && /class="tab cpo-tab"/.test(h));
  assert.strictEqual((h.match(/class="cpo-fig /g) || []).length, 3);
  assert.strictEqual((h.match(/class="paso conesq cpo-paso"/g) || []).length, 7);
  assert.ok(/5 componentes de reacción exteriores/.test(h));
  assert.ok(/9 ecuaciones \(tres por cuerpo\) para 9 incógnitas/.test(h));
  const B = nombre(e, 2, 6), C = nombre(e, 14, 6);
  const txt = h.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  assert.ok(txt.includes(`ΣM${B} = 0: ${C}y·12,00 − 30,00·6,00 = 0`), 'paso 1 escrito');
  assert.ok(txt.includes(`Despeje: ${C}y = 180,00 / 12,00`));
  assert.ok(txt.includes(`${C}y = 15,00 kN · hacia arriba ↑ sobre el cuerpo central`));
  assert.ok(/es nula con este caso de carga/.test(txt), 'D nula en este caso de carga');
  assert.ok(!/NaN|undefined|−0,00/.test(txt));
  assert.strictEqual((txt.match(/✗/g) || []).length, 0);
  // los esquemas con valores tienen su versión sin valores (Ocultar resultados)
  const pasos = h.split('class="paso conesq cpo-paso"').slice(1);
  pasos.slice(1).forEach((x) => assert.ok(/class="rvw"/.test(x), 'esquema doble'));
  pasos.forEach((x) => { const plan = (x.match(/<div class="rv-plan">([\s\S]*?)<\/div><div class="rv-real">/) || [])[1]; if (plan) assert.ok(!/kN/.test(plan), 'el planteamiento no lleva valores'); });
  const fin = R.reaccionesFinales(p, e);
  assert.ok(/Fuerzas en las articulaciones interiores/.test(fin));
});

prueba('no aplicable: una sola articulación, apoyo en la articulación, ejemplos anteriores', () => {
  EJEMPLOS.forEach((ej, i) => {
    if (i === EX) return;
    const e = M.desdeEjemplo(ej), r = Calculo.calcular(e);
    if (!r.valido) return;
    const p = Eq.procedimiento(e, r);
    assert.notStrictEqual(p.metodo, 'cuerpos', 'ejemplo ' + i);
  });
  // triarticulada (una articulación): sigue el procedimiento de las rótulas
  const tri = EJEMPLOS.findIndex((x) => /triarticulad/i.test(x.nombre));
  if (tri >= 0) { const { p } = preparar(EJEMPLOS[tri]); assert.strictEqual(p.metodo, 'rotulas'); }
  // cuerpo izquierdo unido al central por una barra más (dos partes): no es aplicable
  const s = copia(EJEMPLOS[EX]);
  s.barras = s.barras.filter((b) => !(b[0] === 'F' && b[1] === 'I'));
  s.barras.push(['P', 'F']);
  const e = M.desdeEjemplo(s), r = Calculo.calcular(e);
  if (r.valido) {
    const p = Eq.procedimiento(e, r);
    assert.notStrictEqual(p.metodo, 'cuerpos');
  }
  assert.ok(!Cu.descomponer(e).ok);
});

prueba('descomposición independiente del motor: sin axiles ni reacciones', () => {
  const e = M.desdeEjemplo(EJEMPLOS[EX]);
  const d = Cu.descomponer(e);
  assert.ok(d.ok);
  // girar el dibujo 90° no cambia las partes (solo sus nombres de presentación)
  const s = copia(EJEMPLOS[EX]);
  s.nudos = s.nudos.map(([n, x, y]) => [n, -y, x]);
  const d2 = Cu.descomponer(M.desdeEjemplo(s));
  assert.ok(d2.ok);
  assert.deepStrictEqual(d2.partes.map((x) => x.ids.size).sort(), [4, 4, 8]);
});

console.log(`${ok} pruebas del equilibrio por cuerpos superadas.`);
