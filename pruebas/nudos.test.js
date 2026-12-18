/* Pruebas de la fase 4 (sin navegador): método de los nudos.
   · Cálculo: orden, barras nulas, comprobación con el motor, cierre del último nudo.
   · Ejercicios resueltos a mano como referencia independiente.
   · Presentación: cada ecuación escrita (signos, ángulos y valores) suma cero; las
     figuras de planteamiento no llevan ningún resultado.
   · Orden alternativo: cualquier nudo ofrecido da una secuencia válida y completa.
   Ejecutar desde la carpeta de la aplicación:  node pruebas/nudos.test.js */
'use strict';

const assert = require('assert');
const M = require('../js/editor/modelo.js');
globalThis.EA = { Modelo: M };
const S = require('../js/graficos/svg.js');
globalThis.EA.Svg = S;
const Calculo = require('../js/didactica/calculo.js');
const Eq = require('../js/didactica/equilibrio.js');
const R = require('../js/graficos/resultados.js');
const Nudos = require('../js/didactica/nudos.js');
const NG = require('../js/graficos/nudos.js');
const EJEMPLOS = require('../datos/ejemplos.js');

let ok = 0;
function prueba(nombre, fn) {
  try { fn(); ok += 1; } catch (err) { console.error('✗ ' + nombre + '\n  ' + err.message); process.exitCode = 1; }
}
const cerca = (a, b, tol, txt) => assert.ok(Math.abs(a - b) <= (tol || 1e-6), `${txt || ''} ${a} ≠ ${b}`);
const ejemplo = (i) => M.desdeEjemplo(EJEMPLOS[i]);
const validos = EJEMPLOS.map((_, i) => i).filter((i) => Calculo.calcular(ejemplo(i)).valido);
// El examen de 2025 no se puede resolver entero por nudos (el enunciado pide antes un corte):
// queda aparte y se comprueba en su propia prueba.
const soloNudos = (i) => EJEMPLOS[i].nombre !== 'Examen de 2025';
const completos = validos.filter(soloNudos);
const porNombre = (T) => Object.fromEntries(T.G.map((g) => [g.name, T.J.Nv[g.i]]));   // valores presentados

// Equilibrio de cada paso con los valores obtenidos: Σ fuerzas = 0 en el nudo.
function revisarPasos(T, txt) {
  const esc = Math.max(1, ...T.F.map((f) => Math.hypot(f.fx, f.fy)), ...T.R.map((x) => Math.abs(x.v)));
  T.J.orden.forEach((o, q) => {
    let sx = 0, sy = 0;
    o.conocidas.forEach((f) => { sx += f.fx; sy += f.fy; });
    o.U.forEach((u) => { sx += u.v * u.ux; sy += u.v * u.uy; });
    assert.ok(Math.hypot(sx, sy) < 1e-6 * esc, `${txt}: paso ${q + 1} (nudo ${T.nodes[o.k].n}) no cumple el equilibrio`);
    assert.ok(o.U.length <= 2, `${txt}: más de dos incógnitas`);
    assert.ok(o.conocidas.length || !o.U.length, `${txt}: nudo sin ninguna fuerza conocida`);
  });
}

