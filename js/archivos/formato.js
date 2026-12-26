/* =====================================================================
   Estructuras articuladas planas · Archivos: formato, validación, SVG
   Sin DOM salvo extraerSVG (lee un SVG de otro programa con DOMParser).

   Estructura actual · JSON
     { app: 'estructuras-articuladas', v: 1, tipo: 'estructura', name, unidades,
       estructura: { nudos, barras, apoyos, cargas, bloqueos, siguiente },
       ejercicio: { ejemplo, metodo, corte, parte, ordenNudos, nudoInicial, ocultar } }
     · estructura: el estado del editor tal cual (js/editor/modelo.js), con sus
       identificadores, candados de nudos (bloqueado), cotas bloqueadas (bloqueos) y
       ejes locales de apoyos y cargas (refBarra, angLocal, dirRef).
     · ejercicio: ejemplo o examen de origen (su nombre en castellano, que no
       depende del idioma), método, corte (ids de las barras), parte (id de un nudo
       de la parte elegida), orden de los nudos (ids) y «Ocultar resultados».
     · Los números se guardan con toda su precisión y sin formato de idioma.
   Todas mis estructuras · JSON (copia de seguridad, como en la aplicación de inercias)
     { app, v, estructuras: [{ name, date, estructura, ejercicio }] }
   Mis estructuras (este navegador): localStorage['articuladas.estructuras.v1'], la
   misma lista que la copia de seguridad.
   Estructura actual · SVG: dibujo a escala 1:100 (1 m del modelo = 10 mm del dibujo),
   en mm, con capas de Inkscape y el JSON completo en <metadata>.
   ===================================================================== */
