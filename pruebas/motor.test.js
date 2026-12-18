/* Pruebas del motor de cálculo (sin navegador), con resultados conocidos
   obtenidos a mano (equilibrio de nudos, método de las secciones y equilibrio
   global), independientes del motor.
   Ejecutar desde la carpeta de la aplicación:  node pruebas/motor.test.js */
'use strict';

const assert = require('assert');
const Motor = require('../js/nucleo/motor.js');
const M = require('../js/editor/modelo.js');
const Iso = require('../js/didactica/isostatismo.js');
const Calculo = require('../js/didactica/calculo.js');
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
const GR = Math.PI / 180;

// Constructor compacto de modelos: nudos {A: [x, y]}, barras 'AB AC', apoyos {A: 'fijo', B: 90}, cargas [['C', P, θ]].
function modelo(nudos, barras, apoyos, cargas) {
  const nombres = Object.keys(nudos);
  const k = (n) => nombres.indexOf(n);
  const reacciones = [];
  Object.entries(apoyos).forEach(([n, t]) => {
    if (t === 'fijo') { reacciones.push({ k: k(n), ux: 1, uy: 0 }); reacciones.push({ k: k(n), ux: 0, uy: 1 }); }
    else reacciones.push({ k: k(n), ux: Math.cos(t * GR), uy: Math.sin(t * GR) });
  });
  return {
    nombres,
    nudos: nombres.map((n) => ({ x: nudos[n][0], y: nudos[n][1] })),
    barras: barras.split(' ').map((s) => ({ a: k(s[0]), b: k(s[1]), nombre: s })),
    reacciones,
    cargas: (cargas || []).map(([n, P, t]) => ({ k: k(n), fx: P * Math.cos(t * GR), fy: P * Math.sin(t * GR) }))
  };
}
const axil = (m, s, nombre) => s.N[m.barras.findIndex((b) => b.nombre === nombre)];

// ---------- Resultados conocidos ----------

const TRI = { A: [0, 0], B: [8, 0], C: [4, 3] };

prueba('triángulo del enunciado: reacciones y axiles', () => {
  const m = modelo(TRI, 'AB AC BC', { A: 'fijo', B: 90 }, [['C', 10, -90]]);
  const s = Motor.resolver(m);
  assert.ok(s.valido);
  assert.strictEqual(s.C.tipo, 'isostatica');
  cerca(s.R[0], 0, 1e-9, 'RAx'); cerca(s.R[1], 5, 1e-9, 'RAy'); cerca(s.R[2], 5, 1e-9, 'RBy');
  cerca(axil(m, s, 'AC'), -8.333333, 1e-6); cerca(axil(m, s, 'BC'), -8.333333, 1e-6); cerca(axil(m, s, 'AB'), 6.666667, 1e-6);
  assert.deepStrictEqual(s.estados, ['traccion', 'compresion', 'compresion']);
  assert.strictEqual(s.metodoReacciones, 'global');
  assert.ok(s.comprobaciones.ok);
});

prueba('carga horizontal: tracción y compresión cambian de barra', () => {
  const m = modelo(TRI, 'AB AC BC', { A: 'fijo', B: 90 }, [['C', 10, 0]]);
  const s = Motor.resolver(m);
  cerca(s.R[0], -10); cerca(s.R[1], -3.75); cerca(s.R[2], 3.75);
  cerca(axil(m, s, 'AB'), 5); cerca(axil(m, s, 'AC'), 6.25); cerca(axil(m, s, 'BC'), -6.25);
  assert.ok(s.comprobaciones.ok);
});

prueba('carga inclinada (−60°)', () => {
  const m = modelo(TRI, 'AB AC BC', { A: 'fijo', B: 90 }, [['C', 10, -60]]);
  const s = Motor.resolver(m);
  cerca(s.R[0], -5); cerca(s.R[1], 2.45513, 1e-5); cerca(s.R[2], 6.20513, 1e-5);
  cerca(axil(m, s, 'AC'), -4.09188, 1e-5); cerca(axil(m, s, 'BC'), -10.34188, 1e-5); cerca(axil(m, s, 'AB'), 8.27350, 1e-5);
});

