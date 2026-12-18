/* Pruebas del modelo del editor (sin navegador).
   Ejecutar desde la carpeta de la aplicación:  node pruebas/modelo.test.js */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
const EJEMPLOS = require('../datos/ejemplos.js');

const cercaN = (a, b) => assert.ok(Math.abs((((a - b) % 360) + 540) % 360 - 180) < 1e-6, `${a} ≠ ${b}`);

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

prueba('añadir nudos con letras consecutivas y rechazar un nudo repetido', () => {
  const e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0);
  const b = M.anadirNudo(e, 4, 0);
  assert.deepStrictEqual(e.nudos.map((n) => n.nombre), ['A', 'B']);
  const r = M.anadirNudo(e, 0, 0.0004);
  assert.ok(r.error && r.existente && r.id === a.id);
  assert.ok(b.id);
});

prueba('la letra libre reutiliza los huecos y sigue con A1 después de Z', () => {
  const e = M.estadoVacio();
  for (let i = 0; i < 27; i += 1) M.anadirNudo(e, i, 0);
  assert.strictEqual(e.nudos[25].nombre, 'Z');
  assert.strictEqual(e.nudos[26].nombre, 'A1');
  M.eliminarNudo(e, e.nudos[2].id);       // C
  assert.strictEqual(M.nombreLibre(e), 'C');
});

prueba('coordenadas con coma decimal', () => {
  const e = M.estadoVacio();
  const r = M.anadirNudo(e, '2,5', '1,25');
  assert.ok(!r.error);
  assert.strictEqual(e.nudos[0].x, 2.5);
  assert.strictEqual(e.nudos[0].y, 1.25);
  assert.ok(M.moverNudo(e, r.id, 'a', 1).error);
});

prueba('mover un nudo y no dejarlo encima de otro', () => {
  const e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0).id;
  M.anadirNudo(e, 4, 0);
  assert.ok(!M.moverNudo(e, a, 1, 2).error);
  assert.deepStrictEqual([e.nudos[0].x, e.nudos[0].y], [1, 2]);
  assert.ok(M.moverNudo(e, a, 4, 0).error);
  assert.deepStrictEqual([e.nudos[0].x, e.nudos[0].y], [1, 2]);
});

prueba('renombrar nudos: formato y nombres únicos; la barra cambia de nombre', () => {
  const e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0).id;
  const b = M.anadirNudo(e, 4, 0).id;
  const ab = M.anadirBarra(e, a, b).id;
  assert.ok(M.renombrarNudo(e, a, 'b').error);
  assert.ok(M.renombrarNudo(e, a, '1A').error);
  assert.ok(!M.renombrarNudo(e, a, 'k').error);
  assert.strictEqual(M.nombreBarra(e, M.barra(e, ab)), 'KB');
});

prueba('barras: entre nudos distintos, sin repetir (en ningún sentido)', () => {
  const e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0).id;
  const b = M.anadirNudo(e, 4, 0).id;
  assert.ok(M.anadirBarra(e, a, a).error);
  assert.ok(M.anadirBarra(e, a, 'n99').error);
  const r = M.anadirBarra(e, a, b);
  assert.ok(!r.error);
  assert.strictEqual(M.nombreBarra(e, M.barra(e, r.id)), 'AB');
  assert.ok(M.anadirBarra(e, b, a).existente);
  assert.strictEqual(M.longitudBarra(e, M.barra(e, r.id)), 4);
  assert.ok(!M.eliminarBarra(e, r.id).error);
  assert.strictEqual(e.barras.length, 0);
});

prueba('eliminar un nudo elimina sus barras, su apoyo y sus cargas', () => {
  const e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0).id;
  const b = M.anadirNudo(e, 4, 0).id;
  const c = M.anadirNudo(e, 2, 2).id;
  M.anadirBarra(e, a, b); M.anadirBarra(e, b, c); M.anadirBarra(e, a, c);
  M.ponerApoyo(e, a, 'fijo'); M.ponerApoyo(e, b, 'movil', 90);
  M.anadirCarga(e, c, 10, -90); M.anadirCarga(e, a, 5, 0);
  M.eliminarNudo(e, a);
  assert.strictEqual(e.nudos.length, 2);
  assert.strictEqual(e.barras.length, 1);
  assert.strictEqual(e.apoyos.length, 1);
  assert.strictEqual(e.cargas.length, 1);
});

prueba('apoyos: fijo y móvil, uno por nudo, orientación entre 0 y 360°', () => {
  const e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0).id;
  const b = M.anadirNudo(e, 4, 0).id;
  assert.ok(M.ponerApoyo(e, a, 'empotramiento').error);
  const f = M.ponerApoyo(e, a, 'fijo').id;
  const m = M.ponerApoyo(e, b, 'movil', 90).id;
  assert.strictEqual(M.ponerApoyo(e, a, 'movil', 45).id, f);     // sustituye al del nudo
  assert.strictEqual(e.apoyos.length, 2);
  assert.strictEqual(M.apoyo(e, f).angulo, 45);
  M.cambiarApoyo(e, m, { angulo: -30 });
  assert.strictEqual(M.apoyo(e, m).angulo, 330);
  M.cambiarApoyo(e, m, { angulo: 360 });
  assert.strictEqual(M.apoyo(e, m).angulo, 0);
  M.cambiarApoyo(e, m, { angulo: 270 });
  assert.strictEqual(M.apoyo(e, m).angulo, 270);
  assert.ok(M.cambiarApoyo(e, m, { nudo: a }).error);              // ya tiene apoyo
  M.cambiarApoyo(e, f, { tipo: 'fijo' });
  assert.strictEqual(M.apoyo(e, f).angulo, 45);      // el fijo conserva su orientación (solo dibujo)
  assert.deepStrictEqual(M.recuento(e), { n: 2, b: 0, r: 3 });
});

