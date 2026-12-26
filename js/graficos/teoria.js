/* =====================================================================
   Estructuras articuladas planas · La teoría en una página
   Ocho bloques de consulta rápida con sus croquis. Los croquis son
   ilustraciones fijas: no leen ni cambian el modelo del editor y no
   muestran resultados del ejercicio activo. En pantallas amplias, los
   bloques 1 a 4 van en la columna izquierda y 5 a 8 en la derecha; en
   pantallas estrechas, una columna en orden del 1 al 8 (css/estilos.css).
   Los datos numéricos de los croquis (polígono de fuerzas y recuentos de
   estabilidad) se exportan para comprobarlos en pruebas/teoria.test.js.
   ===================================================================== */
(function (raiz) {
  'use strict';
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));

  const S = raiz.EA && raiz.EA.Svg ? raiz.EA.Svg : require('./svg.js');
  const r2 = S.r2;
  const fl = (x1, y1, x2, y2, cls) => S.flecha(x1, y1, x2, y2, cls, 9);
  const sub = (t) => String(t).replace(/_\{?([^}\s]+)\}?/g, '<tspan baseline-shift="sub" font-size="75%">$1</tspan>');
  const tx = (x, y, t, cls, ancla) => S.texto(x, y, sub(t), cls, ancla);
  const ln = (x1, y1, x2, y2, cls) => `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" class="${cls}"/>`;
  const nd = (x, y, r) => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r || 4}" class="tn"/>`;
  const art = (x, y) => `<circle cx="${r2(x)}" cy="${r2(y)}" r="5.5" class="tart"/>`;
  const svg = (w, h, aria, cuerpo, cls) =>
    `<svg class="croquis th-fig${cls ? ' ' + cls : ''}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${S.esc(aria)}">${cuerpo}</svg>`;
  const marcaNula = (x1, y1, x2, y2) => {
    const L = Math.hypot(x2 - x1, y2 - y1), t = [(x2 - x1) / L, (y2 - y1) / L], n = [-t[1], t[0]];
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, h = 7;
    return [-4, 4].map((d) => {
      const cx = mx + t[0] * d, cy = my + t[1] * d;
      return ln(cx - n[0] * h - t[0] * h * 0.55, cy - n[1] * h - t[1] * h * 0.55, cx + n[0] * h + t[0] * h * 0.55, cy + n[1] * h + t[1] * h * 0.55, 'nula-marca');
    }).join('');
  };

  /* ---------- datos comprobables ---------- */

  // Nudo del bloque 5: carga F = 10 kN hacia abajo, barra 1 hacia abajo a la izquierda (30° con
  // la horizontal) y barra 2 hacia abajo a la derecha (60°). Ejes x →, y ↑. Se suponen tracciones
  // (fuerza saliendo del nudo, según el vector unitario de la barra) y se resuelven ΣFx = ΣFy = 0.
  const rad = Math.PI / 180;
  const NUDO = (() => {
    const F = { x: 0, y: -10 };
    const u1 = { x: -Math.cos(30 * rad), y: -Math.sin(30 * rad) };
    const u2 = { x: Math.cos(60 * rad), y: -Math.sin(60 * rad) };
    const det = u1.x * u2.y - u1.y * u2.x;
    const N1 = (-F.x * u2.y + F.y * u2.x) / det;
    const N2 = (-u1.x * F.y + u1.y * F.x) / det;
    const f1 = { x: N1 * u1.x, y: N1 * u1.y }, f2 = { x: N2 * u2.x, y: N2 * u2.y };
    return { F, u1, u2, N1, N2, f1, f2, cierre: { x: F.x + f1.x + f2.x, y: F.y + f1.y + f2.y } };
  })();

  // Recuentos del bloque 3 (b barras, r reacciones, n nudos).
  const CASOS = [
    { id: 'iso', b: 5, r: 3, n: 4 },
    { id: 'hiper', b: 8, r: 3, n: 5 },
    { id: 'meca', b: 4, r: 3, n: 4 },
    { id: 'inestable', b: 3, r: 3, n: 3 }
  ];
  const signo = (c) => (c.b + c.r === 2 * c.n ? '=' : (c.b + c.r > 2 * c.n ? '>' : '<'));

  /* ---------- croquis ---------- */

  // 1. Barra aislada de una cercha pequeña.
  function fig1() {
    const A = [40, 130], B = [200, 130], C = [120, 60];
    let g = S.apoyoFijo(A[0], A[1], 90, 0.8) + S.apoyoMovil(B[0], B[1], 90, 0.8);
    g += ln(A[0], A[1], B[0], B[1], 'tb') + ln(A[0], A[1], C[0], C[1], 'tb') + ln(B[0], B[1], C[0], C[1], 'tb tsel');
    g += nd(A[0], A[1]) + nd(B[0], B[1]) + nd(C[0], C[1]);
    g += fl(C[0], 14, C[0], C[1] - 7, 'cr-l') + tx(C[0] + 8, 26, 'F', 'cr-lt');
    // copia de la barra BC, aislada
    const d = 180, P = [B[0] + d, B[1]], Q = [C[0] + d, C[1]];
    const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), u = [(Q[0] - P[0]) / L, (Q[1] - P[1]) / L];
    g += ln(P[0], P[1], Q[0], Q[1], 'tb tsel') + nd(P[0], P[1]) + nd(Q[0], Q[1]);
    g += fl(Q[0] + 7 * u[0], Q[1] + 7 * u[1], Q[0] + 44 * u[0], Q[1] + 44 * u[1], 'sc-tra');
    g += fl(P[0] - 7 * u[0], P[1] - 7 * u[1], P[0] - 44 * u[0], P[1] - 44 * u[1], 'sc-tra');
    g += tx(Q[0] + 44 * u[0] - 6, Q[1] + 44 * u[1] - 4, 'N', 'sc-trat', 'end');
    g += tx(P[0] - 44 * u[0] + 7, P[1] - 44 * u[1] + 2, 'N', 'sc-trat');
    g += tx(120, 172, _t('cercha'), 'tm', 'middle') + tx(330, 172, _t('barra aislada'), 'tm', 'middle');
    return svg(440, 180, _t('Cercha triangular con una barra destacada y, al lado, esa barra aislada con dos fuerzas N iguales y opuestas en la dirección de su eje.'), g);
  }

  // 2. Barra aislada y nudo aislado, en tracción y en compresión.
  function fig2() {
    let g = '';
    const fila = (y, tra) => {
      const cls = tra ? 'sc-tra' : 'sc-com', ct = tra ? 'sc-trat' : 'sc-comt';
      let o = tx(10, y - 30, tra ? _t('Tracción (N > 0)') : _t('Compresión (N < 0)'), ct);
      o += ln(70, y, 210, y, 'tb') + nd(70, y) + nd(210, y);
      if (tra) o += fl(64, y, 26, y, cls) + fl(216, y, 254, y, cls);
      else o += fl(22, y, 63, y, cls) + fl(258, y, 217, y, cls);
      o += tx(tra ? 30 : 40, y - 8, 'N', ct, 'middle') + tx(tra ? 250 : 240, y - 8, 'N', ct, 'middle');
      o += tx(140, y + 26, _t('sobre la barra'), 'tm', 'middle');
      // nudo del extremo derecho, aislado, con el trozo de barra que llega a él
      o += ln(300, y, 364, y, 'tstub') + nd(370, y, 6);
      if (tra) o += fl(362, y, 318, y, cls); else o += fl(318, y, 363, y, cls);
      o += tx(340, y - 8, 'N', ct, 'middle');
      o += tx(355, y + 26, _t('sobre el nudo'), 'tm', 'middle');
      return o;
    };
    g += fila(58, true) + ln(10, 104, 430, 104, 'tsep') + fila(160, false);
    return svg(440, 196, _t('Barra aislada y nudo de su extremo derecho aislado. En tracción las fuerzas sobre la barra van hacia fuera y la barra tira del nudo; en compresión van hacia dentro y la barra empuja el nudo.'), g);
  }

  // 3. Cuatro casos de estabilidad.
  function fig3(caso) {
    let g = '';
    const A = [55, 122], B = [145, 122], C = [145, 32], D = [55, 32];
    if (caso !== 'inestable') {
      g += S.apoyoFijo(A[0], A[1], 90, 0.75) + S.apoyoMovil(B[0], B[1], 90, 0.75);
      if (caso === 'meca') {
        const s = 20;
        g += ln(A[0], A[1], D[0] + s, D[1], 'taux') + ln(D[0] + s, D[1], C[0] + s, C[1], 'taux') + ln(C[0] + s, C[1], B[0], B[1], 'taux');
      }
      g += ln(A[0], A[1], B[0], B[1], 'tb') + ln(B[0], B[1], C[0], C[1], 'tb') + ln(C[0], C[1], D[0], D[1], 'tb') + ln(D[0], D[1], A[0], A[1], 'tb');
      if (caso === 'iso') g += ln(A[0], A[1], C[0], C[1], 'tb');
      if (caso === 'hiper') {
        const E = [100, 77];
        g += ln(A[0], A[1], E[0], E[1], 'tb') + ln(E[0], E[1], C[0], C[1], 'tb') + ln(B[0], B[1], E[0], E[1], 'tb') + ln(E[0], E[1], D[0], D[1], 'tb');
        g += nd(E[0], E[1]) + tx(E[0] + 11, E[1] + 5, 'E', 'cr-nt');
      }
      g += nd(A[0], A[1]) + nd(B[0], B[1]) + nd(C[0], C[1]) + nd(D[0], D[1]);
      g += tx(A[0] - 9, A[1] - 4, 'A', 'cr-nt', 'end') + tx(B[0] + 9, B[1] - 4, 'B', 'cr-nt') +
        (caso === 'meca' ? tx(C[0] - 9, C[1] + 18, 'C', 'cr-nt', 'end') : tx(C[0] + 9, C[1] + 4, 'C', 'cr-nt')) + tx(D[0] - 9, D[1] + 4, 'D', 'cr-nt', 'end');
      if (caso === 'meca') g += fl(C[0] + 4, C[1] - 14, C[0] + 30, C[1] - 14, 'tw');
    } else {
      const P = [45, 122], Q = [155, 122], R = [100, 62];
      g += S.apoyoMovil(P[0], P[1], 90, 0.75) + S.apoyoMovil(Q[0], Q[1], 90, 0.75) + S.apoyoMovil(R[0], R[1], -90, 0.75);
      g += ln(P[0], P[1], Q[0], Q[1], 'tb') + ln(Q[0], Q[1], R[0], R[1], 'tb') + ln(R[0], R[1], P[0], P[1], 'tb');
      g += nd(P[0], P[1]) + nd(Q[0], Q[1]) + nd(R[0], R[1]);
      g += fl(72, 104, 128, 104, 'tw');
    }
    const aria = {
      iso: _t('Cuadrado ABCD con una diagonal, apoyo fijo en A y apoyo móvil en B: isostática.'),
      hiper: _t('Cuadrado ABCD con las dos diagonales y un nudo E en el cruce, apoyo fijo en A y móvil en B: hiperestática.'),
      meca: _t('Cuadrado ABCD sin diagonales, apoyo fijo en A y móvil en B; a trazos, la forma desplazada del mecanismo.'),
      inestable: _t('Triángulo con tres apoyos móviles de reacción vertical; una flecha horizontal indica que puede desplazarse.')
    }[caso];
    return svg(200, 160, aria, g, 'th-mini');
  }

  // 4a. Apoyos y las reacciones que los sustituyen.
  function fig4a() {
    let g = '';
    const cols = [[73, _t('Fijo'), 90, 'fijo'], [220, _t('Móvil'), 90, 'movil'], [367, _t('Móvil inclinado'), 60, 'movil']];
    cols.forEach(([cx, tit, alfa, tipo]) => {
      g += tx(cx, 16, tit, 'tt', 'middle');
      const y1 = 44, y2 = 140;
      g += ln(cx, y1, cx + 44, y1, 'tb') + (tipo === 'fijo' ? S.apoyoFijo(cx, y1, alfa, 0.8) : S.apoyoMovil(cx, y1, alfa, 0.8)) + nd(cx, y1);
      g += ln(cx, y2, cx + 44, y2, 'tb') + nd(cx, y2);
      if (tipo === 'fijo') {
        g += fl(cx - 46, y2, cx - 7, y2, 'cr-r') + tx(cx - 40, y2 - 8, 'R_x', 'cr-rt');
        g += fl(cx, y2 + 44, cx, y2 + 7, 'cr-r') + tx(cx + 8, y2 + 40, 'R_y', 'cr-rt');
      } else if (alfa === 90) {
        g += fl(cx, y2 + 44, cx, y2 + 7, 'cr-r') + tx(cx + 8, y2 + 40, 'R_y', 'cr-rt');
      } else {
        const d = [Math.cos(alfa * rad), -Math.sin(alfa * rad)];
        g += fl(cx - 46 * d[0], y2 - 46 * d[1], cx - 7 * d[0], y2 - 7 * d[1], 'cr-r') + tx(cx - 46 * d[0] - 8, y2 - 46 * d[1] + 2, 'R', 'cr-rt', 'end');
        g += ln(cx - 30, y2 + 30 * Math.tan(30 * rad) + 34, cx + 30, y2 - 30 * Math.tan(30 * rad) + 34, 'taux');
      }
    });
    g += ln(10, 92, 430, 92, 'tsep');
    return svg(440, 196, _t('Arriba, apoyo fijo, apoyo móvil y apoyo móvil sobre un plano inclinado. Abajo, las reacciones que los sustituyen: Rx y Ry en el fijo, Ry en el móvil y una reacción R perpendicular al plano en el inclinado.'), g);
  }

  // 4b. Tres cuerpos unidos por dos articulaciones interiores: conjunto y partes aisladas.
  function fig4b() {
    let g = tx(10, 18, _t('Conjunto'), 'tt');
    // conjunto (escala 20)
    const P = (x, y, ox) => [ox + 20 * x, 100 - 20 * y];
    const a = P(0, 0, 150), b = P(2, 0, 150), c = P(2, 2, 150), m = P(4, 3.2, 150), d = P(6, 2, 150), dg = P(6, 0, 150), e = P(8, 0, 150);
    g += S.apoyoFijo(a[0], a[1], 90, 0.6) + S.apoyoMovil(b[0], b[1], 90, 0.6) + S.apoyoFijo(e[0], e[1], 90, 0.6);
    const barra = (p, q, k) => ln(p[0], p[1], q[0], q[1], 'tb cr-c' + k);
    g += barra(a, b, 0) + barra(b, c, 0) + barra(a, c, 0) + barra(c, d, 1) + barra(d, m, 1) + barra(m, c, 1) + barra(d, dg, 2) + barra(dg, e, 2) + barra(e, d, 2);
    g += [a, b, m, dg, e].map((p) => nd(p[0], p[1], 3.5)).join('') + art(c[0], c[1]) + art(d[0], d[1]);
    g += fl(m[0], 4, m[0], m[1] - 6, 'cr-l') + tx(m[0] + 8, 16, 'F', 'cr-lt');
    g += tx(a[0] - 8, a[1] - 4, 'A', 'cr-nt', 'end') + tx(b[0] + 8, b[1] - 4, 'B', 'cr-nt') + tx(c[0] - 9, c[1] - 6, 'C', 'cr-nt', 'end') +
      tx(d[0] + 9, d[1] - 6, 'D', 'cr-nt') + tx(e[0] + 8, e[1] - 4, 'E', 'cr-nt');
    g += ln(10, 134, 470, 134, 'tsep') + tx(10, 156, _t('Subestructuras aisladas'), 'tt');
    // partes aisladas (escala 30), separadas 76 px en cada articulación
    const Q = (x, y, ox) => [ox + 30 * x, 300 - 30 * y];
    const A = Q(0, 0, 52), B = Q(2, 0, 52), C1 = Q(2, 2, 52);
    const C2 = Q(2, 2, 128), D2 = Q(6, 2, 128), M = Q(4, 3.2, 128);
    const D3 = Q(6, 2, 204), G = Q(6, 0, 204), E = Q(8, 0, 204);
    g += barra(A, B, 0) + barra(B, C1, 0) + barra(A, C1, 0);
    g += barra(C2, D2, 1) + barra(D2, M, 1) + barra(M, C2, 1);
    g += barra(D3, G, 2) + barra(G, E, 2) + barra(E, D3, 2);
    g += [A, B, C1, C2, D2, M, D3, G, E].map((p) => nd(p[0], p[1], 3.5)).join('');
    g += fl(M[0], 160, M[0], M[1] - 6, 'cr-l') + tx(M[0] + 8, 174, 'F', 'cr-lt');
    // fuerzas de enlace: iguales y opuestas en cada pareja
    const en = 'cr-e cr-ek', et = 'th-et';
    g += fl(C1[0] + 30, C1[1], C1[0] + 5, C1[1], en) + tx(C1[0] + 18, C1[1] - 8, 'C_x', et, 'middle');
    g += fl(C1[0], C1[1] - 30, C1[0], C1[1] - 5, en) + tx(C1[0] - 7, C1[1] - 20, 'C_y', et, 'end');
    g += fl(C2[0] - 30, C2[1], C2[0] - 5, C2[1], en) + tx(C2[0] - 18, C2[1] - 8, 'C_x', et, 'middle');
    g += fl(C2[0], C2[1] + 30, C2[0], C2[1] + 5, en) + tx(C2[0] + 7, C2[1] + 26, 'C_y', et);
    g += fl(D2[0] + 5, D2[1], D2[0] + 30, D2[1], en) + tx(D2[0] + 18, D2[1] - 8, 'D_x', et, 'middle');
    g += fl(D2[0], D2[1] + 30, D2[0], D2[1] + 5, en) + tx(D2[0] - 7, D2[1] + 26, 'D_y', et, 'end');
    g += fl(D3[0] - 5, D3[1], D3[0] - 30, D3[1], en) + tx(D3[0] - 18, D3[1] - 8, 'D_x', et, 'middle');
    g += fl(D3[0], D3[1] - 30, D3[0], D3[1] - 5, en) + tx(D3[0] + 7, D3[1] - 20, 'D_y', et);
    // reacciones exteriores
    g += fl(A[0] - 30, A[1], A[0] - 5, A[1], 'cr-r') + tx(A[0] - 22, A[1] - 8, 'A_x', 'cr-rt', 'middle');
    g += fl(A[0], A[1] + 32, A[0], A[1] + 5, 'cr-r') + tx(A[0] + 7, A[1] + 30, 'A_y', 'cr-rt');
    g += fl(B[0], B[1] + 32, B[0], B[1] + 5, 'cr-r') + tx(B[0] + 7, B[1] + 30, 'B_y', 'cr-rt');
    g += fl(E[0] + 5, E[1], E[0] + 30, E[1], 'cr-r') + tx(E[0] + 18, E[1] - 8, 'E_x', 'cr-rt', 'middle');
    g += fl(E[0], E[1] + 32, E[0], E[1] + 5, 'cr-r') + tx(E[0] - 7, E[1] + 30, 'E_y', 'cr-rt', 'end');
    return svg(480, 340, _t('Arriba, tres cuerpos unidos por las articulaciones interiores C y D, con apoyo fijo en A, móvil en B, fijo en E y una carga F en el cuerpo central. Abajo, los tres cuerpos separados: en C y en D las fuerzas de enlace aparecen por parejas iguales y opuestas, y en A, B y E se dibujan las reacciones exteriores.'), g, 'th-wide');
  }

  // 5. Nudo con una carga y dos barras inclinadas, y su polígono de fuerzas.
  function fig5() {
    const J = [120, 66], k1 = [-Math.cos(30 * rad), Math.sin(30 * rad)], k2 = [Math.cos(60 * rad), Math.sin(60 * rad)];
    const n1 = S.numCorto(NUDO.N1), n2 = S.numCorto(NUDO.N2);
    let g = ln(J[0], J[1], J[0] + 110 * k1[0], J[1] + 110 * k1[1], 'tb') + ln(J[0], J[1], J[0] + 105 * k2[0], J[1] + 105 * k2[1], 'tb');
    g += nd(J[0], J[1], 5);
    // fuerzas reales sobre el nudo: las dos barras están comprimidas y empujan el nudo
    g += fl(J[0] + 58 * k1[0], J[1] + 58 * k1[1], J[0] + 9 * k1[0], J[1] + 9 * k1[1], 'sc-com');
    g += fl(J[0] + 58 * k2[0], J[1] + 58 * k2[1], J[0] + 9 * k2[0], J[1] + 9 * k2[1], 'sc-com');
    g += fl(J[0], 12, J[0], J[1] - 8, 'cr-l') + tx(J[0] + 8, 26, 'F = 10 kN', 'cr-lt');
    g += tx(12, 72, 'N_1 = ' + n1 + ' kN', 'sc-comt') + tx(J[0] + 36, J[1] + 36, 'N_2 = ' + n2 + ' kN', 'sc-comt');
    g += tx(36, 146, _t('barra 1'), 'tm', 'middle');
    g += tx(J[0] + 12, 176, _t('barra 2'), 'tm');
    // polígono a escala (12 px por kN), vectores uno a continuación de otro
    const e = 12, P0 = [300, 26];
    const P1 = [P0[0] + e * NUDO.F.x, P0[1] - e * NUDO.F.y];
    const P2 = [P1[0] + e * NUDO.f1.x, P1[1] - e * NUDO.f1.y];
    const P3 = [P2[0] + e * NUDO.f2.x, P2[1] - e * NUDO.f2.y];
    g += fl(P0[0], P0[1], P1[0], P1[1], 'cr-l') + fl(P1[0], P1[1], P2[0], P2[1], 'sc-com') + fl(P2[0], P2[1], P3[0], P3[1], 'sc-com');
    g += tx(P0[0] - 8, (P0[1] + P1[1]) / 2 + 4, 'F', 'cr-lt', 'end');
    g += tx((P1[0] + P2[0]) / 2 + 6, (P1[1] + P2[1]) / 2 + 18, 'N_1', 'sc-comt');
    g += tx((P2[0] + P3[0]) / 2 + 12, (P2[1] + P3[1]) / 2, 'N_2', 'sc-comt');
    g += tx(110, 200, _t('nudo aislado'), 'tm', 'middle') + tx(320, 200, _t('polígono de fuerzas'), 'tm', 'middle');
    return svg(440, 208, _t('Nudo con una carga F de 10 kN hacia abajo y dos barras inclinadas comprimidas que lo empujan: N1 = {0} kN y N2 = {1} kN. Al lado, el polígono de fuerzas F, N1, N2 dibujado a escala, que cierra.', n1, n2), g);
  }

  // 6. Barras de esfuerzo nulo.
  function fig6(caso) {
    let g = '';
    const nula = (x1, y1, x2, y2) => ln(x1, y1, x2, y2, 'tb tnul') + marcaNula(x1, y1, x2, y2);
    if (caso === 1) {
      g += nula(20, 40, 100, 40) + nula(100, 40, 100, 118) + nd(100, 40, 5);
      g += tx(56, 28, 'N = 0', 'tnt', 'middle') + tx(108, 92, 'N = 0', 'tnt');
    } else if (caso === 2) {
      g += ln(10, 40, 140, 40, 'tb') + nula(75, 40, 75, 118) + nd(75, 40, 5);
      g += tx(75, 26, 'N_1 = N_2', 'tt', 'middle') + tx(40, 56, '1', 'tm', 'middle') + tx(112, 56, '2', 'tm', 'middle') + tx(83, 96, 'N_3 = 0', 'tnt');
    } else {
      g += ln(18, 40, 90, 40, 'tb') + nula(90, 40, 90, 118) + nd(90, 40, 5);
      g += fl(96, 40, 142, 40, 'cr-l') + tx(122, 30, 'F', 'cr-lt', 'middle') + tx(98, 92, 'N = 0', 'tnt');
    }
    const aria = {
      1: _t('Nudo con dos barras no alineadas y sin fuerza exterior: las dos tienen N = 0.'),
      2: _t('Nudo con tres barras, dos alineadas, sin fuerza exterior: la tercera tiene N = 0 y N1 = N2.'),
      3: _t('Nudo con dos barras no alineadas y una fuerza exterior F alineada con la barra horizontal: la barra vertical tiene N = 0.')
    }[caso];
    return svg(150, 130, aria, g, 'th-mini');
  }

  // 7. Método de las secciones: corte, sólido libre de la izquierda y centro de momentos O.
  function fig7() {
    const P = (x, y) => [190 + 40 * x, 170 - 40 * y];
    const b0 = P(0, 0), b1 = P(2, 0), t0 = P(0, 1), t1 = P(2, 1.5), O = P(-4, 0);
    const xc = 3, ts = P(xc, 1 + 0.25 * xc), ds = P(xc, xc - 2), bs = P(xc, 0);
    let g = ln(O[0], O[1], b0[0], b0[1], 'taux') + ln(O[0], O[1], t0[0], t0[1], 'taux');
    g += S.apoyoMovil(b0[0], b0[1], 90, 0.7);
    g += ln(b0[0], b0[1], b1[0], b1[1], 'tb') + ln(t0[0], t0[1], t1[0], t1[1], 'tb') + ln(b0[0], b0[1], t0[0], t0[1], 'tb') +
      ln(b1[0], b1[1], t1[0], t1[1], 'tb') + ln(b0[0], b0[1], t1[0], t1[1], 'tb');
    g += ln(t1[0], t1[1], ts[0], ts[1], 'tb') + ln(b1[0], b1[1], ds[0], ds[1], 'tb') + ln(b1[0], b1[1], bs[0], bs[1], 'tb');
    g += [b0, b1, t0, t1].map((p) => nd(p[0], p[1])).join('');
    g += ln(ts[0], 52, bs[0], 196, 'tcut');
    // barras cortadas: tracción supuesta, fuerza saliendo del sólido libre
    const u = (dx, dy) => { const L = Math.hypot(dx, dy); return [dx / L, -dy / L]; };
    const us = u(2, 0.5), ud = u(1, 1);
    g += fl(ts[0], ts[1], ts[0] + 28 * us[0], ts[1] + 28 * us[1], 'sc-tra') + tx(ts[0] + 34, ts[1] - 10, 'N_s', 'sc-trat');
    g += fl(ds[0], ds[1], ds[0] + 26 * ud[0], ds[1] + 26 * ud[1], 'sc-tra') + tx(ds[0] + 26, ds[1] + 4, 'N_d', 'sc-trat');
    g += fl(bs[0], bs[1], bs[0] + 28, bs[1], 'sc-tra') + tx(bs[0] + 34, bs[1] + 5, 'N_i', 'sc-trat');
    g += fl(t0[0], t0[1] - 34, t0[0], t0[1] - 7, 'cr-l') + tx(t0[0] + 8, t0[1] - 24, 'F', 'cr-lt');
    g += fl(t1[0], t1[1] - 34, t1[0], t1[1] - 7, 'cr-l') + tx(t1[0] + 8, t1[1] - 24, 'F', 'cr-lt');
    g += fl(b0[0] - 30, b0[1] + 40, b0[0] - 30, b0[1] + 6, 'cr-r') + tx(b0[0] - 38, b0[1] + 36, 'R_A', 'cr-rt', 'end');
    g += `<g class="tO"><circle cx="${O[0]}" cy="${O[1]}" r="4.5"/><path d="M${O[0] - 7} ${O[1]}h14M${O[0]} ${O[1] - 7}v14"/></g>`;
    g += tx(O[0], O[1] + 22, 'O', 'tOt', 'middle');
    g += tx(ts[0] + 4, 48, _t('corte'), 'tct');
    return svg(460, 216, _t('Lado izquierdo de una cercha cortada por tres barras. Las fuerzas Ns, Nd y Ni de las barras cortadas salen del sólido libre. Las prolongaciones de los dos cordones, a trazos, se cortan en O, fuera de la cercha: O no es un nudo.'), g);
  }

  // 8. Influencia del canto: dos cerchas de igual luz y la viga equivalente.
  function fig8() {
    let g = '';
    const cercha = (ox, h, rot) => {
      const yb = 112, yt = yb - h, xs = [0, 48, 96, 144, 192].map((x) => ox + x);
      let o = S.apoyoFijo(xs[0], yb, 90, 0.6) + S.apoyoMovil(xs[4], yb, 90, 0.6);
      o += ln(xs[0], yb, xs[4], yb, 'tb') + ln(xs[0], yt, xs[4], yt, 'tb');
      xs.forEach((x) => { o += ln(x, yb, x, yt, 'tb'); });
      o += ln(xs[0], yt, xs[1], yb, 'tb') + ln(xs[1], yt, xs[2], yb, 'tb') + ln(xs[3], yt, xs[2], yb, 'tb') + ln(xs[4], yt, xs[3], yb, 'tb');
      xs.forEach((x) => { o += nd(x, yb, 3) + nd(x, yt, 3); });
      [1, 2, 3].forEach((i) => { o += fl(xs[i], yt - 26, xs[i], yt - 5, 'cr-l'); });
      // cota del canto
      const xc = xs[0] - 14;
      o += ln(xc, yb, xc, yt, 'tct2') + ln(xc - 4, yb, xc + 4, yb, 'tct2') + ln(xc - 4, yt, xc + 4, yt, 'tct2');
      o += tx(xc - 5, (yb + yt) / 2 + 5, rot, 'tt', 'end');
      // ángulo θ de la diagonal del primer recuadro con la horizontal
      const th = Math.atan2(h, 48) / rad;
      o += S.arco(xs[1], yb, 17, 180 - th, 180, 'tarc');
      const am = (180 - th / 2) * rad;
      o += tx(xs[1] + 27 * Math.cos(am), yb - 27 * Math.sin(am) + 4, 'θ', 'tth', 'middle');
      return o;
    };
    g += cercha(36, 30, 'h') + cercha(290, 60, '2h');
    g += tx(132, 142, _t('canto h'), 'tm', 'middle') + tx(386, 142, _t('canto 2h'), 'tm', 'middle');
    g += ln(10, 154, 500, 154, 'tsep');
    // viga equivalente y su ley de momentos (Mf > 0 por la cara traccionada, abajo)
    const x0 = 146, yv = 204, xs = [0, 48, 96, 144, 192].map((x) => x0 + x);
    g += tx(10, 176, _t('Viga equivalente'), 'tt') + tx(10, 194, _t('(misma luz, apoyos y cargas)'), 'tm');
    const Mx = [0, 3, 4, 3, 0], k = 9;
    g += `<path d="M${xs.map((x, i) => `${x} ${yv + k * Mx[i]}`).join('L')}Z" class="tmd"/>`;
    g += ln(xs[0], yv, xs[4], yv, 'tb tviga') + S.apoyoFijo(xs[0], yv, 90, 0.5) + S.apoyoMovil(xs[4], yv, 90, 0.5);
    [1, 2, 3].forEach((i) => { g += fl(xs[i], yv - 24, xs[i], yv - 4, 'cr-l'); });
    g += tx(xs[2] + 8, yv + k * 4 + 14, 'M', 'tmt');
    g += tx(xs[4] + 32, yv + 6, _t('M y V de la viga'), 'tm');
    return svg(510, 260, _t('Dos cerchas de cordones paralelos con la misma luz, modulación, apoyos y cargas: la de la izquierda con canto h y la de la derecha con canto 2h; en cada una se señala el ángulo θ de una diagonal con la horizontal. Debajo, la viga equivalente con su ley de momentos M.'), g, 'th-wide');
  }

  /* ---------- textos ---------- */

  const fr = (a, b) => `<span class="fr"><span>${a}</span><span>${b}</span></span>`;
  const eq3 = 'ΣF<sub>x</sub> = 0 &nbsp;·&nbsp; ΣF<sub>y</sub> = 0 &nbsp;·&nbsp; ΣM<sub>O</sub> = 0';
  const fig = (s, cap) => `<figure class="thf">${s}${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;

  function bloques() {
    const b = [];
    b.push(`<h3>${_t('1. Hipótesis de cálculo.')}</h3>
