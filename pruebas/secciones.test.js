/* Pruebas de la fase 5 (sin navegador): método de las secciones.
   · Validación del corte (alcance docente): tres barras; dos paralelas sí, tres paralelas o
     concurrentes no; dos partes; cada barra une las dos partes.
   · Ejercicio resuelto a mano; las dos partes dan lo mismo; coincidencia con el motor y con el
     método de los nudos en todos los cortes válidos de los ejemplos.
   · Presentación: cada ecuación escrita suma cero; cotas del esquema = brazos de la ecuación;
     monigote en cada ΣM; los esquemas de planteamiento no llevan resultados.
   Ejecutar desde la carpeta de la aplicación:  node pruebas/secciones.test.js */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
globalThis.EA = { Modelo: M };
globalThis.EA.Svg = require('../js/graficos/svg.js');
const Calculo = require('../js/didactica/calculo.js');
const Nudos = require('../js/didactica/nudos.js');
const Sec = require('../js/didactica/secciones.js');
const R = require('../js/graficos/resultados.js');
const SG = require('../js/graficos/secciones.js');
const EJEMPLOS = require('../datos/ejemplos.js');

let ok = 0;
function prueba(nombre, fn) {
  try { fn(); ok += 1; } catch (err) { console.error('✗ ' + nombre + '\n  ' + err.message); process.exitCode = 1; }
}
const cerca = (a, b, tol, txt) => assert.ok(Math.abs(a - b) <= (tol || 1e-6), `${txt || ''} ${a} ≠ ${b}`);
const ejemplo = (i) => M.desdeEjemplo(EJEMPLOS[i]);
const validos = EJEMPLOS.map((_, i) => i).filter((i) => Calculo.calcular(ejemplo(i)).valido);
const idx = (e, r, nombres) => nombres.map((n) => r.barras.findIndex((b) => b.nombre === n));
function todosLosCortes(e, r) {
  const b = e.barras.length, l = [];
  for (let a = 0; a < b; a += 1) for (let c = a + 1; c < b; c += 1) for (let d = c + 1; d < b; d += 1) l.push([a, c, d]);
  return l;
}

// Lee una ecuación escrita («a·b·c + …») y la evalúa; vals: valor de cada incógnita o reacción.
function evaluar(txt, vals) {
  const t = txt.replace(/<sub>(.*?)<\/sub>/g, '_$1');
  if (t === '0') return 0;
  let suma = 0;
  t.split(/(?= [+−] )/).forEach((p0, i) => {
    let p1 = p0.trim(), sg = 1;
    if (p1.startsWith('+ ')) p1 = p1.slice(2);
    else if (p1.startsWith('− ')) { sg = -1; p1 = p1.slice(2); } else if (i === 0 && p1.startsWith('−')) { sg = -1; p1 = p1.slice(1); }
    let v = 1;
    p1.split('·').forEach((f) => {
      let m;
      if ((m = f.match(/^(cos|sen) ([\d,]+)°$/))) { const a = Number(m[2].replace(',', '.')) * Math.PI / 180; v *= m[1] === 'cos' ? Math.cos(a) : Math.sin(a); } else if ((m = f.match(/^\((−?[\d,]+)\)$/))) v *= Number(m[1].replace('−', '-').replace(',', '.'));
      else if (/^[NR]_/.test(f)) { assert.ok(vals.has(f), 'símbolo desconocido ' + f); v *= vals.get(f); } else v *= Number(f.replace('−', '-').replace(',', '.'));
    });
    suma += sg * v;
  });
  return suma;
}

