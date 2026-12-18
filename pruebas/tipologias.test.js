/* Pruebas matemáticas ampliadas (fase 6): tipologías de cerchas de 5 a 30 nudos.
   Para cada estructura se comprueba, con comprobaciones independientes entre sí:
     · resolución propia de la prueba (eliminación gaussiana escrita aquí, sin el motor) y
       coincidencia con el motor;
     · equilibrio global de fuerzas y de momentos y equilibrio de todos los nudos;
     · referencia analítica por la analogía de la viga (cerchas de cordones paralelos con
       cargas verticales): cordón = ±M/h, diagonal = −V/sen;
     · método de los nudos: resultados propios, equilibrio de cada paso, coincidencia con el
       motor y con órdenes alternativos;
     · método de las secciones: cortes válidos, las dos partes coinciden, ΣFx, ΣFy y ΣM de la
       parte, coincidencia con el motor y con los nudos;
     · clasificación: mecanismos (una barra menos), hiperestáticas (una barra más), formas
       críticas y estructuras próximas a una configuración inestable.
   Ejecutar:  node pruebas/tipologias.test.js        (TIPOLOGIAS_DETALLE=1 para ver cada caso) */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
globalThis.EA = { Modelo: M };
const Motor = require('../js/nucleo/motor.js');
const Iso = require('../js/didactica/isostatismo.js');
const Calculo = require('../js/didactica/calculo.js');
const Eq = require('../js/didactica/equilibrio.js');
const Nudos = require('../js/didactica/nudos.js');
const Sec = require('../js/didactica/secciones.js');

const DETALLE = !!process.env.TIPOLOGIAS_DETALLE;
// tolerancias (relativas a la mayor fuerza en juego; ver resumen-fase-6.md)
const TOL_EQ = 1e-9;      // residuos de equilibrio con los valores sin redondear
const TOL_MET = 1e-8;     // diferencias entre procedimientos (motor, nudos, secciones, propia)

let semilla = 20261217;
const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
const entre = (a, b) => a + Math.floor(azar() * (b - a + 1));

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const nombre = (i) => LETRAS[i % 26] + (i >= 26 ? Math.floor(i / 26) : '');

// ---------- generadores (datos como los de datos/ejemplos.js) ----------
// Cada uno devuelve { nombre, nudos: [[nom, x, y]], barras, apoyos, cargas, viga? }
function crear(tipo, pts, barras) {
  const nudos = pts.map((p, i) => [nombre(i), p[0], p[1]]);
  return { nombre: tipo, nudos, barras: barras.map(([a, b]) => [nombre(a), nombre(b)]), apoyos: [], cargas: [] };
}

// Cordones paralelos de p recuadros (inferior 0..p, superior p+1..2p+1). diag(i): 'pratt',
// 'howe' o 'alterna'. Pratt: diagonales bajando hacia el centro; Howe: al revés.
function paralelos(tipo, p, a, h) {
  const pts = [], B = [];
  for (let i = 0; i <= p; i += 1) pts.push([i * a, 0]);
  for (let i = 0; i <= p; i += 1) pts.push([i * a, h]);
  const inf = (i) => i, sup = (i) => p + 1 + i;
  for (let i = 0; i < p; i += 1) { B.push([inf(i), inf(i + 1)]); B.push([sup(i), sup(i + 1)]); }
  for (let i = 0; i <= p; i += 1) B.push([inf(i), sup(i)]);
  for (let i = 0; i < p; i += 1) {
    const izq = i < p / 2;
    let bajaDerecha;   // diagonal de sup(i) a inf(i+1)
    if (tipo === 'pratt') bajaDerecha = izq;
    else if (tipo === 'howe') bajaDerecha = !izq;
    else bajaDerecha = i % 2 === 0;
    B.push(bajaDerecha ? [sup(i), inf(i + 1)] : [inf(i), sup(i + 1)]);
  }
  const s = crear(tipo, pts, B);
  s.viga = { L: p * a, h, inf: [...Array(p + 1).keys()].map(inf), sup: [...Array(p + 1).keys()].map(sup) };
  return s;
}

// Warren de p triángulos abajo (inferior 0..p, superior p+1..2p en los puntos medios).
function warren(p, a, h) {
  const pts = [], B = [];
  for (let i = 0; i <= p; i += 1) pts.push([i * a, 0]);
  for (let i = 0; i < p; i += 1) pts.push([(i + 0.5) * a, h]);
  const sup = (i) => p + 1 + i;
  for (let i = 0; i < p; i += 1) B.push([i, i + 1]);
  for (let i = 0; i < p - 1; i += 1) B.push([sup(i), sup(i + 1)]);
  for (let i = 0; i < p; i += 1) { B.push([i, sup(i)]); B.push([sup(i), i + 1]); }
  const s = crear('warren', pts, B);
  s.viga = { L: p * a, h, inf: [...Array(p + 1).keys()], sup: [...Array(p).keys()].map(sup) };
  return s;
}

// Cercha triangular (cubierta a dos aguas) de p recuadros (p par): montantes y diagonales.
function triangular(p, a, h) {
  const pts = [], B = [];
  for (let i = 0; i <= p; i += 1) pts.push([i * a, 0]);
  const alt = (i) => h * (1 - Math.abs(2 * i / p - 1));
  for (let i = 1; i < p; i += 1) pts.push([i * a, alt(i)]);
  const sup = (i) => (i === 0 ? 0 : i === p ? p : p + i);   // los extremos son los del cordón inferior
  for (let i = 0; i < p; i += 1) { B.push([i, i + 1]); B.push([sup(i), sup(i + 1)]); }
  for (let i = 1; i < p; i += 1) B.push([i, sup(i)]);
  for (let i = 1; i < p - 1; i += 1) B.push(i < p / 2 ? [i, sup(i + 1)] : [sup(i), i + 1]);
  return crear('triangular', pts, B);
}