prueba('cargas: en nudos, valor positivo, cualquier ángulo y componentes', () => {
  const e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0).id;
  const b = M.anadirNudo(e, 4, 0).id;
  assert.ok(M.anadirCarga(e, 'n99', 10, -90).error);
  assert.ok(M.anadirCarga(e, a, -5, -90).error);
  const c = M.anadirCarga(e, a, 10, 270).id;
  assert.strictEqual(M.carga(e, c).angulo, -90);
  let k = M.componentes(M.carga(e, c));
  assert.strictEqual(k.fx, 0);
  assert.strictEqual(k.fy, -10);
  M.cambiarCarga(e, c, { angulo: 150, P: '4' });
  k = M.componentes(M.carga(e, c));
  assert.ok(Math.abs(k.fx + 4 * Math.sqrt(3) / 2) < 1e-12 && Math.abs(k.fy - 2) < 1e-12);
  M.cambiarCarga(e, c, { nudo: b });
  assert.strictEqual(M.carga(e, c).nudo, b);
  const d = M.anadirCarga(e, b, 3, 0).id;
  assert.strictEqual(M.nombreCarga(e, M.carga(e, d)), 'P2');
  assert.ok(M.cambiarCarga(e, c, { P: 0 }).error);
});

prueba('avisos: barras superpuestas y nudo aislado', () => {
  const f = M.estadoVacio();
  const a = M.anadirNudo(f, 0, 0).id, b = M.anadirNudo(f, 4, 0).id;
  const c = M.anadirNudo(f, 2, 0).id, d = M.anadirNudo(f, 6, 0).id;
  M.anadirNudo(f, 9, 9);
  M.anadirBarra(f, a, b); M.anadirBarra(f, c, d);
  const tipos = M.avisos(f).map((x) => x.tipo).sort();
  assert.deepStrictEqual(tipos, ['nudo-aislado', 'superpuestas']);
  // al normalizar desaparece la superposición: A-C, C-B, B-D
  M.normalizar(f);
  assert.deepStrictEqual(M.avisos(f).map((x) => x.tipo), ['nudo-aislado']);
  assert.strictEqual(f.barras.length, 3);
});

prueba('todos los ejemplos se cargan sin avisos', () => {
  EJEMPLOS.forEach((ej) => {
    const e = M.desdeEjemplo(ej);
    assert.strictEqual(e.nudos.length, ej.nudos.length);
    assert.strictEqual(e.barras.length, ej.barras.length);
    assert.strictEqual(M.avisos(e).length, 0, ej.nombre);
  });
});

prueba('ejemplos de cerchas con b + r = 2n (el mecanismo tiene una barra menos)', () => {
  EJEMPLOS.forEach((ej) => {
    const { n, b, r } = M.recuento(M.desdeEjemplo(ej));
    assert.strictEqual(b + r, 2 * n - (/mecanismo/.test(ej.nombre) ? 1 : 0), ej.nombre);
  });
});

prueba('un nudo sobre una barra la parte en dos (al añadirlo y al trazar una barra por él)', () => {
  const d = new M.Documento();
  d.aplicar((e) => { const a = M.anadirNudo(e, 0, 0).id, b = M.anadirNudo(e, 4, 0).id; return M.anadirBarra(e, a, b); });
  d.aplicar((e) => M.anadirNudo(e, 1.5, 0));
  assert.deepStrictEqual(d.estado.barras.map((b) => M.nombreBarra(d.estado, b)).sort(), ['AB', 'BC']);
  // barra vertical de (4, −2) a (4, 2) que pasa por el nudo (4, 0)
  d.aplicar((e) => { const p = M.anadirNudo(e, 4, -2).id, q = M.anadirNudo(e, 4, 2).id; return M.anadirBarra(e, p, q); });
  const nombres = d.estado.barras.map((b) => M.nombreBarra(d.estado, b)).sort();
  assert.deepStrictEqual(d.estado.nudos.map((n) => n.nombre + n.x + ',' + n.y), ['A4,-2', 'B0,0', 'C1.5,0', 'D4,0', 'E4,2']);
  assert.deepStrictEqual(nombres, ['AD', 'BC', 'CD', 'DE']);
});

prueba('dos barras que se cruzan se unen con un nudo en el cruce', () => {
  const d = new M.Documento();
  d.reemplazar({ nudos: [], barras: [], apoyos: [], cargas: [], siguiente: 1 });
  d.aplicar((e) => {
    const a = M.anadirNudo(e, 0, 0).id, b = M.anadirNudo(e, 4, 0).id, c = M.anadirNudo(e, 4, 3).id, k = M.anadirNudo(e, 0, 3).id;
    M.anadirBarra(e, a, c);
    return M.anadirBarra(e, b, k);
  });
  const e = d.estado;
  assert.strictEqual(e.nudos.length, 5);
  const E = e.nudos.find((n) => n.nombre === 'C');   // el cruce (2; 1,5) es el tercero por altura
  assert.ok(Math.abs(E.x - 2) < 1e-9 && Math.abs(E.y - 1.5) < 1e-9);
  assert.strictEqual(e.barras.length, 4);
  assert.strictEqual(M.avisos(e).length, 0);
  // al arrastrar un nudo, el cruce aparece al confirmar
  const f = new M.Documento();
  f.aplicar((s) => {
    const a = M.anadirNudo(s, 0, 0).id, b = M.anadirNudo(s, 4, 0).id, c = M.anadirNudo(s, 2, 1).id, k = M.anadirNudo(s, 2, 3).id;
    M.anadirBarra(s, a, b);
    return M.anadirBarra(s, c, k);
  });
  f.marcar();
  f.aplicarSinHistoria((s) => M.moverNudo(s, s.nudos[2].id, 2, -1));
  assert.ok(f.confirmar());
  assert.strictEqual(f.estado.nudos.length, 5);
  assert.strictEqual(f.estado.barras.length, 4);
});

