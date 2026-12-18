/* Pruebas de la fase 3 (sin navegador): formato de los axiles, superposición de
   resultados sobre el dibujo (estados, colores, grosores, ocultar) y procedimiento
   de equilibrio global (correspondencia entre términos, signos y valores).
   Ejecutar desde la carpeta de la aplicación:  node pruebas/resultados.test.js */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
const Calculo = require('../js/didactica/calculo.js');
const Eq = require('../js/didactica/equilibrio.js');
const R = require('../js/graficos/resultados.js');
const EJEMPLOS = require('../datos/ejemplos.js');

let ok = 0;
function prueba(nombre, fn) {
  try {
    fn();
    ok += 1;
  } catch (err) {
    console.error('✗ ' + nombre + '\n  ' + err.message);
    process.exitCode = 1;
  }
}
const cerca = (a, b, tol, txt) => assert.ok(Math.abs(a - b) <= (tol || 1e-6), `${txt || ''} ${a} ≠ ${b}`);
const TODO = { mostrar: true, colores: true, valores: true, grosor: true };
const ejemplo = (i) => M.desdeEjemplo(EJEMPLOS[i]);
const validos = EJEMPLOS.map((_, i) => i).filter((i) => Calculo.calcular(ejemplo(i)).valido);

// ---------------------------------------------------------------------
prueba('formato de N: signo, dos decimales y coma', () => {
  assert.strictEqual(R.fmtN(6.666667, 'traccion'), '+6,67');
  assert.strictEqual(R.fmtN(-8.333333, 'compresion'), '−8,33');
  assert.strictEqual(R.fmtN(-21.2132, 'compresion'), '−21,21');
  assert.strictEqual(R.fmtN(0, 'nulo'), '0,00');
});

prueba('un axil no nulo demasiado pequeño para dos decimales no se escribe como nulo', () => {
  [0.004, -0.0004, 3e-5, -2e-8].forEach((v) => {
    const t = R.fmtN(v, v > 0 ? 'traccion' : 'compresion');
    assert.ok(!/^[+−]?0,00$/.test(t), `${v} → ${t}`);
    assert.strictEqual(t[0], v > 0 ? '+' : '−', `signo de ${v}`);
  });
});

prueba('superposición: estado, clase y grosor de cada barra coinciden con el motor', () => {
  validos.forEach((i) => {
    const e = ejemplo(i), r = Calculo.calcular(e);
    const sup = R.superposicion(e, r, TODO);
    const nmax = Math.max(...r.barras.map((b) => Math.abs(b.N)));
    r.barras.forEach((x) => {
      const est = sup.barra(M.barra(e, x.id));
      assert.strictEqual(est.cls, 'est-' + x.estado, `${EJEMPLOS[i].nombre} ${x.nombre}`);
      assert.ok(est.ancho >= R.GROSOR_MIN - 1e-9 && est.ancho <= R.GROSOR_MAX + 1e-9, 'grosor acotado');
      if (x.estado === 'nulo') assert.strictEqual(est.ancho, R.GROSOR_MIN);
      if (Math.abs(x.N) === nmax) cerca(est.ancho, R.GROSOR_MAX, 1e-9);
    });
    // grosor creciente con |N|
    const orden = r.barras.slice().sort((a, b) => Math.abs(a.N) - Math.abs(b.N)).map((x) => sup.barra(M.barra(e, x.id)).ancho);
    orden.forEach((w, k) => { if (k) assert.ok(w >= orden[k - 1] - 1e-9); });
  });
});

prueba('ejemplo con barras nulas: el estado es «nulo» y se rotula 0,00, sin signo', () => {
  const i = validos.find((k) => Calculo.calcular(ejemplo(k)).barras.some((x) => x.estado === 'nulo'));
  assert.ok(i !== undefined, 'algún ejemplo tiene barras nulas');
  const r = Calculo.calcular(ejemplo(i));
  r.barras.filter((x) => x.estado === 'nulo').forEach((x) => assert.strictEqual(R.fmtN(x.N, x.estado), '0,00'));
  assert.match(R.tabla(r, null), /Nula/);
});