// Voladizo: cordones paralelos anclados a un muro en x = 0 (apoyo fijo abajo y móvil
// horizontal arriba), libre en el extremo.
function voladizo(p, a, h) {
  const s = paralelos('alterna', p, a, h);
  s.nombre = 'voladizo';
  delete s.viga;
  s.apoyos = [[nombre(0), 'fijo'], [nombre(p + 1), 'movil', 0]];
  return s;
}

// Asimétrica: cordón superior inclinado (a un agua) y recuadros de anchos distintos.
function asimetrica(p, h0, h1) {
  const xs = [0];
  for (let i = 0; i < p; i += 1) xs.push(xs[i] + 2 + entre(0, 4) * 0.5);
  const L = xs[p];
  const pts = [], B = [];
  xs.forEach((x) => pts.push([x, 0]));
  xs.forEach((x) => pts.push([x, Math.round((h0 + (h1 - h0) * x / L) * 100) / 100]));
  const inf = (i) => i, sup = (i) => p + 1 + i;
  for (let i = 0; i < p; i += 1) { B.push([inf(i), inf(i + 1)]); B.push([sup(i), sup(i + 1)]); }
  for (let i = 0; i <= p; i += 1) B.push([inf(i), sup(i)]);
  for (let i = 0; i < p; i += 1) B.push(i % 3 === 1 ? [inf(i), sup(i + 1)] : [sup(i), inf(i + 1)]);
  return crear('asimétrica', pts, B);
}

// Triarticulada: dos cerchas triangulares unidas solo en la clave, con dos apoyos fijos.
function triarticulada(p, a, h) {
  // mitad izquierda: inferior 0..p (de 0 a p·a), superior subiendo hasta la clave
  const pts = [], B = [];
  const add = (x, y) => { pts.push([x, y]); return pts.length - 1; };
  const L = 2 * p * a;
  const izqInf = [], izqSup = [], derInf = [], derSup = [];
  for (let i = 0; i < p; i += 1) izqInf.push(add(i * a, 0));
  for (let i = 1; i <= p; i += 1) izqSup.push(add(i * a, h * i / p));   // izqSup[p-1] = clave
  const clave = izqSup[p - 1];
  for (let i = 0; i < p; i += 1) derInf.push(add(L - i * a, 0));
  for (let i = 1; i < p; i += 1) derSup.push(add(L - i * a, h * i / p));
  derSup.push(clave);
  [[izqInf, izqSup], [derInf, derSup]].forEach(([I, S]) => {
    for (let i = 0; i < p - 1; i += 1) B.push([I[i], I[i + 1]]);
    B.push([I[0], S[0]]);
    for (let i = 0; i < p - 1; i += 1) B.push([S[i], S[i + 1]]);
    for (let i = 1; i < p; i += 1) B.push([I[i], S[i - 1]]);
    for (let i = 1; i < p; i += 1) B.push([I[i], S[i]]);
  });
  const s = crear('triarticulada', pts, B);
  s.apoyos = [[nombre(izqInf[0]), 'fijo'], [nombre(derInf[0]), 'fijo']];
  return s;
}

// Irregular: cordones paralelos con los nudos desplazados al azar (misma topología).
function irregular(p, a, h) {
  const s = paralelos('alterna', p, a, h);
  s.nombre = 'irregular';
  delete s.viga;
  s.nudos = s.nudos.map(([n, x, y], i) => [n, Math.round((x + (i ? (azar() - 0.5) * 0.6 * a : 0)) * 100) / 100, Math.round((y + (y ? (azar() - 0.5) * 0.5 * h : 0)) * 100) / 100]);
  return s;
}

// apoyos simples (fijo en el primero, móvil en el último del cordón inferior) y cargas
function apoyar(s, idxFijo, idxMovil, ang) {
  if (!s.apoyos.length) s.apoyos = [[nombre(idxFijo), 'fijo'], [nombre(idxMovil), 'movil', ang]];
  return s;
}
function cargar(s, modo) {
  const ns = s.nudos.map((x) => x[0]);
  if (modo === 'verticales' && s.viga) {
    // cargas verticales en nudos del cordón (analogía de la viga)
    s.viga.inf.concat(s.viga.sup).forEach((k) => { if (azar() < 0.4) s.cargas.push([nombre(k), entre(1, 20), -90]); });
    if (!s.cargas.length) s.cargas.push([nombre(s.viga.sup[1] || s.viga.sup[0]), 10, -90]);
    return s;
  }
  const n = entre(2, 5);
  for (let i = 0; i < n; i += 1) s.cargas.push([ns[entre(0, ns.length - 1)], entre(1, 25), [-90, 0, 180, -45, -120, 30, -60, 90][entre(0, 7)]]);
  return s;
}