prueba('borrar una barra borra sus nudos libres (con su apoyo y sus cargas)', () => {
  const e = M.desdeEjemplo(EJEMPLOS[0]);
  const n0 = e.nudos.length;
  const b = M.anadirBarra(e, e.nudos[0].id, M.anadirNudo(e, 9, 9).id);
  M.anadirCarga(e, e.nudos[e.nudos.length - 1].id, 5, -90);
  M.eliminarBarra(e, b.id);
  assert.strictEqual(e.nudos.length, n0);
  assert.strictEqual(e.cargas.length, EJEMPLOS[0].cargas.length);
});

prueba('unir nudos y desplazar barras', () => {
  const e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0).id, b = M.anadirNudo(e, 4, 0).id, c = M.anadirNudo(e, 4, 3).id, k = M.anadirNudo(e, 4.2, 3).id;
  M.anadirBarra(e, a, b); M.anadirBarra(e, b, c); M.anadirBarra(e, a, k); M.anadirBarra(e, c, k);
  M.ponerApoyo(e, k, 'movil');
  M.fusionarNudos(e, k, c);
  assert.strictEqual(e.nudos.length, 3);
  assert.strictEqual(e.barras.length, 3);                 // la barra C-D desaparece
  assert.strictEqual(e.apoyos[0].nudo, c);
  const ab = e.barras.find((x) => x.a === a && x.b === b);
  M.moverBarra(e, ab.id, 0, 0, 4, 0, 1, 1);
  assert.deepStrictEqual([M.nudo(e, a).x, M.nudo(e, a).y, M.nudo(e, b).x, M.nudo(e, b).y], [1, 1, 5, 1]);
});

prueba('números con signo menos tipográfico', () => {
  assert.strictEqual(M.numero('−90'), -90);
  assert.strictEqual(M.numero('-2,5'), -2.5);
  assert.strictEqual(M.numero(''), null);
});

prueba('clasificación: isostática, mecanismo, hiperestática y forma crítica', () => {
  const C = require('../js/didactica/isostatismo.js');
  EJEMPLOS.forEach((ej) => {
    const t = C.diagnostico(M.desdeEjemplo(ej)).tipo;
    assert.strictEqual(t, /mecanismo/.test(ej.nombre) ? 'mecanismo' : 'isostatica', ej.nombre);
  });
  const tri = () => M.desdeEjemplo(EJEMPLOS[0]);
  // dos apoyos móviles con la misma orientación: falta una reacción
  let e = tri();
  e.apoyos.forEach((a) => { a.tipo = 'movil'; a.angulo = 90; });
  assert.strictEqual(C.diagnostico(e).tipo, 'mecanismo');
  // tres apoyos móviles paralelos: b + r = 2n, pero forma crítica
  e = tri();
  e.apoyos.forEach((a) => { a.tipo = 'movil'; a.angulo = 90; });
  M.ponerApoyo(e, e.nudos.find((n) => !e.apoyos.some((a) => a.nudo === n.id)).id, 'movil', 90);
  assert.strictEqual(C.diagnostico(e).tipo, 'mixta');
  assert.match(C.diagnostico(e).texto, /Forma crítica/);
  // dos apoyos fijos: sobra una reacción
  e = tri();
  e.apoyos.forEach((a) => { a.tipo = 'fijo'; });
  assert.strictEqual(C.diagnostico(e).tipo, 'hiperestatica');
  assert.match(C.diagnostico(e).texto, /Hiperestática externamente/);
});

prueba('hiperestática internamente, externamente o interna y externamente', () => {
  const C = require('../js/didactica/isostatismo.js');
  // recuadro con las dos diagonales y un nudo en el cruce: sobra una barra
  const recuadro = (fijos) => {
    const e = M.estadoVacio();
    const a = M.anadirNudo(e, 0, 0).id, b = M.anadirNudo(e, 4, 0).id, c = M.anadirNudo(e, 4, 3).id, d = M.anadirNudo(e, 0, 3).id;
    [[a, b], [b, c], [c, d], [d, a], [a, c], [b, d]].forEach(([i, j]) => M.anadirBarra(e, i, j));
    M.normalizar(e);
    M.ponerApoyo(e, a, 'fijo', 90);
    M.ponerApoyo(e, b, fijos ? 'fijo' : 'movil', 90);
    return C.diagnostico(e);
  };
  assert.match(recuadro(false).texto, /Hiperestática internamente/);
  assert.match(recuadro(true).texto, /Hiperestática interna y externamente/);
});