prueba('sin colores ni grosor: barras neutras y grosor normal; ocultar resultados no deja nada', () => {
  const e = ejemplo(validos[0]), r = Calculo.calcular(e);
  const sup = R.superposicion(e, r, { mostrar: true, colores: false, valores: true, grosor: false });
  const est = sup.barra(e.barras[0]);
  assert.strictEqual(est.cls, 'est-neutro');
  assert.strictEqual(est.ancho, null);
  assert.strictEqual(R.superposicion(e, r, { ...TODO, mostrar: false }), null);
  assert.strictEqual(R.leyenda({ ...TODO, mostrar: false }), '');
});

prueba('estructura no resoluble: no hay superposición de resultados', () => {
  const i = EJEMPLOS.findIndex((ej) => /mecanismo/i.test(ej.nombre));
  const e = ejemplo(i), r = Calculo.calcular(e);
  assert.strictEqual(r.valido, false);
  assert.strictEqual(R.superposicion(e, r, TODO), null);
});

// ---------------------------------------------------------------------
// Equilibrio global: cada ecuación escrita suma cero con las reacciones del motor, y el signo
// escrito de cada término es el de su contribución (correspondencia dibujo ↔ ecuación).
function revisarEcuacion(ec, txt) {
  cerca(ec.suma, 0, 1e-6 * Math.max(1, ...ec.terminos.map((t) => Math.abs(t.inc ? t.coef * t.inc.valor : t.valor))), txt + ' suma');
  ec.terminos.forEach((t) => {
    const c = t.inc ? t.coef : t.valor;
    assert.strictEqual(t.signo, Math.sign(c), `${txt}: signo de ${t.simb}`);
  });
}

prueba('equilibrio global de los ejemplos: ΣM, ΣFy, ΣFx y comprobación suman cero', () => {
  validos.forEach((i) => {
    const e = ejemplo(i), r = Calculo.calcular(e);
    const p = Eq.procedimiento(e, r);
    if (p.metodo === 'conjunto' || p.metodo === 'cuerpos') return;   // por cuerpos: pruebas/cuerpos.test.js
    p.pasos.forEach((s) => revisarEcuacion(s.ec, `${EJEMPLOS[i].nombre} · ${s.titulo}`));
    revisarEcuacion(p.comprobacion, `${EJEMPLOS[i].nombre} · comprobación`);
    // cada reacción se obtiene en algún paso, con el valor del motor
    const resueltas = p.pasos.flatMap((s) => s.resueltas || []);
    r.reacciones.forEach((u) => {
      const k = resueltas.find((x) => x.nombre === u.nombre);
      assert.ok(k, `${u.nombre} resuelta`);
      cerca(k.valor, u.valor, 1e-9);
    });
  });
});

prueba('triángulo del enunciado: ΣMA da RB = 5; ΣFy, RAy = 5; ΣFx, RAx = 0', () => {
  const e = M.estadoVacio();
  const A = M.anadirNudo(e, 0, 0).id, B = M.anadirNudo(e, 8, 0).id, C = M.anadirNudo(e, 4, 3).id;
  M.anadirBarra(e, A, B); M.anadirBarra(e, B, C); M.anadirBarra(e, C, A);
  M.ponerApoyo(e, A, 'fijo'); M.ponerApoyo(e, B, 'movil', 90);
  M.anadirCarga(e, C, 10, 270);
  const r = Calculo.calcular(e);
  const p = Eq.procedimiento(e, r);
  assert.strictEqual(p.metodo, 'global');
  assert.deepStrictEqual(p.pasos.map((s) => s.resueltas.map((x) => x.nombre).join()), ['RB', 'RAy', 'RAx']);
  cerca(p.pasos[0].resueltas[0].valor, 5); cerca(p.pasos[1].resueltas[0].valor, 5); cerca(p.pasos[2].resueltas[0].valor, 0);
  assert.match(p.pasos[0].titulo, /ΣM.*A/);
});