<p>${_t('Una cercha plana ideal está formada por barras rectas unidas en sus extremos mediante articulaciones sin rozamiento. Los ejes de las barras que llegan a un nudo concurren en él.')}</p>
<p>${_t('Las cargas se aplican exclusivamente en los nudos. Se desprecia el peso propio de las barras o se representa mediante cargas nodales equivalentes. Las deformaciones se consideran suficientemente pequeñas para estudiar el equilibrio sobre la geometría inicial.')}</p>
<p>${_t('Cada barra recibe en sus extremos dos fuerzas iguales, opuestas y dirigidas según su eje. Por tanto, solo transmite <b>esfuerzo axil</b>. El esfuerzo cortante y el momento flector en la barra son nulos.')}</p>
${fig(fig1())}`);
    b.push(`<h3>${_t('2. Tracción y compresión.')}</h3>
<table class="tht"><thead><tr><th>${_t('Esfuerzo axil')}</th><th>${_t('Signo')}</th><th>${_t('Efecto sobre la barra')}</th></tr></thead><tbody>
<tr><td class="est-t est-traccion">${_t('Tracción')}</td><td class="num">N &gt; 0</td><td>${_t('Tiende a alargarse.')}</td></tr>
<tr><td class="est-t est-compresion">${_t('Compresión')}</td><td class="num">N &lt; 0</td><td>${_t('Tiende a acortarse.')}</td></tr>
<tr><td class="est-t est-nulo">${_t('Nulo')}</td><td class="num">N = 0</td><td>${_t('No transmite fuerza en ese estado de cargas.')}</td></tr>
</tbody></table>
<p>${_t('Por acción y reacción, la fuerza que la barra ejerce sobre el nudo tiene sentido contrario a la que el nudo ejerce sobre la barra. Una barra traccionada tira del nudo y una comprimida lo empuja.')}</p>
${fig(fig2())}`);
    const cap = {
      iso: `<b>${_t('Isostática')}</b>`, hiper: `<b>${_t('Hiperestática')}</b>`, meca: `<b>${_t('Mecanismo')}</b>`, inestable: `<b>${_t('Igualdad sin estabilidad')}</b>`
    };
    const cuenta = (c) => `<span class="num">${c.b} + ${c.r} ${signo(c)} 2 × ${c.n}</span>`;
    b.push(`<h3>${_t('3. Estabilidad e isostatismo.')}</h3>
