/* =====================================================================
   Estructuras articuladas planas · Método de las secciones (presentación)
   Adaptado de trSecHTML, trPickSVG y trSecSVG de la aplicación «Diagramas
   de esfuerzos de estructuras isostáticas», v.06.3, del mismo autor (licencia
   MIT). Copia propia: no depende de ella. Cambios respecto a la referencia:
     · un esquema por ecuación, con solo lo que interviene en ella: la parte
       considerada en trazo continuo y el resto atenuado y a trazos, las barras
       cortadas con su esfuerzo supuesto a tracción (verde, a trazos), cargas
       en verde azulado, reacciones del apartado 2 en violeta (sentido supuesto, sin valor),
       componentes de las fuerzas inclinadas con su ángulo, cotas de los brazos,
       prolongaciones de las barras hasta el punto de momentos y el monigote;
     · brazos con el criterio de js/didactica/brazos.js, como en el cálculo de
       reacciones;
     · ecuación, sustitución, despeje y resultado; comprobación con las dos
       ecuaciones de proyección; contraste aparte;
     · modo «ocultar resultados»: los esquemas de cada paso no llevan ningún
       resultado; el esquema final (sentidos reales) se oculta entero.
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
  const agudo = (ux, uy) => Math.atan2(Math.abs(uy), Math.abs(ux)) * 180 / Math.PI;
  const recto = (th) => th < 1e-6 || Math.abs(th - 90) < 1e-6;
  const grados = (th) => `${S.numCorto(th, 2)}°`;
  const trabajo = (v) => (v === 0 ? 'nula' : v > 0 ? _t('tracción') : _t('compresión'));
  const valR = (v) => (v < 0 ? `(${S.num(v)})` : S.num(v));
  const lista = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + _t(' y ') + l[l.length - 1] : l[0] || '');
  const LEJOS = 2.5;   // un punto de momentos más lejos que 2,5 veces el tamaño de la estructura queda fuera del dibujo

  // trigonometría de una componente: «·cos θ» o «·sen θ» (nada si la dirección es horizontal o vertical)
  const trig = (ux, uy, comp) => { if (comp === 'n') return ''; const th = agudo(ux, uy); return recto(th) ? '' : (comp === 'x' ? `·cos ${grados(th)}` : `·sen ${grados(th)}`); };
  const lhsP = (p) => `ΣF<sub>${p.eje}</sub>`;
  const magnitud = (f, comp) => Math.abs(comp === 'n' ? Math.hypot(f.fx, f.fy) : comp === 'x' ? f.fx : f.fy);

  // Rótulos sin solaparse (EA.Svg.rotulador): el primer hueco libre de las posiciones candidatas.
  const rotulador = (W, H) => S.rotulador({ x0: 0, y0: 0, x1: W, y1: H }, 12.5);
  // posiciones candidatas alrededor del extremo (x, y) de una flecha de dirección (dx, dy) en pantalla
  const alrededor = (x, y, dx, dy, d) => {
    const px = -dy, py = dx, D = d || 14;
    return [[x + dx * D, y + dy * D + 4], [x + dx * D * 2, y + dy * D * 2 + 4], [x + px * D, y + py * D + 4], [x - px * D, y - py * D + 4], [x + dx * D + px * D, y + dy * D + py * D + 4], [x + dx * D - px * D, y + dy * D - py * D + 4], [x + dx * 2.2 * D, y + dy * 2.2 * D + 4]];
  };

  // rótulo de una flecha entre (x0, y0) y (x1, y1): a un lado u otro de su mitad, para que no se
  // confunda con otra que termine en el mismo punto; si no cabe, alrededor del extremo
  const junto = (x0, y0, x1, y1, txt) => {
    const semi = 3.6 * txt.replace(/<[^>]*>/g, '').length;   // la mitad del ancho del rótulo
    const L = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / L, dy = (y1 - y0) / L, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const c = [];
    [6, 13].forEach((d) => [1, -1].forEach((s) => { const k = s * (d + semi * Math.abs(dy) + 8 * Math.abs(dx)); c.push([mx + dy * k, my - dx * k + 4]); }));
    return c.concat(alrededor(x1, y1, dx, dy, 13));
  };

  // posiciones candidatas para el rótulo de un arco de radio rr centrado en (x, y): sobre su
  // bisectriz (ángulo m, en grados) cada vez más lejos y, si no, girando a uno y otro lado
  const enArco = (x, y, rr, m) => {
    const c = [];
    [0, 18, -18, 36, -36, 60, -60].forEach((dm) => [16, 28, 40].forEach((dr) => {
      const a = (m + dm) * Math.PI / 180;
      c.push([x + (rr + dr) * Math.cos(a), y - (rr + dr) * Math.sin(a) + 4]);
    }));
    return c;
  };

  // ---------------------------------------------------------------------
  // Transformación de coordenadas de un esquema: caja de los puntos dados.
  function marco(pts, W, opc) {
    const o = Object.assign({ izq: 70, der: 70, arr: 60, aba: 60, kmax: 70, alto: 300 }, opc || {});
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const w = Math.max(x1 - x0, 1e-6), h = Math.max(y1 - y0, 1e-6);
    const k = Math.min((W - o.izq - o.der) / w, o.kmax, h > 1e-6 ? o.alto / h : 1e9);
    const H = Math.round(h * k + o.arr + o.aba);
    const ox = o.izq + ((W - o.izq - o.der) - w * k) / 2 - x0 * k, oy = o.arr + y1 * k;
    return { X: (x) => ox + x * k, Y: (y) => oy - y * k, k, W, H, x0, x1, y0, y1 };
  }

  // ---------------------------------------------------------------------
  // Esquema para elegir las barras del corte (como trPickSVG): se pulsan las barras; las
  // elegidas, en verde, gruesas y numeradas. Con un corte válido, la parte considerada en
  // trazo continuo y la otra atenuada y a trazos.
  function seleccionSVG(e, T, sel, A) {
    const N = T.nodes, F = marco(N, 640, { arr: 64, aba: 70 });
    const { X, Y } = F;
    let g = '';
    const valido = A && A.ok;
    const enParte = (k) => valido && A.ladoDe(k) === A.lado;
    // rótulos sin solaparse: nudos, barras, apoyos y cargas ocupan su sitio; primero los nombres
    // de los nudos y después los de las barras (a un lado u otro de la barra, o más lejos)
    const RT = rotulador(F.W, F.H);
    N.forEach((q) => RT.ocupar(X(q.x) - 5, Y(q.y) - 5, X(q.x) + 5, Y(q.y) + 5));
    T.G.forEach((b) => RT.linea(X(N[b.a].x), Y(N[b.a].y), X(N[b.b].x), Y(N[b.b].y)));
    e.apoyos.forEach((a) => { const k = e.nudos.findIndex((n) => n.id === a.nudo); if (k >= 0) RT.ocupar(X(N[k].x) - 10, Y(N[k].y) - 10, X(N[k].x) + 10, Y(N[k].y) + 10); });
    T.F.forEach((f) => { const m = Math.hypot(f.fx, f.fy); if (m < 1e-12) return; const x = X(N[f.k].x), y = Y(N[f.k].y); RT.segmento(x - f.fx / m * 38, y + f.fy / m * 38, x, y); });
    const nombres = N.map((q, k) => {
      const x = X(q.x), y = Y(q.y);
      return RT.poner([[x + 10, y - 8], [x - 10, y - 8], [x + 10, y + 17], [x - 10, y + 17], [x + 15, y + 4], [x - 15, y + 4]], S.esc(q.n), 'sc-nt' + (valido && !enParte(k) ? ' fuera' : ''), 13);
    });
    T.G.forEach((b) => {
      const P = N[b.a], Q = N[b.b], q = sel.indexOf(b.i), on = q >= 0;
      const fuera = valido && !on && !(enParte(b.a) && enParte(b.b));
      const l = `x1="${r2(X(P.x))}" y1="${r2(Y(P.y))}" x2="${r2(X(Q.x))}" y2="${r2(Y(Q.y))}"`;
      const L = Math.hypot(X(Q.x) - X(P.x), Y(Q.y) - Y(P.y)) || 1;
      const nx = -(Y(Q.y) - Y(P.y)) / L, ny = (X(Q.x) - X(P.x)) / L;
      const at = (t, d) => [X(P.x) + (X(Q.x) - X(P.x)) * t + nx * d, Y(P.y) + (Y(Q.y) - Y(P.y)) * t + ny * d + 4];
      const txt = `${on ? (q + 1) + '. ' : ''}${S.esc(b.name)}`;
      const rot = RT.poner([at(0.5, 13), at(0.5, -13), at(0.35, 13), at(0.65, 13), at(0.35, -13), at(0.65, -13)], txt, 'sc-bt', on ? 13 : 12);
      g += `<g class="sc-b${on ? ' on' : ''}${fuera ? ' fuera' : ''}" data-corte="${S.esc(b.id)}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${_t('Barra {0}', S.esc(b.name))}${on ? _t(', en el corte') : ''}"><line ${l} class="sc-hit"/><line ${l} class="sc-l"/>${rot}</g>`;
    });
    N.forEach((p0, k) => {
      g += `<circle cx="${r2(X(p0.x))}" cy="${r2(Y(p0.y))}" r="4.5" class="sc-n${valido && !enParte(k) ? ' fuera' : ''}"/>${nombres[k]}`;
    });
    // apoyos (triángulo) y cargas (verde azulado)
    e.apoyos.forEach((a) => {
      const k = e.nudos.findIndex((n) => n.id === a.nudo);
      if (k < 0) return;
      const x = X(N[k].x), y = Y(N[k].y), al = (a.tipo === 'fijo' ? (a.angulo === undefined ? 90 : a.angulo) : a.angulo) * Math.PI / 180;
      const dx = -Math.cos(al), dy = Math.sin(al);   // del nudo hacia el suelo (pantalla)
      const px = -dy, py = dx;
      const b0 = [x + dx * 16, y + dy * 16];
      g += `<path d="M${r2(x + dx * 5)} ${r2(y + dy * 5)}L${r2(b0[0] + px * 9)} ${r2(b0[1] + py * 9)}L${r2(b0[0] - px * 9)} ${r2(b0[1] - py * 9)}Z" class="sc-sup"/>`;
    });
    T.F.forEach((f) => {
      const m = Math.hypot(f.fx, f.fy);
      if (m < 1e-12) return;
      const ux = f.fx / m, uy = f.fy / m, x = X(N[f.k].x), y = Y(N[f.k].y);
      g += S.flecha(x - ux * 38, y + uy * 38, x - ux * 6, y + uy * 6, 'cr-l', 8.5) + `<text x="${r2(x - ux * 48)}" y="${r2(y + uy * 48 + 4)}" text-anchor="middle" class="cr-lt">${aSvg(htmlF(f.n))}</text>`;
    });
    return `<svg viewBox="0 0 ${F.W} ${F.H}" class="croquis sc-pick" role="group" aria-label="${_t('Esquema de la estructura: pulsa las tres barras del corte')}">${g}</svg>`;
  }

  // ---------------------------------------------------------------------
  // Esquema de un paso: la parte con sus fuerzas, la incógnita del paso destacada con sus
  // componentes, el punto de momentos (monigote), las prolongaciones y las cotas de los brazos.
  // Sin ningún resultado (ni valores ni sentidos reales): se ve también con «Ocultar».
  function pasoSVG(e, A, p, R) {
    const T = A.T, N = T.nodes, lado = A.lado;
    const tam = Math.max(T.nodes.reduce((a, q) => Math.max(a, q.x), -1e9) - T.nodes.reduce((a, q) => Math.min(a, q.x), 1e9),
      T.nodes.reduce((a, q) => Math.max(a, q.y), -1e9) - T.nodes.reduce((a, q) => Math.min(a, q.y), 1e9), 1);
    const cx = N.reduce((a, q) => a + q.x, 0) / N.length, cy = N.reduce((a, q) => a + q.y, 0) / N.length;
    const O = p.O, lejos = O && Math.hypot(O.x - cx, O.y - cy) > LEJOS * tam;
    // términos con brazo (para las cotas): conocidas e incógnita
    const brazos = [];
    if (p.tipo === 'M') {
      p.terminos.forEach((t) => brazos.push({ comp: t.comp, P: t.P, de: t.de, cls: { F: 'l', R: 'k', U: 'u' }[t.f.tipo], d: t.d }));
      p.ti.forEach((t) => brazos.push({ comp: t.comp, P: t.P, de: t.de, cls: 'u', d: t.d }));
    }
    const nh = new Set(brazos.filter((b) => b.comp === 'y').map((b) => r2(b.P.x))).size;
    const nv = new Set(brazos.filter((b) => b.comp === 'x').map((b) => r2(b.P.y))).size;
    const pts = N.slice();
    if (O && !lejos) pts.push(O);
    const F = marco(pts, 520, { izq: 64, der: 64 + (lejos ? 0 : nv * 30), arr: 70, aba: 64 + (lejos ? 0 : nh * 26), kmax: 60, alto: 270 });
    const { X, Y } = F;
    let g = '';
    const RT = rotulador(F.W, F.H);
    N.forEach((q) => RT.ocupar(X(q.x) - 5, Y(q.y) - 5, X(q.x) + 5, Y(q.y) + 5));
    if (p.tipo === 'P') RT.ocupar(0, 0, 100, 80);   // flecha del eje de proyección, en la esquina
    const en = (k) => A.ladoDe(k) === lado;
    // barras: la parte en trazo continuo, el resto atenuado y a trazos; las cortadas, hasta el corte
    T.G.forEach((b) => {
      const Pa = N[b.a], Pb = N[b.b];
      const u = A.U.find((x) => x.i === b.i);
      if (u) {
        const mx = (u.P.x + u.Q.x) / 2, my = (u.P.y + u.Q.y) / 2;
        g += `<line x1="${r2(X(u.P.x))}" y1="${r2(Y(u.P.y))}" x2="${r2(X(mx))}" y2="${r2(Y(my))}" class="cr-b sc-cb"/>`;
        g += `<line x1="${r2(X(mx))}" y1="${r2(Y(my))}" x2="${r2(X(u.Q.x))}" y2="${r2(Y(u.Q.y))}" class="cr-bd"/>`;
        g += `<line x1="${r2(X(mx) - u.uy * 9)}" y1="${r2(Y(my) - u.ux * 9)}" x2="${r2(X(mx) + u.uy * 9)}" y2="${r2(Y(my) + u.ux * 9)}" class="sc-tajo"/>`;
        RT.segmento(X(u.P.x), Y(u.P.y), X(mx), Y(my));
      } else {
        g += `<line x1="${r2(X(Pa.x))}" y1="${r2(Y(Pa.y))}" x2="${r2(X(Pb.x))}" y2="${r2(Y(Pb.y))}" class="${en(b.a) && en(b.b) ? 'cr-b' : 'cr-bd'}"/>`;
        // las barras también se evitan (con cajas más finas que las de las flechas)
        if (en(b.a) && en(b.b)) RT.linea(X(Pa.x), Y(Pa.y), X(Pb.x), Y(Pb.y));
      }
    });
    // prolongaciones de las otras dos barras hasta el punto de momentos (a trazos)
    if (p.tipo === 'M') {
      p.otras.forEach((o) => {
        const ends = [o.P, o.Q, { x: (o.P.x + o.Q.x) / 2, y: (o.P.y + o.Q.y) / 2 }];
        const sobre = (t) => { const ab = { x: o.Q.x - o.P.x, y: o.Q.y - o.P.y }, l2 = ab.x * ab.x + ab.y * ab.y; const s0 = ((t.x - o.P.x) * ab.x + (t.y - o.P.y) * ab.y) / l2; return s0 >= -1e-9 && s0 <= 1 + 1e-9; };
        if (sobre(O)) return;   // O está en la propia barra
        const cerca = ends.reduce((a, q) => (Math.hypot(q.x - O.x, q.y - O.y) < Math.hypot(a.x - O.x, a.y - O.y) ? q : a));
        if (!lejos) g += `<line x1="${r2(X(cerca.x))}" y1="${r2(Y(cerca.y))}" x2="${r2(X(O.x))}" y2="${r2(Y(O.y))}" class="sc-prol"/>`;
        else {
          // hacia O, hasta el borde del dibujo, con una flecha
          const dx = X(O.x) - X(cerca.x), dy = Y(O.y) - Y(cerca.y), L = Math.hypot(dx, dy);
          const t = Math.min(...[dx > 0 ? (F.W - 8 - X(cerca.x)) / dx : dx < 0 ? (8 - X(cerca.x)) / dx : 1e9, dy > 0 ? (F.H - 8 - Y(cerca.y)) / dy : dy < 0 ? (8 - Y(cerca.y)) / dy : 1e9].filter((v) => v > 0));
          const ex = X(cerca.x) + dx * t, ey = Y(cerca.y) + dy * t;
          g += `<line x1="${r2(X(cerca.x))}" y1="${r2(Y(cerca.y))}" x2="${r2(ex)}" y2="${r2(ey)}" class="sc-prol"/>` + S.flecha(ex - dx / L * 14, ey - dy / L * 14, ex, ey, 'sc-prol', 8);
        }
      });
    }
    // nudos de la parte (sus nombres, cuando ya están todas las flechas y antes que los demás rótulos)
    N.forEach((q, k) => {
      if (!en(k)) return;
      g += `<circle cx="${r2(X(q.x))}" cy="${r2(Y(q.y))}" r="3.2" class="cr-n"/>`;
    });
    // cotas de los brazos: horizontales debajo (brazo de las componentes verticales) y verticales a
    // la derecha (brazo de las horizontales), del color de su fuerza
    if (p.tipo === 'M' && !lejos) {
      const yb = Math.max(Y(F.y0), ...pts.map((q) => Y(q.y))) + 44;
      const xb = Math.max(X(F.x1), ...pts.map((q) => X(q.x))) + 40;
      const hechas = new Map();
      // una cota compartida por fuerzas de distinto tipo se dibuja en el color del texto
      const clsDe = new Map();
      brazos.forEach((b) => { const key = b.comp + ':' + r2(b.comp === 'y' ? b.P.x : b.P.y); clsDe.set(key, clsDe.has(key) && clsDe.get(key) !== b.cls ? 'm' : b.cls); });
      const direc = new Set();
      brazos.filter((b) => b.comp === 'n').forEach((b) => {
        const key = r2(b.P.x) + ';' + r2(b.P.y);
        if (direc.has(key)) return;
        direc.add(key);
        const q = S.cotaInclinada([X(O.x), Y(O.y)], [X(b.P.x), Y(b.P.y)], S.num(b.d), b.cls, (k) => (T.G.some((s) => S.corta(k, X(N[s.a].x), Y(N[s.a].y), X(N[s.b].x), Y(N[s.b].y))) ? 1 : 0) + (k.y0 < 0 || k.y1 > F.H || k.x0 < 0 || k.x1 > F.W ? 30 : 0), N.map((q0) => [X(q0.x), Y(q0.y)]), direc.size - 1);
        g += q.svg;
        if (Math.hypot(b.P.x - b.de.x, b.P.y - b.de.y) > 1e-6) g += `<line x1="${r2(X(b.de.x))}" y1="${r2(Y(b.de.y))}" x2="${r2(X(b.P.x))}" y2="${r2(Y(b.P.y))}" class="sc-ext"/>`;
        q.cajas.forEach((k) => RT.ocupar(k.x0, k.y0, k.x1, k.y1));
      });
      brazos.filter((b) => b.comp !== 'n').forEach((b0) => {
        const key = b0.comp + ':' + r2(b0.comp === 'y' ? b0.P.x : b0.P.y);
        const b = Object.assign({}, b0, { cls: clsDe.get(key) });
        if (hechas.has(key)) return;
        const fila = hechas.size;
        hechas.set(key, fila);
        const nfila = [...hechas.keys()].filter((k0) => k0[0] === b.comp).length - 1;
        if (b.comp === 'y') {
          const yy = yb + nfila * 26, x1 = X(O.x), x2 = X(b.P.x);
          g += `<line x1="${r2(x2)}" y1="${r2(Y(b.P.y) + 6)}" x2="${r2(x2)}" y2="${r2(yy + 5)}" class="sc-ext"/><line x1="${r2(x1)}" y1="${r2(Y(O.y) + 6)}" x2="${r2(x1)}" y2="${r2(yy + 5)}" class="sc-ext"/>`;
          g += `<line x1="${r2(x1)}" y1="${r2(yy)}" x2="${r2(x2)}" y2="${r2(yy)}" class="sc-cota sc-c${b.cls}"/><circle cx="${r2(x1)}" cy="${r2(yy)}" r="2.2" class="sc-cp${b.cls}"/><circle cx="${r2(x2)}" cy="${r2(yy)}" r="2.2" class="sc-cp${b.cls}"/>`;
          g += `<text x="${r2((x1 + x2) / 2)}" y="${r2(yy - 4)}" text-anchor="middle" class="sc-ct sc-t${b.cls}">${S.num(Math.abs(b.d))}</text>`;
          RT.ocupar((x1 + x2) / 2 - 18, yy - 16, (x1 + x2) / 2 + 18, yy + 3);
          RT.segmento(x1, yy, x2, yy);
        } else {
          const xx = xb + nfila * 30, y1 = Y(O.y), y2 = Y(b.P.y);
          g += `<line x1="${r2(X(b.P.x) + 6)}" y1="${r2(y2)}" x2="${r2(xx + 5)}" y2="${r2(y2)}" class="sc-ext"/><line x1="${r2(X(O.x) + 6)}" y1="${r2(y1)}" x2="${r2(xx + 5)}" y2="${r2(y1)}" class="sc-ext"/>`;
          g += `<line x1="${r2(xx)}" y1="${r2(y1)}" x2="${r2(xx)}" y2="${r2(y2)}" class="sc-cota sc-c${b.cls}"/><circle cx="${r2(xx)}" cy="${r2(y1)}" r="2.2" class="sc-cp${b.cls}"/><circle cx="${r2(xx)}" cy="${r2(y2)}" r="2.2" class="sc-cp${b.cls}"/>`;
          g += `<text x="${r2(xx - 4)}" y="${r2((y1 + y2) / 2)}" text-anchor="middle" class="sc-ct sc-t${b.cls}" transform="rotate(-90 ${r2(xx - 4)} ${r2((y1 + y2) / 2)})">${S.num(Math.abs(b.d))}</text>`;
          RT.ocupar(xx - 16, (y1 + y2) / 2 - 18, xx + 3, (y1 + y2) / 2 + 18);
          RT.segmento(xx, y1, xx, y2);
        }
      });
    }
    // punto de momentos: su rótulo y el monigote, reservados antes de los demás rótulos
    let pm = '';
    if (p.tipo === 'M' && !lejos) {
      const ox = X(O.x), oy = Y(O.y);
      const dir = ox <= X(F.x0) + 1 ? 'r' : ox >= X(F.x1) - 1 ? 'l' : 'b';
      RT.ocupar(ox - 26, oy - 46, ox + 26, oy);   // monigote
      const cO = [[ox + 12, oy + 16], [ox - 12, oy + 16], [ox + 16, oy + 4], [ox - 16, oy + 4], [ox, oy + 20]];
      if (p.nudoO == null) pm += `<circle cx="${r2(ox)}" cy="${r2(oy)}" r="3.5" class="sc-o"/>` + RT.poner(cO, 'O', 'mptt');
      else if (!en(p.nudoO)) pm += `<circle cx="${r2(ox)}" cy="${r2(oy)}" r="3.2" class="cr-n"/>` + RT.poner(cO, S.esc(N[p.nudoO].n), 'mptt');
      pm += R.monigote(ox, oy, dir);
    }
    // fuerza en (x, y) de pantalla llegando al nudo (empuja) en la dirección (ux, uy)
    const llega = (P, ux, uy, cls, txt, cola) => {
      const m = Math.hypot(ux, uy) || 1, dx = ux / m, dy = -uy / m, x = X(P.x), y = Y(P.y), L = cola || 38;
      const tx = x - dx * (L + 5), ty = y - dy * (L + 5);
      RT.segmento(tx, ty, x, y);
      rotF.push(() => RT.poner(alrededor(tx, ty, -dx, -dy, 11), aSvg(txt), cls + 't'));
      return S.flecha(tx, ty, x - dx * 5, y - dy * 5, cls, 8.5);
    };
    const rotF = [];   // rótulos de las fuerzas: después de los nombres de los nudos
    // componentes de una fuerza inclinada en P (solo las que entran en la ecuación)
    const partes = [];   // rótulos que se colocan al final, cuando ya están todas las flechas
    const comps = (P, ux0, uy0, comps0, cls, rotulo) => {
      // dirección unitaria (las cargas llegan con sus componentes en kN)
      const m0 = Math.hypot(ux0, uy0) || 1, ux = ux0 / m0, uy = uy0 / m0;
      if (recto(agudo(ux, uy))) return '';
      let o = '';
      const x = X(P.x), y = Y(P.y), L = 34;
      comps0.forEach((c) => {
        const sx = c === 'x' ? Math.sign(ux) : 0, sy = c === 'y' ? -Math.sign(uy) : 0;
        const ln = L * (c === 'x' ? Math.abs(ux) : Math.abs(uy)) + 12;
        o += S.flecha(x + sx * 4, y + sy * 4, x + sx * ln, y + sy * ln, cls + ' sc-comp', 7);
        RT.segmento(x, y, x + sx * ln, y + sy * ln);
        partes.push(() => RT.poner(alrededor(x + sx * ln, y + sy * ln, sx, sy, 16), aSvg(rotulo(c)), `${cls}t sc-compt`));
      });
      return o;
    };
    // rótulo de cada componente: el valor en las cargas; en reacciones y barras, como en la ecuación
    const rotCarga = (f) => (c) => `${htmlF(f.n)}<sub>${c}</sub> = ${S.num(Math.abs(c === 'x' ? f.fx : f.fy))}`;
    const rotFuerza = (nombre, ux, uy) => (c) => `${nombre}${trig(ux, uy, c)}`;
    const compsDe = (f) => p.terminos.filter((t) => t.f === f && t.comp !== 'n').map((t) => t.comp);
    // cargas y reacciones de la parte
    const enEc = (f) => p.terminos.some((t) => t.f === f);
    A.ext.forEach((f) => {
      if (f.tipo === 'F') {
        g += llega(f.P, f.fx, f.fy, 'cr-l', htmlF(f.n));
        if (enEc(f)) g += comps(f.P, f.fx, f.fy, compsDe(f), 'cr-l', rotCarga(f));
      } else {
        g += llega(f.P, f.ux, f.uy, 'cr-k', htmlR(f.n));
        if (enEc(f)) g += comps(f.P, f.ux, f.uy, compsDe(f), 'cr-k', rotFuerza(htmlR(f.n), f.ux, f.uy));
      }
    });
    // barras ya calculadas que entran en la ecuación: su componente
    p.terminos.filter((t) => t.f.tipo === 'U' && !p.comprobar).forEach(({ f }) => { g += comps(f.P, f.ux, f.uy, compsDe(f), 'nd-u', rotFuerza(htmlN(f.n), f.ux, f.uy)); });
    // esfuerzos de las barras cortadas: saliendo de la parte por el corte (tracción supuesta)
    A.U.forEach((u) => {
      const act = u === p.u;
      const mx = X((u.P.x + u.Q.x) / 2), my = Y((u.P.y + u.Q.y) / 2), L = act ? 40 : 32;
      const ex = mx + u.ux * L, ey = my - u.uy * L;
      g += S.flecha(mx + u.ux * 4, my - u.uy * 4, ex, ey, 'nd-u' + (act ? ' sc-act' : ''), 9);
      RT.segmento(mx, my, ex, ey);
      rotF.push(() => { const t = aSvg(htmlN(u.n)); return RT.poner(junto(mx, my, ex, ey, t), t, 'nd-ut' + (act ? ' sc-actt' : '')); });
    });
    // la incógnita del paso: aplicada en su extremo dentro de la parte, por componentes, y su ángulo
    if (p.u && !recto(agudo(p.u.ux, p.u.uy)) && p.ti[0].comp !== 'n') {
      const P = p.u.P, x = X(P.x), y = Y(P.y), th = agudo(p.u.ux, p.u.uy);
      g += comps(P, p.u.ux, p.u.uy, p.ti.map((t) => t.comp), 'nd-u', (c) => `${htmlN(p.u.n)}${c === 'x' ? _t('·cos θ') : _t('·sen θ')}`);
      const a0 = p.u.ux >= 0 ? 0 : 180, ph = a0 + ((p.u.ux >= 0) === (p.u.uy >= 0) ? th : -th), rr = 22;
      const m = (a0 + ph) / 2;
      g += S.arco(x, y, rr, a0, ph, 'nd-arc');
      partes.unshift(() => RT.poner(enArco(x, y, rr, m), `θ = ${grados(th)}`, 'nd-arct'));
      g += `<line x1="${r2(x - 4)}" y1="${r2(y)}" x2="${r2(x + (p.u.ux >= 0 ? 1 : -1) * (rr + 8))}" y2="${r2(y)}" class="sc-ref"/>`;
    }
    // nombres de los nudos de la parte: junto al nudo, donde no haya flechas
    N.forEach((q, k) => {
      if (!en(k)) return;
      const x = X(q.x), y = Y(q.y);
      g += RT.poner([[x - 10, y - 7], [x + 10, y - 7], [x - 10, y + 15], [x + 10, y + 15], [x - 15, y + 4], [x + 15, y + 4], [x, y - 10], [x, y + 18]], S.esc(q.n), 'cr-nt', 11.5);
    });
    rotF.forEach((f) => { g += f(); });
    partes.forEach((f) => { g += f(); });
    // punto de momentos: monigote (y «O» si no es un nudo)
    if (p.tipo === 'M') {
      if (!lejos) {
        g += pm;
      } else {
        g += _t('<text x="{0}" y="18" text-anchor="middle" class="sc-lejos">O ({1}; {2}) queda fuera del dibujo, en la dirección de las flechas</text>', r2(F.W / 2), S.num(O.x), S.num(O.y));
      }
    } else {
      // proyección: eje de la ecuación
      const n = p.n, x0 = 24 + Math.max(0, -n.x) * 42, y0 = 18 + Math.max(0, n.y) * 42;
      g += S.flecha(x0, y0, x0 + n.x * 42, y0 - n.y * 42, 'nd-ax', 7) + `<text x="${r2(x0 + n.x * 50 + 4)}" y="${r2(y0 - n.y * 50 + 4)}" class="nd-axt">${p.eje.toUpperCase()}</text>`;
    }
    return `<svg viewBox="0 0 ${F.W} ${F.H}" class="croquis sc-sk" role="img" aria-label="${p.u ? _t('Esquema de la ecuación de {0}', S.esc(p.u.n)) : _t('Esquema de la ecuación')}">${g}</svg>`;
  }

  // Esquema del resultado: la parte con los esfuerzos de las barras cortadas en su sentido real,
  // con su valor, y la doble marca de las nulas.
  function resultadoSVG(e, A) {
    const T = A.T, N = T.nodes, F = marco(N, 520, { arr: 74, aba: 84, kmax: 60, alto: 250 });
    const { X, Y } = F;
    const en = (k) => A.ladoDe(k) === A.lado;
    let g = '';
    const RT = rotulador(F.W, F.H);
    N.forEach((q) => RT.ocupar(X(q.x) - 5, Y(q.y) - 5, X(q.x) + 5, Y(q.y) + 5));
    T.G.forEach((b) => {
      const u = A.U.find((x) => x.i === b.i), Pa = N[b.a], Pb = N[b.b];
      if (u) {
        const mx = (u.P.x + u.Q.x) / 2, my = (u.P.y + u.Q.y) / 2;
        g += `<line x1="${r2(X(u.P.x))}" y1="${r2(Y(u.P.y))}" x2="${r2(X(mx))}" y2="${r2(Y(my))}" class="cr-b sc-cb"/><line x1="${r2(X(mx))}" y1="${r2(Y(my))}" x2="${r2(X(u.Q.x))}" y2="${r2(Y(u.Q.y))}" class="cr-bd"/>`;
      } else g += `<line x1="${r2(X(Pa.x))}" y1="${r2(Y(Pa.y))}" x2="${r2(X(Pb.x))}" y2="${r2(Y(Pb.y))}" class="${en(b.a) && en(b.b) ? 'cr-b' : 'cr-bd'}"/>`;
    });
    N.forEach((q, k) => { if (en(k)) g += `<circle cx="${r2(X(q.x))}" cy="${r2(Y(q.y))}" r="3.2" class="cr-n"/>` + RT.poner([[X(q.x) - 10, Y(q.y) - 7], [X(q.x) + 10, Y(q.y) - 7], [X(q.x) - 10, Y(q.y) + 15], [X(q.x) + 10, Y(q.y) + 15]], S.esc(q.n), 'cr-nt'); });
    A.U.forEach((u) => {
      const v = A.val.get(u.i), mx = X((u.P.x + u.Q.x) / 2), my = Y((u.P.y + u.Q.y) / 2);
      if (v === 0) {
        const tx = u.ux, ty = -u.uy, nx = -ty, ny = tx, h = 7;
        [-4, 4].forEach((d) => {
          const qx = mx + tx * (d + 10), qy = my + ty * (d + 10);
          g += `<line x1="${r2(qx - nx * h - tx * h * 0.55)}" y1="${r2(qy - ny * h - ty * h * 0.55)}" x2="${r2(qx + nx * h + tx * h * 0.55)}" y2="${r2(qy + ny * h + ty * h * 0.55)}" class="nula-marca"/>`;
        });
        g += RT.poner(alrededor(mx + u.ux * 22, my - u.uy * 22, u.ux, -u.uy, 13), `${aSvg(htmlN(u.n))} = 0`, 'nd-ct');
        return;
      }
      // tracción: sale de la parte; compresión: llega a ella
      const s = v > 0 ? 1 : -1, L = 34;
      const a = v > 0 ? [mx + u.ux * 4, my - u.uy * 4, mx + u.ux * L, my - u.uy * L] : [mx + u.ux * L, my - u.uy * L, mx + u.ux * 4, my - u.uy * 4];
      g += S.flecha(a[0], a[1], a[2], a[3], v > 0 ? 'sc-tra' : 'sc-com', 9);
      RT.segmento(a[0], a[1], a[2], a[3]);
      void s;
      g += RT.poner(junto(mx, my, mx + u.ux * L, my - u.uy * L, `${htmlN(u.n)} = ${S.num(Math.abs(v))}`), `${aSvg(htmlN(u.n))} = ${S.num(Math.abs(v))}`, v > 0 ? 'sc-trat' : 'sc-comt');
    });
    A.ext.forEach((f) => {
      const m = Math.hypot(f.fx, f.fy);
      if (m < 1e-12) return;
      const ux = f.fx / m, uy = f.fy / m, x = X(f.P.x), y = Y(f.P.y), cls = f.tipo === 'F' ? 'cr-l' : 'cr-k';
      RT.segmento(x - ux * 43, y + uy * 43, x, y);
      g += S.flecha(x - ux * 43, y + uy * 43, x - ux * 5, y + uy * 5, cls, 8.5) + RT.poner(alrededor(x - ux * 43, y + uy * 43, -ux, uy, 12), `${aSvg(f.tipo === 'F' ? htmlF(f.n) : htmlR(f.n))} = ${S.num(m)}`, cls + 't');
    });
    return `<svg viewBox="0 0 ${F.W} ${F.H}" class="croquis sc-sk" role="img" aria-label="${_t('Resultado del corte: esfuerzos en su sentido real')}">${g}</svg>`;
  }

  // ---------------------------------------------------------------------
  // Texto de una ecuación. sust: escribe las reacciones con su valor.
  function cuerpo(p, sust) {
    const ts = [];
    p.terminos.forEach((t) => {
      const f = t.f;
      const brazo = p.tipo === 'M' ? `·${S.num(Math.abs(t.d))}` : '';
      if (f.tipo === 'F') {
        ts.push({ sg: Math.sign(t.m), t: `${S.num(magnitud(f, t.comp))}${brazo}` });
      } else {
        ts.push({ sg: Math.sign(t.coef), t: `${sust ? valR(f.v) : f.tipo === 'U' ? htmlN(f.n) : htmlR(f.n)}${trig(f.ux, f.uy, t.comp)}${brazo}` });
      }
    });
    p.ti.forEach((t) => {
      const brazo = p.tipo === 'M' ? `·${S.num(Math.abs(t.d))}` : '';
      ts.push({ sg: Math.sign(t.coef), t: `${htmlN(p.u.n)}${trig(p.u.ux, p.u.uy, t.comp)}${brazo}` });
    });
    return ts.map((x, i) => (i === 0 ? (x.sg < 0 ? '−' : '') : (x.sg < 0 ? ' − ' : ' + ')) + x.t).join('') || '0';
  }

  // Decimales del coeficiente de la incógnita: los justos (de 2 a 4) para que el cociente de los
  // números escritos coincida, a dos decimales, con el resultado (calculado sin redondear).
  // Devuelve { dn, dc }: decimales del numerador y del coeficiente.
  function decimales(p) {
    for (let k = 4; k <= 8; k += 1) {
      for (let dn = 2; dn <= 4; dn += 1) {
        const dc = k - dn;
        if (dc < 2 || dc > 4) continue;
        const a = Number((-p.suma).toFixed(dn)), c = Number(p.c.toFixed(dc));
        if (c !== 0 && S.num(a / c) === S.num(p.vx)) return { dn, dc };
      }
    }
    return { dn: 4, dc: 4 };
  }

  function nombreO(A, p) { return p.nudoO != null ? A.T.nodes[p.nudoO].n : 'O'; }

  // Recta de una barra, con su ángulo: «x = 2,00», «y = 3,00» o «y = 3,00 + tg 26,57°·(x − 2,00)».
  function recta(o) {
    if (Math.abs(o.ux) < 1e-9) return `x = ${S.num(o.P.x)}`;
    if (Math.abs(o.uy) < 1e-9) return `y = ${S.num(o.P.y)}`;
    const mas = o.uy / o.ux > 0, x0 = Math.abs(o.P.x) < 1e-9 ? 'x' : `(x ${o.P.x < 0 ? '+' : '−'} ${S.num(Math.abs(o.P.x))})`;
    const y0 = Math.abs(o.P.y) < 1e-9 ? (mas ? '' : '−') : `${S.num(o.P.y)} ${mas ? '+' : '−'} `;
    return `y = ${y0}${_t('tg')} ${grados(agudo(o.ux, o.uy))}·${x0}`;
  }

  // Frases que justifican los brazos perpendiculares directos (nada si no hay ninguno).
  function brazosDirectos(A, p) {
    const Bz = raiz.EA.Brazos || require('../didactica/brazos.js');
    const nudo = (P) => A.T.nodes.find((q) => Math.hypot(q.x - P.x, q.y - P.y) < 1e-6).n;
    const l = p.terminos.map((t) => [t, t.f.tipo === 'F' ? htmlF(t.f.n) : t.f.tipo === 'U' ? htmlN(t.f.n) : htmlR(t.f.n)])
      .concat(p.ti.map((t) => [t, p.u && htmlN(p.u.n)])).filter(([t]) => t.comp === 'n')
      .map(([t, f]) => Bz.explica(t, f, p.O, S.esc(nombreO(A, p)), S.esc(nudo(t.P)), S.num));
    return l.length ? `<p class="eqn brdir">${l.join(' ')}</p>` : '';
  }

  // Un paso por incógnita.
  function pasos(e, A, R) {
    let h = '';
    A.pasos.forEach((p, q) => {
      const u = p.u, otras = p.otras.map((o) => htmlN(o.n));
      let t;
      if (p.tipo === 'M') {
        const on = nombreO(A, p);
        const donde = p.nudoO != null ? _t('el nudo {0}', S.esc(on)) : _t('el punto O ({0}; {1})', S.num(p.O.x), S.num(p.O.y));
        t = _t('<h4>{0}. {1}: momentos respecto a {2}</h4>', q + 1, htmlN(u.n), S.esc(on));
        t += _t('<p class="eqn">Las rectas de {0} se cortan en {1}: sus momentos son nulos y solo queda {2}. {3} se supone a tracción y se aplica en {4}, sobre su recta de acción. Antihorario positivo.</p>', lista(otras), donde, htmlN(u.n), htmlN(u.n), S.esc(A.T.nodes[u.k].n));
        // O no es un nudo: se dice cómo situarlo, con las rectas de las dos barras
        if (p.nudoO == null) t += _t('<p class="eqn">Para situar O se cortan las dos rectas: {0}: {1}; {2}: {3}. Los brazos se miden desde O, en horizontal y en vertical.</p>', S.esc(p.otras[0].n), recta(p.otras[0]), S.esc(p.otras[1].n), recta(p.otras[1]));
        t += brazosDirectos(A, p);
        t += `<div class="eq"><span class="eql">ΣM<sub>${S.esc(on)}</sub> = 0:</span> <span class="rv">${cuerpo(p, false)} = 0</span></div>`;
      } else {
        const ax = p.eje;
        const dirTxt = ax === 'y' ? 'vertical' : 'horizontal';
        t = `<h4>${q + 1}. ${htmlN(u.n)}: ${_t('proyección {0}', dirTxt)}</h4>`;
        if (p.conocidas) t += _t('<p class="eqn">{0} son paralelas: sus rectas no se cortan y no hay punto de momentos que elimine las dos. Como ya se conocen, basta una ecuación de proyección, {1}, en la que solo queda {2}.</p>', lista(otras), lhsP(p), htmlN(u.n));
        else t += _t('<p class="eqn">{0} son paralelas{1}: al proyectar las fuerzas en la dirección {2} no aparecen y solo queda {3}.</p>', lista(otras), ax === 'y' ? ' y horizontales' : ' y verticales', dirTxt, htmlN(u.n));
        t += `<div class="eq"><span class="eql">${lhsP(p)} = 0:</span> <span class="rv">${cuerpo(p, false)} = 0</span></div>`;
      }
      if (p.terminos.some((x) => x.f.tipo !== 'F')) t += `<div class="eq"><span class="eql" style="visibility:hidden" aria-hidden="true">ΣM = 0:</span> <span class="rv">${cuerpo(p, true)} = 0</span></div>`;
      // se agrupan los términos (sin saltos: conocidos + coeficiente·N = 0) y se despeja; el
      // coeficiente lleva los decimales necesarios para que la división dé el resultado mostrado
      const { dn, dc } = decimales(p);
      const cN = `${S.num(Math.abs(p.c), dc)}·${htmlN(u.n)}`;
      const conoc = Math.abs(p.suma) < 0.5 * Math.pow(10, -dn) ? '' : S.num(p.suma, dn);
      const op = conoc ? `${conoc} ${p.c < 0 ? '−' : '+'} ${cN}` : `${p.c < 0 ? '−' : ''}${cN}`;
      t += `<div class="eq"><span class="eql">${_t('Operando:')}</span> <span class="rv">${op} = 0</span></div>`;
      t += `<div class="eq"><span class="eql">${_t('Despeje:')}</span> <span class="rv">${htmlN(u.n)} = ${S.num(-p.suma, dn)} / ${p.c < 0 ? `(${S.num(p.c, dc)})` : S.num(p.c, dc)}</span></div>`;
      t += `<div class="eq res"><span class="eql">${htmlN(u.n)} =</span> <span class="rv">${S.num(p.v)} kN <span class="nd-tr">(${trabajo(p.v)})</span></span></div>`;
      h += `<div class="paso conesq sc-paso" id="sc-paso-${q}"><div class="pasot">${t}</div><figure class="pasof">${pasoSVG(e, A, p, R)}</figure></div>`;
    });
    return h;
  }

  // Bloque completo del método de las secciones.
  // op: { sel: [índices], aviso, ambos, Tn (método de los nudos, para el contraste),
  //       sinCorte (la estructura no admite ningún corte válido de tres barras) }
  function html(e, r, A, R, op) {
    const T = A.T, sel = op.sel;
    let h = _t('<div class="box scplan"><h3>Método de las secciones</h3>');
    h += _t('<p class="eqn">Se corta la estructura por tres barras, de modo que quede separada en dos lados. Las barras cortadas se sustituyen por sus esfuerzos axiles, supuestos a <b>tracción</b> (salen del lado, en verde y a trazos; un resultado negativo indica <b>compresión</b>: la fuerza actúa en sentido contrario al supuesto), y se plantea el equilibrio de uno de los lados: cada esfuerzo, con una ecuación en la que no aparezcan los otros dos. Los cálculos se hacen con todos los decimales; los valores escritos se redondean.</p>');
    h += _t('<p class="eqn sc-alcance"><b>Alcance del método y de esta aplicación.</b> En general, el método de las secciones admite cualquier corte que separe la estructura en dos lados, siempre que en el lado elegido queden como máximo tres esfuerzos desconocidos y las tres ecuaciones de equilibrio de ese lado sean independientes: por ejemplo, un corte por dos barras, o por más de tres si ya se conocen los esfuerzos de las demás. <b>Esta aplicación solo resuelve cortes de exactamente tres barras</b> que separen la estructura en dos lados, sin que las tres sean paralelas ni concurran en un punto.</p>');
    if (op.sinCorte) h += _t('<p class="msg wa sc-sincorte">Esta estructura no admite ningún corte válido de tres barras, así que el procedimiento de la aplicación no se puede aplicar. Resuélvela con el método de los nudos.</p>');
    h += `<div class="scsel"><figure class="scfig">${seleccionSVG(e, T, sel, A.ok ? A : null)}</figure><div class="scctl">`;
    h += _t('<p class="eqn"><b>Pulsa en el esquema las tres barras del corte</b> (pulsa otra vez una barra para quitarla).{0}{1}</p>', sel.length ? _t(' Barras del corte: {0}.', sel.map((i, q) => `${q + 1}. ${S.esc(T.G[i].name)}`).join(', ')) : '', sel.length < 3 ? ` Falta${3 - sel.length > 1 ? 'n' : ''} ${3 - sel.length}.` : '');
    if (op.aviso) h += `<p class="msg wa sc-aviso">${S.esc(op.aviso)}</p>`;
    if (sel.length === 3 && !A.ok) h += `<p class="msg err sc-motivo">${S.esc(A.motivo)}</p>`;
    if (A.ok) {
      h += _t('<div class="scparte"><span class="t">Lado considerado:</span><div class="seg" role="group" aria-label="Lado considerado">') + A.partes.map((pt, s) =>
        `<button type="button" data-parte="${S.esc(T.nodes[pt[0]].id)}" aria-pressed="${s === A.lado}">Nudos ${pt.map((k) => S.esc(T.nodes[k].n)).join(', ')}${s === A.propuesta ? _t(' <span class="sc-prop">(más sencilla)</span>') : ''}</button>`).join('') + '</div></div>';
      h += A.sinApoyos
        ? _t('<p class="eqn">Este lado no tiene apoyos: <b>no hace falta conocer las reacciones</b> para resolver el corte.</p>')
        : _t('<p class="eqn">Este lado tiene apoyos: entran sus reacciones, {0}, calculadas en el apartado 2 (en violeta, en su sentido supuesto y con su signo).</p>', lista(A.reac.map((x) => htmlR(x.name))));
    }
    if (sel.length) h += _t('<button type="button" class="btn" id="scnuevo">Nuevo corte</button>');
    h += '</div></div></div>';
    if (!A.ok) return h;
    // pasos
    h += _t('<div class="box scpasos"><div class="eqcab"><h3>Corte por {0}</h3>{1}</div>', lista(A.U.map((u) => S.esc(u.n))), R.CONV);
    const cargas = A.ext.filter((f) => f.tipo === 'F' && Math.abs(f.fx) > 1e-12 && Math.abs(f.fy) > 1e-12);
    if (cargas.length) h += _t('<p class="eqn">Componentes de las cargas inclinadas del lado (x →, y ↑): ') + cargas.map((f) => `${htmlF(f.n)}: F<sub>x</sub> = ${S.num(f.fx)}, F<sub>y</sub> = ${S.num(f.fy)} kN`).join(' · ') + '.</p>';
    if (A.sensible) h += _t('<p class="msg wa sc-sensible">Corte muy sensible: las tres barras cortadas casi concurren en un punto (o dos son casi paralelas y la estructura está cerca de poder moverse). Los esfuerzos son correctos para estas coordenadas, pero pequeños cambios de geometría los alteran mucho.</p>');
    h += pasos(e, A, R);
    // comprobación con las dos ecuaciones que no se han usado
    // fuerzas de la parte y su componente escrita: «6,00» (carga) o «(−3,20)·cos 36,87°» (reacción o barra)
    const fuerzas = A.ext.concat(A.U.map((u) => ({ tipo: 'U', u, n: u.n, P: u.P, ux: u.ux, uy: u.uy, v: A.val.get(u.i) })));
    const compTxt = (f, c) => (f.tipo === 'F' ? S.num(magnitud(f, c)) : `${valR(f.v)}${trig(f.ux, f.uy, c)}`);
    const unir = (ts) => ts.map((x, i) => (i === 0 ? (x.sg < 0 && !/^0[,.]00/.test(x.t) ? '−' : '') : (x.sg < 0 ? ' − ' : ' + ')) + x.t).join('') || '0';
    const sumaTxt = (eje) => {
      const de = (f) => (f.tipo === 'F' ? (eje === 'x' ? f.fx : f.fy) : (eje === 'x' ? f.ux : f.uy));
      return unir(fuerzas.filter((f) => Math.abs(de(f)) > 1e-12).map((f) => ({ sg: Math.sign(de(f)), t: compTxt(f, eje) })));
    };
    const ok = A.comprobacion.ok;
    h += `<div class="paso conesq"><div class="pasot">` + _t('<h4>Comprobación</h4><p class="eqn">Con los tres esfuerzos obtenidos (con su signo) se cumplen las dos ecuaciones de proyección y la de momentos respecto a otro nudo del lado (antihorario positivo).</p>');
    h += `<div class="eq"><span class="eql">ΣF<sub>x</sub> =</span> <span class="rv">${sumaTxt('x')} = ${S.num(A.comprobacion.sx)} <span class="${ok ? 'okc' : 'malc'}">${ok ? '✓' : '✗'}</span></span></div>`;
    h += `<div class="eq"><span class="eql">ΣF<sub>y</sub> =</span> <span class="rv">${sumaTxt('y')} = ${S.num(A.comprobacion.sy)} <span class="${ok ? 'okc' : 'malc'}">${ok ? '✓' : '✗'}</span></span></div>`;
    // y el equilibrio de momentos respecto a otro nudo de la parte (momento de cada fuerza)
    const KM = A.T.nodes[A.comprobacion.nudoM];
    const tM = [];
    // con los mismos brazos que en los pasos (y en el esquema, las mismas cotas)
    fuerzas.forEach((f) => {
      const [fx, fy] = f.tipo === 'F' ? [f.fx, f.fy] : [f.ux, f.uy];
      (raiz.EA.Brazos || require('../didactica/brazos.js')).terminos(A.tramos, KM, f.P, fx, fy).forEach((t) => tM.push(Object.assign({ f }, t)));
    });
    const mTxt = unir(tM.map((t) => ({ sg: Math.sign(t.m), t: `${compTxt(t.f, t.comp)}·${S.num(Math.abs(t.d))}` })));
    const pM = { tipo: 'M', comprobar: true, u: null, O: { x: KM.x, y: KM.y }, nudoO: A.comprobacion.nudoM, otras: [], terminos: tM, ti: [] };
    h += brazosDirectos(A, pM);
    h += `<div class="eq"><span class="eql">ΣM<sub>${S.esc(KM.n)}</sub> =</span> <span class="rv">${mTxt} = ${S.num(A.comprobacion.sm)} <span class="${ok ? 'okc' : 'malc'}">${ok ? '✓' : '✗'}</span></span></div></div><figure class="pasof">${pasoSVG(e, A, pM, R)}</figure></div>`;
    // resultado y contraste
    let c = _t('<p class="eqn"><b>Contraste</b> (no interviene en la resolución): <span class="rv">{0}', A.okMotor ? _t('los tres esfuerzos coinciden con el cálculo global de la estructura ✓') : _t('no coinciden con el cálculo global de la estructura ✗'));
    if (op.ambos && op.Tn) {
      const okN = A.U.every((u) => op.Tn.J.N[u.i] !== null && Math.abs(op.Tn.J.N[u.i] - A.valx.get(u.i)) <= 1e-8 * Math.max(1, Math.abs(A.valx.get(u.i))));
      c += okN ? _t(' y con el método de los nudos ✓') : _t('; no coinciden con el método de los nudos ✗');
    }
    c += '.</span></p>';
    h += _t('<div class="paso conesq"><div class="pasot"><h4>Resultado del corte</h4>{0}{1}</div><figure class="pasof rvd">{2}</figure></div>', A.U.map((u) => `<div class="eq res"><span class="eql">${htmlN(u.n)} =</span> <span class="rv">${S.num(A.val.get(u.i))} kN <span class="nd-tr">(${trabajo(A.val.get(u.i))})</span></span></div>`).join(''), c, resultadoSVG(e, A));
    h += '</div>';
    return h;
  }

  const SeccionesG = { seleccionSVG, pasoSVG, resultadoSVG, html, cuerpo };

  raiz.EA = raiz.EA || {};
  raiz.EA.SeccionesG = SeccionesG;
  if (typeof module !== 'undefined') module.exports = SeccionesG;
})(typeof window !== 'undefined' ? window : globalThis);