prueba('más de tres reacciones: se separa por la rótula (arco triarticulado de dos barras)', () => {
  const e = M.estadoVacio();
  const A = M.anadirNudo(e, 0, 0).id, B = M.anadirNudo(e, 2, 3).id, C = M.anadirNudo(e, 4, 0).id;
  M.anadirBarra(e, A, B); M.anadirBarra(e, B, C);
  M.ponerApoyo(e, A, 'fijo'); M.ponerApoyo(e, C, 'fijo');
  M.anadirCarga(e, B, 10, 270);
  const r = Calculo.calcular(e);
  assert.ok(r.valido);
  const p = Eq.procedimiento(e, r);
  assert.strictEqual(p.metodo, 'rotulas');
  assert.deepStrictEqual(p.rotulas, [{ rotula: 'B', partes: ['AB', 'BC'] }]);
  p.pasos.forEach((s) => revisarEcuacion(s.ec, 'arco · ' + s.titulo));
  revisarEcuacion(p.comprobacion, 'arco · comprobación');
  assert.ok(p.pasos.some((s) => s.trozo && /Rótula en B/.test(s.titulo)), 'ecuación de la rótula');
  const resueltas = p.pasos.flatMap((s) => s.resueltas);
  assert.strictEqual(resueltas.length, 4);
  r.reacciones.forEach((u) => cerca(resueltas.find((x) => x.nombre === u.nombre).valor, u.valor, 1e-9));
  const html = R.equilibrioHTML(e, r, p);
  assert.match(html, /se separa por su rótula/);
  assert.match(html, /cr-bd/, 'la otra parte a trazos');
  assert.match(html, /Comprobación: ΣM/);
});

prueba('apoyos a distinta altura: dos ecuaciones con dos incógnitas (ΣM global y rótula)', () => {
  const e = M.estadoVacio();
  const A = M.anadirNudo(e, 0, 0).id, B = M.anadirNudo(e, 2, 3).id, C = M.anadirNudo(e, 4, 1).id;
  M.anadirBarra(e, A, B); M.anadirBarra(e, B, C);
  M.ponerApoyo(e, A, 'fijo'); M.ponerApoyo(e, C, 'fijo');
  M.anadirCarga(e, B, 10, 270);
  const r = Calculo.calcular(e), p = Eq.procedimiento(e, r);
  assert.strictEqual(p.metodo, 'rotulas');
  assert.strictEqual(p.pasos[0].resueltas.length, 0);
  assert.strictEqual(p.pasos[1].resueltas.length, 2);
  assert.match(p.pasos[0].nota, /se resuelve junto con la ecuación siguiente/);
  p.pasos.forEach((s) => revisarEcuacion(s.ec, s.titulo));
  assert.strictEqual(p.pasos.flatMap((s) => s.resueltas).length, 4);
});