// Las ecuaciones tal como se escriben (texto) suman cero con los valores obtenidos.
function revisarEscritura(T, txt) {
  const html = NG.pasos(T, { elegido: -1 });
  const bloques = html.split('<div class="paso conesq nd-paso"').slice(1);
  assert.strictEqual(bloques.length, T.J.orden.length, txt + ': un bloque por paso');
  bloques.forEach((b, q) => {
    const o = T.J.orden[q];
    const vals = new Map(o.U.map((u) => [u.n, u.v]));
    const ecs = [...b.matchAll(/ΣF<sub>([xy])<\/sub> = 0:<\/span> <span class="rv">(.*?) = 0<\/span>/g)];
    assert.strictEqual(ecs.length, 2, `${txt} paso ${q + 1}: dos ecuaciones`);
    ecs.forEach(([, comp, cuerpo]) => {
      const t = cuerpo.replace(/<sub>(.*?)<\/sub>/g, '_$1');
      if (t === '0') return;
      let suma = 0;
      const partes = t.split(/(?= [+−] )/);
      partes.forEach((p0, i) => {
        let p1 = p0.trim(), sg = 1;
        if (p1.startsWith('+ ')) p1 = p1.slice(2);
        else if (p1.startsWith('− ')) { sg = -1; p1 = p1.slice(2); } else if (i === 0 && p1.startsWith('−')) { sg = -1; p1 = p1.slice(1); }
        const m = p1.match(/^([^·]+)(?:·(cos|sen) ([\d,]+)°)?$/);
        assert.ok(m, `${txt}: término ilegible «${p1}»`);
        const base = m[1].startsWith('N_') ? vals.get(m[1].slice(2)) : Number(m[1].replace(',', '.'));
        assert.ok(base !== undefined, `${txt}: incógnita desconocida ${m[1]}`);
        const ang = m[3] ? Number(m[3].replace(',', '.')) * Math.PI / 180 : 0;
        const f = m[2] === 'cos' ? Math.cos(ang) : m[2] === 'sen' ? Math.sin(ang) : 1;
        suma += sg * base * f;
      });
      // el texto redondea a dos decimales (valores y ángulos)
      const escala = Math.max(1, ...o.conocidas.map((f) => Math.hypot(f.fx, f.fy)));
      assert.ok(Math.abs(suma) < 0.02 * Math.max(1, escala / 10), `${txt} paso ${q + 1} ΣF${comp}: «${t}» suma ${suma}`);
    });
  });
}

// ---------------------------------------------------------------------
prueba('todos los ejemplos válidos: recorrido completo, igual que el motor y con el último nudo de cierre', () => {
  completos.forEach((i) => {
    const e = ejemplo(i), r = Calculo.calcular(e), T = Nudos.resolver(e, r, []);
    assert.ok(T.J.completo, `${EJEMPLOS[i].nombre}: incompleto`);
    assert.ok(T.ok, `${EJEMPLOS[i].nombre}: no coincide con el motor (${T.dif})`);
    assert.strictEqual(T.J.orden.length, e.nudos.length, 'se recorren todos los nudos');
    const u = T.J.orden[T.J.orden.length - 1];
    assert.ok(u.ultimo && u.comprobacion && u.resto < 1e-6, 'el último nudo cierra');
    revisarPasos(T, EJEMPLOS[i].nombre);
    revisarEscritura(T, EJEMPLOS[i].nombre);
  });
});

prueba('examen de 2025: los nudos se detienen donde el enunciado pide el corte, con valores del motor', () => {
  const i = EJEMPLOS.findIndex((x) => x.nombre === 'Examen de 2025');
  const e = ejemplo(i), r = Calculo.calcular(e), T = Nudos.resolver(e, r, []);
  assert.ok(r.valido && !T.J.completo, 'válido e incompleto por nudos');
  assert.ok(T.J.atascados.length > 0, 'indica dónde se detiene');
  T.J.N.forEach((v, b) => { if (v !== null) assert.ok(Math.abs(v - r.barras[b].N) < 1e-9, 'valor parcial = motor'); });
  const nom = (b) => M.nombreBarra(e, e.barras[b]);
  const hechas = T.J.N.map((v, b) => (v !== null ? nom(b) : null)).filter(Boolean).sort();
  assert.deepStrictEqual(hechas, ['CG', 'DB', 'DI', 'GK', 'HD', 'HI', 'JG', 'JK'].sort(), 'barras resueltas: ' + hechas);
});