prueba('cota 0: el nudo pasa a la vertical (o la horizontal) del otro y la cota desaparece', () => {
  const e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0).id, b = M.anadirNudo(e, 4, 0).id, c = M.anadirNudo(e, 2.5, 3).id;
  M.anadirBarra(e, a, b); M.anadirBarra(e, b, c); M.anadirBarra(e, c, a);
  const nx = M.cadenaCotas(e, 'x').length;
  assert.ok(!M.cambiarCota(e, 'x', a, c, 0).error);
  assert.strictEqual(M.nudo(e, c).x, 0);
  assert.strictEqual(M.nudo(e, b).x, 1.5);          // lo de la derecha se desplaza con él
  assert.strictEqual(M.cadenaCotas(e, 'x').length, nx - 1);
  assert.ok(M.cambiarCota(e, 'x', a, b, -1).error);
});

// Triángulo A(0,0) B(4,0) C(2,3) y nudo F(6,3) unido a B.
function trianguloConF() {
  const d = new M.Documento();
  const ids = {};
  d.aplicar((e) => {
    ids.a = M.anadirNudo(e, 0, 0).id; ids.b = M.anadirNudo(e, 4, 0).id; ids.c = M.anadirNudo(e, 2, 3).id; ids.f = M.anadirNudo(e, 6, 3).id;
    [[ids.a, ids.b], [ids.b, ids.c], [ids.c, ids.a], [ids.b, ids.f]].forEach(([i, j]) => M.anadirBarra(e, i, j));
    return { id: ids.a };
  });
  return { d, ids };
}

prueba('distancia mínima (0,50 m): crear un nudo cerca de otro usa el existente', () => {
  const { d, ids } = trianguloConF();
  const r = d.aplicar((e) => M.anadirNudo(e, 0.3, 0.2));
  assert.ok(r.error && r.existente && r.id === ids.a);
  assert.strictEqual(d.estado.nudos.length, 4);
});

prueba('distancia mínima: el nudo que llega se une al existente (posición, barras, cargas, nombres) en un solo paso', () => {
  const { d, ids } = trianguloConF();
  d.aplicar((e) => M.anadirCarga(e, ids.f, 5, 0));
  d.aplicar((e) => M.anadirCarga(e, ids.c, 10, -90));
  const pasos = d.atras.length;
  const r = d.aplicar((e) => M.moverNudo(e, ids.f, 2.3, 3.2));
  assert.ok(r.aviso && /se han unido/.test(r.aviso), r.aviso);
  const e = d.estado;
  assert.ok(!M.nudo(e, ids.f));
  assert.deepStrictEqual([M.nudo(e, ids.c).x, M.nudo(e, ids.c).y], [2, 3]);     // el existente no se mueve
  assert.strictEqual(e.barras.length, 3);                                         // BF pasa a ser BC: repetida, desaparece
  assert.strictEqual(e.cargas.length, 2);
  assert.ok(e.cargas.every((c) => c.nudo === ids.c));
  assert.deepStrictEqual(e.nudos.map((n) => n.nombre), ['A', 'B', 'C']);
  assert.strictEqual(M.nudosDemasiadoCerca(e).length, 0);
  assert.strictEqual(d.atras.length, pasos + 1);
  d.deshacer();
  assert.ok(M.nudo(d.estado, ids.f) && d.estado.barras.length === 4);
  d.rehacer();
  assert.ok(!M.nudo(d.estado, ids.f) && d.estado.cargas.length === 2);
});

prueba('distancia mínima: la barra entre los dos nudos (longitud nula) desaparece; se usa el nudo más próximo', () => {
  const { d, ids } = trianguloConF();
  // F se coloca a 0,45 m de C y a 0,40 m de G: se une a G (el más próximo)
  let g;
  d.aplicar((e) => { g = M.anadirNudo(e, 2.85, 3).id; return M.anadirBarra(e, g, ids.c); });
  d.aplicar((e) => M.anadirBarra(e, ids.f, ids.c));
  const r = d.aplicar((e) => M.moverNudo(e, ids.f, 2.45, 3.0));
  assert.ok(r.aviso, r.error);
  assert.ok(!M.nudo(d.estado, ids.f) && M.nudo(d.estado, g) && M.nudo(d.estado, ids.c));
  assert.ok(M.barraEntre(d.estado, ids.b, g), 'BF pasa a G, el más próximo');
  assert.ok(d.estado.barras.every((b) => b.a !== b.b));
  // F unido directamente a C por una barra: al llegar a C esa barra (longitud nula) desaparece
  const t = trianguloConF();
  t.d.aplicar((e) => M.anadirBarra(e, t.ids.f, t.ids.c));
  const nb = t.d.estado.barras.length;
  t.d.aplicar((e) => M.moverNudo(e, t.ids.f, 2.2, 3.1));
  assert.ok(!M.barraEntre(t.d.estado, t.ids.c, t.ids.c));
  assert.strictEqual(t.d.estado.barras.length, nb - 2);    // CF nula y BF→BC repetida
});

