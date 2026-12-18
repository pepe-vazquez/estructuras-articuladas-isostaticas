/* Pruebas con estructuras generadas al azar (semilla fija): cerchas rígidas y
   triarticuladas (dos cerchas unidas por un nudo) con apoyos y cargas variados.
   En cada una se comprueba, sin depender del motor, que los axiles y las reacciones
   cumplen el equilibrio de todos los nudos, y que cada ecuación del procedimiento de
   reacciones (global o separando por la rótula) suma cero y da el valor del motor.
   También recorre el método de los nudos y prueba cortes de tres barras al azar.
   Ejecutar:  node pruebas/aleatorio.test.js */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
globalThis.EA = { Modelo: M };
const Calculo = require('../js/didactica/calculo.js');
const Eq = require('../js/didactica/equilibrio.js');
const Nudos = require('../js/didactica/nudos.js');
const Sec = require('../js/didactica/secciones.js');

let semilla = 12345;
const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
const entre = (a, b) => a + Math.floor(azar() * (b - a + 1));
// generador aparte para los cortes, para no alterar la secuencia de estructuras
let semillaC = 777;
const entreC = (a, b) => { semillaC = (semillaC * 1103515245 + 12345) % 2147483648; return a + Math.floor((semillaC / 2147483648) * (b - a + 1)); };

// Cercha rígida por adición de nudos (cada nudo nuevo con dos barras no alineadas).
function cercha(e, x0, nNudos, dir) {
  const ids = [M.anadirNudo(e, x0, 0).id, M.anadirNudo(e, x0 + dir * entre(2, 4), 0).id];
  M.anadirBarra(e, ids[0], ids[1]);
  for (let i = 2; i < nNudos; i += 1) {
    const a = ids[i - 2], b = ids[i - 1];
    const A = M.nudo(e, a), B = M.nudo(e, b);
    let x, y, ok = false;
    for (let t = 0; t < 30 && !ok; t += 1) {
      // nudos pares arriba (entre los dos anteriores), impares abajo (más allá del último de abajo)
      if (i % 2 === 0) { x = (A.x + B.x) / 2 + dir * entre(0, 2) * 0.5; y = entre(2, 4); }
      else { x = A.x + dir * entre(2, 4); y = 0; }
      const cr = (B.x - A.x) * (y - A.y) - (B.y - A.y) * (x - A.x);
      ok = Math.abs(cr) > 0.5 && !M.nudoEn(e, x, y) && e.nudos.every((n) => Math.hypot(n.x - x, n.y - y) > 0.6);
    }
    if (!ok) break;
    const r = M.anadirNudo(e, x, y);
    if (r.error) break;
    ids.push(r.id);
    M.anadirBarra(e, a, r.id); M.anadirBarra(e, b, r.id);
  }
  return ids;
}

function revisar(e, txt) {
  const r = Calculo.calcular(e);
  if (!r.valido) return null;
  const nudos = new Map(e.nudos.map((n) => [n.id, { fx: 0, fy: 0 }]));
  const esc = Math.max(1, ...e.cargas.map((c) => c.P));
  e.cargas.forEach((c) => { const k = M.componentes(c); nudos.get(c.nudo).fx += k.fx; nudos.get(c.nudo).fy += k.fy; });
  r.barras.forEach((b) => {
    const B = M.barra(e, b.id), P = M.nudo(e, B.a), Q = M.nudo(e, B.b), L = Math.hypot(Q.x - P.x, Q.y - P.y);
    const ux = (Q.x - P.x) / L, uy = (Q.y - P.y) / L;
    nudos.get(B.a).fx += b.N * ux; nudos.get(B.a).fy += b.N * uy;
    nudos.get(B.b).fx -= b.N * ux; nudos.get(B.b).fy -= b.N * uy;
  });
  const p = Eq.procedimiento(e, r);
  p.reacciones.forEach((u) => {
    const id = e.nudos.find((n) => n.nombre === u.nudo).id;
    nudos.get(id).fx += u.valor * u.ux; nudos.get(id).fy += u.valor * u.uy;
  });
  // los nulos se redondean a 0 por debajo de 1e-9 veces la carga: tolerancia acorde
  nudos.forEach((f, id) => assert.ok(Math.hypot(f.fx, f.fy) < 1e-6 * esc, `${txt}: equilibrio del nudo ${M.nudo(e, id).nombre}`));
  if (p.metodo !== 'conjunto') {
    const ecs = [...p.pasos.map((s) => s.ec), ...(p.juntas ? p.juntas.ecuaciones : []), p.comprobacion];
    ecs.forEach((ec) => {
      const m = Math.max(1, ...ec.terminos.map((t) => Math.abs(t.inc ? t.coef * t.inc.valor : t.valor)));
      assert.ok(Math.abs(ec.suma) < 1e-6 * m, `${txt}: ${ec.lhs} suma ${ec.suma}`);
    });
    const res = [...p.pasos.flatMap((s) => s.resueltas), ...(p.juntas ? p.juntas.resueltas : [])];
    assert.strictEqual(res.length, p.reacciones.length, `${txt}: todas las reacciones resueltas`);
  }
  // método de los nudos: con las reacciones calculadas, recorre todos los nudos (o se detiene
  // y lo dice), cada paso cumple el equilibrio y los axiles coinciden con el motor
  const T = Nudos.resolver(e, r, []);
  assert.ok(T.ok, `${txt}: método de los nudos distinto del motor (${T.dif})`);
  if (T.J.completo) cuentaNudos.completos += 1; else cuentaNudos.detenidos += 1;
  T.J.orden.forEach((o, q) => {
    let sx = 0, sy = 0;
    o.conocidas.forEach((f) => { sx += f.fx; sy += f.fy; });
    o.U.forEach((u) => { sx += u.v * u.ux; sy += u.v * u.uy; });
    assert.ok(Math.hypot(sx, sy) < 1e-6 * esc * 10, `${txt}: nudos, paso ${q + 1}`);
  });
  // método de las secciones: cortes de tres barras al azar; en los válidos, las dos partes dan lo
  // mismo, coinciden con el motor y con los nudos, y ΣFx, ΣFy de la parte se cumplen
  const b = e.barras.length;
  for (let t = 0; t < (b >= 3 ? NCORTES : 0); t += 1) {
    const c = [];
    while (c.length < 3) { const i = entreC(0, b - 1); if (!c.includes(i)) c.push(i); }
    const A = Sec.analizar(e, r, c, null);
    if (!A.ok) { cuentaSec.rechazados += 1; continue; }
    [0, 1].forEach((s0) => {
      const B = Sec.analizar(e, r, c, A.partes[s0][0]);
      assert.ok(B.okMotor && B.comprobacion.ok, `${txt}: corte ${c} parte ${s0}`);
      B.U.forEach((u) => assert.ok(Math.abs(B.val.get(u.i) - A.val.get(u.i)) < 1e-6 * esc * 10, `${txt}: las dos partes`));
      B.pasos.forEach((p0) => { if (p0.tipo === 'M' && p0.nudoO == null) cuentaSec.puntoO += 1; if (p0.tipo === 'P') cuentaSec.proyeccion += 1; });
    });
    cuentaSec.validos += 1;
  }
  return p.metodo;
}
const NCORTES = Number(process.env.NCORTES || 60);
const cuentaSec = { validos: 0, rechazados: 0, puntoO: 0, proyeccion: 0 };
const cuentaNudos = { completos: 0, detenidos: 0 };