// ---------- resolución propia (independiente del motor) ----------
function gauss(A, c) {
  const n = A.length, Mx = A.map((f, i) => [...f, c[i]]);
  for (let k = 0; k < n; k += 1) {
    let p = k;
    for (let i = k + 1; i < n; i += 1) if (Math.abs(Mx[i][k]) > Math.abs(Mx[p][k])) p = i;
    if (Math.abs(Mx[p][k]) < 1e-14) return null;
    [Mx[k], Mx[p]] = [Mx[p], Mx[k]];
    for (let i = k + 1; i < n; i += 1) { const f = Mx[i][k] / Mx[k][k]; for (let j = k; j <= n; j += 1) Mx[i][j] -= f * Mx[k][j]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i -= 1) { let v = Mx[i][n]; for (let j = i + 1; j < n; j += 1) v -= Mx[i][j] * x[j]; x[i] = v / Mx[i][i]; }
  return x;
}
function propia(e) {
  const m = Iso.aModeloCalculo(e), n = m.nudos.length, nb = m.barras.length;
  const A = [...Array(2 * n)].map(() => new Array(nb + m.reacciones.length).fill(0)), F = new Array(2 * n).fill(0);
  m.barras.forEach((b, i) => {
    const P = m.nudos[b.a], Q = m.nudos[b.b], L = Math.hypot(Q.x - P.x, Q.y - P.y), ux = (Q.x - P.x) / L, uy = (Q.y - P.y) / L;
    A[2 * b.a][i] += ux; A[2 * b.a + 1][i] += uy; A[2 * b.b][i] -= ux; A[2 * b.b + 1][i] -= uy;
  });
  m.reacciones.forEach((r, j) => { A[2 * r.k][nb + j] += r.ux; A[2 * r.k + 1][nb + j] += r.uy; });
  m.cargas.forEach((c) => { F[2 * c.k] -= c.fx; F[2 * c.k + 1] -= c.fy; });
  if (A.length !== A[0].length) return null;
  const x = gauss(A, F);
  return x && { N: x.slice(0, nb), R: x.slice(nb), m };
}

// ---------- registro de errores máximos ----------
const maxErr = {};
const anota = (k, v) => { maxErr[k] = Math.max(maxErr[k] || 0, v); };
const cuenta = { estructuras: 0, porNudos: {}, porTipo: {}, nudosCompletos: 0, nudosDetenidos: 0, ordenesAlt: 0, cortes: 0, cortesValidos: 0, cortesPuntoO: 0, cortesProy: 0, analitica: 0, mecanismos: 0, hiper: 0, criticas: 0, casiInestables: 0 };
let fallos = 0;
function prueba(nombre0, fn) {
  try { fn(); } catch (err) { fallos += 1; console.error('✗ ' + nombre0 + '\n  ' + err.message); }
}

// ---------- revisión completa de una estructura ----------
function revisar(spec, etiqueta) {
  const e = M.desdeEjemplo(spec);
  const r = Calculo.calcular(e);
  assert.ok(r.valido, `${etiqueta}: el motor no la resuelve (${r.motivo})`);
  const n = e.nudos.length, b = e.barras.length;
  cuenta.estructuras += 1;
  cuenta.porNudos[n] = (cuenta.porNudos[n] || 0) + 1;
  cuenta.porTipo[spec.nombre] = (cuenta.porTipo[spec.nombre] || 0) + 1;
  const m = Iso.aModeloCalculo(e);
  const esc = Math.max(1, ...m.cargas.map((c) => Math.hypot(c.fx, c.fy)));
  const escN = Math.max(esc, ...r.barras.map((x) => Math.abs(x.N)), ...r.reacciones.map((x) => Math.abs(x.valor)));
  const L = Motor.escala(m);
  // 1. resolución propia
  const P = propia(e);
  assert.ok(P, `${etiqueta}: la resolución propia falla`);
  const dProp = Math.max(...P.N.map((v, i) => Math.abs(v - r.barras[i].N)), ...P.R.map((v, j) => Math.abs(v - r.reacciones[j].valor)));
  anota('propia frente al motor', dProp / escN);
  assert.ok(dProp <= TOL_MET * escN, `${etiqueta}: resolución propia ≠ motor (${dProp})`);
  // 2. equilibrio global y de los nudos con los valores de la resolución propia
  let sx = 0, sy = 0, sm = 0;
  const res = new Array(2 * n).fill(0);
  m.cargas.forEach((c) => { const Q = m.nudos[c.k]; sx += c.fx; sy += c.fy; sm += Q.x * c.fy - Q.y * c.fx; res[2 * c.k] += c.fx; res[2 * c.k + 1] += c.fy; });
  m.reacciones.forEach((x, j) => { const Q = m.nudos[x.k], fx = P.R[j] * x.ux, fy = P.R[j] * x.uy; sx += fx; sy += fy; sm += Q.x * fy - Q.y * fx; res[2 * x.k] += fx; res[2 * x.k + 1] += fy; });
  m.barras.forEach((bb, i) => {
    const A = m.nudos[bb.a], B = m.nudos[bb.b], Lb = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / Lb, uy = (B.y - A.y) / Lb;
    res[2 * bb.a] += P.N[i] * ux; res[2 * bb.a + 1] += P.N[i] * uy; res[2 * bb.b] -= P.N[i] * ux; res[2 * bb.b + 1] -= P.N[i] * uy;
  });
  anota('ΣF global', Math.hypot(sx, sy) / escN);
  anota('ΣM global', Math.abs(sm) / (escN * Math.max(L, ...m.nudos.map((q) => Math.hypot(q.x, q.y)))));
  anota('equilibrio de los nudos', Math.max(...res.map(Math.abs)) / escN);
  assert.ok(Math.hypot(sx, sy) <= TOL_EQ * escN, `${etiqueta}: ΣF global`);
  assert.ok(Math.abs(sm) <= TOL_EQ * escN * Math.max(L, ...m.nudos.map((q) => Math.hypot(q.x, q.y))), `${etiqueta}: ΣM global`);
  assert.ok(Math.max(...res.map(Math.abs)) <= TOL_EQ * escN, `${etiqueta}: equilibrio de los nudos`);
  // 3. procedimiento de reacciones (apartado 2): cada ecuación escrita suma cero
  const p = Eq.procedimiento(e, r);
  if (p.metodo !== 'conjunto') {
    [...p.pasos.map((s) => s.ec), ...(p.juntas ? p.juntas.ecuaciones : []), p.comprobacion].forEach((ec) => {
      const mx = Math.max(1, ...ec.terminos.map((t) => Math.abs(t.inc ? t.coef * t.inc.valor : t.valor)));
      anota('ecuaciones del apartado 2', Math.abs(ec.suma) / mx);
      assert.ok(Math.abs(ec.suma) < 1e-9 * mx, `${etiqueta}: ${ec.lhs}`);
    });
  }
  // 4. método de los nudos
  const T = Nudos.resolver(e, r, []);
  anota('nudos frente al motor', T.dif / escN);
  assert.ok(T.ok, `${etiqueta}: nudos ≠ motor (${T.dif})`);
  if (T.J.completo) cuenta.nudosCompletos += 1; else cuenta.nudosDetenidos += 1;
  T.J.orden.forEach((o, q) => {
    let fx = 0, fy = 0;
    o.conocidas.forEach((f) => { fx += f.fx; fy += f.fy; });
    o.U.forEach((u) => { fx += u.v * u.ux; fy += u.v * u.uy; });
    anota('equilibrio de cada paso de los nudos', Math.hypot(fx, fy) / escN);
    assert.ok(Math.hypot(fx, fy) <= 1e-8 * escN, `${etiqueta}: nudos, paso ${q + 1}`);
  });
  // órdenes alternativos: en algunos pasos, el primer «otro» nudo posible
  if (T.J.completo) {
    const pasosAlt = T.J.orden.map((o, q) => q).filter((q) => T.J.orden[q].otros.length).slice(0, 4);
    pasosAlt.forEach((q) => {
      const pref = [...T.J.orden.slice(0, q).map((o) => o.k), T.J.orden[q].otros[0]];
      const T2 = Nudos.resolver(e, r, pref);
      assert.ok(T2.J.completo && T2.J.prefijoRoto == null, `${etiqueta}: orden alternativo en el paso ${q + 1}`);
      const d = Math.max(...T2.J.N.map((v, i) => Math.abs(v - T.J.N[i])));
      anota('nudos: orden alternativo frente al automático', d / escN);
      assert.ok(d <= TOL_MET * escN, `${etiqueta}: el orden alternativo da otros resultados (${d})`);
      cuenta.ordenesAlt += 1;
    });
  }
  // 5. referencia analítica (analogía de la viga)
  if (spec.viga && spec.analitica) analitica(spec, e, r, etiqueta);
  // 6. método de las secciones
  const combos = [];
  if (b <= 24) {
    for (let x = 0; x < b; x += 1) for (let y = x + 1; y < b; y += 1) for (let z = y + 1; z < b; z += 1) combos.push([x, y, z]);
  } else {
    for (let t = 0; t < 1500; t += 1) {
      const c = [];
      while (c.length < 3) { const i = entre(0, b - 1); if (!c.includes(i)) c.push(i); }
      combos.push(c);
    }
  }
  // cortes «como en clase»: rectas (verticales entre columnas de nudos y otras al azar) que
  // atraviesan exactamente tres barras
  const pts = e.nudos, xs = [...new Set(pts.map((q) => q.x))].sort((a, c) => a - c);
  const rectas = [];
  for (let i = 0; i + 1 < xs.length; i += 1) rectas.push({ x: (xs[i] + xs[i + 1]) / 2, y: 0, ux: 0, uy: 1 });
  const x0 = Math.min(...pts.map((q) => q.x)), x1 = Math.max(...pts.map((q) => q.x)), y0 = Math.min(...pts.map((q) => q.y)), y1 = Math.max(...pts.map((q) => q.y));
  for (let t = 0; t < 300; t += 1) { const a = azar() * Math.PI; rectas.push({ x: x0 + azar() * (x1 - x0), y: y0 + azar() * (y1 - y0), ux: Math.cos(a), uy: Math.sin(a) }); }
  const vistos = new Set(combos.map((c) => c.slice().sort((a, c2) => a - c2).join(',')));
  rectas.forEach((l) => {
    const lado = (q) => (q.x - l.x) * l.uy - (q.y - l.y) * l.ux;
    const c = [];
    e.barras.forEach((bb, i) => { if (lado(M.nudo(e, bb.a)) * lado(M.nudo(e, bb.b)) < 0) c.push(i); });
    const k = c.join(',');
    if (c.length === 3 && !vistos.has(k)) { vistos.add(k); combos.push(c); }
  });
  combos.forEach((c) => {
    cuenta.cortes += 1;
    const A = Sec.analizar(e, r, c, null);
    if (!A.ok) return;
    cuenta.cortesValidos += 1;
    const vals = [];
    [0, 1].forEach((s0) => {
      const B = Sec.analizar(e, r, c, A.partes[s0][0]);
      assert.ok(B.comprobacion.ok, `${etiqueta}: corte ${c}, parte ${s0}: ΣF o ΣM no se cumplen`);
      anota('secciones: ΣFx, ΣFy de la parte', Math.hypot(B.comprobacion.sx, B.comprobacion.sy) / escN);
      anota('secciones: ΣM de la parte (otro punto)', Math.abs(B.comprobacion.sm) / (escN * L));
      anota('secciones frente al motor', B.difMotor / escN);
      assert.ok(B.difMotor <= TOL_MET * escN, `${etiqueta}: corte ${c}: secciones ≠ motor (${B.difMotor})`);
      B.U.forEach((u) => {
        if (T.J.N[u.i] != null) {
          const d = Math.abs(B.val.get(u.i) - T.J.N[u.i]);
          anota('secciones frente a nudos', d / escN);
          assert.ok(d <= TOL_MET * escN, `${etiqueta}: corte ${c}: secciones ≠ nudos`);
        }
      });
      B.pasos.forEach((q) => { if (q.tipo === 'M' && q.nudoO == null) cuenta.cortesPuntoO += 1; if (q.tipo === 'P') cuenta.cortesProy += 1; });
      vals.push(B.U.map((u) => B.val.get(u.i)));
    });
    const d = Math.max(...vals[0].map((v, i) => Math.abs(v - vals[1][i])));
    anota('secciones: una parte frente a la otra', d / escN);
    assert.ok(d <= TOL_MET * escN, `${etiqueta}: corte ${c}: las dos partes difieren (${d})`);
  });
  if (DETALLE) console.log(`  ${etiqueta}: n = ${n}, b = ${b}, nudos ${T.J.completo ? 'completo' : 'detenido'}`);
  return { e, r, T };
}

// Analogía de la viga para cordones paralelos con cargas verticales y apoyos simples en los
// extremos del cordón inferior: para cada recuadro, el corte (superior, diagonal, inferior).
function analitica(spec, e, r, etiqueta) {
  const { L, h } = spec.viga;
  const pos = new Map(spec.nudos.map(([nm, x, y]) => [nm, { x, y }]));
  const cargas = spec.cargas.map(([nm, P]) => ({ x: pos.get(nm).x, P }));
  const RA = cargas.reduce((a, c) => a + c.P * (L - c.x) / L, 0);
  const Mx = (x) => RA * x - cargas.reduce((a, c) => a + (c.x < x - 1e-9 ? c.P * (x - c.x) : 0), 0);
  const Vizq = (x) => RA - cargas.reduce((a, c) => a + (c.x <= x + 1e-9 ? c.P : 0), 0);   // cortante a la derecha de x
  const nomB = (b) => [M.nudo(e, b.a), M.nudo(e, b.b)];
  const esc = Math.max(...cargas.map((c) => c.P));
  let k = 0;
  e.barras.forEach((b, i) => {
    const [A, B] = nomB(b);
    if (Math.abs(A.y - B.y) < 1e-9 || Math.abs(A.x - B.x) < 1e-9) return;   // solo las diagonales
    // diagonal entre x0 y x1: el corte por el recuadro corta también los dos cordones
    const x0 = Math.min(A.x, B.x), x1 = Math.max(A.x, B.x);
    const izq = A.x < B.x ? A : B, der = A.x < B.x ? B : A;
    const uy = (der.y - izq.y) / Math.hypot(der.x - izq.x, der.y - izq.y);
    // parte izquierda: ΣFy = 0 → V + N·uy = 0 (N sale de la parte hacia la derecha)
    const Nd = -Vizq(x0) / uy;
    const dd = Math.abs(Nd - r.barras[i].N);
    anota('analítica (viga): diagonales', dd / esc);
    assert.ok(dd <= 1e-9 * esc, `${etiqueta}: diagonal ${r.barras[i].nombre}: ${Nd} frente a ${r.barras[i].N}`);
    // cordones del recuadro: el superior, con momentos en el extremo inferior de la diagonal; el
    // inferior, en el superior
    const bajo = A.y < B.y ? A : B, alto = A.y < B.y ? B : A;
    e.barras.forEach((c, j) => {
      const [C, D] = nomB(c);
      if (Math.abs(C.y - D.y) > 1e-9 || Math.min(C.x, D.x) > x0 + 1e-9 || Math.max(C.x, D.x) < x1 - 1e-9) return;
      const esSup = Math.abs(C.y - h) < 1e-9;
      const N = esSup ? -Mx(bajo.x) / h : Mx(alto.x) / h;
      const dc = Math.abs(N - r.barras[j].N);
      anota('analítica (viga): cordones', dc / esc);
      assert.ok(dc <= 1e-9 * esc, `${etiqueta}: cordón ${r.barras[j].nombre}: ${N} frente a ${r.barras[j].N}`);
    });
    k += 1;
  });
  assert.ok(k > 0);
  cuenta.analitica += 1;
}

// ---------- 1. ejemplos resueltos a mano ----------
prueba('triángulo simétrico: N = −P/(2·sen α), tirante = P/(2·tan α)', () => {
  for (const [s, hh] of [[4, 1], [6, 2], [8, 3], [3, 4]]) {
    const P = 10, al = Math.atan2(hh, s / 2);
    const e = M.desdeEjemplo({ nombre: 't', nudos: [['A', 0, 0], ['B', s, 0], ['C', s / 2, hh]], barras: [['A', 'B'], ['A', 'C'], ['B', 'C']], apoyos: [['A', 'fijo'], ['B', 'movil', 90]], cargas: [['C', P, -90]] });
    const r = Calculo.calcular(e), N = (nm) => r.barras.find((x) => x.nombre === nm).N;
    assert.ok(Math.abs(N('AC') + P / (2 * Math.sin(al))) < 1e-12 * P);
    assert.ok(Math.abs(N('BC') + P / (2 * Math.sin(al))) < 1e-12 * P);
    assert.ok(Math.abs(N('AB') - P / (2 * Math.tan(al))) < 1e-12 * P);
    const T = Nudos.resolver(e, r, []);
    assert.ok(Math.abs(T.J.N[e.barras.findIndex((b) => M.nombreBarra(e, b) === 'AB')] - P / (2 * Math.tan(al))) < 1e-12 * P);
  }
});

prueba('ménsula de dos barras: tirante horizontal y jabalcón (P·L/h y −P·√(L²+h²)/h)', () => {
  const P = 12, Lm = 3, hh = 2;
  const e = M.desdeEjemplo({ nombre: 'm', nudos: [['A', 0, 0], ['B', 0, hh], ['C', Lm, hh]], barras: [['B', 'C'], ['A', 'C']], apoyos: [['A', 'fijo'], ['B', 'fijo']], cargas: [['C', P, -90]] });
  // dos apoyos fijos y dos barras: b + r = 6 = 2n
  const r = Calculo.calcular(e), N = (nm) => r.barras.find((x) => x.nombre === nm).N;
  assert.ok(r.valido);
  assert.ok(Math.abs(N('BC') - P * Lm / hh) < 1e-12 * P);
  assert.ok(Math.abs(N('AC') + P * Math.hypot(Lm, hh) / hh) < 1e-12 * P);
});

prueba('cercha de tres recuadros (fase 5) resuelta a mano: 32/3, −16/3, −20/3', () => {
  const e = M.desdeEjemplo({ nombre: 'h', nudos: [['A', 0, 0], ['B', 4, 0], ['C', 8, 0], ['D', 12, 0], ['E', 4, 3], ['F', 8, 3]], barras: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['A', 'E'], ['E', 'F'], ['F', 'D'], ['B', 'E'], ['C', 'F'], ['E', 'C']], apoyos: [['A', 'fijo'], ['D', 'movil', 90]], cargas: [['B', 12, -90]] });
  const r = Calculo.calcular(e);
  // por coordenadas de los extremos (los nombres se reordenan al normalizar)
  const N = (x1, y1, x2, y2) => r.barras[e.barras.findIndex((b) => { const A = M.nudo(e, b.a), B = M.nudo(e, b.b); return (A.x === x1 && A.y === y1 && B.x === x2 && B.y === y2) || (A.x === x2 && A.y === y2 && B.x === x1 && B.y === y1); })].N;
  assert.ok(Math.abs(N(4, 0, 8, 0) - 32 / 3) < 1e-12 && Math.abs(N(4, 3, 8, 3) + 16 / 3) < 1e-12 && Math.abs(N(4, 3, 8, 0) + 20 / 3) < 1e-12);
});