prueba('distancia mínima: con dos apoyos o una cota bloqueada que cambiaría no se unen (se avisa y no se modifica)', () => {
  const { d, ids } = trianguloConF();
  d.aplicar((e) => M.ponerApoyo(e, ids.a, 'fijo', 90));
  d.aplicar((e) => M.ponerApoyo(e, ids.f, 'movil', 90));
  const antes = JSON.stringify(d.estado);
  const r = d.aplicar((e) => M.moverNudo(e, ids.f, 0.3, 0.2));
  assert.ok(r.error && /los dos tienen apoyo/.test(r.error), r.error);
  assert.strictEqual(JSON.stringify(d.estado), antes);
  // un solo apoyo: pasa al nudo que queda
  const t = trianguloConF();
  t.d.aplicar((e) => M.ponerApoyo(e, t.ids.f, 'movil', 90));
  t.d.aplicar((e) => M.moverNudo(e, t.ids.f, 2.2, 3.1));
  assert.strictEqual(t.d.estado.apoyos.length, 1);
  assert.strictEqual(t.d.estado.apoyos[0].nudo, t.ids.c);
  // cota bloqueada de F en y (F y B): si F llega a C a otra altura, cambiaría
  const u = trianguloConF();
  u.d.aplicar((e) => M.alternarCandadoCota(e, 'y', u.ids.b, u.ids.f));
  const r2 = u.d.aplicar((e) => M.moverNudo(e, u.ids.f, 2.3, 3));
  assert.ok(!r2.error, 'misma altura: se une');
  // F con la cota x bloqueada (x = 6) y un nudo H en (6,3; 1): F baja a (6; 1,2) y unirlo a H cambiaría su x
  const v = trianguloConF();
  let h;
  v.d.aplicar((e) => { h = M.anadirNudo(e, 6.3, 1).id; return M.anadirBarra(e, h, v.ids.b); });
  v.d.aplicar((e) => M.alternarCandadoCota(e, 'x', v.ids.b, v.ids.f));
  const antes2 = JSON.stringify(v.d.estado);
  const r3 = v.d.aplicar((e) => M.moverNudo(e, v.ids.f, 6, 1.2));
  assert.ok(r3.error && /cota bloqueada/.test(r3.error), r3.error);
  assert.strictEqual(JSON.stringify(v.d.estado), antes2);
});

prueba('distancia mínima: los cruces y los desplazamientos que acercan nudos no se admiten (sin mover la geometría)', () => {
  const { d, ids } = trianguloConF();
  // un cruce a 0,28 m de B
  const n0 = JSON.stringify(d.estado);
  const r = d.aplicar((e) => { const g = M.anadirNudo(e, 4.3, -1).id; return M.anadirBarra(e, g, ids.c); });
  assert.ok(r.error && /cruce/.test(r.error) && /distancia mínima/.test(r.error), r.error);
  assert.strictEqual(JSON.stringify(d.estado), n0);
  // una cota que mueve varios nudos
  const d3 = new M.Documento();
  d3.aplicar((e) => { const p = M.anadirNudo(e, 0, 0).id, q = M.anadirNudo(e, 0.8, 0.3).id, t = M.anadirNudo(e, 0.8, 3).id; M.anadirBarra(e, p, t); return M.anadirBarra(e, p, q); });
  const cx = M.cadenaCotas(d3.estado, 'x');
  const r4 = d3.aplicar((e) => M.cambiarCota(e, 'x', cx[0].rep, cx[1].rep, 0.3));
  assert.ok(r4.error && /distancia mínima/.test(r4.error), r4.error);
  // desplazar una barra hasta otro nudo
  const t = trianguloConF();
  const bf = M.barraEntre(t.d.estado, t.ids.b, t.ids.f);
  const B = M.nudo(t.d.estado, t.ids.b), F = M.nudo(t.d.estado, t.ids.f);
  const r5 = t.d.aplicar((e) => M.moverBarra(e, bf.id, B.x, B.y, F.x, F.y, -3.8, -0.1));
  assert.ok(r5.error, 'barra desplazada rechazada');
});

prueba('distancia mínima: al terminar un arrastre o la edición de una coordenada, no durante', () => {
  const { d, ids } = trianguloConF();
  d.marcar();
  d.aplicarSinHistoria((e) => M.moverNudo(e, ids.f, 2.2, 3.1));
  assert.ok(M.nudo(d.estado, ids.f), 'durante el arrastre el nudo sigue existiendo');
  d.confirmar();
  assert.ok(!M.nudo(d.estado, ids.f) && /se han unido/.test(d.mensaje));
  d.deshacer();
  assert.ok(M.nudo(d.estado, ids.f));
});

prueba('cruces: se regeneran al mover o arrastrar un nudo y al cambiar una cota; deshacer los quita', () => {
  const d = new M.Documento();
  const I0 = {};
  d.aplicar((e) => {
    I0.a = M.anadirNudo(e, 0, 0).id; I0.b = M.anadirNudo(e, 4, 0).id; I0.c = M.anadirNudo(e, 4, 3).id; I0.f = M.anadirNudo(e, 0, 3).id;
    [[I0.a, I0.b], [I0.b, I0.c], [I0.c, I0.f], [I0.f, I0.a], [I0.a, I0.c]].forEach(([i, j]) => M.anadirBarra(e, i, j));
    return { id: I0.a };
  });
  const firma = () => d.estado.nudos.length + '/' + d.estado.barras.length;
  assert.strictEqual(firma(), '4/5');
  d.aplicar((e) => M.moverNudo(e, I0.f, 6, 1.5));          // FA corta a BC
  assert.strictEqual(firma(), '5/7');
  d.deshacer();
  assert.strictEqual(firma(), '4/5');
  d.marcar(); d.aplicarSinHistoria((e) => M.moverNudo(e, I0.f, 6, 1.5)); d.confirmar();
  assert.strictEqual(firma(), '5/7');
  d.deshacer();
  // cota: llevar F (x = 0) a la derecha de BC cambiando la cota de x
  d.aplicar((e) => M.moverNudo(e, I0.c, 4, 3));
  const cy = M.cadenaCotas(d.estado, 'y');
  assert.ok(!d.aplicar((e) => M.cambiarCota(e, 'y', cy[0].rep, cy[1].rep, 5)).error);
  assert.strictEqual(firma(), '4/5');
  // dos barras en línea que se solapan se parten y no quedan repetidas
  d.aplicar((e) => M.moverNudo(e, I0.f, 6, 0));
  assert.ok(d.estado.barras.every((b, i, l) => l.findIndex((x) => (x.a === b.a && x.b === b.b) || (x.a === b.b && x.b === b.a)) === i));
  d.deshacer(); d.deshacer(); d.rehacer();
  assert.strictEqual(firma(), '4/5');
});