prueba('triángulo 3-4-5 resuelto a mano', () => {
  // A (0,0) fijo, B (8,0) móvil, C (4,3); P = 10 kN ↓ en C. RAy = RB = 5, RAx = 0.
  // Nudo A: ΣFy: 5 + NAC·3/5 = 0 → NAC = −25/3; ΣFx: NAB + NAC·4/5 = 0 → NAB = 20/3.
  const e = M.estadoVacio();
  const A = M.anadirNudo(e, 0, 0, 'A').id, B = M.anadirNudo(e, 8, 0, 'B').id, C = M.anadirNudo(e, 4, 3, 'C').id;
  M.anadirBarra(e, A, B); M.anadirBarra(e, A, C); M.anadirBarra(e, B, C);
  M.ponerApoyo(e, A, 'fijo'); M.ponerApoyo(e, B, 'movil', 90);
  M.anadirCarga(e, C, 10, -90);
  const r = Calculo.calcular(e), T = Nudos.resolver(e, r, []);
  const N = porNombre(T);
  cerca(N.AC, -25 / 3); cerca(N.BC, -25 / 3); cerca(N.AB, 20 / 3);
  assert.strictEqual(T.nodes[T.J.orden[0].k].n, 'A');
  const h = NG.pasos(T, { elegido: -1 });
  assert.match(h, /1\. Nudo A: dos incógnitas/);
  assert.match(h, /ΣF<sub>y<\/sub> = 0:<\/span> <span class="rv">5,00 \+ N<sub>AC<\/sub>·sen 36,87° = 0/);
  assert.match(h, /N<sub>AC<\/sub> =<\/span> <span class="rv">−8,33 kN <span class="nd-tr">\(compresión\)/);
  assert.match(h, /N<sub>AB<\/sub> =<\/span> <span class="rv">6,67 kN <span class="nd-tr">\(tracción\)/);
});

prueba('triarticulada con apoyos móviles (caso del profesor): axiles a mano y barras nulas como conocidas', () => {
  const e = M.estadoVacio();
  const n = {};
  [['A', 0, 0], ['B', 3, 0], ['C', 9, 0], ['D', 12, 0], ['E', 3, 3], ['F', 6, 3], ['G', 9, 3]].forEach(([k, x, y]) => { n[k] = M.anadirNudo(e, x, y, k).id; });
  'AB AE BE BF EF FG CF CG DG CD'.split(' ').forEach((s) => M.anadirBarra(e, n[s[0]], n[s[1]]));
  M.ponerApoyo(e, n.A, 'fijo'); M.ponerApoyo(e, n.B, 'movil', 90); M.ponerApoyo(e, n.D, 'movil', 90);
  M.anadirCarga(e, n.E, 10, -90); M.anadirCarga(e, n.G, 10, 180);
  const r = Calculo.calcular(e), T = Nudos.resolver(e, r, []);
  assert.ok(T.J.completo && T.ok);
  const N = porNombre(T);
  cerca(N.AE, -10 * Math.SQRT2); cerca(N.EF, -10); cerca(N.FG, -10);
  ['AB', 'BE', 'BF', 'CF', 'CG', 'DG', 'CD'].forEach((k) => assert.strictEqual(N[k], 0, k));
  // una barra nula ya calculada entra en un paso posterior como fuerza conocida (de valor 0)
  const entra = T.J.orden.some((o) => o.conocidas.some((f) => f.tipo === 'N' && f.v === 0));
  assert.ok(entra, 'alguna barra nula entra como conocida');
  revisarPasos(T, 'profesor');
  revisarEscritura(T, 'profesor');
  assert.match(NG.pasos(T, { elegido: -1 }), /no aporta.* nada a las ecuaciones/);
});