prueba('apoyo móvil inclinado (reacción a 120°)', () => {
  const m = modelo(TRI, 'AB AC BC', { A: 'fijo', B: 120 }, [['C', 10, -90]]);
  const s = Motor.resolver(m);
  cerca(s.R[2], 40 / (8 * Math.sin(60 * GR)), 1e-9, 'RB');
  cerca(s.R[0], 40 / (8 * Math.sin(60 * GR)) * 0.5, 1e-9, 'RAx');
  cerca(s.R[1], 5, 1e-9, 'RAy');
  cerca(axil(m, s, 'AC'), -25 / 3, 1e-9); cerca(axil(m, s, 'AB'), 20 / 3 - 2.886751, 1e-6);
});

prueba('barras verticales y horizontales; barras de esfuerzo nulo', () => {
  const m = modelo({ A: [0, 0], B: [4, 0], C: [4, 3] }, 'AB BC AC', { A: 'fijo', B: 90 }, [['C', 12, -90]]);
  const s = Motor.resolver(m);
  cerca(axil(m, s, 'BC'), -12); assert.strictEqual(axil(m, s, 'AB'), 0); assert.strictEqual(axil(m, s, 'AC'), 0);
  assert.deepStrictEqual(s.estados, ['nulo', 'compresion', 'nulo']);
  cerca(s.R[2], 12);
});

prueba('cercha simétrica de cuatro recuadros (método de las secciones a mano)', () => {
  const m = modelo({ A: [0, 0], B: [3, 0], C: [6, 0], D: [9, 0], E: [12, 0], F: [3, 3], G: [6, 3], H: [9, 3] },
    'AB BC CD DE FG GH AF BF BG CG DG DH EH', { A: 'fijo', E: 90 }, [['B', 10, -90], ['C', 10, -90], ['D', 10, -90]]);
  const s = Motor.resolver(m);
  cerca(s.R[1], 15); cerca(s.R[2], 15);
  cerca(axil(m, s, 'FG'), -15); cerca(axil(m, s, 'GH'), -15);
  cerca(axil(m, s, 'AB'), 15); cerca(axil(m, s, 'BC'), 20); cerca(axil(m, s, 'CD'), 20); cerca(axil(m, s, 'DE'), 15);
  cerca(axil(m, s, 'AF'), -15 * Math.SQRT2); cerca(axil(m, s, 'BF'), 15); cerca(axil(m, s, 'BG'), -5 * Math.SQRT2);
  cerca(axil(m, s, 'CG'), 10); cerca(axil(m, s, 'DG'), -5 * Math.SQRT2);
});

prueba('más de tres reacciones y globalmente isostática (arco triarticulado de dos barras)', () => {
  const m = modelo({ A: [0, 0], C: [3, 4], D: [6, 0] }, 'AC CD', { A: 'fijo', D: 'fijo' }, [['C', 10, -90]]);
  const s = Motor.resolver(m);
  assert.strictEqual(s.C.tipo, 'isostatica');
  assert.strictEqual(s.metodoReacciones, 'conjunto');
  cerca(axil(m, s, 'AC'), -6.25); cerca(axil(m, s, 'CD'), -6.25);
  cerca(s.R[0], 3.75); cerca(s.R[1], 5); cerca(s.R[2], -3.75); cerca(s.R[3], 5);
  assert.ok(s.comprobaciones.ok);
});

prueba('sin cargas: todo nulo y válido', () => {
  const m = modelo(TRI, 'AB AC BC', { A: 'fijo', B: 90 }, []);
  const s = Motor.resolver(m);
  assert.ok(s.valido);
  assert.ok(s.N.every((v) => v === 0) && s.R.every((v) => v === 0));
  assert.deepStrictEqual(s.estados, ['nulo', 'nulo', 'nulo']);
});

prueba('estructura asimétrica: resultados independientes del orden de nudos y barras y del sentido de dibujo', () => {
  const base = { A: [0, 0], B: [3, 0], C: [7, 0], D: [2, 2.5], E: [5.5, 3] };
  const m1 = modelo(base, 'AB BC AD DE EC DB BE', { A: 'fijo', C: 75 }, [['D', 7, -80], ['E', 4, 200]]);
  const s1 = Motor.resolver(m1);
  assert.ok(s1.valido && s1.comprobaciones.ok);
  // otro orden de nudos, otro orden de barras y barras dibujadas al revés
  const perm = { E: base.E, C: base.C, A: base.A, D: base.D, B: base.B };
  const m2 = modelo(perm, 'EB CE BD BA DA ED CB', { C: 75, A: 'fijo' }, [['E', 4, 200], ['D', 7, -80]]);
  const s2 = Motor.resolver(m2);
  const clave = (n) => n.split('').sort().join('');
  m1.barras.forEach((b, i) => {
    const j = m2.barras.findIndex((x) => clave(x.nombre) === clave(b.nombre));
    cerca(s2.N[j], s1.N[i], 1e-9, b.nombre);
  });
  // reacciones: A fija (x, y) y C móvil
  cerca(s2.R[1], s1.R[0], 1e-9); cerca(s2.R[2], s1.R[1], 1e-9); cerca(s2.R[0], s1.R[2], 1e-9);
});