prueba('ejes locales: al partir o borrar la barra de referencia, y al deshacer', () => {
  const d = new M.Documento();
  const I0 = {};
  d.aplicar((e) => {
    I0.a = M.anadirNudo(e, 0, 0).id; I0.b = M.anadirNudo(e, 8, 0).id; I0.c = M.anadirNudo(e, 4, 3).id;
    [[I0.a, I0.b], [I0.b, I0.c], [I0.c, I0.a]].forEach(([i, j]) => M.anadirBarra(e, i, j));
    M.ponerApoyo(e, I0.a, 'fijo', 90); M.ponerApoyo(e, I0.b, 'movil', 90); M.anadirCarga(e, I0.c, 10, -90);
    return { id: I0.a };
  });
  const car = d.estado.cargas[0].id, ap = d.estado.apoyos.find((x) => x.tipo === 'movil').id;
  const ca = M.barraEntre(d.estado, I0.c, I0.a), ab = M.barraEntre(d.estado, I0.a, I0.b);
  d.aplicar((e) => M.referirA(e, car, ca.id)); d.aplicar((e) => M.ponerAnguloLocal(e, car, -90));
  d.aplicar((e) => M.referirA(e, ap, ab.id)); d.aplicar((e) => M.ponerAnguloLocal(e, ap, 60));
  const C = () => M.carga(d.estado, car), A = () => M.apoyo(d.estado, ap);
  const dirCA = () => M.direccionBarra(d.estado, C().refBarra, I0.c);
  // partir AB por un nudo: el apoyo de B pasa al tramo que llega a B, con el mismo ángulo
  d.aplicar((e) => M.anadirNudo(e, 3, 0));
  assert.ok(M.barra(d.estado, A().refBarra) && A().angLocal === 60);
  assert.ok([M.barra(d.estado, A().refBarra).a, M.barra(d.estado, A().refBarra).b].includes(I0.b));
  cercaN(A().angulo, 240);
  // mover C: la carga gira con CA
  d.aplicar((e) => M.moverNudo(e, I0.c, 5, 4));
  cercaN(C().angulo, (((dirCA() - 90) % 360) + 360) % 360);
  // borrar la barra de referencia: la carga queda en ejes globales con la misma dirección
  const ang = C().angulo;
  d.aplicar((e) => M.eliminarBarra(e, C().refBarra, true));
  assert.ok(!C().refBarra && C().angulo === ang);
  d.deshacer();
  assert.ok(C().refBarra && M.barra(d.estado, C().refBarra));
  d.rehacer();
  assert.ok(!C().refBarra);
});

prueba('letras de los nudos: de abajo arriba y de izquierda a derecha', () => {
  const d = new M.Documento();
  d.aplicar((e) => { M.anadirNudo(e, 5, 3); M.anadirNudo(e, 4, 0); M.anadirNudo(e, 0, 3); return M.anadirNudo(e, 0, 0); });
  assert.deepStrictEqual(d.estado.nudos.map((n) => `${n.nombre}(${n.x},${n.y})`), ['A(0,0)', 'B(4,0)', 'C(0,3)', 'D(5,3)']);
});

prueba('quitar un nudo con dos barras deja una barra recta; borrar una barra une las dos en línea', () => {
  // A(0,0) – B(2,1) – C(4,0): al quitar B queda AC
  let e = M.estadoVacio();
  const a = M.anadirNudo(e, 0, 0).id, b = M.anadirNudo(e, 2, 1).id, c = M.anadirNudo(e, 4, 0).id;
  M.anadirBarra(e, a, b); M.anadirBarra(e, b, c);
  M.eliminarNudo(e, b);
  assert.strictEqual(e.nudos.length, 2);
  assert.strictEqual(e.barras.length, 1);
  assert.ok(M.barraEntre(e, a, c));
  // T: A(0,0) – B(2,0) – C(4,0) y B – D(2,2). Al borrar BD, AB y BC se unen en AC.
  e = M.estadoVacio();
  const p = M.anadirNudo(e, 0, 0).id, q = M.anadirNudo(e, 2, 0).id, r = M.anadirNudo(e, 4, 0).id, s2 = M.anadirNudo(e, 2, 2).id;
  M.anadirBarra(e, p, q); M.anadirBarra(e, q, r); const bd = M.anadirBarra(e, q, s2).id;
  M.eliminarBarra(e, bd);
  assert.deepStrictEqual(e.nudos.map((n) => n.id).sort(), [p, r].sort());
  assert.ok(M.barraEntre(e, p, r));
  // con una carga en el nudo, el nudo se conserva
  e = M.estadoVacio();
  const p2 = M.anadirNudo(e, 0, 0).id, q2 = M.anadirNudo(e, 2, 0).id, r2 = M.anadirNudo(e, 4, 0).id, t2 = M.anadirNudo(e, 2, 2).id;
  M.anadirBarra(e, p2, q2); M.anadirBarra(e, q2, r2); const bd2 = M.anadirBarra(e, q2, t2).id;
  M.anadirCarga(e, q2, 5, -90);
  M.eliminarBarra(e, bd2);
  assert.strictEqual(e.barras.length, 2);
  // triángulo: quitar un vértice no duplica la barra que ya existe
  e = M.desdeEjemplo(EJEMPLOS[0]);
  const v = e.nudos.find((n) => M.barrasDe(e, n.id).length === 2 && !e.apoyos.some((x) => x.nudo === n.id));
  M.eliminarNudo(e, v.id);
  assert.strictEqual(e.barras.length, 1);
});