function revisarCorte(e, r, A, txt) {
  const esc = Math.max(1, ...A.ext.map((f) => Math.hypot(f.fx, f.fy)), ...A.pasos.map((p) => Math.abs(p.v)));
  assert.ok(A.comprobacion.ok, txt + ': ΣFx y ΣFy de la parte');
  assert.ok(A.okMotor, `${txt}: no coincide con el motor (${A.difMotor})`);
  A.pasos.forEach((p, q) => {
    // en la ecuación de cada paso solo interviene su incógnita
    if (p.tipo === 'M') {
      p.otras.forEach((o) => cerca(o.ux * (o.P.y - p.O.y) - o.uy * (o.P.x - p.O.x), 0, 1e-7, `${txt}: ${o.n} pasa por el punto de momentos`));
    } else if (p.conocidas) {
      // paralelas e inclinadas: entran ya calculadas en ΣFx o ΣFy, nunca en ejes inclinados
      assert.ok(p.eje === 'x' || p.eje === 'y', `${txt}: eje de la proyección`);
      p.otras.forEach((o) => assert.ok(A.pasos.indexOf(p) > A.pasos.findIndex((x) => x.u === o), `${txt}: ${o.n} se calcula antes`));
    } else {
      p.otras.forEach((o) => cerca(o.ux * p.n.x + o.uy * p.n.y, 0, 1e-9, `${txt}: ${o.n} perpendicular a la proyección`));
    }
    // la ecuación escrita (símbolos) suma cero con los valores
    const vals = new Map([[`N_${p.u.n}`, p.v]]);
    p.otras.forEach((o) => vals.set(`N_${o.n}`, A.val.get(o.i)));
    A.reac.forEach((x) => vals.set(`R_${x.name.slice(1)}`, x.v));
    const t1 = SG.cuerpo(p, false), t2 = SG.cuerpo(p, true);
    const tol = 0.03 * Math.max(1, esc / 10) * (1 + p.terminos.length);
    assert.ok(Math.abs(evaluar(t1, vals)) < tol, `${txt} paso ${q + 1}: «${t1}» = ${evaluar(t1, vals)}`);
    assert.ok(Math.abs(evaluar(t2, vals)) < tol, `${txt} paso ${q + 1} (sustituida): «${t2}»`);
    // cotas del esquema = brazos de la ecuación
    const svg = SG.pasoSVG(e, A, p, R);
    if (p.tipo === 'M') {
      const cotas = new Set([...svg.matchAll(/class="sc-ct[^"]*"[^>]*>([^<]+)</g)].map((m) => m[1]));
      const brazos = new Set([...p.terminos.map((x) => Math.abs(x.d)), ...p.ti.map((x) => Math.abs(x.d))].map((d) => globalThis.EA.Svg.num(d)));
      const lejos = /fuera del dibujo/.test(svg);
      if (!lejos) assert.deepStrictEqual([...cotas].sort(), [...brazos].sort(), `${txt} paso ${q + 1}: cotas ${[...cotas]} y brazos ${[...brazos]}`);
      assert.match(svg, /class="mpt mono"/, 'monigote en el punto de momentos');
    }
    // el esquema del paso no lleva resultados (solo cotas, ángulos y componentes de las cargas, que son datos)
    const sinCotas = svg.replace(/<text[^>]*class="cr-lt sc-compt"[^>]*>.*?<\/text>/g, '').replace(/<text[^>]*class="sc-ct[^>]*>[^<]*<\/text>/g, '').replace(/[\d,]+°/g, '').replace(/O \(.*?\)/g, '');
    assert.doesNotMatch(sinCotas.replace(/<[^>]*>/g, ' '), /\d,\d\d/, `${txt}: valores en el esquema del paso`);
  });
}

// ---------------------------------------------------------------------
prueba('cercha de tres recuadros resuelta a mano (Ritter): las dos partes', () => {
  // A(0,0) B(4,0) C(8,0) D(12,0) E(4,3) F(8,3); P = 12 kN ↓ en B. RAy = 8, RD = 4.
  // Corte BC, EC, EF. Parte izquierda (A, B, E):
  //   ΣMC: −8·8 + 12·4 − NEF·3 = 0 → NEF = −16/3;  ΣME: −8·4 + NBC·3 = 0 → NBC = 32/3;
  //   ΣFy (BC y EF horizontales): 8 − 12 − NEC·0,6 = 0 → NEC = −20/3.
  const e = M.estadoVacio(), n = {};
  [['A', 0, 0], ['B', 4, 0], ['C', 8, 0], ['D', 12, 0], ['E', 4, 3], ['F', 8, 3]].forEach(([k, x, y]) => { n[k] = M.anadirNudo(e, x, y, k).id; });
  'AB BC CD AE EF FD BE CF EC'.split(' ').forEach((s) => M.anadirBarra(e, n[s[0]], n[s[1]]));
  M.ponerApoyo(e, n.A, 'fijo'); M.ponerApoyo(e, n.D, 'movil', 90);
  M.anadirCarga(e, n.B, 12, -90);
  const r = Calculo.calcular(e);
  assert.ok(r.valido, r.motivo);
  const corte = idx(e, r, ['BC', 'EC', 'EF']);
  const A = Sec.analizar(e, r, corte, null);
  assert.ok(A.ok, A.motivo);
  const nom = (k) => A.T.nodes[k].n;
  // propuesta: la más sencilla; con apoyos las dos: la de menos fuerzas (derecha: solo RD)
  const izq = A.partes.findIndex((pt) => pt.map(nom).includes('A'));
  [izq, 1 - izq].forEach((s) => {
    const B = Sec.analizar(e, r, corte, A.partes[s][0]);
    const v = Object.fromEntries(B.U.map((u) => [u.n, B.val.get(u.i)]));
    cerca(v.EF, -16 / 3); cerca(v.BC, 32 / 3); cerca(v.EC, -20 / 3);
    revisarCorte(e, r, B, 'tres recuadros, parte ' + s);
  });
  const L = Sec.analizar(e, r, corte, A.partes[izq][0]);
  const pEF = L.pasos.find((p) => p.u.n === 'EF'), pEC = L.pasos.find((p) => p.u.n === 'EC');
  assert.strictEqual(nom(pEF.nudoO), 'C');
  assert.strictEqual(pEC.tipo, 'P'); assert.strictEqual(pEC.eje, 'y');
  assert.strictEqual(SG.cuerpo(pEF, true), '12,00·4,00 − 8,00·8,00 − N<sub>EF</sub>·3,00');
  assert.strictEqual(SG.cuerpo(pEF, false), '12,00·4,00 − R<sub>Ay</sub>·8,00 − N<sub>EF</sub>·3,00');
  assert.strictEqual(SG.cuerpo(pEC, false), '−12,00 + R<sub>Ay</sub> − N<sub>EC</sub>·sen 36,87°');
});

prueba('validación: cortes que no cumplen las condiciones docentes, con su motivo', () => {
  // modelo a mano (solo geometría): dos cordones horizontales unidos por tres montantes
  const nodes = [[0, 0], [4, 0], [8, 0], [0, 3], [4, 3], [8, 3]].map(([x, y], k) => ({ n: 'ABCDEF'[k], x, y }));
  const barra = (a, b, i) => { const dx = nodes[b].x - nodes[a].x, dy = nodes[b].y - nodes[a].y, L = Math.hypot(dx, dy); return { i, a, b, ux: dx / L, uy: dy / L, name: nodes[a].n + nodes[b].n }; };
  const G = [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 4], [2, 5], [0, 4]].map(([a, b], i) => barra(a, b, i));
  const T = { nodes, G, F: [], R: [] };
  assert.strictEqual(Sec.validar(T, [0, 2]).faltan, 1);
  assert.match(Sec.validar(T, [4, 5, 6]).motivo, /no separa la estructura/);
  // tres paralelas: un trozo por cada lado unido solo por tres montantes
  const G2 = [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 4], [2, 5]].map(([a, b], i) => barra(a, b, i));
  assert.match(Sec.validar({ nodes, G: G2, F: [], R: [] }, [4, 5, 6]).motivo, /tres barras cortadas son paralelas/);
  // concurrentes: las tres barras de un nudo (B: AB, BC, BE) dejan B suelto → más de dos trozos
  assert.match(Sec.validar(T, [0, 1, 5]).motivo, /misma recta|concurren|trozos/);
  assert.match(Sec.validar(T, [0, 1, 7]).motivo, /no separa/);
  // barra con los dos extremos en la misma parte
  const G3 = [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 4], [2, 5], [0, 4], [1, 5]].map(([a, b], i) => barra(a, b, i));
  assert.ok(Sec.validar({ nodes, G: G3, F: [], R: [] }, [1, 3, 8]).ok, 'dos cordones paralelos y una diagonal: válido');
  assert.match(Sec.validar({ nodes, G: G3, F: [], R: [] }, [1, 3, 7]).motivo, /no separa|misma parte/);
});