prueba('simetría: cargas simétricas dan esfuerzos simétricos (celosía Warren)', () => {
  const m = modelo({ A: [0, 0], B: [4, 0], C: [8, 0], D: [12, 0], E: [2, 3], F: [6, 3], G: [10, 3] },
    'AB BC CD EF FG AE EB BF FC CG GD', { A: 'fijo', D: 90 }, [['E', 5, -90], ['F', 5, -90], ['G', 5, -90]]);
  const s = Motor.resolver(m);
  cerca(axil(m, s, 'AE'), axil(m, s, 'GD'), 1e-9);
  cerca(axil(m, s, 'EB'), axil(m, s, 'CG'), 1e-9);
  cerca(axil(m, s, 'AB'), axil(m, s, 'CD'), 1e-9);
  cerca(s.R[1], 7.5); cerca(s.R[2], 7.5);
});

// ---------- Clasificación ----------

prueba('mecanismo interno: recuadro sin diagonal', () => {
  const C = Motor.clasificar(modelo({ A: [0, 0], B: [4, 0], C: [4, 3], D: [0, 3] }, 'AB BC CD DA', { A: 'fijo', B: 90 }));
  assert.strictEqual(C.tipo, 'mecanismo');
  assert.deepStrictEqual([C.m, C.h, C.mInt, C.mExt], [1, 0, 1, 0]);
});

prueba('mecanismo externo: dos apoyos móviles paralelos', () => {
  const C = Motor.clasificar(modelo(TRI, 'AB AC BC', { A: 90, B: 90 }));
  assert.strictEqual(C.tipo, 'mecanismo');
  assert.deepStrictEqual([C.m, C.h, C.mInt, C.mExt], [1, 0, 0, 1]);
});

prueba('hiperestática externa e internamente (las diagonales que se cruzan sin nudo no se unen)', () => {
  let C = Motor.clasificar(modelo(TRI, 'AB AC BC', { A: 'fijo', B: 'fijo' }));
  assert.strictEqual(C.tipo, 'hiperestatica');
  assert.deepStrictEqual([C.m, C.h, C.hInt, C.hExt], [0, 1, 0, 1]);
  C = Motor.clasificar(modelo({ A: [0, 0], B: [4, 0], C: [4, 3], D: [0, 3] }, 'AB BC CD DA AC BD', { A: 'fijo', B: 90 }));
  assert.strictEqual(C.tipo, 'hiperestatica');
  assert.deepStrictEqual([C.m, C.h, C.hInt, C.hExt], [0, 1, 1, 0]);
  assert.strictEqual(Motor.resolver(modelo(TRI, 'AB AC BC', { A: 'fijo', B: 'fijo' }, [['C', 10, -90]])).valido, false);
});

prueba('b + r = 2n pero inestable: tres apoyos móviles paralelos y recuadro con dos diagonales mal apoyado', () => {
  let C = Motor.clasificar(modelo(TRI, 'AB AC BC', { A: 90, B: 90, C: 90 }));
  assert.ok(C.cumpleRecuento);
  assert.strictEqual(C.tipo, 'mixta');
  assert.deepStrictEqual([C.m, C.h, C.mExt, C.hExt], [1, 1, 1, 1]);
  C = Motor.clasificar(modelo({ A: [0, 0], B: [4, 0], C: [4, 3], D: [0, 3], E: [8, 0], F: [8, 3] },
    'AB BC CD DA AC BD BE CF EF', { A: 'fijo', E: 90 }));
  assert.ok(C.cumpleRecuento);
  assert.strictEqual(C.tipo, 'mixta');
  assert.deepStrictEqual([C.mInt, C.hInt], [1, 1]);
  assert.strictEqual(Motor.resolver(modelo(TRI, 'AB AC BC', { A: 90, B: 90, C: 90 }, [['C', 1, -90]])).valido, false);
});