prueba('cotas: cambiar una distancia mueve lo de la derecha, o lo de la izquierda si allí hay candado', () => {
  const e = M.desdeEjemplo(EJEMPLOS[2]);   // cercha de cuatro recuadros
  const cx = M.cadenaCotas(e, 'x');
  const a = cx[1].rep, b = cx[2].rep;
  const x2 = M.nudo(e, b).x, xu = cx[cx.length - 1].v;
  assert.ok(!M.cambiarCota(e, 'x', a, b, (x2 - M.nudo(e, a).x) + 1).error);
  assert.strictEqual(M.nudo(e, b).x, x2 + 1);
  assert.strictEqual(M.cadenaCotas(e, 'x').slice(-1)[0].v, xu + 1);
  // con un candado en el nudo de la derecha, se mueve la izquierda
  const der = M.cadenaCotas(e, 'x').slice(-1)[0].rep;
  M.alternarBloqueoNudo(e, der);
  const x0 = M.cadenaCotas(e, 'x')[0].v;
  assert.ok(!M.cambiarCota(e, 'x', a, b, M.nudo(e, b).x - M.nudo(e, a).x - 1).error);
  assert.strictEqual(M.cadenaCotas(e, 'x')[0].v, x0 + 1);
  // con candados a los dos lados no se puede
  M.alternarBloqueoNudo(e, M.cadenaCotas(e, 'x')[0].rep);
  assert.ok(M.cambiarCota(e, 'x', a, b, 5).error);
  // un nudo con candado no se mueve
  assert.ok(M.moverNudo(e, der, 50, 50).error);
});

prueba('candados de cota: bloquean la cota y el eje de sus nudos; cota fijada por dos nudos con candado', () => {
  const e = M.desdeEjemplo(EJEMPLOS[2]);
  const cx = M.cadenaCotas(e, 'x');
  const a = cx[0].rep, b = cx[1].rep;
  M.alternarCandadoCota(e, 'x', a, b);
  assert.strictEqual(M.candadoCota(e, 'x', a, b), 'si');
  assert.ok(M.cambiarCota(e, 'x', a, b, 7).error);
  const B = M.nudo(e, b);
  assert.ok(M.moverNudo(e, b, B.x + 1, B.y).error);         // no cambia su x
  assert.ok(!M.moverNudo(e, b, B.x, B.y + 0.5).error);      // su y sí
  assert.deepStrictEqual(M.ejesBloqueados(e, b), { x: true, y: false });
  M.alternarCandadoCota(e, 'x', a, b);
  assert.strictEqual(M.candadoCota(e, 'x', a, b), 'no');
  M.alternarBloqueoNudo(e, a); M.alternarBloqueoNudo(e, b);
  assert.strictEqual(M.candadoCota(e, 'x', a, b), 'impl');
});

prueba('una carga nueva en un nudo con otra carga no se superpone', () => {
  const e = M.desdeEjemplo(EJEMPLOS[0]);
  const n = e.cargas[0].nudo;
  const ang0 = e.cargas[0].angulo;
  const c = M.anadirCarga(e, n, 10, ang0).id;
  assert.ok(Math.abs(M.carga(e, c).angulo - ang0) >= 20);
});

prueba('ejes locales: la carga y el apoyo giran con su barra', () => {
  const d = new M.Documento();
  let ic, ia, nB;
  d.aplicar((e) => {
    const a = M.anadirNudo(e, 0, 0).id; nB = M.anadirNudo(e, 4, 0).id;
    const b = M.anadirBarra(e, a, nB).id;
    ic = M.anadirCarga(e, a, 10, -90).id;
    ia = M.ponerApoyo(e, a, 'movil', 90).id;
    M.referirA(e, ic, b);
    M.referirA(e, ia, b);
    M.ponerAnguloLocal(e, ic, 90);      // perpendicular a la barra
    return M.ponerAnguloLocal(e, ia, 0); // reacción en la dirección de la barra
  });
  let c = d.estado.cargas[0], ap = d.estado.apoyos[0];
  assert.strictEqual(c.angulo, 90);
  assert.strictEqual(ap.angulo, 0);
  // se gira la barra 90°: el extremo B sube a (0, 4)
  d.aplicar((e) => M.moverNudo(e, nB, 0, 4));
  c = d.estado.cargas[0]; ap = d.estado.apoyos[0];
  assert.ok(Math.abs(c.angulo - 180) < 1e-6, String(c.angulo));
  assert.ok(Math.abs(ap.angulo - 90) < 1e-6, String(ap.angulo));
  // al partir la barra, la referencia pasa al tramo que sigue llegando al nudo
  d.aplicar((e) => M.anadirNudo(e, 0, 2));
  c = d.estado.cargas[0];
  assert.ok(c.refBarra && M.direccionBarra(d.estado, c.refBarra, c.nudo) !== null);
  // volver a globales conserva la dirección
  d.aplicar((e) => M.referirA(e, ic, null));
  assert.ok(!d.estado.cargas[0].refBarra);
  assert.ok(Math.abs(d.estado.cargas[0].angulo - 180) < 1e-6);
});