// ---------- 2. tipologías y tamaños ----------
const casos = [];
const conViga = (s) => { s.analitica = true; return s; };
// tamaños objetivo: 5, 10, 15, 20 y 30 nudos (lo más próximo que permite cada tipología)
const recuadros = { pratt: [2, 4, 6, 9, 14], howe: [2, 4, 6, 9, 14], paralelos: [2, 4, 6, 9, 14], warren: [2, 4, 7, 9, 14], triangular: [2, 4, 8, 10, 14], voladizo: [2, 4, 6, 9, 14], asimetrica: [2, 4, 6, 9, 14], triarticulada: [2, 3, 4, 5, 8], irregular: [2, 4, 6, 9, 14] };
for (let v = 0; v < 3; v += 1) {
  recuadros.pratt.forEach((p) => casos.push(conViga(cargar(apoyar(paralelos('pratt', p, 2 + v * 0.5, 2 + v * 0.5), 0, p, 90), 'verticales'))));
  recuadros.howe.forEach((p) => casos.push(conViga(cargar(apoyar(paralelos('howe', p, 3, 2.5 + v * 0.25), 0, p, 90), 'verticales'))));
  recuadros.warren.forEach((p) => casos.push(conViga(cargar(apoyar(warren(p, 3 - v * 0.5, 2 + v * 0.5), 0, p, 90), 'verticales'))));
  recuadros.paralelos.forEach((p) => { const s0 = paralelos('alterna', p, 2.5, 2); s0.nombre = 'cordones paralelos'; casos.push(cargar(apoyar(s0, 0, p, [90, 60, 120][v]), 'mixtas')); });
  recuadros.triangular.forEach((p) => casos.push(cargar(apoyar(triangular(p, 2, 1.5 + p * 0.25), 0, p, [90, 75, 110][v]), 'mixtas')));
  recuadros.voladizo.forEach((p) => casos.push(cargar(voladizo(p, 2, 2.5), 'mixtas')));
  recuadros.asimetrica.forEach((p) => casos.push(cargar(apoyar(asimetrica(p, 1.5, 4), 0, p, [90, 45, 135][v]), 'mixtas')));
  recuadros.triarticulada.forEach((p) => casos.push(cargar(triarticulada(p, 2, 1 + p * 0.6), 'mixtas')));
  recuadros.irregular.forEach((p) => casos.push(cargar(apoyar(irregular(p, 3, 2.5), 0, p, [90, 80, 100][v]), 'mixtas')));
}
const t0 = Date.now();
casos.forEach((s, q) => prueba(`${s.nombre} ${q}`, () => revisar(s, `${s.nombre} (${s.nudos.length} nudos, caso ${q})`)));
const tTip = Date.now() - t0;

