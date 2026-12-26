/* =====================================================================
   Estructuras articuladas planas · Editor gráfico
   Dibuja la estructura en un SVG y traduce el ratón, el dedo y el teclado
   en operaciones del modelo (js/editor/modelo.js). No calcula esfuerzos.

   Con «Seleccionar» (la herramienta normal) todo se edita directamente:
     · pulsar un elemento lo selecciona y abre su ventana de edición;
     · arrastrar un nudo lo mueve (si se suelta sobre otro nudo, se unen);
     · arrastrar una barra la desplaza con sus dos nudos;
     · arrastrar un apoyo o una carga lo lleva a otro nudo;
     · el tirador de un apoyo o de una carga los gira;
     · arrastrar el fondo desplaza la vista.
   Los botones solo añaden elementos:
     nudo   (se mantiene) pulsar en el dibujo añade un nudo; sobre una barra, la parte
     barra  (se mantiene) pulsar dos nudos o puntos vacíos; las barras se encadenan
     fijo, movil, carga   (una vez) pulsar un nudo pone el apoyo o la carga
   Los botones también se pueden arrastrar hasta un nudo del dibujo.
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));

  const M = raiz.EA.Modelo;
  const S = raiz.EA.Svg;
  const G = raiz.EA.Geometria;
  const r2 = S.r2;

  const RADIO_PICK = 14;      // px: distancia para «pulsar» un nudo
  const RADIO_BARRA = 12;     // px: imán de las barras al añadir nudos
  const UMBRAL_ARRASTRE = 4;  // px antes de empezar a arrastrar
  const LARGO_CARGA = 62;     // px: longitud de la flecha de una carga
  const DIST_ASA_APOYO = 58;  // px: tirador de giro del apoyo
  const PASO_GIRO = 5;        // grados: imán al girar
  const IMAN_BARRA = 4;       // grados: imán de la carga a la dirección de las barras del nudo

  const AYUDA_HERRAMIENTA = {
    sel: _t('Pulsa un elemento para editarlo. Arrastra nudos, barras, apoyos y cargas para moverlos; gira apoyos y cargas con su tirador (círculo). Ctrl+clic o Mayús+clic: seleccionar varias barras o nudos; Mayús+arrastrar el fondo: seleccionar con un rectángulo. Arrastra el fondo para desplazar la vista.'),
    nudo: _t('Pulsa en el dibujo para añadir nudos; sobre una barra, la parte en dos. Esc para terminar.'),
    barra: _t('Pulsa el nudo inicial y después el final (en un punto vacío se crea un nudo). Las barras se encadenan: pulsa otra vez el último nudo o Esc para terminar.'),
    fijo: _t('Pulsa el nudo donde quieres el apoyo fijo.'),
    movil: _t('Pulsa el nudo donde quieres el apoyo móvil.'),
    carga: _t('Pulsa el nudo donde quieres la carga.'),
    recto: _t('Tramo recto: pulsa dos nudos (o una barra) que fijan la recta de referencia; cada nudo que pulses después pasa a esa recta. Esc para terminar.')
  };

  // Candado (como en la aplicación de isostáticas): abierto o cerrado.
  function candado(X, Y, estado, clave, titulo) {
    const on = estado === 'si' || estado === true;
    const impl = estado === 'impl';
    const arco = on || impl ? 'M-3 -2.5v-3a3 3 0 0 1 6 0v3' : 'M-3 -2.5v-3a3 3 0 0 1 6 0v-1';
    return `<g class="cand${on ? ' on' : ''}${impl ? ' impl' : ''}" data-cand="${clave}" transform="translate(${r2(X)} ${r2(Y)})">` +
      `<rect x="-10" y="-12" width="20" height="22" class="cand-hit"/><path class="sh" d="${arco}"/><rect class="bd" x="-4.5" y="-2.5" width="9" height="7.5" rx="1.5"/>` +
      `<title>${titulo}</title></g>`;
  }

  class Editor {
    constructor(svg, doc, alCambiar) {
      this.svg = svg;
      this.doc = doc;
      this.alCambiar = alCambiar || (() => {});
      this.herramienta = 'sel';
      this.seleccion = null;
      this.ventana = null;      // elemento con la ventana de edición abierta
      this.ver = { cargas: true, cotas: true, angulos: true, nombres: true };
      this.superposicion = null; // capa de resultados (fase 3): { barra(b), capa(editor) } o función que la da
      this._sup = null;
      this.iman = true;
      this.paso = 0.5;
      this.vista = { k: 60, ox: 80, oy: 300 };
      this.W = 960;
      this.H = 520;
      this.desde = null;        // nudo inicial de la barra en curso
      this.cursor = null;       // posición del puntero (m) para la vista previa
      this.gesto = null;        // arrastre en curso
      this.fantasma = null;     // apoyo o carga arrastrados (px) y nudo de destino
      this.multi = [];          // selección múltiple: barras y nudos que se mueven juntos
      this.modoMulti = false;   // botón «Selección múltiple»: cada clic añade o quita
      this.rect = null;         // rectángulo de selección en curso (px)
      this.vistaAjustada = false;
      this.instalarEventos();
      this.ajustarTamano();
    }

    get e() { return this.doc.estado; }

    // ---------- Transformaciones ----------

    X(x) { return this.vista.ox + x * this.vista.k; }
    Y(y) { return this.vista.oy - y * this.vista.k; }
    aMundo(X, Y) { return { x: (X - this.vista.ox) / this.vista.k, y: (this.vista.oy - Y) / this.vista.k }; }

    puntoCliente(cx, cy) {
      const m = this.svg.getScreenCTM();
      if (!m) return { X: 0, Y: 0 };
      const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
      return { X: p.x, Y: p.y };
    }

    puntoSvg(ev) { return this.puntoCliente(ev.clientX, ev.clientY); }

    ajustarTamano() {
      const W = Math.max(300, Math.round(this.svg.clientWidth || this.svg.parentNode.clientWidth || 960));
      const H = Math.round(Math.min(640, Math.max(380, W * 0.56)));
      if (W === this.W && H === this.H && this.svg.getAttribute('viewBox')) return;
      const c = this.aMundo(this.W / 2, this.H / 2);
      this.W = W;
      this.H = H;
      this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      this.svg.style.height = H + 'px';
      if (this.vistaAjustada) {
        this.vista.ox = W / 2 - c.x * this.vista.k;
        this.vista.oy = H / 2 + c.y * this.vista.k;
      } else {
        this.encuadrar();
      }
    }

    encuadrar() {
      const c = M.caja(this.e);
      const mi = 100, md = 100, ms = 115, mb = 145;
      if (!c) {
        this.vista = { k: 60, ox: mi, oy: this.H - mb };
      } else {
        const w = c.x1 - c.x0;
        const h = c.y1 - c.y0;
        const kx = w > 1e-9 ? (this.W - mi - md) / w : Infinity;
        const ky = h > 1e-9 ? (this.H - ms - mb) / h : Infinity;
        let k = Math.min(kx, ky);
        if (!Number.isFinite(k)) k = 60;
        k = Math.max(8, Math.min(220, k));
        const cx = (c.x0 + c.x1) / 2;
        const cy = (c.y0 + c.y1) / 2;
        this.vista = { k, ox: mi + (this.W - mi - md) / 2 - cx * k, oy: ms + (this.H - ms - mb) / 2 + cy * k };
      }
      this.vistaAjustada = true;
      this.alCambiar('vista');
      this.dibujar();
    }

    zoom(f, X, Y) {
      const cx = X === undefined ? this.W / 2 : X;
      const cy = Y === undefined ? this.H / 2 : Y;
      const k = Math.max(4, Math.min(800, this.vista.k * f));
      const p = this.aMundo(cx, cy);
      this.vista.k = k;
      this.vista.ox = cx - p.x * k;
      this.vista.oy = cy + p.y * k;
      this.vistaAjustada = true;
      this.alCambiar('vista');
      this.dibujar();
    }

    // ---------- Herramientas, selección y ventana ----------

    usar(h) {
      this.herramienta = h;
      this.desde = null;
      this.recto = [];
      this.cursor = null;
      if (h !== 'sel') this.multi = [];
      this.svg.dataset.herramienta = h;
      if (h !== 'sel') this.cerrarVentana(true);
      this.alCambiar('herramienta');
      this.dibujar();
    }

    ayudaHerramienta() { return AYUDA_HERRAMIENTA[this.herramienta]; }

    seleccionar(id, abrir) {
      this.seleccion = id;
      this.ventana = abrir && id ? id : null;
      this.alCambiar('seleccion');
      this.dibujar();
    }

    cerrarVentana(silencio) {
      if (!this.ventana) return;
      this.ventana = null;
      if (!silencio) this.alCambiar('seleccion');
    }

    // Punto del dibujo (px del SVG) junto al que se abre la ventana de un elemento.
    anclaVentana(id) {
      const e = this.e;
      const t = id && id[0];
      if (t === 'n') { const n = M.nudo(e, id); return n && { X: this.X(n.x), Y: this.Y(n.y) }; }
      if (t === 'k') {
        const el = this.svg.querySelector(`[data-cota="${id}"] text`);
        if (!el) return null;
        const bb = el.getBBox();
        return { X: bb.x + bb.width / 2, Y: bb.y + bb.height / 2 };
      }
      if (t === 'b') {
        const b = M.barra(e, id); if (!b) return null;
        const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
        return { X: (this.X(A.x) + this.X(B.x)) / 2, Y: (this.Y(A.y) + this.Y(B.y)) / 2 };
      }
      if (t === 'a') {
        const a = M.apoyo(e, id); if (!a) return null;
        const n = M.nudo(e, a.nudo); const d = this.abajoApoyo(a);
        return { X: this.X(n.x) + d.x * 30, Y: this.Y(n.y) + d.y * 30 };
      }
      if (t === 'c') {
        const c = M.carga(e, id); if (!c) return null;
        const n = M.nudo(e, c.nudo);
        const ux = Math.cos(c.angulo * G.GRAD), uy = -Math.sin(c.angulo * G.GRAD);
        return { X: this.X(n.x) - ux * 40, Y: this.Y(n.y) - uy * 40 };
      }
      return null;
    }

    // Aplica una operación con historial y avisa del cambio.
    aplicar(op) {
      const r = this.doc.aplicar(op);
      if (r.error) this.alCambiar('error', r.error);
      else this.alCambiar('estructura');
      return r;
    }

    eliminar(id) {
      if (!id) return;
      if (this.seleccion === id) this.seleccion = null;
      if (this.ventana === id) this.ventana = null;
      this.aplicar((e) => M.eliminar(e, id));
    }

    eliminarSeleccion() {
      if (this.multi.length) {
        const ids = this.multi.slice();
        this.multi = [];
        this.seleccion = null;
        this.ventana = null;
        // un solo paso de deshacer; lo que ya se haya borrado con otro elemento se salta
        this.aplicar((e) => {
          let r = {};
          for (const id of ids) {
            if (!M.nudo(e, id) && !M.barra(e, id)) continue;
            r = M.eliminar(e, id);
            if (r.error) return r;
          }
          return r;
        });
        return;
      }
      this.eliminar(this.seleccion);
    }

    // ---------- Selección múltiple ----------
    // Barras y nudos marcados con Ctrl+clic, Mayús+clic, el rectángulo (Mayús+arrastrar el
    // fondo) o el botón «Selección múltiple». Arrastrar uno de ellos desplaza todos sus nudos
    // a la vez: las barras conservan su longitud y su orientación.

    enMulti(id) { return this.multi.includes(id); }

    alternarMulti(id) {
      if (!this.multi.length && this.seleccion && this.seleccion !== id && (this.seleccion[0] === 'n' || this.seleccion[0] === 'b')) this.multi.push(this.seleccion);
      const i = this.multi.indexOf(id);
      if (i >= 0) this.multi.splice(i, 1); else this.multi.push(id);
      this.seleccion = null;
      this.ventana = null;
      this.alCambiar('seleccion');
      this.dibujar();
    }

    fijarMulti(ids) {
      this.multi = ids.filter((id) => M.nudo(this.e, id) || M.barra(this.e, id));
      this.seleccion = null;
      this.ventana = null;
      this.alCambiar('seleccion');
      this.dibujar();
    }

    limpiarMulti() {
      if (!this.multi.length) return false;
      this.multi = [];
      this.alCambiar('seleccion');
      this.dibujar();
      return true;
    }

    seleccionarTodo() {
      this.usar('sel');
      this.fijarMulti([...this.e.barras.map((b) => b.id), ...this.e.nudos.filter((n) => !M.barrasDe(this.e, n.id).length).map((n) => n.id)]);
    }

    // Nudos que se mueven con la selección múltiple y su posición de partida.
    nudosMulti() {
      const ini = {};
      this.multi.forEach((id) => {
        const b = M.barra(this.e, id);
        (b ? [b.a, b.b] : [id]).forEach((k) => { const n = M.nudo(this.e, k); if (n) ini[k] = { x: n.x, y: n.y }; });
      });
      return ini;
    }

    // Ejes en que el grupo no se puede mover (algún nudo con candado o cota bloqueada).
    ejesBloqueadosMulti(ini) {
      const q = { x: false, y: false };
      Object.keys(ini).forEach((id) => {
        const b = M.ejesBloqueados(this.e, id);
        // una cota bloqueada entre dos nudos del grupo no impide moverlo entero
        const fuera = (eje) => b[eje] && (M.nudo(this.e, id).bloqueado || (this.e.bloqueos || []).some((k) => k.eje === eje && (k.a === id || k.b === id) && !(ini[k.a] && ini[k.b])));
        if (fuera('x')) q.x = true;
        if (fuera('y')) q.y = true;
      });
      return q;
    }

    // Clave de una cota: 'k' + eje + ':' + nudo + ':' + nudo.
    static leerCota(clave) {
      const [eje, a, b] = clave.slice(1).split(':');
      return { eje, a, b };
    }

    alternarCandado(clave) {
      if (clave[0] === 'k') {
        const c = Editor.leerCota(clave);
        this.aplicar((e) => M.alternarCandadoCota(e, c.eje, c.a, c.b));
      } else {
        this.aplicar((e) => M.alternarBloqueoNudo(e, clave));
      }
    }

    // Mueve el nudo seleccionado (teclado).
    desplazarSeleccion(dx, dy) {
      if (this.multi.length) {
        const ini = this.nudosMulti();
        this.aplicar((e) => M.moverNudos(e, ini, dx, dy));
        return true;
      }
      const n = this.seleccion && M.nudo(this.e, this.seleccion);
      if (!n) return false;
      const x = Number((n.x + dx).toFixed(6));
      const y = Number((n.y + dy).toFixed(6));
      this.aplicar((e) => M.moverNudo(e, n.id, x, y));
      return true;
    }

    cancelar() {
      if (this.gesto) {
        this.doc.cancelar();
        this.gesto = null;
        this.fantasma = null;
        this.alCambiar('estructura');
        return;
      }
      if (this.desde) {
        this.desde = null;
        this.dibujar();
        return;
      }
      if (this.herramienta === 'recto' && this.recto && this.recto.length) {
        this.recto = [];
        this.dibujar();
        return;
      }
      if (this.herramienta !== 'sel') {
        this.usar('sel');
        return;
      }
      if (this.limpiarMulti()) return;
      if (this.ventana) { this.cerrarVentana(); this.dibujar(); return; }
      this.seleccionar(null);
    }

    // ---------- Búsqueda bajo el puntero ----------

    nudoCerca(X, Y, excepto, radio) {
      let mejor = null;
      const R = radio || RADIO_PICK;
      this.e.nudos.forEach((n) => {
        if (n.id === excepto) return;
        const d = Math.hypot(this.X(n.x) - X, this.Y(n.y) - Y);
        if (d <= R && (!mejor || d < mejor.d)) mejor = { d, n };
      });
      return mejor ? mejor.n : null;
    }

    // Nudo a menos de RADIO_PICK px o de la distancia mínima entre nudos (0,50 m).
    nudoProximo(X, Y, excepto) {
      const p = this.aMundo(X, Y);
      return this.nudoCerca(X, Y, excepto) || M.nudoProximo(this.e, p.x, p.y, excepto);
    }

    // Punto del dibujo con imán: a un nudo cercano o a la rejilla.
    puntoConIman(X, Y, sinIman) {
      const n = this.nudoProximo(X, Y);
      if (n) return { x: n.x, y: n.y, nudo: n.id, ref: 'nudo' };
      const p = this.aMundo(X, Y);
      const r = sinIman ? null : this.referencia(X, Y);
      if (r) return r;
      const al = sinIman ? null : this.alineaciones(X, Y);
      // imán a las barras, con prioridad sobre la rejilla: el punto cae sobre la barra
      const b = this.barraCerca(X, Y);
      if (b) {
        const A = M.nudo(this.e, b.a), B = M.nudo(this.e, b.b);
        if (this.iman && !sinIman) {
          // si un punto de la rejilla cercano está sobre la barra, se prefiere ese
          const r = { x: G.aRejilla(p.x, this.paso), y: G.aRejilla(p.y, this.paso) };
          const pr = G.proyeccionEnSegmento(r, A, B);
          if (pr.d < 1e-6 && pr.t > 0 && pr.t < 1 && Math.hypot(this.X(r.x) - X, this.Y(r.y) - Y) <= RADIO_BARRA * 1.6) {
            return { x: r.x, y: r.y, barra: b.id };
          }
        }
        const pr = G.proyeccionEnSegmento(p, A, B);
        return { x: Number((A.x + pr.t * (B.x - A.x)).toFixed(6)), y: Number((A.y + pr.t * (B.y - A.y)).toFixed(6)), barra: b.id };
      }
      // líneas guía: misma x o misma y que otro nudo (el último colocado, primero)
      if (al && (al.x || al.y)) {
        const g = this.iman ? (v) => G.aRejilla(v, this.paso) : (v) => Number(v.toFixed(3));
        return { x: al.x ? al.x.n.x : g(p.x), y: al.y ? al.y.n.y : g(p.y), guias: [al.x, al.y].filter(Boolean), ref: 'alin' };
      }
      if (this.iman && !sinIman) return { x: G.aRejilla(p.x, this.paso), y: G.aRejilla(p.y, this.paso) };
      return { x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)) };
    }

    // Referencias al dibujar (como en AutoCAD y en la aplicación de isostáticas):
    //   medio  punto medio de una barra;
    //   perp   pie de la perpendicular desde el nudo inicial de la barra en curso a otra barra;
    //   normal punto en la perpendicular a una barra por el nudo inicial (longitud con la rejilla).
    referencia(X, Y) {
      const e = this.e;
      let mejor = null;
      const tomar = (c) => { if (!mejor || c.pr < mejor.pr || (c.pr === mejor.pr && c.d < mejor.d)) mejor = c; };
      e.barras.forEach((b) => {
        const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
        const m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
        const d = Math.hypot(this.X(m.x) - X, this.Y(m.y) - Y);
        if (d < 12) tomar({ pr: 1, d, x: Number(m.x.toFixed(6)), y: Number(m.y.toFixed(6)), barra: b.id, ref: 'medio' });
      });
      // cruce de una línea guía (horizontal o vertical por un nudo) con una barra
      const al = this.alineaciones(X, Y);
      [al.x, al.y].forEach((a) => {
        if (!a) return;
        e.barras.forEach((b) => {
          if (b.a === a.n.id || b.b === a.n.id) return;
          const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
          const k = a.eje;
          const den = B[k] - A[k];
          if (Math.abs(den) < 1e-9) return;
          const t = (a.n[k] - A[k]) / den;
          if (t <= 1e-3 || t >= 1 - 1e-3) return;
          const P = { x: A.x + t * (B.x - A.x), y: A.y + t * (B.y - A.y) };
          P[k] = a.n[k];
          const d = Math.hypot(this.X(P.x) - X, this.Y(P.y) - Y);
          if (d < 14) tomar({ pr: 1, d, x: Number(P.x.toFixed(6)), y: Number(P.y.toFixed(6)), barra: b.id, ref: 'alin', guias: [a] });
        });
      });
      const D = this.herramienta === 'barra' && this.desde ? M.nudo(e, this.desde) : null;
      if (D) {
        e.barras.forEach((b) => {
          if (b.a === D.id || b.b === D.id) return;
          const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
          const pr = G.proyeccionEnSegmento(D, A, B);
          if (pr.t <= 1e-3 || pr.t >= 1 - 1e-3) return;
          const F = { x: A.x + pr.t * (B.x - A.x), y: A.y + pr.t * (B.y - A.y) };
          const d = Math.hypot(this.X(F.x) - X, this.Y(F.y) - Y);
          if (d < 14) tomar({ pr: 1, d, x: Number(F.x.toFixed(6)), y: Number(F.y.toFixed(6)), barra: b.id, ref: 'perp' });
        });
        if (!mejor) {
          const c = this.aMundo(X, Y);
          M.barrasDe(e, D.id).forEach((b) => {
            const O = M.nudo(e, b.a === D.id ? b.b : b.a);
            const L = Math.hypot(O.x - D.x, O.y - D.y);
            if (L < 1e-9) return;
            const nx = -(O.y - D.y) / L, ny = (O.x - D.x) / L;
            const largo = (c.x - D.x) * nx + (c.y - D.y) * ny;
            if (Math.abs(largo) * this.vista.k < 15) return;
            const P = { x: D.x + nx * largo, y: D.y + ny * largo };
            const d = Math.hypot(this.X(P.x) - X, this.Y(P.y) - Y);
            if (d >= 12) return;
            let l = this.iman ? Math.round(largo / this.paso) * this.paso : largo;
            if (Math.abs(l) < 1e-9) l = Math.sign(largo) * this.paso;
            tomar({ pr: 2, d, x: Number((D.x + nx * l).toFixed(6)), y: Number((D.y + ny * l).toFixed(6)), ref: 'normal', base: b.id });
          });
        }
      }
      // las guías que pasan por el punto elegido también se muestran
      if (mejor) {
        const g = [al.x, al.y].filter((a) => a && Math.abs(a.n[a.eje] - mejor[a.eje]) < 1e-6);
        if (g.length) mejor.guias = g;
        // si el punto es también un punto medio o un pie de perpendicular, se nombra así
        if (mejor.ref === 'alin') {
          const otro = this.referenciaSinGuias(mejor);
          if (otro) mejor.ref = otro;
        }
      }
      return mejor;
    }

    referenciaSinGuias(P) {
      const e = this.e;
      for (const b of e.barras) {
        const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
        if (Math.hypot((A.x + B.x) / 2 - P.x, (A.y + B.y) / 2 - P.y) < 1e-6) return 'medio';
      }
      const D = this.herramienta === 'barra' && this.desde ? M.nudo(e, this.desde) : null;
      if (D) {
        for (const b of e.barras) {
          if (b.a === D.id || b.b === D.id) continue;
          const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
          const pr = G.proyeccionEnSegmento(D, A, B);
          if (pr.t <= 1e-3 || pr.t >= 1 - 1e-3) continue;
          if (Math.hypot(A.x + pr.t * (B.x - A.x) - P.x, A.y + pr.t * (B.y - A.y) - P.y) < 1e-6) return 'perp';
        }
      }
      return null;
    }

    // Nudos alineados con el puntero: {x: {n, eje}} si alguno está en su vertical y
    // {y: {n, eje}} si alguno está en su horizontal (a menos de 8 px). Gana el último colocado.
    alineaciones(X, Y, excepto) {
      const R = 8;
      let ax = null, ay = null;
      const ult = this.ultimo && this.ultimo !== excepto && M.nudo(this.e, this.ultimo);
      const orden = ult ? [ult, ...this.e.nudos.filter((n) => n !== ult)] : this.e.nudos;
      orden.forEach((n) => {
        if (n.id === excepto) return;
        const dx = Math.abs(this.X(n.x) - X), dy = Math.abs(this.Y(n.y) - Y);
        if (dx < R && dy > R && (!ax || dx < ax.d - 2)) ax = { n, d: dx, eje: 'x' };
        if (dy < R && dx > R && (!ay || dy < ay.d - 2)) ay = { n, d: dy, eje: 'y' };
      });
      return { x: ax, y: ay };
    }

    // Direcciones de las barras que llegan a un nudo, sus opuestas y sus perpendiculares (grados).
    angulosBarras(n) {
      const r = [];
      M.barrasDe(this.e, n.id).forEach((b) => {
        const o = M.nudo(this.e, b.a === n.id ? b.b : b.a);
        const t = Math.atan2(o.y - n.y, o.x - n.x) / G.GRAD;
        r.push(t, t + 180, t + 90, t - 90);
      });
      return r;
    }

    // Barra a menos de RADIO_BARRA px del punto (lejos de sus extremos).
    barraCerca(X, Y, exceptoNudo) {
      let mejor = null;
      const e = this.e;
      e.barras.forEach((b) => {
        if (exceptoNudo && (b.a === exceptoNudo || b.b === exceptoNudo)) return;
        const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
        const P = { x: X, y: Y };
        const a = { x: this.X(A.x), y: this.Y(A.y) }, c = { x: this.X(B.x), y: this.Y(B.y) };
        const pr = G.proyeccionEnSegmento(P, a, c);
        const L = Math.hypot(c.x - a.x, c.y - a.y);
        if (pr.d <= RADIO_BARRA && pr.t * L > RADIO_PICK && (1 - pr.t) * L > RADIO_PICK && (!mejor || pr.d < mejor.d)) mejor = { d: pr.d, b };
      });
      return mejor ? mejor.b : null;
    }

    // Dirección «hacia el suelo» de un apoyo, en pantalla (opuesta a α).
    abajoApoyo(a) {
      const t = a.angulo * G.GRAD;
      return { x: -Math.cos(t), y: Math.sin(t) };
    }

    // ---------- Añadir (herramientas y botones arrastrados) ----------

    // Coloca en el punto (X, Y) del SVG el elemento de la herramienta h.
    colocar(h, X, Y, sinIman) {
      const n = h === 'nudo' ? this.nudoProximo(X, Y) : this.nudoCerca(X, Y, null, 28);
      if (h === 'nudo') {
        if (n) { this.seleccionar(n.id, false); return false; }
        const p = this.puntoConIman(X, Y, sinIman);
        const r = this.aplicar((e) => M.anadirNudo(e, p.x, p.y));
        if (r.id) { this.ultimo = r.id; this.seleccionar(r.id, false); }
        return !!r.id;
      }
      if (!n) {
        this.alCambiar('error', _t('Los apoyos y las cargas se colocan en los nudos: suéltalos o pulsa sobre un nudo.'));
        return false;
      }
      let r;
      if (h === 'fijo' || h === 'movil') r = this.aplicar((e) => M.ponerApoyo(e, n.id, h));
      else if (h === 'carga') r = this.aplicar((e) => M.anadirCarga(e, n.id, 10, -90));
      if (r && r.id) {
        if (this.herramienta !== 'sel') this.usar('sel');
        this.seleccionar(r.id, true);
        return true;
      }
      return false;
    }

    // ---------- Eventos ----------

    instalarEventos() {
      const svg = this.svg;
      svg.addEventListener('pointerdown', (ev) => this.alPulsar(ev));
      // doble clic con la rueda (botón central): encuadrar
      svg.addEventListener('mousedown', (ev) => {
        if (ev.button !== 1) return;
        ev.preventDefault();   // sin el desplazamiento automático del navegador
        const t = Date.now(), u = this._central;
        if (u && t - u.t < 450 && Math.hypot(ev.clientX - u.x, ev.clientY - u.y) < 12) {
          this._central = null;
          this.encuadrar();
        } else this._central = { t, x: ev.clientX, y: ev.clientY };
      });
      svg.addEventListener('pointermove', (ev) => this.alMover(ev));
      svg.addEventListener('pointerup', (ev) => this.alSoltar(ev));
      svg.addEventListener('pointercancel', () => this.cancelar());
      svg.addEventListener('pointerleave', () => {
        if (!this.gesto && this.cursor) {
          this.cursor = null;
          this.dibujar();
        }
      });
      svg.addEventListener('contextmenu', (ev) => {
        if (this.herramienta !== 'sel' || this.desde) {
          ev.preventDefault();
          this.cancelar();
        }
      });
      svg.addEventListener('wheel', (ev) => {
        ev.preventDefault();
        const { X, Y } = this.puntoSvg(ev);
        const d = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaMode === 2 ? ev.deltaY * 400 : ev.deltaY;
        this.zoom(Math.exp(-Math.max(-300, Math.min(300, d)) * 0.0015), X, Y);
      }, { passive: false });
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(() => {
          const antes = this.W;
          this.ajustarTamano();
          if (antes !== this.W) { this.alCambiar('vista'); this.dibujar(); }
        }).observe(svg.parentNode);
      }
    }

    alPulsar(ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      const { X, Y } = this.puntoSvg(ev);
      const objetivo = ev.target.closest ? ev.target.closest('[data-id],[data-asa]') : null;
      const h = this.herramienta;
      if (this.svg.setPointerCapture) { try { this.svg.setPointerCapture(ev.pointerId); } catch (_) { /* sin captura */ } }

      const cand = ev.target.closest ? ev.target.closest('[data-cand]') : null;
      if (cand) { this.alternarCandado(cand.dataset.cand); return; }
      const cota = ev.target.closest ? ev.target.closest('[data-cota]') : null;
      if (cota && h === 'sel') {
        this.gesto = { tipo: 'vista', X0: X, Y0: Y, ox: this.vista.ox, oy: this.vista.oy, activo: false, cota: cota.dataset.cota };
        return;
      }

      if (h === 'sel') {
        if (objetivo && objetivo.dataset.asa) {
          const id = objetivo.dataset.asa;
          this.seleccion = id;
          this.gesto = { tipo: 'girar', id, X0: X, Y0: Y, activo: false, eraVentana: this.ventana === id };
          this.alCambiar('seleccion');
          return;
        }
        const anadir = ev.ctrlKey || ev.metaKey || ev.shiftKey || this.modoMulti;
        if (objetivo && (objetivo.dataset.id[0] === 'n' || objetivo.dataset.id[0] === 'b')) {
          const id = objetivo.dataset.id;
          // un elemento de la selección múltiple: arrastrarlo mueve todo el grupo; pulsarlo
          // con Ctrl, Mayús o el botón de selección múltiple lo quita del grupo
          if (this.enMulti(id)) {
            const ini = this.nudosMulti();
            const ref = Object.keys(ini)[0];
            this.gesto = { tipo: 'grupo', id, X0: X, Y0: Y, activo: false, ini, ref, alternar: anadir };
            return;
          }
          if (anadir) {
            // sin arrastre, se añade al grupo; con arrastre, se mueve como siempre (Mayús: sin imán)
            this.gesto = null;
          } else if (this.multi.length) {
            this.multi = [];
          }
        }
        if (objetivo) {
          const id = objetivo.dataset.id;
          const t = id[0];
          const g = { tipo: t === 'n' ? 'nudo' : t === 'b' ? 'barra' : 'llevar', id, X0: X, Y0: Y, activo: false, eraVentana: this.ventana === id };
          if (anadir && (t === 'n' || t === 'b')) g.alternar = true;
          if (t === 'n') {
            const n = M.nudo(this.e, id);
            g.dx = this.X(n.x) - X;
            g.dy = this.Y(n.y) - Y;
          }
          if (t === 'b') {
            const b = M.barra(this.e, id);
            const A = M.nudo(this.e, b.a), B = M.nudo(this.e, b.b);
            g.ini = { xa: A.x, ya: A.y, xb: B.x, yb: B.y };
          }
          this.gesto = g;
          if (!g.alternar) {
            this.seleccion = id;
            this.alCambiar('seleccion');
            this.dibujar();
          }
          return;
        }
        if (ev.shiftKey || this.modoMulti) {
          // rectángulo de selección: se añade a lo ya seleccionado
          this.gesto = { tipo: 'rect', X0: X, Y0: Y, activo: false, base: this.multi.length ? this.multi.slice() : this.seleccion && /^[nb]/.test(this.seleccion) ? [this.seleccion] : [] };
          return;
        }
        this.gesto = { tipo: 'vista', X0: X, Y0: Y, ox: this.vista.ox, oy: this.vista.oy, activo: false };
        return;
      }

      if (h === 'barra') { this.pulsarBarra(X, Y, ev.shiftKey); return; }
      if (h === 'recto') { this.pulsarRecto(X, Y, objetivo); return; }
      this.colocar(h, X, Y, ev.shiftKey);
    }

    // Tramo recto: los dos primeros nudos pulsados (o los de una barra) fijan la recta de
    // referencia; cada nudo pulsado después se lleva al punto más próximo de esa recta.
    pulsarRecto(X, Y, objetivo) {
      if (!this.recto) this.recto = [];
      const n = this.nudoCerca(X, Y, null, 28);
      if (!n) {
        const id = objetivo && objetivo.dataset.id;
        if (id && id[0] === 'b' && this.recto.length === 0) {
          const b = M.barra(this.e, id);
          this.recto = [b.a, b.b];
          this.dibujar();
        }
        return;
      }
      if (this.recto.length < 2) {
        if (!this.recto.includes(n.id)) this.recto.push(n.id);
        this.dibujar();
        return;
      }
      if (this.recto.includes(n.id)) return;
      const [a, b] = this.recto;
      this.aplicar((e) => M.alinearNudo(e, n.id, a, b));
      this.dibujar();
    }

    // Recta de referencia del tramo recto y sus nudos, y la indicación del paso.
    capaRecto() {
      if (this.herramienta !== 'recto') return '';
      const R = (this.recto || []).map((id) => M.nudo(this.e, id)).filter(Boolean);
      let g = '<g class="recto">';
      if (R.length === 2) {
        const [A, B] = R;
        const X1 = this.X(A.x), Y1 = this.Y(A.y), X2 = this.X(B.x), Y2 = this.Y(B.y);
        const L = Math.hypot(X2 - X1, Y2 - Y1) || 1, ux = (X2 - X1) / L, uy = (Y2 - Y1) / L, M_ = 3000;
        g += `<line x1="${r2(X1 - ux * M_)}" y1="${r2(Y1 - uy * M_)}" x2="${r2(X1 + ux * M_)}" y2="${r2(Y1 + uy * M_)}" class="recto-linea"/>`;
      }
      R.forEach((n) => { g += `<circle cx="${r2(this.X(n.x))}" cy="${r2(this.Y(n.y))}" r="11" class="recto-ref"/>`; });
      const txt = R.length === 0 ? _t('Tramo recto: pulsa el primer nudo de referencia (o una barra)')
        : R.length === 1 ? _t('Tramo recto: pulsa el segundo nudo de referencia (el primero es {0})', R[0].nombre)
          : _t('Recta {0}{1}: pulsa los nudos que deben quedar en ella. Esc para terminar.', R[0].nombre, R[1].nombre);
      g += `<text x="10" y="20" class="recto-t">${S.esc(txt)}</text>`;
      return g + '</g>';
    }

    // Rectángulo de selección y aviso de la selección múltiple.
    capaMulti() {
      let g = '';
      if (this.rect) {
        const r = this.rect;
        g += `<rect class="multi-rect" x="${r2(Math.min(r.X0, r.X1))}" y="${r2(Math.min(r.Y0, r.Y1))}" width="${r2(Math.abs(r.X1 - r.X0))}" height="${r2(Math.abs(r.Y1 - r.Y0))}"/>`;
      }
      if (this.herramienta === 'sel' && (this.multi.length || this.modoMulti)) {
        const nb = this.multi.filter((id) => id[0] === 'b').length, nn = this.multi.length - nb;
        const partes = [];
        if (nb) partes.push(nb > 1 ? _t('{0} barras', nb) : _t('{0} barra', nb));
        if (nn) partes.push(nn > 1 ? _t('{0} nudos', nn) : _t('{0} nudo', nn));
        const t = this.multi.length
          ? _t('{0}: arrastra uno para moverlos juntos · Esc deselecciona', partes.join(_t(' y ')))
          : _t('Selección múltiple: pulsa barras o nudos, o arrastra un rectángulo');
        g += `<text x="10" y="20" class="recto-t multi-t">${S.esc(t)}</text>`;
      }
      return g;
    }

    pulsarBarra(X, Y, sinIman) {
      const n = this.nudoProximo(X, Y);
      const p = this.puntoConIman(X, Y, sinIman);
      if (!this.desde) {
        if (n) { this.desde = n.id; this.dibujar(); return; }
        const r = this.aplicar((e) => M.anadirNudo(e, p.x, p.y));
        if (r.id) { this.desde = r.id; this.ultimo = r.id; }
        this.dibujar();
        return;
      }
      if (n && n.id === this.desde) { this.desde = null; this.dibujar(); return; }
      const desde = this.desde;
      let fin = n ? n.id : null;
      const r = this.aplicar((e) => {
        if (!fin) {
          const rn = M.anadirNudo(e, p.x, p.y);
          if (rn.error) return rn;
          fin = rn.id;
        }
        return M.anadirBarra(e, desde, fin);
      });
      if (!r.error) {
        this.seleccion = M.barra(this.e, r.id) ? r.id : null;
        this.desde = M.nudo(this.e, fin) ? fin : null;
        if (!n && this.desde) this.ultimo = fin;
      }
      this.dibujar();
    }

    alMover(ev) {
      const { X, Y } = this.puntoSvg(ev);
      const g = this.gesto;
      if (!g) {
        if (this.herramienta === 'nudo' || this.herramienta === 'barra') {
          this.cursor = this.puntoConIman(X, Y, ev.shiftKey);
          this.dibujar();
        }
        return;
      }
      if (!g.activo) {
        if (Math.hypot(X - g.X0, Y - g.Y0) < UMBRAL_ARRASTRE) return;
        g.activo = true;
        if (g.tipo !== 'vista' && g.tipo !== 'llevar' && g.tipo !== 'rect') this.doc.marcar();
        if (g.alternar && g.tipo !== 'grupo') { this.seleccion = g.id; this.multi = []; this.alCambiar('seleccion'); }
        if (this.ventana && g.tipo !== 'vista') this.cerrarVentana();
      }
      const libre = !this.iman || ev.shiftKey;
      if (g.tipo === 'vista') {
        this.vista.ox = g.ox + (X - g.X0);
        this.vista.oy = g.oy + (Y - g.Y0);
        this.vistaAjustada = true;
        this.alCambiar('vista');
        this.dibujar();
        return;
      }
      if (g.tipo === 'nudo') {
        const p = this.aMundo(X + g.dx, Y + g.dy);
        let x = libre ? Number(p.x.toFixed(3)) : G.aRejilla(p.x, this.paso);
        let y = libre ? Number(p.y.toFixed(3)) : G.aRejilla(p.y, this.paso);
        const bq = M.ejesBloqueados(this.e, g.id);
        const n0 = M.nudo(this.e, g.id);
        if (bq.x && bq.y) {
          if (!g.avisado) { g.avisado = true; this.alCambiar('error', _t('El nudo {0} tiene el candado puesto: quítalo para moverlo.', n0.nombre)); }
          return;
        }
        if (bq.x) x = n0.x;
        if (bq.y) y = n0.y;
        // imán de alineación: misma x (vertical) o misma y (horizontal) que otro nudo
        this.guiasArrastre = [];
        if (!libre) {
          const al = this.alineaciones(X + g.dx, Y + g.dy, g.id);
          if (al.x && !bq.x) { x = al.x.n.x; this.guiasArrastre.push(al.x); }
          if (al.y && !bq.y) { y = al.y.n.y; this.guiasArrastre.push(al.y); }
        }
        // imán a las barras (no a las del propio nudo): al soltar, el nudo parte la barra
        const bc = bq.x || bq.y || this.guiasArrastre.length ? null : this.barraCerca(X + g.dx, Y + g.dy, g.id);
        if (bc) {
          const A = M.nudo(this.e, bc.a), B = M.nudo(this.e, bc.b);
          const pr = G.proyeccionEnSegmento({ x, y }, A, B);
          if (pr.d > 1e-6) {
            const q = G.proyeccionEnSegmento(p, A, B);
            x = Number((A.x + q.t * (B.x - A.x)).toFixed(6));
            y = Number((A.y + q.t * (B.y - A.y)).toFixed(6));
          }
        }
        this.doc.aplicarSinHistoria((e) => M.moverNudo(e, g.id, x, y));
        const otro = this.nudoProximo(X + g.dx, Y + g.dy, g.id);
        this.fantasma = otro ? { destino: otro.id } : null;
        this.alCambiar('arrastre');
        return;
      }
      if (g.tipo === 'rect') {
        this.rect = { X0: g.X0, Y0: g.Y0, X1: X, Y1: Y };
        this.dibujar();
        return;
      }
      if (g.tipo === 'grupo') {
        const d = this.aMundo(X, Y), d0 = this.aMundo(g.X0, g.Y0);
        let dx = d.x - d0.x, dy = d.y - d0.y;
        const r0 = g.ini[g.ref];
        if (!libre) {
          dx = G.aRejilla(r0.x + dx, this.paso) - r0.x;
          dy = G.aRejilla(r0.y + dy, this.paso) - r0.y;
        }
        const q = this.ejesBloqueadosMulti(g.ini);
        if (q.x) dx = 0;
        if (q.y) dy = 0;
        if (q.x && q.y && !g.avisado) {
          g.avisado = true;
          this.alCambiar('error', _t('La selección no se puede desplazar: alguno de sus nudos tiene candado.'));
        }
        this.doc.aplicarSinHistoria((e) => M.moverNudos(e, g.ini, dx, dy));
        this.alCambiar('arrastre');
        return;
      }
      if (g.tipo === 'barra') {
        const d = this.aMundo(X, Y), d0 = this.aMundo(g.X0, g.Y0);
        let dx = d.x - d0.x, dy = d.y - d0.y;
        if (!libre) {
          dx = G.aRejilla(g.ini.xa + dx, this.paso) - g.ini.xa;
          dy = G.aRejilla(g.ini.ya + dy, this.paso) - g.ini.ya;
        }
        const b0 = M.barra(this.e, g.id);
        const qa = M.ejesBloqueados(this.e, b0.a), qb = M.ejesBloqueados(this.e, b0.b);
        if (qa.x || qb.x) dx = 0;
        if (qa.y || qb.y) dy = 0;
        if ((qa.x || qb.x) && (qa.y || qb.y) && !g.avisado) {
          g.avisado = true;
          this.alCambiar('error', _t('Esta barra no se puede desplazar: alguno de sus nudos tiene candado.'));
        }
        this.doc.aplicarSinHistoria((e) => M.moverBarra(e, g.id, g.ini.xa, g.ini.ya, g.ini.xb, g.ini.yb, dx, dy));
        this.alCambiar('arrastre');
        return;
      }
      if (g.tipo === 'llevar') {
        const n = this.nudoCerca(X, Y, null, 28);
        this.fantasma = { id: g.id, X, Y, destino: n ? n.id : null };
        this.dibujar();
        return;
      }
      if (g.tipo === 'girar') {
        const t = g.id[0];
        const el = t === 'c' ? M.carga(this.e, g.id) : M.apoyo(this.e, g.id);
        const n = el && M.nudo(this.e, el.nudo);
        if (!n) return;
        // la carga apunta al nudo; el apoyo va del suelo (tirador) al nudo
        let a = Math.atan2(-(this.Y(n.y) - Y), this.X(n.x) - X) / G.GRAD;
        if (!ev.shiftKey) {
          // imán a las barras del nudo: en su dirección o perpendicular a ellas
          const iman = this.angulosBarras(n);
          const cerca = iman.find((b) => Math.abs(G.normalizarAngulo(a - b)) <= IMAN_BARRA);
          a = cerca !== undefined && cerca !== null ? G.normalizarAngulo(cerca) : Math.round(a / PASO_GIRO) * PASO_GIRO;
        }
        if (t === 'c') this.doc.aplicarSinHistoria((e) => M.cambiarCarga(e, g.id, { angulo: a }));
        else this.doc.aplicarSinHistoria((e) => M.cambiarApoyo(e, g.id, { angulo: a }));
        this.alCambiar('arrastre');
      }
    }

    alSoltar(ev) {
      const g = this.gesto;
      this.gesto = null;
      if (!g) return;
      const { X, Y } = this.puntoSvg(ev);
      if (g.tipo === 'rect') {
        this.rect = null;
        if (!g.activo) { if (!this.modoMulti) this.limpiarMulti(); this.dibujar(); return; }
        const x0 = Math.min(g.X0, X), x1 = Math.max(g.X0, X), y0 = Math.min(g.Y0, Y), y1 = Math.max(g.Y0, Y);
        const dentro = (n) => { const a = this.X(n.x), b = this.Y(n.y); return a >= x0 && a <= x1 && b >= y0 && b <= y1; };
        const ids = g.base.slice();
        this.e.barras.forEach((b) => { if (dentro(M.nudo(this.e, b.a)) && dentro(M.nudo(this.e, b.b)) && !ids.includes(b.id)) ids.push(b.id); });
        // nudos dentro que no van ya con una barra seleccionada
        const conBarra = new Set();
        ids.forEach((id) => { const b = M.barra(this.e, id); if (b) { conBarra.add(b.a); conBarra.add(b.b); } });
        this.e.nudos.forEach((n) => { if (dentro(n) && !conBarra.has(n.id) && !ids.includes(n.id)) ids.push(n.id); });
        this.fijarMulti(ids);
        return;
      }
      if (g.tipo === 'grupo') {
        if (!g.activo) { if (g.alternar) this.alternarMulti(g.id); return; }
        this.doc.confirmar();
        this.alCambiar('estructura');
        return;
      }
      if (!g.activo && g.alternar) { this.alternarMulti(g.id); return; }
      if (!g.activo) {
        // pulsación sin arrastre: abre (o cierra) la ventana de edición del elemento
        if (g.tipo === 'vista' && g.cota) {
          this.seleccion = null;
          this.ventana = this.ventana === g.cota ? null : g.cota;
          this.alCambiar('seleccion');
          this.dibujar();
          return;
        }
        if (g.tipo === 'vista') { this.multi = []; this.seleccionar(null); return; }
        this.seleccionar(g.id, !g.eraVentana);
        return;
      }
      if (g.tipo === 'nudo') {
        const destino = this.fantasma && this.fantasma.destino;
        this.fantasma = null;
        if (destino) {
          // al soltar sobre otro nudo (o a menos de 0,50 m) se unen; el existente se queda
          const r = this.doc.aplicarSinHistoria((e) => M.unirNudos(e, g.id, destino));
          if (r.error) {
            this.doc.cancelar();
            this.alCambiar('estructura');
            this.alCambiar('error', r.error);
            return;
          }
          this.seleccion = destino;
          this.doc.confirmar();
          if (!this.doc.mensaje && M.nudo(this.e, destino)) this.doc.mensaje = M.avisoUnion(r.llega, M.nudo(this.e, destino).nombre);
        } else this.doc.confirmar();
        this.alCambiar('estructura');
        return;
      }
      if (g.tipo === 'barra' || g.tipo === 'girar') {
        this.doc.confirmar();
        this.alCambiar('estructura');
        return;
      }
      if (g.tipo === 'llevar') {
        this.fantasma = null;
        const n = this.nudoCerca(X, Y, null, 28);
        if (!n) {
          this.alCambiar('error', _t('Suelta el apoyo o la carga sobre un nudo.'));
          this.dibujar();
          return;
        }
        if (g.id[0] === 'a') this.aplicar((e) => M.cambiarApoyo(e, g.id, { nudo: n.id }));
        else this.aplicar((e) => M.cambiarCarga(e, g.id, { nudo: n.id }));
      }
    }

    // ---------- Dibujo ----------

    dibujar() {
      if (this._pendiente) return;
      this._pendiente = true;
      const hacer = () => {
        this._pendiente = false;
        this.svg.innerHTML = this.componer();
      };
      if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(hacer); else hacer();
    }

    dibujarYa() {
      this._pendiente = false;
      this.svg.innerHTML = this.componer();
    }

    componer() {
      const e = this.e;
      this._nombres = [];       // nombres de barra pendientes de colocar
      this.ocupado = [];        // cajas de los textos y símbolos ya dibujados (para colocar resultados sin solapes)
      // superposición de resultados: un objeto o una función que lo da para el estado actual
      this._sup = typeof this.superposicion === 'function' ? this.superposicion() : this.superposicion;
      let g = '';
      g += this.capaRejilla();
      if (this.ver.cotas) g += this.capaCotas();
      g += this.capaBarras();
      if (this.ver.angulos) g += this.capaAngulosBarras();
      g += this.capaApoyos();
      if (this.ver.cargas) g += this.capaCargas();
      const nudos = this.capaNudos();
      // reacciones (posición fija junto a su apoyo) antes que los nombres y valores
      if (this._sup && this._sup.reacciones) g += this._sup.reacciones(this);
      g += this.capaNombres();
      // resultados (fase 3): se dibujan aparte, encima de la estructura y debajo de los nudos
      if (this._sup) g += this._sup.capa(this);
      g += nudos;
      g += this.capaRecto();
      g += this.capaMulti();
      g += this.capaVistaPrevia();
      g += this.capaGuiasArrastre();
      if (!e.nudos.length) {
        g += S.texto(this.W / 2, this.H / 2 - 10, _t('Elige un ejemplo o empieza con «Nudo» o «Barra».'), 'vacio', 'middle');
      }
      return g;
    }

    capaRejilla() {
      const k = this.vista.k;
      let paso = this.paso;
      while (paso * k < 14) paso *= 2;
      const a = this.aMundo(0, this.H);
      const b = this.aMundo(this.W, 0);
      let g = '<g class="rejilla">';
      const ix0 = Math.ceil(a.x / paso), ix1 = Math.floor(b.x / paso);
      const iy0 = Math.ceil(a.y / paso), iy1 = Math.floor(b.y / paso);
      if (ix1 - ix0 < 400 && iy1 - iy0 < 400) {
        for (let i = ix0; i <= ix1; i += 1) {
          const x = i * paso;
          const cls = 'rj' + (Math.abs(x - Math.round(x)) < 1e-9 ? ' may' : '') + (Math.abs(x) < 1e-9 ? ' eje' : '');
          g += `<line x1="${r2(this.X(x))}" y1="0" x2="${r2(this.X(x))}" y2="${this.H}" class="${cls}"/>`;
        }
        for (let i = iy0; i <= iy1; i += 1) {
          const y = i * paso;
          const cls = 'rj' + (Math.abs(y - Math.round(y)) < 1e-9 ? ' may' : '') + (Math.abs(y) < 1e-9 ? ' eje' : '');
          g += `<line x1="0" y1="${r2(this.Y(y))}" x2="${this.W}" y2="${r2(this.Y(y))}" class="${cls}"/>`;
        }
      }
      return g + '</g>';
    }

    // Cotas (m, dos decimales): cadena horizontal bajo la estructura y vertical a su izquierda.
    // Cada cota se puede pulsar para cambiarla y tiene su candado.
    capaCotas() {
      const e = this.e;
      if (e.nudos.length < 2) return '';
      const xs = M.cadenaCotas(e, 'x');
      const ys = M.cadenaCotas(e, 'y');
      const c = M.caja(e);
      let g = '<g class="cotas">';
      if (xs.length > 1) {
        const Yc = this.Y(c.y0) + 82;
        g += this.cadena(xs, Yc, 'x');
        if (xs.length > 2) g += this.cadena([xs[0], xs[xs.length - 1]], Yc + 30, 'x');
      }
      if (ys.length > 1) {
        const Xc = this.X(c.x0) - 66;
        g += this.cadena(ys, Xc, 'y');
        if (ys.length > 2) g += this.cadena([ys[0], ys[ys.length - 1]], Xc - 30, 'y');
      }
      return g + '</g>';
    }

    cadena(lista, fijo, eje) {
      const h = eje === 'x';
      const pos = lista.map((r) => (h ? this.X(r.v) : this.Y(r.v)));
      let g = '';
      const p0 = pos[0], p1 = pos[pos.length - 1];
      g += h ? `<line x1="${r2(p0)}" y1="${r2(fijo)}" x2="${r2(p1)}" y2="${r2(fijo)}" class="ct"/>`
             : `<line x1="${r2(fijo)}" y1="${r2(p0)}" x2="${r2(fijo)}" y2="${r2(p1)}" class="ct"/>`;
      // toda la franja de la cadena de cotas (línea, textos y candados) queda ocupada
      if (h) this.ocupar(Math.min(p0, p1) - 3, fijo - 21, Math.max(p0, p1) + 3, fijo + 8);
      else this.ocupar(fijo - 21, Math.min(p0, p1) - 3, fijo + 8, Math.max(p0, p1) + 3);
      pos.forEach((p) => {
        g += h ? `<line x1="${r2(p)}" y1="${r2(fijo - 7)}" x2="${r2(p)}" y2="${r2(fijo + 7)}" class="ct"/><circle cx="${r2(p)}" cy="${r2(fijo)}" r="2.2" class="ctp"/>`
               : `<line x1="${r2(fijo - 7)}" y1="${r2(p)}" x2="${r2(fijo + 7)}" y2="${r2(p)}" class="ct"/><circle cx="${r2(fijo)}" cy="${r2(p)}" r="2.2" class="ctp"/>`;
      });
      for (let i = 1; i < pos.length; i += 1) {
        if (Math.abs(pos[i] - pos[i - 1]) < 30) continue;
        const v = Math.abs(lista[i].v - lista[i - 1].v);
        const m = (pos[i] + pos[i - 1]) / 2;
        const t = S.num(v);
        const clave = `k${eje}:${lista[i - 1].rep}:${lista[i].rep}`;
        const est = M.candadoCota(this.e, eje, lista[i - 1].rep, lista[i].rep);
        const ancho = t.length * 7.6 + 8;
        const abierta = this.ventana === clave ? ' abierta' : '';
        const tit = est === 'si' ? _t('Cota bloqueada: pulsa para desbloquearla') : est === 'impl' ? _t('Cota fijada: los nudos de sus dos extremos tienen candado') : _t('Pulsa para bloquear esta cota');
        if (h) {
          g += _t('<g class="cota{0}{1}" data-cota="{2}"><rect x="{3}" y="{4}" width="{5}" height="18" rx="4" class="cota-hit"/>{6}<title>Pulsa para cambiar esta cota</title></g>', est !== 'no' ? ' bloq' : '', abierta, clave, r2(m - ancho / 2), r2(fijo - 21), r2(ancho), S.texto(m, fijo - 7, t, 'ctt', 'middle'));
          this.ocupar(m - ancho / 2, fijo - 21, m + ancho / 2, fijo - 3);
          g += candado(m + ancho / 2 + 9, fijo - 11, est, clave, tit);
        } else {
          g += _t('<g class="cota{0}{1}" data-cota="{2}"><rect x="{3}" y="{4}" width="18" height="{5}" rx="4" class="cota-hit"/>{6}<title>Pulsa para cambiar esta cota</title></g>', est !== 'no' ? ' bloq' : '', abierta, clave, r2(fijo - 21), r2(m - ancho / 2), r2(ancho), S.texto(fijo - 7, m, t, 'ctt', 'middle', ` transform="rotate(-90 ${r2(fijo - 7)} ${r2(m)})"`));
          this.ocupar(fijo - 21, m - ancho / 2, fijo - 3, m + ancho / 2);
          g += candado(fijo - 11, m - ancho / 2 - 9, est, clave, tit);
        }
      }
      return g;
    }

    capaBarras() {
      const e = this.e;
      const cg = this.centroPantalla();
      let g = '<g class="barras">';
      e.barras.forEach((b) => {
        const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
        const x1 = this.X(A.x), y1 = this.Y(A.y), x2 = this.X(B.x), y2 = this.Y(B.y);
        const sel = this.seleccion === b.id || this.enMulti(b.id) ? ' sel' : '';
        const l = `x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}"`;
        // con resultados: clase y grosor según el esfuerzo (lo decide la superposición)
        const est = this._sup ? this._sup.barra(b) : null;
        const extra = est ? ` ${est.cls}"${est.ancho ? ` style="stroke-width:${r2(est.ancho)}px"` : ''}` : '"';
        g += `<g class="obj ob-barra${sel}" data-id="${b.id}"><line ${l} class="hit"/><line ${l} class="barra${extra}/>`;
        const L = Math.hypot(x2 - x1, y2 - y1) || 1;
        if (L > 20) {
          // el nombre (y, con resultados, el valor del axil) se coloca después (capaNombres),
          // cuando ya se conocen cargas, apoyos y reacciones
          this._nombres.push({ b, x1, y1, x2, y2, L, sel: !!sel, sep: 14 + (est && est.ancho ? Math.max(0, est.ancho / 2 - 2) : 0) });
        }
        g += '</g>';
      });
      return g + '</g>';
    }

    // Nombres de las barras: paralelos a la barra, legibles (nunca boca abajo), por fuera si
    // caben; si no, por dentro o desplazados a lo largo de la barra (sin pisar otros textos).
    // Nombres de las barras y, con resultados, el valor del axil debajo del nombre: un bloque
    // paralelo a la barra, legible (nunca boca abajo), por fuera si cabe; si no, por dentro o
    // desplazado a lo largo de la barra, sin pisar otros textos ni cortar barras. Si el bloque
    // con el valor no cabe en ningún sitio, se escribe solo el nombre y el valor se anota como
    // «sin sitio» (salvo en la barra seleccionada, que siempre lo lleva).
    capaNombres() {
      const e = this.e;
      const cg = this.centroPantalla();
      this._omitidas = [];
      let g = '<g class="nombres">';
      const LIN = 17;
      this._nombres.forEach(({ b, x1, y1, x2, y2, L, sel, sep }) => {
        const val = this._sup && this._sup.valorBarra ? this._sup.valorBarra(b) : null;
        const nom = M.nombreBarra(e, b);
        const conNombre = this.ver.nombres && L > 46;
        if (!conNombre && !val) return;
        let nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        if ((cg.X - mx) * nx + (cg.Y - my) * ny > 0) { nx = -nx; ny = -ny; }
        let ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
        if (ang > 90) ang -= 180;
        if (ang <= -90) ang += 180;
        const ux = Math.cos(ang * G.GRAD), uy = Math.sin(ang * G.GRAD);
        const base = sep - 7;   // hueco entre la barra y el bloque
        const bloque = (lineas) => {
          const w = Math.max(...lineas.map((l) => l.w)) + 4, h = LIN * lineas.length + 2;
          // el bloque lleva el nombre de la barra: puede separarse algo de ella sin ambigüedad
          for (const extra of [0, 9, 18]) for (const [lado, t] of [[1, 0.5], [-1, 0.5], [1, 0.38], [1, 0.62], [-1, 0.38], [-1, 0.62], [1, 0.27], [1, 0.73], [-1, 0.27], [-1, 0.73], [1, 0.2], [1, 0.8], [-1, 0.2], [-1, 0.8]]) {
            const px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t;
            const d = base + extra + h / 2;
            const r = { cx: px + lado * nx * d, cy: py + lado * ny * d, hw: w / 2, hh: h / 2, ux, uy };
            if (this.libreRot(r, 1.5) && !this.cortaBarraRot(r)) return r;
          }
          return null;
        };
        const lNom = conNombre ? [{ w: 8.4 * nom.length }] : [];
        let lineas = val ? [...lNom, { w: 7.8 * val.txt.length }] : lNom;
        let r = bloque(lineas);
        let conValor = !!val;
        // si el bloque no cabe: nombre a un lado de la barra y valor al otro, a la misma altura
        if (!r && val && lNom.length) {
          const wN = lNom[0].w + 4, wV = 7.8 * val.txt.length + 4, h = LIN + 2, d = base + h / 2;
          for (const t of [0.5, 0.38, 0.62, 0.27, 0.73, 0.2, 0.8]) {
            const px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t;
            for (const lado of [1, -1]) {
              const rN = { cx: px + lado * nx * d, cy: py + lado * ny * d, hw: wN / 2, hh: h / 2, ux, uy };
              const rV = { cx: px - lado * nx * d, cy: py - lado * ny * d, hw: wV / 2, hh: h / 2, ux, uy };
              // el nombre debe quedar encima del valor en la lectura (eje y local hacia abajo)
              const arriba = (rN.cx - rV.cx) * -uy + (rN.cy - rV.cy) * ux < 0;
              if (!arriba) continue;
              if (this.libreRot(rN, 1.5) && this.libreRot(rV, 1.5) && !this.cortaBarraRot(rN) && !this.cortaBarraRot(rV)) {
                this.ocuparRot(rN); this.ocuparRot(rV);
                const trN = `rotate(${r2(ang)} ${r2(rN.cx)} ${r2(rN.cy)})`, trV = `rotate(${r2(ang)} ${r2(rV.cx)} ${r2(rV.cy)})`;
                g += `<text x="${r2(rN.cx)}" y="${r2(rN.cy)}" class="nb${sel ? ' sel' : ''}" data-barra="${b.id}" text-anchor="middle" dominant-baseline="central" transform="${trN}">${S.esc(nom)}</text>`;
                g += `<text x="${r2(rV.cx)}" y="${r2(rV.cy)}" class="${val.cls}" data-barra="${b.id}" text-anchor="middle" dominant-baseline="central" transform="${trV}">${S.esc(val.txt)}${val.titulo ? `<title>${S.esc(val.titulo)}</title>` : ''}</text>`;
                return;
              }
            }
          }
        }
        // si tampoco: nombre y valor por separado, cada uno donde quepa junto a la barra
        if (!r && val && lNom.length) {
          const rN = bloque(lNom);
          if (rN) {
            this.ocuparRot(rN);
            const rV = bloque([{ w: 7.8 * val.txt.length }]);
            if (rV) {
              this.ocuparRot(rV);
              g += `<text x="${r2(rN.cx)}" y="${r2(rN.cy)}" class="nb${sel ? ' sel' : ''}" data-barra="${b.id}" text-anchor="middle" dominant-baseline="central" transform="rotate(${r2(ang)} ${r2(rN.cx)} ${r2(rN.cy)})">${S.esc(nom)}</text>`;
              g += `<text x="${r2(rV.cx)}" y="${r2(rV.cy)}" class="${val.cls}" data-barra="${b.id}" text-anchor="middle" dominant-baseline="central" transform="rotate(${r2(ang)} ${r2(rV.cx)} ${r2(rV.cy)})">${S.esc(val.txt)}${val.titulo ? `<title>${S.esc(val.titulo)}</title>` : ''}</text>`;
              return;
            }
            this.ocupado.pop();
          }
        }
        if (!r && val && sel) {
          // la seleccionada lleva siempre su valor (en la posición por defecto)
          const h = LIN * lineas.length + 2, d = base + h / 2;
          r = { cx: mx + nx * d, cy: my + ny * d, hw: Math.max(...lineas.map((l) => l.w)) / 2 + 2, hh: h / 2, ux, uy };
        }
        if (!r && val) {
          this._omitidas.push(nom);
          conValor = false;
          lineas = lNom;
          if (!lineas.length) return;
          r = bloque(lineas);
        }
        if (!r) {
          const h = LIN + 2, d = base + h / 2;
          r = { cx: mx + nx * d, cy: my + ny * d, hw: lineas[0].w / 2 + 2, hh: h / 2, ux, uy };
        }
        this.ocuparRot(r);
        const tr = `rotate(${r2(ang)} ${r2(r.cx)} ${r2(r.cy)})`;
        const n = lineas.length;
        const yLinea = (i) => r.cy + (i - (n - 1) / 2) * LIN;
        let i = 0;
        if (conNombre) {
          g += `<text x="${r2(r.cx)}" y="${r2(yLinea(i))}" class="nb${sel ? ' sel' : ''}" data-barra="${b.id}" text-anchor="middle" dominant-baseline="central" transform="${tr}">${S.esc(nom)}</text>`;
          i += 1;
        }
        if (conValor) {
          g += `<text x="${r2(r.cx)}" y="${r2(yLinea(i))}" class="${val.cls}" data-barra="${b.id}" text-anchor="middle" dominant-baseline="central" transform="${tr}">${S.esc(val.txt)}${val.titulo ? `<title>${S.esc(val.titulo)}</title>` : ''}</text>`;
        }
      });
      return g + '</g>';
    }

    // Caja girada r = { cx, cy, hw, hh, ux, uy } (centro, semiancho y semialto, dirección del ancho).
    static cajaEje(r) {
      const ex = Math.abs(r.hw * r.ux) + Math.abs(r.hh * r.uy), ey = Math.abs(r.hw * r.uy) + Math.abs(r.hh * r.ux);
      return { x0: r.cx - ex, y0: r.cy - ey, x1: r.cx + ex, y1: r.cy + ey };
    }

    ocuparRot(r) {
      const c = Editor.cajaEje(r);
      if (this.ocupado) this.ocupado.push({ ...c, r });
    }

    // ¿Está libre la caja girada? (separación por ejes entre rectángulos orientados)
    libreRot(r, holgura) {
      const hg = holgura || 0;
      const R = { ...r, hw: r.hw + hg, hh: r.hh + hg };
      const c = Editor.cajaEje(R);
      if (c.x0 < 2 || c.y0 < 2 || c.x1 > this.W - 2 || c.y1 > this.H - 2) return false;
      const ejes = (q) => [[q.ux, q.uy], [-q.uy, q.ux]];
      const proy = (q, a) => ({ m: q.cx * a[0] + q.cy * a[1], e: q.hw * Math.abs(q.ux * a[0] + q.uy * a[1]) + q.hh * Math.abs(-q.uy * a[0] + q.ux * a[1]) });
      return !(this.ocupado || []).some((o) => {
        if (c.x1 <= o.x0 || c.x0 >= o.x1 || c.y1 <= o.y0 || c.y0 >= o.y1) return false;
        const Q = o.r || { cx: (o.x0 + o.x1) / 2, cy: (o.y0 + o.y1) / 2, hw: (o.x1 - o.x0) / 2, hh: (o.y1 - o.y0) / 2, ux: 1, uy: 0 };
        return [...ejes(R), ...ejes(Q)].every((a) => {
          const p = proy(R, a), q = proy(Q, a);
          return Math.abs(p.m - q.m) < p.e + q.e;
        });
      });
    }

    // ¿Corta la caja girada alguna barra?
    cortaBarraRot(r) {
      const e = this.e;
      return e.barras.some((b) => {
        const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
        const loc = (X, Y) => [(X - r.cx) * r.ux + (Y - r.cy) * r.uy, -(X - r.cx) * r.uy + (Y - r.cy) * r.ux];
        const [x0, y0] = loc(this.X(A.x), this.Y(A.y));
        const [xb, yb] = loc(this.X(B.x), this.Y(B.y));
        const dx = xb - x0, dy = yb - y0;
        let t0 = 0, t1 = 1;
        const p = [-dx, dx, -dy, dy], q = [x0 + r.hw, r.hw - x0, y0 + r.hh, r.hh - y0];
        for (let i = 0; i < 4; i += 1) {
          if (p[i] === 0) { if (q[i] < 0) return false; continue; }
          const k = q[i] / p[i];
          if (p[i] < 0) { if (k > t1) return false; if (k > t0) t0 = k; } else { if (k < t0) return false; if (k < t1) t1 = k; }
        }
        return t0 <= t1;
      });
    }

    // ¿Corta la caja c alguna barra (en px)? excepto: id de una barra que no cuenta.
    cortaBarra(c, excepto) {
      const e = this.e;
      return e.barras.some((b) => {
        if (b.id === excepto) return false;
        const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
        let x0 = this.X(A.x), y0 = this.Y(A.y);
        const dx = this.X(B.x) - x0, dy = this.Y(B.y) - y0;
        // recorte de Liang-Barsky del segmento con la caja
        let t0 = 0, t1 = 1;
        const p = [-dx, dx, -dy, dy], q = [x0 - c.x0, c.x1 - x0, y0 - c.y0, c.y1 - y0];
        for (let i = 0; i < 4; i += 1) {
          if (p[i] === 0) { if (q[i] < 0) return false; continue; }
          const r = q[i] / p[i];
          if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
          else { if (r < t0) return false; if (r < t1) t1 = r; }
        }
        return t0 <= t1;
      });
    }

    // Registro de zonas ocupadas (px): { x0, y0, x1, y1 }.
    ocupar(x0, y0, x1, y1) {
      if (this.ocupado) this.ocupado.push({ x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) });
    }

    // Caja aproximada de un texto de una línea (y: línea base; ancla: start, middle o end).
    ocuparTexto(x, y, t, ancla, ancho) {
      const w = (ancho || 7) * String(t).replace(/<[^>]*>/g, '').length;
      const x0 = ancla === 'middle' ? x - w / 2 : ancla === 'end' ? x - w : x;
      this.ocupar(x0, y - 12, x0 + w, y + 4);
    }

    // ¿Está libre la caja? (no se cruza con nada registrado ni sale del dibujo)
    libre(c) {
      if (c.x0 < 2 || c.y0 < 2 || c.x1 > this.W - 2 || c.y1 > this.H - 2) return false;
      return !(this.ocupado || []).some((o) => c.x0 < o.x1 && c.x1 > o.x0 && c.y0 < o.y1 && c.y1 > o.y0);
    }

    centroPantalla() {
      const c = M.caja(this.e);
      if (!c) return { X: this.W / 2, Y: this.H / 2 };
      return { X: this.X((c.x0 + c.x1) / 2), Y: this.Y((c.y0 + c.y1) / 2) };
    }

    // Ángulo de cada barra inclinada con la horizontal, junto a su nudo más bajo.
    capaAngulosBarras() {
      const e = this.e;
      const usados = {};
      let g = '<g class="angulos">';
      e.barras.forEach((b) => {
        const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
        const th = G.anguloConHorizontal(A, B);
        if (th < 0.01 || th > 89.99) return;
        const [P, Q] = A.y <= B.y ? [A, B] : [B, A];
        const haciaDerecha = Q.x > P.x;
        const ref = haciaDerecha ? 0 : 180;
        const fin = haciaDerecha ? th : 180 - th;
        const clave = P.id + (haciaDerecha ? 'd' : 'i');
        const i = usados[clave] = (usados[clave] || 0) + 1;
        const r = 30 + 13 * (i - 1);
        const X = this.X(P.x), Y = this.Y(P.y);
        if (Math.hypot(this.X(Q.x) - X, this.Y(Q.y) - Y) < r + 14) return;
        g += `<line x1="${r2(X)}" y1="${r2(Y)}" x2="${r2(X + (haciaDerecha ? 1 : -1) * (r + 10))}" y2="${r2(Y)}" class="angref"/>`;
        g += S.arco(X, Y, r, ref, fin, 'angarc');
        const med = (ref + fin) / 2 * G.GRAD;
        g += S.texto(X + (r + 16) * Math.cos(med), Y - (r + 16) * Math.sin(med) + 4, S.num(th) + '°', 'angt', haciaDerecha ? 'start' : 'end');
        this.ocuparTexto(X + (r + 16) * Math.cos(med), Y - (r + 16) * Math.sin(med) + 4, S.num(th) + '°', haciaDerecha ? 'start' : 'end', 6.4);
        this.ocupar(X + (haciaDerecha ? 0 : -r - 2), Y - Math.sin(th * G.GRAD) * r - 2, X + (haciaDerecha ? r + 2 : 0), Y + 1);
      });
      return g + '</g>';
    }

    capaApoyos() {
      const e = this.e;
      let g = '<g class="apoyos">';
      e.apoyos.forEach((a) => {
        const n = M.nudo(e, a.nudo);
        let X = this.X(n.x), Y = this.Y(n.y);
        const f = this.fantasma && this.fantasma.id === a.id ? this.fantasma : null;
        if (f) { X = f.X; Y = f.Y; }
        const d = this.abajoApoyo(a);
        const sel = this.seleccion === a.id ? ' sel' : '';
        g += `<g class="obj ob-apoyo${sel}${f ? ' fantasma' : ''}" data-id="${a.id}">`;
        g += `<circle cx="${r2(X + d.x * 26)}" cy="${r2(Y + d.y * 26)}" r="24" class="hit"/>`;
        g += a.tipo === 'fijo' ? S.apoyoFijo(X, Y, a.angulo) : S.apoyoMovil(X, Y, a.angulo);
        this.ocupar(X + d.x * 26 - 24, Y + d.y * 26 - 24, X + d.x * 26 + 24, Y + d.y * 26 + 24);
        if (this.ver.angulos && (a.refBarra || Math.abs(a.angulo - 90) > 0.01)) {
          g += S.texto(X + d.x * 98, Y + d.y * 98 + 5, a.refBarra ? 'α′ = ' + S.num(a.angLocal) + _t('° local') : 'α = ' + S.num(a.angulo) + '°', 'angt', 'middle');
          this.ocuparTexto(X + d.x * 98, Y + d.y * 98 + 5, a.refBarra ? 'α′ = ' + S.num(a.angLocal) + _t('° local') : 'α = ' + S.num(a.angulo) + '°', 'middle');
        }
        if (!f) {
          const hx = X + d.x * DIST_ASA_APOYO, hy = Y + d.y * DIST_ASA_APOYO;
          g += `<g class="asa" data-asa="${a.id}"><circle cx="${r2(hx)}" cy="${r2(hy)}" r="12" class="hit"/><circle cx="${r2(hx)}" cy="${r2(hy)}" r="5.5" class="asa-c"/></g>`;
        }
        g += '</g>';
      });
      return g + '</g>';
    }

    capaCargas() {
      const e = this.e;
      let g = '<g class="cargas">';
      e.cargas.forEach((c) => {
        const n = M.nudo(e, c.nudo);
        let X = this.X(n.x), Y = this.Y(n.y);
        const f = this.fantasma && this.fantasma.id === c.id ? this.fantasma : null;
        if (f) { X = f.X; Y = f.Y; }
        const ux = Math.cos(c.angulo * G.GRAD);
        const uy = -Math.sin(c.angulo * G.GRAD);
        const xt = X - ux * (LARGO_CARGA + 8), yt = Y - uy * (LARGO_CARGA + 8);
        const xp = X - ux * 8, yp = Y - uy * 8;
        const sel = this.seleccion === c.id ? ' sel' : '';
        g += `<g class="obj ob-carga${sel}${f ? ' fantasma' : ''}" data-id="${c.id}">`;
        g += `<line x1="${r2(xt)}" y1="${r2(yt)}" x2="${r2(xp)}" y2="${r2(yp)}" class="hit"/>`;
        // en su color propio (verde azulado): se ve aunque caiga sobre una barra
        g += S.flecha(xt, yt, xp, yp, 'ld', 14);
        const nom = S.subindice(M.nombreCarga(e, c));
        let lx = xt - ux * 14, ly = yt - uy * 14 + 5;
        let ancla = ux > 0.35 ? 'end' : ux < -0.35 ? 'start' : 'middle';
        let dy = Math.abs(ux) <= 0.35 ? (uy > 0 ? -4 : 10) : 0;
        const rot = `${M.nombreCarga(e, c)} = ${S.numCorto(c.P)} kN`;
        // si el rótulo, centrado sobre la flecha, cruza una barra (carga en la línea de una
        // barra), se pasa al lado de la cola de la flecha
        const cajaRot = (x, y, a) => { const w = 7 * rot.length, x0 = a === 'middle' ? x - w / 2 : a === 'end' ? x - w : x; return { x0, y0: y - 12, x1: x0 + w, y1: y + 4 }; };
        if (ancla === 'middle' && this.cortaBarra(cajaRot(lx, ly + dy, ancla))) {
          const alt = [[xt + 8, yt + 5, 'start'], [xt - 8, yt + 5, 'end']].find(([x, y, a]) => !this.cortaBarra(cajaRot(x, y, a)) && this.libre(cajaRot(x, y, a)));
          if (alt) { [lx, ly, ancla] = alt; dy = 0; }
        }
        g += S.texto(lx, ly + dy, `${nom} = ${S.numCorto(c.P)} kN`, 'ldt', ancla);
        this.ocuparTexto(lx, ly + dy, rot, ancla);
        this.ocupar(Math.min(xt, xp) - 5, Math.min(yt, yp) - 5, Math.max(xt, xp) + 5, Math.max(yt, yp) + 5);
        if (this.ver.angulos && c.refBarra) {
          // ejes locales: ángulo medido desde la dirección de la barra
          const db = c.dirRef;
          const ub = { x: Math.cos(db * G.GRAD), y: -Math.sin(db * G.GRAD) };
          g += `<line x1="${r2(xt)}" y1="${r2(yt)}" x2="${r2(xt + ub.x * 38)}" y2="${r2(yt + ub.y * 38)}" class="angref"/>`;
          const fin = db + c.angLocal;
          if (Math.abs(c.angLocal) > 0.01 && Math.abs(Math.abs(c.angLocal) - 180) > 0.01) {
            g += S.arco(xt, yt, 24, db, fin, 'angarc');
            const med = (db + fin) / 2 * G.GRAD;
            g += S.texto(xt + 40 * Math.cos(med), yt - 40 * Math.sin(med) + 4, S.num(c.angLocal) + _t('° local'), 'angt', 'middle');
          }
        } else if (this.ver.angulos) {
          const th = Math.abs(c.angulo) % 90;
          if (th > 0.01 && th < 89.99) {
            const ref = ux >= 0 ? 0 : 180;
            let fin = Math.atan2(-uy, ux) / G.GRAD;
            if (ref === 180 && fin < 0) fin += 360;
            const agudo = Math.abs(fin - ref);
            g += `<line x1="${r2(xt)}" y1="${r2(yt)}" x2="${r2(xt + (ux >= 0 ? 34 : -34))}" y2="${r2(yt)}" class="angref"/>`;
            g += S.arco(xt, yt, 24, ref, fin, 'angarc');
            const med = (ref + fin) / 2 * G.GRAD;
            g += S.texto(xt + 38 * Math.cos(med), yt - 38 * Math.sin(med) + 4, S.num(agudo) + '°', 'angt', ux >= 0 ? 'start' : 'end');
          }
        }
        if (!f) g += `<g class="asa" data-asa="${c.id}"><circle cx="${r2(xt)}" cy="${r2(yt)}" r="12" class="hit"/><circle cx="${r2(xt)}" cy="${r2(yt)}" r="5.5" class="asa-c"/></g>`;
        g += '</g>';
      });
      return g + '</g>';
    }

    // Nudos (articulaciones) y sus letras, en la dirección más despejada.
    capaNudos() {
      const e = this.e;
      const destino = this.fantasma && this.fantasma.destino;
      let g = '<g class="nudos">';
      e.nudos.forEach((n) => {
        const X = this.X(n.x), Y = this.Y(n.y);
        const cls = (this.seleccion === n.id || this.enMulti(n.id) ? ' sel' : '') + (this.desde === n.id ? ' ini' : '') + (destino === n.id ? ' destino' : '');
        g += `<g class="obj ob-nudo${cls}" data-id="${n.id}"><circle cx="${r2(X)}" cy="${r2(Y)}" r="${RADIO_PICK}" class="hit"/><circle cx="${r2(X)}" cy="${r2(Y)}" r="6" class="art"/>`;
        const a = this.direccionLibre(n);
        const lx = X + 19 * Math.cos(a), ly = Y - 19 * Math.sin(a);
        g += S.texto(lx, ly + 5.5, S.esc(n.nombre), 'lt', 'middle');
        this.ocupar(X - 9, Y - 9, X + 9, Y + 9);
        this.ocuparTexto(lx, ly + 5.5, n.nombre, 'middle', 9);
        g += '</g>';
        if (n.bloqueado) g += candado(lx + (Math.cos(a) >= -0.1 ? 15 : -15), ly, true, n.id, _t('Nudo {0} con candado: no se mueve. Pulsa para quitarlo.', S.esc(n.nombre)));
      });
      return g + '</g>';
    }

    direccionLibre(n) {
      const e = this.e;
      const ocupadas = [];
      e.barras.forEach((b) => {
        if (b.a !== n.id && b.b !== n.id) return;
        const o = M.nudo(e, b.a === n.id ? b.b : b.a);
        ocupadas.push(Math.atan2(o.y - n.y, o.x - n.x));
      });
      if (this.ver.cargas) {
        e.cargas.forEach((c) => {
          if (c.nudo === n.id) ocupadas.push(c.angulo * G.GRAD + Math.PI);
        });
      }
      e.apoyos.forEach((a) => { if (a.nudo === n.id) ocupadas.push(a.angulo * G.GRAD + Math.PI); });
      const candidatos = [45, 135, 225, 315, 90, 0, 180, 270].map((d) => d * G.GRAD);
      let mejor = candidatos[0], dm = -1;
      candidatos.forEach((c, i) => {
        let d = Math.PI;
        ocupadas.forEach((o) => {
          let z = Math.abs(c - o) % (2 * Math.PI);
          if (z > Math.PI) z = 2 * Math.PI - z;
          d = Math.min(d, z);
        });
        d -= i * 0.01;
        if (d > dm) { dm = d; mejor = c; }
      });
      return mejor;
    }

    // Líneas guía mientras se arrastra un nudo alineado con otro.
    capaGuiasArrastre() {
      const destino = this.gesto && this.gesto.tipo === 'nudo' && this.fantasma && this.fantasma.destino;
      if (destino) {
        const n = M.nudo(this.e, this.gesto.id), d = M.nudo(this.e, destino);
        if (!n || !d) return '';
        const X = this.X(d.x), Y = this.Y(d.y);
        const txt = _t('Al soltar, {0} se une a {1}', n.nombre, d.nombre);
        const izq = X + 16 + txt.length * 7.3 > this.W - 4;
        return '<g class="previa">' + S.texto(izq ? X - 16 : X + 16, Y + 22, txt, 'coord aviso-union', izq ? 'end' : null) + '</g>';
      }
      const gs = this.gesto && this.gesto.tipo === 'nudo' ? this.guiasArrastre || [] : [];
      const n = gs.length && M.nudo(this.e, this.gesto.id);
      if (!n) return '';
      let g = '<g class="previa">';
      gs.forEach((a) => {
        const Xn = this.X(a.n.x), Yn = this.Y(a.n.y);
        g += a.eje === 'x' ? `<line x1="${r2(Xn)}" y1="0" x2="${r2(Xn)}" y2="${this.H}" class="ref-guia"/>`
                           : `<line x1="0" y1="${r2(Yn)}" x2="${this.W}" y2="${r2(Yn)}" class="ref-guia"/>`;
        g += `<path d="M${r2(Xn - 5)} ${r2(Yn - 5)}l10 10M${r2(Xn + 5)} ${r2(Yn - 5)}l-10 10" class="ref-marca"/>`;
      });
      const X = this.X(n.x), Y = this.Y(n.y);
      const txt = gs.map((a) => (a.eje === 'x' ? 'misma x que ' : 'misma y que ') + a.n.nombre).join(' · ');
      const izq = X + 14 + txt.length * 7.3 > this.W - 4;
      g += S.texto(izq ? X - 14 : X + 14, Y - 14, txt, 'coord', izq ? 'end' : null);
      return g + '</g>';
    }

    capaVistaPrevia() {
      const c = this.cursor;
      if (!c || this.gesto) return '';
      let g = '<g class="previa">';
      const X = this.X(c.x), Y = this.Y(c.y);
      if (this.herramienta === 'barra' && this.desde) {
        const d = M.nudo(this.e, this.desde);
        if (d) g += `<line x1="${r2(this.X(d.x))}" y1="${r2(this.Y(d.y))}" x2="${r2(X)}" y2="${r2(Y)}" class="barra-previa"/>`;
      }
      if (!c.nudo) g += `<circle cx="${r2(X)}" cy="${r2(Y)}" r="6" class="nudo-previa"/>`;
      const NOMBRE_REF = { medio: _t('Punto medio'), perp: _t('Perpendicular'), normal: _t('Perpendicular a la barra'), nudo: _t('Nudo'), alin: _t('Alineado') };
      (c.guias || []).forEach((a) => {
        const Xn = this.X(a.n.x), Yn = this.Y(a.n.y);
        g += a.eje === 'x' ? `<line x1="${r2(Xn)}" y1="0" x2="${r2(Xn)}" y2="${this.H}" class="ref-guia"/>`
                           : `<line x1="0" y1="${r2(Yn)}" x2="${this.W}" y2="${r2(Yn)}" class="ref-guia"/>`;
        g += `<path d="M${r2(Xn - 5)} ${r2(Yn - 5)}l10 10M${r2(Xn + 5)} ${r2(Yn - 5)}l-10 10" class="ref-marca"/>`;
      });
      if (c.ref === 'medio') g += `<path d="M${r2(X)} ${r2(Y - 10)}L${r2(X + 9)} ${r2(Y + 6)}L${r2(X - 9)} ${r2(Y + 6)}Z" class="ref-marca"/>`;
      if (c.ref === 'perp' || c.ref === 'normal') g += `<path d="M${r2(X - 9)} ${r2(Y + 8)}H${r2(X + 9)}M${r2(X)} ${r2(Y + 8)}V${r2(Y - 9)}" class="ref-marca"/>`;
      if (c.ref === 'normal' && this.desde) {
        const d = M.nudo(this.e, this.desde);
        if (d) g += `<line x1="${r2(this.X(d.x))}" y1="${r2(this.Y(d.y))}" x2="${r2(X)}" y2="${r2(Y)}" class="ref-guia"/>`;
      }
      const partes = [];
      if (c.ref && c.ref !== 'nudo' && c.ref !== 'alin' && NOMBRE_REF[c.ref]) partes.push(NOMBRE_REF[c.ref]);
      (c.guias || []).forEach((a) => partes.push((a.eje === 'x' ? 'misma x que ' : 'misma y que ') + a.n.nombre));
      const txt = `(${S.num(c.x)}; ${S.num(c.y)})` + (partes.length ? ' · ' + partes.join(' · ') : '');
      const izq = X + 12 + txt.length * 7.3 > this.W - 4;
      g += S.texto(izq ? X - 12 : X + 12, Y - 12, txt, 'coord', izq ? 'end' : null);
      return g + '</g>';
    }
  }

  raiz.EA = raiz.EA || {};
  raiz.EA.Editor = Editor;
})(typeof window !== 'undefined' ? window : globalThis);