prueba('reacciones concurrentes: tres reacciones que pasan por un punto', () => {
  // A fijo y B con reacción que pasa por A (horizontal): concurrentes en A
  const m = modelo(TRI, 'AB AC BC', { A: 'fijo', B: 0 });
  const C = Motor.clasificar(m);
  assert.strictEqual(C.tipo, 'mixta');
  assert.ok(Motor.validar(m).some((v) => v.codigo === 'reacciones-concurrentes'));
});

prueba('próxima a un mecanismo: triángulo casi plano', () => {
  const C = Motor.clasificar(modelo({ A: [0, 0], B: [8, 0], C: [4, 0.005] }, 'AB AC BC', { A: 'fijo', B: 90 }));
  assert.strictEqual(C.tipo, 'isostatica');
  assert.ok(C.casiMecanismo);
  assert.ok(!Motor.clasificar(modelo(TRI, 'AB AC BC', { A: 'fijo', B: 90 })).casiMecanismo);
});

prueba('la clasificación no depende de las cargas', () => {
  const g = { A: [0, 0], B: [4, 0], C: [4, 3], D: [0, 3] };
  const a = Motor.clasificar(modelo(g, 'AB BC CD DA', { A: 'fijo', B: 90 }, []));
  const b = Motor.clasificar(modelo(g, 'AB BC CD DA', { A: 'fijo', B: 90 }, [['D', 5, 0], ['C', 7, -90]]));
  assert.deepStrictEqual([a.tipo, a.m, a.h], [b.tipo, b.m, b.h]);
});

// ---------- Validación ----------

prueba('validación: barra nula, barras repetidas, nudos coincidentes, nudo aislado, partes separadas', () => {
  let v = Motor.validar(modelo({ A: [0, 0], B: [0, 0], C: [4, 0] }, 'AB BC', { A: 'fijo', C: 90 })).map((x) => x.codigo);
  assert.ok(v.includes('barra-nula') && v.includes('nudos-coincidentes'));
  v = Motor.validar(modelo(TRI, 'AB AB BC AC', { A: 'fijo', B: 90 })).map((x) => x.codigo);
  assert.ok(v.includes('barra-duplicada'));
  v = Motor.validar(modelo({ A: [0, 0], B: [4, 0], C: [2, 2], D: [9, 9] }, 'AB BC CA', { A: 'fijo', B: 90 })).map((x) => x.codigo);
  assert.ok(v.includes('nudo-aislado'));
  const sep = modelo({ A: [0, 0], B: [2, 0], C: [1, 1], D: [5, 0], E: [7, 0], F: [6, 1] }, 'AB BC CA DE EF FD', { A: 'fijo', E: 90 });
  v = Motor.validar(sep).map((x) => x.codigo);
  assert.ok(v.includes('desconectada'));
  assert.strictEqual(Motor.clasificar(sep).tipo, 'mecanismo');
  v = Motor.validar(modelo({ A: [0, 0], B: [2, 0], C: [4, 0] }, 'AB BC', { A: 'fijo', C: 90 })).map((x) => x.codigo);
  assert.ok(v.includes('alineada'));
});

prueba('validación: sin apoyos y con pocas reacciones', () => {
  assert.ok(Motor.validar(modelo(TRI, 'AB AC BC', {})).some((x) => x.codigo === 'sin-apoyos'));
  assert.ok(Motor.validar(modelo(TRI, 'AB AC BC', { A: 90, B: 90 })).some((x) => x.codigo === 'pocas-reacciones'));
});

// ---------- Integración con el editor ----------

prueba('editor → motor: todos los ejemplos se calculan (salvo el mecanismo) y cumplen las comprobaciones', () => {
  EJEMPLOS.forEach((ej) => {
    const r = Calculo.calcular(M.desdeEjemplo(ej));
    if (/mecanismo/.test(ej.nombre)) { assert.ok(!r.valido); return; }
    assert.ok(r.valido, ej.nombre);
    assert.ok(r.comprobaciones.ok, ej.nombre);
  });
});

prueba('editor → motor: al estropear la estructura desaparecen los resultados', () => {
  const e = M.desdeEjemplo(EJEMPLOS[0]);
  assert.ok(Calculo.calcular(e).valido);
  M.eliminarBarra(e, e.barras[0].id, true);
  const r = Calculo.calcular(e);
  assert.ok(!r.valido);
  assert.ok(/mecanismo/.test(r.motivo));
  const d = Iso.diagnostico(e);
  assert.strictEqual(d.clase, 'err');
});

