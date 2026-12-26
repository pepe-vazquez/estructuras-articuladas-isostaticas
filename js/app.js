/* =====================================================================
   Estructuras articuladas planas · Orquestador
   Une el documento (modelo + historial), el editor gráfico, las listas,
   la barra de herramientas, los ejemplos, los avisos y el tema claro/oscuro.
   Cualquier cambio agenda una única actualización por fotograma.
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));
  const I18n = raiz.EA.I18n;   // idiomas (js/i18n.js)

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
    pintarEjemplo();
    pintarResultados();
    pintarAvisos();
    pintarHistoria();
    msTrasCambio();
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
  let ocultar = true;   // activado al abrir: primero se resuelve a mano (se desmarca para ver todo)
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
      const t = _t('<p class="vacia">Resultados ocultos: plantea y resuelve el ejercicio a mano; después pulsa «Mostrar» (Resultados, bajo el dibujo) para comprobarlo.</p>');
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
      _t('<div class="box"><h3>Esfuerzos axiles <span class="u">(kN; + tracción, − compresión)</span></h3>{0}', R.tabla(r, editor.seleccion)) +
      _t('<p class="compr">Pulsa una fila para ver la barra en el dibujo (o pulsa la barra). Equilibrio de cada nudo {0} · acción y reacción en cada barra {1} · equilibrio global {2}.</p></div>', ok(c.okNudos), ok(c.okBarras), ok(c.okFx && c.okFy && c.okM)) +
      _t('<div class="box eqbox"><div class="eqcab"><h3>Reacciones y equilibrio global</h3>{0}</div>', R.CONV) +
      _t('<p class="eqn">En cada esquema, las reacciones por calcular van en su color y en su sentido supuesto (R<sub>x</sub> →, R<sub>y</sub> ↑ y la de un apoyo móvil según su ángulo α); las ya calculadas, en violeta y con su valor. El monigote marca el punto donde se toman momentos.</p>') +
      `${R.equilibrioHTML(doc.estado, r, p)}</div>` +
      _t('<div class="box rfbox"><h3>Reacciones tras el cálculo</h3>{0}</div>', R.reaccionesFinales(p, doc.estado)) +
      '</div>');
    pintarNudos(r, p);
  }

  // El contenido solo se sustituye si cambia: así no se pierden los resultados que el
  // estudiante ya ha descubierto uno a uno (modo «Ocultar resultados»).
  // Al cambiar de idioma, los resultados ya descubiertos siguen descubiertos.
  let cambiandoIdioma = false;
  function poner(el, h) {
    if (el._h === h) return;
    const vistos = cambiandoIdioma ? [...el.querySelectorAll('.rv, .rvd, .rvw')].map((x) => x.classList.contains('shown')) : null;
    el._h = h;
    el.innerHTML = h;
    if (vistos) {
      const nuevos = el.querySelectorAll('.rv, .rvd, .rvw');
      if (nuevos.length === vistos.length) nuevos.forEach((x, i) => { if (vistos[i]) x.classList.add('shown'); });
    }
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
          ? _t('El nudo inicial que elegiste ({0}) ya no existe: se vuelve al inicio automático.', S.esc(nombre))
          : _t('Con la estructura actual ya no se puede empezar por {0}: {1} Se vuelve al inicio automático.', S.esc(e.nudos[k].nombre), raiz.EA.NudosG.motivoInicio(Nd.modelo(e, r), v).replace(_t(' Prueba con otro nudo.'), '')), ver: cache.k };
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
  let cacheCorte = { k: null, hay: true };
  function pintarSecciones(r) {
    const e = doc.estado;
    const faltan = corte.filter((c) => !M.barra(e, c.id));
    if (faltan.length) {
      avisoCorte = _t('El corte anterior ya no es válido: ya no existe la barra {0}. Elige otra.', faltan.map((c) => c.nombre).join(', '));
      corte = corte.filter((c) => M.barra(e, c.id));
    }
    if (parteNudo && !M.nudo(e, parteNudo)) parteNudo = null;
    const sel = corte.map((c) => e.barras.findIndex((b) => b.id === c.id));
    const kp = parteNudo ? e.nudos.findIndex((n) => n.id === parteNudo) : null;
    const A = raiz.EA.Secciones.analizar(e, r, sel, kp);
    // ¿admite la estructura algún corte válido de tres barras? (se calcula una vez por estructura)
    if (cacheCorte.k !== cache.k) cacheCorte = { k: cache.k, hay: raiz.EA.Secciones.hayCorte(A.T) };
    poner($('secciones'), raiz.EA.SeccionesG.html(e, r, A, R, { sel, aviso: avisoCorte, ambos: metodo === 'ambos', Tn: tNudos, sinCorte: !cacheCorte.hay }));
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
      avisoCorte = _t('El corte admite como máximo tres barras: quita una antes de añadir otra.');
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
  // Se cambia con el recuadro que hay sobre el dibujo o con las casillas de los apartados 2 y 3.
  function pintarOcultar() {
    document.querySelectorAll('.ocultar-chk').forEach((o) => { o.checked = ocultar; });
    document.body.classList.toggle('hideres', ocultar);
    $('ocultar1').setAttribute('aria-pressed', !ocultar);
    $('ocultar1').classList.toggle('visto', !ocultar);
    $('oct').textContent = ocultar ? _t('Resultados ocultos') : _t('Resultados visibles');
    $('och').textContent = ocultar ? _t('Resuelve a mano primero.') : _t('Solución completa.');
    $('ocp').textContent = ocultar ? _t('Pulsa para mostrarlos') : _t('Pulsa para ocultarlos');
  }
  function ponerOcultar(v) {
    ocultar = v;
    pintarOcultar();
    document.querySelectorAll('.shown').forEach((n) => n.classList.remove('shown'));
    editor.dibujar();
    pintarOpcionesResultados();
  }
  document.querySelectorAll('.ocultar-chk').forEach((c) => {
    c.addEventListener('change', () => ponerOcultar(c.checked));
  });
  $('ocultar1').addEventListener('click', () => ponerOcultar(!ocultar));
  pintarOcultar();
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
    $('recuento').innerHTML = `<span><b>n</b> = ${n} ${_t('nudos')}</span><span><b>b</b> = ${b} ${_t('barras')}</span><span><b>r</b> = ${r} ${_t('reacciones')}</span>`;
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
    b.innerHTML = S.ICONOS[b.dataset.herr] + `<span>${_t(b.dataset.txt)}</span>`;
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
  function rellenarEjemplos() {
    const sel = $('ejemplo');
    const grupos = [...new Set(ejemplos.map((x) => x.grupo))];
    sel.innerHTML = _t('<option value="">Cargar un ejemplo…</option>') + grupos.map((g) =>
      `<optgroup label="${S.esc(_t(g))}">` + ejemplos.map((x, i) => x.grupo === g ? `<option value="${i}">${S.esc(_t(x.nombre))}</option>` : '').join('') + '</optgroup>').join('') +
      // «Mis estructuras» (como «Mis secciones» en la aplicación de inercias)
      `<optgroup label="${S.esc(_t('Mis estructuras'))}">` + (misEstructuras().length
        ? misEstructuras().map((it, i) => `<option value="u:${i}">${S.esc(it.name)} · ${S.esc(_t('{0} nudos, {1} barras', it.estructura.nudos.length, it.estructura.barras.length))}</option>`).join('')
        : `<option value="" disabled>${S.esc(_t('Aún no hay estructuras guardadas'))}</option>`) + '</optgroup>';
  }
  (function montarEjemplos() {
    const sel = $('ejemplo');
    rellenarEjemplos();
    sel.addEventListener('change', () => {
      if (sel.value === '') return;
      if (sel.value.startsWith('u:')) msCargar(Number(sel.value.slice(2)));
      else cargarEjemplo(ejemplos[Number(sel.value)]);
      sel.value = '';
    });
  })();

  // ---------- Ejemplo cargado ----------
  // Como en la aplicación de diagramas: el nombre del ejemplo (y su enunciado, si lo tiene)
  // queda a la vista junto al editor. La comparación se hace con la geometría, los apoyos y
  // las cargas (no con los identificadores): si la estructura cambia, se indica que es una
  // modificación del ejemplo original; al deshacer los cambios, vuelve a ser el ejemplo.
  let ejActual = null;   // { ej, firma }
  function firma(e) {
    const P = (id) => { const n = M.nudo(e, id); return n ? [n.x, n.y] : null; };
    const ord = (l) => l.map((x) => JSON.stringify(x)).sort().join('|');
    return [ord(e.nudos.map((n) => [n.x, n.y])),
      ord(e.barras.map((b) => [P(b.a), P(b.b)].sort((u, v) => u[0] - v[0] || u[1] - v[1]))),
      ord(e.apoyos.map((a) => [P(a.nudo), a.tipo, a.angulo])),
      ord(e.cargas.map((c) => [P(c.nudo), c.P, c.angulo]))].join('#');
  }
  function pintarEjemplo() {
    const el = $('exinfo');
    if (!ejActual || !doc.estado.nudos.length) { el.hidden = true; el.innerHTML = ''; return; }
    const mod = firma(doc.estado) !== ejActual.firma, ej = ejActual.ej;
    const h = `<p class="exn"><span class="t">${mod ? _t('Modificación del ejemplo') : _t('Ejemplo')}</span> <b>${S.esc(_t(ej.nombre))}</b>` +
      `${mod ? _t(' <span class="exmod">La estructura se ha cambiado respecto al ejemplo original.</span>') : ''}</p>` +
      (ej.nota ? `<p class="exnota">${S.esc(_t(ej.nota))}</p>` : '') +
      // exámenes: el enunciado adaptado y, aparte, las aclaraciones docentes
      (ej.enunciado ? `<p class="exnota exenun"><span class="t">${_t('Enunciado')}</span> ${S.esc(_t(ej.enunciado))}</p>` : '') +
      (ej.aclaraciones && ej.aclaraciones.length ? `<div class="exacl"><span class="t">${_t('Aclaraciones docentes')}</span><ul>${ej.aclaraciones.map((a) => `<li>${S.esc(_t(a))}</li>`).join('')}</ul></div>` : '');
    el.classList.toggle('mod', mod);
    if (el.innerHTML !== h) el.innerHTML = h;
    el.hidden = false;
  }

  function cargarEjemplo(ej) {
    doc.reemplazar(M.desdeEjemplo(ej));
    ejActual = { ej, firma: firma(doc.estado) };
    prefijoNudos = [];
    inicioId = null; eligiendo = false; avisoInicio = null;
    corte = []; parteNudo = null; avisoCorte = null;
    editor.seleccion = null;
    editor.usar('sel');
    editor.encuadrar();
    agendar(false);
    // los exámenes se abren con los resultados ocultos (se pueden mostrar después)
    if (ej.ocultar && !ocultar) { const c = document.querySelector('.ocultar-chk'); if (c) { c.checked = true; c.dispatchEvent(new Event('change')); } }
  }

  $('clr').addEventListener('click', () => {
    if (!doc.estado.nudos.length) return;
    doc.reemplazar(M.estadoVacio());
    ejActual = null;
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
      b.querySelector('span').textContent = d ? _t('Modo claro') : _t('Modo oscuro');
      b.querySelector('svg').innerHTML = d ? sol : luna;
      b.setAttribute('aria-pressed', d);
      b.title = d ? _t('Cambiar a modo claro') : _t('Cambiar a modo oscuro');
    };
    try {
      const t = localStorage.getItem('articuladas-tema');
      if (t === 'dark' || t === 'light') root.dataset.theme = t;
    } catch (_) { /* sin almacenamiento */ }
    pintar();
    if (I18n) I18n.alCambiar(pintar);
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', pintar); } catch (_) { /* navegadores antiguos */ }
    b.addEventListener('click', () => {
      const t = oscuro() ? 'light' : 'dark';
      root.dataset.theme = t;
      try { localStorage.setItem('articuladas-tema', t); } catch (_) { /* sin almacenamiento */ }
      pintar();
    });
  })();

  // ---------- Mis estructuras, exportar e importar ----------
  // Como «Mis secciones» de la aplicación de inercias: nombre y «Guardar» (con «¿Sobrescribir?»),
  // papelera (con «¿Borrar?»), menú «Exportar» (estructura actual en SVG o JSON, ejercicio en
  // PDF y copia de seguridad de todas) e «Importar» (un solo control para los tres tipos de
  // archivo). Se guardan en este navegador con una clave propia (articuladas.estructuras.v1).
  // Abrir o importar una estructura sustituye la actual como un paso que se puede deshacer.
  var msMem = null;   // si el navegador no deja guardar, la lista vive solo en esta sesión (var: se usa al montar el selector)
  function misEstructuras() {
    if (msMem) return msMem;
    try { return raiz.EA.Archivos.leerGuardadas(localStorage.getItem(raiz.EA.Archivos.CLAVE)); } catch (_) { return []; }
  }
  const Ar = raiz.EA.Archivos;
  function msGuardarLista(a) {
    try { localStorage.setItem(Ar.CLAVE, JSON.stringify(a)); msMem = null; return true; } catch (_) { msMem = a; return false; }
  }
  let msActual = null;          // nombre de la estructura guardada que está en el editor
  let msGuardado = null;        // { name, key }: lo último guardado o abierto, para «Guardado ✓»
  let bmsgT = 0;
  function msNota(t, err) {
    const el = $('bmsg');
    el.textContent = t;
    el.hidden = !t;
    el.classList.toggle('err', !!err);
    clearTimeout(bmsgT);
    if (t) bmsgT = setTimeout(() => { el.hidden = true; }, 9000);
  }
  const claveGeo = () => JSON.stringify(Ar.copiaEstado(doc.estado));
  // Datos del ejercicio que viajan con la estructura (independientes del idioma).
  function ejercicioActual() {
    return {
      ejemplo: ejActual ? ejActual.ej.nombre : null,
      metodo,
      corte: corte.map((c) => c.id),
      parte: parteNudo,
      ordenNudos: prefijoNudos.slice(),
      nudoInicial: inicioId,
      ocultar
    };
  }
  function msEstado() {
    const b = $('mssave');
    if (!b || b.hidden) return;
    const nm = $('msname').value.trim(), limpio = !!msGuardado && msGuardado.name === nm && msGuardado.key === claveGeo();
    b.disabled = limpio;
    b.classList.toggle('saved', limpio);
    b.textContent = _t(limpio ? 'Guardado ✓' : 'Guardar');
    b.title = _t(limpio ? 'No hay cambios desde la última vez que la guardaste' : 'Guardar en «Mis estructuras» de este navegador');
    const del = $('msdel');
    del.hidden = !$('msdcf').hidden || !(msActual && misEstructuras().some((z) => z.name === msActual));
    if (!del.hidden) del.title = _t('Borrar «{0}» de mis estructuras', msActual);
  }
  function msReiniciarGuardar() {
    const b = $('mssave'), c = $('mscf');
    const estaba = !c.hidden;
    b.hidden = false; c.hidden = true; b.dataset.c = '';
    if (estaba) rellenarEjemplos();
    msEstado();
  }
  // Sustituye la estructura del editor (deshacible) y recupera los datos del ejercicio.
  function abrirEstructura(estado, ej, nombre) {
    doc.reemplazar(estado);
    const base = ej && ej.ejemplo ? ejemplos.find((x) => x.nombre === ej.ejemplo || x.antes === ej.ejemplo) : null;
    ejActual = base ? { ej: base, firma: firma(M.desdeEjemplo(base)) } : null;
    const x = ej || {};
    corte = (x.corte || []).map((id) => ({ id, nombre: M.barra(doc.estado, id) ? M.nombreBarra(doc.estado, M.barra(doc.estado, id)) : id }));
    parteNudo = x.parte || null;
    prefijoNudos = (x.ordenNudos || []).slice();
    inicioId = x.nudoInicial || null; inicioNombre = null;
    eligiendo = false; avisoInicio = null; avisoCorte = null;
    if (x.metodo && x.metodo !== metodo) { const bm = document.querySelector(`.metsel [data-metodo="${x.metodo}"]`); if (bm) bm.click(); }
    editor.seleccion = null;
    editor.usar('sel');
    editor.encuadrar();
    agendar(false);
    if (x.ocultar && !ocultar) { const c = document.querySelector('.ocultar-chk'); if (c) { c.checked = true; c.dispatchEvent(new Event('change')); } }
    $('msname').value = String(nombre || '').slice(0, Ar.MAX_NOMBRE);
  }
  function msCargar(i) {
    const it = misEstructuras()[i];
    if (!it) return;
    const r = Ar.limpiarEstado(it.estructura);
    if (r.error) { msNota(r.error, true); return; }
    msReiniciarGuardar();
    abrirEstructura(r.estado, Ar.limpiarEjercicio(it.ejercicio, r.estado), it.name);
    msActual = it.name;
    msGuardado = { name: it.name, key: claveGeo() };
    rellenarEjemplos();
    msEstado();
    msNota(_t('Abierta «{0}».', it.name));
  }
  function msGuardar() {
    const nm = $('msname').value.trim();
    if (!nm) { msNota(_t('Escribe un nombre para la estructura para guardarla en el navegador.'), true); $('msname').focus(); return; }
    if (!doc.estado.nudos.length) { msNota(_t('La estructura está vacía: añade al menos un nudo.'), true); return; }
    const a = misEstructuras().slice(), d = new Date(), loc = I18n ? I18n.locale() : 'es-ES';
    const it = { name: nm, date: d.toLocaleDateString(loc) + ' ' + d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }), estructura: Ar.copiaEstado(doc.estado), ejercicio: ejercicioActual() };
    const k = a.findIndex((z) => z.name === nm), sb = $('mssave');
    if (k >= 0 && sb.dataset.c !== '1') {
      sb.hidden = true; $('msdel').hidden = true; $('mscf').hidden = false;
      msNota(_t('Ya existe una estructura llamada «{0}». ¿Quieres sobrescribirla con la actual?', nm), true);
      $('msyes').focus();
      return;
    }
    msReiniciarGuardar();
    if (k >= 0) a[k] = it; else a.push(it);
    const ok = msGuardarLista(a);
    msActual = nm;
    msGuardado = { name: nm, key: claveGeo() };
    rellenarEjemplos();
    msEstado();
    msNota(_t(k >= 0 ? 'Actualizada «{0}».' : 'Guardada «{0}».', nm) + (ok ? '' : _t(' Este navegador no permite guardar de forma permanente: expórtala como archivo JSON para no perderla.')), !ok);
  }
  function msModoBorrar(on) {
    $('msdcf').hidden = !on;
    $('mssave').hidden = on;
    $('msdel').hidden = on || !(msActual && misEstructuras().some((z) => z.name === msActual));
    if (!on) msEstado();
  }
  $('mssave').addEventListener('click', msGuardar);
  $('msname').addEventListener('input', () => { msReiniciarGuardar(); msEstado(); });
  $('msname').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); msGuardar(); } });
  $('msyes').addEventListener('click', () => { $('mssave').dataset.c = '1'; msGuardar(); });
  $('msno').addEventListener('click', () => { msReiniciarGuardar(); msNota(_t('No se ha guardado. Cambia el nombre para guardarla como una estructura nueva.')); $('msname').focus(); });
  $('msdel').addEventListener('click', () => { msReiniciarGuardar(); msModoBorrar(true); msNota(_t('¿Seguro que quieres borrar «{0}» de mis estructuras? La estructura seguirá en el editor.', msActual), true); $('msdno').focus(); });
  $('msdyes').addEventListener('click', () => {
    const a = misEstructuras().slice(), k = a.findIndex((z) => z.name === msActual);
    if (k >= 0) {
      const nm = a[k].name;
      a.splice(k, 1);
      msGuardarLista(a);
      msActual = null; msGuardado = null;
      msModoBorrar(false);
      rellenarEjemplos();
      msEstado();
      msNota(_t('Borrada «{0}» de mis estructuras. La estructura sigue en el editor.', nm));
    } else msModoBorrar(false);
  });
  $('msdno').addEventListener('click', () => { msModoBorrar(false); msNota(_t('No se ha borrado nada.')); });

  // Descarga: con la herramienta de descargas de la página, si la hay, o con un enlace.
  const dlP = (() => { try { return window.claude && typeof window.claude.use === 'function' ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null); } catch (_) { return Promise.resolve(null); } })();
  async function guardarArchivo(fn, data, mime) {
    const dl = await Promise.race([dlP, new Promise((r) => setTimeout(() => r(undefined), 300))]);
    if (dl) {
      try { await dl.save({ filename: fn, data }); return { ok: true, name: fn }; } catch (e) {
        const c = e && e.code;
        return { ok: false, msg: _t(c === 'declined' ? 'Descarga cancelada.' : c === 'rate_limited' ? 'Ya hay una descarga pendiente; inténtalo de nuevo en unos segundos.' : c === 'host_unavailable' ? 'Esta aplicación no puede guardar archivos; abre la página en un navegador de ordenador.' : 'No se ha podido descargar el archivo en esta vista.') };
      }
    }
    try {
      const u = URL.createObjectURL(new Blob([data], { type: mime })), a2 = document.createElement('a');
      a2.href = u; a2.download = fn;
      document.body.appendChild(a2); a2.click(); a2.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000);
      return { ok: true, name: fn };
    } catch (_) { return { ok: false, msg: _t('No se ha podido descargar el archivo en esta vista.') }; }
  }
  const nombreBase = () => Ar.nombreArchivo($('msname').value.trim() || (ejActual ? _t(ejActual.ej.nombre) : ''), _t('estructura'));
  const nombreVisible = () => $('msname').value.trim() || (ejActual ? _t(ejActual.ej.nombre) : '') || _t('Estructura');
  async function exportarUna() {
    if (!doc.estado.nudos.length) { msNota(_t('No hay ninguna estructura en el editor para exportar.'), true); return; }
    const fn = nombreBase() + '.json';
    const r = await guardarArchivo(fn, Ar.textoEstructura(doc.estado, ejercicioActual(), nombreVisible()), 'application/json');
    msNota(r.ok ? _t('Descargado «{0}» (solo la estructura actual).', fn) : r.msg, !r.ok);
  }
  async function exportarSVG() {
    if (!doc.estado.nudos.length) { msNota(_t('No hay ninguna estructura en el editor para exportar.'), true); return; }
    const fn = nombreBase() + '.svg';
    const r = await guardarArchivo(fn, Ar.svgEstructura(doc.estado, ejercicioActual(), nombreVisible()), 'image/svg+xml');
    msNota(r.ok ? _t('Descargado «{0}». Escala 1:100 en mm (1 m = 10 mm), con las capas BARRAS, NUDOS, APOYOS, CARGAS, COTAS y RÓTULOS.', fn) : r.msg, !r.ok);
  }
  async function exportarTodas() {
    const a = misEstructuras();
    if (!a.length) { msNota(_t('No hay estructuras guardadas que exportar.'), true); return; }
    const fn = 'mis-estructuras-articuladas.json';
    const r = await guardarArchivo(fn, Ar.textoCopia(a), 'application/json');
    msNota(r.ok ? (a.length === 1 ? _t('Descargado «{0}»: copia de la estructura guardada.', fn) : _t('Descargado «{0}»: copia de las {1} estructuras guardadas.', fn, a.length)) : r.msg, !r.ok);
  }
  function msMenu(on) {
    const m = $('msmenu'), b = $('msexp');
    const v = on === undefined ? m.hidden : on;
    m.hidden = !v;
    b.setAttribute('aria-expanded', v);
  }
  $('msexp').addEventListener('click', (ev) => { ev.stopPropagation(); msMenu(); if (!$('msmenu').hidden && ev.detail === 0) $('msmenu').querySelector('button').focus(); });
  $('msmenu').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-x]');
    if (!b) return;
    ev.stopPropagation();
    msMenu(false);
    const x = b.dataset.x;
    if (x === 'json') exportarTodas(); else if (x === 'one') exportarUna(); else if (x === 'pdf') abrirPDF(); else exportarSVG();
  });
  document.addEventListener('click', (ev) => { if (!$('msmenu').hidden && !ev.target.closest('.mexp')) msMenu(false); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !$('msmenu').hidden) { msMenu(false); $('msexp').focus(); } });
  $('msimpb').addEventListener('click', () => $('msimp').click());

  // Importar: estructura (JSON o SVG exportado aquí), copia de seguridad (JSON) o dibujo SVG de
  // otro programa (con vista previa). El archivo se comprueba entero antes de tocar nada.
  function importarTexto(nombreArch, txt) {
    const ext = (nombreArch.split('.').pop() || '').toLowerCase();
    const esSVG = ext === 'svg' || (ext !== 'json' && /^\s*</.test(txt));
    let r;
    if (esSVG) {
      const meta = Ar.metadatosSVG(txt);
      if (!meta) { previaSVG(nombreArch, txt); return; }
      r = Ar.leerJSON(meta);
    } else r = Ar.leerJSON(txt);
    if (r.error) { msNota(r.error, true); return; }
    if (r.tipo === 'copia') {
      const f = Ar.fusionar(misEstructuras(), r.lista);
      const ok = msGuardarLista(f.lista);
      rellenarEjemplos();
      msEstado();
      let t = f.nuevas ? (f.nuevas === 1 ? _t('Copia importada: 1 estructura añadida a Mis estructuras.') : _t('Copia importada: {0} estructuras añadidas a Mis estructuras.', f.nuevas)) : _t('No había estructuras nuevas que importar.');
      if (f.renombradas) t += ' ' + _t('Las que tenían el nombre de otra guardada se han añadido con un número: «nombre (2)».');
      if (r.malas) t += ' ' + _t('Se han ignorado {0} entradas no válidas.', r.malas);
      if (!ok) t += _t(' Este navegador no permite guardar de forma permanente: expórtala como archivo JSON para no perderla.');
      msNota(t, !ok);
      return;
    }
    msReiniciarGuardar();
    const nm = r.nombre || nombreArch.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
    abrirEstructura(r.estado, r.ejercicio, nm);
    msActual = null; msGuardado = null;
    rellenarEjemplos();
    msEstado();
    msNota(_t('Importada la estructura «{0}». Pulsa Guardar si quieres tenerla en Mis estructuras.', nm));
  }
  $('msimp').addEventListener('change', async (ev) => {
    const f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    let txt;
    try { txt = await f.text(); } catch (_) { msNota(_t('No se ha podido leer el archivo.'), true); return; }
    importarTexto(f.name, txt);
  });

  // Vista previa de un SVG de otro programa: escala, barras reconocidas y lo que se ignora.
  let previa = null;
  function previaSVG(nombreArch, txt) {
    const x = Ar.extraerSVG(txt, DOMParser);
    if (x.error) { msNota(x.error, true); return; }
    previa = { nombre: nombreArch, x, escala: Ar.escalaPropuesta(x.segmentos) };
    $('svgesc').innerHTML = Ar.ESCALAS.map((e) => `<option value="${e}"${e === previa.escala ? ' selected' : ''}>${e === 1 ? _t('1:1 (medidas reales en mm)') : '1:' + e}</option>`).join('');
    $('svgnom').textContent = nombreArch;
    pintarPrevia();
    $('svgdlg').hidden = false;
    $('svggo').focus();
  }
  function pintarPrevia() {
    const p = previa, r = Ar.interpretar(p.x.segmentos, p.escala);
    p.r = r;
    const ig = p.x.ignorados, partes = [];
    if (ig.texto) partes.push(ig.texto === 1 ? _t('1 texto') : _t('{0} textos', ig.texto));
    if (ig.flecha) partes.push(ig.flecha === 1 ? _t('1 flecha') : _t('{0} flechas', ig.flecha));
    if (ig.relleno) partes.push(ig.relleno === 1 ? _t('1 figura rellena (punta de flecha, símbolo)') : _t('{0} figuras rellenas (puntas de flecha, símbolos)', ig.relleno));
    if (ig.discontinuo) partes.push(ig.discontinuo === 1 ? _t('1 trazo discontinuo (eje, cota)') : _t('{0} trazos discontinuos (ejes, cotas)', ig.discontinuo));
    if (ig.curva) partes.push(ig.curva === 1 ? _t('1 curva o arco') : _t('{0} curvas o arcos', ig.curva));
    if (ig.capa) partes.push(ig.capa === 1 ? _t('1 trazo de una capa de cotas, cargas, apoyos o textos') : _t('{0} trazos de capas de cotas, cargas, apoyos o textos', ig.capa));
    if (ig.otros) partes.push(ig.otros === 1 ? _t('1 círculo, imagen u otro elemento') : _t('{0} círculos, imágenes u otros elementos', ig.otros));
    const e = r.estado;
    let info = '';
    if (e) {
      const k = M.caja(e);
      info += _t('Se han reconocido {0} nudos y {1} barras; la estructura mide {2} × {3} m a esta escala.', e.nudos.length, e.barras.length, S.num(k.x1 - k.x0), S.num(k.y1 - k.y0));
    }
    info += ' ' + _t('El dibujo no tiene apoyos ni cargas: añádelos en el editor (no se deducen del dibujo).');
    if (partes.length) info += ' ' + _t('No se han tomado como barras: {0}.', partes.join(', '));
    const notas = p.x.notas.concat(r.notas || []);
    if (notas.length) info += ' ' + _t('Ten en cuenta que {0}.', notas.join('; '));
    $('svginfo').textContent = info;
    $('svgerr').textContent = r.error || '';
    $('svggo').disabled = !!r.error || !e;
    // dibujo: segmentos reconocidos y nudos
    let svg = '';
    if (e) {
      const k = M.caja(e), w = Math.max(k.x1 - k.x0, 1e-6), h = Math.max(k.y1 - k.y0, 1e-6), s = Math.min(560 / w, 260 / h);
      const X = (v) => 20 + (v - k.x0) * s + (560 - w * s) / 2, Y = (v) => 280 - 20 - (v - k.y0) * s - (260 - h * s) / 2;
      svg = e.barras.map((b) => { const A = M.nudo(e, b.a), B = M.nudo(e, b.b); return `<line class="bar" x1="${X(A.x).toFixed(1)}" y1="${Y(A.y).toFixed(1)}" x2="${X(B.x).toFixed(1)}" y2="${Y(B.y).toFixed(1)}"/>`; }).join('') +
        e.nudos.map((n) => `<circle class="nd" cx="${X(n.x).toFixed(1)}" cy="${Y(n.y).toFixed(1)}" r="3.5"/><text x="${(X(n.x) + 5).toFixed(1)}" y="${(Y(n.y) - 5).toFixed(1)}">${S.esc(n.nombre)}</text>`).join('');
    }
    $('svgprev').innerHTML = `<svg viewBox="0 0 600 280" role="img" aria-label="${S.esc(_t('Vista previa de las barras reconocidas'))}">${svg}</svg>`;
  }
  $('svgesc').addEventListener('change', () => { previa.escala = Number($('svgesc').value); pintarPrevia(); });
  const cerrarPrevia = () => { $('svgdlg').hidden = true; previa = null; };
  $('svgno').addEventListener('click', () => { cerrarPrevia(); msNota(_t('Importación cancelada: no ha cambiado nada.')); });
  $('svgdlg').addEventListener('click', (ev) => { if (ev.target === $('svgdlg')) cerrarPrevia(); });
  $('svgdlg').addEventListener('keydown', (ev) => { if (ev.key === 'Escape') cerrarPrevia(); });
  $('svggo').addEventListener('click', () => {
    const p = previa;
    if (!p || !p.r || p.r.error) return;
    cerrarPrevia();
    msReiniciarGuardar();
    const nm = p.nombre.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
    abrirEstructura(p.r.estado, null, nm);
    msActual = null; msGuardado = null;
    msEstado();
    msNota(_t('Importado «{0}»: {1} nudos y {2} barras a escala 1:{3}. Añade los apoyos y las cargas, y revisa la estructura antes de usar los resultados.', p.nombre, p.r.estado.nudos.length, p.r.estado.barras.length, p.escala));
  });

  // ---------- Ejercicio · PDF ----------
  function abrirPDF() {
    if (!doc.estado.nudos.length) { msNota(_t('No hay ninguna estructura en el editor para exportar.'), true); return; }
    const r = resultado(), dl = $('pdfdlg');
    const motivo = {};
    if (!r.valido) ['R', 'N', 'S', 'T'].forEach((k) => { motivo[k] = r.motivo; });
    else if (corte.length !== 3 || !document.querySelector('#secciones .sc-paso')) motivo.S = _t('Para incluir el método de las secciones, elige antes en el apartado 3 las tres barras del corte.');
    dl.querySelectorAll('[data-pb]').forEach((c) => {
      const m = motivo[c.dataset.pb];
      c.disabled = !!m;
      // con «Ocultar resultados», ningún apartado de la solución va marcado: hay que elegirlo
      c.checked = !m && !ocultar;
      c.closest('label').classList.toggle('dis', !!m);
    });
    const notas = [];
    if (!r.valido) notas.push(_t('Solo se puede descargar el enunciado: {0}', r.motivo));
    else if (motivo.S) notas.push(motivo.S);
    if (ocultar && r.valido) notas.push(_t('«Ocultar resultados» está activado: marca expresamente los apartados de la solución que quieras incluir. Sin ninguno, se descarga solo el enunciado.'));
    else if (r.valido) notas.push(_t('Desmarca todos los apartados para descargar solo el enunciado.'));
    $('pdfon').textContent = notas.join(' ');
    $('pdferr').textContent = '';
    dl.hidden = false;
    const b = $('pdfgo');
    b.disabled = false;
    b.textContent = _t('Generar PDF');
    b.focus();
  }
  const cerrarPDF = () => { $('pdfdlg').hidden = true; $('pdferr').textContent = ''; };
  $('pdfno').addEventListener('click', cerrarPDF);
  $('pdfdlg').addEventListener('click', (ev) => { if (ev.target === $('pdfdlg')) cerrarPDF(); });
  $('pdfdlg').addEventListener('keydown', (ev) => { if (ev.key === 'Escape') cerrarPDF(); });
  // Enunciado: el del ejemplo o examen si la estructura no se ha cambiado; si no, uno general.
  function datosPDF(sel) {
    const e = doc.estado, r = resultado();
    const igual = ejActual && firma(e) === ejActual.firma;
    const ej = ejActual ? ejActual.ej : null;
    const nombre = nombreVisible();
    const titulo = ej ? (igual ? _t(ej.nombre) : _t('Modificación de «{0}»', _t(ej.nombre))) + ($('msname').value.trim() && $('msname').value.trim() !== _t(ej.nombre) ? ' · ' + $('msname').value.trim() : '') : $('msname').value.trim();
    // datos: nudos, apoyos y cargas (sin ningún resultado)
    const datos = [[{ segs: htmlSeg(_t('Nudo')), th: true }, { segs: htmlSeg('x (m)'), th: true, der: true }, { segs: htmlSeg('y (m)'), th: true, der: true }, { segs: htmlSeg(_t('Apoyo')), th: true }, { segs: htmlSeg(_t('Cargas')), th: true }]];
    e.nudos.forEach((n) => {
      const ap = e.apoyos.find((a) => a.nudo === n.id);
      const cs = e.cargas.filter((c) => c.nudo === n.id).map((c) => `${S.subindice(M.nombreCarga(e, c))} = ${S.numCorto(c.P)} kN, ${S.numCorto(c.angulo)}°`);
      datos.push([{ segs: htmlSeg('<b>' + S.esc(n.nombre) + '</b>') }, { segs: htmlSeg(S.num(n.x)), der: true }, { segs: htmlSeg(S.num(n.y)), der: true },
        { segs: htmlSeg(ap ? (ap.tipo === 'fijo' ? _t('fijo') : _t('móvil, α = {0}°', S.numCorto(ap.angulo))) : '') }, { segs: htmlSeg(cs.join(' · ')) }]);
    });
    const pide = [];
    if (!(igual && ej && ej.enunciado)) {
      pide.push(_t('Las reacciones en los apoyos.'));
      pide.push(_t('Los esfuerzos axiles de todas las barras por el método de los nudos, indicando si están a tracción o a compresión.'));
      if (corte.length === 3 && r.valido && document.querySelector('#secciones .sc-paso')) pide.push(_t('Los esfuerzos en las barras {0} por el método de las secciones.', corte.map((c) => { const b = M.barra(e, c.id); return b ? M.nombreBarra(e, b) : c.nombre; }).join(', ')));
      pide.push(_t('La tabla de axiles y el esquema de barras a tracción, a compresión y nulas.'));
    }
    return {
      estado: e, sel, nombre, titulo,
      enunciado: igual && ej && ej.enunciado ? S.esc(_t(ej.enunciado)) : null,
      aclaraciones: igual && ej && ej.aclaraciones ? ej.aclaraciones.map((a) => S.esc(_t(a))) : null,
      datos, pide,
      resultados: r.valido ? r : null,
      leyenda: _t('Verde: tracción (+) · naranja rojizo: compresión (−) · gris a trazos: barra nula. Valores en kN.'),
      version: (document.querySelector('h1 .ver') || {}).textContent || '',
      locale: I18n ? I18n.locale() : 'es-ES'
    };
  }
  const htmlSeg = (h) => raiz.EA.PDF.htmlSegs(h);
  $('pdfgo').addEventListener('click', async () => {
    const dl = $('pdfdlg'), sel = {};
    dl.querySelectorAll('[data-pb]').forEach((c) => { sel[c.dataset.pb] = c.checked && !c.disabled; });
    const b = $('pdfgo');
    b.disabled = true;
    b.textContent = _t('Generando el PDF…');
    let R2;
    try {
      // los apartados se leen de la página: si «Mostrar» está apagado, se pintan un momento
      const apagado = !opRes.mostrar && Object.values(sel).some(Boolean);
      if (apagado) { opRes.mostrar = true; pintarResultados(); }
      let datos;
      try { datos = raiz.EA.PDF.capturar(datosPDF(sel)); } finally { if (apagado) { opRes.mostrar = false; pintarResultados(); } }
      raiz.EA.app.ultimaCaptura = datos;
      R2 = raiz.EA.PDF.componer(datos);
    } catch (err) {
      console.warn(err);
      $('pdferr').textContent = _t('No se ha podido generar el PDF.');
      b.disabled = false;
      b.textContent = _t('Generar PDF');
      return;
    }
    raiz.EA.app.ultimoPDF = R2;
    const r = await guardarArchivo(R2.fn, R2.bytes, 'application/pdf');
    cerrarPDF();
    msNota(r.ok ? (R2.paginas === 1 ? _t('Descargado «{0}» (1 página).', R2.fn) : _t('Descargado «{0}» ({1} páginas).', R2.fn, R2.paginas)) : r.msg, !r.ok);
  });
  // «Guardado ✓» se actualiza con cada cambio de la estructura
  const msTrasCambio = () => { try { msEstado(); } catch (_) { /* aún montando */ } };

  // ---------- Idioma ----------
  // Cambiar de idioma solo vuelve a escribir los textos: la estructura, el historial de
  // deshacer, el corte, la parte, el método, el orden de los nudos y «Ocultar resultados»
  // no cambian, y los valores ya descubiertos siguen a la vista.
  function cambiarIdioma() {
    cambiandoIdioma = true;
    try {
      document.querySelectorAll('[data-herr]').forEach((b) => { b.querySelector('span').textContent = _t(b.dataset.txt); });
      rellenarEjemplos();
      const th = $('teoria-c');
      if (th && raiz.EA.Teoria) th.innerHTML = raiz.EA.Teoria.html();
      pintarOcultar();
      pintarOpcionesResultados();
      editor.dibujar();
      actualizar(false);
    } finally { cambiandoIdioma = false; }
  }
  if (I18n) {
    I18n.montarSelector();
    I18n.pintar();
    I18n.alCambiar(cambiarIdioma);
  }

  // ---------- Inicio: primer ejemplo ----------

  pintarHerramientas();
  if (ejemplos.length) {
    doc.estado = M.desdeEjemplo(ejemplos[0]);
    ejActual = { ej: ejemplos[0], firma: firma(doc.estado) };
    editor.encuadrar();
  }
  actualizar(false);

  // Acceso para las pruebas automáticas.
  raiz.EA.app = { doc, editor, paneles, cargarEjemplo, actualizar, ejercicioActual, importarTexto, misEstructuras };
})(window);