prueba('validación en los ejemplos: los motivos de rechazo son los previstos y nunca hay resultados', () => {
  const vistos = new Set();
  validos.forEach((i) => {
    const e = ejemplo(i), r = Calculo.calcular(e);
    todosLosCortes(e, r).forEach((c) => {
      const A = Sec.analizar(e, r, c, null);
      if (A.ok) return;
      assert.ok(!A.pasos && !A.val, 'un corte no válido no da esfuerzos');
      const m = A.motivo;
      if (/no separa/.test(m)) vistos.add('no separa');
      else if (/trozos/.test(m)) vistos.add('más de dos trozos');
      else if (/misma parte/.test(m)) vistos.add('misma parte');
      else if (/concurren/.test(m)) vistos.add('concurrentes');
      else if (/misma recta/.test(m)) vistos.add('misma recta');
      else if (/tres barras cortadas son paralelas/.test(m)) vistos.add('tres paralelas');
      else assert.fail('motivo inesperado: ' + m);
    });
  });
  ['no separa', 'más de dos trozos', 'misma parte', 'concurrentes', 'misma recta'].forEach((k) => assert.ok(vistos.has(k), 'falta el caso ' + k));
});

prueba('todos los cortes válidos de los ejemplos: las dos partes, el motor y el método de los nudos coinciden', () => {
  let n = 0, conParalelas = 0, conApoyos = 0, sinApoyos = 0, fuera = 0;
  validos.forEach((i) => {
    const e = ejemplo(i), r = Calculo.calcular(e), Tn = Nudos.resolver(e, r, []);
    todosLosCortes(e, r).forEach((c) => {
      const A = Sec.analizar(e, r, c, null);
      if (!A.ok) return;
      [0, 1].forEach((s) => {
        const B = Sec.analizar(e, r, c, A.partes[s][0]);
        assert.strictEqual(B.lado, s);
        revisarCorte(e, r, B, `${EJEMPLOS[i].nombre} ${c} parte ${s}`);
        // con el motor siempre; con los nudos, cuando el método llega a esa barra (examen de 2025)
        B.U.forEach((u) => { cerca(B.val.get(u.i), r.barras[u.i].N, 1e-6, 'motor'); if (Tn.J.N[u.i] !== null) cerca(B.val.get(u.i), Tn.J.N[u.i], 1e-6, 'nudos'); });
        if (B.sinApoyos) sinApoyos += 1; else conApoyos += 1;
        if (B.pasos.some((p) => p.tipo === 'M' && p.nudoO == null)) fuera += 1;
      });
      // al cambiar de parte, las fuerzas de las barras cortadas se invierten y el axil no cambia
      const B0 = Sec.analizar(e, r, c, A.partes[0][0]), B1 = Sec.analizar(e, r, c, A.partes[1][0]);
      B0.U.forEach((u, q) => { cerca(u.ux, -B1.U[q].ux, 1e-12); cerca(u.uy, -B1.U[q].uy, 1e-12); cerca(B0.val.get(u.i), B1.val.get(u.i)); });
      if (A.pasos.some((p) => p.tipo === 'P')) conParalelas += 1;
      n += 1;
    });
  });
  assert.ok(n >= 14, 'cortes válidos: ' + n);
  assert.ok(conParalelas > 0 && conApoyos > 0 && sinApoyos > 0, `paralelas ${conParalelas}, con apoyos ${conApoyos}, sin apoyos ${sinApoyos}`);
  void fuera;
});