<p>${_t('Cada nudo aporta dos ecuaciones de equilibrio. Si hay b barras, r componentes desconocidas de las reacciones y n nudos, la condición necesaria de isostatismo es')}</p>
<div class="f">b + r = 2n</div>
<p>${_t('La igualdad por sí sola no garantiza la estabilidad. También importa la disposición de las barras y de los apoyos. Una estructura puede tener un mecanismo en una zona y barras redundantes en otra.')}</p>
<div class="th4">${CASOS.map((c) => fig(fig3(c.id), `${cap[c.id]}<br>${cuenta(c)}${c.id === 'inestable' ? '<br>' + _t('pero puede desplazarse en horizontal') : ''}`)).join('')}</div>`);
    b.push(`<h3>${_t('4. Reacciones y estructuras compuestas.')}</h3>
<p>${_t('Para determinar las reacciones, aísla la estructura y sustituye los apoyos por las fuerzas que ejercen sobre ella. Un apoyo articulado fijo aporta dos componentes de reacción. Un apoyo móvil ideal aporta una reacción perpendicular a la superficie de apoyo.')}</p>
<div class="f">${eq3}</div>
<p>${_t('Toma X positivo hacia la derecha, Y positivo hacia arriba y los momentos antihorarios positivos. Elige el punto O para eliminar incógnitas de la ecuación de momentos.')}</p>
${fig(fig4a())}
<p>${_t('Si hay más de tres componentes de reacción desconocidas, las tres ecuaciones del conjunto no bastan. En una estructura compuesta se pueden aislar las subestructuras unidas por articulaciones interiores y plantear el equilibrio de cada una.')}</p>
<p>${_t('Una articulación ideal transmite fuerzas y no transmite momentos. Las fuerzas de enlace entre cuerpos son iguales y opuestas y se cancelan al reunir el conjunto. Si hay una carga exterior aplicada en la articulación, inclúyela una sola vez al separar los cuerpos.')}</p>
${fig(fig4b(), _t('<span class="th-et">C<sub>x</sub>, C<sub>y</sub>, D<sub>x</sub>, D<sub>y</sub></span>: fuerzas de enlace, iguales y opuestas en cada pareja. <span class="th-rt">A<sub>x</sub>, A<sub>y</sub>, B<sub>y</sub>, E<sub>x</sub>, E<sub>y</sub></span>: reacciones exteriores. <span class="th-lt">F</span>: carga.'))}`);
    b.push(`<h3>${_t('5. Método de los nudos.')}</h3>
