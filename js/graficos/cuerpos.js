/* =====================================================================
   Estructuras articuladas planas · Equilibrio por cuerpos (presentación)
   Apartado 2 cuando la estructura son tres partes rígidas unidas por dos articulaciones
   interiores (js/didactica/cuerpos.js): conjunto con los cuerpos en colores, tabla de
   fuerzas, diagramas de sólido libre de cada cuerpo con sus ecuaciones, pasos (ecuación,
   sustitución, despeje y resultado con su sentido) y comprobaciones.
   ===================================================================== */
(function (raiz) {
  'use strict';

  const S = raiz.EA.Svg || require('./svg.js');

  const ROL = { izquierdo: 'izquierdo', central: 'central', derecho: 'derecho', inferior: 'inferior', superior: 'superior' };
  const cuerpoDe = (cb) => `cuerpo ${ROL[cb.rol]}`;
  const Cuerpo = (cb) => `Cuerpo ${ROL[cb.rol]}`;
  const lista = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || '');
  const fmt = (v) => S.num(v);
  const valP = (v) => (v < 0 ? `(${S.num(v)})` : S.num(v));
  const GRAD = 180 / Math.PI;
  const ang = (ux, uy) => String(Math.round(Math.atan2(Math.abs(uy), Math.abs(ux)) * GRAD * 100) / 100).replace('.', ',') + '°';

  // nombres de las incógnitas
  const htmlU = (u) => (u.tipo === 'R' ? `R<sub>${S.esc(u.nombre.slice(1))}</sub>` : `${S.esc(u.nudo)}<sub>${u.comp}</sub>`);
  const svgN = (u) => (u.tipo === 'R' ? `R<tspan class="sub" dy="4">${S.esc(u.nombre.slice(1))}</tspan><tspan dy="-4"></tspan>` : `${S.esc(u.nudo)}<tspan class="sub" dy="4">${u.comp}</tspan><tspan dy="-4"></tspan>`);
  const cls = (u) => (u.tipo === 'R' ? 'cpo-r' : 'cpo-e');
  const nom = (u) => `<span class="${cls(u)}">${htmlU(u)}</span>`;

  // factor trigonométrico de una reacción inclinada
  const trig = (u, comp) => (u.eje || Math.abs(u.ux) < 1e-9 || Math.abs(u.uy) < 1e-9 ? '' : `·${comp === 'x' ? 'cos' : 'sen'} ${ang(u.ux, u.uy)}`);

  const lhs = (q) => (q.tipo === 'M' ? `ΣM<sub>${S.esc(q.O.nombre)}</sub>` : q.tipo === 'Fx' ? 'ΣF<sub>x</sub>' : 'ΣF<sub>y</sub>');

  // Escribe la ecuación q. sust(u): ¿se escribe el valor de u? (las ya calculadas)
  function terminos(q, sust) {
    const partes = q.terms.map((t, i) => {
      const k = t.u ? t.k : t.v;
      const neg = k < 0;
      let s;
      if (t.u) {
        const n = sust(t.u) ? valP(t.u.valor) : nom(t.u);
        s = n + trig(t.u, t.comp) + (q.tipo === 'M' ? `·${fmt(Math.abs(t.d))}` : '');
      } else s = q.tipo === 'M' ? `${fmt(Math.abs(t.fv))}·${fmt(Math.abs(t.d))}` : fmt(Math.abs(t.v));
      return (neg ? (i ? ' − ' : '−') : (i ? ' + ' : '')) + s;
    });
    return partes.join('') || '0';
  }
  const linea = (q, sust, conLhs, cola) => `<div class="eq"><span class="eql"${conLhs ? '' : ' style="visibility:hidden" aria-hidden="true"'}>${lhs(q)} = 0:</span> <span class="rv">${terminos(q, sust)} = ${cola || '0'}</span></div>`;

  // Sentido de un resultado
  function sentido(u, v, tol, Eq, cbs) {
    if (Math.abs(v) <= tol) return 'nula';
    if (u.tipo === 'R') return Eq.sentidoReal(Object.assign({}, u, { valor: v }), tol);
    const pos = u.comp === 'x' ? ['→', '←', 'hacia la derecha', 'hacia la izquierda'] : ['↑', '↓', 'hacia arriba', 'hacia abajo'];
    const [a, b, ta, tb] = v > 0 ? pos : [pos[1], pos[0], pos[3], pos[2]];
    const otro = cbs.find((cb) => cb.rol !== 'central' && cb.ids.has(u.nodo));
    return `${ta} ${a} sobre el cuerpo central; ${tb} ${b} sobre el ${otro ? ROL[otro.rol] : 'contiguo'}`;
  }

  // Decimales del numerador y del divisor para que la división escrita dé el resultado escrito.
  function division(num, den, v) {
    for (let d = 2; d <= 4; d += 1) {
      const f = 10 ** d, a = Math.round(num * f) / f, b = Math.round(den * f) / f;
      if (b && S.num(a / b) === S.num(v)) return [S.num(num, d), S.num(den, d)];
    }
    return [S.num(num, 4), S.num(den, 4)];
  }

  // Despeje de una ecuación con una sola incógnita (d: { i, a, b, v }: a·X + b = 0).
  function despeje(q, d, u, antes) {
    let t = '';
    const conocidas = q.terms.some((x) => x.u && x.u !== u && antes.has(x.u.i));
    const varias = q.terms.filter((x) => !x.u).length + q.terms.filter((x) => x.u && x.u !== u).length;
    if (conocidas) t += linea(q, (x) => x !== u && antes.has(x.i), false);
    const a = d.a, b = d.b;
    if (varias > 1 || (q.tipo === 'M' && varias)) {
      const bs = Math.abs(b) < 1e-12 ? '' : `${b < 0 ? ' − ' : ' + '}${fmt(Math.abs(b))}`;
      const as = Math.abs(Math.abs(a) - 1) < 1e-12 ? (a < 0 ? '−' : '') : `${fmt(a)}·`;
      t += `<div class="eq"><span class="eql">Operando:</span> <span class="rv">${as}${nom(u)}${bs} = 0</span></div>`;
    }
    if (Math.abs(Math.abs(a) - 1) > 1e-12) {
      const [n, m] = division(-b, a, d.v);
      t += `<div class="eq"><span class="eql">Despeje:</span> <span class="rv">${nom(u)} = ${n} / ${a < 0 ? `(${m})` : m}</span></div>`;
    }
    return t;
  }

  function html(e, r, p, R) {
    const Eq = raiz.EA.Equilibrio || require('../didactica/equilibrio.js');
    const pc = p.cuerpos, dec = pc.dec, cbs = pc.cuerpos;
    const N = (id) => e.nudos.find((n) => n.id === id);
    const rot = dec.rotulas.map((id) => S.esc(N(id).nombre));
    const tol = 1e-9 * pc.escala;
    const R0 = pc.U.filter((u) => u.tipo === 'R'), E0 = pc.U.filter((u) => u.tipo === 'E');
    const tinte = new Map();
    cbs.forEach((cb, k) => cb.barras.forEach((id) => tinte.set(id, `cr-b cr-c${k}`)));
    const nombresCuerpo = (cb) => lista(e.nudos.filter((n) => cb.ids.has(n.id)).map((n) => S.esc(n.nombre)));
    let h = '';
    // 1. conjunto
    h += `<p class="eqn"><b>Estructura compuesta: tres partes rígidas unidas por dos articulaciones interiores, en ${rot[0]} y en ${rot[1]}.</b> Hay r = ${R0.length} componentes de reacción exteriores (${lista(R0.map(nom))}) y solo tres ecuaciones de equilibrio global independientes: no bastan. Se separa la estructura por las articulaciones y se plantea el equilibrio de cada cuerpo.</p>`;
    h += `<p class="eqn">Las partes se reconocen por cómo están unidas las barras, no por el dibujo: si se quita ${rot[0]} o ${rot[1]}, la estructura se separa. Cada parte es rígida por sí sola (su matriz de equilibrio tiene rango 2n − 3). No es lo mismo que un nudo articulado cualquiera de la cercha: en ${rot[0]} y en ${rot[1]} se unen cuerpos distintos.</p>`;
    const esqC = R.esquema(e, p, { tinte, articulaciones: dec.rotulas, conocidas: new Set(), W: 640 });
    h += `<figure class="cpo-conj">${esqC}<figcaption>${cbs.map((cb, k) => `<span class="cpo-sw cpo-sw${k}"></span>${Cuerpo(cb)}: ${nombresCuerpo(cb)}`).join(' · ')}. Articulaciones interiores (círculo hueco): ${lista(rot)}.</figcaption></figure>`;
    // 2. fuerzas de enlace y tabla
    h += `<p class="eqn">Cada articulación transmite dos componentes de fuerza y ningún par. ${lista(E0.map(nom))} son las fuerzas que recibe el <b>cuerpo central</b> en ${lista(rot)}, supuestas hacia la derecha y hacia arriba; sobre el cuerpo contiguo actúan las mismas con sentido contrario (acción y reacción). En los esquemas van en naranja; las reacciones exteriores, en rosa (por calcular) o en azul (ya calculadas). Un resultado negativo indica el sentido contrario al supuesto.</p>`;
    if (pc.cargaEnRotula.length) h += `<p class="eqn">${lista(pc.cargaEnRotula.map((f) => `La carga ${S.subindice(f.nombre)} está aplicada en la articulación ${S.esc(f.nudo)}`))}: se cuenta una sola vez y se asigna al cuerpo central.</p>`;
    const fzR = (cb) => cb.fz.filter((f) => f.u && f.u.tipo === 'R').map((f) => nom(f.u));
    const fzE = (cb) => cb.fz.filter((f) => f.u && f.u.tipo === 'E').map((f) => (f.s < 0 ? '−' : '') + nom(f.u));
    const fzC = (cb) => cb.fz.filter((f) => !f.u).map((f) => `${S.subindice(f.carga.nombre)} (${fmt(Math.hypot(f.fx, f.fy))} kN en ${S.esc(f.carga.nudo)})`);
    h += '<table class="tab cpo-tab"><thead><tr><th>Cuerpo</th><th>Fuerzas de apoyo</th><th>Fuerzas de enlace</th><th>Cargas</th></tr></thead><tbody>' +
      cbs.map((cb) => `<tr><td>${Cuerpo(cb)}</td><td>${fzR(cb).join(', ') || 'Ninguna'}</td><td>${fzE(cb).join(', ') || 'Ninguna'}</td><td>${fzC(cb).join(', ') || 'Ninguna'}</td></tr>`).join('') + '</tbody></table>';
    // diagramas de sólido libre por separado
    const enlaces = (cb, conocidas) => cb.fz.filter((f) => f.u && f.u.tipo === 'E').map((f) => ({ P: f.u.P, ux: f.s * f.u.ux, uy: f.s * f.u.uy, svg: svgN(f.u), sabida: conocidas.has(f.u.i), valor: f.u.valor }));
    const sinCarga = (cb) => new Set(p.datos.cargas.map((f, ic) => ic).filter((ic) => !cb.cargas.includes(ic)));
    // la misma escala en los tres cuerpos (la del conjunto en 640 de ancho, sin pasar de 230 de alto)
    const esq = (cb, op) => R.esquema(e, p, Object.assign({ solo: cb.ids, articulaciones: cb.rotulas, sinCarga: sinCarga(cb), W: cb.rol === 'central' ? 560 : 330, alto: 230 }, op));
    const reacSet = (conocidas) => new Set(R0.filter((u) => conocidas.has(u.i)).map((u) => u.j));
    const todas = new Set(pc.U.map((u) => u.i)), ninguna = new Set();
    h += '<h4 class="cpo-h">Diagramas de sólido libre</h4><div class="cpo-dsl">' + cbs.map((cb) => {
      const q0 = pc.nueve.filter((q) => q.cb === cb);
      return `<figure class="cpo-fig cpo-fig-${cb.rol === 'central' ? 'c' : 'l'}">${esq(cb, { conocidas: new Set(), enlaces: enlaces(cb, ninguna) })}<figcaption><b>${Cuerpo(cb)}</b> (${nombresCuerpo(cb)})</figcaption>${q0.map((q) => linea(q, () => false, true)).join('')}</figure>`;
    }).join('') + '</div>';
    h += `<p class="eqn"><b>${pc.nueve.length} ecuaciones (tres por cuerpo) para ${pc.U.length} incógnitas</b>: ${R0.length} reacciones exteriores y ${E0.length} fuerzas de enlace. El sistema tiene rango ${pc.rangoSistema}: tiene una sola solución. Las tres ecuaciones de equilibrio de toda la estructura no son independientes de estas: se usan al final como comprobación. Los momentos se toman en puntos que eliminan incógnitas (M = (x − x<sub>O</sub>)·F<sub>y</sub> − (y − y<sub>O</sub>)·F<sub>x</sub>, antihorario positivo).</p>`;
    // 3. pasos
    pc.pasos.forEach((s, k) => {
      const cb = s.cuerpo, antes = s.conocidasAntes;
      const tit = cb ? `${Cuerpo(cb)}: ${lista(s.ecs.map((q) => `${lhs(q)} = 0`))}` : `Sistema de ${s.ecs.length} ecuaciones`;
      let t = `<h4>Paso ${k + 1}. ${tit}</h4>`;
      if (s.tipo === 'sistema') {
        t += `<p class="eqn">Ninguna ecuación tiene una sola incógnita: ${lista(s.resueltas.map(nom))} se resuelven juntas.</p>`;
        s.ecs.forEach((q) => { t += linea(q, (u) => antes.has(u.i), true); });
      } else {
        s.ecs.forEach((q) => {
          const u = pc.U[q.despeje.i];
          if (q.tipo === 'M') {
            const fuera = q.cb.fz.filter((f) => f.u && f.u !== u && !antes.has(f.u.i) && Math.abs(q.coef[f.u.i]) <= 1e-9).map((f) => nom(f.u));
            t += `<p class="eqn">Momentos en ${S.esc(q.O.nombre)} de las fuerzas del ${cuerpoDe(q.cb)}.${fuera.length ? ` ${fuera.length > 1 ? 'Las líneas de acción de' : 'La línea de acción de'} ${lista([...new Set(fuera)])} ${fuera.length > 1 ? 'pasan' : 'pasa'} por ${S.esc(q.O.nombre)}: no ${fuera.length > 1 ? 'dan' : 'da'} momento.` : ''} Queda una incógnita, ${nom(u)}.</p>`;
          } else t += `<p class="eqn">Fuerzas ${q.tipo === 'Fx' ? 'horizontales (→ positivo)' : 'verticales (↑ positivo)'} del ${cuerpoDe(q.cb)}. Queda una incógnita, ${nom(u)}.</p>`;
          t += linea(q, () => false, true) + despeje(q, q.despeje, u, antes);
        });
      }
      s.resueltas.forEach((u) => {
        const v = Math.abs(u.valor) <= tol ? 0 : u.valor;
        t += `<div class="eq res"><span class="eql">${nom(u)} =</span> <span class="rv">${S.num(v)} kN · ${sentido(u, v, tol, Eq, cbs)}</span></div>`;
        if (u.tipo === 'R' && v === 0) t += `<p class="eqn"><span class="rv">${nom(u)} es nula <b>con este caso de carga</b>: el apoyo se mantiene en el análisis y con otras cargas puede trabajar.</span></p>`;
      });
      const op = { O: s.O, conocidas: reacSet(antes), enlaces: enlaces(cb || cbs[1], antes) };
      const fig = cb ? (antes.size ? R.doble(esq(cb, Object.assign({ sinValores: true }, op)), esq(cb, op)) : esq(cb, op)) : '';
      h += `<div class="paso conesq cpo-paso" id="cpo-paso-${k}"><div class="pasot">${t}</div>${fig ? `<figure class="pasof${cb.rol === 'central' ? '' : ' cpo-pf-l'}">${fig}</figure>` : ''}</div>`;
    });
    // 4. comprobaciones
    const ok = (b) => `<span class="${b ? 'okc' : 'malc'}">${b ? '✓' : '✗'}</span>`;
    let c = '<h4>Comprobación</h4><p class="eqn">Con todos los valores (sin redondear), cada cuerpo está en equilibrio; los momentos se comprueban en todos sus puntos de apoyo y de articulación:</p>';
    pc.compCuerpos.forEach((x) => {
      c += `<p class="eqn cpo-comp">${Cuerpo(x.cb)}: ${x.ecs.map((o) => `${lhs(o.q)} = <span class="rv">${S.num(Math.abs(o.r) <= 1e-9 * pc.escala * 100 ? 0 : o.r)}</span> ${ok(o.ok)}`).join(' · ')}</p>`;
    });
    c += `<p class="eqn">Al recomponer la estructura, cada fuerza de enlace aparece una vez con signo + (cuerpo central) y otra con signo − (cuerpo contiguo): ${lista(pc.sumaEnlaces.map((x) => `${nom(x.u)}: +1 − 1 = ${x.s}`))}. Las fuerzas interiores se anulan y queda el equilibrio global, con solo cargas y reacciones:</p>`;
    const D = p.datos, todasR = new Set(D.reac.map((u) => u.j));
    const glob = [['ΣF<sub>x</sub>', Eq.terminosF(D, 'x')], ['ΣF<sub>y</sub>', Eq.terminosF(D, 'y')]];
    const O = D.reac[0];
    glob.push([`ΣM<sub>${S.esc(O.nudo)}</sub>`, Eq.terminosM(D, O.P)]);
    glob.forEach(([l, T]) => {
      let suma = 0, esc = 1;
      T.forEach((t) => { const v = t.inc ? t.coef * t.inc.valor : t.valor; suma += v; esc = Math.max(esc, Math.abs(v)); });
      const eq = { lhs: l, terminos: T };
      c += R.linea(eq, null, true) + R.linea(eq, 'num', false).replace(' = 0</span></div>', ` = ${S.num(Math.abs(suma) <= 1e-9 * esc ? 0 : suma)}</span> ${ok(Math.abs(suma) <= 1e-6 * esc)}</div>`);
    });
    void todasR;
    const ex = (v) => { if (v === 0) return '0'; const [m, x] = v.toExponential(1).split('e'); return `${m.replace('.', ',')}·10<sup>${x.replace('-', '−').replace('+', '')}</sup>`; };
    c += `<p class="eqn">Las reacciones coinciden con el cálculo global de la aplicación (diferencia máxima ${ex(pc.difMotor)} kN). Comprobación independiente de las fuerzas de enlace: con los axiles de las barras, la suma de las fuerzas que las barras de cada cuerpo lateral hacen sobre su articulación es ${lista(pc.enlaceBarras.map((q) => { const n = S.esc(N(q.id).nombre); return `<span class="rv">(${S.num(q.fx)}; ${S.num(q.fy)}) kN</span> en ${n}, igual a (${n}<sub>x</sub>; ${n}<sub>y</sub>)`; }))} (diferencia máxima ${ex(pc.difBarras)} kN). ${ok(pc.difMotor <= 1e-6 * pc.escala && pc.difBarras <= 1e-6 * pc.escala)}</p>`;
    h += `<div class="paso cpo-compr">${c}</div>`;
    return h;
  }

  // Fuerzas en las articulaciones para el resumen final
  function enlacesFinales(p) {
    const pc = p.cuerpos, tol = 1e-9 * pc.escala, Eq = raiz.EA.Equilibrio || require('../didactica/equilibrio.js');
    return '<p class="eqn">Fuerzas en las articulaciones interiores (sobre el cuerpo central):</p>' + pc.U.filter((u) => u.tipo === 'E').map((u) => {
      const v = Math.abs(u.valor) <= tol ? 0 : u.valor;
      return `<div class="eq"><span class="eql">${nom(u)} =</span> <span class="rv">${S.num(v)} kN · ${sentido(u, v, tol, Eq, pc.cuerpos)}</span></div>`;
    }).join('');
  }

  const CuerposG = { html, enlacesFinales, nombreHTML: nom };

  raiz.EA = raiz.EA || {};
  raiz.EA.CuerposG = CuerposG;
  if (typeof module !== 'undefined') module.exports = CuerposG;
})(typeof window !== 'undefined' ? window : globalThis);