prueba('ménsula: barras nulas reconocibles sin calcular, con su razón y en cascada', () => {
  const i = EJEMPLOS.findIndex((x) => /ménsula/i.test(x.nombre));
  const e = ejemplo(i), r = Calculo.calcular(e), T = Nudos.resolver(e, r, []);
  const nom = (w) => w.barras.map((b) => T.G[b].name).join();
  assert.deepStrictEqual(T.Z.por.map(nom), ['DB', 'CB']);
  assert.strictEqual(T.Z.por[0].caso, 3);
  assert.deepStrictEqual(T.Z.por[1].previas.map((b) => T.G[b].name), ['DB']);
  // las barras reconocidas son nulas también en el cálculo
  T.Z.nula.forEach((b) => assert.strictEqual(T.J.Nv[b], 0));
  const h = NG.pasos(T, { elegido: -1 });
  assert.match(h, /La barra DB no trabaja<\/b> \(N = 0\): como se vio en el planteamiento, el nudo D no tiene cargas ni apoyo y sus otras dos barras \(CD y DE\) están alineadas/);
  assert.match(h, /descontada ya la barra DB/);
});

prueba('orden alternativo: cualquier nudo ofrecido da una secuencia válida, completa y que coincide con el motor', () => {
  let probadas = 0;
  completos.forEach((i) => {
    const e = ejemplo(i), r = Calculo.calcular(e), T0 = Nudos.resolver(e, r, []);
    T0.J.orden.forEach((o, q) => {
      o.otros.forEach((k) => {
        const pref = T0.J.orden.slice(0, q).map((x) => x.k).concat(k);
        const T = Nudos.resolver(e, r, pref);
        assert.strictEqual(T.J.prefijoRoto, null, 'el prefijo se puede seguir');
        assert.deepStrictEqual(T.J.orden.slice(0, q).map((x) => x.k), pref.slice(0, q), 'los pasos anteriores no cambian');
        assert.strictEqual(T.J.orden[q].k, k, 'el nudo elegido va en ese paso');
        assert.ok(T.J.completo && T.ok, `${EJEMPLOS[i].nombre}: alternativa ${T.nodes[k].n} en el paso ${q + 1}`);
        revisarPasos(T, `${EJEMPLOS[i].nombre} alt ${q}:${k}`);
        probadas += 1;
      });
    });
  });
  assert.ok(probadas > 20, `alternativas probadas: ${probadas}`);
});

prueba('orden alternativo encadenado al azar (varias elecciones seguidas)', () => {
  let s = 7;
  const azar = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  completos.forEach((i) => {
    const e = ejemplo(i), r = Calculo.calcular(e);
    for (let rep = 0; rep < 20; rep += 1) {
      let pref = [];
      for (let paso = 0; paso < e.nudos.length; paso += 1) {
        const T = Nudos.resolver(e, r, pref);
        const o = T.J.orden[pref.length];
        if (!o) break;
        const opciones = [o.k, ...o.otros];
        pref = pref.concat(opciones[Math.floor(azar() * opciones.length)]);
      }
      const T = Nudos.resolver(e, r, pref);
      assert.ok(T.J.completo && T.ok && T.J.prefijoRoto === null, `${EJEMPLOS[i].nombre}: ${pref}`);
      revisarPasos(T, EJEMPLOS[i].nombre + ' encadenado');
    }
  });
});

prueba('un nudo que no se puede resolver en ese paso no se acepta como elección', () => {
  const i = EJEMPLOS.findIndex((x) => /warren/i.test(x.nombre));
  const e = ejemplo(i), r = Calculo.calcular(e);
  const T0 = Nudos.resolver(e, r, []);
  const malo = T0.nodes.findIndex((n, k) => k !== T0.J.orden[0].k && !T0.J.orden[0].otros.includes(k));
  const T = Nudos.resolver(e, r, [malo]);
  assert.strictEqual(T.J.prefijoRoto, malo);
  assert.ok(T.J.completo && T.ok, 'sigue el orden automático');
});