<p>${_t('Aísla un nudo. Como todas las fuerzas concurren en él, se dispone de dos ecuaciones independientes de equilibrio.')}</p>
<div class="f">ΣF<sub>x</sub> = 0 &nbsp;·&nbsp; ΣF<sub>y</sub> = 0</div>
<ol>
<li>${_t('Elige un nudo con una incógnita o con dos incógnitas de direcciones no alineadas.')}</li>
<li>${_t('Supón inicialmente que las barras desconocidas están a tracción. Dibuja sus fuerzas saliendo del nudo.')}</li>
<li>${_t('Proyecta las fuerzas sobre los ejes y resuelve las ecuaciones. Un resultado negativo indica compresión.')}</li>
<li>${_t('Lleva el esfuerzo obtenido al otro extremo de la barra con el mismo valor y sentido opuesto sobre el nudo contiguo. Continúa por otro nudo resoluble.')}</li>
</ol>
<p>${_t('Si las fuerzas se dibujan a escala, colocando el origen de cada vector en el extremo del anterior, el <b>polígono de fuerzas</b> debe cerrar.')}</p>
${fig(fig5(), _t('Sentidos reales: las dos barras salen comprimidas y empujan el nudo.'))}`);
    b.push(`<h3>${_t('6. Barras de esfuerzo nulo.')}</h3>