// ---------- 3. clasificación: mecanismos, hiperestáticas, formas críticas ----------
prueba('quitar una barra da un mecanismo; añadir una, una hiperestática', () => {
  casos.filter((s, q) => q % 5 === 0).forEach((s) => {
    const e = M.desdeEjemplo(s);
    const m = Iso.aModeloCalculo(e);
    const sin = Object.assign({}, m, { barras: m.barras.slice(1) });
    const C1 = Motor.clasificar(sin);
    assert.ok(C1.m >= 1 && C1.tipo !== 'isostatica', `${s.nombre}: sin una barra debería ser un mecanismo (${C1.tipo})`);
    cuenta.mecanismos += 1;
    // barra nueva entre dos nudos no unidos
    const unidos = new Set(m.barras.map((b) => Math.min(b.a, b.b) + '-' + Math.max(b.a, b.b)));
    let extra = null;
    for (let a = 0; a < m.nudos.length && !extra; a += 1) for (let b2 = a + 1; b2 < m.nudos.length && !extra; b2 += 1) if (!unidos.has(a + '-' + b2)) extra = { a, b: b2 };
    const con = Object.assign({}, m, { barras: m.barras.concat([extra]) });
    const C2 = Motor.clasificar(con);
    assert.strictEqual(C2.tipo, 'hiperestatica', `${s.nombre}: con una barra más debería ser hiperestática`);
    assert.strictEqual(C2.h, 1);
    cuenta.hiper += 1;
  });
});