prueba('editor → motor: apoyo y carga en ejes locales dan el mismo resultado que en globales', () => {
  const e = M.desdeEjemplo(EJEMPLOS[4]);
  const r0 = Calculo.calcular(e);
  const c = e.cargas[0];
  M.referirA(e, c.id, M.barrasDe(e, c.nudo)[0].id);
  M.actualizarLocales(e);
  const r1 = Calculo.calcular(e);
  r0.barras.forEach((b, i) => cerca(r1.barras[i].N, b.N, 1e-9));
});

prueba('carga colineal con una de las dos barras de un nudo: la otra no trabaja (aunque el ángulo se escriba con dos decimales)', () => {
  const e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0).id, b = M.anadirNudo(e, 4, 0).id, c = M.anadirNudo(e, 2, 3).id;
  [[a, b], [b, c], [c, a]].forEach(([i, j]) => M.anadirBarra(e, i, j));
  M.ponerApoyo(e, a, 'fijo', 90); M.ponerApoyo(e, b, 'movil', 90);
  M.anadirCarga(e, c, 10, -123.69);   // dirección de C hacia A: atan2(−3, −2) = −123,690067…°
  const r = Calculo.calcular(e);
  const est = Object.fromEntries(r.barras.map((x) => [x.nombre, x.estado]));
  assert.strictEqual(est.BC, 'nulo');
  assert.strictEqual(est.AB, 'nulo');
  assert.strictEqual(est.CA, 'compresion');
  assert.ok(r.comprobaciones.ok);
});

// Arco de dos barras biapoyado (luz 8) cuyo nudo central baja hasta la recta de los apoyos.
const arco = (h, cargas) => ({ nudos: [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 4, y: h }], barras: [{ a: 0, b: 2 }, { a: 2, b: 1 }],
  reacciones: [{ k: 0, ux: 1, uy: 0 }, { k: 0, ux: 0, uy: 1 }, { k: 1, ux: 1, uy: 0 }, { k: 1, ux: 0, uy: 1 }], cargas: cargas || [] });

prueba('aproximación progresiva a una forma crítica: isostática → próxima a inestable → forma crítica', () => {
  // amplificación geométrica (fuerza unidad en el nudo central): N = 1 / (2 sen θ), creciente al bajar
  let previa = 0;
  const tipos = [3, 2, 1, 0.5, 0.3, 0.2, 0.15, 0.1, 0.05, 0.01].map((h) => {
    const C = Motor.clasificar(arco(h));
    assert.strictEqual(C.tipo, 'isostatica', `h = ${h}`);
    assert.ok(C.amplificacion > previa, 'crece al acercarse');
    previa = C.amplificacion;
    return C.casiMecanismo;
  });
  assert.deepStrictEqual(tipos, [false, false, false, false, false, true, true, true, true, true]);
  const F = Motor.clasificar(arco(0));
  assert.strictEqual(F.tipo, 'mixta');
  assert.ok(F.cumpleRecuento && !F.casiMecanismo);
  // apoyo móvil que gira hasta que su reacción pasa por el apoyo fijo (reacciones concurrentes)
  const giro = (t) => {
    const r = t * Math.PI / 180;
    return Motor.clasificar({ nudos: [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 4, y: 3 }], barras: [{ a: 0, b: 1 }, { a: 1, b: 2 }, { a: 2, b: 0 }],
      reacciones: [{ k: 0, ux: 1, uy: 0 }, { k: 0, ux: 0, uy: 1 }, { k: 1, ux: Math.cos(r), uy: Math.sin(r) }], cargas: [] });
  };
  assert.deepStrictEqual([90, 30, 10, 4, 2].map((t) => giro(t).casiMecanismo), [false, false, false, true, true]);
  assert.notStrictEqual(giro(0).tipo, 'isostatica');
  // los ejemplos de la biblioteca no dan el aviso
  EJEMPLOS.forEach((ej) => assert.ok(!Iso.diagnostico(M.desdeEjemplo(ej)).C.casiMecanismo, ej.nombre));
});