prueba('historial: deshacer y rehacer, sin pasos vacíos ni pasos con error', () => {
  const d = new M.Documento();
  d.aplicar((e) => M.anadirNudo(e, 0, 0));
  d.aplicar((e) => M.anadirNudo(e, 4, 0));
  d.aplicar((e) => M.anadirNudo(e, 0, 0));              // error: no cuenta
  d.aplicar(() => ({}));                                  // sin cambios: no cuenta
  assert.strictEqual(d.atras.length, 2);
  d.aplicar((e) => M.anadirBarra(e, e.nudos[0].id, e.nudos[1].id));
  assert.strictEqual(d.estado.barras.length, 1);
  assert.ok(d.deshacer());
  assert.strictEqual(d.estado.barras.length, 0);
  assert.ok(d.deshacer());
  assert.strictEqual(d.estado.nudos.length, 1);
  assert.ok(d.rehacer());
  assert.ok(d.rehacer());
  assert.strictEqual(d.estado.barras.length, 1);
  assert.ok(!d.rehacer());
  d.deshacer();
  d.aplicar((e) => M.anadirNudo(e, 1, 1));                // una acción nueva borra el «rehacer»
  assert.ok(!d.puedeRehacer());
});

prueba('historial: un arrastre continuo es un solo paso y se puede cancelar', () => {
  const d = new M.Documento(M.desdeEjemplo(EJEMPLOS[0]));
  const id = d.estado.nudos[2].id;
  d.marcar();
  for (let i = 1; i <= 10; i += 1) d.aplicarSinHistoria((e) => M.moverNudo(e, id, 2 + i * 0.1, 2));
  assert.ok(d.confirmar());
  assert.strictEqual(d.atras.length, 1);
  assert.strictEqual(M.nudo(d.estado, id).x, 3);
  d.deshacer();
  assert.strictEqual(M.nudo(d.estado, id).x, 2);
  d.marcar();
  d.aplicarSinHistoria((e) => M.moverNudo(e, id, 7, 7));
  d.cancelar();
  assert.strictEqual(M.nudo(d.estado, id).x, 2);
  assert.ok(!d.confirmar());
});

prueba('reemplazar (ejemplo o vaciar) se deshace en un paso', () => {
  const d = new M.Documento(M.desdeEjemplo(EJEMPLOS[0]));
  d.reemplazar(M.estadoVacio());
  assert.strictEqual(d.estado.nudos.length, 0);
  d.deshacer();
  assert.strictEqual(d.estado.nudos.length, 3);
});

prueba('cota total: el cambio se reparte entre las parciales libres; las bloqueadas no cambian', () => {
  const e = M.desdeEjemplo(EJEMPLOS.find((x) => /Warren/.test(x.nombre)));
  const cx = M.cadenaCotas(e, 'x');
  const A = cx[0].rep, D = cx[cx.length - 1].rep;
  assert.ok(!M.cambiarCota(e, 'x', A, D, 14).error);
  let xs = M.cadenaCotas(e, 'x').map((r) => r.v);
  xs.slice(1).forEach((x, i) => assert.ok(Math.abs(x - xs[i] - 14 / 6) < 1e-6, xs.join()));
  assert.strictEqual(xs[0], 0);
  // con la primera parcial bloqueada, el resto se lleva todo el cambio
  const c2 = M.cadenaCotas(e, 'x');
  M.alternarCandadoCota(e, 'x', c2[0].rep, c2[1].rep);
  assert.ok(!M.cambiarCota(e, 'x', A, D, 12).error);
  xs = M.cadenaCotas(e, 'x').map((r) => r.v);
  assert.ok(Math.abs(xs[1] - xs[0] - 14 / 6) < 1e-6, 'la bloqueada conserva su longitud');
  xs.slice(2).forEach((x, i) => assert.ok(Math.abs(x - xs[i + 1] - (12 - 14 / 6) / 5) < 1e-6, xs.join()));
  // una parcial sigue moviendo solo lo de su derecha
  const c3 = M.cadenaCotas(e, 'x');
  const antes = c3.map((r) => r.v);
  assert.ok(!M.cambiarCota(e, 'x', c3[2].rep, c3[3].rep, 3).error);
  const despues = M.cadenaCotas(e, 'x').map((r) => r.v);
  assert.deepStrictEqual(despues.slice(0, 3), antes.slice(0, 3));
  assert.ok(Math.abs(despues[3] - despues[2] - 3) < 1e-6);
});

prueba('mover varios nudos a la vez: el cordón conserva longitud y orientación; candados', () => {
  const e = M.desdeEjemplo(EJEMPLOS.find((x) => /Warren/.test(x.nombre)));
  const sup = e.nudos.filter((n) => n.y > 0);
  const ini = {};
  sup.forEach((n) => { ini[n.id] = { x: n.x, y: n.y }; });
  // una cota bloqueada entre dos nudos del cordón no impide moverlo entero
  M.alternarCandadoCota(e, 'x', sup[0].id, sup[1].id);
  assert.ok(!M.moverNudos(e, ini, 0.5, 1).error);
  sup.forEach((n) => { assert.ok(Math.abs(n.x - ini[n.id].x - 0.5) < 1e-9 && Math.abs(n.y - ini[n.id].y - 1) < 1e-9); });
  // un nudo con candado sí lo impide, y entonces no se mueve nada
  sup[1].bloqueado = true;
  const ini2 = {};
  sup.forEach((n) => { ini2[n.id] = { x: n.x, y: n.y }; });
  assert.ok(M.moverNudos(e, ini2, 1, 0).error);

  assert.ok(sup.every((n) => n.x === ini2[n.id].x));
});

console.log(`${ok} pruebas del modelo superadas${process.exitCode ? ', con fallos' : ''}.`);