prueba('triarticulada con apoyos móviles (caso del profesor): valores calculados a mano', () => {
  // A fijo, B y D móviles verticales, rótula en F; P1 = 10 kN ↓ en E, P2 = 10 kN ← en G.
  // Parte derecha (CDFG): ΣMF = 0 → P2 pasa por F (brazo 0) → RD = 0; la rótula empuja
  // a la parte izquierda con 10 kN ←. Parte izquierda: ΣMA → RB = 0; ΣFy → RAy = 10;
  // ΣFx → RAx = 10. Nudos: G → FG = −10; F → BF = 0, EF = −10; E → AE = −10√2, BE = 0;
  // B → AB = 0; C y D → CF = CG = CD = DG = 0.
  const e = M.estadoVacio();
  const n = {};
  [['A', 0, 0], ['B', 3, 0], ['C', 9, 0], ['D', 12, 0], ['E', 3, 3], ['F', 6, 3], ['G', 9, 3]].forEach(([k, x, y]) => { n[k] = M.anadirNudo(e, x, y, k).id; });
  'AB AE BE BF EF FG CF CG DG CD'.split(' ').forEach((s) => M.anadirBarra(e, n[s[0]], n[s[1]]));
  M.ponerApoyo(e, n.A, 'fijo'); M.ponerApoyo(e, n.B, 'movil', 90); M.ponerApoyo(e, n.D, 'movil', 90);
  M.anadirCarga(e, n.E, 10, -90); M.anadirCarga(e, n.G, 10, 180);
  const r = Calculo.calcular(e);
  assert.ok(r.valido);
  const R0 = Object.fromEntries(r.reacciones.map((u) => [u.nombre, u.valor]));
  cerca(R0.RAx, 10); cerca(R0.RAy, 10); cerca(R0.RB, 0); cerca(R0.RD, 0);
  const N = Object.fromEntries(r.barras.map((b) => [b.nombre, b.N]));
  cerca(N.AE, -10 * Math.SQRT2); cerca(N.EF, -10); cerca(N.FG, -10);
  ['AB', 'BE', 'BF', 'CF', 'CG', 'DG', 'CD'].forEach((k) => cerca(N[k], 0));
  const p = Eq.procedimiento(e, r);
  assert.strictEqual(p.metodo, 'rotulas');
  p.pasos.forEach((s) => revisarEcuacion(s.ec, s.titulo));
  assert.match(p.pasos[0].titulo, /Rótula en F.*derecha/);
});

prueba('sin rótula que separe la estructura: se dice y no se plantea el procedimiento', () => {
  // dos triángulos unidos por dos barras cruzadas, cada uno con un apoyo fijo: cuatro reacciones
  const e = M.estadoVacio();
  const n = (x, y) => M.anadirNudo(e, x, y).id;
  const A = n(0, 0), D = n(2, 0), E = n(1, 2), B = n(6, 0), G = n(4, 0), F = n(5, 2);
  [[A, D], [A, E], [D, E], [B, G], [B, F], [G, F], [E, G], [D, F]].forEach(([a, b]) => M.anadirBarra(e, a, b));
  M.ponerApoyo(e, A, 'fijo'); M.ponerApoyo(e, B, 'fijo');
  M.anadirCarga(e, E, 10, 270);
  const r = Calculo.calcular(e);
  assert.ok(r.valido, r.motivo);
  const p = Eq.procedimiento(e, r);
  assert.strictEqual(p.metodo, 'conjunto');
  assert.ok(!p.pasos);
  p.comprobacion.forEach((ec) => revisarEcuacion(ec, 'dos triángulos · ' + ec.lhs));
  const html = R.equilibrioHTML(e, r, p);
  assert.match(html, /no se pueden obtener solo con el equilibrio global/);
  assert.doesNotMatch(html, /Comprobación: ΣM/);
});

prueba('el sentido real de cada reacción concuerda con el signo de sus componentes', () => {
  validos.forEach((i) => {
    const e = ejemplo(i), r = Calculo.calcular(e);
    Eq.procedimiento(e, r).reacciones.forEach((u) => {
      const s = Eq.sentidoReal(u, 1e-9), fx = u.valor * u.ux, fy = u.valor * u.uy;
      if (Math.abs(u.valor) <= 1e-9) return assert.strictEqual(s, 'nula');
      if (Math.abs(fy) < 1e-9) assert.match(s, fx > 0 ? /derecha/ : /izquierda/, u.nombre);
      else if (Math.abs(fx) < 1e-9) assert.match(s, fy > 0 ? /arriba/ : /abajo/, u.nombre);
      else assert.match(s, u.valor > 0 ? /en el sentido supuesto/ : /contrario/, u.nombre);
    });
  });
});

console.log(process.exitCode ? 'Hay pruebas de resultados con fallos.' : `${ok} pruebas de resultados superadas.`);