prueba('punto de momentos fuera de la estructura y fuera de los nudos (cordones no paralelos)', () => {
  // cercha trapecial: cordón superior inclinado; el corte por el recuadro central da O fuera
  const e = M.estadoVacio(), n = {};
  [['A', 0, 0], ['B', 4, 0], ['C', 8, 0], ['D', 12, 0], ['E', 4, 2], ['F', 8, 3]].forEach(([k, x, y]) => { n[k] = M.anadirNudo(e, x, y, k).id; });
  'AB BC CD AE EF FD BE CF EC'.split(' ').forEach((s) => M.anadirBarra(e, n[s[0]], n[s[1]]));
  M.ponerApoyo(e, n.A, 'fijo'); M.ponerApoyo(e, n.D, 'movil', 90);
  M.anadirCarga(e, n.E, 10, -90); M.anadirCarga(e, n.F, 6, 200);
  const r = Calculo.calcular(e);
  assert.ok(r.valido, r.motivo);
  const A = Sec.analizar(e, r, idx(e, r, ['BC', 'EC', 'EF']), null);
  assert.ok(A.ok, A.motivo);
  const p = A.pasos.find((x) => x.u.n === 'BC' || x.u.n === 'EC');
  const pO = A.pasos.find((x) => x.tipo === 'M' && x.nudoO == null);
  assert.ok(pO, 'algún punto de momentos no es un nudo');
  const svg = SG.pasoSVG(e, A, pO, R);
  assert.match(svg, /class="sc-prol"/, 'prolongaciones hasta O');
  [0, 1].forEach((s) => revisarCorte(e, r, Sec.analizar(e, r, idx(e, r, ['BC', 'EC', 'EF']), A.partes[s][0]), 'trapecial ' + s));
  void p;
});

