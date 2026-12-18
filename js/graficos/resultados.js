/* =====================================================================
   Estructuras articuladas planas · Representación de los resultados
   · Capa del dibujo de la estructura (la usa el editor como «superposición»):
     color y grosor de cada barra según su axil, valores, marca de las barras
     nulas y reacciones con su sentido real.
   · Tabla compacta de esfuerzos y procedimiento del equilibrio global, con un
     croquis de la estructura libre en el que las reacciones se dibujan en el
     sentido supuesto (el mismo que en las ecuaciones).
   Solo presenta: los valores llegan calculados por el motor (Calculo) y el
   procedimiento ordenado por la parte docente (Equilibrio). El redondeo a dos
   decimales es solo de presentación.
   Convenio gráfico (coherente con la aplicación de diagramas de esfuerzos):
     tracción  ⊕  color del axil N de aquella aplicación (verde azulado, --v);
     compresión ⊖ color de contraste de su paleta (rojo anaranjado, --u);
     nula      gris, trazo discontinuo y dos rayitas cruzando la barra;
     reacciones en su color propio (--re).
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));
  const _dec = () => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.dec() : ',');

  const M = raiz.EA.Modelo || require('../editor/modelo.js');
  const S = raiz.EA.Svg || require('./svg.js');
  const r2 = S.r2;

  const GROSOR_MIN = 2.5;   // px: barra con el menor esfuerzo no nulo (o nula)
  const GROSOR_MAX = 13;    // px: barra con el mayor |N|
  const MARCA = { traccion: '⊕', compresion: '⊖', nulo: '0' };
  const ESTADO = { traccion: _t('Tracción'), compresion: _t('Compresión'), nulo: _t('Nula') };

  // Axil con signo y dos decimales. Un esfuerzo no nulo que con dos decimales
  // se vería 0,00 se escribe con las cifras necesarias (nunca «0,00»).
  function fmtN(v, estado) {
    if (estado === 'nulo' || v === 0) return S.num(0);
    const a = Math.abs(v);
    let t;
    if (a >= 0.005) t = S.num(a);   // mismo redondeo que el resto de la aplicación
    else if (a >= 1e-6) t = a.toFixed(Math.min(8, Math.ceil(-Math.log10(a)) + 1));
    else {
      const [m, ex] = a.toExponential(1).split('e');
      t = `${m}·10${String(Number(ex)).replace('-', '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])}`;
    }
    return (v > 0 ? '+' : '−') + t.replace('.', _dec());
  }

  // Valor sin signo con dos decimales (para módulos de reacciones).
  const fmtAbs = (v) => S.num(Math.abs(v));

  // Nombre con subíndice: RAx → R<sub>Ax</sub> (HTML) o con tspan (SVG).
  const htmlR = (n) => `R<sub>${S.esc(n.slice(1))}</sub>`;
  const svgR = (n) => `R<tspan class="sub" dy="4">${S.esc(n.slice(1))}</tspan><tspan dy="-4"></tspan>`;

  // ---------------------------------------------------------------------
  // Capa del dibujo
  // r: resultado de Calculo.calcular; op: { mostrar, colores, valores, grosor }
  function superposicion(e, r, op) {
    if (!op.mostrar || !r || !r.valido) return null;
    const porId = new Map(r.barras.map((b) => [b.id, b]));
    const nmax = Math.max(0, ...r.barras.map((b) => Math.abs(b.N)));
    const pend = [];   // rótulos de las reacciones, que se colocan al final
    const ancho = (N) => (nmax > 0 ? GROSOR_MIN + (GROSOR_MAX - GROSOR_MIN) * Math.abs(N) / nmax : GROSOR_MIN);
    return {
      barra(b) {
        const x = porId.get(b.id);
        if (!x) return null;
        return {
          cls: op.colores ? 'est-' + x.estado : 'est-neutro',
          ancho: op.grosor ? (x.estado === 'nulo' ? GROSOR_MIN : ancho(x.N)) : null
        };
      },
      // valor del axil, debajo del nombre de la barra (con su signo y kN)
      valorBarra(b) {
        const x = porId.get(b.id);
        if (!x || !op.valores) return null;
        const v = fmtN(x.N, x.estado);
        return { txt: `${v} kN`, cls: 'nval' + (op.colores ? ' est-' + x.estado : ''), titulo: `Barra ${x.nombre}: N = ${v} kN (${ESTADO[x.estado].toLowerCase()})` };
      },
      reacciones(ed) { pend.length = 0; return `<g class="resultados">${capaReacciones(ed, e, r, pend)}</g>`; },
      capa(ed) { return capa(ed, e, r, op, porId, pend); }
    };
  }

  // Capa de resultados sobre la estructura: marca de las barras nulas y, si algún valor no
  // cabe a la escala del dibujo, una nota que lo dice. (Los valores se escriben debajo del
  // nombre de cada barra: los coloca el editor con valorBarra; las reacciones, con
  // capaReacciones, antes que los nombres.)
  function capa(ed, e, r, op, porId, pend) {
    let g = '<g class="resultados"><g class="reacciones">' + pend.map((f) => f()).join('') + '</g>';
    e.barras.forEach((b) => {
      const x = porId.get(b.id);
      if (!x || x.estado !== 'nulo') return;
      const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
      const x1 = ed.X(A.x), y1 = ed.Y(A.y), x2 = ed.X(B.x), y2 = ed.Y(B.y);
      const L = Math.hypot(x2 - x1, y2 - y1) || 1;
      if (L > 30) g += marcaNula((x1 + x2) / 2, (y1 + y2) / 2, [(x2 - x1) / L, (y2 - y1) / L], [-(y2 - y1) / L, (x2 - x1) / L]);
    });
    const omitidas = ed._omitidas || [];
    if (omitidas.length) {
      let t = _t('Sin sitio a esta escala: {0}. Amplía (+), pulsa la barra o mira la tabla.', omitidas.join(', '));
      if (t.length * 6.4 > ed.W - 16) t = _t('{0} valores sin sitio. Amplía (+) o mira la tabla.', omitidas.length);
      g += `<text x="8" y="${r2(ed.H - 8)}" class="nota-res">${S.esc(t)}</text>`;
    }
    return g + '</g>';
  }

  // Área total de la caja c que pisa lo ya dibujado (0: libre).
  function solape(ed, c, excluir) {
    return (ed.ocupado || []).reduce((t, o) => (excluir && excluir(o) ? t : t + Math.max(0, Math.min(c.x1, o.x1) - Math.max(c.x0, o.x0)) * Math.max(0, Math.min(c.y1, o.y1) - Math.max(c.y0, o.y0))), 0);
  }

  // Dos rayitas cruzando la barra (como en la aplicación de diagramas): barra que no trabaja.
  function marcaNula(mx, my, t, n) {
    const h = 8;
    let o = '';
    [-4, 4].forEach((d) => {
      const cx = mx + t[0] * d, cy = my + t[1] * d;
      const a = [cx - n[0] * h - t[0] * h * 0.55, cy - n[1] * h - t[1] * h * 0.55];
      const b = [cx + n[0] * h + t[0] * h * 0.55, cy + n[1] * h + t[1] * h * 0.55];
      o += `<line x1="${r2(a[0])}" y1="${r2(a[1])}" x2="${r2(b[0])}" y2="${r2(b[1])}" class="nula-marca"/>`;
    });
    return `<g class="nula">${o}</g>`;
  }

  // Reacciones: flecha hacia el nudo en su sentido real; rótulo con el módulo.
  // Las flechas se dibujan antes que los nombres y valores de las barras (su posición es
  // fija); sus rótulos se colocan al final, en el hueco que quede (etiquetas()).
  function capaReacciones(ed, e, r, pendientes) {
    let g = '<g class="reacciones">';
    const tol = 1e-9 * Math.max(1, ...r.reacciones.map((u) => Math.abs(u.valor)));
    r.reacciones.forEach((u) => {
      const ap = M.apoyo(e, u.apoyo);
      const nd = ap && M.nudo(e, ap.nudo);
      if (!nd) return;
      const X = ed.X(nd.x), Y = ed.Y(nd.y);
      if (Math.abs(u.valor) <= tol) {
        // reacción nula: sin flecha, solo el rótulo «= 0» junto al apoyo (que se vea que se
        // ha calculado y vale cero)
        pendientes.push(() => {
          const txt = `${u.nombre} = 0`, w = 7.4 * txt.length, h = 18;
          let c = null, mejor = Infinity;
          const px0 = X + 34 + w / 2, py0 = Y + 30;
          for (let dy = -40; dy <= 64; dy += 8) {
            for (let dx = -(w / 2 + 60); dx <= w / 2 + 60; dx += 8) {
              const cx = X + dx, cy = Y + dy;
              const k = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
              const fuera = k.x0 < 2 || k.y0 < 2 || k.x1 > ed.W - 2 || k.y1 > ed.H - 2;
              const v = (fuera ? 1e9 : 0) + solape(ed, k) + (ed.cortaBarra && ed.cortaBarra(k, null) ? 1e6 : 0) + 0.01 * Math.hypot(cx - px0, cy - py0);
              if (v < mejor) { mejor = v; c = k; }
            }
          }
          ed.ocupar(c.x0, c.y0, c.x1, c.y1);
          return `<text x="${r2((c.x0 + c.x1) / 2)}" y="${r2((c.y0 + c.y1) / 2 + 5)}" text-anchor="middle" class="reac-t nula-t">${svgR(u.nombre)} = 0</text>`;
        });
        return;
      }
      // dirección real en pantalla (y hacia abajo)
      const f = Math.hypot(u.fx, u.fy);
      const d = { x: u.fx / f, y: -u.fy / f };
      const gap = 9, largo = 46;
      // La flecha va en el sentido real. Por defecto empuja hacia el nudo (cola fuera, punta
      // junto al nudo); si así cae sobre una barra u otro símbolo, se dibuja tirando desde el
      // nudo (misma fuerza, misma línea de acción, mismo sentido).
      const empuja = { xt: X - d.x * (gap + largo), yt: Y - d.y * (gap + largo), xp: X - d.x * gap, yp: Y - d.y * gap };
      const tira = { xt: X + d.x * gap, yt: Y + d.y * gap, xp: X + d.x * (gap + largo), yp: Y + d.y * (gap + largo) };
      const cajaF = (f) => ({ x0: Math.min(f.xt, f.xp) - 3, y0: Math.min(f.yt, f.yp) - 3, x1: Math.max(f.xt, f.xp) + 3, y1: Math.max(f.yt, f.yp) + 3 });
      const coste = (c, barras, sin) => solape(ed, c, sin) + (barras && ed.cortaBarra && ed.cortaBarra(c, null) ? 1e6 : 0);
      // la flecha puede atravesar el símbolo de su propio apoyo (lo que ocupa el punto bajo el nudo)
      const propio = (o) => { const qx = X - d.x * 20, qy = Y - d.y * 20; return qx >= o.x0 && qx <= o.x1 && qy >= o.y0 && qy <= o.y1; };
      const fl = coste(cajaF(empuja), true, propio) <= coste(cajaF(tira), true) ? empuja : tira;
      const { xt, yt, xp, yp } = fl;
      g += S.flecha(xt, yt, xp, yp, 'reac', 11);
      const cf = cajaF(fl);
      ed.ocupar(cf.x0 - 1, cf.y0 - 1, cf.x1 + 1, cf.y1 + 1);
      pendientes.push(() => {
      const txt = `${u.nombre} = ${fmtAbs(u.valor)} kN`;
      const w = 7.4 * txt.length, h = 18;
      // rótulo junto al extremo libre de la flecha (la cola si empuja, la punta si tira)
      const ex = fl === empuja ? xt : xp, ey = fl === empuja ? yt : yp;
      const sx = fl === empuja ? -d.x : d.x, sy = fl === empuja ? -d.y : d.y;
      // Posición preferida: más allá del extremo libre, en la dirección de la flecha. Si está
      // ocupada, se busca en una malla alrededor del extremo la caja libre más cercana a ella
      // (si ninguna lo está, la que menos pisa).
      const px0 = ex + sx * (8 + w / 2), py0 = ey + sy * 14;
      let c = null, mejor = Infinity;
      const probar = (cx, cy) => {
        const k = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
        const fuera = k.x0 < 2 || k.y0 < 2 || k.x1 > ed.W - 2 || k.y1 > ed.H - 2;
        const v = (fuera ? 1e9 : 0) + coste(k, true) + 0.01 * Math.hypot(cx - px0, cy - py0);
        if (v < mejor) { mejor = v; c = k; }
      };
      probar(px0, py0);
      if (mejor > 0.5) {
        for (let dy = -56; dy <= 56; dy += 8) for (let dx = -(w / 2 + 40); dx <= w / 2 + 40; dx += 8) probar(ex + dx, ey + dy);
      }
      ed.ocupar(c.x0, c.y0, c.x1, c.y1);
      return `<text x="${r2((c.x0 + c.x1) / 2)}" y="${r2((c.y0 + c.y1) / 2 + 5)}" text-anchor="middle" class="reac-t">${svgR(u.nombre)} = ${fmtAbs(u.valor)} kN</text>`;
      });
    });
    return g + '</g>';
  }

  // ---------------------------------------------------------------------
  // Leyenda (HTML) según las opciones activas.
  function leyenda(op) {
    if (!op.mostrar) return '';
    const it = [];
    if (op.colores) {
      it.push('<span class="lg-i"><svg viewBox="0 0 34 12" aria-hidden="true"><line x1="2" y1="6" x2="32" y2="6" class="lg-b est-traccion"/></svg>' + _t('Tracción (N &gt; 0)') + '</span>');
      it.push('<span class="lg-i"><svg viewBox="0 0 34 12" aria-hidden="true"><line x1="2" y1="6" x2="32" y2="6" class="lg-b est-compresion"/></svg>' + _t('Compresión (N &lt; 0)') + '</span>');
      it.push('<span class="lg-i"><svg viewBox="0 0 34 16" aria-hidden="true"><line x1="2" y1="8" x2="32" y2="8" class="lg-b est-nulo"/><line x1="12" y1="2" x2="18" y2="14" class="nula-marca"/><line x1="18" y1="2" x2="24" y2="14" class="nula-marca"/></svg>' + _t('Nula (N = 0)') + '</span>');
    }
    if (op.grosor) it.push(_t('<span class="lg-i">Grosor proporcional a |N| (no a la sección)</span>'));
    it.push(_t('<span class="lg-i"><svg viewBox="0 0 34 12" aria-hidden="true"><line x1="2" y1="6" x2="24" y2="6" class="reac"/><path d="M32 6L23 2.5L23 9.5Z" class="reac punta"/></svg>Reacción, en su sentido real</span>'));
    return it.join('');
  }

  // ---------------------------------------------------------------------
  // Tabla compacta de esfuerzos (filas que se pueden pulsar).
  function tabla(r, seleccion) {
    const filas = r.barras.map((x) => `<tr data-barra="${x.id}" tabindex="0" class="${x.id === seleccion ? 'sel' : ''}"><td>${S.esc(x.nombre)}</td><td class="v"><span class="rv">${fmtN(x.N, x.estado)}</span></td><td class="est-t est-${x.estado}"><span class="rv"><span aria-hidden="true">${MARCA[x.estado]}</span> ${ESTADO[x.estado]}</span></td></tr>`).join('');
    return `<table class="tab tabn"><thead><tr><th>${_t('Barra')}</th><th class="v">N (kN)</th><th>${_t('Estado')}</th></tr></thead><tbody>${filas}</tbody></table>`;
  }

  // ---------------------------------------------------------------------
  // Equilibrio global: ecuaciones y croquis.
  const valR = (v) => (v < 0 ? `(${S.num(v)})` : S.num(v));

  // Escribe una ecuación: «lhs = 0:  términos = 0». sustituir(u): ¿se escribe el valor de la
  // reacción u en lugar de su nombre? (las ya calculadas en pasos anteriores, o todas).
  function linea(eq, sustituir, mostrarLhs) {
    const sust = typeof sustituir === 'function' ? sustituir : sustituir === 'num' ? () => true : () => false;
    const partes = eq.terminos.map((t, i) => {
      const s = t.inc && sust(t.inc)
        ? t.simb.replace(/\{([^}]+)\}/g, () => valR(t.inc.valor))
        : t.simb.replace(/\{([^}]+)\}/g, (m0, n) => htmlR(n));
      const neg = t.signo < 0;
      return (neg ? (i ? ' − ' : '−') : (i ? ' + ' : '')) + s;
    });
    const cuerpo = partes.join('') || '0';
    const lhs = `${eq.lhs} = 0:`;
    return `<div class="eq"><span class="eql"${mostrarLhs ? '' : ' style="visibility:hidden" aria-hidden="true"'}>${lhs}</span> <span class="rv">${cuerpo} = 0</span></div>`;
  }

  function resueltas(us) {
    return us.map((u) => `<div class="eq res"><span class="eql">${htmlR(u.nombre)} =</span> <span class="rv">${S.num(u.valor)} kN</span></div>`).join('');
  }

  function equilibrioHTML(e, r, p) {
    const D = p.datos;
    let h = '';
    // componentes de las cargas
    if (D.cargas.length) {
      h += _t('<p class="eqn">Componentes de las cargas (x →, y ↑): ') + D.cargas.map((f) =>
        _t('{0} en {1}: F<sub>x</sub> = {2}, F<sub>y</sub> = {3} kN', S.subindice(f.nombre), S.esc(f.nudo), S.num(f.fx), S.num(f.fy))).join(' · ') + '.</p>';
    } else h += _t('<p class="eqn">No hay cargas: todas las reacciones son nulas.</p>');
    if (p.metodo === 'cuerpos') return h + (raiz.EA.CuerposG || require('./cuerpos.js')).html(e, r, p, { esquema, doble, linea });
    if (p.metodo === 'conjunto') {
      h += _t('<p class="eqn"><b>Las reacciones no se pueden obtener solo con el equilibrio global:</b> hay r = {0} reacciones y solo tres ecuaciones (ΣF<sub>x</sub>, ΣF<sub>y</sub>, ΣM). Se obtienen resolviendo a la vez el equilibrio de todos los nudos. Con sus valores, el equilibrio global se cumple:</p>', p.r);
      p.comprobacion.forEach((eq) => {
        h += linea(eq, null, true) + linea(eq, 'num', false);
      });
      return h;
    }
    // cada paso, con su esquema: reacciones ya calculadas en azul y monigote en el punto O
    // con reacciones ya calculadas, el esquema tiene una versión sin sus valores para el modo
    // «Ocultar resultados»
    const conEsquema = (txt, s) => {
      const o = { O: s.O, conocidas: s.conocidasAntes, trozo: s.trozo };
      const f = s.conocidasAntes && s.conocidasAntes.size
        ? doble(esquema(e, p, Object.assign({ sinValores: true }, o)), esquema(e, p, o))
        : esquema(e, p, o);
      return `<div class="paso conesq"><div class="pasot">${txt}</div><figure class="pasof">${f}</figure></div>`;
    };
    if (p.metodo === 'rotulas') {
      const y = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + _t(' y ') + l[l.length - 1] : l[0]);
      h += _t('<p class="eqn"><b>Hay r = {0} reacciones y solo tres ecuaciones de equilibrio global.</b> Como en los pórticos triarticulados, la estructura se separa por {1}: ', p.r, p.rotulas.length > 1 ? _t('sus rótulas') : _t('su rótula')) +
        p.rotulas.map((x) => _t('en {0} se unen las partes {1}, que solo están unidas en ese nudo', S.esc(x.rotula), y(x.partes.map(S.esc)))).join('; ') +
        _t('. Cada parte es un sólido libre al que la otra solo transmite una fuerza que pasa por la rótula: el momento en la rótula de las fuerzas de una parte es nulo, y eso da las ecuaciones que faltan. En el esquema de cada una, la otra parte va a trazos.</p>');
      if (p.notaCuerpos) h += _t('<p class="eqn nd-aviso">Esta estructura tiene más de una articulación interior, pero no se presenta separada en cuerpos con sus fuerzas de enlace porque {0}. Se usa el procedimiento general con las rótulas.</p>', S.esc(p.notaCuerpos));
    }
    p.pasos.forEach((s) => {
      let t = `<h4>${s.titulo}</h4><p class="eqn">${s.nota}</p>${linea(s.ec, null, true)}`;
      // si la ecuación tiene reacciones ya calculadas, se escribe también con sus valores
      const previa = (u) => s.conocidasAntes.has(u.j);
      if (s.ec.terminos.some((t0) => t0.inc && previa(t0.inc))) t += linea(s.ec, previa, false);
      h += conEsquema(t + resueltas(s.resueltas), s);
    });
    if (p.juntas) {
      let t = _t('<h4>Ecuaciones con más de una incógnita</h4><p class="eqn">Ninguna de estas ecuaciones tiene una sola incógnita: se resuelven juntas.</p>');
      p.juntas.ecuaciones.forEach((eq) => { t += linea(eq, null, true); });
      h += conEsquema(t + resueltas(p.juntas.resueltas), p.juntas);
    }
    // comprobación
    const c = p.comprobacion;
    const ok = Math.abs(c.suma) <= 1e-6 * Math.max(1, ...c.terminos.map((t) => Math.abs(t.inc ? t.coef * t.inc.valor : t.valor)));
    const todas = new Set(p.reacciones.map((u) => u.j));
    h += conEsquema(_t('<h4>Comprobación: ΣM<sub>{0}</sub> = 0</h4><p class="eqn">Con todas las reacciones ya calculadas (con su signo), la suma de momentos respecto a otro punto también es nula.</p>{1}{2}', S.esc(p.puntoComprobacion), linea(c, null, true), linea(c, 'num', false).replace(' = 0</span></div>', ` = ${S.num(c.suma)}</span> <span class="${ok ? 'okc' : 'malc'}">${ok ? '✓' : '✗'}</span></div>`)), { O: p.Ocomprobacion, conocidasAntes: todas });
    return h;
  }

  function reaccionesFinales(p, e) {
    const Q = raiz.EA.Equilibrio;
    const tol = 1e-9 * Math.max(1, ...p.reacciones.map((u) => Math.abs(u.valor)));
    const neg = p.reacciones.some((u) => u.valor < -tol);
    return '<div class="rfin"><div class="rfint">' + p.reacciones.map((u) =>
      `<div class="eq"><span class="eql">${htmlR(u.nombre)} =</span> <span class="rv">${S.num(Math.abs(u.valor) <= tol ? 0 : u.valor)} kN · ${Q.sentidoReal(u, tol)}</span></div>`).join('') +
      (p.metodo === 'cuerpos' ? (raiz.EA.CuerposG || require('./cuerpos.js')).enlacesFinales(p) : '') +
      (neg ? _t('<p class="eqn">Una reacción negativa tiene sentido contrario al supuesto; en los cálculos se mantiene con su signo. En el esquema y en el dibujo de la estructura cada reacción se ve con su sentido real.</p>') : '') +
      `</div><figure class="esqfinal rvd">${esquema(e, p, { real: true, cotas: true, valores: true, W: 1150, alto: 230 })}</figure></div>`;
  }

  // ---------------------------------------------------------------------
  // Criterio positivo de signos: el mismo icono que la aplicación de diagramas.
  const CONV = _t('<span class="conv"><svg viewBox="0 0 74 70" width="66" height="62" role="img" aria-label="Criterio positivo de signos: hacia la derecha, hacia arriba y giro antihorario"><g style="stroke:var(--ink);stroke-width:1.8;fill:none;stroke-linecap:round"><path d="M20 64V12"/><path d="M8 50H58"/><path d="M50.3 63.3A29 29 0 0 0 42 8.3"/><circle cx="38" cy="32" r="7.5"/><path d="M34 32h8M38 28v8"/></g><g style="fill:var(--ink)"><path d="M20 4l-4.5 9h9z"/><path d="M66 50l-9-4.5v9z"/><path d="M33 8.4L41.9 3.9L42 12.7Z"/></g></svg><span class="convt">Criterio positivo<br>de signos</span></span>');

  // Punto donde se toman momentos: el monigote de la aplicación de diagramas, de pie sobre el
  // punto y mirando hacia la estructura ('r' derecha, 'l' izquierda, 'b' a los dos lados).
  function monigote(x, Y, dir) {
    const f = Y - 3, hy = f - 24, d = dir || 'b';
    const lado = (k) => `<circle cx="${r2(x + 2.6 * k)}" cy="${hy - 1}" r="1.1" class="mpe"/><path d="M${r2(x + 5.6 * k)} ${hy - 0.5}l${2.6 * k} 1.8l${-2.6 * k} 0.6" class="mpn"/><path d="M${r2(x + 10 * k)} ${hy - 1}h${9 * k}" class="mpl"/><path d="M${r2(x + 19 * k)} ${hy - 3.5}l${3 * k} 2.5l${-3 * k} 2.5" class="mpl"/>`;
    return `<g class="mpt mono" transform="translate(${r2(x)} ${r2(f)}) scale(1.35) translate(${r2(-x)} ${r2(-f)})"><path d="M${r2(x - 6)} ${r2(f)}L${r2(x)} ${r2(f - 16)}L${r2(x + 6)} ${r2(f)}Z" class="mpb"/><path d="M${r2(x)} ${r2(f - 16)}V${r2(hy + 5.5)}M${r2(x - 8)} ${r2(f - 11)}L${r2(x)} ${r2(f - 13)}L${r2(x + 8)} ${r2(f - 11)}"/><circle cx="${r2(x)}" cy="${r2(hy)}" r="6" class="mph"/>${d === 'r' ? lado(1) : d === 'l' ? lado(-1) : lado(1) + lado(-1)}</g>`;
  }

  // Esquema de la estructura libre. op:
  //   conocidas: Set de reacciones (j) ya calculadas: en azul, con su valor;
  //   real: reacciones en su sentido real con su módulo (esquema final), todas calculadas;
  //   O: { P, nombre } punto de momentos (monigote); cotas: cotas de los nudos;
  //   valores: escribe el valor de las cargas; W: ancho del viewBox.
  //   solo: Set de ids de nudo: dibuja solo esa parte (sólido libre de un cuerpo);
  //   tinte: Map id de barra → clase (cuerpos en colores); articulaciones: ids de nudo (círculo
  //   hueco); sinCarga: Set de índices de carga que no se dibujan; enlaces: fuerzas de enlace
  //   [{ P, ux, uy, svg, sabida, valor }] (ux, uy: sentido dibujado).
  function esquema(e, p, op) {
    const solo = op.solo || null;
    const c = solo ? (() => { const ns = e.nudos.filter((n) => solo.has(n.id)); return ns.length ? { x0: Math.min(...ns.map((n) => n.x)), x1: Math.max(...ns.map((n) => n.x)), y0: Math.min(...ns.map((n) => n.y)), y1: Math.max(...ns.map((n) => n.y)) } : null; })() : M.caja(e);
    if (!c) return '';
    const W = op.W || 460;
    const padX = op.cotas ? 110 : 88, padT = 64, padB = op.cotas ? 112 : 66, padL = op.cotas ? 220 : 88;
    const w = Math.max(c.x1 - c.x0, 1e-6), hh = Math.max(c.y1 - c.y0, 1e-6);
    const k = Math.min((W - padL - padX) / w, op.cotas ? 90 : 60, hh > 1e-6 ? (op.alto || 9e9) / hh : 9e9);
    const H = Math.round(hh * k + padT + padB);
    const ox = padL + ((W - padL - padX) - w * k) / 2 - c.x0 * k, oy = padT + hh * k + c.y0 * k;
    const X = (x) => ox + x * k, Y = (y) => oy - y * k;
    const cajas = [];
    const enSolo = (id) => !solo || solo.has(id);
    const idNombre = new Map(e.nudos.map((n) => [n.nombre, n.id]));
    const segs = e.barras.filter((b) => enSolo(b.a) && enSolo(b.b)).map((b) => { const A = M.nudo(e, b.a), B = M.nudo(e, b.b); return [X(A.x), Y(A.y), X(B.x), Y(B.y)]; });
    const corta = (q) => segs.some(([x0, y0, x1, y1]) => {
      let t0 = 0, t1 = 1;
      const dx = x1 - x0, dy = y1 - y0, pp = [-dx, dx, -dy, dy], qq = [x0 - q.x0, q.x1 - x0, y0 - q.y0, q.y1 - y0];
      for (let i = 0; i < 4; i += 1) {
        if (pp[i] === 0) { if (qq[i] < 0) return false; continue; }
        const r0 = qq[i] / pp[i];
        if (pp[i] < 0) { if (r0 > t1) return false; if (r0 > t0) t0 = r0; } else { if (r0 < t0) return false; if (r0 < t1) t1 = r0; }
      }
      return t0 <= t1;
    });
    const libre = (q) => q.x0 > 1 && q.x1 < W - 1 && q.y0 > 1 && q.y1 < H - 1 && !corta(q) && !cajas.some((o) => q.x0 < o.x1 && q.x1 > o.x0 && q.y0 < o.y1 && q.y1 > o.y0);
    // coloca un texto en el primer hueco libre de la lista de posiciones (x, y de la línea base)
    const rotulo = (cands, txt, cls, ancla) => {
      const w0 = 6.9 * txt.replace(/<[^>]*>/g, '').length, h0 = 15;
      const caja = ([x, y, a]) => { const an = a || ancla || 'middle'; const x0 = an === 'middle' ? x - w0 / 2 : an === 'end' ? x - w0 : x; return { x0, y0: y - 12, x1: x0 + w0, y1: y + 3 }; };
      let elegido = cands.find((q) => libre(caja(q)));
      if (!elegido) {
        // sin hueco libre en las posiciones previstas: se prueban las mismas desplazadas (arriba,
        // abajo y a los lados) y se elige la que menos tapa (textos, nudos y barras) sin salirse
        const otras = [];
        [[0, -14], [0, 14], [0, -28], [0, 28], [-24, 0], [24, 0], [-24, -14], [24, -14], [-24, 14], [24, 14]].forEach(([dx, dy]) => cands.forEach(([x, y, a]) => otras.push([x + dx, y + dy, a])));
        elegido = otras.find((q) => libre(caja(q)));
        if (!elegido) {
          const tapa = (q) => { const k = caja(q); return cajas.reduce((a, o) => a + Math.max(0, Math.min(k.x1, o.x1) - Math.max(k.x0, o.x0)) * Math.max(0, Math.min(k.y1, o.y1) - Math.max(k.y0, o.y0)), 0) + (corta(k) ? 40 : 0) + (k.x0 < 1 || k.x1 > W - 1 || k.y0 < 1 || k.y1 > H - 1 ? 1e6 : 0); };
          elegido = cands.concat(otras).reduce((a, q) => (tapa(q) < tapa(a) ? q : a));
        }
      }
      cajas.push(caja(elegido));
      return `<text x="${r2(elegido[0])}" y="${r2(elegido[1])}" text-anchor="${elegido[2] || ancla || 'middle'}" class="${cls}">${txt}</text>`;
    };
    let g = '';
    // con trozo (ecuación de una rótula): solo esa parte; el resto, a trazos y sin fuerzas
    const T = op.trozo || null;
    const enT = (nombre) => !T || e.nudos.some((n) => n.nombre === nombre && T.ids.has(n.id));
    const nombreC = T ? T.rotula : null;
    e.barras.forEach((b) => {
      if (!enSolo(b.a) || !enSolo(b.b)) return;
      const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
      const fuera = T && !(T.ids.has(b.a) && T.ids.has(b.b));
      const cl = fuera ? 'cr-bd' : (op.tinte && op.tinte.get(b.id)) || 'cr-b';
      g += `<line x1="${r2(X(A.x))}" y1="${r2(Y(A.y))}" x2="${r2(X(B.x))}" y2="${r2(Y(B.y))}" class="${cl}"/>`;
    });
    // nudo inicial elegido (método de los nudos): el propio círculo del nudo, relleno y mayor;
    // al elegir, todos los círculos de nudo se resaltan igual (no se delata cuáles valen)
    e.nudos.forEach((n) => {
      if ((T && !T.ids.has(n.id)) || !enSolo(n.id)) return;
      const cl = op.nudoIni === n.id ? 'cr-n cr-n-ini' : op.pulsables ? 'cr-n cr-n-pick' : 'cr-n';
      const rr = op.nudoIni === n.id ? 6 : op.pulsables ? 5 : 3;
      g += `<circle cx="${r2(X(n.x))}" cy="${r2(Y(n.y))}" r="${rr}" class="${cl}" data-nudo="${S.esc(n.id)}"/>`; cajas.push({ x0: X(n.x) - 4, y0: Y(n.y) - 4, x1: X(n.x) + 4, y1: Y(n.y) + 4 }); });
    // cotas (abajo y a la izquierda), como en el editor
    if (op.cotas) {
      const niveles = (eje) => [...new Set(e.nudos.map((n) => Math.round(n[eje] * 1e6) / 1e6))].sort((a1, b1) => a1 - b1);
      const xs = niveles('x'), ys = niveles('y');
      const cad = (lista, fijo, h) => {
        let o = '';
        const P = (v) => (h ? X(v) : Y(v));
        o += h ? `<line x1="${r2(P(lista[0]))}" y1="${r2(fijo)}" x2="${r2(P(lista[lista.length - 1]))}" y2="${r2(fijo)}" class="cr-ct"/>` : `<line x1="${r2(fijo)}" y1="${r2(P(lista[0]))}" x2="${r2(fijo)}" y2="${r2(P(lista[lista.length - 1]))}" class="cr-ct"/>`;
        lista.forEach((v) => { o += h ? `<circle cx="${r2(P(v))}" cy="${r2(fijo)}" r="2.4" class="cr-ctp"/>` : `<circle cx="${r2(fijo)}" cy="${r2(P(v))}" r="2.4" class="cr-ctp"/>`; });
        for (let i = 1; i < lista.length; i += 1) {
          const m = (P(lista[i]) + P(lista[i - 1])) / 2, t = S.num(lista[i] - lista[i - 1]);
          if (Math.abs(P(lista[i]) - P(lista[i - 1])) < 26) continue;
          o += h ? `<text x="${r2(m)}" y="${r2(fijo - 5)}" text-anchor="middle" class="cr-ctt">${t}</text>`
                 : `<text x="${r2(fijo - 5)}" y="${r2(m)}" text-anchor="middle" class="cr-ctt" transform="rotate(-90 ${r2(fijo - 5)} ${r2(m)})">${t}</text>`;
        }
        return o;
      };
      const yb = Y(c.y0) + 64;
      if (xs.length > 1) {
        g += cad(xs, yb, true);
        if (xs.length > 2) g += cad([xs[0], xs[xs.length - 1]], yb + 26, true);
        cajas.push({ x0: X(c.x0) - 4, y0: yb - 18, x1: X(c.x1) + 4, y1: yb + (xs.length > 2 ? 30 : 4) });
      }
      const xl = X(c.x0) - 170;
      if (ys.length > 1) {
        g += cad(ys, xl, false);
        if (ys.length > 2) g += cad([ys[0], ys[ys.length - 1]], xl - 26, false);
        cajas.push({ x0: xl - (ys.length > 2 ? 44 : 18), y0: Y(c.y1) - 4, x1: xl + 4, y1: Y(c.y0) + 4 });
      }
    }
    // rótula: círculo hueco
    if (T) {
      const Cn = e.nudos.find((n) => n.nombre === nombreC);
      if (Cn) g += `<circle cx="${r2(X(Cn.x))}" cy="${r2(Y(Cn.y))}" r="6" class="cr-art"/>`;
    }
    (op.articulaciones || []).forEach((id) => {
      const Cn = M.nudo(e, id);
      if (Cn && enSolo(id)) g += `<circle cx="${r2(X(Cn.x))}" cy="${r2(Y(Cn.y))}" r="6" class="cr-art"/>`;
    });
    // nombres de los nudos
    e.nudos.forEach((n) => {
      if ((T && !T.ids.has(n.id)) || !enSolo(n.id)) return;
      const esO = op.O && n.nombre === op.O.nombre;
      const x = X(n.x), y = Y(n.y);
      g += rotulo([[x - 7, y - 7, 'end'], [x + 7, y - 7, 'start'], [x - 7, y + 15, 'end'], [x + 7, y + 15, 'start']], S.esc(n.nombre), 'cr-nt' + (esO ? ' mptt' : ''));
    });
    // cargas (negro)
    p.datos.cargas.forEach((f, ic) => {
      const F = Math.hypot(f.fx, f.fy);
      if (F < 1e-12) return;
      if (!enSolo(idNombre.get(f.nudo)) || (op.sinCarga && op.sinCarga.has(ic))) return;
      if (T && (!enT(f.nudo) || f.nudo === nombreC)) return;
      const d = { x: f.fx / F, y: -f.fy / F };
      const xp = X(f.P.x) - d.x * 5, yp = Y(f.P.y) - d.y * 5, xt = xp - d.x * 36, yt = yp - d.y * 36;
      g += S.flecha(xt, yt, xp, yp, 'cr-l', 9.5);
      cajas.push({ x0: Math.min(xt, xp) - 3, y0: Math.min(yt, yp) - 3, x1: Math.max(xt, xp) + 3, y1: Math.max(yt, yp) + 3 });
      const t = S.subindice(f.nombre) + (op.valores ? ` = ${S.num(F)} kN` : '');
      const ex = xt - d.x * 4, ey = yt - d.y * 4;
      g += rotulo([[ex, ey - 4, 'middle'], [ex + 5, ey + 4, 'start'], [ex - 5, ey + 4, 'end'], [ex + 5, ey + 16, 'start'], [ex - 5, ey + 16, 'end'], [ex, ey + 16, 'middle']], t, 'cr-lt');
    });
    // reacciones
    const conocidas = op.conocidas || new Set();
    const tol = 1e-9 * Math.max(1, ...p.reacciones.map((u) => Math.abs(u.valor)));
    p.datos.reac.forEach((u) => {
      if (T && !enT(u.nudo)) return;
      if (!enSolo(idNombre.get(u.nudo))) return;
      const sabida = op.real || conocidas.has(u.j);
      if (op.real && Math.abs(u.valor) <= tol) return;
      // sentido: el supuesto (+) o, en el esquema final, el real
      const sg = op.real && u.valor < 0 ? -1 : 1;
      const d = { x: sg * u.ux, y: -sg * u.uy };
      // empuja hacia el nudo; si la cola cae dentro de la estructura, tira desde el nudo (misma fuerza)
      let xp = X(u.P.x) - d.x * 6, yp = Y(u.P.y) - d.y * 6, xt = xp - d.x * 38, yt = yp - d.y * 38;
      const dentro = (x, y) => x > X(c.x0) + 2 && x < X(c.x1) - 2 && y > Y(c.y1) + 2 && y < Y(c.y0) - 2;
      const sobreBarra = Math.abs(d.y) < 1e-6 ? e.barras.some((b) => { const A = M.nudo(e, b.a), B = M.nudo(e, b.b); return Math.abs(A.y - u.P.y) < 1e-6 && Math.abs(B.y - u.P.y) < 1e-6 && Math.min(A.x, B.x) - 1e-6 <= u.P.x + (d.x > 0 ? -0.01 : 0.01) && Math.max(A.x, B.x) + 1e-6 >= u.P.x + (d.x > 0 ? -0.01 : 0.01); })
        : Math.abs(d.x) < 1e-6 ? e.barras.some((b) => { const A = M.nudo(e, b.a), B = M.nudo(e, b.b); return Math.abs(A.x - u.P.x) < 1e-6 && Math.abs(B.x - u.P.x) < 1e-6 && Math.min(A.y, B.y) - 1e-6 <= u.P.y + (d.y < 0 ? -0.01 : 0.01) && Math.max(A.y, B.y) + 1e-6 >= u.P.y + (d.y < 0 ? -0.01 : 0.01); }) : false;
      if (dentro(xt, yt) || sobreBarra) { xt = X(u.P.x) + d.x * 6; yt = Y(u.P.y) + d.y * 6; xp = xt + d.x * 38; yp = yt + d.y * 38; }
      const cls = sabida ? 'cr-k' : 'cr-r';
      g += S.flecha(xt, yt, xp, yp, cls, 8);
      cajas.push({ x0: Math.min(xt, xp) - 3, y0: Math.min(yt, yp) - 3, x1: Math.max(xt, xp) + 3, y1: Math.max(yt, yp) + 3 });
      const v = op.real ? Math.abs(u.valor) : u.valor;
      const t = svgR(u.nombre) + (sabida && !op.sinValores ? ` = ${S.num(Math.abs(v) <= tol ? 0 : v)} kN` : '');
      const tiraDe = Math.hypot(xt - X(u.P.x), yt - Y(u.P.y)) < 10;
      const ex = tiraDe ? xp + d.x * 4 : xt - d.x * 4, ey = tiraDe ? yp + d.y * 4 : yt - d.y * 4;
      const cands = Math.abs(d.x) > 0.7
        ? (() => {
          // más allá del extremo libre de la flecha y, si no cabe, encima o debajo de ella sin tapar el nudo
          const sx = tiraDe ? Math.sign(d.x) : -Math.sign(d.x), an = sx < 0 ? 'end' : 'start', lejos = sx < 0 ? 'start' : 'end';
          const xm = (xt + xp) / 2;
          return [[ex + 4 * sx, ey + 4, an], [xm, ey - 7, 'middle'], [xm, ey + 17, 'middle'], [Math.min(xt, xp) * (sx < 0 ? 1 : 0) + Math.max(xt, xp) * (sx < 0 ? 0 : 1), ey - 7, lejos === 'start' ? 'end' : 'start']];
        })()
        : [[ex + 6, ey + (d.y < 0 ? 12 : -2), 'start'], [ex - 6, ey + (d.y < 0 ? 12 : -2), 'end'], [ex, ey + (d.y < 0 ? 16 : -6), 'middle'], [ex + 6, ey + (d.y < 0 ? 28 : -18), 'start']];
      g += rotulo(cands, t, sabida ? 'cr-kt' : 'cr-rt');
    });
    // fuerzas de enlace (articulaciones interiores): empujan hacia el nudo; si la cola cae
    // dentro de la parte, tiran desde el nudo (misma fuerza)
    (op.enlaces || []).forEach((f) => {
      const d = { x: f.ux, y: -f.uy };
      let xp = X(f.P.x) - d.x * 7, yp = Y(f.P.y) - d.y * 7, xt = xp - d.x * 40, yt = yp - d.y * 40;
      const dentro = (x, y) => x > X(c.x0) + 2 && x < X(c.x1) - 2 && y > Y(c.y1) + 2 && y < Y(c.y0) - 2;
      // ¿la flecha (sin su extremo junto al nudo) va sobre una barra?
      const sobre = (x0, y0, x1, y1) => { const xa = x0 + (x1 - x0) * 0.25, ya = y0 + (y1 - y0) * 0.25; return corta({ x0: Math.min(xa, x1) - 1, y0: Math.min(ya, y1) - 1, x1: Math.max(xa, x1) + 1, y1: Math.max(ya, y1) + 1 }); };
      const xt2 = X(f.P.x) + d.x * 7, yt2 = Y(f.P.y) + d.y * 7, xp2 = xt2 + d.x * 40, yp2 = yt2 + d.y * 40;
      if (dentro(xt, yt) || (sobre(xp, yp, xt, yt) && !sobre(xt2, yt2, xp2, yp2))) { xt = xt2; yt = yt2; xp = xp2; yp = yp2; }
      g += S.flecha(xt, yt, xp, yp, f.sabida ? 'cr-e cr-ek' : 'cr-e', 8);
      cajas.push({ x0: Math.min(xt, xp) - 3, y0: Math.min(yt, yp) - 3, x1: Math.max(xt, xp) + 3, y1: Math.max(yt, yp) + 3 });
      const t = f.svg + (f.sabida && !op.sinValores ? ` = ${S.num(f.valor)} kN` : '');
      const tiraDe = Math.hypot(xt - X(f.P.x), yt - Y(f.P.y)) < 12;
      const ex = tiraDe ? xp + d.x * 4 : xt - d.x * 4, ey = tiraDe ? yp + d.y * 4 : yt - d.y * 4;
      const cands = Math.abs(d.x) > 0.7
        ? [[ex + (d.x > 0 === tiraDe ? 4 : -4), ey + 4, d.x > 0 === tiraDe ? 'start' : 'end'], [(xt + xp) / 2, ey - 7, 'middle'], [(xt + xp) / 2, ey + 17, 'middle']]
        : [[ex + 6, ey + (d.y < 0 === tiraDe ? -2 : 12), 'start'], [ex - 6, ey + (d.y < 0 === tiraDe ? -2 : 12), 'end'], [ex, ey + (d.y < 0 === tiraDe ? -6 : 16), 'middle']];
      g += rotulo(cands, t, 'cr-et');
    });
    // orden de resolución (método de los nudos): número en un círculo junto a cada nudo
    if (op.orden) {
      e.nudos.forEach((n) => {
        const q = op.orden.get(n.nombre);
        if (q === undefined) return;
        const x = X(n.x), y = Y(n.y), rc = 9.5;
        const cand = [[-16, -16], [16, -16], [-16, 16], [16, 16], [0, -20], [0, 20], [-20, 0], [20, 0]].map(([dx, dy]) => [x + dx, y + dy]);
        const caja = ([qx, qy]) => ({ x0: qx - rc, y0: qy - rc, x1: qx + rc, y1: qy + rc });
        const pos = cand.find((c0) => libre(caja(c0))) || cand.find((c0) => { const q = caja(c0); return !cajas.some((o) => q.x0 < o.x1 && q.x1 > o.x0 && q.y0 < o.y1 && q.y1 > o.y0); }) || cand[0];
        cajas.push(caja(pos));
        g += `<a href="#nd-paso-${q}" class="cr-ord" data-paso="${q}"><title>${_t('Paso {0}: nudo {1}', q + 1, S.esc(n.nombre))}</title><circle cx="${r2(pos[0])}" cy="${r2(pos[1])}" r="${rc}"/><text x="${r2(pos[0])}" y="${r2(pos[1] + 4.2)}" text-anchor="middle">${q + 1}</text></a>`;
      });
    }
    // nudo destacado (inicio elegido o elección no válida) y zonas para pulsar los nudos
    // (elección del nudo inicial del método de los nudos: no mueven nada ni cambian el modelo)
    if (op.marca) {
      const n = M.nudo(e, op.marca.id);
      if (n) g += `<circle cx="${r2(X(n.x))}" cy="${r2(Y(n.y))}" r="9" class="cr-marca ${op.marca.cls || ''}"/>`;
    }
    if (op.pulsables) {
      e.nudos.forEach((n) => {
        g += `<circle cx="${r2(X(n.x))}" cy="${r2(Y(n.y))}" r="15" class="cr-hit" data-pick="${S.esc(n.id)}"><title>Nudo ${S.esc(n.nombre)}</title></circle>`;
      });
    }
    // monigote en el punto de momentos, mirando hacia la estructura
    if (op.O) {
      const x = op.O.P.x, dir = Math.abs(x - c.x0) < 1e-6 ? 'r' : Math.abs(x - c.x1) < 1e-6 ? 'l' : 'b';
      g += monigote(X(x), Y(op.O.P.y), dir);
    }
    return `<svg viewBox="0 0 ${W} ${H}" class="croquis${op.real ? ' final' : ''}" role="img" aria-label="${op.real ? _t('Reacciones tras el cálculo, con cotas, cargas y reacciones') : _t('Esquema de la ecuación')}">${g}</svg>`;
  }

  // Figura doble para el modo «Ocultar resultados»: el planteamiento (sin valores) se ve
  // hasta que se pulsa; después, o sin ocultar, la figura completa.
  function doble(plan, real) {
    return _t('<div class="rvw"><div class="rv-plan">{0}<p class="rv-pist">Pulsa para ver los valores de las reacciones ya calculadas.</p></div><div class="rv-real">{1}</div></div>', plan, real);
  }

  // Compatibilidad: croquis con las reacciones supuestas y el primer punto de momentos.
  function croquis(e, p) { return esquema(e, p, { O: p.O, conocidas: new Set() }); }

  const Resultados = { superposicion, leyenda, tabla, equilibrioHTML, reaccionesFinales, croquis, esquema, monigote, CONV, fmtN, GROSOR_MIN, GROSOR_MAX };

  raiz.EA = raiz.EA || {};
  raiz.EA.Resultados = Resultados;
  if (typeof module !== 'undefined') module.exports = Resultados;
})(typeof window !== 'undefined' ? window : globalThis);
