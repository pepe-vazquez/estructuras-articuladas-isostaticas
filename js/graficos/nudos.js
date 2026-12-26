/* =====================================================================
   Estructuras articuladas planas · Método de los nudos (presentación)
   Adaptado de la presentación del método de los nudos (trNodeSVG,
   trPolySVG, trNodeSteps, trHTML) de la aplicación «Diagramas de esfuerzos
   de estructuras isostáticas», v.06.3, del mismo autor (licencia MIT).
   Copia propia: no depende de ella. Cambios respecto a la referencia:
     · cargas en verde azulado (--ld) y reacciones ya calculadas en violeta (--p), como
       en el resto de esta aplicación;
     · esquema inicial con el orden de resolución numerado;
     · debajo de cada paso, los otros nudos que también se podían resolver en
       ese momento: al pulsar uno, la secuencia se rehace desde ahí;
     · modo «ocultar resultados»: cada figura con fuerzas ya calculadas tiene
       una versión de planteamiento (sin valores ni sentidos reales) que es la
       que se ve hasta que el estudiante la descubre; el polígono de fuerzas,
       que es en sí un resultado, se tapa entero.
   Convenio (el de la referencia): cada barra se supone a tracción, con la
   fuerza saliendo del nudo (verde, a trazos); las fuerzas ya conocidas van
   en su sentido real (gris las barras); θ es el ángulo agudo de la barra con
   el eje X y las proyecciones son N·cos θ en X y N·sen θ en Y.
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));

  const S = raiz.EA.Svg || require('./svg.js');
  const r2 = S.r2;

  const htmlN = (n) => `N<sub>${S.esc(n)}</sub>`;
  const htmlR = (n) => `R<sub>${S.esc(String(n).slice(1))}</sub>`;
  const htmlF = (n) => S.esc(S.subindice(n));
  const aSvg = (t) => t.replace(/<sub>(.*?)<\/sub>/g, '<tspan baseline-shift="sub" font-size="75%">$1</tspan>');
  const trabajo = (v) => (v === 0 ? 'nula' : v > 0 ? _t('tracción') : _t('compresión'));
  // ángulo agudo con la horizontal (0 a 90°)
  const agudo = (ux, uy) => Math.atan2(Math.abs(uy), Math.abs(ux)) * 180 / Math.PI;
  const recto = (th) => th < 1e-6 || Math.abs(th - 90) < 1e-6;
  const grados = (th) => `${S.numCorto(th, 2)}°`;
  const lista = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + _t(' y ') + l[l.length - 1] : l[0] || '');

  // ---------------------------------------------------------------------
  // Ecuaciones de proyección (como trTerm / trEq de la referencia)
  // incógnita (val == null): N·cos θ con el signo de la dirección supuesta (tracción);
  // conocida: su valor absoluto con el signo de su sentido real.
  function termino(nom, ux, uy, comp, val) {
    const th = agudo(ux, uy), c = comp === 'x' ? ux : uy;
    if (Math.abs(c) < 1e-9) return null;
    if (val != null && val === 0) return null;
    const sg = (val == null ? c : c * val) < 0 ? '−' : '+';
    const tr = recto(th) ? '' : comp === 'x' ? `·cos ${grados(th)}` : `·sen ${grados(th)}`;
    return { sg, t: (val == null ? nom : S.num(Math.abs(val))) + tr };
  }
  function exterior(f, comp) {
    const v = comp === 'x' ? f.fx : f.fy;
    if (Math.abs(v) < 1e-9) return null;
    return { sg: v < 0 ? '−' : '+', t: S.num(Math.abs(v)) };
  }
  function ecuacion(lhs, ts) {
    const s = ts.length ? ts.map((t, i) => (i === 0 ? (t.sg === '−' ? '−' : '') : ` ${t.sg} `) + t.t).join('') : '0';
    return `<div class="eq"><span class="eql">${lhs} = 0:</span> <span class="rv">${s} = 0</span></div>`;
  }

  // ---------------------------------------------------------------------
  // Equilibrio de un nudo (fuerzas que actúan sobre él). real: con las fuerzas ya
  // calculadas en su sentido real y las marcas de barra nula; si no, versión de
  // planteamiento: las barras ya calculadas también se dibujan supuestas a tracción
  // y las reacciones en su sentido supuesto, sin ningún resultado.
  function equilibrioNudo(T, o, real) {
    const W = 240, H = 240, cx = W / 2, cy = H / 2, L = 70, G = T.G, k = o.k;
    let g = '';
    // ejes X (→) e Y (↑) centrados en el nudo
    g += S.flecha(cx - 102, cy, cx + 124, cy, 'nd-ax', 7) + S.flecha(cx, cy + 102, cx, cy - 106, 'nd-ax', 7);
    g += `<text x="${cx + 128}" y="${cy + 5}" class="nd-axt">X</text><text x="${cx + 9}" y="${cy - 104}" class="nd-axt">Y</text>`;
    // rótulos sin solaparse (los de los ejes y el nudo, ya fijos)
    const RT = S.rotulador({ x0: -30, y0: -20, x1: W + 30, y1: H + 20 }, 15);
    RT.ocupar(cx + 126, cy - 9, cx + 138, cy + 7); RT.ocupar(cx + 7, cy - 118, cx + 19, cy - 100);
    RT.ocupar(cx - 8, cy - 8, cx + 8, cy + 8);
    // barras que llegan al nudo (en gris) y, en la versión real, marca de las que no trabajan
    const marca = (mx, my, tx, ty) => {
      const nx = -ty, ny = tx, h = 7;
      let m = '';
      [-4, 4].forEach((d) => {
        const qx = mx + tx * d, qy = my + ty * d;
        m += `<line x1="${r2(qx - nx * h - tx * h * 0.55)}" y1="${r2(qy - ny * h - ty * h * 0.55)}" x2="${r2(qx + nx * h + tx * h * 0.55)}" y2="${r2(qy + ny * h + ty * h * 0.55)}" class="nula-marca"/>`;
      });
      return m;
    };
    G.forEach((b) => {
      if (b.a !== k && b.b !== k) return;
      const s = b.a === k ? 1 : -1, tx = s * b.ux, ty = -s * b.uy;
      g += `<line x1="${cx}" y1="${cy}" x2="${r2(cx + tx * 92)}" y2="${r2(cy + ty * 92)}" class="nd-b"/>`;
      if (real) {
        const cero = o.conocidas.some((f) => f.tipo === 'N' && f.i === b.i && f.v === 0) || o.U.some((u) => u.i === b.i && u.v === 0);
        if (cero) g += marca(cx + tx * 53, cy + ty * 53, tx, ty);
      }
    });
    // ángulo agudo de cada barra con el eje X (medido desde el semieje X más próximo); sus
    // rótulos se colocan al final, cuando ya están las flechas
    const qn = {}, arcos = [];
    G.forEach((b) => {
      if (b.a !== k && b.b !== k) return;
      const sg = b.a === k ? 1 : -1, dx = sg * b.ux, dy = sg * b.uy, th = agudo(b.ux, b.uy);
      if (recto(th)) return;
      const a0 = dx >= 0 ? 0 : 180, ph = a0 + ((dx >= 0) === (dy >= 0) ? th : -th);
      const q = (dx >= 0 ? 'r' : 'l') + (dy >= 0 ? 'u' : 'd'), j = qn[q] = (qn[q] || 0) + 1, rr = 26 + 9 * (j - 1);
      const m = (a0 + ph) / 2, tx = cx + (rr + 17) * Math.cos(m * Math.PI / 180), ty = cy - (rr + 17) * Math.sin(m * Math.PI / 180);
      void tx; void ty;
      arcos.push(() => RT.poner([0, 10, -10, 20, -20].flatMap((dm) => [17, 27, 37].map((dr) => {
        const a = (m + dm) * Math.PI / 180;
        return [cx + (rr + dr) * Math.cos(a), cy - (rr + dr) * Math.sin(a) + 4];
      })), grados(th), 'nd-arct', 10.5));
      g += S.arco(cx, cy, rr, a0, ph, 'nd-arc');
    });
    // una fuerza: out = sale del nudo; si no, llega a él (su rótulo, al final)
    const rot = [];
    const pon = (ux, uy, out, cls, txt, barra) => {
      const m = Math.hypot(ux, uy) || 1;
      ux /= m; uy /= m;
      const x0 = out ? cx + ux * 9 : cx - ux * (L + 9), y0 = out ? cy - uy * 9 : cy + uy * (L + 9);
      const x1 = out ? cx + ux * (L + 9) : cx - ux * 11, y1 = out ? cy - uy * (L + 9) : cy + uy * 11;
      const tx = out ? cx + ux * (L + 30) : cx - ux * (L + 26), ty = (out ? cy - uy * (L + 30) : cy + uy * (L + 26)) + 5;
      RT.segmento(x0, y0, x1, y1);
      // rótulo: más allá de la punta o de la cola y, si está ocupado, a un lado o más lejos
      const px = -uy, py = -ux;
      const sx = out ? ux : -ux, sy = out ? -uy : uy;
      const cand = [[tx, ty], [tx + px * 20, ty + py * 20], [tx - px * 20, ty - py * 20], [tx + sx * 16, ty + sy * 16], [tx + px * 20 + sx * 14, ty + py * 20 + sy * 14], [tx - px * 20 + sx * 14, ty - py * 20 + sy * 14]];
      g += S.flecha(x0, y0, x1, y1, cls, 9);
      rot.push(() => RT.poner(cand, aSvg(txt), `nd-ft ${cls}t`, 15));
      // proyecciones de la fuerza de una barra: N·cos θ en X y N·sen θ en Y
      if (barra && !recto(agudo(ux, uy))) {
        const ox = out ? cx + ux * (L + 9) : cx - ux * (L + 9), oy = out ? cy - uy * (L + 9) : cy + uy * (L + 9);
        const sx = ox > cx ? 1 : -1, sy = oy < cy ? 1 : -1;
        g += `<line x1="${r2(ox)}" y1="${r2(oy)}" x2="${r2(ox)}" y2="${cy}" class="nd-leg ${cls}"/><line x1="${r2(ox)}" y1="${r2(oy)}" x2="${cx}" y2="${r2(oy)}" class="nd-leg ${cls}"/>`;
        RT.segmento(ox, oy, ox, cy); RT.segmento(ox, oy, cx, oy);
        // leyendas junto a cada proyección: a un lado o al otro, o más arriba o más abajo
        const ym = (t) => oy + (cy - oy) * t + 4, xm = (t) => ox + (cx - ox) * t;
        const T = [0.5, 0.35, 0.65, 0.2, 0.8, 0.05, 0.95];
        const cs = [], cc = [];
        [21, -21, 30, -30].forEach((d) => T.forEach((t) => cs.push([ox + sx * d, ym(t)])));
        [[-6, 14], [14, -6], [-15, 23], [23, -15]].forEach(([a0, b0]) => T.forEach((t) => cc.push([xm(t), oy + (sy > 0 ? a0 : b0)])));
        g += RT.poner(cs, _t('sen θ'), `nd-legt ${cls}t`, 11);
        g += RT.poner(cc, _t('cos θ'), `nd-legt ${cls}t`, 11);
      }
    };
    // una carga o reacción llega al nudo (empuja); si así se monta sobre una barra, se dibuja
    // tirando desde el nudo: misma fuerza, misma línea de acción y mismo sentido
    const dirB = G.filter((b) => b.a === k || b.b === k).map((b) => (b.a === k ? [b.ux, b.uy] : [-b.ux, -b.uy]));
    const externa = (fx, fy, cls, txt) => {
      const m = Math.hypot(fx, fy) || 1;
      const choca = dirB.some(([bx, by]) => -(fx * bx + fy * by) / m > 0.966);
      pon(fx, fy, choca, cls, txt);
    };
    o.conocidas.forEach((f) => {
      if (f.tipo === 'F') externa(f.fx, f.fy, 'nd-l', htmlF(f.n));
      else if (f.tipo === 'R') {
        if (real) externa(f.fx, f.fy, 'nd-k', htmlR(f.n));
      } else if (real) {
        if (f.v === 0) return;
        pon(f.ux * Math.sign(f.v), f.uy * Math.sign(f.v), f.v > 0, 'nd-c', htmlN(f.n), true);
      } else pon(f.ux, f.uy, true, 'nd-c', htmlN(f.n), true);
    });
    // planteamiento: todas las reacciones del nudo, también las nulas (omitirlas revelaría su
    // valor), en su sentido supuesto
    if (!real) T.R.forEach((x) => { if (x.k === k) externa(x.ux, x.uy, 'nd-k', htmlR(x.name)); });
    o.U.forEach((u) => pon(u.ux, u.uy, true, 'nd-u', htmlN(u.n), true));
    // nombre del nudo: en la diagonal más alejada de barras y fuerzas
    const dirs = [];
    G.forEach((b) => { if (b.a === k || b.b === k) { const sg = b.a === k ? 1 : -1; dirs.push(Math.atan2(sg * b.uy, sg * b.ux)); } });
    o.conocidas.forEach((f) => { if (f.tipo !== 'N' && Math.hypot(f.fx, f.fy) > 1e-9) dirs.push(Math.atan2(-f.fy, -f.fx)); });
    let mejorA = Math.PI / 4, mejorD = -1;
    [1, 3, 5, 7].forEach((q) => {
      const a = q * Math.PI / 4;
      const d = Math.min(9, ...dirs.map((t) => { let z = Math.abs(a - t) % (2 * Math.PI); return z > Math.PI ? 2 * Math.PI - z : z; }));
      if (d > mejorD + 1e-9) { mejorD = d; mejorA = a; }
    });
    const nx0 = cx + 17 * Math.cos(mejorA), ny0 = cy - 17 * Math.sin(mejorA) + 5;
    RT.ocupar(nx0 - 9, ny0 - 14, nx0 + 9, ny0 + 3);
    rot.forEach((f) => { g += f(); });
    arcos.forEach((f) => { g += f(); });
    g += `<circle cx="${cx}" cy="${cy}" r="6" class="nd-n"/><text x="${r2(nx0)}" y="${r2(ny0)}" text-anchor="middle" class="nd-nt">${S.esc(T.nodes[k].n)}</text>`;
    return `<svg class="nd-sk" viewBox="-30 -20 ${W + 60} ${H + 40}" role="img" aria-label="${_t('Fuerzas sobre el nudo {0}', S.esc(T.nodes[k].n))}${real ? '' : _t(' (planteamiento)')}">${g}</svg>`;
  }

  // ---------------------------------------------------------------------
  // Polígono de fuerzas cerrado del nudo, a escala (método gráfico).
  function poligono(T, o) {
    const V = [];
    o.conocidas.forEach((f) => {
      if (Math.hypot(f.fx, f.fy) < 1e-9) return;
      V.push({ x: f.fx, y: f.fy, c: f.tipo === 'F' ? 'nd-l' : f.tipo === 'R' ? 'nd-k' : 'nd-c', n: f.tipo === 'N' ? htmlN(f.n) : f.tipo === 'R' ? htmlR(f.n) : htmlF(f.n), v: f.tipo === 'N' || f.tipo === 'R' ? Math.abs(f.v) : Math.hypot(f.fx, f.fy) });
    });
    o.U.forEach((u) => { if (u.v !== 0) V.push({ x: u.v * u.ux, y: u.v * u.uy, c: 'nd-u', n: htmlN(u.n), v: Math.abs(u.v) }); });
    if (!V.length) return '';
    let x = 0, y = 0;
    const pts = [[0, 0]];
    V.forEach((v) => { x += v.x; y += v.y; pts.push([x, y]); });
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const sc = 170 / Math.max(x1 - x0, y1 - y0, 1e-9);
    const TX = (v) => 20 + (v - x0) * sc + (170 - (x1 - x0) * sc) / 2, TY = (v) => 20 + (y1 - v) * sc + (170 - (y1 - y0) * sc) / 2;
    let g = '';
    const RT = S.rotulador({ x0: -30, y0: -10, x1: 240, y1: 220 }, 13);
    V.forEach((v, i) => { const [a, b] = pts[i], [c, d] = pts[i + 1]; RT.segmento(TX(a), TY(b), TX(c), TY(d)); });
    V.forEach((v, i) => {
      const [a, b] = pts[i], [c, d] = pts[i + 1], X1 = TX(a), Y1 = TY(b), X2 = TX(c), Y2 = TY(d);
      const l = Math.hypot(X2 - X1, Y2 - Y1) || 1, nx = -(Y2 - Y1) / l, ny = (X2 - X1) / l, tx = (X2 - X1) / l, ty = (Y2 - Y1) / l;
      g += S.flecha(X1, Y1, X2, Y2, v.c + ' nd-p', Math.min(9, l * 0.45));
      // junto a su lado: fuera del polígono primero, después dentro, más lejos o desplazado
      const mx = (X1 + X2) / 2, my = (Y1 + Y2) / 2 + 4;
      const cand = [16, -16, 28, -28, 40, -40].flatMap((dn) => [0, 0.25, -0.25].map((dt) => [mx + nx * dn + tx * l * dt, my + ny * dn + ty * l * dt]));
      g += RT.poner(cand, `${aSvg(v.n)} = ${S.num(v.v)}`, `nd-pt ${v.c}t`, 13);
    });
    g += `<circle cx="${r2(TX(0))}" cy="${r2(TY(0))}" r="3" class="nd-p0"/>`;
    return `<svg class="nd-sk" viewBox="-30 -10 270 230" role="img" aria-label="${_t('Polígono de fuerzas del nudo {0}', S.esc(T.nodes[o.k].n))}">${g}</svg>`;
  }

  // ---------------------------------------------------------------------
  // Figura doble: planteamiento (se ve con «Ocultar resultados») y resultado.
  const doble = (plan, real, aviso) => `<div class="rvw"><div class="rv-plan">${plan}<p class="rv-pist">${aviso || _t('Pulsa para ver las fuerzas ya calculadas con su valor y su sentido real.')}</p></div><div class="rv-real">${real}</div></div>`;

  // Razón de una barra nula reconocible sin calcular.
  function razon(T, w) {
    const nm = (i) => S.esc(T.G[i].name);
    const prev = w.previas && w.previas.length ? (w.previas.length > 1 ? _t(', descontadas ya las barras {0} (nulas)', lista(w.previas.map(nm))) : _t(', descontada ya la barra {0} (nula)', lista(w.previas.map(nm)))) : '';
    return w.caso === 3
      ? _t('el nudo {0} no tiene cargas ni apoyo y sus otras dos barras ({1}) están alineadas{2}: la tercera, {3}, no puede equilibrar nada', S.esc(T.nodes[w.k].n), lista(w.alineadas.map(nm)), prev, nm(w.barras[0]))
      : _t('el nudo {0} no tiene cargas ni apoyo y solo le llegan dos barras no alineadas{1}: {2}', S.esc(T.nodes[w.k].n), prev, lista(w.barras.map(nm)));
  }

  // ---------------------------------------------------------------------
  // Del planteamiento al resultado sin saltos: cada ecuación con los términos agrupados
  // (conocidos + coeficiente·incógnita = 0) y el despeje. Con dos incógnitas, si una ecuación
  // solo tiene una, se despeja esa primero y se sustituye en la otra; si no, se escribe el
  // sistema con sus coeficientes numéricos.
  function despeje(o) {
    if (!o.U.length) return '';
    let kx = 0, ky = 0;
    o.conocidas.forEach((f) => { kx += f.fx; ky += f.fy; });
    const c2 = (v) => (Math.abs(v) < 1e-12 ? 0 : v);
    const ecs = [{ l: 'ΣF<sub>x</sub>', k: kx, a: o.U.map((u) => c2(u.ux)) }, { l: 'ΣF<sub>y</sub>', k: ky, a: o.U.map((u) => c2(u.uy)) }];
    const dec = (v) => (Math.abs(Math.abs(v) - 1) < 1e-12 ? 0 : 4);
    const lado = (e0) => {
      const ts = [];
      const dk = e0.dk || 2;
      if (Math.abs(e0.k) >= 0.5 * Math.pow(10, -dk)) ts.push({ sg: e0.k < 0 ? '−' : '+', t: S.num(Math.abs(e0.k), dk) });
      e0.a.forEach((a, j) => { if (a) ts.push({ sg: a < 0 ? '−' : '+', t: `${dec(a) ? S.numCorto(Math.abs(a), 4) + '·' : ''}${htmlN(o.U[j].n)}` }); });
      return ts.map((x, i) => (i === 0 ? (x.sg === '−' ? '−' : '') : ` ${x.sg} `) + x.t).join('') || '0';
    };
    const fila = (et, txt) => `<div class="eq"><span class="eql">${et}</span> <span class="rv">${txt}</span></div>`;
    // cociente escrito con los decimales justos para que, operado a mano, dé el resultado mostrado
    const decK = (num, den) => {
      const D = Number(den.toFixed(4)), obj = S.num(num / den);
      let d = 2;
      while (d < 4 && S.num(Number(num.toFixed(d)) / D) !== obj) d += 1;
      return d;
    };
    const div = (num, den) => {
      if (Math.abs(Math.abs(den) - 1) < 1e-12) return S.num(num / den);
      return `${S.num(num, decK(num, den))} / ${den < 0 ? `(${S.numCorto(den, 4)})` : S.numCorto(den, 4)}`;
    };
    // la ecuación ya está agrupada si no hay senos ni cosenos y como mucho un término conocido
    const eje = (v) => Math.abs(v) < 1e-12 || Math.abs(Math.abs(v) - 1) < 1e-12;
    const agrupada = (comp) => o.U.every((u) => eje(comp === 'x' ? u.ux : u.uy)) &&
      o.conocidas.every((f) => f.tipo !== 'N' || eje(comp === 'x' ? f.ux : f.uy)) &&
      o.conocidas.filter((f) => Math.abs(comp === 'x' ? f.fx : f.fy) > 1e-9).length <= 1;
    ecs[0].ya = agrupada('x'); ecs[1].ya = agrupada('y');
    let h = '';
    if (o.U.length === 1) {
      const e0 = o.U[0].ec === 'x' ? ecs[0] : ecs[1];
      e0.dk = decK(-e0.k, e0.a[0]);
      if (!e0.ya) h += fila(_t('Operando ({0}):', e0.l), `${lado(e0)} = 0`);
      h += fila(_t('Despeje:'), `${htmlN(o.U[0].n)} = ${div(-e0.k, e0.a[0])}`);
      return h;
    }
    const sola = ecs.findIndex((e0) => e0.a.filter((a) => a).length === 1);
    if (sola >= 0) { const e1 = ecs[sola], j = e1.a.findIndex((a) => a); e1.dk = decK(-e1.k, e1.a[j]); }
    ecs.forEach((e0) => { if (!e0.ya) h += fila(_t('Operando ({0}):', e0.l), `${lado(e0)} = 0`); });
    if (sola >= 0) {
      const e1 = ecs[sola], e2 = ecs[1 - sola], j = e1.a.findIndex((a) => a), jj = 1 - j;
      const v1 = o.U[j].v;
      h += fila(_t('De {0}:', e1.l), `${htmlN(o.U[j].n)} = ${div(-e1.k, e1.a[j])}`);
      // sustitución en la otra ecuación
      const k2 = e2.k + e2.a[j] * o.U[j].vx;
      h += fila(_t('En {0}:', e2.l), `${htmlN(o.U[jj].n)} = ${div(-k2, e2.a[jj])} <span class="nd-sus">${_t('(con {0} = {1})', htmlN(o.U[j].n), S.num(v1))}</span>`);
      return h;
    }
    h += _t('<p class="eqn">Las dos incógnitas aparecen en las dos ecuaciones: se resuelven juntas (por sustitución o por reducción).</p>');
    return h;
  }

  // ---------------------------------------------------------------------
  // Pasos del método (como trNodeSteps). op.elegido: índice del paso que eligió el
  // estudiante (o −1).
  function pasos(T, op) {
    const N = T.nodes, J = T.J, pasoDe = new Map();
    let h = '';
    J.orden.forEach((o, q) => {
      const nm = S.esc(N[o.k].n), ord = q + 1;
      const tx = [], ty = [];
      o.conocidas.forEach((f) => {
        if (f.tipo === 'N') {
          const a = termino(htmlN(f.n), f.ux, f.uy, 'x', f.v), b = termino(htmlN(f.n), f.ux, f.uy, 'y', f.v);
          if (a) tx.push(a);
          if (b) ty.push(b);
        } else {
          const a = exterior(f, 'x'), b = exterior(f, 'y');
          if (a) tx.push(a);
          if (b) ty.push(b);
        }
      });
      o.U.forEach((u) => {
        const a = termino(htmlN(u.n), u.ux, u.uy, 'x', null), b = termino(htmlN(u.n), u.ux, u.uy, 'y', null);
        if (a) tx.push(a);
        if (b) ty.push(b);
      });
      const tit = o.U.length === 2 ? _t('{0}. Nudo {1}: dos incógnitas, {2} y {3}.', ord, nm, htmlN(o.U[0].n), htmlN(o.U[1].n))
        : o.U.length === 1 ? _t('{0}. Nudo {1}: una incógnita, {2}; la otra ecuación sirve de comprobación.', ord, nm, htmlN(o.U[0].n))
          : _t('{0}. Nudo {1}: comprobación{2}.', ord, nm, o.ultimo ? _t(' (cierre)') : '');
      // fuerzas conocidas en el nudo: de dónde vienen
      const deDonde = [];
      const cargas = o.conocidas.filter((f) => f.tipo === 'F').map((f) => htmlF(f.n));
      // todas las reacciones del nudo, también las nulas (no se delata su valor)
      const reacs = T.R.filter((x) => x.k === o.k).map((x) => htmlR(x.name));
      const barrasC = o.conocidas.filter((f) => f.tipo === 'N');
      if (cargas.length) deDonde.push(cargas.length > 1 ? _t('cargas {0}', lista(cargas)) : _t('carga {0}', lista(cargas)));
      if (reacs.length) deDonde.push(reacs.length > 1 ? _t('reacciones {0} (apartado 2)', lista(reacs)) : _t('reacción {0} (apartado 2)', lista(reacs)));
      if (barrasC.length) { const l = lista(barrasC.map((f) => _t('{0} (paso {1})', htmlN(f.n), pasoDe.get(f.i)))); deDonde.push(barrasC.length > 1 ? _t('barras {0}', l) : _t('barra {0}', l)); }
      let t = `<h4>${tit}${op.elegido === q ? _t(' <span class="nd-eleg">elegido por ti</span>') : ''}</h4>`;
      if (deDonde.length) t += _t('<p class="eqn">Fuerzas conocidas: {0}.</p>', deDonde.join('; '));
      else if (o.U.length) t += _t('<p class="eqn">En este nudo no hay cargas ni reacciones: las ecuaciones solo tienen los esfuerzos desconocidos y, al ser de direcciones independientes, los dos valen cero.</p>');
      t += ecuacion('ΣF<sub>x</sub>', tx) + ecuacion('ΣF<sub>y</sub>', ty);
      t += despeje(o);
      // barras ya calculadas nulas: entran como conocidas, pero no aportan nada
      const ceros = barrasC.filter((f) => f.v === 0);
      if (ceros.length) {
        const a0 = lista(ceros.map((f) => `${htmlN(f.n)} = 0`)), pasos = [...new Set(ceros.map((f) => pasoDe.get(f.i)))].map(String), a1 = lista(pasos);
        t += ceros.length > 1
          ? (pasos.length > 1 ? _t('<p class="eqn"><span class="rv">{0} (calculadas en los pasos {1}): no aportan nada a las ecuaciones.</span></p>', a0, a1) : _t('<p class="eqn"><span class="rv">{0} (calculadas en el paso {1}): no aportan nada a las ecuaciones.</span></p>', a0, a1))
          : _t('<p class="eqn"><span class="rv">{0} (calculada en el paso {1}): no aporta nada a las ecuaciones.</span></p>', a0, a1);
      }
      t += o.U.map((u) => `<div class="eq res"><span class="eql">${htmlN(u.n)} =</span> <span class="rv">${S.num(u.v)} kN <span class="nd-tr">(${trabajo(u.v)})</span></span></div>`).join('');
      const zs = o.U.filter((u) => u.v === 0);
      if (zs.length) {
        const w = T.Z.por.find((x) => zs.some((u) => x.barras.includes(u.i)));
        t += `<p class="eqn"><span class="rv"><b>${zs.length > 1 ? _t('Las barras {0} no trabajan', lista(zs.map((u) => S.esc(u.n)))) : _t('La barra {0} no trabaja', S.esc(zs[0].n))}</b> (N = 0)${w ? _t(': como se vio en el planteamiento, ') + razon(T, w) : ''}.</span></p>`;
      }
      if (o.resto != null) {
        const ok = Math.abs(o.resto) < 1e-6 * Math.max(1, ...o.conocidas.map((f) => Math.hypot(f.fx, f.fy)));
        t += _t('<p class="eqn"><span class="rv">{0} se cumple: {1}{2}.</span></p>', o.U.length ? _t('Con este valor, la otra ecuación') : _t('Todas las fuerzas del nudo son conocidas y'), ok ? _t('<b>el polígono de fuerzas cierra</b> ✓') : _t('queda un residuo de {0} kN ✗', S.num(o.resto)), o.ultimo && ok ? _t('. Como cierra el último nudo, la resolución es correcta') : '');
      }
      if (o.otros.length) {
        t += _t('<p class="nd-alt">También se podía resolver aquí: {0}</p>', o.otros.map((k) => `<button type="button" class="nd-chip" data-alt="${q}" data-nudo="${S.esc(N[k].id)}" title="${_t('Resolver el nudo {0} en este paso y rehacer el resto de la secuencia', S.esc(N[k].n))}">${S.esc(N[k].n)}</button>`).join(' '));
      }
      const fig = `<figure class="ndfig">${doble(equilibrioNudo(T, o, false), equilibrioNudo(T, o, true))}<div class="rvd nd-pol">${poligono(T, o)}</div>` +
        _t('<figcaption>Equilibrio del nudo (ejes X e Y centrados en él; θ: ángulo agudo de cada barra con el eje X; proyecciones N·cos θ en X y N·sen θ en Y) y su polígono de fuerzas cerrado, a escala.</figcaption></figure>');
      h += `<div class="paso conesq nd-paso" id="nd-paso-${q}" data-nudo="${S.esc(N[o.k].id)}"><div class="pasot">${t}</div>${fig}</div>`;
      o.U.forEach((u) => pasoDe.set(u.i, ord));
    });
    return h;
  }

  // Motivo por el que no se puede empezar por un nudo (Nudos.validarInicio).
  const PAL = ['ningún', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];   // se traducen al usarlas
  function motivoInicio(T, v) {
    const nm = S.esc(T.nodes[v.k].n);
    const t = v.motivo === 'muchas' ? _t('En {0} hay {1} esfuerzos desconocidos y solo dos ecuaciones de equilibrio.', nm, PAL[v.incognitas] ? _t(PAL[v.incognitas]) : v.incognitas)
      : v.motivo === 'alineadas' ? _t('En {0} las dos barras desconocidas están alineadas y no puedes separar sus esfuerzos.', nm)
        : v.motivo === 'sinBarras' ? _t('A {0} no llega ninguna barra: no hay esfuerzos que despejar y solo se puede comprobar su equilibrio.', nm)
          : v.motivo === 'noCierra' ? _t('En {0} hay un solo esfuerzo desconocido y, con su valor, las dos ecuaciones de equilibrio no se cumplen a la vez.', nm)
            : _t('No se puede empezar por {0}.', nm);
    return t + _t(' Prueba con otro nudo.');
  }

  // Nudo inicial: junto al orden de resolución. ini: { id, eligiendo, aviso: { id, texto, tipo } }
  function barraInicio(T, ini) {
    const J = T.J, N = T.nodes;
    if (ini.eligiendo) {
      return _t('<div class="nd-inicio eligiendo"><span class="nd-pide">Selecciona el nudo por el que empezarías.</span> <span class="mut">Pulsa su círculo.</span> <button type="button" class="btn" id="ndcancelar">Cancelar</button></div>');
    }
    const k0 = J.orden.length ? J.orden[0].k : -1;
    let h = _t('<div class="nd-inicio"><span>Nudo inicial: <b>{0}</b> <span class="mut">({1})</span></span> <button type="button" class="btn" id="ndelegir">Elegir nudo inicial</button>', k0 >= 0 ? S.esc(N[k0].n) : '—', ini.id ? _t('elegido por ti') : _t('automático'));
    if (ini.id) h += _t(' <button type="button" class="btn" id="ndiniauto">Volver al inicio automático</button>');
    return h + '</div>';
  }

  // ---------------------------------------------------------------------
  // Apartado 3 completo. R: módulo Resultados (esquema y tabla); p: procedimiento del
  // equilibrio global (datos de cargas y reacciones para el esquema); r: cálculo.
  // op: { prefijo: [ids], seleccion }
  function html(e, r, p, T, R, op) {
    const N = T.nodes, J = T.J;
    const b = T.G.length, rr = T.R.length, n = N.length;
    let h = `<div class="box ndplan"><h3>${_t('Planteamiento')}</h3>`;
    h += _t('<p class="eqn">Estructura articulada isostática: barras b = {0}, reacciones r = {1}, nudos n = {2}; b + r = {3} = 2n = {4}. En cada nudo hay dos ecuaciones (ΣF<sub>x</sub> = 0 y ΣF<sub>y</sub> = 0), así que se empieza por un nudo con alguna fuerza conocida y <b>como máximo dos incógnitas</b> no alineadas, y se sigue de nudo en nudo.</p>', b, rr, n, b + rr, 2 * n);
    h += _t('<p class="eqn">Se supone que todas las barras están a <b>tracción</b> (la flecha sale del nudo, en verde y a trazos): si el resultado es negativo, la barra está a <b>compresión</b>. Las fuerzas ya calculadas se dibujan en su sentido real (gris), las cargas en verde azulado y las reacciones del apartado 2 en violeta. Los cálculos se hacen con todos los decimales y los valores se escriben redondeados (a dos decimales, o a los necesarios para que cada división escrita dé el resultado): al operar a mano con los valores redondeados de pasos anteriores puede cambiar la última cifra.</p>');
    if (T.Z.por.length) {
      h += _t('<p class="eqn">Barras nulas que se reconocen sin calcular: <span class="rv">{0}.</span></p>', T.Z.por.map((w) => razon(T, w)).join('; '));
    }
    // orden numerado en el esquema
    const orden = new Map(J.orden.map((o, q) => [N[o.k].n, q]));
    const todas = new Set(p.reacciones.map((u) => u.j));
    const ini = op.inicio || {};
    const av = ini.aviso && ini.aviso.tipo === 'mal' ? ini.aviso : null;
    const marca = av ? { id: av.id, cls: 'cr-mal' } : null;
    const nudoIni = ini.id && !ini.eligiendo ? ini.id : null;
    const esqReal = R.esquema(e, p, { real: true, orden, W: 640, pulsables: !!ini.eligiendo, marca, nudoIni });
    const esqPlan = R.esquema(e, p, { conocidas: todas, orden, W: 640, sinValores: true, pulsables: !!ini.eligiendo, marca, nudoIni });
    const elegido = op.prefijo && op.prefijo.length && !J.prefijoRoto ? op.prefijo.length - 1 : -1;
    const globo = av ? `<div class="nd-globo" role="alert" data-en="${S.esc(av.id)}">${av.texto}</div>` : '';
    const info = ini.aviso && ini.aviso.tipo === 'info' ? `<p class="eqn nd-aviso" role="status">${ini.aviso.texto}</p>` : '';
    h += _t('<div class="ndord"><figure class="ndesq{0}">{1}{2}<figcaption>Orden de resolución: {3}.<span class="ui-pista"> Pulsa un número para ir a su paso.</span></figcaption>{4}{5}</figure>', ini.eligiendo ? ' eligiendo' : '', doble(esqPlan, esqReal, _t('Pulsa para ver los valores de las reacciones.')), globo, J.orden.map((o, q) => `<a href="#nd-paso-${q}" class="nd-ir">${q + 1}&nbsp;${S.esc(N[o.k].n)}</a>`).join(' → '), barraInicio(T, ini), info);
    h += _t('<div class="ndordt"><p class="eqn"><b>Orden automático:</b> en cada paso, un nudo con alguna fuerza conocida y como máximo dos incógnitas no alineadas; entre los posibles, primero los de dos incógnitas y, si puede ser, vecinos del último resuelto.</p>');
    h += _t('<p class="eqn"><b>Nudo inicial:</b> con «Elegir nudo inicial», pulsa en el esquema el círculo del nudo por el que empezarías a resolver a mano (no su letra); el nudo inicial se dibuja relleno. Si se puede, la secuencia se rehace desde cero con las cargas y las reacciones del apartado 2 y ese nudo es el paso 1; si no, se explica por qué y puedes probar otro.</p>');
    h += _t('<p class="eqn"><b>Otro orden:</b> debajo de cada paso aparecen los otros nudos que también se podían resolver en ese momento. Pulsa uno para resolverlo en su lugar: los pasos anteriores se mantienen y el resto de la secuencia se rehace.</p>');
    if (op.prefijo && op.prefijo.length > (ini.id ? 1 : 0)) {
      h += J.prefijoRoto != null
        ? _t('<p class="eqn nd-aviso">El orden elegido ya no se puede seguir con la estructura actual: desde el nudo {0} se sigue el orden automático.</p>', S.esc(N[J.prefijoRoto] ? N[J.prefijoRoto].n : '?'))
        : _t('<p class="eqn">Estás viendo un orden elegido por ti (desde el paso {0}).</p>', elegido + 1);
      h += _t('<button type="button" class="btn nd-auto" id="ndauto">Volver al orden automático</button>');
    }
    h += '</div></div></div>';
    if (!T.ok) h += _t('<p class="msg err">El método de los nudos no coincide con el cálculo global (diferencia {0} kN). Revisa la estructura.</p>', S.num(T.dif, 6));
    h += _t('<div class="box ndpasos"><div class="eqcab"><h3>Método de los nudos</h3>{0}</div>{1}', R.CONV, pasos(T, { elegido }));
    if (!J.completo) {
      const por = (w) => (w.incognitas > 2 ? _t('{0} incógnitas', w.incognitas) : w.alineadas ? _t('sus dos incógnitas están alineadas') : w.sinFuerzas ? _t('ninguna fuerza conocida') : _t('{0} incógnitas', w.incognitas));
      h += _t('<div class="paso"><p class="eqn"><b>El método de los nudos se detiene aquí:</b> ninguno de los nudos que quedan tiene alguna fuerza conocida y como máximo dos incógnitas no alineadas ({0}). Hace falta el método de las secciones para obtener alguna barra y seguir.</p></div>', J.motivos.map((w) => `${S.esc(N[w.k].n)}: ${por(w)}`).join('; '));
    }
    h += '</div>';
    h += _t('<div class="box ndres"><h3>Resumen de esfuerzos axiles <span class="u">(kN; + tracción, − compresión)</span></h3>{0}</div>', R.tabla(r, op.seleccion));
    return h;
  }

  const NudosG = { equilibrioNudo, poligono, pasos, html, termino, motivoInicio };

  raiz.EA = raiz.EA || {};
  raiz.EA.NudosG = NudosG;
  if (typeof module !== 'undefined') module.exports = NudosG;
})(typeof window !== 'undefined' ? window : globalThis);