<p>${_t('Antes de operar, observa la geometría y todas las fuerzas que actúan sobre el nudo, incluidas las reacciones.')}</p>
<ul>
<li>${_t('<b>Dos barras no alineadas y ninguna fuerza exterior.</b> Ambas tienen esfuerzo nulo.')}</li>
<li>${_t('<b>Tres barras, dos alineadas, y ninguna fuerza exterior.</b> La tercera tiene esfuerzo nulo.')}</li>
<li>${_t('<b>Dos barras no alineadas y una fuerza exterior alineada con una de ellas.</b> La otra barra tiene esfuerzo nulo.')}</li>
</ul>
<div class="th3">${[1, 2, 3].map((k) => fig(fig6(k), _t([_t('Dos barras, sin fuerza'), _t('Tres barras, dos alineadas'), _t('Fuerza alineada con una barra')][k - 1]))).join('')}</div>
<p class="th-ojo"><b>${_t('Una barra de esfuerzo nulo puede ser imprescindible para la estabilidad o transmitir fuerzas ante otro estado de cargas.')}</b></p>`);
    b.push(`<h3>${_t('7. Método de las secciones o de Ritter.')}</h3>
<p>${_t('Traza un corte imaginario, aísla uno de los lados y sustituye las barras cortadas por sus fuerzas axiles. Escoge el lado que facilite el cálculo.')}</p>
<div class="f">${eq3}</div>
<ul>
<li>${_t('Para obtener todos los esfuerzos desconocidos de un solo corte, procura que haya como máximo tres y que las ecuaciones sean independientes.')}</li>
<li>${_t('Para calcular uno de ellos, toma momentos en la intersección de las líneas de acción de los otros dos. Ese punto puede quedar fuera de la cercha.')}</li>
<li>${_t('Si dos fuerzas desconocidas son horizontales, usa ΣFy; si son verticales, ΣFx: no aparecen en la ecuación.')}</li>
<li>${_t('Si las tres líneas de acción son concurrentes o las tres son paralelas, las ecuaciones de un solo lado no permiten determinar simultáneamente los tres esfuerzos.')}</li>
</ul>
${fig(fig7(), _t('Sólido libre: lado izquierdo del corte. Con momentos en O, donde se cortan las prolongaciones de los dos cordones, solo queda N<sub>d</sub>. O es un punto auxiliar, no un nudo.'))}`);
    b.push(`<h3>${_t('8. Influencia del canto de la cercha.')}</h3>