prueba('formas críticas: b + r = 2n pero no isostática (nudo con dos barras alineadas, reacciones concurrentes)', () => {
  // triángulo aplastado: C en la recta AB
  const m1 = { nudos: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 0 }], barras: [{ a: 0, b: 2 }, { a: 2, b: 1 }, { a: 0, b: 1 }], reacciones: [{ k: 0, ux: 1, uy: 0 }, { k: 0, ux: 0, uy: 1 }, { k: 1, ux: 0, uy: 1 }], cargas: [] };
  const C1 = Motor.clasificar(m1);
  assert.ok(C1.cumpleRecuento && C1.tipo !== 'isostatica', C1.tipo);
  // cercha Pratt con el apoyo móvil horizontal en el mismo cordón que el fijo: reacciones concurrentes
  const s = apoyar(paralelos('pratt', 4, 3, 2), 0, 4, 0);
  const m2 = Iso.aModeloCalculo(M.desdeEjemplo(s));
  const C2 = Motor.clasificar(m2);
  assert.ok(C2.cumpleRecuento && C2.tipo !== 'isostatica');
  assert.ok(Motor.validar(m2).some((v) => v.codigo === 'reacciones-concurrentes'));
  // recuadro sin diagonal (cuatro barras y cuatro reacciones en dos fijos): mecanismo y redundancia
  const m3 = { nudos: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }], barras: [{ a: 0, b: 1 }, { a: 1, b: 2 }, { a: 2, b: 3 }, { a: 3, b: 0 }], reacciones: [{ k: 0, ux: 1, uy: 0 }, { k: 0, ux: 0, uy: 1 }, { k: 1, ux: 1, uy: 0 }, { k: 1, ux: 0, uy: 1 }], cargas: [] };
  const C3 = Motor.clasificar(m3);
  assert.ok(C3.cumpleRecuento && C3.tipo === 'mixta', C3.tipo);
  cuenta.criticas += 3;
});

