/* =====================================================================
   Estructuras articuladas planas · Ejercicio en PDF
   Como en la aplicación de inercias: el PDF se escribe en la propia página, sin servicios
   externos, con la tipografía DejaVu incrustada (js/archivos/fuente-pdf.js), en A4 con
   cabecera, pie («Página n de m» y fecha) y márgenes de 18 mm.
   A diferencia de aquella, las figuras son vectoriales: los croquis de la aplicación (SVG)
   se copian al PDF trazo a trazo, con los colores del tema claro aunque la página esté en
   modo oscuro, y los textos de los apartados se vuelven a componer con sus subíndices,
   negritas y colores.

   Contenido:
     · Enunciado (siempre): esquema acotado con apoyos y cargas (sin ningún resultado),
       datos de nudos, apoyos y cargas, y lo que se pide.
     · Bloques de solución que se marquen: reacciones y ecuaciones de equilibrio; método
       de los nudos (en el orden elegido); método de las secciones (corte y parte elegidos);
       tabla de axiles y esquema final.
   API: EA.PDF.capturar(opciones) (síncrono: lee la página) → datos;
        EA.PDF.componer(datos) → { bytes, fn }.
   ===================================================================== */
(function (raiz) {
  'use strict';
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));
  const FUENTE = raiz.EA && raiz.EA.FUENTE_PDF;

  // ---------------------------------------------------------------------
  // Documento PDF (de la aplicación de inercias, con trazados, giros y grosores)
  const FONT = {};
  function fuente(k) {
    if (FONT[k]) return FONT[k];
    const F = FUENTE[k], m = new Map();
    F.m.split(',').forEach((e) => { const q = e.split(':').map((x) => parseInt(x, 16)); m.set(q[0], [q[1], q[2]]); });
    FONT[k] = { ...F, map: m, bin: atob(F.b64) };
    return FONT[k];
  }
  function PdfDoc() {
    const MM = 72 / 25.4, PH = 297, pages = [], used = { r: new Map(), b: new Map() };
    let cur = null;
    const n = (v) => { const s = (+v).toFixed(3); return s.replace(/\.?0+$/, '') || '0'; };
    const col = (c) => c.map(n).join(' ');
    const gl = (k, ch) => { const f = fuente(k), cp = ch.codePointAt(0); return f.map.get(cp) || f.map.get(cp === 0x202F || cp === 0xA0 ? 32 : 63); };
    const X = (x) => n(x * MM), Y = (y) => n((PH - y) * MM);
    this.width = (s, size, k) => { let w = 0; for (const ch of s) w += gl(k || 'r', ch)[1]; return w * size / 1000 / MM; };
    this.addPage = () => { cur = { ops: [] }; pages.push(cur); };
    this.setPage = (i) => { cur = pages[i]; };
    this.count = () => pages.length;
    // texto en (x, y) mm (línea base), tamaño en puntos, giro en grados (horario, como en pantalla)
    this.text = (s, x, y, size, k, c, rot) => {
      if (!s) return;
      k = k || 'r';
      let hex = '';
      const u = used[k];
      for (const ch of s) { const g = gl(k, ch); if (!u.has(g[0])) u.set(g[0], [g[1], ch.codePointAt(0)]); hex += g[0].toString(16).padStart(4, '0'); }
      let tm = X(x) + ' ' + Y(y) + ' Td';
      if (rot) { const a = -rot * Math.PI / 180, co = Math.cos(a), si = Math.sin(a); tm = [co, si, -si, co].map(n).join(' ') + ' ' + X(x) + ' ' + Y(y) + ' Tm'; }
      cur.ops.push('BT ' + col(c || [0, 0, 0]) + ' rg /F' + k + ' ' + n(size) + ' Tf ' + tm + ' <' + hex + '> Tj ET');
    };
    this.line = (x1, y1, x2, y2, w, c, dash) => cur.ops.push('q ' + col(c || [0, 0, 0]) + ' RG ' + n((w || 0.3) * MM) + ' w ' + (dash ? '[' + dash.map((d) => n(d * MM)).join(' ') + '] 0 d ' : '') + X(x1) + ' ' + Y(y1) + ' m ' + X(x2) + ' ' + Y(y2) + ' l S Q');
    this.rect = (x, y, w, h, fill, stroke, lw) => cur.ops.push('q ' + (fill ? col(fill) + ' rg ' : '') + (stroke ? col(stroke) + ' RG ' + n((lw || 0.3) * MM) + ' w ' : '') + X(x) + ' ' + Y(y + h) + ' ' + n(w * MM) + ' ' + n(h * MM) + ' re ' + (fill && stroke ? 'B' : fill ? 'f' : 'S') + ' Q');
    // trazado: cmds [['M', x, y], ['L', x, y], ['C', x1, y1, x2, y2, x, y], ['Z']] en mm
    this.path = (cmds, o) => {
      if (!o.stroke && !o.fill) return;
      let s = 'q ';
      if (o.fill) s += col(o.fill) + ' rg ';
      if (o.stroke) s += col(o.stroke) + ' RG ' + n(Math.max(0.05, o.w || 0.3) * MM) + ' w ' + (o.cap ? o.cap + ' J ' : '') + (o.join ? o.join + ' j ' : '') + (o.dash && o.dash.length ? '[' + o.dash.map((d) => n(d * MM)).join(' ') + '] 0 d ' : '');
      cmds.forEach((c) => {
        if (c[0] === 'M') s += X(c[1]) + ' ' + Y(c[2]) + ' m ';
        else if (c[0] === 'L') s += X(c[1]) + ' ' + Y(c[2]) + ' l ';
        else if (c[0] === 'C') s += X(c[1]) + ' ' + Y(c[2]) + ' ' + X(c[3]) + ' ' + Y(c[4]) + ' ' + X(c[5]) + ' ' + Y(c[6]) + ' c ';
        else if (c[0] === 'Z') s += 'h ';
      });
      s += (o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S') + ' Q';
      cur.ops.push(s);
    };
    const u16 = (s) => { let h = 'FEFF'; for (const ch of s) { let cp = ch.codePointAt(0); if (cp > 0xFFFF) { cp -= 0x10000; h += (0xD800 + (cp >> 10)).toString(16).padStart(4, '0') + (0xDC00 + (cp & 1023)).toString(16).padStart(4, '0'); } else h += cp.toString(16).padStart(4, '0'); } return '<' + h.toUpperCase() + '>'; };
    this.build = (title, producer) => {
      const o = [null, null], add = (s) => { o.push(s); return o.length; }, st = (d, b) => '<< ' + d + ' /Length ' + b.length + ' >>\nstream\n' + b + '\nendstream', fr = {};
      ['r', 'b'].forEach((k) => {
        const u = used[k];
        if (!u.size) return;
        const f = fuente(k), nm = '/DejaVuSans' + (k === 'b' ? '-Bold' : ''), gids = [...u.keys()].sort((a, b) => a - b);
        const ff = add(st('/Length1 ' + f.bin.length, f.bin));
        const fd = add('<< /Type /FontDescriptor /FontName ' + nm + ' /Flags 32 /FontBBox [' + f.bbox.join(' ') + '] /ItalicAngle 0 /Ascent ' + f.asc + ' /Descent ' + f.desc + ' /CapHeight ' + f.cap + ' /StemV ' + (k === 'b' ? 120 : 80) + ' /FontFile2 ' + ff + ' 0 R >>');
        const cid = add('<< /Type /Font /Subtype /CIDFontType2 /BaseFont ' + nm + ' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ' + fd + ' 0 R /W [' + gids.map((g) => g + ' [' + u.get(g)[0] + ']').join(' ') + '] /CIDToGIDMap /Identity >>');
        let cm = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
        for (let i = 0; i < gids.length; i += 100) { const ch = gids.slice(i, i + 100); cm += ch.length + ' beginbfchar\n' + ch.map((g) => '<' + g.toString(16).padStart(4, '0') + '> <' + u.get(g)[1].toString(16).padStart(4, '0') + '>').join('\n') + '\nendbfchar\n'; }
        cm += 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
        const tu = add(st('', cm));
        fr[k] = add('<< /Type /Font /Subtype /Type0 /BaseFont ' + nm + ' /Encoding /Identity-H /DescendantFonts [' + cid + ' 0 R] /ToUnicode ' + tu + ' 0 R >>');
      });
      const res = '<< /Font << ' + Object.entries(fr).map(([k, r]) => '/F' + k + ' ' + r + ' 0 R').join(' ') + ' >> >>';
      const kids = pages.map((p) => { const c = add(st('', p.ops.join('\n'))); return add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources ' + res + ' /Contents ' + c + ' 0 R >>'); });
      o[0] = '<< /Type /Catalog /Pages 2 0 R >>';
      o[1] = '<< /Type /Pages /Kids [' + kids.map((k) => k + ' 0 R').join(' ') + '] /Count ' + kids.length + ' >>';
      const info = add('<< /Title ' + u16(title || '') + ' /Producer ' + u16(producer || '') + ' >>');
      let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
      const off = [];
      o.forEach((s, i) => { off.push(out.length); out += (i + 1) + ' 0 obj\n' + s + '\nendobj\n'; });
      const xr = out.length;
      out += 'xref\n0 ' + (o.length + 1) + '\n0000000000 65535 f \n' + off.map((x) => String(x).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (o.length + 1) + ' /Root 1 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xr + '\n%%EOF\n';
      const b = new Uint8Array(out.length);
      for (let i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 255;
      return b;
    };
  }

  // ---------------------------------------------------------------------
  // Texto enriquecido: segmentos { s, k, sc, dy, c } (o { br: true }) y líneas
  const C_INK = [0.086, 0.098, 0.114], C_MUT = [0.36, 0.38, 0.42], C_LINE = [0.82, 0.84, 0.87], C_BG = [0.957, 0.961, 0.969], C_P = [0.353, 0.31, 0.769];
  function richLines(doc, segs, size, maxW) {
    const words = [];
    let cw = [];
    segs.forEach((sg) => {
      if (sg.br) { if (cw.length) { words.push(cw); cw = []; } words.push('br'); return; }
      sg.s.split(/( )/).forEach((p) => {
        if (p === ' ') { if (cw.length) { words.push(cw); cw = []; } words.push(null); } else if (p) cw.push({ ...sg, s: p });
      });
    });
    if (cw.length) words.push(cw);
    const ww = (w) => w.reduce((a, p) => a + doc.width(p.s, size * p.sc, p.k), 0), sp = doc.width(' ', size);
    const lines = [];
    let ln = [], lw = 0, gap = false;
    for (const w of words) {
      if (w === 'br') { lines.push(ln); ln = []; lw = 0; gap = false; continue; }
      if (w === null) { gap = ln.length > 0; continue; }
      const wl = ww(w);
      if (ln.length && lw + (gap ? sp : 0) + wl > maxW) { lines.push(ln); ln = []; lw = 0; gap = false; }
      if (gap && ln.length) { ln.push({ s: ' ', k: 'r', sc: 1, dy: 0, c: C_INK }); lw += sp; }
      ln.push(...w);
      lw += wl;
      gap = false;
    }
    if (ln.length) lines.push(ln);
    return lines.filter((l, i) => l.length || i < lines.length - 1);
  }
  function drawRich(doc, ln, x, y, size) {
    const pt = 25.4 / 72;
    ln.forEach((p) => { doc.text(p.s, x, y + p.dy * size * pt, size * p.sc, p.k, p.c); x += doc.width(p.s, size * p.sc, p.k); });
  }
  const lineW = (doc, ln, size) => ln.reduce((a, p) => a + doc.width(p.s, size * p.sc, p.k), 0);
  const plano = (txt, o) => [{ s: String(txt), k: (o && o.k) || 'r', sc: 1, dy: 0, c: (o && o.c) || C_INK }];
  // HTML sencillo (<sub>, <sup>, <b>) de los textos de la aplicación, sin DOM
  function htmlSegs(html, base) {
    const out = [];
    const st = [{ k: (base && base.k) || 'r', sc: 1, dy: 0, c: (base && base.c) || C_INK }];
    String(html).split(/(<[^>]+>)/).forEach((p) => {
      if (!p) return;
      const m = /^<(\/?)(\w+)/.exec(p);
      if (m) {
        const tg = m[2].toLowerCase(), top = st[st.length - 1];
        if (m[1]) { if (st.length > 1) st.pop(); return; }
        if (tg === 'br') { out.push({ br: true }); return; }
        if (tg === 'sub') st.push({ ...top, sc: top.sc * 0.72, dy: top.dy + 0.3 * top.sc });
        else if (tg === 'sup') st.push({ ...top, sc: top.sc * 0.72, dy: top.dy - 0.38 * top.sc });
        else if (tg === 'b' || tg === 'strong') st.push({ ...top, k: 'b' });
        else st.push({ ...top });
        return;
      }
      const s = p.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
      if (s) out.push({ ...st[st.length - 1], s });
    });
    return out;
  }

  // ---------------------------------------------------------------------
  // Lectura de la página (síncrona, con el tema claro y sin ocultar resultados)
  const color = (v) => {
    const m = /rgba?\(([^)]+)\)/.exec(v || '');
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (p.length > 3 && p[3] === 0) return null;
    return [p[0] / 255, p[1] / 255, p[2] / 255];
  };
  // mezcla con el blanco del papel (opacidad aproximada)
  const sobreBlanco = (c, a) => (c && a < 1 ? c.map((x) => 1 - (1 - x) * a) : c);

  const NO_PDF = 'button, .ui-pista, .nd-alt, .rv-pist, .rv-plan, .compr, .ndordt, .nd-inicio, .scctl, .scparte, .scsel, .sc-alcance, .conv, .vacia, title, .eqcab .conv';
  const INLINE = new Set(['span', 'sub', 'sup', 'b', 'strong', 'i', 'em', 'a', 'small', 'br', 'code', 'abbr']);

  function segsDe(el) {
    const out = [];
    const walk = (nd, sc, dy) => {
      nd.childNodes.forEach((c) => {
        if (c.nodeType === 3) {
          const v = c.nodeValue.replace(/\s+/g, ' ');
          if (!v) return;
          const cs = getComputedStyle(c.parentElement);
          out.push({ s: v, k: (parseInt(cs.fontWeight, 10) || 400) >= 600 ? 'b' : 'r', sc, dy, c: color(cs.color) || C_INK });
        } else if (c.nodeType === 1) {
          const tg = c.tagName.toLowerCase();
          if (c.matches(NO_PDF)) return;
          if (getComputedStyle(c).display === 'none') return;
          if (tg === 'br') out.push({ br: true });
          else if (tg === 'sub') walk(c, sc * 0.72, dy + 0.3 * sc);
          else if (tg === 'sup') walk(c, sc * 0.72, dy - 0.38 * sc);
          else if (tg === 'svg') { /* iconos dentro del texto: no */ } else walk(c, sc, dy);
        }
      });
    };
    walk(el, 1, 0);
    // sin espacios repetidos ni al principio
    const r = [];
    out.forEach((s) => {
      if (!s.br && r.length && !r[r.length - 1].br && /\s$/.test(r[r.length - 1].s) && /^\s/.test(s.s)) s = { ...s, s: s.s.replace(/^\s+/, '') };
      if (s.br || s.s) r.push(s);
    });
    while (r.length && !r[0].br && !r[0].s.trim()) r.shift();
    if (r.length && !r[0].br) r[0] = { ...r[0], s: r[0].s.replace(/^\s+/, '') };
    return r;
  }
  const soloEnLinea = (el) => [...el.querySelectorAll('*')].every((x) => INLINE.has(x.tagName.toLowerCase()) || x.closest('svg'));

  // Trazos de un SVG de la página, en píxeles de su ventana, con los estilos ya calculados.
  function capturarSVG(svg) {
    const caja = svg.getBoundingClientRect();
    const W = caja.width, H = caja.height;
    const ops = [];
    if (!W || !H) return null;
    const P = (M, x, y) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f];
    const escalaDe = (M) => Math.sqrt(Math.abs(M.a * M.d - M.b * M.c));
    const arcoACurvas = (x1, y1, rx, ry, phi, fA, fS, x2, y2) => {
      // conversión estándar de un arco elíptico a curvas de Bézier cúbicas
      const out = [];
      if (rx === 0 || ry === 0) return [['L', x2, y2]];
      const rad = phi * Math.PI / 180, cp = Math.cos(rad), sp = Math.sin(rad);
      const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
      rx = Math.abs(rx); ry = Math.abs(ry);
      const lam = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry);
      if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
      const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p, den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
      const co = (fA === fS ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
      const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
      const cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
      const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
      let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
      if (!fS && dt > 0) dt -= 2 * Math.PI;
      if (fS && dt < 0) dt += 2 * Math.PI;
      const nseg = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2)));
      const d = dt / nseg, k = 4 / 3 * Math.tan(d / 4);
      const pt = (t) => [cx + rx * cp * Math.cos(t) - ry * sp * Math.sin(t), cy + rx * sp * Math.cos(t) + ry * cp * Math.sin(t)];
      const dp = (t) => [-rx * cp * Math.sin(t) - ry * sp * Math.cos(t), -rx * sp * Math.sin(t) + ry * cp * Math.cos(t)];
      for (let i = 0; i < nseg; i++) {
        const a = t1 + i * d, b = a + d, A = pt(a), B = pt(b), dA = dp(a), dB = dp(b);
        out.push(['C', A[0] + k * dA[0], A[1] + k * dA[1], B[0] - k * dB[0], B[1] - k * dB[1], B[0], B[1]]);
      }
      return out;
    };
    const pathD = (d) => {
      const out = [];
      let i = 0, cmd = '', cur = [0, 0], st = [0, 0], lastC = null, lastQ = null;
      const ws = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; };
      const num = () => { ws(); const m = /^[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/.exec(d.slice(i)); if (!m) throw new Error('d'); i += m[0].length; return parseFloat(m[0]); };
      const flag = () => { ws(); const c = d[i]; i++; return c === '1'; };
      const more = () => { ws(); return i < d.length && /[-+.\d]/.test(d[i]); };
      try {
        while (i < d.length) {
          ws();
          if (i >= d.length) break;
          if (/[a-zA-Z]/.test(d[i])) cmd = d[i++];
          const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), R = (x, y) => (rel ? [cur[0] + x, cur[1] + y] : [x, y]);
          if (C === 'Z') { out.push(['Z']); cur = st; lastC = lastQ = null; continue; }
          do {
            if (C === 'M') { cur = st = R(num(), num()); out.push(['M', ...cur]); cmd = rel ? 'l' : 'L'; lastC = lastQ = null; break; }
            if (C === 'L') { cur = R(num(), num()); out.push(['L', ...cur]); lastC = lastQ = null; }
            else if (C === 'H') { const x = num(); cur = [rel ? cur[0] + x : x, cur[1]]; out.push(['L', ...cur]); lastC = lastQ = null; }
            else if (C === 'V') { const y = num(); cur = [cur[0], rel ? cur[1] + y : y]; out.push(['L', ...cur]); lastC = lastQ = null; }
            else if (C === 'C') { const a = R(num(), num()), b = R(num(), num()), c = R(num(), num()); out.push(['C', ...a, ...b, ...c]); lastC = b; lastQ = null; cur = c; }
            else if (C === 'S') { const a = lastC ? [2 * cur[0] - lastC[0], 2 * cur[1] - lastC[1]] : cur, b = R(num(), num()), c = R(num(), num()); out.push(['C', ...a, ...b, ...c]); lastC = b; lastQ = null; cur = c; }
            else if (C === 'Q' || C === 'T') {
              const q = C === 'Q' ? R(num(), num()) : (lastQ ? [2 * cur[0] - lastQ[0], 2 * cur[1] - lastQ[1]] : cur), c = R(num(), num());
              out.push(['C', cur[0] + 2 / 3 * (q[0] - cur[0]), cur[1] + 2 / 3 * (q[1] - cur[1]), c[0] + 2 / 3 * (q[0] - c[0]), c[1] + 2 / 3 * (q[1] - c[1]), ...c]);
              lastQ = q; lastC = null; cur = c;
            } else if (C === 'A') {
              const rx = num(), ry = num(), ph = num(), fA = flag(), fS = flag(), p = R(num(), num());
              out.push(...arcoACurvas(cur[0], cur[1], rx, ry, ph, fA, fS, p[0], p[1]));
              cur = p; lastC = lastQ = null;
            } else throw new Error('d');
          } while (more());
        }
      } catch (_) { /* lo leído hasta el error */ }
      return out;
    };
    const K = 0.5523;
    const elipse = (cx, cy, rx, ry) => [['M', cx + rx, cy], ['C', cx + rx, cy + K * ry, cx + K * rx, cy + ry, cx, cy + ry], ['C', cx - K * rx, cy + ry, cx - rx, cy + K * ry, cx - rx, cy], ['C', cx - rx, cy - K * ry, cx - K * rx, cy - ry, cx, cy - ry], ['C', cx + K * rx, cy - ry, cx + rx, cy - K * ry, cx + rx, cy], ['Z']];
    const num = (el, a) => parseFloat(el.getAttribute(a)) || 0;
    const walk = (el, op) => {
      for (const c of el.children) {
        const tg = c.tagName.toLowerCase();
        if (['title', 'desc', 'defs', 'style', 'metadata', 'clippath', 'mask', 'pattern', 'marker', 'symbol'].includes(tg)) continue;
        const cs = getComputedStyle(c);
        if (cs.display === 'none') continue;
        const op2 = op * (parseFloat(cs.opacity) || (cs.opacity === '0' ? 0 : 1));
        if (op2 <= 0.02) continue;
        if (tg === 'g' || tg === 'a') { walk(c, op2); continue; }
        if (cs.visibility === 'hidden') continue;
        const M = c.getCTM();
        if (!M) continue;
        if (tg === 'text') { texto(c, cs, M, op2); continue; }
        let g = null;
        if (tg === 'line') g = [['M', num(c, 'x1'), num(c, 'y1')], ['L', num(c, 'x2'), num(c, 'y2')]];
        else if (tg === 'path') g = pathD(c.getAttribute('d') || '');
        else if (tg === 'circle') { const r = num(c, 'r'); if (r > 0) g = elipse(num(c, 'cx'), num(c, 'cy'), r, r); }
        else if (tg === 'ellipse') g = elipse(num(c, 'cx'), num(c, 'cy'), num(c, 'rx'), num(c, 'ry'));
        else if (tg === 'rect') { const x = num(c, 'x'), y = num(c, 'y'), w = num(c, 'width'), h = num(c, 'height'); if (w > 0 && h > 0) g = [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']]; }
        else if (tg === 'polygon' || tg === 'polyline') {
          const v = (c.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number);
          g = [];
          for (let i = 0; i + 1 < v.length; i += 2) g.push([i ? 'L' : 'M', v[i], v[i + 1]]);
          if (tg === 'polygon') g.push(['Z']);
        }
        if (!g || !g.length) continue;
        const sc = escalaDe(M);
        const tr = g.map((q) => (q[0] === 'Z' ? q : q[0] === 'C' ? ['C', ...P(M, q[1], q[2]), ...P(M, q[3], q[4]), ...P(M, q[5], q[6])] : [q[0], ...P(M, q[1], q[2])]));
        const fill = cs.fill === 'none' ? null : sobreBlanco(color(cs.fill), op2 * (parseFloat(cs.fillOpacity) || 1));
        const stroke = cs.stroke === 'none' ? null : sobreBlanco(color(cs.stroke), op2 * (parseFloat(cs.strokeOpacity) || 1));
        const w = (parseFloat(cs.strokeWidth) || 1) * sc;
        const dash = cs.strokeDasharray && cs.strokeDasharray !== 'none' ? cs.strokeDasharray.split(/[\s,]+/).map((x) => parseFloat(x) * sc).filter((x) => x >= 0) : null;
        const cap = { butt: 0, round: 1, square: 2 }[cs.strokeLinecap] || 0, join = { miter: 0, round: 1, bevel: 2 }[cs.strokeLinejoin] || 0;
        ops.push({ t: 'p', g: tr, fill: tg === 'line' || tg === 'polyline' ? null : fill, stroke, w, dash: dash && dash.some((x) => x > 0) ? dash : null, cap, join });
      }
    };
    const texto = (t, cs, M, op) => {
      const fill = sobreBlanco(color(cs.fill), op * (parseFloat(cs.fillOpacity) || 1));
      if (!fill) return;
      const ancla = { middle: 0.5, end: 1 }[cs.textAnchor] || 0;
      let idx = 0;
      const total = t.getNumberOfChars();
      const nodos = [];
      const rec = (nd) => nd.childNodes.forEach((c) => { if (c.nodeType === 3) nodos.push(c); else if (c.nodeType === 1 && getComputedStyle(c).display !== 'none') rec(c); });
      rec(t);
      nodos.forEach((tn) => {
        const s = tn.nodeValue.replace(/\s+/g, ' ');
        const L = s.length;
        if (!L || idx >= total) { idx += L; return; }
        const pc = getComputedStyle(tn.parentElement);
        let p0;
        try {
          // el primer carácter que se dibuja (los espacios iniciales se pueden haber colapsado)
          let j = 0;
          while (j < L && s[j] === ' ') j++;
          if (j >= L) { idx += L; return; }
          const q = t.getStartPositionOfChar(Math.min(total - 1, idx + j));
          const rot = t.getRotationOfChar ? t.getRotationOfChar(Math.min(total - 1, idx + j)) : 0;
          let wB = 0;
          try { wB = t.getSubStringLength(idx + j, Math.min(L - j, total - idx - j)); } catch (_) { wB = 0; }
          p0 = { x: q.x, y: q.y, rot, wB, s: s.slice(j).replace(/\s+$/, '') };
        } catch (_) { idx += L; return; }
        idx += L;
        const sc = escalaDe(M);
        const [x, y] = P(M, p0.x, p0.y);
        const giro = Math.atan2(M.b, M.a) * 180 / Math.PI + (p0.rot || 0);
        ops.push({ t: 't', s: p0.s, x, y, size: (parseFloat(pc.fontSize) || 12) * sc, k: (parseInt(pc.fontWeight, 10) || 400) >= 600 ? 'b' : 'r', c: sobreBlanco(color(pc.fill), op) || fill, rot: giro, wB: p0.wB * sc, ancla });
      });
    };
    walk(svg, 1);
    return { W, H, ops };
  }

  // Bloques de un panel de la página: títulos, párrafos, ecuaciones, tablas y figuras.
  function bloques(el, out) {
    out = out || [];
    for (const c of el.children) {
      if (c.matches(NO_PDF)) continue;
      const cs = getComputedStyle(c);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const tg = c.tagName.toLowerCase();
      if (tg === 'h3' || tg === 'h4') { const s = segsDe(c); if (s.length) out.push({ t: 'h', segs: s, size: tg === 'h3' ? 11.5 : 9.8 }); }
      else if (tg === 'table') out.push(tabla(c));
      else if (tg === 'svg') { const f = capturarSVG(c); if (f) out.push({ t: 'figs', figs: [f] }); }
      else if (tg === 'figure') {
        const figs = [...c.querySelectorAll('svg')].filter((s) => !s.closest(NO_PDF) && !s.parentElement.closest('svg') && s.getClientRects().length && getComputedStyle(s).visibility !== 'hidden').map(capturarSVG).filter(Boolean);
        if (figs.length) out.push({ t: 'figs', figs });
        const cap = c.querySelector(':scope > figcaption');
        if (cap && getComputedStyle(cap).display !== 'none') { const s = segsDe(cap); if (s.length) out.push({ t: 'p', segs: s.map((q) => ({ ...q, c: C_MUT })), size: 7.6, centro: true }); }
      } else if (c.matches('.conesq') && c.querySelector(':scope > figure')) {
        const a = [], b = [];
        [...c.children].forEach((h) => { if (h.tagName.toLowerCase() === 'figure') bloques({ children: [h] }, b); else if (!h.matches(NO_PDF)) { if (h.children.length && !soloEnLinea(h)) bloques(h, a); else bloques({ children: [h] }, a); } });
        out.push({ t: 'cols', a, b });
      } else if (soloEnLinea(c)) {
        const eq = c.classList.contains('eq');
        let s;
        if (eq) { s = []; [...c.children].forEach((h, i) => { if (h.matches(NO_PDF)) return; const q = segsDe(h); if (i && q.length && s.length) s.push({ s: ' ', k: 'r', sc: 1, dy: 0, c: C_INK }); s.push(...q); }); }
        else s = segsDe(c);
        if (s.length) out.push({ t: eq ? 'eq' : 'p', segs: s, size: eq ? 9 : 8.8, res: eq && c.classList.contains('res') });
      } else bloques(c, out);
    }
    return out;
  }
  function tabla(t) {
    const filas = [...t.rows].map((tr) => [...tr.cells].map((td) => ({ segs: segsDe(td), th: td.tagName === 'TH', der: /right|end/.test(getComputedStyle(td).textAlign) })));
    return { t: 'tabla', filas };
  }

  // Figura SVG (texto) dibujada fuera de la vista para copiarla.
  function capturarTexto(svgTexto, ancho, alto) {
    const d = document.createElement('div');
    d.style.cssText = `position:fixed;left:-10000px;top:0;width:${ancho}px;height:${alto}px;visibility:visible;color-scheme:light`;
    d.innerHTML = svgTexto.replace(/^<\?xml[^>]*>\s*/, '');
    const s = d.querySelector('svg');
    s.setAttribute('width', ancho);
    s.setAttribute('height', alto);
    document.body.appendChild(d);
    try { return capturarSVG(s); } finally { d.remove(); }
  }

  // Lee de la página todo lo que va al PDF. Debe llamarse con la página en el estado del
  // ejercicio (paneles pintados); cambia el tema a claro y descubre los resultados solo
  // mientras dura la lectura (en la misma tarea: no se llega a ver).
  function capturar(o) {
    const root = document.documentElement, body = document.body;
    const tema = root.dataset.theme, oculto = body.classList.contains('hideres');
    root.dataset.theme = 'light';
    body.classList.remove('hideres');
    try {
      const A = raiz.EA.Archivos;
      const k = raiz.EA.Modelo.caja(o.estado) || { x0: 0, x1: 1, y0: 0, y1: 1 };
      const W = (k.x1 - k.x0) * A.MM_POR_M + 50, H = (k.y1 - k.y0) * A.MM_POR_M + 50;
      const esc = Math.min(4, 620 / W, 520 / H);
      const datos = { ...o };
      datos.figEnunciado = capturarTexto(A.svgEstructura(o.estado, null, o.nombre, { sinMetadatos: true }), W * esc, H * esc);
      if (o.sel.T && o.resultados) datos.figFinal = capturarTexto(A.svgEstructura(o.estado, null, o.nombre, { sinMetadatos: true, resultados: o.resultados }), W * esc, H * esc);
      const $ = (s) => document.querySelector(s);
      if (o.sel.R) datos.R = [...document.querySelectorAll('#res .eqbox, #res .rfbox')].flatMap((b) => bloques({ children: [b] }));
      if (o.sel.N) datos.N = [...document.querySelectorAll('#nudos .ndplan, #nudos .ndpasos')].flatMap((b) => bloques({ children: [b] }));
      if (o.sel.S) datos.S = [...document.querySelectorAll('#secciones .scplan, #secciones .scfig, #secciones .scpasos')].flatMap((b) => bloques({ children: [b] }));
      if (o.sel.T) { const t = $('#res .resg > .box table'); datos.T = t ? [tabla(t)] : []; }
      return datos;
    } finally {
      if (tema === undefined) delete root.dataset.theme; else root.dataset.theme = tema;
      if (oculto) body.classList.add('hideres');
    }
  }

  // ---------------------------------------------------------------------
  // Composición del PDF
  function componer(d) {
    const doc = new PdfDoc(), L = 18, CW = 174, TOP = 18, BOT = 281, pt = 25.4 / 72;
    let y = 0;
    const newPage = () => { doc.addPage(); y = TOP; };
    const ensure = (h) => { if (y + h > BOT) newPage(); };
    const libre = () => BOT - y;

    // figura: trazos en px → mm, con origen (x0, y0) y escala s
    const dibujarFig = (f, x0, y0, s) => {
      f.ops.forEach((q) => {
        if (q.t === 'p') {
          const g = q.g.map((c) => (c[0] === 'Z' ? c : c[0] === 'C' ? ['C', x0 + c[1] * s, y0 + c[2] * s, x0 + c[3] * s, y0 + c[4] * s, x0 + c[5] * s, y0 + c[6] * s] : [c[0], x0 + c[1] * s, y0 + c[2] * s]));
          doc.path(g, { stroke: q.stroke, fill: q.fill, w: q.w * s, dash: q.dash ? q.dash.map((v) => v * s) : null, cap: q.cap, join: q.join });
        } else {
          const size = q.size * s / pt;
          let x = x0 + q.x * s, yy = y0 + q.y * s;
          if (q.ancla && q.wB) {
            const dw = (q.wB * s - doc.width(q.s, size, q.k)) * q.ancla, a = (q.rot || 0) * Math.PI / 180;
            x += dw * Math.cos(a); yy += dw * Math.sin(a);
          } else if (q.wB && !q.ancla) { /* inicio: sin ajuste */ }
          doc.text(q.s, x, yy, size, q.k, q.c, q.rot);
        }
      });
    };
    // varias figuras en fila, en un ancho w y un alto máximo hmax: { h, draw(x, y) }
    const filaFigs = (figs, w, hmax, smax) => {
      const gap = 4, tw = figs.reduce((a, f) => a + f.W, 0);
      let s = Math.min((w - gap * (figs.length - 1)) / tw, smax || (w > 120 ? 0.2 : 0.3));   // como mucho 0,2 mm por px a todo el ancho (0,3 en una columna)
      const hpx = Math.max(...figs.map((f) => f.H));
      if (hpx * s > hmax) s = hmax / hpx;
      const ancho = tw * s + gap * (figs.length - 1);
      return { h: hpx * s, draw: (x, yy) => { let xx = x + (w - ancho) / 2; figs.forEach((f) => { dibujarFig(f, xx, yy + (hpx - f.H) * s / 2, s); xx += f.W * s + gap; }); } };
    };
    // medida y dibujo de un bloque en un ancho w: { h, draw(x, y) }
    const medir = (b, w) => {
      if (b.t === 'h' || b.t === 'p' || b.t === 'eq') {
        const size = b.size, ind = b.t === 'eq' ? 3 : 0, lh = size * (b.t === 'h' ? 1.3 : 1.42) * pt;
        const segs = b.t === 'eq' && b.res ? b.segs.map((q) => ({ ...q, k: 'b' })) : b.segs;
        const lines = richLines(doc, segs, size, w - ind);
        const sobre = b.t === 'h' ? size * pt * (b.size > 11 ? 1.1 : 0.8) : b.t === 'p' ? 1.2 : 0.5;
        return { h: sobre + lines.length * lh + (b.t === 'h' ? 1 : 0), lineas: lines.length, draw: (x, yy) => { let q = yy + sobre; lines.forEach((ln) => { q += lh; drawRich(doc, ln, b.centro ? x + (w - lineW(doc, ln, size)) / 2 : x + ind, q - lh * 0.22, size); }); } };
      }
      if (b.t === 'figs') { const r = filaFigs(b.figs, w, b.hmax || 95, b.smax); return { h: r.h + 3, draw: (x, yy) => r.draw(x, yy + 1.5) }; }
      if (b.t === 'tabla') return medirTabla(b, w);
      if (b.t === 'cols') {
        const wb = Math.min(76, w * 0.44), wa = w - wb - 5;
        const A = b.a.map((q) => medir(q, wa)), B = b.b.map((q) => medir(q, wb));
        const ha = A.reduce((s, q) => s + q.h, 0), hb = B.reduce((s, q) => s + q.h, 0);
        return { h: Math.max(ha, hb) + 3, cols: true, A, B, wa, wb, draw: (x, yy) => { doc.line(x, yy, x + w, yy, 0.15, C_LINE); let q = yy + 1; A.forEach((m) => { m.draw(x, q); q += m.h; }); q = yy + 2; B.forEach((m) => { m.draw(x + wa + 5, q); q += m.h; }); } };
      }
      if (b.t === 'sp') return { h: b.h, draw: () => {} };
      return { h: 0, draw: () => {} };
    };
    const medirTabla = (b, w) => {
      const fs = 8.4, lh = fs * 1.32 * pt, nc = Math.max(...b.filas.map((f) => f.length));
      const cw = colAnchos(b, w), tw = cw.reduce((a, v) => a + v, 0);
      void nc;
      const filas = b.filas.map((f) => { const ls = f.map((c, j) => richLines(doc, c.th ? c.segs.map((q) => ({ ...q, k: 'b', c: C_MUT })) : c.segs, fs, cw[j] - 2.4)); return { f, ls, h: Math.max(1, ...ls.map((l) => l.length)) * lh + 2.4 }; });
      const h = filas.reduce((a, r) => a + r.h, 0) + 3;
      return { h, filas, tabla: true, draw: (x, yy) => { dibujarFilas(filas, cw, x + (w - tw) / 2, yy + 1.5, tw, fs, lh); } };
    };
    const dibujarFilas = (filas, cw, x0, yy, tw, fs, lh) => {
      filas.forEach((r) => {
        if (r.f.some((c) => c.th)) doc.rect(x0, yy, tw, r.h, C_BG);
        let x = x0;
        r.ls.forEach((l, j) => {
          l.forEach((ln, k2) => { const wv = lineW(doc, ln, fs); drawRich(doc, ln, r.f[j] && r.f[j].der ? x + cw[j] - 1.2 - wv : x + 1.2, yy + 1.2 + fs * pt * 0.95 + k2 * lh, fs); });
          x += cw[j];
        });
        yy += r.h;
        doc.line(x0, yy, x0 + tw, yy, 0.15, C_LINE);
      });
    };
    // coloca una lista de bloques con saltos de página: un bloque de pasos (texto + croquis)
    // no se parte; un párrafo largo o una tabla larga, sí.
    const colocar = (lista, w, x) => {
      x = x || L;
      for (let i = 0; i < lista.length; i++) {
        const b = lista[i];
        const m = medir(b, w);
        // un título va con lo que le sigue
        const sig = b.t === 'h' && lista[i + 1] ? Math.min(medir(lista[i + 1], w).h, 40) : 0;
        if (m.h + sig <= libre()) { m.draw(x, y); y += m.h; continue; }
        if (m.h + sig <= BOT - TOP && !m.tabla) { newPage(); m.draw(x, y); y += m.h; continue; }
        // demasiado alto para una página
        if (m.tabla) {
          const fs = 8.4, lh = fs * 1.32 * pt, cw = colAnchos(b, w), tw = cw.reduce((a, v) => a + v, 0), x0 = x + (w - tw) / 2;
          const cab = m.filas.filter((r) => r.f.some((c) => c.th));
          y += 1.5;
          m.filas.forEach((r) => {
            if (cab.includes(r)) { if (y + r.h > BOT) newPage(); dibujarFilas([r], cw, x0, y, tw, fs, lh); y += r.h; return; }
            if (y + r.h > BOT) { newPage(); dibujarFilas(cab, cw, x0, y, tw, fs, lh); y += cab.reduce((a, q) => a + q.h, 0); }
            dibujarFilas([r], cw, x0, y, tw, fs, lh);
            y += r.h;
          });
          y += 1.5;
        } else if (m.cols) {
          // texto y croquis uno debajo del otro
          colocar(b.a, w, x);
          colocar(b.b, w, x);
        } else if (b.t === 'figs') { newPage(); const r = filaFigs(b.figs, w, BOT - TOP - 4); r.draw(x, y); y += r.h + 3; }
        else {
          // párrafo muy largo: línea a línea
          const size = b.size || 9, lh = size * 1.42 * pt;
          richLines(doc, b.segs, size, w).forEach((ln) => { ensure(lh); y += lh; drawRich(doc, ln, x, y - lh * 0.22, size); });
          y += 1;
        }
      }
    };
    const colAnchos = (b, w) => {
      const fs = 8.4, nc = Math.max(...b.filas.map((f) => f.length)), a = [];
      for (let j = 0; j < nc; j++) a.push(Math.max(14, ...b.filas.map((f) => (f[j] ? lineW(doc, f[j].segs, fs) + 4 : 0))));
      const tot = a.reduce((s, v) => s + v, 0), k = tot > w ? w / tot : 1;
      return a.map((v) => v * k);
    };

    const P = (html, size, o) => ({ t: 'p', segs: htmlSegs(html, o), size: size || 9.3 });
    const H = (txt, size) => ({ t: 'h', segs: plano(txt, { k: 'b' }), size: size || 11.5 });

    // cabecera
    newPage();
    doc.text(_t('Fundamentos Físicos para la Arquitectura 1 · Escuela Técnica Superior de Arquitectura · Universidade da Coruña'), L, y, 7.5, 'r', C_MUT);
    y += 8;
    doc.text(_t('Estructuras articuladas planas'), L, y, 15, 'b', C_INK);
    y += 6.5;
    if (d.titulo) { colocar([{ t: 'p', segs: plano(d.titulo), size: 10.5 }], CW); }
    y += 1.5;
    doc.line(L, y, L + CW, y, 0.4, C_LINE);
    y += 3;
    // enunciado
    const en = [H(_t('Enunciado'), 12.5)];
    en.push(P(d.enunciado || _t('La figura muestra una estructura articulada plana, con sus apoyos y sus cargas aplicadas en los nudos. Las cotas están en m y las cargas en kN.'), 9.5));
    en.push({ t: 'figs', figs: [d.figEnunciado], hmax: 125, smax: 0.3 });
    colocar(en, CW);
    // datos
    colocar([{ t: 'tabla', filas: d.datos }], CW);
    if (d.aclaraciones && d.aclaraciones.length) colocar([{ t: 'p', segs: htmlSegs('<b>' + _t('Aclaraciones docentes') + ':</b> ' + d.aclaraciones.join(' · '), { c: C_MUT }), size: 8 }], CW);
    if (d.pide && d.pide.length) {
      colocar([H(_t('Se pide:'), 11)], CW);
      d.pide.forEach((q, i) => {
        const m = medir({ t: 'p', segs: htmlSegs(q), size: 9.5 }, CW - 6);
        ensure(m.h);
        doc.text((i + 1) + '.', L, y + 1.2 + 9.5 * 1.42 * pt * 0.78, 9.5, 'b', C_INK);
        m.draw(L + 6, y);
        y += m.h;
      });
    }
    // solución
    const bloquesSol = [];
    if (d.R) bloquesSol.push([_t('Reacciones y ecuaciones de equilibrio'), d.R]);
    if (d.N) bloquesSol.push([_t('Método de los nudos'), d.N]);
    if (d.S) bloquesSol.push([_t('Método de las secciones'), d.S]);
    if (d.T) bloquesSol.push([_t('Tabla de axiles y esquema final'), d.T.concat(d.figFinal ? [{ t: 'figs', figs: [d.figFinal], hmax: 125, smax: 0.3 }, { t: 'p', segs: htmlSegs(d.leyenda || '', { c: C_MUT }), size: 8, centro: true }] : [])]);
    if (bloquesSol.length) {
      y += 3; ensure(40); y += 3;
      doc.line(L, y, L + CW, y, 0.4, C_LINE);
      colocar([H(_t('Resultados'), 12.5)], CW);
      bloquesSol.forEach(([tit, lista], i) => {
        colocar([{ t: 'h', segs: plano((i + 1) + '. ' + tit, { k: 'b', c: C_P }), size: 11.5 }], CW);
        colocar(lista.filter((b) => !(b.t === 'h' && b.size > 11 && plano(tit)[0].s === b.segs.map((q) => q.s).join(''))), CW);
      });
      y += 3;
      colocar([{ t: 'p', segs: plano(_t('Los cálculos se hacen con todos los decimales; los valores escritos se redondean.'), { c: C_MUT }), size: 8 }], CW);
    }
    // pie
    const tot = doc.count(), fecha = new Date().toLocaleDateString(d.locale || 'es-ES');
    for (let i = 0; i < tot; i++) {
      doc.setPage(i);
      const ft = _t('Estructuras articuladas planas') + (d.version ? ' ' + d.version : '') + ' · ' + _t('generado el {0}', fecha), pg = _t('Página {0} de {1}', i + 1, tot);
      doc.line(L, 287, L + CW, 287, 0.2, C_LINE);
      doc.text(ft, L, 291.5, 7, 'r', C_MUT);
      doc.text(pg, L + CW - doc.width(pg, 7), 291.5, 7, 'r', C_MUT);
    }
    const A = raiz.EA.Archivos;
    return { bytes: doc.build(_t('Estructuras articuladas planas') + (d.titulo ? ' · ' + d.titulo : ''), 'Estructuras articuladas planas'), fn: _t('ejercicio') + '_' + A.nombreArchivo(d.nombre, _t('estructura')) + (d.sel && Object.values(d.sel).some(Boolean) ? '' : '_' + _t('enunciado')) + '.pdf', paginas: tot };
  }

  const PDF = { PdfDoc, capturar, componer, capturarSVG, htmlSegs, richLines };
  raiz.EA = raiz.EA || {};
  raiz.EA.PDF = PDF;
  if (typeof module !== 'undefined' && module.exports) module.exports = PDF;
})(typeof window !== 'undefined' ? window : globalThis);
