/* =====================================================================
   Estructuras articuladas planas · Primitivas de dibujo SVG
   Devuelven texto SVG en coordenadas de pantalla (píxeles, y hacia abajo).
   El aspecto (colores, grosores) está en css/estilos.css.
   ===================================================================== */
(function (raiz) {
  'use strict';

  const r2 = (v) => Math.round(v * 100) / 100;

  // Idioma (js/i18n.js): separador decimal y traducción de textos. Sin el módulo de idiomas
  // (pruebas sin navegador), castellano.
  const I = () => raiz.EA && raiz.EA.I18n;
  const dec = () => (I() ? I().dec() : ',');
  function t(s, ...a) {
    if (I()) return I().t(s, ...a);
    return a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s;
  }

  // Escapa texto para insertarlo en SVG o HTML.
  function esc(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Formato numérico de la materia: coma decimal, dos decimales y sin «−0,00».
  // Redondeo a d decimales, la mitad hacia fuera (10,625 → 10,63), sin «−0,00». Un margen
  // relativo de 1e-12 absorbe el error de representación (10,625 se guarda como 10,62499…).
  function num(v, nd) {
    const d = nd === undefined ? 2 : nd;
    const f = Math.pow(10, d), x = Math.abs(v) * f;
    const a = Math.round(x + x * 1e-12) / f;
    if (a === 0 || !Number.isFinite(a)) return Number.isFinite(v) ? (0).toFixed(d).replace('.', dec()) : String(v);
    return (v < 0 ? '−' : '') + a.toFixed(d).replace('.', dec());
  }

  // Número sin ceros finales innecesarios (2,50 → 2,5; 3,00 → 3).
  function numCorto(v, d) {
    const s = num(v, d === undefined ? 2 : d), c = dec();
    return s.includes(c) ? s.replace(/0+$/, '').replace(c === '.' ? /\.$/ : /,$/, '') : s;
  }

  // Subíndice para nombres como P1 → P₁.
  const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
  function subindice(nombre) {
    return String(nombre).replace(/^([A-Za-z]+)(\d+)$/, (m, l, d) => l + d.split('').map((c) => SUB[c]).join(''));
  }

  // Flecha de (x1, y1) a (x2, y2) con la punta en (x2, y2).
  function flecha(x1, y1, x2, y2, cls, hs) {
    const h = hs || 10;
    const a = Math.atan2(y2 - y1, x2 - x1);
    const p1 = [x2 - h * Math.cos(a - 0.38), y2 - h * Math.sin(a - 0.38)];
    const p2 = [x2 - h * Math.cos(a + 0.38), y2 - h * Math.sin(a + 0.38)];
    const xe = x2 - 0.7 * h * Math.cos(a);
    const ye = y2 - 0.7 * h * Math.sin(a);
    return `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(xe)}" y2="${r2(ye)}" class="${cls}"/>` +
      `<path d="M${r2(x2)} ${r2(y2)}L${r2(p1[0])} ${r2(p1[1])}L${r2(p2[0])} ${r2(p2[1])}Z" class="${cls} punta"/>`;
  }

  // Arco de ángulo con centro (cx, cy) y radio r entre a0 y a1 (grados matemáticos: antihorario, y hacia arriba).
  function arco(cx, cy, r, a0, a1, cls) {
    const p = (a) => [cx + r * Math.cos(a * Math.PI / 180), cy - r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    const grande = Math.abs(a1 - a0) > 180 ? 1 : 0;
    const barrido = a1 > a0 ? 0 : 1;
    return `<path d="M${r2(x0)} ${r2(y0)}A${r} ${r} 0 ${grande} ${barrido} ${r2(x1)} ${r2(y1)}" class="${cls}"/>`;
  }

  function texto(x, y, t, cls, ancla, extra) {
    return `<text x="${r2(x)}" y="${r2(y)}" class="${cls || ''}"${ancla ? ` text-anchor="${ancla}"` : ''}${extra || ''}>${t}</text>`;
  }

  // Apoyo fijo: triángulo bajo el nudo y suelo rayado (geometría de la aplicación de isostáticas),
  // girado según su orientación α (90° = debajo del nudo).
  function apoyoFijo(X, Y, alfa, k) {
    const s = k || 1.3;
    const rot = 90 - (alfa === undefined ? 90 : alfa);
    let g = `<path d="M${X} ${Y + 3 * s}L${X - 12 * s} ${Y + 23 * s}L${X + 12 * s} ${Y + 23 * s}Z" class="sup"/>`;
    g += `<line x1="${X - 17 * s}" y1="${Y + 23 * s}" x2="${X + 17 * s}" y2="${Y + 23 * s}" class="sup"/>`;
    for (let i = -14; i <= 10; i += 6) {
      g += `<line x1="${r2(X + i * s)}" y1="${r2(Y + 23 * s)}" x2="${r2(X + (i - 5) * s)}" y2="${r2(Y + 30 * s)}" class="hat"/>`;
    }
    return rot ? `<g transform="rotate(${r2(rot)} ${r2(X)} ${r2(Y)})">${g}</g>` : g;
  }

  // Apoyo móvil: triángulo, rodillos y plano de rodadura, girado para que la reacción
  // tenga la dirección α respecto a la horizontal (90° = apoyo debajo, reacción vertical).
  function apoyoMovil(X, Y, alfa, k) {
    const s = k || 1.3;
    const rot = 90 - (alfa === undefined ? 90 : alfa);
    let g = `<path d="M${X} ${Y + 3 * s}L${X - 12 * s} ${Y + 23 * s}L${X + 12 * s} ${Y + 23 * s}Z" class="sup"/>`;
    g += `<circle cx="${r2(X - 6 * s)}" cy="${r2(Y + 27 * s)}" r="${r2(3.5 * s)}" class="sup"/>`;
    g += `<circle cx="${r2(X + 6 * s)}" cy="${r2(Y + 27 * s)}" r="${r2(3.5 * s)}" class="sup"/>`;
    g += `<line x1="${r2(X - 17 * s)}" y1="${r2(Y + 32 * s)}" x2="${r2(X + 17 * s)}" y2="${r2(Y + 32 * s)}" class="sup"/>`;
    for (let i = -14; i <= 10; i += 6) {
      g += `<line x1="${r2(X + i * s)}" y1="${r2(Y + 32 * s)}" x2="${r2(X + (i - 5) * s)}" y2="${r2(Y + 38 * s)}" class="hat"/>`;
    }
    return rot ? `<g transform="rotate(${r2(rot)} ${r2(X)} ${r2(Y)})">${g}</g>` : g;
  }

  // Iconos de los botones de herramientas (32 × 32).
  const ICONOS = {
    sel: '<svg viewBox="0 0 32 32"><path d="M9 5 L9 25 L14 20 L17.5 27.5 L21 26 L17.5 18.5 L24 18.5 Z" class="ib-f2"/></svg>',
    nudo: '<svg viewBox="0 0 32 32"><line x1="4" y1="24" x2="16" y2="9" class="ib-b ib-t"/><line x1="16" y1="9" x2="28" y2="24" class="ib-b ib-t"/><circle cx="16" cy="9" r="4.2" class="ib-o"/><path d="M24 4v6M21 7h6" class="ib-h2"/></svg>',
    barra: '<svg viewBox="0 0 32 32"><line x1="7" y1="24" x2="25" y2="8" class="ib-b"/><circle cx="7" cy="24" r="3.6" class="ib-o"/><circle cx="25" cy="8" r="3.6" class="ib-o"/></svg>',
    fijo: '<svg viewBox="0 0 32 32"><line x1="4" y1="8" x2="28" y2="8" class="ib-b"/><path d="M16 9 L10 19 L22 19 Z"/><line x1="7" y1="19" x2="25" y2="19"/><path d="M10 19l-3 5M15 19l-3 5M20 19l-3 5M25 19l-3 5" class="ib-h"/></svg>',
    movil: '<svg viewBox="0 0 32 32"><line x1="4" y1="8" x2="28" y2="8" class="ib-b"/><path d="M16 9 L10 19 L22 19 Z"/><circle cx="12.5" cy="22.5" r="2.4"/><circle cx="19.5" cy="22.5" r="2.4"/><line x1="7" y1="26.5" x2="25" y2="26.5"/></svg>',
    recto: '<svg viewBox="0 0 32 32"><line x1="3" y1="25" x2="29" y2="7" class="ib-b" stroke-dasharray="3 3"/><circle cx="6" cy="23" r="3" class="ib-o"/><circle cx="26" cy="9" r="3" class="ib-o"/><circle cx="16" cy="22" r="3" class="ib-o"/><path d="M16 18v-1.5" /><path d="M13 15l3 -3 3 3" class="ib-f"/></svg>',
    carga: '<svg viewBox="0 0 32 32"><line x1="4" y1="26" x2="28" y2="26" class="ib-b"/><circle cx="16" cy="26" r="3" class="ib-o"/><line x1="16" y1="3" x2="16" y2="18"/><path d="M16 22 L12 15 L20 15 Z" class="ib-f"/></svg>'
  };

  // Colocación de rótulos sin solaparse, común a todos los croquis. Cada rótulo se pone en la
  // primera de sus posiciones candidatas cuya caja no se sale del dibujo (bounds) ni pisa lo ya
  // ocupado (nudos, flechas, cotas y otros rótulos); si ninguna está libre, se prueban las mismas
  // direcciones más lejos y, en último caso, la que menos tapa. La caja se estima con el tamaño
  // de letra (fs, px): ancho ≈ 0,58·fs por carácter; alto, con margen para los subíndices.
  function rotulador(bounds, fs0) {
    const B = bounds, cajas = [];
    const dentro = (k) => k.x0 > B.x0 + 2 && k.y0 > B.y0 + 2 && k.x1 < B.x1 - 2 && k.y1 < B.y1 - 2;
    const pisa = (k) => cajas.reduce((a, o) => a + Math.max(0, Math.min(k.x1, o.x1) - Math.max(k.x0, o.x0)) * Math.max(0, Math.min(k.y1, o.y1) - Math.max(k.y0, o.y0)), 0);
    const libre = (k) => dentro(k) && pisa(k) === 0;
    return {
      ocupar(x0, y0, x1, y1) { cajas.push({ x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) }); },
      // una flecha o un segmento: pequeñas cajas a lo largo
      segmento(xa, ya, xb, yb) {
        const n = Math.max(2, Math.ceil(Math.hypot(xb - xa, yb - ya) / 8));
        for (let i = 0; i <= n; i += 1) { const x = xa + (xb - xa) * i / n, y = ya + (yb - ya) * i / n; cajas.push({ x0: x - 4, y0: y - 4, x1: x + 4, y1: y + 4 }); }
      },
      // una línea fina (barra): cajas de 2 px a lo largo
      linea(xa, ya, xb, yb) {
        const n = Math.max(2, Math.ceil(Math.hypot(xb - xa, yb - ya) / 4));
        for (let i = 1; i < n; i += 1) { const x = xa + (xb - xa) * i / n, y = ya + (yb - ya) * i / n; cajas.push({ x0: x - 1.5, y0: y - 1.5, x1: x + 1.5, y1: y + 1.5 }); }
      },
      libre(x0, y0, x1, y1) { return libre({ x0, y0, x1, y1 }); },
      poner(cands, html, cls, fs) {
        const f = fs || fs0 || 12.5;
        const w = 0.58 * f * html.replace(/<[^>]*>/g, '').replace(/&[a-z]+;/g, ' ').length + 3, h = f + 2;
        const bajo = /class="sub"/.test(html) ? 3 : 0;   // los subíndices bajan la caja
        const caja = ([x, y]) => ({ x0: x - w / 2, y0: y - h + 3, x1: x + w / 2, y1: y + 0.45 * f + bajo });
        let c = cands.find((q) => libre(caja(q)));
        for (let k = 1.6; !c && k < 4; k += 0.6) c = cands.map(([x, y]) => [cands[0][0] + (x - cands[0][0]) * k, cands[0][1] + (y - cands[0][1]) * k]).find((q) => libre(caja(q)));
        if (!c) {
          const todas = [];
          [[0, 0], [0, -14], [0, 14], [-20, 0], [20, 0], [0, -28], [0, 28], [-30, -14], [30, -14], [-30, 14], [30, 14], [-40, 0], [40, 0], [0, -42], [0, 42], [-50, -28], [50, -28], [-50, 28], [50, 28], [-60, 0], [60, 0], [0, -56], [0, 56]].forEach(([dx, dy]) => cands.forEach(([x, y]) => todas.push([x + dx, y + dy])));
          // sin hueco cerca: anillos más lejanos antes de aceptar un solape
          [70, 85, 100].forEach((d) => [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].forEach(([ux, uy]) => todas.push([cands[0][0] + ux * d, cands[0][1] + uy * d])));
          const coste = (q) => { const k = caja(q); return pisa(k) + (dentro(k) ? 0 : 1e6); };
          c = todas.reduce((a, q) => (coste(q) < coste(a) ? q : a));
        }
        cajas.push(caja(c));
        return `<text x="${r2(c[0])}" y="${r2(c[1])}" text-anchor="middle" class="${cls}">${html}</text>`;
      }
    };
  }

  // ¿La caja k toca el segmento (x0, y0)–(x1, y1)?
  function corta(k, x0, y0, x1, y1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3));
    for (let i = 0; i <= n; i += 1) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (x > k.x0 && x < k.x1 && y > k.y0 && y < k.y1) return true; }
    return false;
  }

  // Cota de un brazo perpendicular directo, paralela a la recta de O a P (pantalla), con la marca de
  // ángulo recto en P. coste(caja): lo que molesta algo en esa caja; nudos: puntos [x, y] que no se
  // pueden tapar. Se elige el lado, la separación y el sitio del texto más libres (a igualdad, debajo,
  // cerca y centrado). fila: separación mínima, si hay varias. Devuelve { svg, cajas }.
  function cotaInclinada(O, P, txt, cls, coste, nudos, fila) {
    const L = Math.hypot(P[0] - O[0], P[1] - O[1]) || 1, t = [(P[0] - O[0]) / L, (P[1] - O[1]) / L];
    const abajo = t[0] >= 0 ? [-t[1], t[0]] : [t[1], -t[0]];   // normal hacia abajo en pantalla
    // el texto, por encima de la línea y siempre del derecho
    let ang = Math.atan2(t[1], t[0]) * 180 / Math.PI;
    if (ang > 90) ang -= 180; else if (ang <= -90) ang += 180;
    const up = [Math.sin(ang * Math.PI / 180), -Math.cos(ang * Math.PI / 180)];
    const caja = (x, y, h) => ({ x0: x - h, y0: y - h, x1: x + h, y1: y + h });
    const tapa = (k) => nudos.some(([x, y]) => x + 5 > k.x0 && x - 5 < k.x1 && y + 5 > k.y0 && y - 5 < k.y1);
    let mejor = null;
    [1, -1].forEach((s) => [0, 1, 2].forEach((f) => [0.5, 0.35, 0.65, 0.2, 0.8].forEach((q) => {
      const D = 26 + 22 * ((fila || 0) + f), n = [abajo[0] * s, abajo[1] * s];
      const a = [O[0] + n[0] * D, O[1] + n[1] * D], b = [P[0] + n[0] * D, P[1] + n[1] * D];
      const m = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
      const txtC = [caja(m[0] + up[0] * 8, m[1] + up[1] * 8, 16)];   // la caja recta del texto girado
      const linC = [];
      for (let i = 0, k = Math.ceil(L / 8); i <= k; i += 1) linC.push(caja(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k, 3));
      const suma = (l, wn) => l.reduce((z, k) => z + coste(k) + (tapa(k) ? wn : 0), 0);
      const c = 4 * suma(txtC, 20) + suma(linC, 4) / linC.length * 4 + f * 0.6 + (s < 0 ? 0.3 : 0) + Math.abs(q - 0.5);
      if (!mejor || c < mejor.c - 1e-9) mejor = { c, n, a, b, m, cajas: linC.concat(txtC) };
    })));
    const { n, a, b, m, cajas } = mejor;
    const linea = (p, q, c) => `<line x1="${r2(p[0])}" y1="${r2(p[1])}" x2="${r2(q[0])}" y2="${r2(q[1])}" class="${c}"/>`;
    const mas = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
    let g = linea(mas(O, n, 6), mas(a, n, 4), 'sc-ext') + linea(mas(P, n, 6), mas(b, n, 4), 'sc-ext') + linea(a, b, `sc-cota sc-c${cls}`);
    [a, b].forEach((p) => { g += `<circle cx="${r2(p[0])}" cy="${r2(p[1])}" r="2.2" class="sc-cp${cls}"/>`; });
    const e1 = mas(P, t, -9), e2 = mas(e1, n, 9), e3 = mas(P, n, 9);
    g += `<path d="M${r2(e1[0])} ${r2(e1[1])}L${r2(e2[0])} ${r2(e2[1])}L${r2(e3[0])} ${r2(e3[1])}" class="sc-recto"/>`;
    const q = [m[0] + up[0] * 4, m[1] + up[1] * 4];
    g += `<text x="${r2(q[0])}" y="${r2(q[1])}" text-anchor="middle" class="sc-ct sc-t${cls}" transform="rotate(${r2(ang)} ${r2(q[0])} ${r2(q[1])})">${txt}</text>`;
    return { svg: g, cajas };
  }

  const Svg = { r2, t, dec, esc, num, numCorto, subindice, flecha, arco, texto, apoyoFijo, apoyoMovil, ICONOS, rotulador, corta, cotaInclinada };

  raiz.EA = raiz.EA || {};
  raiz.EA.Svg = Svg;
  if (typeof module !== 'undefined') module.exports = Svg;
})(typeof window !== 'undefined' ? window : globalThis);