prueba('triarticulada del profesor: corte con reacciones y corte sin ellas, valores a mano', () => {
  const e = M.estadoVacio(), n = {};
  [['A', 0, 0], ['B', 3, 0], ['C', 9, 0], ['D', 12, 0], ['E', 3, 3], ['F', 6, 3], ['G', 9, 3]].forEach(([k, x, y]) => { n[k] = M.anadirNudo(e, x, y, k).id; });
  'AB AE BE BF EF FG CF CG DG CD'.split(' ').forEach((s) => M.anadirBarra(e, n[s[0]], n[s[1]]));
  M.ponerApoyo(e, n.A, 'fijo'); M.ponerApoyo(e, n.B, 'movil', 90); M.ponerApoyo(e, n.D, 'movil', 90);
  M.anadirCarga(e, n.E, 10, -90); M.anadirCarga(e, n.G, 10, 180);
  const r = Calculo.calcular(e);
  // corte AE, BE, BF: separa {A, B} (con apoyos) del resto; AE y BF paralelas e inclinadas
  const c = idx(e, r, ['AE', 'BE', 'BF']);
  const A = Sec.analizar(e, r, c, null);
  assert.ok(A.ok, A.motivo);
  assert.ok(A.pasos[2].tipo === 'P' && A.pasos[2].u.n === 'BE' && A.pasos[2].eje === 'y' && !/[⊥φ]/.test(SG.html(e, r, A, R, { sel: c })), 'BE, al final y con ΣFy: sin ejes inclinados');
  [0, 1].forEach((s) => {
    const B = Sec.analizar(e, r, c, A.partes[s][0]);
    cerca(B.val.get(c[0]), -10 * Math.SQRT2); cerca(B.val.get(c[1]), 0); cerca(B.val.get(c[2]), 0);
    revisarCorte(e, r, B, 'profesor ' + s);
  });
  const conA = Sec.analizar(e, r, c, A.partes.find((pt) => pt.includes(0))[0]);
  assert.ok(!conA.sinApoyos, 'la parte con A y B necesita las reacciones');
  // una barra nula sale con 0 (sin −0,00) y su resultado lleva la doble marca
  assert.match(SG.resultadoSVG(e, A), /nula-marca/);
  assert.doesNotMatch(SG.html(e, r, A, R, { sel: c }), /−0,00/);
});

prueba('bloque HTML: sin ecuaciones hasta tener tres barras; motivo del rechazo; contraste aparte', () => {
  const i = EJEMPLOS.findIndex((x) => /warren/i.test(x.nombre));
  const e = ejemplo(i), r = Calculo.calcular(e);
  const h1 = SG.html(e, r, Sec.analizar(e, r, idx(e, r, ['BC', 'EF']), null), R, { sel: idx(e, r, ['BC', 'EF']) });
  assert.match(h1, /Falta 1\./);
  assert.doesNotMatch(h1, /ΣM|Despeje/);
  const malo = idx(e, r, ['AB', 'BC', 'CD']);
  const h2 = SG.html(e, r, Sec.analizar(e, r, malo, null), R, { sel: malo });
  assert.match(h2, /class="msg err sc-motivo">El corte no separa/);
  assert.doesNotMatch(h2, /Despeje/);
  const c = idx(e, r, ['BC', 'EF', 'BF']);
  const A = Sec.analizar(e, r, c, null);
  const h3 = SG.html(e, r, A, R, { sel: c, ambos: false });
  assert.match(h3, /Contraste<\/b> \(no interviene en la resolución\)/);
  assert.doesNotMatch(h3, /método de los nudos ✓/);
  const h4 = SG.html(e, r, A, R, { sel: c, ambos: true, Tn: Nudos.resolver(e, r, []) });
  assert.match(h4, /y con el método de los nudos ✓/);
  assert.match(h3, /class="pasof rvd"/, 'el esquema de resultado se oculta entero');
  assert.strictEqual((h3.match(/Despeje:/g) || []).length, 3);
});

console.log(process.exitCode ? 'Hay pruebas del método de las secciones con fallos.' : `${ok} pruebas del método de las secciones superadas.`);