<p>${_t('Compara la cercha con una viga de la misma luz, apoyos y cargas. El momento flector y el cortante de la viga equivalente ayudan a interpretar los esfuerzos axiles de la cercha.')}</p>
<p>${_t('En una cercha de cordones horizontales paralelos separados una distancia h, el orden de magnitud del esfuerzo de los cordones se puede estimar mediante')}</p>
<div class="f">|N<sub>${_t('cordón')}</sub>| ≈ ${fr('|M|', 'h')}</div>
<p>${_t('Para calcularlo con un corte de Ritter, toma el momento de las cargas y reacciones del lado aislado respecto al punto en el que se cruzan las líneas de acción de la diagonal y del otro cordón. El brazo del cordón estudiado es h.')}</p>
<p>${_t('Si una única diagonal absorbe el cortante de la sección y forma un ángulo θ con la horizontal,')}</p>
<div class="f">|N<sub>${_t('diagonal')}</sub>| = ${fr('|V|', _t('|sen θ|'))}</div>
<p>${_t('Para una misma luz y unas mismas cargas, aumentar el canto suele reducir los esfuerzos de los cordones. Para un mismo cortante, una diagonal más tendida necesita un esfuerzo axil mayor. Estas relaciones dependen de la geometría y del corte elegido.')}</p>
${fig(fig8(), _t('M y V son el momento flector y el cortante de la viga equivalente, no de las barras: cada barra de la cercha solo trabaja a axil.'))}`);
    return b;
  }

  function html() {
    const b = bloques().map((t, i) => `<article class="thb" id="th${i + 1}">${t}</article>`);
    return `<div class="thc">${b.slice(0, 4).join('')}</div><div class="thc">${b.slice(4).join('')}</div>`;
  }

  function montar(el) {
    if (el && !el.dataset.listo) { el.innerHTML = html(); el.dataset.listo = '1'; }
  }

  const Teoria = { html, montar, NUDO, CASOS, signo };
  raiz.EA = raiz.EA || {};
  raiz.EA.Teoria = Teoria;
  if (typeof module !== 'undefined' && module.exports) module.exports = Teoria;
  if (typeof document !== 'undefined') {
    const el = document.getElementById('teoria-c');
    if (el) montar(el);
  }
})(typeof window !== 'undefined' ? window : globalThis);