prueba('signos de los términos: incógnita con el de su dirección supuesta; conocida con el de su sentido real', () => {
  assert.deepStrictEqual(NG.termino('N', -0.6, 0.8, 'x', null), { sg: '−', t: 'N·cos 53,13°' });
  assert.deepStrictEqual(NG.termino('N', -0.6, 0.8, 'y', null), { sg: '+', t: 'N·sen 53,13°' });
  assert.deepStrictEqual(NG.termino('N', -0.6, 0.8, 'x', -10), { sg: '+', t: '10,00·cos 53,13°' });
  assert.deepStrictEqual(NG.termino('N', 1, 0, 'x', -5), { sg: '−', t: '5,00' });
  assert.strictEqual(NG.termino('N', 1, 0, 'y', null), null);
  assert.strictEqual(NG.termino('N', 0.6, 0.8, 'x', 0), null);
});

prueba('figuras: el planteamiento no lleva resultados; la real, el sentido real de las fuerzas conocidas', () => {
  validos.forEach((i) => {
    const e = ejemplo(i), r = Calculo.calcular(e), T = Nudos.resolver(e, r, []);
    T.J.orden.forEach((o) => {
      const plan = NG.equilibrioNudo(T, o, false), real = NG.equilibrioNudo(T, o, true);
      assert.doesNotMatch(plan, /nula-marca/, 'sin marcas de barra nula');
      assert.doesNotMatch(plan.replace(/[\d,]+°/g, ''), /\d,\d/, 'sin valores (salvo los ángulos)');
      // en el planteamiento todas las barras conocidas salen del nudo (supuestas a tracción),
      // y aparecen todas las reacciones del nudo, también las nulas
      const nR = T.R.filter((x) => x.k === o.k).length;
      assert.strictEqual((plan.match(/class="nd-k"/g) || []).length, nR, 'todas las reacciones en el planteamiento');
      const nC = o.conocidas.filter((f) => f.tipo === 'N').length;
      assert.strictEqual((plan.match(/class="nd-c"/g) || []).length, nC, 'todas las barras conocidas en el planteamiento');
      const nCr = o.conocidas.filter((f) => f.tipo === 'N' && f.v !== 0).length;
      assert.strictEqual((real.match(/class="nd-c"/g) || []).length, nCr, 'barras conocidas no nulas en la real');
      const pol = NG.poligono(T, o);
      assert.ok(pol === '' || /nd-p0/.test(pol));
    });
  });
});

prueba('apartado 3: esquema numerado, opciones de orden y resultados tapables', () => {
  const i = EJEMPLOS.findIndex((x) => /warren/i.test(x.nombre));
  const e = ejemplo(i), r = Calculo.calcular(e), p = Eq.procedimiento(e, r), T = Nudos.resolver(e, r, []);
  const h = NG.html(e, r, p, T, R, { prefijo: [], seleccion: null });
  assert.strictEqual((h.match(/class="cr-ord"/g) || []).length / 2, e.nudos.length, 'un número por nudo en cada versión del esquema');
  assert.match(h, /Orden de resolución: <a href="#nd-paso-0"/);
  assert.match(h, /class="nd-chip"/);
  assert.doesNotMatch(h, /id="ndauto"/);
  // cada valor de la tabla y de los pasos va tapable
  assert.ok((h.match(/class="rv"/g) || []).length > 3 * T.G.length);
  assert.match(h, /class="rvd nd-pol"/);
  const k = T.J.orden[1].otros[0];
  const T2 = Nudos.resolver(e, r, [T.J.orden[0].k, k]);
  const h2 = NG.html(e, r, p, T2, R, { prefijo: [T.J.orden[0].k, k], seleccion: null });
  assert.match(h2, /id="ndauto"/);
  assert.match(h2, /2\. Nudo .*?<span class="nd-eleg">elegido por ti<\/span>/);
  // el esquema de planteamiento no lleva el valor de las reacciones
  const plan = h.match(/<div class="rv-plan">([\s\S]*?)<\/div><div class="rv-real">/)[1];
  assert.doesNotMatch(plan, /kN/);
});

console.log(process.exitCode ? 'Hay pruebas del método de los nudos con fallos.' : `${ok} pruebas del método de los nudos superadas.`);
