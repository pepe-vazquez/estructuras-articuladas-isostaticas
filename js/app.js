/* =====================================================================
   Estructuras articuladas planas · Orquestador
   Une el documento (modelo + historial), el editor gráfico, las listas,
   la barra de herramientas, los ejemplos, los avisos y el tema claro/oscuro.
   Cualquier cambio agenda una única actualización por fotograma.
   ===================================================================== */
(function (raiz) {
  'use strict';

  const M = raiz.EA.Modelo;
  const S = raiz.EA.Svg;
  const $ = (id) => document.getElementById(id);

  const doc = new M.Documento();
  let aviso = null;          // mensaje de error temporal de la última operación
  let temporizadorAviso = 0;
  let pendiente = 0;
  let soloVivo = false;

  let paneles = null;
  const editor = new raiz.EA.Editor($('sv'), doc, alCambiar);
  paneles = new raiz.EA.Paneles({
    nudos: $('lnudos'), barras: $('lbarras'), apoyos: $('lapoyos'), cargas: $('lcargas')
  }, $('pop'), editor, alCambiar);

  function alCambiar(tipo, texto) {
    if (!paneles) return;   // durante la construcción del editor
    if (tipo === 'error') {
      mostrarAviso(texto);
      return;
    }
    // aviso del modelo al confirmar un cambio (nudos unidos por estar demasiado cerca, o cambio rechazado)
    if (tipo === 'estructura' && doc.mensaje) { mostrarAviso(doc.mensaje); doc.mensaje = null; }
    if (tipo === 'seleccion') {
      paneles.marcarSeleccion();
      paneles.renderVentana();
      marcarFilaResultados();
      return;
    }
    if (tipo === 'vista') {
      paneles.colocarVentana();
      return;
    }
    if (tipo === 'herramienta') {
      pintarHerramientas();
      paneles.renderVentana();
      return;
    }
    if (tipo === 'vivo' || tipo === 'arrastre') {
      agendar(true);
      return;
    }
    agendar(false);
  }

  function mostrarAviso(texto) {
    aviso = texto;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => { aviso = null; pintarAvisos(); }, 5000);
    pintarAvisos();
  }

  // Una sola actualización por fotograma. En los cambios en directo (arrastrar,
  // escribir) no se rehacen las listas para no perder el foco del campo.
  function agendar(vivo) {
    soloVivo = pendiente ? soloVivo && vivo : vivo;
    if (pendiente) return;
    pendiente = requestAnimationFrame(() => {
      pendiente = 0;
      actualizar(soloVivo);
    });
  }

  function actualizar(vivo) {
    editor.dibujarYa();
    if (vivo) {
      if (editor.gesto) actualizarFilaArrastrada();
    } else {
      paneles.render();
    }
    pintarRecuento();
    pintarIsostatismo();
    pintarResultados();
    pintarAvisos();
    pintarHistoria();
  }

  // Clasificación de la estructura (isostática, mecanismo, hiperestática o forma crítica).
  function pintarIsostatismo() {
    const d = raiz.EA.Isostatismo.diagnostico(doc.estado);
    let h = d && d.texto ? `<div class="msg ${d.clase}">${d.texto}</div>` : '';
    (d.avisos || []).forEach((t) => { h += `<div class="msg wa">${S.esc(t)}</div>`; });
    $('iso').innerHTML = h;
  }

  // ---------- Resultados (fase 3) ----------
  // Opciones de visualización (se recuerdan en el navegador).
  const R = raiz.EA.Resultados;
  const opRes = { mostrar: true, colores: true, valores: true, grosor: false };
  try { Object.assign(opRes, JSON.parse(localStorage.getItem('articuladas-resultados')) || {}); } catch (_) { /* sin almacenamiento */ }

  // Cálculo del estado actual (uno por cada estado distinto de la estructura).
  let cache = { k: null, r: null };
  function resultado() {
    const k = JSON.stringify(doc.estado);
    if (k !== cache.k) cache = { k, r: raiz.EA.Calculo.calcular(doc.estado) };
    return cache.r;
  }
  // El editor pide la capa de resultados en cada dibujo: nunca queda la de otra configuración.
  // Con «Ocultar resultados para resolver primero a mano», el dibujo no lleva ningún resultado
  // (ni colores, ni grosores, ni valores, ni reacciones) y la leyenda desaparece.
  let ocultar = false;
  editor.superposicion = () => (ocultar ? null : R.superposicion(doc.estado, resultado(), opRes));

  function pintarOpcionesResultados() {
    document.querySelectorAll('[data-res]').forEach((b) => {
      const k = b.dataset.res;
      b.setAttribute('aria-pressed', !!opRes[k]);
      if (k !== 'mostrar') b.disabled = !opRes.mostrar;
    });
    const r = resultado();
    $('leyenda').innerHTML = r.valido && !ocultar ? R.leyenda(opRes) : '';
    $('resbar').classList.toggle('oculto', ocultar);
  }

  // Tabla de esfuerzos y equilibrio global. Desaparecen en cuanto la estructura deja de ser
  // válida, y con «Mostrar» apagado no se ve ningún resultado.
  function pintarResultados() {
    pintarOpcionesResultados();
    const cont = $('res');
    const r = resultado();
    if (!opRes.mostrar) {
      const t = '<p class="vacia">Resultados ocultos: plantea y resuelve el ejercicio a mano; después pulsa «Mostrar» (Resultados, bajo el dibujo) para comprobarlo.</p>';
      poner(cont, t);
      poner($('nudos'), t);
      poner($('secciones'), t);
      return;
    }
    if (!r.valido) {
      poner(cont, `<p class="vacia">${S.esc(r.motivo)}</p>`);
      poner($('nudos'), `<p class="vacia">${S.esc(r.motivo)}</p>`);
      poner($('secciones'), `<p class="vacia">${S.esc(r.motivo)}</p>`);
      return;
    }
    const c = r.comprobaciones;
    const ok = (v) => (v ? '<b>✓</b>' : '<b class="mal">✗</b>');
    const p = raiz.EA.Equilibrio.procedimiento(doc.estado, r);
    poner(cont, '<div class="resg">' +
      `<div class="box"><h3>Esfuerzos axiles <span class="u">(kN; + tracción, − compresión)</span></h3>${R.tabla(r, editor.seleccion)}` +
      `<p class="compr">Pulsa una fila para ver la barra en el dibujo (o pulsa la barra). Equilibrio de cada nudo ${ok(c.okNudos)} · acción y reacción en cada barra ${ok(c.okBarras)} · equilibrio global ${ok(c.okFx && c.okFy && c.okM)}.</p></div>` +
      `<div class="box eqbox"><div class="eqcab"><h3>Reacciones y equilibrio global</h3>${R.CONV}</div>` +
      `<p class="eqn">En cada esquema, las reacciones por calcular van en su color y en su sentido supuesto (R<sub>x</sub> →, R<sub>y</sub> ↑ y la de un apoyo móvil según su ángulo α); las ya calculadas, en azul y con su valor. El monigote marca el punto donde se toman momentos.</p>` +
      `${R.equilibrioHTML(doc.estado, r, p)}</div>` +
      `<div class="box rfbox"><h3>Reacciones tras el cálculo</h3>${R.reaccionesFinales(p, doc.estado)}</div>` +
      '</div>');
    pintarNudos(r, p);
  }

  // El contenido solo se sustituye si cambia: así no se pierden los resultados que el
  // estudiante ya ha descubierto uno a uno (modo «Ocultar resultados»).
  function poner(el, h) {
    if (el._h === h) return;
    el._h = h;
    el.innerHTML = h;
  }

  // ---------- Método de los nudos (fase 4) ----------
  // prefijoNudos: nudos (por su id) que el estudiante ha elegido resolver primero, en orden;
  // vacío: orden automático.
  let prefijoNudos = [];
  let tNudos = null;
  // Nudo inicial elegido por el estudiante (id; null = automático), modo de elección y aviso
  // ({ id, texto, tipo: 'mal' | 'info' }). Elegir no mueve nudos ni cambia el modelo.
  let inicioId = null, eligiendo = false, avisoInicio = null;
  function pintarNudos(r, p) {
    const e = doc.estado, Nd = raiz.EA.Nudos;
    // los avisos se refieren a la estructura en la que se dieron
    if (avisoInicio && avisoInicio.ver !== cache.k) avisoInicio = null;
    // si cambia el modelo, se revalida el nudo inicial elegido
    if (inicioId) {
      const k = e.nudos.findIndex((n) => n.id === inicioId);
      const v = k >= 0 ? Nd.validarInicio(Nd.modelo(e, r), k) : null;
      if (!v || !v.ok) {
        const nombre = inicioNombre || '?';
        avisoInicio = { tipo: 'info', texto: k < 0
          ? `El nudo inicial que elegiste (${S.esc(nombre)}) ya no existe: se vuelve al inicio automático.`
          : `Con la estructura actual ya no se puede empezar por ${S.esc(e.nudos[k].nombre)}: ${raiz.EA.NudosG.motivoInicio(Nd.modelo(e, r), v).replace(' Prueba con otro nudo.', '')} Se vuelve al inicio automático.`, ver: cache.k };
        inicioId = null;
        prefijoNudos = [];
      }
    }
    const idx = prefijoNudos.map((id) => e.nudos.findIndex((n) => n.id === id)).filter((i) => i >= 0);
    tNudos = Nd.resolver(e, r, idx);
    if (inicioId) { const n0 = M.nudo(e, inicioId); if (n0) inicioNombre = n0.nombre; }
    poner($('nudos'), raiz.EA.NudosG.html(e, r, p, tNudos, R, { prefijo: idx, seleccion: editor.seleccion, inicio: { id: inicioId, eligiendo, aviso: avisoInicio } }));
    colocarGlobo();
    marcarFilaResultados();
    pintarSecciones(r);
  }
  let inicioNombre = null;
  // El aviso de una elección no válida se coloca junto a su nudo, en el esquema visible.
  function colocarGlobo() {
    const g = document.querySelector('#nudos .nd-globo');
    if (!g) return;
    const fig = g.closest('figure');
    const marcas = [...fig.querySelectorAll('.cr-marca')].filter((c) => c.getBoundingClientRect().width > 0);
    if (!marcas.length) return;
    const a = marcas[0].getBoundingClientRect(), f = fig.getBoundingClientRect();
    const x = a.left + a.width / 2 - f.left, y = a.top + a.height / 2 - f.top;
    g.style.top = Math.round(y + 14) + 'px';
    g.style.left = Math.round(Math.max(0, Math.min(f.width - g.offsetWidth, x - g.offsetWidth / 2))) + 'px';
  }
  window.addEventListener('resize', colocarGlobo);
  function repintarNudos() {
    const r = resultado();
    if (r.valido) pintarResultados();
  }
  function elegirInicio(id) {
    const e = doc.estado, Nd = raiz.EA.Nudos, r = resultado();
    const k = e.nudos.findIndex((n) => n.id === id);
    if (k < 0 || !r.valido) return;
    const T = Nd.modelo(e, r);
    const v = Nd.validarInicio(T, k);
    if (!v.ok) {
      // se conserva la secuencia anterior y se puede probar otro nudo
      avisoInicio = { tipo: 'mal', id, texto: raiz.EA.NudosG.motivoInicio(T, v), ver: cache.k };
      repintarNudos();
      return;
    }
    // se rehace desde cero: solo cargas y reacciones del apartado 2
    inicioId = id;
    inicioNombre = e.nudos[k].nombre;
    prefijoNudos = [id];
    eligiendo = false;
    avisoInicio = null;
    repintarNudos();   // sin desplazar la página: el alumno va al paso que quiera después
  }

  // ---------- Método de las secciones (fase 5) ----------
  // Selector de método: solo muestra u oculta bloques ya calculados (no cambia nada más).
  let metodo = 'nudos';
  document.querySelectorAll('.metsel [data-metodo]').forEach((b) => {
    b.addEventListener('click', () => {
      metodo = b.dataset.metodo;
      document.querySelectorAll('.metsel [data-metodo]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      $('ndsec').dataset.metodo = metodo;
      if (opRes.mostrar && resultado().valido) pintarSecciones(resultado());
    });
  });
  // Corte: barras (por su id, con el nombre que tenían al elegirlas) y parte (id de uno de sus
  // nudos; null = la propuesta). Se conservan al cambiar de método y al editar la estructura
  // mientras existan; si una barra desaparece, se dice y se quita del corte.
  let corte = [];
  let parteNudo = null;
  let avisoCorte = null;
  function pintarSecciones(r) {
    const e = doc.estado;
    const faltan = corte.filter((c) => !M.barra(e, c.id));
    if (faltan.length) {
      avisoCorte = `El corte anterior ya no es válido: ya no existe la barra ${faltan.map((c) => c.nombre).join(', ')}. Elige otra.`;
      corte = corte.filter((c) => M.barra(e, c.id));
    }
    if (parteNudo && !M.nudo(e, parteNudo)) parteNudo = null;
    const sel = corte.map((c) => e.barras.findIndex((b) => b.id === c.id));
    const kp = parteNudo ? e.nudos.findIndex((n) => n.id === parteNudo) : null;
    const A = raiz.EA.Secciones.analizar(e, r, sel, kp);
    poner($('secciones'), raiz.EA.SeccionesG.html(e, r, A, R, { sel, aviso: avisoCorte, ambos: metodo === 'ambos', Tn: tNudos }));
  }
  function cambiarCorte(f) {
    avisoCorte = null;
    f();
    pintarSecciones(resultado());
  }
  function pulsarBarraCorte(id) {
    const i = corte.findIndex((c) => c.id === id);
    if (i >= 0) cambiarCorte(() => { corte.splice(i, 1); });
    else if (corte.length >= 3) {
      avisoCorte = 'El corte admite como máximo tres barras: quita una antes de añadir otra.';
      pintarSecciones(resultado());
    } else {
      const b = M.barra(doc.estado, id), nb = resultado().barras.find((x) => x.id === id);
      cambiarCorte(() => { corte.push({ id, nombre: nb ? nb.nombre : (b && b.id) }); });
    }
  }
  $('secciones').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-corte]');
    if (b) { pulsarBarraCorte(b.dataset.corte); return; }
    const pt = ev.target.closest('[data-parte]');
    if (pt) { cambiarCorte(() => { parteNudo = pt.dataset.parte; }); return; }
    if (ev.target.closest('#scnuevo')) cambiarCorte(() => { corte = []; parteNudo = null; });
  });
  $('secciones').addEventListener('keydown', (ev) => {
    const b = ev.target.closest && ev.target.closest('[data-corte]');
    if (b && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); pulsarBarraCorte(b.dataset.corte); }
  });

  $('nudos').addEventListener('click', (ev) => {
    // elección del nudo inicial
    if (eligiendo) {
      const hit = ev.target.closest('.cr-hit');
      if (hit) { ev.preventDefault(); elegirInicio(hit.dataset.pick); return; }
      if (ev.target.closest('#ndcancelar')) { eligiendo = false; avisoInicio = null; repintarNudos(); return; }
      if (ev.target.closest('.ndesq svg')) { ev.preventDefault(); return; }   // fuera de un nudo: nada
    }
    if (ev.target.closest('#ndelegir')) { eligiendo = true; avisoInicio = null; repintarNudos(); return; }
    if (ev.target.closest('#ndiniauto')) { inicioId = null; prefijoNudos = []; avisoInicio = null; repintarNudos(); return; }
    const chip = ev.target.closest('.nd-chip');
    if (chip && tNudos) {
      const q = Number(chip.dataset.alt);
      prefijoNudos = tNudos.J.orden.slice(0, q).map((o) => tNudos.nodes[o.k].id).concat(chip.dataset.nudo);
      if (q === 0) { inicioId = chip.dataset.nudo; inicioNombre = null; }
      avisoInicio = null;
      pintarResultados();
      irAPaso(q);
      return;
    }
    if (ev.target.closest('#ndauto')) {
      // orden automático después del nudo inicial elegido (si lo hay)
      prefijoNudos = inicioId ? [inicioId] : [];
      avisoInicio = null;
      pintarResultados();
      return;
    }
    const ir = ev.target.closest('a.nd-ir, a.cr-ord');
    if (ir) {
      ev.preventDefault();
      irAPaso(Number((ir.getAttribute('href') || '').replace('#nd-paso-', '')));
      return;
    }
    const tr = ev.target.closest('tr[data-barra]');
    if (tr) elegirFila(tr);
  });
  $('nudos').addEventListener('keydown', (ev) => {
    const tr = ev.target.closest && ev.target.closest('tr[data-barra]');
    if (tr && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); elegirFila(tr); }
  });

  // Lleva al paso q y selecciona su nudo en el dibujo (sin abrir su ventana).
  function irAPaso(q) {
    const el = document.getElementById('nd-paso-' + q);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const id = el.dataset.nudo;
    if (id && M.nudo(doc.estado, id)) {
      editor.seleccion = id;
      editor.dibujar();
      paneles.marcarSeleccion();
      marcarFilaResultados();
    }
  }

  // ---------- Ocultar resultados para resolver primero a mano ----------
  // Como en la aplicación de diagramas: los resultados se tapan y se descubren uno a uno al
  // pulsarlos. Las figuras con fuerzas ya calculadas muestran su planteamiento hasta que se
  // pulsan; el dibujo de la estructura no lleva resultados mientras la opción está activa.
  document.querySelectorAll('.ocultar-chk').forEach((c) => {
    c.addEventListener('change', () => {
      ocultar = c.checked;
      document.querySelectorAll('.ocultar-chk').forEach((o) => { o.checked = ocultar; });
      document.body.classList.toggle('hideres', ocultar);
      document.querySelectorAll('.shown').forEach((n) => n.classList.remove('shown'));
      editor.dibujar();
      pintarOpcionesResultados();
    });
  });
  document.addEventListener('click', (ev) => {
    if (!ocultar || ev.target.closest('button, a, input, select, tr[data-barra] td:first-child, .eligiendo')) return;
    const rv = ev.target.closest('.rv, .rvd, .rvw');
    if (rv && !rv.classList.contains('shown')) rv.classList.add('shown');
  });

  // Sincronización tabla ↔ dibujo: la fila de la barra seleccionada se destaca.
  function marcarFilaResultados() {
    document.querySelectorAll('#res tr[data-barra], #nudos tr[data-barra]').forEach((tr) => {
      tr.classList.toggle('sel', tr.dataset.barra === editor.seleccion);
    });
    document.querySelectorAll('#nudos .nd-paso').forEach((d) => {
      d.classList.toggle('sel', d.dataset.nudo === editor.seleccion);
    });
  }

  function elegirFila(tr) {
    const id = tr.dataset.barra;
    if (!M.barra(doc.estado, id)) return;
    // solo selecciona: no abre la ventana de edición ni cambia de herramienta ni de geometría
    editor.seleccion = editor.seleccion === id ? null : id;
    editor.dibujar();
    paneles.marcarSeleccion();
    marcarFilaResultados();
  }
  $('res').addEventListener('click', (ev) => {
    const tr = ev.target.closest('tr[data-barra]');
    if (tr) elegirFila(tr);
  });
  $('res').addEventListener('keydown', (ev) => {
    const tr = ev.target.closest && ev.target.closest('tr[data-barra]');
    if (tr && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); elegirFila(tr); }
  });

  document.querySelectorAll('[data-res]').forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.res;
      opRes[k] = !opRes[k];
      try { localStorage.setItem('articuladas-resultados', JSON.stringify(opRes)); } catch (_) { /* sin almacenamiento */ }
      editor.dibujar();
      pintarResultados();
    });
  });

  // Durante el arrastre de un nudo, sus coordenadas se ven en la lista.
  function actualizarFilaArrastrada() {
    const id = editor.gesto && editor.gesto.id;
    const n = id && M.nudo(doc.estado, id);
    if (n) {
      ['x', 'y'].forEach((c) => {
        const i = document.querySelector(`#lnudos input[data-id="${id}"][data-campo="${c}"]`);
        if (i) i.value = S.numCorto(n[c], 3);
      });
    }
    const c = id && M.carga(doc.estado, id);
    if (c) {
      const i = document.querySelector(`#lcargas input[data-id="${id}"][data-campo="angulo"]`);
      if (i) i.value = S.numCorto(c.angulo, 3);
    }
  }

  function pintarRecuento() {
    const { n, b, r } = M.recuento(doc.estado);
    $('recuento').innerHTML = `<span><b>n</b> = ${n} nudos</span><span><b>b</b> = ${b} barras</span><span><b>r</b> = ${r} reacciones</span>`;
  }

  function pintarAvisos() {
    const av = M.avisos(doc.estado);
    let h = '';
    if (aviso) h += `<div class="msg err" role="alert">${S.esc(aviso)}</div>`;
    av.forEach((a) => { h += `<div class="msg wa">${S.esc(a.texto)}</div>`; });
    $('msgs').innerHTML = h;
  }

  function pintarHistoria() {
    $('undo').disabled = !doc.puedeDeshacer();
    $('redo').disabled = !doc.puedeRehacer();
  }

  function pintarHerramientas() {
    document.querySelectorAll('[data-herr]').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.herr === editor.herramienta);
    });
    if ($('hint')) $('hint').textContent = editor.ayudaHerramienta();
  }

  // ---------- Barra de herramientas ----------

  let arrastreBoton = null;   // botón de añadir arrastrado hasta el dibujo
  let sinClic = false;       // tras arrastrar un botón no cuenta su «click»

  document.querySelectorAll('[data-herr]').forEach((b) => {
    b.innerHTML = S.ICONOS[b.dataset.herr] + `<span>${b.dataset.txt}</span>`;
    b.addEventListener('click', () => {
      if (sinClic) { sinClic = false; return; }
      editor.usar(editor.herramienta === b.dataset.herr && b.dataset.herr !== 'sel' ? 'sel' : b.dataset.herr);
    });
    if (b.dataset.herr === 'sel' || b.dataset.herr === 'barra' || b.dataset.herr === 'recto') return;
    // Los botones de nudo, apoyos y carga también se arrastran hasta el dibujo.
    b.addEventListener('pointerdown', (ev) => {
      if (ev.button > 0) return;
      arrastreBoton = { h: b.dataset.herr, x: ev.clientX, y: ev.clientY, activo: false, g: null };
    });
  });

  document.addEventListener('pointermove', (ev) => {
    const a = arrastreBoton;
    if (!a) return;
    if (!a.activo) {
      if (Math.hypot(ev.clientX - a.x, ev.clientY - a.y) < 6) return;
      a.activo = true;
      a.g = document.createElement('div');
      a.g.className = 'fantasma-btn';
      a.g.innerHTML = S.ICONOS[a.h];
      document.body.appendChild(a.g);
    }
    a.g.style.left = ev.clientX + 'px';
    a.g.style.top = ev.clientY + 'px';
  });

  document.addEventListener('pointerup', (ev) => {
    const a = arrastreBoton;
    arrastreBoton = null;
    if (!a || !a.activo) return;
    a.g.remove();
    sinClic = true;
    setTimeout(() => { sinClic = false; }, 0);
    const r = $('sv').getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return;
    const p = editor.puntoCliente(ev.clientX, ev.clientY);
    editor.colocar(a.h, p.X, p.Y, ev.shiftKey);
  });

  document.addEventListener('pointercancel', () => {
    if (arrastreBoton && arrastreBoton.g) arrastreBoton.g.remove();
    arrastreBoton = null;
  });

  $('undo').addEventListener('click', () => { if (doc.deshacer()) limpiarSeleccion(); });
  $('redo').addEventListener('click', () => { if (doc.rehacer()) limpiarSeleccion(); });
  $('bzo').addEventListener('click', () => editor.zoom(1 / 1.25));
  $('bzi').addEventListener('click', () => editor.zoom(1.25));
  $('bfit').addEventListener('click', () => editor.encuadrar());

  document.querySelectorAll('[data-ver]').forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.ver;
      editor.ver[k] = !editor.ver[k];
      b.setAttribute('aria-pressed', editor.ver[k]);
      editor.dibujar();
    });
  });

  $('iman').addEventListener('change', (ev) => { editor.iman = ev.target.checked; });
  // Selección múltiple (como en la aplicación de ejes principales): cada clic añade o quita
  $('bmsel').addEventListener('click', () => {
    editor.modoMulti = !editor.modoMulti;
    $('bmsel').setAttribute('aria-pressed', String(editor.modoMulti));
    if (editor.modoMulti) editor.usar('sel'); else editor.dibujar();
  });
  $('paso').addEventListener('change', (ev) => { editor.paso = Number(ev.target.value); editor.dibujar(); });

  function limpiarSeleccion() {
    const e = doc.estado;
    const s = editor.seleccion;
    if (s && !M.nudo(e, s) && !M.barra(e, s) && !M.apoyo(e, s) && !M.carga(e, s)) editor.seleccion = null;
    if (editor.desde && !M.nudo(e, editor.desde)) editor.desde = null;
    editor.multi = editor.multi.filter((id) => M.nudo(e, id) || M.barra(e, id));
    agendar(false);
  }

  // ---------- Ejemplos ----------

  const ejemplos = raiz.EA.EJEMPLOS || [];
  (function montarEjemplos() {
    const sel = $('ejemplo');
    const grupos = [...new Set(ejemplos.map((x) => x.grupo))];
    sel.innerHTML = '<option value="">Cargar un ejemplo…</option>' + grupos.map((g) =>
      `<optgroup label="${S.esc(g)}">` + ejemplos.map((x, i) => x.grupo === g ? `<option value="${i}">${S.esc(x.nombre)}</option>` : '').join('') + '</optgroup>').join('');
    sel.addEventListener('change', () => {
      if (sel.value === '') return;
      cargarEjemplo(ejemplos[Number(sel.value)]);
      sel.value = '';
    });
  })();

  function cargarEjemplo(ej) {
    doc.reemplazar(M.desdeEjemplo(ej));
    prefijoNudos = [];
    inicioId = null; eligiendo = false; avisoInicio = null;
    corte = []; parteNudo = null; avisoCorte = null;
    editor.seleccion = null;
    editor.usar('sel');
    editor.encuadrar();
    agendar(false);
  }

  $('clr').addEventListener('click', () => {
    if (!doc.estado.nudos.length) return;
    doc.reemplazar(M.estadoVacio());
    prefijoNudos = [];
    inicioId = null; eligiendo = false; avisoInicio = null;
    editor.seleccion = null;
    editor.usar('sel');
    editor.encuadrar();
    agendar(false);
  });

  $('bhelp').addEventListener('click', () => {
    const h = $('help');
    h.hidden = !h.hidden;
    $('bhelp').setAttribute('aria-expanded', !h.hidden);
  });

  // ---------- Teclado ----------

  document.addEventListener('keydown', (ev) => {
    const t = ev.target;
    const escribiendo = t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    const ctrl = ev.ctrlKey || ev.metaKey;
    if (ctrl && !escribiendo && (ev.key === 'z' || ev.key === 'Z')) {
      ev.preventDefault();
      if (ev.shiftKey ? doc.rehacer() : doc.deshacer()) limpiarSeleccion();
      return;
    }
    if (ctrl && !escribiendo && (ev.key === 'a' || ev.key === 'A') && document.activeElement && !document.activeElement.closest('#res')) {
      ev.preventDefault();
      editor.seleccionarTodo();
      return;
    }
    if (ctrl && !escribiendo && (ev.key === 'y' || ev.key === 'Y')) {
      ev.preventDefault();
      if (doc.rehacer()) limpiarSeleccion();
      return;
    }
    if (escribiendo || ctrl || ev.altKey) return;
    if (ev.key === 'Escape') { editor.cancelar(); return; }
    if (ev.key === 'Delete' || ev.key === 'Backspace') {
      if (editor.seleccion || editor.multi.length) { ev.preventDefault(); editor.eliminarSeleccion(); }
      return;
    }
    const flechas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (flechas[ev.key] && (editor.multi.length || (editor.seleccion && editor.seleccion[0] === 'n'))) {
      ev.preventDefault();
      const p = ev.shiftKey ? 1 : 0.1;
      editor.desplazarSeleccion(flechas[ev.key][0] * p, flechas[ev.key][1] * p);
      return;
    }
    const atajos = { v: 'sel', n: 'nudo', b: 'barra', f: 'fijo', m: 'movil', c: 'carga', r: 'recto' };
    if (atajos[ev.key]) editor.usar(atajos[ev.key]);
  });

  // ---------- Tema claro y oscuro (como en las otras aplicaciones) ----------

  (function tema() {
    const root = document.documentElement;
    const b = $('thm');
    const sol = '<path d="M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4"/><circle cx="12" cy="12" r="4"/>';
    const luna = '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';
    const oscuro = () => (root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
    const pintar = () => {
      const d = oscuro();
      b.querySelector('span').textContent = d ? 'Modo claro' : 'Modo oscuro';
      b.querySelector('svg').innerHTML = d ? sol : luna;
      b.setAttribute('aria-pressed', d);
      b.title = d ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    };
    try {
      const t = localStorage.getItem('articuladas-tema');
      if (t === 'dark' || t === 'light') root.dataset.theme = t;
    } catch (_) { /* sin almacenamiento */ }
    pintar();
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', pintar); } catch (_) { /* navegadores antiguos */ }
    b.addEventListener('click', () => {
      const t = oscuro() ? 'light' : 'dark';
      root.dataset.theme = t;
      try { localStorage.setItem('articuladas-tema', t); } catch (_) { /* sin almacenamiento */ }
      pintar();
    });
  })();

  // ---------- Inicio: primer ejemplo ----------

  pintarHerramientas();
  if (ejemplos.length) {
    doc.estado = M.desdeEjemplo(ejemplos[0]);
    editor.encuadrar();
  }
  actualizar(false);

  // Acceso para las pruebas automáticas.
  raiz.EA.app = { doc, editor, paneles, cargarEjemplo, actualizar };
})(window);
