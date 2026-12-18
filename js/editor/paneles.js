/* =====================================================================
   Estructuras articuladas planas · Edición numérica
   Listas laterales (nudos, barras, apoyos, cargas) y ventana flotante que se
   abre al pulsar un elemento en el dibujo. Las dos usan las mismas filas.
   Los campos admiten coma o punto decimal. Mientras se escribe, el dibujo
   se actualiza en directo; el cambio entra en el historial al salir del campo.
   La rueda del ratón cambia el valor de un campo que ya tiene el foco.
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));

  const M = raiz.EA.Modelo;
  const S = raiz.EA.Svg;
  const G = raiz.EA.Geometria;

  const X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  // Pasos de la rueda del ratón (con Mayús, ×10).
  const PASO = { x: 0.1, y: 0.1, P: 1, angulo: 5, angLocal: 5, cota: 0.05 };

  // Icono de candado para los botones (abierto o cerrado).
  function icoCandado(on) {
    return `<svg viewBox="-8 -10 16 18" class="lki${on ? ' on' : ''}" aria-hidden="true"><path class="sh" d="${on ? 'M-3 -2.5v-3a3 3 0 0 1 6 0v3' : 'M-3 -2.5v-3a3 3 0 0 1 6 0v-1'}"/><rect class="bd" x="-4.5" y="-2.5" width="9" height="7.5" rx="1.5"/></svg>`;
  }

  class Paneles {
    // cont: {nudos, barras, apoyos, cargas} (listas) · ventana: contenedor de la ventana flotante
    constructor(cont, ventana, editor, alCambiar) {
      this.cont = cont;
      this.vent = ventana;
      this.editor = editor;
      this.alCambiar = alCambiar;
      this.todos = [...Object.values(cont), ventana];
      this.todos.forEach((el) => this.instalar(el));
      this.moverVentanaConTitulo();
      // el cuadro de una cota se cierra al salir de él (tras aplicar el valor)
      ventana.addEventListener('focusout', () => {
        setTimeout(() => {
          if (this.editor.ventana && this.editor.ventana[0] === 'k' && !ventana.contains(document.activeElement)) this.editor.cerrarVentana();
        }, 0);
      });
    }

    // La ventana flotante se arrastra por su título; mientras siga abierta para el mismo
    // elemento, conserva la posición elegida.
    moverVentanaConTitulo() {
      const v = this.vent;
      this.posManual = null;
      v.addEventListener('pointerdown', (ev) => {
        const t = ev.target.closest && ev.target.closest('.pt');
        if (!t || ev.button !== 0) return;
        ev.preventDefault();
        // al arrastrarla, la ventana pasa a estar fija en la pantalla: puede salir del dibujo
        const r0 = v.getBoundingClientRect();
        const x0 = ev.clientX, y0 = ev.clientY;
        v.style.position = 'fixed';
        v.style.left = Math.round(r0.left) + 'px';
        v.style.top = Math.round(r0.top) + 'px';
        v.classList.add('arrastrando');
        const mover = (e2) => {
          const x = Math.max(0, Math.min(window.innerWidth - r0.width, r0.left + e2.clientX - x0));
          const y = Math.max(0, Math.min(window.innerHeight - 40, r0.top + e2.clientY - y0));
          v.style.left = Math.round(x) + 'px';
          v.style.top = Math.round(y) + 'px';
          this.posManual = { id: this.editor.ventana, x, y };
        };
        const soltar = () => {
          v.classList.remove('arrastrando');
          window.removeEventListener('pointermove', mover);
          window.removeEventListener('pointerup', soltar);
          window.removeEventListener('pointercancel', soltar);
        };
        window.addEventListener('pointermove', mover);
        window.addEventListener('pointerup', soltar);
        window.addEventListener('pointercancel', soltar);
      });
    }

    get doc() { return this.editor.doc; }
    get e() { return this.editor.doc.estado; }

    // ---------- Piezas de las filas ----------

    campo(id, nombre, valor, etiqueta, unidad, ancho) {
      return `<label class="fld"><span class="ul">${etiqueta}</span><input type="text" inputmode="decimal" class="num" data-campo="${nombre}" data-id="${id}" value="${S.numCorto(valor, 3)}" style="width:${ancho || 74}px" aria-label="${etiqueta.replace(/<[^>]+>/g, '')}"><span class="u">${unidad}</span></label>`;
    }

    borrar(id, texto) {
      return `<button type="button" class="del" data-borrar="${id}" title="${texto}" aria-label="${texto}">${X_SVG}</button>`;
    }

    selectorNudo(id, actual) {
      const op = this.e.nudos.map((n) => `<option value="${n.id}"${n.id === actual ? ' selected' : ''}>${S.esc(n.nombre)}</option>`).join('');
      return `<label class="fld"><span class="ul">${_t('Nudo')}</span><select data-campo="nudo" data-id="${id}">${op}</select></label>`;
    }

    botonCandado(clave, on, titOn, titOff) {
      return `<button type="button" class="lkb${on ? ' on' : ''}" data-candado="${clave}" aria-pressed="${!!on}" title="${on ? titOn : titOff}" aria-label="${on ? titOn : titOff}">${icoCandado(on)}</button>`;
    }

    filaNudo(n, enVentana) {
      const nb = M.barrasDe(this.e, n.id).length;
      return `<span class="nm" title="${_t('Las letras siguen el orden de los nudos: de abajo arriba y de izquierda a derecha')}">${S.esc(n.nombre)}</span>` +
        this.campo(n.id, 'x', n.x, 'x', 'm') + this.campo(n.id, 'y', n.y, 'y', 'm') +
        this.botonCandado(n.id, n.bloqueado, _t('Nudo {0} con candado: no se mueve. Pulsa para quitarlo', n.nombre), _t('Poner candado al nudo {0}: no se podrá mover', n.nombre)) +
        this.borrar(n.id, _t('Eliminar el nudo {0}', S.esc(n.nombre))) +
        (enVentana && nb === 2 ? _t('<button type="button" class="btn mini" data-unir="{0}" title="Quita el nudo y deja una sola barra recta entre los otros dos extremos">Quitar el nudo y unir sus dos barras</button>', n.id) : '');
    }

    filaCota(clave) {
      const e = this.e;
      const [eje, a, b] = clave.slice(1).split(':');
      const A = M.nudo(e, a), B = M.nudo(e, b);
      const est = M.candadoCota(e, eje, a, b);
      const lo = Math.min(A[eje], B[eje]), hi = Math.max(A[eje], B[eje]);
      const parciales = M.cadenaCotas(e, eje).filter((r) => r.v >= lo - 1e-6 && r.v <= hi + 1e-6).length - 1;
      // nudos de los extremos, de izquierda a derecha (o de abajo arriba)
      const [N1, N2] = A[eje] <= B[eje] ? [A, B] : [B, A];
      return this.campo(clave, 'cota', Math.abs(B[eje] - A[eje]), `Distancia ${N1.nombre}${N2.nombre}`, 'm', 80) +
        this.botonCandado(clave, est !== 'no', est === 'impl' ? _t('Cota fijada: los nudos de sus extremos tienen candado') : _t('Cota bloqueada: pulsa para desbloquearla'), _t('Bloquear esta cota')) +
        `<span class="nota">${est === 'no' ? (parciales > 1 ? _t('El cambio se reparte entre sus {0} cotas parciales, en proporción a su longitud (las que tienen candado no cambian); ', parciales) : _t('Al cambiarla ')) + (eje === 'x' ? _t('se desplaza lo que está a la derecha') : _t('se desplaza lo que está a la parte de arriba')) + _t('; si allí hay algo con candado, se desplaza lo del otro lado. Escribe 0 para alinear sus nudos.') : _t('Cota bloqueada: quita el candado para cambiarla.')}</span>`;
    }

    filaBarra(b, enVentana) {
      const e = this.e;
      const A = M.nudo(e, b.a), B = M.nudo(e, b.b);
      const tramos = '';
      return `<span class="nm">${S.esc(M.nombreBarra(e, b))}</span><span class="dat">L = ${S.num(G.distancia(A, B))} m</span><span class="dat">θ = ${S.num(G.anguloConHorizontal(A, B))}°</span>` +
        this.borrar(b.id, _t('Eliminar la barra {0}', S.esc(M.nombreBarra(e, b)))) + tramos;
    }

    // Selector de ejes: globales (x, y) o locales de una barra que llega al nudo.
    selectorEjes(el) {
      const e = this.e;
      const bs = M.barrasDe(e, el.nudo);
      const loc = !!el.refBarra;
      let h = `<span class="seg" role="group" aria-label="${_t('Ejes de referencia del ángulo')}" title="${_t('Global: ángulo respecto al eje x. Local: ángulo respecto a una barra que llega al nudo (medido desde la barra, antihorario).')}">` +
        `<button type="button" data-ejes="g" data-id="${el.id}" aria-pressed="${!loc}">${_t('Global')}</button>` +
        `<button type="button" data-ejes="l" data-id="${el.id}" aria-pressed="${loc}"${bs.length ? '' : ' disabled'}>${_t('Local')}</button></span>`;
      if (loc) {
        const op = bs.map((b) => `<option value="${b.id}"${b.id === el.refBarra ? ' selected' : ''}>${S.esc(M.nombreBarra(e, b))}</option>`).join('');
        h += `<label class="fld"><span class="ul">${_t('barra')}</span><select data-campo="refBarra" data-id="${el.id}">${op}</select></label>`;
      }
      return h;
    }

    // Campo del ángulo y botones rápidos, en ejes globales o locales.
    campoAngulo(el, simbolo, rapidos) {
      if (el.refBarra) {
        const d = (ang, txt, tit) => `<button type="button" data-angloc="${ang}" data-id="${el.id}" title="${tit}" aria-pressed="${Math.abs(G.normalizarAngulo(el.angLocal - ang)) < 1e-9}">${txt}</button>`;
        return this.campo(el.id, 'angLocal', el.angLocal, simbolo + '′', '°', 62) +
          `<span class="seg rap" role="group" aria-label="${_t('Dirección respecto a la barra')}">${d(0, '∥', _t('En la dirección de la barra (0°)'))}${d(180, '−∥', _t('En la dirección de la barra, sentido contrario (180°)'))}${d(90, '⊥', _t('Perpendicular a la barra (90°)'))}${d(-90, '−⊥', _t('Perpendicular a la barra, sentido contrario (−90°)'))}</span>` +
          `<span class="dat">${simbolo} = ${S.num(el.angulo)}${_t('° global')}</span>`;
      }
      return this.campo(el.id, 'angulo', el.angulo, simbolo, '°', 62) + rapidos;
    }

    filaApoyo(a) {
      const t = (v, txt) => `<button type="button" data-tipo="${v}" data-id="${a.id}" aria-pressed="${a.tipo === v}">${txt}</button>`;
      const d = (ang, txt, tit) => `<button type="button" data-ang="${ang}" data-id="${a.id}" title="${tit}" aria-pressed="${Math.abs(a.angulo - ang) < 1e-9}">${txt}</button>`;
      return `<span class="ico">${S.ICONOS[a.tipo]}</span>` + this.selectorNudo(a.id, a.nudo) +
        `<span class="seg" role="group" aria-label="${_t('Tipo de apoyo')}">${t('fijo', _t('Fijo'))}${t('movil', _t('Móvil'))}</span>` +
        this.campoAngulo(a, 'α', `<span class="seg rap" role="group" aria-label="${_t('Posición del apoyo')}">${d(90, '↑', _t('Apoyo debajo del nudo (α = 90°)'))}${d(270, '↓', _t('Apoyo encima del nudo (α = 270°)'))}${d(0, '→', _t('Apoyo a la izquierda del nudo (α = 0°)'))}${d(180, '←', _t('Apoyo a la derecha del nudo (α = 180°)'))}</span>`) +
        this.selectorEjes(a) +
        this.borrar(a.id, _t('Eliminar el apoyo')) +
        `<span class="nota">${a.tipo === 'movil' ? _t('α: dirección de la reacción, del suelo hacia el nudo (90° = vertical hacia arriba).') : _t('α: orientación del dibujo del apoyo (90° = debajo del nudo). Un apoyo fijo tiene dos reacciones, en x y en y.')}</span>`;
    }

    filaCarga(c) {
      const e = this.e;
      const { fx, fy } = M.componentes(c);
      const d = (ang, txt, tit) => `<button type="button" data-ang="${ang}" data-id="${c.id}" title="${tit}" aria-pressed="${Math.abs(c.angulo - ang) < 1e-9}">${txt}</button>`;
      return `<span class="nm">${S.subindice(M.nombreCarga(e, c))}</span>` + this.selectorNudo(c.id, c.nudo) +
        this.campo(c.id, 'P', c.P, 'P', 'kN', 62) +
        this.campoAngulo(c, 'θ', `<span class="seg rap" role="group" aria-label="${_t('Dirección rápida')}">${d(-90, '↓', _t('Hacia abajo (θ = −90°)'))}${d(90, '↑', _t('Hacia arriba (θ = 90°)'))}${d(180, '←', _t('Hacia la izquierda (θ = 180°)'))}${d(0, '→', _t('Hacia la derecha (θ = 0°)'))}</span>`) + this.selectorEjes(c) +
        this.borrar(c.id, _t('Eliminar la carga')) +
        `<span class="nota num">F<sub>x</sub> = ${S.num(fx)} kN · F<sub>y</sub> = ${S.num(fy)} kN</span>`;
    }

    // ---------- Dibujo de listas y ventana ----------

    render() {
      // conserva el campo con el foco (por ejemplo, al pasar de x a y con el tabulador)
      const act = document.activeElement;
      const foco = act && act.dataset && act.dataset.campo && this.todos.some((el) => el.contains(act))
        ? { id: act.dataset.id, campo: act.dataset.campo, enVentana: this.vent.contains(act), valor: act.value, sel: [act.selectionStart, act.selectionEnd] } : null;
      this.componer();
      this.renderVentana();
      if (foco) {
        const donde = foco.enVentana ? [this.vent] : Object.values(this.cont);
        const el = donde.map((c) => c.querySelector(`[data-id="${foco.id}"][data-campo="${foco.campo}"]`)).find(Boolean);
        if (el) {
          el.focus();
          // lo que se estaba escribiendo en el campo no se pierde
          if (el.tagName === 'INPUT') {
            if (el.value !== foco.valor) el.value = foco.valor;
            try { el.setSelectionRange(foco.sel[0], foco.sel[1]); } catch (_) { /* sin selección */ }
          }
        }
      }
    }

    componer() {
      const e = this.e;
      const sel = this.editor.seleccion;
      const fila = (id, html) => `<div class="row${sel === id ? ' sel' : ''}" data-fila="${id}">${html}</div>`;
      this.cont.nudos.innerHTML = e.nudos.length ? e.nudos.map((n) => fila(n.id, this.filaNudo(n))).join('') : _t('<p class="vacia">Sin nudos.</p>');
      this.cont.barras.innerHTML = e.barras.length ? e.barras.map((b) => fila(b.id, this.filaBarra(b))).join('') : _t('<p class="vacia">Sin barras.</p>');
      this.cont.apoyos.innerHTML = e.apoyos.length ? e.apoyos.map((a) => fila(a.id, this.filaApoyo(a))).join('') : _t('<p class="vacia">Sin apoyos.</p>');
      this.cont.cargas.innerHTML = e.cargas.length ? e.cargas.map((c) => fila(c.id, this.filaCarga(c))).join('') : _t('<p class="vacia">Sin cargas.</p>');
    }

    // Ventana flotante del elemento pulsado, junto a él en el dibujo.
    renderVentana() {
      const id = this.editor.ventana;
      const e = this.e;
      const v = this.vent;
      const t = id && id[0];
      let el = t === 'n' ? M.nudo(e, id) : t === 'b' ? M.barra(e, id) : t === 'a' ? M.apoyo(e, id) : t === 'c' ? M.carga(e, id) : null;
      let cota = null;
      if (t === 'k') {
        const [eje, a, b] = id.slice(1).split(':');
        const A = M.nudo(e, a), B = M.nudo(e, b);
        if (A && B && Math.abs(A[eje] - B[eje]) > 1e-6) { el = A; cota = { eje, A, B }; }
      }
      if (!el) {
        v.hidden = true;
        v.innerHTML = '';
        if (id) this.editor.ventana = null;
        return;
      }
      v.classList.toggle('cota-ed', t === 'k');
      if (t === 'k') {
        // cota: como en las otras aplicaciones, un cuadro de edición sobre la propia cota
        // (se cambia tecleando o con la rueda; Intro o salir aplica, Esc cancela)
        const val = Math.abs(cota.B[cota.eje] - cota.A[cota.eje]);
        const [N1, N2] = cota.A[cota.eje] <= cota.B[cota.eje] ? [cota.A, cota.B] : [cota.B, cota.A];
        const yaAbierta = v.dataset.cota === id && !v.hidden;
        if (!yaAbierta || !v.contains(document.activeElement)) {
          v.innerHTML = `<input type="text" inputmode="decimal" class="num cota-in" data-campo="cota" data-id="${id}" value="${S.numCorto(val, 3)}" aria-label="${_t('Distancia {0} (m)', S.esc(N1.nombre) + S.esc(N2.nombre))}" title="${_t('Distancia {0}: escribe el valor o usa la rueda; Intro para aplicar, Esc para cancelar', S.esc(N1.nombre) + S.esc(N2.nombre))}">`;
        }
        v.dataset.cota = id;
        v.hidden = false;
        this.colocarVentana();
        const i = v.querySelector('input');
        if (!yaAbierta && i) { i.focus(); i.select(); }
        return;
      }
      v.dataset.cota = '';
      let titulo, cuerpo, color = 'var(--line)';
      if (t === 'n') { titulo = `Nudo ${S.esc(el.nombre)}`; cuerpo = this.filaNudo(el, true); color = 'var(--fout)'; }
      if (t === 'b') { titulo = `Barra ${S.esc(M.nombreBarra(e, el))}`; cuerpo = this.filaBarra(el, true); color = 'var(--fout)'; }
      if (t === 'k') { titulo = cota.eje === 'x' ? _t('Cota horizontal entre {0} y {1}', S.esc(cota.A.nombre), S.esc(cota.B.nombre)) : _t('Cota vertical entre {0} y {1}', S.esc(cota.A.nombre), S.esc(cota.B.nombre)); cuerpo = this.filaCota(id); color = 'var(--secs)'; }
      if (t === 'a') { titulo = el.tipo === 'fijo' ? _t('Apoyo fijo en {0}', S.esc(M.nudo(e, el.nudo).nombre)) : _t('Apoyo móvil en {0}', S.esc(M.nudo(e, el.nudo).nombre)); cuerpo = this.filaApoyo(el); color = 'var(--fins)'; }
      if (t === 'c') { titulo = `Carga ${S.subindice(M.nombreCarga(e, el))}`; cuerpo = this.filaCarga(el); color = 'var(--ink)'; }
      v.style.setProperty('--pc', color);
      v.innerHTML = `<div class="pt">${titulo}</div><button type="button" class="pcl" data-cerrar aria-label="${_t('Cerrar')}">✕</button><div class="row pop-row" data-fila="${id}">${cuerpo}</div>`;
      v.hidden = false;
      this.colocarVentana();
    }

    // Coloca la ventana junto al elemento, en la posición que menos tape la estructura.
    colocarVentana() {
      const v = this.vent;
      if (v.hidden || !this.editor.ventana) return;
      if (this.editor.ventana[0] === 'k') {
        // encima del texto de la cota
        const a = this.editor.anclaVentana(this.editor.ventana);
        if (!a) return;
        const cont = v.parentNode.getBoundingClientRect(), svg = this.editor.svg.getBoundingClientRect();
        v.style.position = '';
        v.style.left = Math.round(svg.left - cont.left + a.X - v.offsetWidth / 2) + 'px';
        v.style.top = Math.round(svg.top - cont.top + a.Y - v.offsetHeight / 2) + 'px';
        return;
      }
      if (this.posManual && this.posManual.id === this.editor.ventana) {
        v.style.position = 'fixed';
        v.style.left = Math.round(this.posManual.x) + 'px';
        v.style.top = Math.round(this.posManual.y) + 'px';
        return;
      }
      this.posManual = null;
      v.style.position = '';
      const a = this.editor.anclaVentana(this.editor.ventana);
      if (!a) return;
      const cont = v.parentNode.getBoundingClientRect();
      const svg = this.editor.svg.getBoundingClientRect();
      const ox = svg.left - cont.left, oy = svg.top - cont.top;
      const w = v.offsetWidth, h = v.offsetHeight;
      const ajustar = (x, y) => ({
        x: Math.max(4, Math.min(cont.width - w - 4, x)),
        y: Math.max(oy + 4, Math.min(oy + svg.height - h - 4, y))
      });
      const c = M.caja(this.e);
      const ed = this.editor;
      const caja = c ? { x0: ox + ed.X(c.x0) - 30, x1: ox + ed.X(c.x1) + 30, y0: oy + ed.Y(c.y1) - 30, y1: oy + ed.Y(c.y0) + 30 } : null;
      const tapa = (p) => {
        if (!caja) return 0;
        const ix = Math.max(0, Math.min(p.x + w, caja.x1) - Math.max(p.x, caja.x0));
        const iy = Math.max(0, Math.min(p.y + h, caja.y1) - Math.max(p.y, caja.y0));
        return ix * iy;
      };
      const X = ox + a.X, Y = oy + a.Y, d = 26;
      const opciones = [
        ajustar(X + d, Y - h / 2), ajustar(X - d - w, Y - h / 2),
        ajustar(X - w / 2, Y + d), ajustar(X - w / 2, Y - d - h),
        ajustar(X + d, Y + d), ajustar(X - d - w, Y - d - h)
      ];
      // no debe tapar el propio elemento
      const libres = opciones.filter((p) => !(X > p.x - 8 && X < p.x + w + 8 && Y > p.y - 8 && Y < p.y + h + 8));
      const mejor = (libres.length ? libres : opciones).reduce((m, p) => (tapa(p) < tapa(m) ? p : m));
      v.style.left = Math.round(mejor.x) + 'px';
      v.style.top = Math.round(mejor.y) + 'px';
    }

    // Marca la fila seleccionada sin rehacer las listas (no se pierde el foco).
    marcarSeleccion() {
      const sel = this.editor.seleccion;
      Object.values(this.cont).forEach((el) => {
        el.querySelectorAll('[data-fila]').forEach((f) => f.classList.toggle('sel', f.dataset.fila === sel));
      });
    }

    // ---------- Eventos ----------

    // Operación del modelo que corresponde a un campo.
    operacion(id, campo, valor) {
      const t = id[0];
      if (t === 'n') {
        if (campo === 'nombre') return (e) => M.renombrarNudo(e, id, valor);
        return (e) => {
          const n = M.nudo(e, id);
          return M.moverNudo(e, id, campo === 'x' ? valor : n.x, campo === 'y' ? valor : n.y);
        };
      }
      if (campo === 'angLocal') return (e) => M.ponerAnguloLocal(e, id, valor);
      if (campo === 'refBarra') return (e) => { const r = M.referirA(e, id, valor); if (r.error) return r; const el = id[0] === 'c' ? M.carga(e, id) : M.apoyo(e, id); return M.ponerAnguloLocal(e, id, el.angLocal); };
      if (t === 'a') return (e) => M.cambiarApoyo(e, id, { [campo]: valor });
      if (t === 'c') return (e) => M.cambiarCarga(e, id, { [campo]: valor });
      if (t === 'k') {
        const [eje, a, b] = id.slice(1).split(':');
        return (e) => M.cambiarCota(e, eje, a, b, valor);
      }
      return () => ({ error: _t('Campo desconocido.') });
    }

    instalar(el) {
      el.addEventListener('focusin', (ev) => {
        const i = ev.target;
        if (i.matches('input[data-campo]')) {
          this.doc.marcar();
          this.valorInicial = i.value;
          if (this.editor.seleccion !== i.dataset.id && i.dataset.id[0] !== 'k') {
            this.editor.seleccion = i.dataset.id;
            this.editor.dibujar();
            this.marcarSeleccion();
          }
        }
      });
      el.addEventListener('input', (ev) => {
        const i = ev.target;
        if (!i.matches('input[data-campo]')) return;
        if (i.dataset.campo === 'nombre') return;   // la letra se aplica al salir del campo
        const v = M.numero(i.value);
        if (v === null) { i.classList.add('mal'); return; }
        this.vivo(i, v);
      });
      el.addEventListener('change', (ev) => {
        const i = ev.target;
        if (i.matches('select[data-campo]')) {
          this.editor.aplicar(this.operacion(i.dataset.id, i.dataset.campo, i.value));
          return;
        }
        if (!i.matches('input[data-campo]')) return;
        if (i.dataset.campo === 'nombre') {
          this.doc.confirmar();
          const r = this.editor.aplicar(this.operacion(i.dataset.id, 'nombre', i.value));
          if (r.error) this.alCambiar('estructura');
          return;
        }
        const v = M.numero(i.value);
        if (v === null) {
          this.doc.cancelar();
          this.alCambiar('error', _t('Escribe un número (con coma o punto decimal).'));
          this.alCambiar('estructura');   // vuelve a mostrar el valor anterior
          return;
        }
        const r = this.doc.aplicarSinHistoria(this.operacion(i.dataset.id, i.dataset.campo, v));
        if (r.error) {
          this.doc.cancelar();
          this.alCambiar('error', r.error);
          this.alCambiar('estructura');
          return;
        }
        this.doc.confirmar();
        this.alCambiar('estructura');
      });
      el.addEventListener('keydown', (ev) => {
        const i = ev.target;
        if (ev.key === 'Escape' && !i.matches('input[data-campo]') && el === this.vent) {
          this.editor.cerrarVentana();
          return;
        }
        if (!i.matches('input[data-campo]')) return;
        if (ev.key === 'Enter') { i.blur(); ev.preventDefault(); }
        if (ev.key === 'Escape') {
          this.doc.cancelar();
          i.value = this.valorInicial;
          i.blur();
          this.alCambiar('estructura');
        }
      });
      el.addEventListener('focusout', (ev) => {
        if (ev.target.matches('input[data-campo]')) {
          // si el valor no cambió, no hay evento «change»: se cierra la marca
          setTimeout(() => {
            if (this.doc.confirmar()) this.alCambiar('estructura');
          }, 0);
        }
      });
      // Rueda del ratón sobre un campo numérico: en la ventana flotante basta con tener
      // el puntero encima; en las listas, el campo debe tener el foco (para no impedir
      // desplazar la página). El cambio entra en el historial al parar la rueda.
      el.addEventListener('wheel', (ev) => {
        const i = ev.target.closest && ev.target.closest('input[data-campo]');
        if (!i || !PASO[i.dataset.campo]) return;
        if (document.activeElement !== i && el !== this.vent) return;
        ev.preventDefault();
        const v0 = M.numero(i.value);
        if (v0 === null) return;
        if (document.activeElement !== i) i.focus();   // marca el historial (focusin)
        const paso = PASO[i.dataset.campo] * (ev.shiftKey ? 10 : 1);
        let v = Number((v0 + (ev.deltaY < 0 ? paso : -paso)).toFixed(6));
        if ((i.dataset.campo === 'P' || i.dataset.campo === 'cota') && v <= 0) return;
        this.vivo(i, v);
        // el modelo puede normalizar el ángulo: se muestra el valor guardado
        const elm = i.dataset.id[0] === 'c' ? M.carga(this.e, i.dataset.id) : i.dataset.id[0] === 'a' ? M.apoyo(this.e, i.dataset.id) : null;
        if (elm && i.dataset.campo === 'angulo') v = elm.angulo;
        if (elm && i.dataset.campo === 'angLocal') v = elm.angLocal;
        i.value = S.numCorto(v, 3);
        clearTimeout(this.tRueda);
        this.tRueda = setTimeout(() => {
          if (this.doc.confirmar()) this.alCambiar('estructura');
          const a = document.activeElement;
          if (a && a.matches && a.matches('input[data-campo]') && this.todos.some((c) => c.contains(a))) this.doc.marcar();
        }, 600);
      }, { passive: false });
      el.addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        if (b && b.dataset.cerrar !== undefined) {
          this.editor.cerrarVentana();
          return;
        }
        if (b && b.dataset.ejes) {
          const id = b.dataset.id;
          if (b.dataset.ejes === 'g') { this.editor.aplicar((e) => M.referirA(e, id, null)); return; }
          this.editor.aplicar((e) => {
            const el = id[0] === 'c' ? M.carga(e, id) : M.apoyo(e, id);
            const bs = M.barrasDe(e, el.nudo);
            if (!bs.length) return { error: _t('El nudo no tiene barras para tomar ejes locales.') };
            return M.referirA(e, id, bs[0].id);
          });
          return;
        }
        if (b && b.dataset.angloc !== undefined) {
          this.editor.aplicar((e) => M.ponerAnguloLocal(e, b.dataset.id, Number(b.dataset.angloc)));
          return;
        }
        if (b && b.dataset.candado) {
          this.editor.alternarCandado(b.dataset.candado);
          return;
        }
        if (b && b.dataset.alinear) {
          const [n, p0, q0] = b.dataset.alinear.split('|');
          this.editor.aplicar((e) => M.alinearNudo(e, n, p0, q0));
          return;
        }
        if (b && b.dataset.unir) {
          if (this.editor.ventana) this.editor.ventana = null;
          if (this.editor.seleccion === b.dataset.unir) this.editor.seleccion = null;
          const r = this.editor.aplicar((e) => M.unirBarras(e, b.dataset.unir));
          if (r.id) this.editor.seleccionar(r.id, false);
          return;
        }
        if (b && b.dataset.borrar) {
          this.editor.eliminar(b.dataset.borrar);
          return;
        }
        if (b && b.dataset.tipo) {
          this.editor.aplicar((e) => M.cambiarApoyo(e, b.dataset.id, { tipo: b.dataset.tipo }));
          return;
        }
        if (b && b.dataset.ang !== undefined) {
          this.editor.aplicar(this.operacion(b.dataset.id, 'angulo', Number(b.dataset.ang)));
          return;
        }
        const f = ev.target.closest('[data-fila]');
        if (f && el !== this.vent && !ev.target.closest('input,select,button')) {
          this.editor.seleccionar(f.dataset.fila, false);
          this.marcarSeleccion();
        }
      });
    }

    // Aplica el valor de un campo sin historial y redibuja el dibujo y los datos derivados.
    vivo(i, v) {
      const r = this.doc.aplicarSinHistoria(this.operacion(i.dataset.id, i.dataset.campo, v));
      i.classList.toggle('mal', !!r.error);
      i.title = r.error || '';
      this.editor.dibujar();
      this.alCambiar('vivo');
    }
  }

  raiz.EA = raiz.EA || {};
  raiz.EA.Paneles = Paneles;
})(typeof window !== 'undefined' ? window : globalThis);