prueba('próximas a una configuración inestable: se avisa (amplificación) y los resultados siguen siendo exactos', () => {
  [0.5, 0.2, 0.05, 0.01, 1e-3].forEach((hh) => {
    const m = { nudos: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: hh }], barras: [{ a: 0, b: 2 }, { a: 2, b: 1 }, { a: 0, b: 1 }], reacciones: [{ k: 0, ux: 1, uy: 0 }, { k: 0, ux: 0, uy: 1 }, { k: 1, ux: 0, uy: 1 }], cargas: [{ k: 2, fx: 0, fy: -10 }] };
    const s = Motor.resolver(m);
    assert.ok(s.valido);
    const exacto = -10 / (2 * Math.sin(Math.atan2(hh, 2)));
    assert.ok(Math.abs(s.N[0] - exacto) <= 1e-9 * Math.abs(exacto), `h = ${hh}: ${s.N[0]} frente a ${exacto}`);
    anota('casi inestable: error relativo', Math.abs(s.N[0] - exacto) / Math.abs(exacto));
    if (hh <= 0.05) { assert.ok(s.C.casiMecanismo, `h = ${hh}: debería avisar`); cuenta.casiInestables += 1; }
  });
});

prueba('escala: la misma cercha en mm y en km y con cargas de 1e-3 a 1e4 kN da lo mismo (relativo)', () => {
  const base = paralelos('pratt', 4, 3, 2);
  apoyar(base, 0, 4, 90);
  base.cargas = [[nombre(6), 10, -90], [nombre(7), 5, -60]];
  const ref = Motor.resolver(Iso.aModeloCalculo(M.desdeEjemplo(base)));
  [[1e-3, 1e-3], [1e3, 1e4], [1, 1e-3]].forEach(([fl, fc]) => {
    const m = Iso.aModeloCalculo(M.desdeEjemplo(base));
    m.nudos = m.nudos.map((q) => ({ x: q.x * fl, y: q.y * fl }));
    m.cargas = m.cargas.map((c) => ({ k: c.k, fx: c.fx * fc, fy: c.fy * fc }));
    const s = Motor.resolver(m);
    assert.ok(s.valido && s.C.tipo === 'isostatica', `escala ${fl}, cargas ${fc}`);
    const d = Math.max(...s.N.map((v, i) => Math.abs(v / fc - ref.N[i])));
    anota('cambio de escala', d / 10);
    assert.ok(d <= 1e-9 * 10, `escala ${fl}, cargas ${fc}: ${d}`);
    assert.ok(s.comprobaciones.ok);
  });
});

prueba('barras muy cortas (1 cm en una cercha de 12 m): se resuelve y se comprueba', () => {
  const m = Iso.aModeloCalculo(M.desdeEjemplo(apoyar(paralelos('pratt', 4, 3, 2), 0, 4, 90)));
  // un nudo nuevo a 1 cm del nudo 2 del cordón inferior, unido a él y al superior
  m.nudos.push({ x: m.nudos[2].x + 0.01, y: m.nudos[2].y + 0.01 });
  const k = m.nudos.length - 1;
  m.barras.push({ a: 2, b: k }, { a: k, b: 7 });
  m.cargas = [{ k, fx: 0, fy: -10 }];
  const s = Motor.resolver(m);
  assert.ok(s.valido && s.comprobaciones.ok);
});