(function (raiz) {
  'use strict';
  const _t = (s, ...a) => (raiz.EA && raiz.EA.I18n ? raiz.EA.I18n.t(s, ...a) : (a.length ? String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : s));
  const M = (raiz.EA && raiz.EA.Modelo) || require('../editor/modelo.js');
  const S = (raiz.EA && raiz.EA.Svg) || require('../graficos/svg.js');

  const APP = 'estructuras-articuladas';
  const V = 1;
  const CLAVE = 'articuladas.estructuras.v1';
  const MAX_NUDOS = 400;
  const MAX_NOMBRE = 60;
  const ESCALA = 100;                 // SVG a escala 1:100
  const MM_POR_M = 1000 / ESCALA;     // 1 m del modelo = 10 mm del dibujo
  const UNIDADES = {
    longitud: 'm', fuerza: 'kN', angulo: 'grados',
    ejes: 'x hacia la derecha, y hacia arriba; ángulos antihorarios desde el eje x',
    apoyos: 'angulo: dirección del suelo al nudo (90 = apoyo debajo del nudo); en el móvil, dirección de la reacción',
    cargas: 'P > 0; angulo: dirección de la fuerza (−90 = vertical hacia abajo)'
  };

  const finito = (v) => typeof v === 'number' && Number.isFinite(v);
  const cadena = (v) => typeof v === 'string' && v.length > 0 && v.length <= 40;

  // ---------------------------------------------------------------------
  // Validación de una estructura leída de un archivo: devuelve { estado } (una copia
  // limpia, solo con los campos conocidos) o { error } (y no se toca nada).
  function limpiarEstado(o) {
    const mal = (t) => ({ error: t });
    if (!o || typeof o !== 'object') return mal(_t('Falta la estructura.'));
    const L = ['nudos', 'barras', 'apoyos', 'cargas'];
    for (const k of L) if (!Array.isArray(o[k])) return mal(_t('Falta la lista de {0}.', k));
    if (!o.nudos.length) return mal(_t('La estructura no tiene nudos.'));
    if (o.nudos.length > MAX_NUDOS) return mal(_t('La estructura tiene demasiados nudos ({0}; el máximo es {1}).', o.nudos.length, MAX_NUDOS));
    const e = M.estadoVacio();
    const ids = new Set();
    const nuevo = (id) => { if (!cadena(id) || ids.has(id)) return false; ids.add(id); return true; };
    for (const n of o.nudos) {
      if (!n || !nuevo(n.id) || !finito(n.x) || !finito(n.y) || Math.abs(n.x) > 1e5 || Math.abs(n.y) > 1e5) return mal(_t('Hay un nudo con datos no válidos.'));
      const q = { id: n.id, nombre: cadena(n.nombre) ? String(n.nombre).slice(0, 6) : '?', x: n.x, y: n.y };
      if (n.bloqueado === true) q.bloqueado = true;
      e.nudos.push(q);
    }
    const esNudo = (id) => e.nudos.some((n) => n.id === id);
    for (const b of o.barras) {
      if (!b || !nuevo(b.id) || !esNudo(b.a) || !esNudo(b.b) || b.a === b.b) return mal(_t('Hay una barra con datos no válidos.'));
      e.barras.push({ id: b.id, a: b.a, b: b.b });
    }
    const esBarra = (id) => e.barras.some((b) => b.id === id);
    const locales = (src, q) => {
      if (src.refBarra === undefined) return true;
      if (!esBarra(src.refBarra) || !finito(src.angLocal) || !finito(src.dirRef)) return false;
      q.refBarra = src.refBarra; q.angLocal = src.angLocal; q.dirRef = src.dirRef;
      return true;
    };
    const conApoyo = new Set();
    for (const a of o.apoyos) {
      if (!a || !nuevo(a.id) || !esNudo(a.nudo) || (a.tipo !== 'fijo' && a.tipo !== 'movil') || !finito(a.angulo) || conApoyo.has(a.nudo)) return mal(_t('Hay un apoyo con datos no válidos.'));
      conApoyo.add(a.nudo);
      const q = { id: a.id, nudo: a.nudo, tipo: a.tipo, angulo: a.angulo };
      if (!locales(a, q)) return mal(_t('Hay un apoyo con datos no válidos.'));
      e.apoyos.push(q);
    }
    for (const c of o.cargas) {
      if (!c || !nuevo(c.id) || !esNudo(c.nudo) || !finito(c.P) || !(c.P > 0) || c.P > 1e7 || !finito(c.angulo)) return mal(_t('Hay una carga con datos no válidos.'));
      const q = { id: c.id, nudo: c.nudo, P: c.P, angulo: c.angulo };
      if (!locales(c, q)) return mal(_t('Hay una carga con datos no válidos.'));
      e.cargas.push(q);
    }
    if (o.bloqueos !== undefined) {
      if (!Array.isArray(o.bloqueos)) return mal(_t('Las cotas bloqueadas no son válidas.'));
      for (const k of o.bloqueos) {
        if (!k || (k.eje !== 'x' && k.eje !== 'y') || !esNudo(k.a) || !esNudo(k.b)) return mal(_t('Las cotas bloqueadas no son válidas.'));
        e.bloqueos.push({ eje: k.eje, a: k.a, b: k.b });
      }
    }
    // siguiente identificador libre: mayor que todos los números usados
    const usados = [...ids].map((id) => Number(String(id).replace(/^\D+/, ''))).filter(Number.isFinite);
    e.siguiente = Math.max(Number.isInteger(o.siguiente) ? o.siguiente : 1, (usados.length ? Math.max(...usados) : 0) + 1);
    // las reglas del editor: cruces con nudo, nudos en el interior de una barra, letras por posición
    M.normalizar(e);
    const cerca = M.nudosDemasiadoCerca(e);
    if (cerca.length) {
      const A = M.nudo(e, cerca[0].a), B = M.nudo(e, cerca[0].b);
      return mal(_t('Los nudos {0} y {1} están a menos de {2} m.', A.nombre, B.nombre, S.num(M.DIST_MIN)));
    }
    return { estado: e };
  }

  // Datos del ejercicio, comprobados contra la estructura (lo que no encaja se descarta).
  function limpiarEjercicio(x, e) {
    const r = { ejemplo: null, metodo: 'nudos', corte: [], parte: null, ordenNudos: [], nudoInicial: null, ocultar: false };
    if (!x || typeof x !== 'object') return r;
    if (typeof x.ejemplo === 'string' && x.ejemplo.length <= 80) r.ejemplo = x.ejemplo;
    if (['nudos', 'secciones', 'ambos'].includes(x.metodo)) r.metodo = x.metodo;
    const esN = (id) => !!M.nudo(e, id), esB = (id) => !!M.barra(e, id);
    if (Array.isArray(x.corte) && x.corte.length <= 3 && x.corte.every(esB) && new Set(x.corte).size === x.corte.length) r.corte = x.corte.slice();
    if (esN(x.parte) && r.corte.length) r.parte = x.parte;
    if (Array.isArray(x.ordenNudos) && x.ordenNudos.every(esN) && new Set(x.ordenNudos).size === x.ordenNudos.length) r.ordenNudos = x.ordenNudos.slice();
    if (esN(x.nudoInicial)) r.nudoInicial = x.nudoInicial;
    r.ocultar = x.ocultar === true;
    return r;
  }

  // Solo los campos del estado (sin nada añadido por el editor).
  function copiaEstado(e) {
    return JSON.parse(JSON.stringify({ nudos: e.nudos, barras: e.barras, apoyos: e.apoyos, cargas: e.cargas, bloqueos: e.bloqueos || [], siguiente: e.siguiente }));
  }

  function paquete(e, ejercicio, nombre) {
    return { app: APP, v: V, tipo: 'estructura', name: String(nombre || '').slice(0, MAX_NOMBRE), unidades: UNIDADES, estructura: copiaEstado(e), ejercicio: ejercicio || null };
  }
  const textoEstructura = (e, ej, nombre) => JSON.stringify(paquete(e, ej, nombre), null, 1);
  const textoCopia = (lista) => JSON.stringify({ app: APP, v: V, tipo: 'copia', unidades: UNIDADES, estructuras: lista }, null, 1);

  // Comprueba la cabecera de un objeto leído: { ok } o { error }.
  function cabecera(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return { error: _t('No se ha podido leer el archivo: debe ser un archivo exportado desde esta página.') };
    if (o.app === 'ejes-principales-inercia') return { error: _t('Es un archivo de la aplicación de momentos de inercia: describe una sección plana (piezas y huecos), no una estructura articulada de nudos y barras, y no se puede abrir aquí.') };
    if (o.app !== APP) return { error: _t('No se ha podido leer el archivo: debe ser un archivo exportado desde esta página.') };
    if (!Number.isInteger(o.v) || o.v < 1) return { error: _t('El archivo no indica una versión de formato válida.') };
    if (o.v > V) return { error: _t('El archivo es de una versión más moderna de la aplicación (formato {0}; esta versión lee hasta el {1}). Actualiza la página.', o.v, V) };
    return { ok: true };
  }

  // Lee el texto de un archivo JSON: { tipo: 'estructura', nombre, estado, ejercicio },
  // { tipo: 'copia', lista, malas } o { error }.
  function leerJSON(texto) {
    let o;
    try { o = JSON.parse(texto); } catch (_) { return { error: _t('No se ha podido leer el archivo: debe ser un archivo exportado desde esta página.') }; }
    const c = cabecera(o);
    if (c.error) return c;
    if (Array.isArray(o.estructuras)) {
      const lista = [];
      let malas = 0;
      o.estructuras.forEach((it) => {
        const r = it && typeof it.name === 'string' && it.name.trim() ? limpiarEstado(it.estructura) : { error: 1 };
        if (r.error) { malas += 1; return; }
        lista.push({ name: it.name.trim().slice(0, MAX_NOMBRE), date: String(it.date || '').slice(0, 30), estructura: copiaEstado(r.estado), ejercicio: limpiarEjercicio(it.ejercicio, r.estado) });
      });
      if (!lista.length && malas) return { error: _t('La copia de seguridad no contiene ninguna estructura válida.') };
      return { tipo: 'copia', lista, malas };
    }
    if (!o.estructura) return { error: _t('Falta la estructura.') };
    const r = limpiarEstado(o.estructura);
    if (r.error) return { error: r.error };
    return { tipo: 'estructura', nombre: typeof o.name === 'string' ? o.name.trim().slice(0, MAX_NOMBRE) : '', estado: r.estado, ejercicio: limpiarEjercicio(o.ejercicio, r.estado) };
  }

  // Restaurar una copia de seguridad (como en la aplicación de inercias): lo idéntico a algo
  // guardado se salta; un nombre repetido con otra estructura se guarda como «nombre (2)»;
  // nunca se sobrescribe nada.
  function fusionar(actual, entrantes) {
    const lista = actual.slice();
    let nuevas = 0, iguales = 0, renombradas = 0;
    const clave = (it) => JSON.stringify(it.estructura);
    entrantes.forEach((it) => {
      // Igual si ya hay una con la misma estructura y el mismo nombre (o «nombre (k)», renombrada
      // en una importación anterior de la misma copia).
      const esMismoNombre = (n) => n === it.name || (n.startsWith(it.name.slice(0, MAX_NOMBRE - 6) + ' (') && /\(\d+\)$/.test(n));
      if (lista.some((z) => esMismoNombre(z.name) && clave(z) === clave(it))) { iguales += 1; return; }
      let nm = it.name.slice(0, MAX_NOMBRE), k = 2;
      while (lista.some((z) => z.name === nm)) nm = it.name.slice(0, MAX_NOMBRE - 6) + ' (' + (k++) + ')';
      if (nm !== it.name) renombradas += 1;
      lista.push({ ...it, name: nm });
      nuevas += 1;
    });
    return { lista, nuevas, iguales, renombradas };
  }

  // Lista guardada en el navegador, comprobada al leerla (lo que no se entiende se ignora).
  function leerGuardadas(texto) {
    let a;
    try { a = JSON.parse(texto || '[]'); } catch (_) { return []; }
    if (!Array.isArray(a)) return [];
    return a.filter((it) => it && typeof it.name === 'string' && it.estructura && !limpiarEstado(it.estructura).error);
  }

  // ---------------------------------------------------------------------
  // SVG de la estructura actual, a escala 1:100 y en mm. Capas (grupos de Inkscape):
  // barras, nudos, apoyos, cargas, cotas y rótulos. El modelo completo va en <metadata>.
  const f4 = (v) => String(Math.round(v * 1e4) / 1e4);
  const xesc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // opciones: { sinMetadatos, resultados } (resultados de EA.Calculo.calcular: esquema final con
  // las barras en su color y el valor de su axil; solo para el PDF).
  function svgEstructura(e, ejercicio, nombre, opciones) {
    const op = opciones || {};
    const k = M.caja(e) || { x0: 0, x1: 1, y0: 0, y1: 1 };
    const mg = 25;   // margen (mm) para apoyos, cargas y cotas
    const W = (k.x1 - k.x0) * MM_POR_M + 2 * mg, H = (k.y1 - k.y0) * MM_POR_M + 2 * mg;
    const X = (x) => (x - k.x0) * MM_POR_M + mg, Y = (y) => (k.y1 - y) * MM_POR_M + mg;
    const P = (n) => [X(n.x), Y(n.y)];
    const ln = (a, b, extra) => `<line x1="${f4(a[0])}" y1="${f4(a[1])}" x2="${f4(b[0])}" y2="${f4(b[1])}"${extra || ''}/>`;
    const tx = (x, y, t, extra) => `<text x="${f4(x)}" y="${f4(y)}"${extra || ''}>${xesc(t)}</text>`;
    const COL = { traccion: '#0f8063', compresion: '#d14a24', nulo: '#5b626b' };
    const porId = op.resultados ? new Map(op.resultados.barras.map((x) => [x.id, x])) : null;
    const valores = [];
    const barras = e.barras.map((b) => {
      const A = M.nudo(e, b.a), B = M.nudo(e, b.b), x = porId && porId.get(b.id);
      if (!x) return ln(P(A), P(B), ` id="barra-${xesc(M.nombreBarra(e, b))}"`);
      const pa = P(A), pb = P(B), mx = (pa[0] + pb[0]) / 2, my = (pa[1] + pb[1]) / 2;
      let ang = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]) * 180 / Math.PI;
      if (ang > 90) ang -= 180; else if (ang < -90) ang += 180;
      const R = raiz.EA && raiz.EA.Resultados;
      const v = R ? R.fmtN(x.N, x.estado) : S.num(x.N);
      valores.push(`<text x="${f4(mx)}" y="${f4(my - 1.1)}" text-anchor="middle" fill="${COL[x.estado]}" font-weight="700" transform="rotate(${f4(ang)} ${f4(mx)} ${f4(my)})">${xesc(v)}</text>`);
      return ln(pa, pb, ` id="barra-${xesc(M.nombreBarra(e, b))}" stroke="${COL[x.estado]}" stroke-width="0.9"${x.estado === 'nulo' ? ' stroke-dasharray="2.4 1.6"' : ''}`);
    });
    const nudos = e.nudos.map((n) => `<circle id="nudo-${xesc(n.nombre)}" cx="${f4(X(n.x))}" cy="${f4(Y(n.y))}" r="0.7"/>`);
    // apoyos: los símbolos de la aplicación (en px) reducidos a mm
    const apoyos = e.apoyos.map((a) => {
      const n = M.nudo(e, a.nudo), [x, y] = P(n);
      const s = (a.tipo === 'fijo' ? S.apoyoFijo : S.apoyoMovil)(x, y, a.angulo, 0.16).replace(/ class="[^"]*"/g, '');
      return `<g id="apoyo-${xesc(n.nombre)}" data-tipo="${a.tipo}" data-angulo="${f4(a.angulo)}">${s}</g>`;
    });
    // cargas: flecha de 12 mm que llega al nudo, con su valor
    const cargas = [], rotulos = [];
    e.cargas.forEach((c) => {
      const n = M.nudo(e, c.nudo), [x, y] = P(n), a = c.angulo * Math.PI / 180;
      const ux = Math.cos(a), uy = -Math.sin(a), L = 12, h = 2.6;
      const x0 = x - ux * (L + 1.2), y0 = y - uy * (L + 1.2), x2 = x - ux * 1.2, y2 = y - uy * 1.2;
      const ang = Math.atan2(uy, ux);
      const p1 = [x2 - h * Math.cos(ang - 0.38), y2 - h * Math.sin(ang - 0.38)], p2 = [x2 - h * Math.cos(ang + 0.38), y2 - h * Math.sin(ang + 0.38)];
      const nom = M.nombreCarga(e, c);
      cargas.push(`<g id="carga-${xesc(nom)}" data-P="${f4(c.P)}" data-angulo="${f4(c.angulo)}">${ln([x0, y0], [x2 - ux * h * 0.7, y2 - uy * h * 0.7])}<path d="M${f4(x2)} ${f4(y2)}L${f4(p1[0])} ${f4(p1[1])}L${f4(p2[0])} ${f4(p2[1])}Z" fill="#0b7285" stroke="none"/></g>`);
      rotulos.push(tx(x0 - ux * 1.5, y0 - uy * 1.5 + 1.2, `${S.subindice(nom)} = ${S.numCorto(c.P)} kN`, ' text-anchor="middle" fill="#0b7285"'));
    });
    e.nudos.forEach((n) => rotulos.push(tx(X(n.x) + 1.6, Y(n.y) - 1.6, n.nombre, ' font-weight="700"')));
    // cotas: cadena horizontal debajo y vertical a la izquierda
    const cotas = [];
    const cx = M.cadenaCotas(e, 'x'), cy = M.cadenaCotas(e, 'y');
    const yc = Y(k.y0) + 16, xc = X(k.x0) - 16;
    if (cx.length > 1) {
      cotas.push(ln([X(cx[0].v), yc], [X(cx[cx.length - 1].v), yc]));
      cx.forEach((c, i) => {
        cotas.push(ln([X(c.v), yc - 1.5], [X(c.v), yc + 1.5]));
        if (i) cotas.push(tx((X(c.v) + X(cx[i - 1].v)) / 2, yc - 1.4, S.num(c.v - cx[i - 1].v), ' text-anchor="middle" stroke="none"'));
      });
    }
    if (cy.length > 1) {
      cotas.push(ln([xc, Y(cy[0].v)], [xc, Y(cy[cy.length - 1].v)]));
      cy.forEach((c, i) => {
        cotas.push(ln([xc - 1.5, Y(c.v)], [xc + 1.5, Y(c.v)]));
        if (i) { const ym = (Y(c.v) + Y(cy[i - 1].v)) / 2; cotas.push(tx(xc - 1.4, ym, S.num(c.v - cy[i - 1].v), ` text-anchor="middle" stroke="none" transform="rotate(-90 ${f4(xc - 1.4)} ${f4(ym)})"`)); }
      });
    }
    const capa = (id, nombreCapa, attrs, cuerpo) => `<g id="${id}" inkscape:groupmode="layer" inkscape:label="${xesc(nombreCapa)}" ${attrs}>\n${cuerpo.join('\n')}\n</g>\n`;
    const datos = JSON.stringify(paquete(e, ejercicio, nombre));
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${f4(W)}mm" height="${f4(H)}mm" viewBox="0 0 ${f4(W)} ${f4(H)}" data-escala="1:${ESCALA}" data-mm-por-m="${MM_POR_M}">\n` +
      `<title>${xesc(nombre || _t('Estructura'))}</title>\n` +
      `<desc>${xesc(_t('Escala 1:{0}: 1 m del modelo = {1} mm del dibujo. Origen del modelo: x = {2} m, y = {3} m en la esquina inferior izquierda de la estructura. Cotas en m; cargas en kN.', ESCALA, MM_POR_M, S.numCorto(k.x0), S.numCorto(k.y0)))}</desc>\n` +
      (op.sinMetadatos ? '' : `<metadata id="estructuras-articuladas">${xesc(datos)}</metadata>\n`) +
      capa('barras', _t('BARRAS'), 'fill="none" stroke="#1d3f73" stroke-width="0.7" stroke-linecap="round"', barras) +
      capa('nudos', _t('NUDOS'), 'fill="#ffffff" stroke="#1d3f73" stroke-width="0.35"', nudos) +
      capa('apoyos', _t('APOYOS'), 'fill="none" stroke="#16191d" stroke-width="0.3"', apoyos) +
      capa('cargas', _t('CARGAS'), 'fill="none" stroke="#0b7285" stroke-width="0.4"', cargas) +
      capa('cotas', _t('COTAS'), 'fill="#5b626b" stroke="#5b626b" stroke-width="0.18" font-family="DejaVu Sans, Arial, sans-serif" font-size="2.6"', cotas) +
      capa('rotulos', _t('RÓTULOS'), 'fill="#16191d" stroke="none" font-family="DejaVu Sans, Arial, sans-serif" font-size="3"', rotulos) +
      (valores.length ? capa('axiles', _t('AXILES'), 'stroke="none" font-family="DejaVu Sans, Arial, sans-serif" font-size="2.5"', valores) : '') +
      '</svg>\n';
  }

  // El JSON guardado en un SVG exportado desde esta página (o null).
  function metadatosSVG(texto) {
    const m = /<metadata[^>]*id="estructuras-articuladas"[^>]*>([\s\S]*?)<\/metadata>/.exec(texto);
    if (!m) return null;
    const s = m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    return s.trim();
  }

  // ---------------------------------------------------------------------
  // SVG de otros programas. extraerSVG (con DOMParser) obtiene los trazos rectos del dibujo
  // en mm; interpretar los convierte en nudos y barras a una escala dada. Solo se toman como
  // barras los trazos rectos sin relleno, continuos y sin puntas de flecha: los textos, las
  // flechas, los trazos discontinuos (ejes, cotas), las figuras rellenas (puntas, símbolos),
  // las curvas y las imágenes se ignoran, y nunca se inventan apoyos ni cargas.
  const CAPAS_NO = /cota|dimen|carga|load|apoyo|support|r[oó]tulo|label|texto|text|eje|axis|guia|guide|rejilla|grid/i;
  function extraerSVG(texto, Parser) {
    const doc = new Parser().parseFromString(texto, 'image/svg+xml');
    const root = doc.documentElement;
    if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) return { error: _t('El archivo SVG no es válido.') };
    const notas = [];
    const um = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6, m: 1000, px: 25.4 / 96 };
    let sc = 25.4 / 96, conUnidades = false;
    const vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    const wa = (root.getAttribute('width') || '').trim().match(/^([\d.eE+-]+)\s*([a-z%]*)$/i);
    if (wa && wa[2] && um[wa[2].toLowerCase()] && wa[2] !== '%') {
      const w = parseFloat(wa[1]) * um[wa[2].toLowerCase()];
      sc = vb.length === 4 && vb[2] > 0 ? w / vb[2] : um[wa[2].toLowerCase()];
      conUnidades = wa[2].toLowerCase() !== 'px';
    }
    if (!conUnidades) notas.push(_t('el SVG no indica unidades físicas: se han supuesto 96 unidades por pulgada'));
    // estilos de <style> sencillos: .clase { … }
    const reglas = {};
    [...root.getElementsByTagName('style')].forEach((st) => {
      const css = st.textContent.replace(/\/\*[\s\S]*?\*\//g, '');
      css.replace(/([^{}]+)\{([^}]*)\}/g, (m, sel, dec) => {
        sel.split(',').map((x) => x.trim()).forEach((s0) => { const mm = /^\.([\w-]+)$/.exec(s0); if (mm) reglas[mm[1]] = (reglas[mm[1]] || '') + ';' + dec; });
        return m;
      });
    });
    const estilo = (el) => {
      const r = {};
      const add = (txt) => String(txt || '').split(';').forEach((d) => { const i = d.indexOf(':'); if (i > 0) r[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim(); });
      (el.getAttribute('class') || '').split(/\s+/).forEach((c) => { if (reglas[c]) add(reglas[c]); });
      ['fill', 'stroke', 'stroke-dasharray', 'marker-start', 'marker-end', 'marker-mid', 'display', 'visibility', 'opacity'].forEach((a) => { if (el.hasAttribute(a)) r[a] = el.getAttribute(a); });
      add(el.getAttribute('style'));
      return r;
    };
    const RAD = Math.PI / 180;
    const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
    const trans = (t) => {
      let Mx = [1, 0, 0, 1, 0, 0];
      const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
      let m;
      while ((m = re.exec(t || ''))) {
        const a = m[2].trim().split(/[\s,]+/).map(Number);
        let T;
        if (m[1] === 'matrix') T = a.slice(0, 6);
        else if (m[1] === 'translate') T = [1, 0, 0, 1, a[0] || 0, a[1] || 0];
        else if (m[1] === 'scale') T = [a[0], 0, 0, a.length > 1 ? a[1] : a[0], 0, 0];
        else if (m[1] === 'rotate') {
          const r = (a[0] || 0) * RAD, c = Math.cos(r), s = Math.sin(r);
          T = [c, s, -s, c, 0, 0];
          if (a.length > 2) T = mul(mul([1, 0, 0, 1, a[1], a[2]], T), [1, 0, 0, 1, -a[1], -a[2]]);
        } else if (m[1] === 'skewX') T = [1, 0, Math.tan((a[0] || 0) * RAD), 1, 0, 0];
        else T = [1, Math.tan((a[0] || 0) * RAD), 0, 1, 0, 0];
        Mx = mul(Mx, T);
      }
      return Mx;
    };
    const segs = [];
    const ign = { texto: 0, relleno: 0, discontinuo: 0, flecha: 0, curva: 0, otros: 0, capa: 0 };
    const num = (v) => parseFloat(v) || 0;
    const visto = (st) => st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0';
    const conRelleno = (st) => st.fill !== undefined ? !/^(none|transparent)$/i.test(st.fill) : null;
    const walk = (el, Mx, hereda, enCapaNo) => {
      for (const e of el.children) {
        const tg = e.localName;
        if (['defs', 'clipPath', 'mask', 'symbol', 'metadata', 'pattern', 'marker', 'title', 'desc', 'style', 'script', 'foreignObject'].includes(tg)) continue;
        const st0 = estilo(e);
        if (visto(st0)) continue;
        const st = { ...hereda, ...st0 };
        const M2 = mul(Mx, trans(e.getAttribute('transform')));
        const nom = (e.getAttribute('inkscape:label') || '') + ' ' + (e.getAttribute('id') || '');
        if (tg === 'g' || tg === 'a' || tg === 'svg') { walk(e, M2, st, enCapaNo || (tg === 'g' && CAPAS_NO.test(nom))); continue; }
        if (tg === 'text' || tg === 'tspan') { ign.texto += 1; continue; }
        if (tg === 'use' || tg === 'image') { ign.otros += 1; continue; }
        if (!['line', 'polyline', 'polygon', 'path', 'rect'].includes(tg)) { if (tg === 'circle' || tg === 'ellipse') ign.otros += 1; continue; }
        if (enCapaNo) { ign.capa += 1; continue; }
        if (st['marker-start'] || st['marker-end'] || st['marker-mid']) { if (!/^none$/i.test(st['marker-end'] || st['marker-start'] || st['marker-mid'])) { ign.flecha += 1; continue; } }
        if (st['stroke-dasharray'] && !/^none$/i.test(st['stroke-dasharray'])) { ign.discontinuo += 1; continue; }
        const T = (p) => [M2[0] * p[0] + M2[2] * p[1] + M2[4], M2[1] * p[0] + M2[3] * p[1] + M2[5]];
        let trozos = [];   // subtrazos: { P: [[x, y]…], cerrado, curvo }
        if (tg === 'line') trozos = [{ P: [[num(e.getAttribute('x1')), num(e.getAttribute('y1'))], [num(e.getAttribute('x2')), num(e.getAttribute('y2'))]], cerrado: false }];
        else if (tg === 'polyline' || tg === 'polygon') {
          const n = (e.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number), P = [];
          for (let i = 0; i + 1 < n.length; i += 2) P.push([n[i], n[i + 1]]);
          trozos = [{ P, cerrado: tg === 'polygon' }];
        } else if (tg === 'rect') {
          const x = num(e.getAttribute('x')), y = num(e.getAttribute('y')), w = num(e.getAttribute('width')), h = num(e.getAttribute('height'));
          trozos = [{ P: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], cerrado: true }];
        } else trozos = trazosPath(e.getAttribute('d') || '');
        const relleno = conRelleno(st);
        trozos.forEach((tr) => {
          if (tr.curvo) { ign.curva += 1; return; }
          // una figura cerrada con relleno es un símbolo (punta de flecha, apoyo…), no barras;
          // sin indicación de relleno, SVG la rellena de negro
          if (tr.cerrado && relleno !== false) { ign.relleno += 1; return; }
          if (relleno === true && tg !== 'line') { ign.relleno += 1; return; }
          const P = tr.P.map(T);
          for (let i = 0; i + 1 < P.length; i += 1) segs.push([P[i], P[i + 1]]);
          if (tr.cerrado && P.length > 2) segs.push([P[P.length - 1], P[0]]);
        });
      }
    };
    walk(root, [1, 0, 0, 1, 0, 0], {}, false);
    // a mm, con y hacia arriba
    const mm = segs.map(([a, b]) => [[a[0] * sc, -a[1] * sc], [b[0] * sc, -b[1] * sc]]).filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-9);
    return { segmentos: mm, ignorados: ign, notas, conUnidades };
  }

  // Subtrazos de un atributo d: rectos (M, L, H, V, Z) o curvos (C, S, Q, T, A: no son barras).
  function trazosPath(d) {
    const out = [];
    let i = 0, cmd = '', cur = [0, 0], st = [0, 0], P = null, curvo = false;
    const ws = () => { while (i < d.length && /[\s,]/.test(d[i])) i += 1; };
    const num = () => { ws(); const m = /^[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/.exec(d.slice(i)); if (!m) throw new Error('d'); i += m[0].length; return parseFloat(m[0]); };
    const flag = () => { ws(); const c = d[i]; if (c !== '0' && c !== '1') throw new Error('d'); i += 1; return c; };
    const mas = () => { ws(); return i < d.length && /[-+.\d]/.test(d[i]); };
    const cerrar = (c) => { if (P && P.length > 1) out.push({ P, cerrado: c, curvo }); P = null; curvo = false; };
    const L = (p) => { if (!P) P = [cur]; P.push(p); cur = p; };
    try {
      while (i < d.length) {
        ws();
        if (i >= d.length) break;
        if (/[a-zA-Z]/.test(d[i])) { cmd = d[i]; i += 1; } else if (!cmd) throw new Error('d');
        const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), R = (p) => (rel ? [cur[0] + p[0], cur[1] + p[1]] : p);
        if (C === 'Z') { if (P && Math.hypot(cur[0] - st[0], cur[1] - st[1]) > 1e-12) { /* el cierre se añade como segmento */ } cerrar(true); cur = st; continue; }
        do {
          if (C === 'M') { cerrar(false); cur = st = R([num(), num()]); P = [cur]; cmd = rel ? 'l' : 'L'; break; }
          else if (C === 'L') L(R([num(), num()]));
          else if (C === 'H') { const x = num(); L([rel ? cur[0] + x : x, cur[1]]); }
          else if (C === 'V') { const y = num(); L([cur[0], rel ? cur[1] + y : y]); }
          else if (C === 'C') { num(); num(); num(); num(); L(R([num(), num()])); curvo = true; }
          else if (C === 'S' || C === 'Q') { num(); num(); L(R([num(), num()])); curvo = true; }
          else if (C === 'T') { L(R([num(), num()])); curvo = true; }
          else if (C === 'A') { num(); num(); num(); flag(); flag(); L(R([num(), num()])); curvo = true; }
          else throw new Error('d');
        } while (mas());
      }
    } catch (_) { /* lo leído hasta el error */ }
    cerrar(false);
    return out;
  }

  // Escalas que se ofrecen para un SVG de otro programa (dibujo en mm → modelo en m).
  const ESCALAS = [1, 10, 20, 50, 100, 200, 500, 1000];
  // Escala propuesta: la que deja la estructura entre 2 y 60 m, empezando por 1:100.
  function escalaPropuesta(segmentos) {
    if (!segmentos.length) return 100;
    const xs = segmentos.flatMap(([a, b]) => [a[0], b[0]]), ys = segmentos.flatMap(([a, b]) => [a[1], b[1]]);
    const ext = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));   // mm
    const orden = [100, 50, 200, 1000, 20, 500, 10, 1];
    return orden.find((e) => ext * e / 1000 >= 2 && ext * e / 1000 <= 60) || 100;
  }

  // Nudos y barras a partir de los segmentos (mm) a escala 1:escala. Los extremos a menos de
  // 1 cm (en el modelo) se unen; los cruces y los extremos sobre otra barra se resuelven con las
  // reglas del editor (normalizar). Devuelve { estado, notas, error }.
  function interpretar(segmentos, escala) {
    const f = escala / 1000;   // mm del dibujo → m del modelo
    const S0 = segmentos.map(([a, b]) => [[a[0] * f, a[1] * f], [b[0] * f, b[1] * f]]).filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) >= 0.05);
    const cortos = segmentos.length - S0.length;
    if (!S0.length) return { error: _t('No se ha encontrado ningún trazo recto que pueda ser una barra.'), notas: [] };
    const xs = S0.flatMap(([a, b]) => [a[0], b[0]]), ys = S0.flatMap(([a, b]) => [a[1], b[1]]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys);
    const red = (v) => Math.round(v * 1e6) / 1e6;
    const tol = 0.01;
    const e = M.estadoVacio();
    const pts = [];
    const nudoDe = ([x, y]) => {
      const px = red(x - x0), py = red(y - y0);
      let q = pts.find((p) => Math.hypot(p.x - px, p.y - py) < tol);
      if (!q) {
        if (pts.length >= MAX_NUDOS) throw new Error('muchos');
        const r = M.anadirNudo(e, px, py, null, true);
        q = { x: px, y: py, id: r.id };
        pts.push(q);
      }
      return q.id;
    };
    let repetidas = 0;
    try {
      S0.forEach(([a, b]) => {
        const A = nudoDe(a), B = nudoDe(b);
        if (A === B) return;
        if (M.barraEntre(e, A, B)) { repetidas += 1; return; }
        M.anadirBarra(e, A, B);
      });
    } catch (_) { return { error: _t('La geometría es demasiado compleja (más de {0} nudos).', MAX_NUDOS), notas: [] }; }
    M.normalizar(e);
    const notas = [];
    if (cortos) notas.push(_t('se han ignorado {0} trazos de menos de 5 cm a esta escala', cortos));
    if (repetidas) notas.push(_t('se han ignorado {0} barras repetidas', repetidas));
    const cerca = M.nudosDemasiadoCerca(e);
    if (cerca.length) {
      const A = M.nudo(e, cerca[0].a), B = M.nudo(e, cerca[0].b);
      return { estado: e, notas, error: _t('Los nudos {0} y {1} quedan a menos de {2} m: revisa la escala o el dibujo.', A.nombre, B.nombre, S.num(M.DIST_MIN)) };
    }
    return { estado: e, notas };
  }

  // Nombre de archivo sin acentos ni signos (como en la aplicación de inercias).
  const nombreArchivo = (s, def) => (String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _.-]+/g, '').trim().replace(/\s+/g, '_') || def);

  const Archivos = {
    APP, V, CLAVE, ESCALA, MM_POR_M, UNIDADES, ESCALAS, MAX_NOMBRE,
    limpiarEstado, limpiarEjercicio, copiaEstado, paquete, textoEstructura, textoCopia,
    leerJSON, fusionar, leerGuardadas, svgEstructura, metadatosSVG,
    extraerSVG, trazosPath, escalaPropuesta, interpretar, nombreArchivo
  };
  raiz.EA = raiz.EA || {};
  raiz.EA.Archivos = Archivos;
  if (typeof module !== 'undefined' && module.exports) module.exports = Archivos;
})(typeof window !== 'undefined' ? window : globalThis);