prueba('la advertencia depende de la geometría y de los apoyos, no de las cargas; permite el cálculo', () => {
  const a = Motor.clasificar(arco(0.1, [{ k: 2, fx: 0, fy: -1 }]));
  const b = Motor.clasificar(arco(0.1, [{ k: 2, fx: 300, fy: -5000 }]));
  assert.strictEqual(a.amplificacion, b.amplificacion);
  assert.ok(a.casiMecanismo && b.casiMecanismo);
  const r = Motor.resolver(arco(0.1, [{ k: 2, fx: 0, fy: -10 }]));
  assert.ok(r.valido && r.comprobaciones.ok);
  cerca(r.N[0], -10 / (2 * Math.sin(Math.atan(0.1 / 4))), 1e-6);
  const e = M.desdeEjemplo(EJEMPLOS[0]);
  const c = e.nudos.find((n) => n.nombre === 'C');
  c.y = 0.05;
  const d = Iso.diagnostico(e);
  assert.strictEqual(d.tipo, 'isostatica');
  assert.ok(d.avisos.includes('Advertencia: la geometría de la estructura está próxima a una configuración inestable.'));
  assert.ok(Calculo.calcular(e).valido);
});

prueba('inestable y con redundancias sin cumplir b + r = 2n', () => {
  // triángulo con dos apoyos fijos (sobra un vínculo) y una cadena de dos barras colgando de C (se mueve)
  const m = {
    nudos: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 3 }, { x: 5, y: 4 }, { x: 8, y: 4 }],
    barras: [{ a: 0, b: 1 }, { a: 1, b: 2 }, { a: 2, b: 0 }, { a: 2, b: 3 }, { a: 3, b: 4 }],
    reacciones: [{ k: 0, ux: 1, uy: 0 }, { k: 0, ux: 0, uy: 1 }, { k: 1, ux: 1, uy: 0 }, { k: 1, ux: 0, uy: 1 }], cargas: []
  };
  const C = Motor.clasificar(m);
  assert.strictEqual(C.tipo, 'mixta');
  assert.ok(!C.cumpleRecuento);
  assert.strictEqual(C.m, 2); assert.strictEqual(C.h, 1);
  assert.strictEqual(C.mInt, 2); assert.strictEqual(C.hExt, 1);
  assert.ok(!Motor.resolver(m).valido);
});

prueba('una fuerza pequeña pero real no se toma como nula, aunque otras sean enormes', () => {
  // triángulo casi plano (axiles ≈ 2000 kN con 10 kN) y otro triángulo ABD debajo con 0,05 kN en D
  const base = (cargas) => ({
    nudos: [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 4, y: 0.001 }, { x: 8, y: -2 }],
    barras: [{ a: 0, b: 1 }, { a: 1, b: 2 }, { a: 2, b: 0 }, { a: 1, b: 3 }, { a: 0, b: 3 }],
    reacciones: [{ k: 0, ux: 1, uy: 0 }, { k: 0, ux: 0, uy: 1 }, { k: 1, ux: 0, uy: 1 }], cargas
  });
  const r = Motor.resolver(base([{ k: 2, fx: 0, fy: -10 }, { k: 3, fx: 0.05, fy: 0 }]));
  const solo = Motor.resolver(base([{ k: 3, fx: 0.05, fy: 0 }]));
  assert.ok(r.valido && r.comprobaciones.ok);
  assert.ok(Math.max(...r.N.map(Math.abs)) > 1000);
  [3, 4].forEach((i) => {
    assert.ok(Math.abs(solo.N[i]) > 0.01);
    assert.notStrictEqual(r.estados[i], 'nulo');
    cerca(r.N[i], solo.N[i], 1e-6);
  });
});

prueba('ejemplo de cubierta: reacciones calculadas a mano (ΣM en A, ΣFx, ΣFy)', () => {
  // cargas: D 5 kN ↓ (x = 2), F 10 kN ↓ (x = 4) y 3 kN → (y = 3), E 5 kN ↓ (x = 6); móvil en C (x = 8) a 60°
  // ΣM_A: 8·RC·sen 60° − (5·2 + 10·4 + 5·6) − 3·3 = 0  →  RC = 89 / (8 sen 60°)
  const r = Calculo.calcular(M.desdeEjemplo(EJEMPLOS[4]));
  const R = Object.fromEntries(r.reacciones.map((x) => [x.nombre, x.valor]));
  const RC = 89 / (8 * Math.sin(Math.PI / 3));
  cerca(R.RC, RC, 1e-9);
  cerca(R.RAx, -3 - RC * Math.cos(Math.PI / 3), 1e-9);
  cerca(R.RAy, 20 - 89 / 8, 1e-9);
  assert.ok(r.comprobaciones.ok);
});

console.log(`${ok} pruebas del motor superadas${process.exitCode ? ', con fallos' : ''}.`);