prueba('cortes casi singulares: cordones casi paralelos (punto de momentos muy lejos) y barras casi concurrentes', () => {
  // cordón superior con una pendiente muy pequeña: el punto de momentos de la diagonal se aleja
  [0.1, 0.01, 1e-3, 1e-4].forEach((pend) => {
    const s = paralelos('pratt', 4, 3, 2);
    s.nudos = s.nudos.map(([nm, x, y]) => [nm, x, y ? y + pend * x : 0]);
    apoyar(s, 0, 4, 90); s.cargas = [[nombre(6), 10, -90], [nombre(2), 8, -120]];
    const e = M.desdeEjemplo(s), r = Calculo.calcular(e);
    assert.ok(r.valido);
    let alguno = false;
    e.barras.forEach((_, i) => e.barras.forEach((__, j) => e.barras.forEach((___, k) => {
      if (!(i < j && j < k)) return;
      const A = Sec.analizar(e, r, [i, j, k], null);
      if (!A.ok) return;
      alguno = true;
      [0, 1].forEach((q) => {
        const B = Sec.analizar(e, r, [i, j, k], A.partes[q][0]);
        const esc = Math.max(10, ...B.U.map((u) => Math.abs(B.valx.get(u.i))));
        anota('casi paralelas: secciones frente al motor', B.difMotor / esc);
        assert.ok(B.difMotor <= 1e-8 * esc && B.comprobacion.ok, `pendiente ${pend}: corte ${[i, j, k]}`);
      });
    })));
    assert.ok(alguno);
  });
  // tres barras que casi concurren: la estructura está cerca de ser un mecanismo; el corte lo dice
  [0.5, 0.05, 0.005].forEach((d) => {
    // dos triángulos unidos por tres barras que casi pasan por un mismo punto
    const sp = { nombre: 'c', nudos: [['A', 0, 0], ['B', 2, 0], ['C', 1, 1.5], ['D', 5, 0], ['E', 7, 0], ['F', 6, 1.5]], barras: [['A', 'B'], ['B', 'C'], ['A', 'C'], ['D', 'E'], ['E', 'F'], ['D', 'F'], ['B', 'D'], ['C', 'F'], ['C', 'D']], apoyos: [['A', 'fijo'], ['E', 'movil', 90]], cargas: [['F', 10, -90]] };
    // se acerca el nudo C a la recta BD para que BD, CF y CD casi concurran
    sp.nudos[2] = ['C', 1, d];
    sp.nudos[5] = ['F', 6, d + 1.5];
    const e = M.desdeEjemplo(sp), r = Calculo.calcular(e);
    if (!r.valido) return;
    let sens = 0;
    const b = e.barras.length;
    for (let x = 0; x < b; x += 1) for (let y = x + 1; y < b; y += 1) for (let z = y + 1; z < b; z += 1) {
      const A = Sec.analizar(e, r, [x, y, z], null);
      if (!A.ok) continue;
      if (A.sensible) sens += 1;
      const esc = Math.max(10, ...A.U.map((u) => Math.abs(A.valx.get(u.i))));
      anota('casi concurrentes: secciones frente al motor', A.difMotor / esc);
      assert.ok(A.difMotor <= 1e-8 * esc && A.comprobacion.ok, `d = ${d}`);
    }
    // con d pequeño el motor avisa (casi mecanismo) y los cortes por las barras casi concurrentes
    // se marcan como sensibles
    assert.strictEqual(r.C.casiMecanismo, d <= 0.05, `d = ${d}`);
    assert.strictEqual(sens > 0, d <= 0.05, `d = ${d}: ${sens} cortes sensibles`);
  });
});

prueba('independencia: con axiles del motor falsos, nudos y secciones dan lo mismo y el contraste lo detecta', () => {
  casos.filter((s0, q) => q % 9 === 0).forEach((sp) => {
    const e = M.desdeEjemplo(sp), r = Calculo.calcular(e);
    const falso = JSON.parse(JSON.stringify(r));
    falso.barras.forEach((b) => { b.N = 1e3 + Math.random() * 1e3; });
    const T1 = Nudos.resolver(e, r, []), T2 = Nudos.resolver(e, falso, []);
    assert.deepStrictEqual(T2.J.N, T1.J.N, `${sp.nombre}: los nudos usan los axiles del motor`);
    assert.ok(T1.ok && !T2.ok, `${sp.nombre}: el contraste de los nudos no detecta la diferencia`);
    const b = e.barras.length;
    let hecho = 0;
    for (let x = 0; x < b && hecho < 5; x += 1) for (let y = x + 1; y < b && hecho < 5; y += 1) for (let z = y + 1; z < b && hecho < 5; z += 1) {
      const A1 = Sec.analizar(e, r, [x, y, z], null);
      if (!A1.ok) continue;
      const A2 = Sec.analizar(e, falso, [x, y, z], null);
      assert.deepStrictEqual([...A2.valx], [...A1.valx], `${sp.nombre}: las secciones usan los axiles del motor`);
      assert.ok(A1.okMotor && !A2.okMotor);
      hecho += 1;
    }
  });
});

// ---------- resumen ----------
if (fallos) process.exitCode = 1;
const fmtE = (v) => v.toExponential(1);
console.log(`Tipologías: ${cuenta.estructuras} estructuras (${Object.entries(cuenta.porTipo).map(([k, v]) => `${k} ${v}`).join(', ')}); nudos por estructura: ${Object.entries(cuenta.porNudos).map(([k, v]) => `${k}: ${v}`).join(', ')}. ` +
  `Método de los nudos: ${cuenta.nudosCompletos} completos, ${cuenta.nudosDetenidos} detenidos, ${cuenta.ordenesAlt} órdenes alternativos. ` +
  `Secciones: ${cuenta.cortes} cortes probados, ${cuenta.cortesValidos} válidos resueltos por las dos partes (${cuenta.cortesPuntoO} ecuaciones con el punto de momentos fuera de los nudos, ${cuenta.cortesProy} con proyección). ` +
  `Analogía de la viga: ${cuenta.analitica} cerchas. Clasificación: ${cuenta.mecanismos} mecanismos, ${cuenta.hiper} hiperestáticas, ${cuenta.criticas} formas críticas, ${cuenta.casiInestables} casi inestables avisadas. ${fallos} con fallos. (${(tTip / 1000).toFixed(1)} s)`);
console.log('Errores máximos (relativos): ' + Object.entries(maxErr).map(([k, v]) => `${k} ${fmtE(v)}`).join('; '));