const cuenta = { global: 0, rotulas: 0, conjunto: 0 };
let fallos = 0;
for (let k = 0; k < Number(process.env.NEST || 400); k += 1) {
  const e = M.estadoVacio();
  const tri = k % 2 === 1;
  let todos;
  if (!tri) {
    todos = cercha(e, 0, entre(3, 7), 1);
    const nn = todos.length;
    const a = todos[0], b = todos[nn > 3 ? nn - 2 : 1];
    M.ponerApoyo(e, a, 'fijo');
    M.ponerApoyo(e, b, 'movil', [90, 90, 0, 60, 120][entre(0, 4)]);
  } else {
    // dos cerchas que comparten el nudo C (rótula)
    const izq = cercha(e, 0, entre(3, 5), 1);
    const C = izq[izq.length - 1];
    const Cn = M.nudo(e, C);
    const der = [C];
    const base = M.anadirNudo(e, Cn.x + entre(2, 4), 0);
    if (base.error) continue;
    der.push(base.id);
    M.anadirBarra(e, C, base.id);
    const otro = M.anadirNudo(e, Cn.x + entre(4, 6), Cn.y > 0 ? Cn.y : entre(2, 3));
    if (otro.error) continue;
    der.push(otro.id);
    M.anadirBarra(e, C, otro.id); M.anadirBarra(e, base.id, otro.id);
    todos = [...izq, ...der.slice(1)];
    const caso = entre(0, 2);
    if (caso === 0) { M.ponerApoyo(e, izq[0], 'fijo'); M.ponerApoyo(e, base.id, 'fijo'); }
    else if (caso === 1) { M.ponerApoyo(e, izq[0], 'fijo'); M.ponerApoyo(e, izq[1], 'movil', 90); M.ponerApoyo(e, base.id, 'movil', [90, 0, 45][entre(0, 2)]); }
    else { M.ponerApoyo(e, izq[0], 'fijo'); M.ponerApoyo(e, otro.id, 'fijo'); }
  }
  const nc = entre(1, 3);
  for (let i = 0; i < nc; i += 1) M.anadirCarga(e, todos[entre(0, todos.length - 1)], entre(1, 20), [-90, 0, 180, -45, -120, 30][entre(0, 5)]);
  try {
    const m = revisar(e, `estructura ${k}${tri ? ' (triarticulada)' : ''}`);
    if (m) cuenta[m] += 1;
  } catch (err) {
    fallos += 1;
    console.error('✗ ' + err.message);
  }
}
if (fallos) process.exitCode = 1;
console.log(`Estructuras al azar resueltas: ${cuenta.global} con equilibrio global, ${cuenta.rotulas} separando por la rótula, ${cuenta.conjunto} sin procedimiento. ${fallos} con fallos. Método de los nudos: ${cuentaNudos.completos} completos, ${cuentaNudos.detenidos} detenidos (necesitarían el método de las secciones). Secciones: ${cuentaSec.validos} cortes válidos resueltos por las dos partes (${cuentaSec.puntoO} ecuaciones con el punto de momentos fuera de los nudos, ${cuentaSec.proyeccion} con proyección), ${cuentaSec.rechazados} cortes rechazados.`);
