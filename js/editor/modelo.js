/* =====================================================================
   Estructuras articuladas planas · Modelo de la estructura (editor)
   Datos de la estructura y operaciones de edición, sin DOM ni cálculo.
   Unidades: metros (m), kilonewtons (kN) y grados.

   Estado:
     nudos:  [{ id, nombre: 'A', x, y }]
     barras: [{ id, a: idNudo, b: idNudo }]          nombre = letras de sus extremos (a → b)
     apoyos: [{ id, nudo: idNudo, tipo: 'fijo' | 'movil', angulo }]
             angulo α: orientación del apoyo, de 0 a 360°. Es la dirección que va del
             suelo al nudo, medida desde la horizontal en sentido antihorario:
             90° = apoyo debajo del nudo, 270° = encima (colgado), 0° = a la izquierda,
             180° = a la derecha. En el apoyo móvil es la dirección de su reacción;
             en el fijo solo orienta el dibujo.
     cargas: [{ id, nudo: idNudo, P, angulo }]
             P en kN (> 0); angulo: dirección de la fuerza, en grados, antihorario
             desde el eje x (−90° = vertical hacia abajo).

   Todos los nudos son articulados. Ninguna barra pasa de forma continua por un nudo
   y dos barras que se cruzan se unen siempre con un nudo en el punto de cruce
   (normalizar, tras cada operación del historial).

   Cada operación recibe el estado, lo modifica y devuelve {id} o {error}.
   La clase Documento guarda el historial para deshacer y rehacer.
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Textos en el idioma elegido (js/i18n.js); sin ese módulo, en castellano.
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));
  const _dec = () => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.dec() : ',');

  const G = (raiz.EA && raiz.EA.Geometria) || require('../nucleo/geometria.js');

  const TOL_NUDO = 1e-3;          // dos nudos a menos de 1 mm ocupan el mismo punto
  const DIST_MIN = 0.5;           // distancia mínima entre dos nudos (m): más cerca es un error de diseño
  const MAX_HISTORIA = 200;
  const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  // ---------- Estado ----------

  function estadoVacio() {
    return { nudos: [], barras: [], apoyos: [], cargas: [], bloqueos: [], siguiente: 1 };
  }

  function nuevoId(e, prefijo) {
    const id = prefijo + e.siguiente;
    e.siguiente += 1;
    return id;
  }

  function nudo(e, id) {
    return e.nudos.find((n) => n.id === id) || null;
  }

  function nudoPorNombre(e, nombre) {
    const k = String(nombre).trim().toUpperCase();
    return e.nudos.find((n) => n.nombre.toUpperCase() === k) || null;
  }

  function barra(e, id) {
    return e.barras.find((b) => b.id === id) || null;
  }

  function apoyo(e, id) {
    return e.apoyos.find((a) => a.id === id) || null;
  }

  function carga(e, id) {
    return e.cargas.find((c) => c.id === id) || null;
  }

  const fmt = (v) => String(Number(v.toFixed(2))).replace('.', _dec());

  function numero(v) {
    // admite coma o punto decimal y el signo menos tipográfico (−) con que se muestran los valores
    if (typeof v === 'string' && v.trim() === '') return null;
    const n = typeof v === 'string' ? Number(v.trim().replace(',', '.').replace(/[−–]/g, '-')) : Number(v);
    return Number.isFinite(n) ? n : null;
  }

  // ---------- Nombres ----------

  // Primera letra libre: A…Z; después A1…Z1, A2…
  function nombreLibre(e) {
    const usados = new Set(e.nudos.map((n) => n.nombre.toUpperCase()));
    for (let vuelta = 0; ; vuelta += 1) {
      for (const L of LETRAS) {
        const nombre = vuelta === 0 ? L : L + vuelta;
        if (!usados.has(nombre)) return nombre;
      }
    }
  }

  // Nombre de la posición i (0 → A, 25 → Z, 26 → A1…).
  function nombreDePosicion(i) {
    const v = Math.floor(i / LETRAS.length);
    return LETRAS[i % LETRAS.length] + (v ? v : '');
  }

  // Las letras de los nudos siguen siempre su posición: de abajo arriba y, en cada
  // altura, de izquierda a derecha (A, B, C… en la fila más baja, y así hacia arriba).
  function ordenarNudos(e) {
    const fila = (v) => Math.round(v / TOL_NUDO);
    e.nudos.sort((p, q) => fila(p.y) - fila(q.y) || p.x - q.x);
    e.nudos.forEach((n, i) => { n.nombre = nombreDePosicion(i); });
  }

  function nombreBarra(e, b) {
    const A = nudo(e, b.a);
    const B = nudo(e, b.b);
    return (A ? A.nombre : '?') + (B ? B.nombre : '?');
  }

  // Las cargas se numeran por su orden: P1, P2…
  function nombreCarga(e, c) {
    return 'P' + (e.cargas.indexOf(c) + 1);
  }

  function longitudBarra(e, b) {
    return G.distancia(nudo(e, b.a), nudo(e, b.b));
  }

  // Componentes de una carga (kN), con x → y ↑ positivos.
  function componentes(c) {
    const a = c.angulo * G.GRAD;
    let fx = c.P * Math.cos(a);
    let fy = c.P * Math.sin(a);
    if (Math.abs(fx) < 1e-12) fx = 0;
    if (Math.abs(fy) < 1e-12) fy = 0;
    return { fx, fy };
  }

  // Número de reacciones: 2 por apoyo fijo y 1 por apoyo móvil.
  function recuento(e) {
    const r = e.apoyos.reduce((s, a) => s + (a.tipo === 'fijo' ? 2 : 1), 0);
    return { n: e.nudos.length, b: e.barras.length, r };
  }

  // ---------- Nudos ----------

  function nudoEn(e, x, y, excepto) {
    return e.nudos.find((n) => n.id !== excepto && Math.hypot(n.x - x, n.y - y) < TOL_NUDO) || null;
  }

  // Nudo más próximo a (x, y) a menos de la distancia mínima entre nudos.
  function nudoProximo(e, x, y, excepto) {
    let mejor = null, dm = DIST_MIN - 1e-9;
    e.nudos.forEach((n) => {
      const d = Math.hypot(n.x - x, n.y - y);
      if (n.id !== excepto && d < dm) { dm = d; mejor = n; }
    });
    return mejor;
  }

  // Pares de nudos más cercanos que la distancia mínima: [{ a, b, d }].
  function nudosDemasiadoCerca(e) {
    const r = [];
    for (let i = 0; i < e.nudos.length; i += 1) {
      for (let j = i + 1; j < e.nudos.length; j += 1) {
        const A = e.nudos[i], B = e.nudos[j];
        const d = Math.hypot(A.x - B.x, A.y - B.y);
        if (d < DIST_MIN - 1e-9) r.push({ a: A.id, b: B.id, d });
      }
    }
    return r;
  }

  // sinDistancia: solo para los nudos de los cruces (la distancia mínima se revisa después).
  function anadirNudo(e, x, y, nombre, sinDistancia) {
    x = numero(x);
    y = numero(y);
    if (x === null || y === null) return { error: _t('Las coordenadas deben ser números.') };
    const otro = sinDistancia ? nudoEn(e, x, y) : nudoProximo(e, x, y);
    if (otro) return { error: _t('Ya hay un nudo a menos de {0} m ({1}).', fmt(DIST_MIN), otro.nombre), id: otro.id, existente: true };
    let nom = nombre ? String(nombre).trim().toUpperCase() : nombreLibre(e);
    if (nudoPorNombre(e, nom)) nom = nombreLibre(e);
    const id = nuevoId(e, 'n');
    e.nudos.push({ id, nombre: nom, x, y });
    return { id };
  }

  function moverNudo(e, id, x, y) {
    const n = nudo(e, id);
    if (!n) return { error: _t('El nudo no existe.') };
    x = numero(x);
    y = numero(y);
    if (x === null || y === null) return { error: _t('Las coordenadas deben ser números.') };
    const otro = nudoEn(e, x, y, id);
    if (otro) return { error: _t('En ese punto ya está el nudo {0}.', otro.nombre) };
    const bl = motivoBloqueo(e, n, x, y);
    if (bl) return { error: bl };
    n.x = x;
    n.y = y;
    return { id };
  }

  // Tramo recto (colineal): lleva el nudo id a la recta que pasa por los nudos p y q (al punto
  // más próximo). No se borra ningún nudo.
  function alinearNudo(e, id, p, q) {
    const n = nudo(e, id), P = nudo(e, p), Q = nudo(e, q);
    if (!n || !P || !Q) return { error: _t('Nudos desconocidos.') };
    const dx = Q.x - P.x, dy = Q.y - P.y, L2 = dx * dx + dy * dy;
    if (L2 < 1e-12) return { error: _t('La recta de referencia no está definida.') };
    const t = ((n.x - P.x) * dx + (n.y - P.y) * dy) / L2;
    const x = Number((P.x + t * dx).toFixed(6)), y = Number((P.y + t * dy).toFixed(6));
    if (Math.hypot(x - n.x, y - n.y) < 1e-9) return { id };
    return moverNudo(e, id, x, y);
  }

  // ---------- Candados ----------
  // Un nudo con candado (bloqueado) no se mueve. Un candado de cota fija la distancia
  // horizontal (eje x) o vertical (eje y) entre dos nudos: { eje, a, b }.

  function bloqueos(e) {
    if (!e.bloqueos) e.bloqueos = [];
    return e.bloqueos;
  }

  // Ejes en que no se puede mover un nudo (por su candado o por cotas bloqueadas).
  function ejesBloqueados(e, id) {
    const n = nudo(e, id);
    if (!n) return { x: false, y: false };
    if (n.bloqueado) return { x: true, y: true };
    const de = (eje) => bloqueos(e).some((k) => k.eje === eje && (k.a === id || k.b === id));
    return { x: de('x'), y: de('y') };
  }

  // Explica por qué un nudo no puede ir a (x, y); null si puede.
  function motivoBloqueo(e, n, x, y) {
    const cx = Math.abs(x - n.x) > 1e-9, cy = Math.abs(y - n.y) > 1e-9;
    if (!cx && !cy) return null;
    if (n.bloqueado) return _t('El nudo {0} tiene el candado puesto: no se puede mover.', n.nombre);
    for (const k of bloqueos(e)) {
      if (k.a !== n.id && k.b !== n.id) continue;
      if ((k.eje === 'x' && cx) || (k.eje === 'y' && cy)) {
        const o = nudo(e, k.a === n.id ? k.b : k.a);
        return (k.eje === 'x' ? _t('La cota horizontal entre {0} y {1} está bloqueada.', n.nombre, o ? o.nombre : '?') : _t('La cota vertical entre {0} y {1} está bloqueada.', n.nombre, o ? o.nombre : '?'));
      }
    }
    return null;
  }

  function alternarBloqueoNudo(e, id) {
    const n = nudo(e, id);
    if (!n) return { error: _t('El nudo no existe.') };
    if (n.bloqueado) delete n.bloqueado; else n.bloqueado = true;
    return { id };
  }

  // Valores distintos de una coordenada (eje 'x' o 'y'), ordenados, con sus nudos.
  function cadenaCotas(e, eje) {
    const v = [...e.nudos].sort((p, q) => p[eje] - q[eje]);
    const res = [];
    v.forEach((n) => {
      const u = res[res.length - 1];
      if (u && Math.abs(n[eje] - u.v) < 1e-6) u.nudos.push(n.id);
      else res.push({ v: n[eje], nudos: [n.id] });
    });
    // representante: un nudo con candado si lo hay; si no, el primero en el orden de las letras
    const orden = new Map(e.nudos.map((n, i) => [n.id, i]));
    res.forEach((r) => {
      r.nudos.sort((p, q) => (nudo(e, q).bloqueado ? 1 : 0) - (nudo(e, p).bloqueado ? 1 : 0) || orden.get(p) - orden.get(q));
      r.rep = r.nudos[0];
    });
    return res;
  }

  // Estado del candado de una cota entre los nudos a y b: 'si' (puesto), 'impl'
  // (fijada porque hay nudos con candado en sus dos extremos) o 'no'.
  function candadoCota(e, eje, a, b) {
    const A = nudo(e, a), B = nudo(e, b);
    if (!A || !B) return 'no';
    const en = (n) => (k) => Math.abs(nudo(e, k)[eje] - n[eje]) < 1e-6;
    const lado = (n) => e.nudos.filter((k) => Math.abs(k[eje] - n[eje]) < 1e-6).map((k) => k.id);
    const LA = lado(A), LB = lado(B);
    if (bloqueos(e).some((k) => k.eje === eje && ((LA.includes(k.a) && LB.includes(k.b)) || (LA.includes(k.b) && LB.includes(k.a))))) return 'si';
    if (LA.some((k) => nudo(e, k).bloqueado) && LB.some((k) => nudo(e, k).bloqueado)) return 'impl';
    void en;
    return 'no';
  }

  function alternarCandadoCota(e, eje, a, b) {
    if (!nudo(e, a) || !nudo(e, b) || a === b) return { error: _t('Cota desconocida.') };
    const est = candadoCota(e, eje, a, b);
    if (est === 'impl') return { error: _t('Esta cota ya está fijada porque los nudos de sus dos extremos tienen el candado puesto.') };
    const A = nudo(e, a), B = nudo(e, b);
    const lado = (n) => e.nudos.filter((k) => Math.abs(k[eje] - n[eje]) < 1e-6).map((k) => k.id);
    const LA = lado(A), LB = lado(B);
    if (est === 'si') {
      e.bloqueos = bloqueos(e).filter((k) => !(k.eje === eje && ((LA.includes(k.a) && LB.includes(k.b)) || (LA.includes(k.b) && LB.includes(k.a)))));
    } else {
      bloqueos(e).push({ eje, a, b });
    }
    return { id: a };
  }

  // Cambia la cota entre los nudos a y b (eje 'x' o 'y') al valor v (m, > 0).
  // Se desplaza lo que está a la derecha (o encima); si allí hay algo bloqueado,
  // se desplaza lo de la izquierda (o debajo). Las cotas parciales y la total valen.
  function cambiarCota(e, eje, a, b, v) {
    const val = numero(v);
    const A = nudo(e, a), B = nudo(e, b);
    if (!A || !B) return { error: _t('Cota desconocida.') };
    // una cota 0 lleva los nudos de un lado a la vertical (o la horizontal) de los del otro
    if (val === null || val < 0) return { error: _t('Una cota es una distancia positiva (0 alinea los nudos).') };
    let v0 = A[eje], v1 = B[eje];
    if (v0 > v1) [v0, v1] = [v1, v0];
    if (v1 - v0 < 1e-6) return val === 0 ? { id: a } : { error: _t('Cota desconocida.') };   // ya alineados
    const est = candadoCota(e, eje, a, b);
    if (est !== 'no') return { error: _t('Esta cota está bloqueada: quita su candado para cambiarla.') };
    const d = val - (v1 - v0);
    if (Math.abs(d) < 1e-9) return { id: a };
    // Cota que abarca varias cotas parciales (p. ej. la luz total): el cambio se reparte entre
    // las parciales libres en proporción a su longitud; las parciales con candado conservan su
    // longitud. Se desplaza lo que queda a la derecha (o encima); si allí hay algo bloqueado,
    // lo de la izquierda (o debajo).
    const niveles = cadenaCotas(e, eje).filter((r) => r.v >= v0 - 1e-6 && r.v <= v1 + 1e-6);
    let Lb = 0;
    const tramoBloq = [];
    for (let i = 1; i < niveles.length; i += 1) {
      const bl = candadoCota(e, eje, niveles[i - 1].rep, niveles[i].rep) !== 'no';
      tramoBloq.push(bl);
      if (bl) Lb += niveles[i].v - niveles[i - 1].v;
    }
    const L = v1 - v0;
    if (L - Lb < 1e-9) return { error: _t('No se puede cambiar: todas sus cotas parciales están bloqueadas.') };
    const f = (val - Lb) / (L - Lb);
    if (f < -1e-9) return { error: _t('Con las cotas parciales bloqueadas, esta cota no puede ser menor que {0} m.', fmt(Lb)) };
    // nueva posición de cada nivel, con el origen en v0
    const nuevo = new Map();
    let acc = v0;
    niveles.forEach((r, i) => {
      if (i > 0) acc += (r.v - niveles[i - 1].v) * (tramoBloq[i - 1] ? 1 : f);
      nuevo.set(r.v, acc);
    });
    const posicion = (x, ancla) => {
      if (x <= v0 + 1e-6) return ancla === 'izq' ? x : x - d;
      if (x >= v1 - 1e-6) return ancla === 'izq' ? x + d : x;
      const r = niveles.find((q) => Math.abs(q.v - x) < 1e-6);
      const xn = r ? nuevo.get(r.v) : x;
      return ancla === 'izq' ? xn : xn - d;
    };
    // ¿respeta los candados (nudos que no se mueven y cotas bloqueadas)?
    const respeta = (ancla) => {
      if (e.nudos.some((n) => n.bloqueado && Math.abs(posicion(n[eje], ancla) - n[eje]) > 1e-6)) return false;
      return bloqueos(e).every((k) => {
        const A2 = nudo(e, k.a), B2 = nudo(e, k.b);
        if (!A2 || !B2 || k.eje !== eje) return true;
        return Math.abs(Math.abs(posicion(A2[eje], ancla) - posicion(B2[eje], ancla)) - Math.abs(A2[eje] - B2[eje])) < 1e-6;
      });
    };
    const ancla = respeta('izq') ? 'izq' : respeta('der') ? 'der' : null;
    if (!ancla) return { error: _t('No se puede cambiar la cota: hay nudos o cotas bloqueados que lo impiden.') };
    e.nudos.forEach((n) => { n[eje] = Number(posicion(n[eje], ancla).toFixed(6)); });
    // dos nudos no pueden quedar en el mismo punto
    for (let i = 0; i < e.nudos.length; i += 1) {
      for (let j = i + 1; j < e.nudos.length; j += 1) {
        if (Math.hypot(e.nudos[i].x - e.nudos[j].x, e.nudos[i].y - e.nudos[j].y) < TOL_NUDO) {
          return { error: _t('Los nudos {0} y {1} quedarían en el mismo punto.', e.nudos[i].nombre, e.nudos[j].nombre) };
        }
      }
    }
    return { id: a };
  }

  // Quita los candados de cota de nudos que ya no existen o que ya no definen una cota.
  function limpiarBloqueos(e) {
    const vale = (k) => {
      const A = nudo(e, k.a), B = nudo(e, k.b);
      if (!A || !B || Math.abs(A[k.eje] - B[k.eje]) < 1e-6) return false;
      const c = cadenaCotas(e, k.eje).map((r) => r.v);
      const i = c.findIndex((v) => Math.abs(v - A[k.eje]) < 1e-6);
      const j = c.findIndex((v) => Math.abs(v - B[k.eje]) < 1e-6);
      const lo = Math.min(i, j), hi = Math.max(i, j);
      return hi - lo === 1 || (lo === 0 && hi === c.length - 1);
    };
    e.bloqueos = bloqueos(e).filter(vale);
  }

  function renombrarNudo(e, id, nombre) {
    const n = nudo(e, id);
    if (!n) return { error: _t('El nudo no existe.') };
    const nom = String(nombre || '').trim().toUpperCase();
    if (!/^[A-Z][0-9]{0,2}$/.test(nom)) return { error: _t('El nombre de un nudo es una letra, seguida si hace falta de una o dos cifras (A, B, C1…).') };
    const otro = nudoPorNombre(e, nom);
    if (otro && otro.id !== id) return { error: _t('El nombre {0} ya lo tiene otro nudo.', nom) };
    n.nombre = nom;
    return { id };
  }

  // Al eliminar un nudo se eliminan también sus barras, su apoyo y sus cargas.
  // Si al nudo llegan solo dos barras, se sustituyen por una barra recta entre sus otros extremos.
  function eliminarNudo(e, id, sinUnir) {
    if (!nudo(e, id)) return { error: _t('El nudo no existe.') };
    if (!sinUnir && barrasDe(e, id).length === 2) return unirBarras(e, id);
    quitarNudo(e, id);
    return { id };
  }

  function barrasDe(e, id) {
    return e.barras.filter((b) => b.a === id || b.b === id);
  }

  // Quita el nudo y las dos barras que llegan a él, y une sus otros extremos con una barra recta
  // (si no existía ya). El apoyo y las cargas del nudo se pierden.
  function unirBarras(e, id) {
    const bs = barrasDe(e, id);
    if (bs.length !== 2) return { error: _t('Solo se pueden unir las barras de un nudo al que llegan dos barras.') };
    const otro = (b) => (b.a === id ? b.b : b.a);
    const p = otro(bs[0]), q = otro(bs[1]);
    // la barra nueva conserva el sentido de la primera (p → q)
    const desde = bs[0].a === id ? q : p, hasta = bs[0].a === id ? p : q;
    quitarNudo(e, id);
    if (p === q) return { id: null };
    const ya = barraEntre(e, p, q);
    if (ya) return { id: ya.id };
    const nid = nuevoId(e, 'b');
    e.barras.push({ id: nid, a: desde, b: hasta });
    return { id: nid };
  }

  function quitarNudo(e, id) {
    e.nudos = e.nudos.filter((n) => n.id !== id);
    e.barras = e.barras.filter((b) => b.a !== id && b.b !== id);
    e.apoyos = e.apoyos.filter((a) => a.nudo !== id);
    e.cargas = e.cargas.filter((c) => c.nudo !== id);
    e.bloqueos = bloqueos(e).filter((k) => k.a !== id && k.b !== id);
  }

  // ---------- Barras ----------

  function barraEntre(e, a, b) {
    return e.barras.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)) || null;
  }

  function anadirBarra(e, a, b) {
    if (!nudo(e, a) || !nudo(e, b)) return { error: _t('La barra debe unir dos nudos existentes.') };
    if (a === b) return { error: _t('Una barra une dos nudos distintos.') };
    const ya = barraEntre(e, a, b);
    if (ya) return { error: _t('Ya existe la barra {0}.', nombreBarra(e, ya)), id: ya.id, existente: true };
    const id = nuevoId(e, 'b');
    e.barras.push({ id, a, b });
    return { id };
  }

  // Al eliminar una barra, sus nudos extremos que se quedan sin barras también se eliminan
  // (con su apoyo y sus cargas), salvo que se pida conservarlos.
  function eliminarBarra(e, id, conservarNudos) {
    const b = barra(e, id);
    if (!b) return { error: _t('La barra no existe.') };
    e.barras = e.barras.filter((x) => x.id !== id);
    if (!conservarNudos) {
      [b.a, b.b].forEach((k) => {
        if (!e.barras.some((x) => x.a === k || x.b === k)) eliminarNudo(e, k);
      });
      // si en un extremo quedan dos barras en línea (sin apoyo, cargas ni candado), pasan a ser una
      [b.a, b.b].forEach((k) => {
        const n = nudo(e, k);
        if (!n || n.bloqueado || e.apoyos.some((a) => a.nudo === k) || e.cargas.some((c) => c.nudo === k)) return;
        const bs = barrasDe(e, k);
        if (bs.length !== 2) return;
        const o = bs.map((x) => nudo(e, x.a === k ? x.b : x.a));
        const u = [o[0].x - n.x, o[0].y - n.y], w = [o[1].x - n.x, o[1].y - n.y];
        const cruz = u[0] * w[1] - u[1] * w[0], dot = u[0] * w[0] + u[1] * w[1];
        if (Math.abs(cruz) < 1e-9 * Math.hypot(...u) * Math.hypot(...w) + 1e-12 && dot < 0) unirBarras(e, k);
      });
    }
    return { id };
  }

  // Desplaza una barra completa (sus dos nudos) un vector (dx, dy).
  function moverBarra(e, id, x0a, y0a, x0b, y0b, dx, dy) {
    const b = barra(e, id);
    if (!b) return { error: _t('La barra no existe.') };
    const A = nudo(e, b.a), B = nudo(e, b.b);
    const xa = Number((x0a + dx).toFixed(6)), ya = Number((y0a + dy).toFixed(6));
    const xb = Number((x0b + dx).toFixed(6)), yb = Number((y0b + dy).toFixed(6));
    if (nudoEn(e, xa, ya, A.id) && nudoEn(e, xa, ya, A.id).id !== B.id) return { error: _t('La barra quedaría sobre otro nudo.') };
    if (nudoEn(e, xb, yb, B.id) && nudoEn(e, xb, yb, B.id).id !== A.id) return { error: _t('La barra quedaría sobre otro nudo.') };
    const bl = motivoBloqueo(e, A, xa, ya) || motivoBloqueo(e, B, xb, yb);
    if (bl) return { error: bl };
    A.x = xa; A.y = ya; B.x = xb; B.y = yb;
    return { id };
  }

  // Desplaza a la vez varios nudos (selección múltiple) la misma cantidad: las barras entre
  // ellos conservan longitud y orientación. ini = { id: { x, y } } con las posiciones de partida.
  function moverNudos(e, ini, dx, dy) {
    const ids = Object.keys(ini);
    const dest = {};
    for (const id of ids) {
      const n = nudo(e, id);
      if (!n) return { error: _t('El nudo no existe.') };
      dest[id] = { x: Number((ini[id].x + dx).toFixed(6)), y: Number((ini[id].y + dy).toFixed(6)) };
    }
    for (const id of ids) {
      const n = nudo(e, id);
      // una cota bloqueada entre dos nudos del grupo no cambia: no lo impide
      const ks = bloqueos(e).filter((k) => !(ini[k.a] && ini[k.b]));
      const bl = motivoBloqueo(Object.assign({}, e, { bloqueos: ks }), n, dest[id].x, dest[id].y);
      if (bl) return { error: bl };
      const otro = e.nudos.find((m) => !ini[m.id] && Math.abs(m.x - dest[id].x) < 1e-9 && Math.abs(m.y - dest[id].y) < 1e-9);
      if (otro) return { error: _t('En ese punto ya está el nudo {0}.', otro.nombre) };
    }
    for (const id of ids) { const n = nudo(e, id); n.x = dest[id].x; n.y = dest[id].y; }
    return { ids };
  }

  // Parte la barra en dos por un nudo situado sobre ella.
  function partirBarra(e, idBarra, idNudo) {
    const b = barra(e, idBarra);
    if (!b || !nudo(e, idNudo) || b.a === idNudo || b.b === idNudo) return { error: _t('No se puede partir la barra.') };
    const fin = b.b;
    b.b = idNudo;
    const igual = (x, p, q) => (x.a === p && x.b === q) || (x.a === q && x.b === p);
    if (e.barras.some((x) => x !== b && igual(x, b.a, idNudo))) e.barras = e.barras.filter((x) => x !== b);
    if (!barraEntre(e, idNudo, fin)) e.barras.push({ id: nuevoId(e, 'b'), a: idNudo, b: fin });
    return { id: idBarra };
  }

  // Nudo k situado en el interior de la barra b (no en sus extremos).
  function nudoSobreBarra(e, n, b) {
    if (b.a === n.id || b.b === n.id) return false;
    const A = nudo(e, b.a), B = nudo(e, b.b);
    const L = G.distancia(A, B);
    if (L < TOL_NUDO) return false;
    const pr = G.proyeccionEnSegmento(n, A, B);
    return pr.d < TOL_NUDO && pr.t * L > TOL_NUDO && (1 - pr.t) * L > TOL_NUDO;
  }

  // En una estructura articulada ninguna barra pasa de forma continua por un nudo:
  // cada barra que contiene un nudo en su interior se parte por él. Se aplica tras
  // cada operación del historial.
  function normalizar(e) {
    let partidas = 0;
    let cruces = 0;
    for (let vuelta = 0; vuelta < 1000; vuelta += 1) {
      let hecho = false;
      // 1. un nudo en el interior de una barra la parte
      for (const b of e.barras) {
        const n = e.nudos.find((k) => nudoSobreBarra(e, k, b));
        if (n) {
          partirBarra(e, b.id, n.id);
          partidas += 1;
          hecho = true;
          break;
        }
      }
      if (hecho) continue;
      // 2. dos barras que se cruzan: aparece un nudo en el punto de cruce
      const c = primerCruce(e);
      if (c) {
        const r = anadirNudo(e, c.x, c.y, null, true);
        if (r.error) break;
        cruces += 1;
        continue;
      }
      break;
    }
    ordenarNudos(e);
    limpiarBloqueos(e);
    actualizarLocales(e);
    return { partidas, cruces };
  }

  // Primer par de barras que se cruzan en su interior, con el punto de cruce.
  function primerCruce(e) {
    for (let i = 0; i < e.barras.length; i += 1) {
      for (let j = i + 1; j < e.barras.length; j += 1) {
        const p = e.barras[i], q = e.barras[j];
        const A = nudo(e, p.a), B = nudo(e, p.b), C = nudo(e, q.a), D = nudo(e, q.b);
        if (!G.cruceInterior(A, B, C, D)) continue;
        const rx = B.x - A.x, ry = B.y - A.y, sx = D.x - C.x, sy = D.y - C.y;
        const den = rx * sy - ry * sx;
        if (Math.abs(den) < 1e-12) continue;
        const t = ((C.x - A.x) * sy - (C.y - A.y) * sx) / den;
        return { x: Number((A.x + t * rx).toFixed(6)), y: Number((A.y + t * ry).toFixed(6)) };
      }
    }
    return null;
  }

  // Une el nudo «quitar» al nudo «conservar»: sus barras, apoyo y cargas pasan a «conservar».
  function fusionarNudos(e, quitar, conservar) {
    if (quitar === conservar || !nudo(e, quitar) || !nudo(e, conservar)) return { error: _t('No se pueden unir los nudos.') };
    e.barras.forEach((b) => {
      if (b.a === quitar) b.a = conservar;
      if (b.b === quitar) b.b = conservar;
    });
    const vistas = new Set();
    e.barras = e.barras.filter((b) => {
      if (b.a === b.b) return false;
      const k = [b.a, b.b].sort().join('-');
      if (vistas.has(k)) return false;
      vistas.add(k);
      return true;
    });
    const apQ = e.apoyos.find((a) => a.nudo === quitar);
    if (apQ) {
      if (e.apoyos.some((a) => a.nudo === conservar)) e.apoyos = e.apoyos.filter((a) => a !== apQ);
      else apQ.nudo = conservar;
    }
    e.cargas.forEach((c) => { if (c.nudo === quitar) c.nudo = conservar; });
    if (nudo(e, quitar).bloqueado) nudo(e, conservar).bloqueado = true;
    bloqueos(e).forEach((k) => { if (k.a === quitar) k.a = conservar; if (k.b === quitar) k.b = conservar; });
    e.nudos = e.nudos.filter((n) => n.id !== quitar);
    return { id: conservar };
  }

  // ---------- Apoyos ----------

  function anguloApoyo(v) {
    let a = numero(v);
    if (a === null) return null;
    a = ((a % 360) + 360) % 360;      // 0 ≤ α < 360
    a = Number(a.toFixed(6));
    return a === 360 ? 0 : a;
  }

  // Un nudo tiene como máximo un apoyo: si ya tiene uno, se sustituye (conserva su orientación).
  function ponerApoyo(e, idNudo, tipo, angulo) {
    if (!nudo(e, idNudo)) return { error: _t('El apoyo debe estar en un nudo.') };
    if (tipo !== 'fijo' && tipo !== 'movil') return { error: _t('Los apoyos son fijos o móviles.') };
    const previo = e.apoyos.find((x) => x.nudo === idNudo);
    const a = anguloApoyo(angulo === undefined ? (previo ? previo.angulo : 90) : angulo);
    if (a === null) return { error: _t('El ángulo debe ser un número.') };
    if (previo) {
      previo.tipo = tipo;
      previo.angulo = a;
      return { id: previo.id };
    }
    const id = nuevoId(e, 'a');
    e.apoyos.push({ id, nudo: idNudo, tipo, angulo: a });
    return { id };
  }

  function cambiarApoyo(e, id, cambios) {
    const ap = apoyo(e, id);
    if (!ap) return { error: _t('El apoyo no existe.') };
    if (cambios.nudo !== undefined && cambios.nudo !== ap.nudo) {
      if (!nudo(e, cambios.nudo)) return { error: _t('El apoyo debe estar en un nudo.') };
      const otro = e.apoyos.find((x) => x.nudo === cambios.nudo);
      if (otro) return { error: _t('El nudo {0} ya tiene un apoyo.', nudo(e, cambios.nudo).nombre) };
      ap.nudo = cambios.nudo;
      referirA(e, id, null);
    }
    if (cambios.tipo !== undefined) {
      if (cambios.tipo !== 'fijo' && cambios.tipo !== 'movil') return { error: _t('Los apoyos son fijos o móviles.') };
      ap.tipo = cambios.tipo;
    }
    if (cambios.angulo !== undefined) {
      const a = anguloApoyo(cambios.angulo);
      if (a === null) return { error: _t('El ángulo debe ser un número.') };
      ap.angulo = a;
      if (ap.refBarra) ap.angLocal = G.normalizarAngulo(a - ap.dirRef);
    }
    return { id };
  }

  function eliminarApoyo(e, id) {
    if (!apoyo(e, id)) return { error: _t('El apoyo no existe.') };
    e.apoyos = e.apoyos.filter((a) => a.id !== id);
    return { id };
  }

  // ---------- Ejes locales de cargas y apoyos ----------
  // Una carga o un apoyo pueden referir su ángulo a una barra que llega a su nudo
  // (ejes locales): refBarra es la barra y angLocal el ángulo medido desde la
  // dirección de la barra (del nudo hacia su otro extremo), antihorario.
  // El ángulo global (angulo) se recalcula cuando la barra cambia de dirección.

  // Dirección (grados) de la barra vista desde el nudo; null si la barra no llega al nudo.
  function direccionBarra(e, idBarra, idNudo) {
    const b = barra(e, idBarra);
    if (!b || (b.a !== idNudo && b.b !== idNudo)) return null;
    const N = nudo(e, idNudo), O = nudo(e, b.a === idNudo ? b.b : b.a);
    return Math.atan2(O.y - N.y, O.x - N.x) / G.GRAD;
  }

  function normalAngulo(el, a) {
    return el.id[0] === 'a' ? anguloApoyo(a) : G.normalizarAngulo(a);
  }

  // Pone (idBarra) o quita (null) los ejes locales de una carga o un apoyo, sin girarlo.
  function referirA(e, id, idBarra) {
    const el = id[0] === 'c' ? carga(e, id) : apoyo(e, id);
    if (!el) return { error: _t('Elemento desconocido.') };
    if (!idBarra) {
      delete el.refBarra; delete el.angLocal; delete el.dirRef;
      return { id };
    }
    const dir = direccionBarra(e, idBarra, el.nudo);
    if (dir === null) return { error: _t('Los ejes locales se toman de una barra que llegue al nudo.') };
    el.refBarra = idBarra;
    el.dirRef = dir;
    el.angLocal = G.normalizarAngulo(el.angulo - dir);
    return { id };
  }

  // Ángulo local: el global se obtiene sumando la dirección de la barra.
  function ponerAnguloLocal(e, id, a) {
    const el = id[0] === 'c' ? carga(e, id) : apoyo(e, id);
    const v = numero(a);
    if (!el) return { error: _t('Elemento desconocido.') };
    if (v === null) return { error: _t('El ángulo debe ser un número.') };
    if (!el.refBarra) return { error: _t('Este elemento está en ejes globales.') };
    const dir = direccionBarra(e, el.refBarra, el.nudo);
    el.angLocal = G.normalizarAngulo(v);
    el.angulo = normalAngulo(el, el.angLocal + dir);
    el.dirRef = dir;
    return { id };
  }

  // Tras un cambio de geometría, las cargas y apoyos en ejes locales giran con su barra.
  function actualizarLocales(e) {
    [...e.cargas, ...e.apoyos].forEach((el) => {
      if (!el.refBarra) return;
      let dir = direccionBarra(e, el.refBarra, el.nudo);
      if (dir === null) {
        // la barra se partió o cambió: se busca la barra del nudo con la misma dirección
        const b = e.barras.find((x) => {
          const d = direccionBarra(e, x.id, el.nudo);
          return d !== null && Math.abs(G.normalizarAngulo(d - el.dirRef)) < 1e-4;
        });
        if (!b) { delete el.refBarra; delete el.angLocal; delete el.dirRef; return; }
        el.refBarra = b.id;
        dir = direccionBarra(e, b.id, el.nudo);
      }
      el.dirRef = dir;
      el.angulo = normalAngulo(el, el.angLocal + dir);
    });
  }

  // ---------- Cargas ----------

  // Dirección para una carga nueva en un nudo: la pedida si está libre; si ya hay
  // otra carga con esa dirección, la más próxima que no se superponga.
  function anguloLibre(e, idNudo, angulo, excepto) {
    const usados = e.cargas.filter((c) => c.nudo === idNudo && c.id !== excepto).map((c) => c.angulo);
    const libre = (a) => usados.every((u) => Math.abs(G.normalizarAngulo(a - u)) >= 20);
    if (libre(angulo)) return G.normalizarAngulo(angulo);
    for (let d = 45; d <= 180; d += 45) {
      if (libre(angulo + d)) return G.normalizarAngulo(angulo + d);
      if (libre(angulo - d)) return G.normalizarAngulo(angulo - d);
    }
    for (let d = 15; d < 180; d += 15) if (libre(angulo + d)) return G.normalizarAngulo(angulo + d);
    return G.normalizarAngulo(angulo);
  }

  function anadirCarga(e, idNudo, P, angulo) {
    if (!nudo(e, idNudo)) return { error: _t('Las cargas se aplican en los nudos.') };
    const v = numero(P === undefined ? 10 : P);
    const a = numero(angulo === undefined ? -90 : angulo);
    if (v === null || a === null) return { error: _t('El valor y el ángulo deben ser números.') };
    if (v <= 0) return { error: _t('El valor de la carga debe ser positivo: el sentido lo da el ángulo.') };
    const id = nuevoId(e, 'c');
    e.cargas.push({ id, nudo: idNudo, P: v, angulo: anguloLibre(e, idNudo, a) });
    return { id };
  }

  function cambiarCarga(e, id, cambios) {
    const c = carga(e, id);
    if (!c) return { error: _t('La carga no existe.') };
    if (cambios.nudo !== undefined) {
      if (!nudo(e, cambios.nudo)) return { error: _t('Las cargas se aplican en los nudos.') };
      if (cambios.nudo !== c.nudo) {
        c.nudo = cambios.nudo;
        referirA(e, id, null);
        if (cambios.angulo === undefined) c.angulo = anguloLibre(e, c.nudo, c.angulo, c.id);
      }
    }
    if (cambios.P !== undefined) {
      const v = numero(cambios.P);
      if (v === null) return { error: _t('El valor de la carga debe ser un número.') };
      if (v <= 0) return { error: _t('El valor de la carga debe ser positivo: el sentido lo da el ángulo.') };
      c.P = v;
    }
    if (cambios.angulo !== undefined) {
      const a = numero(cambios.angulo);
      if (a === null) return { error: _t('El ángulo debe ser un número.') };
      c.angulo = G.normalizarAngulo(a);
      if (c.refBarra) c.angLocal = G.normalizarAngulo(c.angulo - c.dirRef);
    }
    return { id };
  }

  function eliminarCarga(e, id) {
    if (!carga(e, id)) return { error: _t('La carga no existe.') };
    e.cargas = e.cargas.filter((c) => c.id !== id);
    return { id };
  }

  // Elimina cualquier elemento por su id (n…, b…, a…, c…).
  function eliminar(e, id) {
    const t = String(id)[0];
    if (t === 'n') return eliminarNudo(e, id);
    if (t === 'b') return eliminarBarra(e, id);
    if (t === 'a') return eliminarApoyo(e, id);
    if (t === 'c') return eliminarCarga(e, id);
    return { error: _t('Elemento desconocido.') };
  }

  // ---------- Avisos geométricos ----------
  // No calculan nada: señalan definiciones que el estudiante puede no pretender.

  function avisos(e) {
    const lista = [];
    const N = (id) => nudo(e, id);
    // barras superpuestas (los cruces ya se resuelven con un nudo al normalizar)
    for (let i = 0; i < e.barras.length; i += 1) {
      for (let j = i + 1; j < e.barras.length; j += 1) {
        const p = e.barras[i];
        const q = e.barras[j];
        const A = N(p.a), B = N(p.b), C = N(q.a), D = N(q.b);
        if (G.solapeColineal(A, B, C, D)) {
          lista.push({ tipo: 'superpuestas', ids: [p.id, q.id],
            texto: _t('Las barras {0} y {1} están superpuestas.', nombreBarra(e, p), nombreBarra(e, q)) });
        }
      }
    }
    // nudos sin barras
    e.nudos.forEach((n) => {
      if (!e.barras.some((b) => b.a === n.id || b.b === n.id)) {
        lista.push({ tipo: 'nudo-aislado', ids: [n.id], texto: _t('El nudo {0} no tiene barras.', n.nombre) });
      }
    });
    return lista;
  }

  // ---------- Encuadre ----------

  function caja(e) {
    if (!e.nudos.length) return null;
    const xs = e.nudos.map((n) => n.x);
    const ys = e.nudos.map((n) => n.y);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }

  // ---------- Ejemplos ----------
  // Formato compacto de la biblioteca:
  //   { nudos: [['A', x, y], …], barras: [['A', 'B'], …],
  //     apoyos: [['A', 'fijo'], ['E', 'movil', 90]], cargas: [['C', P, angulo], …] }
  function desdeEjemplo(ej) {
    const e = estadoVacio();
    const id = {};
    (ej.nudos || []).forEach(([nom, x, y]) => {
      const r = anadirNudo(e, x, y, nom);
      if (r.error) throw new Error(`Ejemplo «${ej.nombre}»: ${r.error}`);
      id[nom] = r.id;
    });
    (ej.barras || []).forEach(([a, b]) => {
      const r = anadirBarra(e, id[a], id[b]);
      if (r.error) throw new Error(`Ejemplo «${ej.nombre}»: ${r.error}`);
    });
    (ej.apoyos || []).forEach(([n, tipo, ang]) => {
      const r = ponerApoyo(e, id[n], tipo, ang);
      if (r.error) throw new Error(`Ejemplo «${ej.nombre}»: ${r.error}`);
    });
    (ej.cargas || []).forEach(([n, P, ang]) => {
      const r = anadirCarga(e, id[n], P, ang);
      if (r.error) throw new Error(`Ejemplo «${ej.nombre}»: ${r.error}`);
    });
    normalizar(e);
    return e;
  }

  // ---------- Documento con historial (deshacer y rehacer) ----------

  // Une el nudo «llega» al nudo «queda» (que conserva su posición): barras, cargas y apoyo
  // pasan a «queda»; las barras de longitud nula y las repetidas desaparecen. No se une si
  // el cambio alteraría el significado de la estructura: dos apoyos, o una cota bloqueada
  // del nudo que llega que cambiaría. Devuelve { id, aviso } o { error }.
  function unirNudos(e, llega, queda) {
    const L = nudo(e, llega), Q = nudo(e, queda);
    if (!L || !Q || llega === queda) return { error: _t('No se pueden unir los nudos.') };
    const apL = e.apoyos.find((a) => a.nudo === llega), apQ = e.apoyos.find((a) => a.nudo === queda);
    if (apL && apQ) {
      return { error: _t('El nudo {0} queda a menos de {1} m del nudo {2} y los dos tienen apoyo: no se unen. Quita uno de los apoyos o separa los nudos al menos {3} m.', L.nombre, fmt(DIST_MIN), Q.nombre, fmt(DIST_MIN)) };
    }
    const cota = bloqueos(e).find((k) => (k.a === llega || k.b === llega) && Math.abs(L[k.eje] - Q[k.eje]) > 1e-6);
    if (cota) {
      return { error: _t('El nudo {0} queda a menos de {1} m del nudo {2}, pero tiene una cota bloqueada que cambiaría al unirlos: no se unen. Quita el candado de la cota o separa los nudos al menos {3} m.', L.nombre, fmt(DIST_MIN), Q.nombre, fmt(DIST_MIN)) };
    }
    const nl = L.nombre, nq = Q.nombre;
    fusionarNudos(e, llega, queda);
    return { id: queda, aviso: avisoUnion(nl, nq), llega: nl };
  }

  function avisoUnion(nl, nq) {
    return _t('El nudo {0} quedaba a menos de {1} m del nudo {2}: se han unido en {3}, que conserva su posición, y recibe las barras y las cargas de {4}.', nl, fmt(DIST_MIN), nq, nq, nl);
  }

  // Ningún par de nudos puede quedar a menos de DIST_MIN. Si un solo nudo se ha movido
  // hasta menos de esa distancia de otros que ya existían, se une al más próximo (si el
  // resultado cumple todas las condiciones). En cualquier otro caso (cruces, cotas que mueven
  // varios nudos, barras desplazadas…) la operación no se admite y no se cambia la geometría.
  // Devuelve { aviso } o { error }.
  function revisarDistancias(antes, e) {
    const clave = (p) => (p.a < p.b ? p.a + '|' + p.b : p.b + '|' + p.a);
    const previos = new Set(nudosDemasiadoCerca(antes).map(clave));
    const nuevos = () => nudosDemasiadoCerca(e).filter((p) => !previos.has(clave(p)));
    const pares = nuevos();
    if (!pares.length) return {};
    const pos = new Map(antes.nudos.map((n) => [n.id, n]));
    const movidos = e.nudos.filter((n) => pos.has(n.id) && (pos.get(n.id).x !== n.x || pos.get(n.id).y !== n.y)).map((n) => n.id);
    const nom = (id) => (pos.has(id) ? 'el nudo ' + nudo(antes, id).nombre : _t('un nudo nuevo (cruce de barras)'));
    const m = movidos.length === 1 ? movidos[0] : null;
    const suyos = m ? pares.filter((p) => p.a === m || p.b === m).sort((x, y) => x.d - y.d) : [];
    if (!m || suyos.length !== pares.length) {
      const p = pares.sort((x, y) => x.d - y.d)[0];
      return { error: _t('No se puede: {0} y {1} quedarían a {2} m. La distancia mínima entre nudos es {3} m.', nom(p.a), nom(p.b), fmt(p.d), fmt(DIST_MIN)) };
    }
    const queda = suyos[0].a === m ? suyos[0].b : suyos[0].a;     // el más próximo
    if (!pos.has(queda)) return { error: _t('No se puede: {0} quedaría a {1} m de un nudo nuevo (cruce de barras). La distancia mínima entre nudos es {2} m.', nom(m), fmt(suyos[0].d), fmt(DIST_MIN)) };
    const r = unirNudos(e, m, queda);
    if (r.error) return r;
    normalizar(e);
    const resto = nuevos();
    if (resto.length) {
      const p = resto[0];
      return { error: _t('No se puede: al unir los nudos, {0} y {1} quedarían a {2} m. La distancia mínima entre nudos es {3} m.', nom(p.a), nom(p.b), fmt(p.d), fmt(DIST_MIN)) };
    }
    return { aviso: avisoUnion(r.llega, nudo(e, queda).nombre) };
  }

  class Documento {
    constructor(estado) {
      this.estado = estado || estadoVacio();
      this.atras = [];
      this.adelante = [];
      this.marca = null;
    }

    // Aplica una operación como un único paso del historial.
    // Si la operación da error o no cambia nada, no se guarda.
    aplicar(op) {
      const antes = JSON.stringify(this.estado);
      const copia = JSON.parse(antes);
      const r = op(copia) || {};
      if (r.error) return r;
      normalizar(copia);
      const dist = revisarDistancias(JSON.parse(antes), copia);
      if (dist.error) return dist;
      if (dist.aviso) { r.aviso = dist.aviso; this.mensaje = dist.aviso; }
      if (JSON.stringify(copia) === antes) return r;
      this.guardarPaso(antes);
      this.estado = copia;
      return r;
    }

    // Cambios continuos (arrastrar, escribir): marcar al empezar, aplicar sin historial
    // mientras dura y confirmar al terminar, que guarda un solo paso.
    marcar() {
      if (this.marca === null) this.marca = JSON.stringify(this.estado);
    }

    aplicarSinHistoria(op) {
      const r = op(this.estado) || {};
      actualizarLocales(this.estado);
      return r;
    }

    // Tras confirmar, this.mensaje tiene el aviso (nudos unidos) o el motivo del rechazo.
    confirmar() {
      this.mensaje = null;
      if (this.marca === null) return false;
      const antes = this.marca;
      this.marca = null;
      normalizar(this.estado);
      const dist = revisarDistancias(JSON.parse(antes), this.estado);
      if (dist.error) {
        this.estado = JSON.parse(antes);
        this.mensaje = dist.error;
        return true;   // el estado vuelve al anterior: hay que redibujar
      }
      this.mensaje = dist.aviso || null;
      if (JSON.stringify(this.estado) === antes) return false;
      this.guardarPaso(antes);
      return true;
    }

    cancelar() {
      if (this.marca === null) return;
      this.estado = JSON.parse(this.marca);
      this.marca = null;
    }

    guardarPaso(antes) {
      this.atras.push(antes);
      if (this.atras.length > MAX_HISTORIA) this.atras.shift();
      this.adelante.length = 0;
    }

    // Sustituye toda la estructura (cargar un ejemplo, vaciar) como un paso deshacible.
    reemplazar(estado) {
      return this.aplicar((e) => {
        Object.keys(e).forEach((k) => delete e[k]);
        Object.assign(e, JSON.parse(JSON.stringify(estado)));
      });
    }

    puedeDeshacer() { return this.atras.length > 0; }
    puedeRehacer() { return this.adelante.length > 0; }

    deshacer() {
      this.confirmar();
      if (!this.atras.length) return false;
      this.adelante.push(JSON.stringify(this.estado));
      this.estado = JSON.parse(this.atras.pop());
      return true;
    }

    rehacer() {
      this.confirmar();
      if (!this.adelante.length) return false;
      this.atras.push(JSON.stringify(this.estado));
      this.estado = JSON.parse(this.adelante.pop());
      return true;
    }
  }

  const Modelo = {
    TOL_NUDO,
    DIST_MIN,
    nudoProximo,
    nudosDemasiadoCerca,
    revisarDistancias,
    unirNudos,
    avisoUnion,
    estadoVacio,
    nudo,
    nudoPorNombre,
    barra,
    apoyo,
    carga,
    numero,
    nombreLibre,
    nombreBarra,
    nombreCarga,
    longitudBarra,
    componentes,
    recuento,
    nudoEn,
    anadirNudo,
    moverNudo,
    renombrarNudo,
    eliminarNudo,
    unirBarras,
    barrasDe,
    ordenarNudos,
    ejesBloqueados,
    alternarBloqueoNudo,
    cadenaCotas,
    candadoCota,
    alternarCandadoCota,
    cambiarCota,
    alinearNudo,
    moverNudos,
    anguloLibre,
    direccionBarra,
    referirA,
    ponerAnguloLocal,
    actualizarLocales,
    barraEntre,
    anadirBarra,
    eliminarBarra,
    moverBarra,
    partirBarra,
    normalizar,
    fusionarNudos,
    ponerApoyo,
    cambiarApoyo,
    eliminarApoyo,
    anadirCarga,
    cambiarCarga,
    eliminarCarga,
    eliminar,
    avisos,
    caja,
    desdeEjemplo,
    Documento
  };

  raiz.EA = raiz.EA || {};
  raiz.EA.Modelo = Modelo;
  if (typeof module !== 'undefined') module.exports = Modelo;
})(typeof window !== 'undefined' ? window : globalThis);
