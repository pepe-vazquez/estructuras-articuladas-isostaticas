/* Pruebas de las operaciones de edición en un navegador real (Chrome + Playwright).
   Ejecutar:  node pruebas/editor.e2e.js [ruta a playwright] [ruta a chrome]
   Abre index.html desde el disco (file://), como lo abriría un estudiante. */
'use strict';

const path = require('path');
const assert = require('assert');
const { chromium } = require(process.argv[2] || 'playwright');

const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
let ok = 0;
const fallos = [];

(async () => {
  const navegador = await chromium.launch({ executablePath: process.argv[3] || undefined, args: ['--no-sandbox'] });
  const TAM = { width: 1440, height: 1000 };
  const p = await navegador.newPage({ viewport: TAM, locale: 'es-ES' });
  const errores = [];
  p.on('pageerror', (e) => errores.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  await p.goto(URL);
  await p.waitForTimeout(400);

  // ---------- utilidades ----------
  const estado = () => p.evaluate(() => JSON.parse(JSON.stringify(EA.app.doc.estado)));
  const fotograma = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  // punto de pantalla (cliente) de unas coordenadas en metros
  const pantalla = (x, y) => p.evaluate(([x, y]) => {
    const ed = EA.app.editor;
    const r = ed.svg.getBoundingClientRect();
    if (r.top < 90 || r.bottom > innerHeight) ed.svg.scrollIntoView({ block: 'end' });
    const m = ed.svg.getScreenCTM();
    const q = new DOMPoint(ed.X(x), ed.Y(y)).matrixTransform(m);
    return { x: q.x, y: q.y };
  }, [x, y]);
  const pulsar = async (x, y, mod) => {
    const q = await pantalla(x, y);
    if (mod) await p.keyboard.down(mod);
    await p.mouse.click(q.x, q.y);
    if (mod) await p.keyboard.up(mod);
    await fotograma();
  };
  const arrastrar = async (a, b, mod) => {
    await p.mouse.move(a.x, a.y);
    await p.mouse.down();
    if (mod) await p.keyboard.down(mod);
    const pasos = 8;
    for (let i = 1; i <= pasos; i += 1) await p.mouse.move(a.x + (b.x - a.x) * i / pasos, a.y + (b.y - a.y) * i / pasos);
    await p.mouse.up();
    if (mod) await p.keyboard.up(mod);
    await fotograma();
  };
  const nudoPorNombre = (e, n) => e.nudos.find((k) => k.nombre === n);
  const porId = (e, id) => e.nudos.find((k) => k.id === id);
  const nudoEn = (e, x, y) => e.nudos.find((k) => Math.abs(k.x - x) < 1e-6 && Math.abs(k.y - y) < 1e-6);
  let idD = null;   // nudo añadido en (6, 2) en las primeras pruebas
  const herramienta = async (h) => {
    if (await p.getAttribute(`[data-herr="${h}"]`, 'aria-pressed') !== 'true') await p.click(`[data-herr="${h}"]`);
    await fotograma();
  };
  // recuadro «Resultados ocultos / visibles» que hay sobre el dibujo (es un botón, no una casilla)
  const ocultos = async () => (await p.getAttribute('#ocultar1', 'aria-pressed')) === 'false';
  const ponerOcultos = async (v) => { if (await ocultos() !== v) await p.click('#ocultar1'); assert.strictEqual(await ocultos(), v); };
  // los tres controles: el recuadro y las casillas de los apartados 2 y 3
  const controles = async () => [await ocultos(), await p.isChecked('#ocultar'), await p.isChecked('#ocultar3')];
  const vaciar = async () => { await p.click('#clr'); await fotograma(); };
  // DESDE=texto: salta las pruebas anteriores a la primera cuyo nombre lo contiene (para depurar)
  let saltar = !!process.env.DESDE;
  async function prueba(nombre, fn) {
    if (saltar && nombre.includes(process.env.DESDE)) saltar = false;
    if (saltar) return;
    try { await fn(); ok += 1; console.log('✓ ' + nombre); } catch (err) { fallos.push(nombre); console.error('✗ ' + nombre + '\n  ' + err.message); }
  }

  // ---------- pruebas ----------

  await prueba('se abre desde el disco con el primer ejemplo y sin errores', async () => {
    const e = await estado();
    assert.strictEqual(e.nudos.length, 3);
    assert.strictEqual(await p.locator('#lnudos .row').count(), 3);
    assert.match(await p.textContent('#recuento'), /n = 3 nudos.*b = 3 barras.*r = 3 reacciones/s);
  });

  await prueba('«Resultados ocultos» activado al abrir, destacado y justo encima del dibujo', async () => {
    assert.deepStrictEqual(await controles(), [true, true, true]);
    assert.ok(await p.evaluate(() => document.body.classList.contains('hideres')));
    const caja = await p.locator('#ocultar1').boundingBox(), dib = await p.locator('#sv').boundingBox();
    assert.ok(caja.y + caja.height <= dib.y && caja.x >= dib.x - 1 && caja.x + caja.width <= dib.x + dib.width + 1, 'encima del dibujo, sin salirse de su ancho');
    assert.ok(caja.width >= 400, 'destacado: ' + caja.width);
    const borde = () => p.$eval('#ocultar1', (x) => getComputedStyle(x).borderTopColor);
    const texto = async () => (await p.innerText('#ocultar1')).replace(/\s+/g, ' ').trim();
    const color = await borde();
    assert.strictEqual(await texto(), 'Resultados ocultos Resuelve a mano primero. Pulsa para mostrarlos');
    await ponerOcultos(false); await fotograma();
    assert.strictEqual(await texto(), 'Resultados visibles Solución completa. Pulsa para ocultarlos');
    assert.notStrictEqual(await borde(), color, 'cambia de color al mostrar los resultados');
    assert.ok(!(await p.evaluate(() => document.body.classList.contains('hideres'))));
    assert.deepStrictEqual(await controles(), [false, false, false]);
  });

  await prueba('añadir nudos con la herramienta Nudo (imán a la rejilla)', async () => {
    await vaciar();
    await herramienta('nudo');
    await pulsar(0, 0); await pulsar(4.04, 0.02); await pulsar(2, 3);
    const e = await estado();
    assert.deepStrictEqual(e.nudos.map((n) => [n.nombre, n.x, n.y]), [['A', 0, 0], ['B', 4, 0], ['C', 2, 3]]);
  });

  await prueba('pulsar un nudo existente no crea otro', async () => {
    await pulsar(2, 3);
    assert.strictEqual((await estado()).nudos.length, 3);
  });

  await prueba('añadir barras encadenadas y cerrar el triángulo', async () => {
    await herramienta('barra');
    await pulsar(0, 0); await pulsar(4, 0); await pulsar(2, 3); await pulsar(0, 0);
    await p.keyboard.press('Escape'); await fotograma();
    const e = await estado();
    const nom = (b) => nudo(e, b.a) + nudo(e, b.b);
    function nudo(est, id) { return est.nudos.find((n) => n.id === id).nombre; }
    assert.deepStrictEqual(e.barras.map(nom), ['AB', 'BC', 'CA']);
  });

  await prueba('una barra repetida no se añade y se avisa', async () => {
    await herramienta('barra');
    await pulsar(4, 0); await pulsar(0, 0);
    assert.strictEqual((await estado()).barras.length, 3);
    assert.match(await p.textContent('#msgs'), /Ya existe la barra/);
    await p.keyboard.press('Escape');
  });

  await prueba('barra desde un nudo hasta un punto vacío crea el nudo final', async () => {
    await herramienta('barra');
    await pulsar(4, 0); await pulsar(6, 2);
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await fotograma();
    const e = await estado();
    assert.strictEqual(e.nudos.length, 4);
    idD = nudoEn(e, 6, 2).id;
    // las letras siguen el orden de abajo arriba y de izquierda a derecha
    assert.deepStrictEqual(e.nudos.map((n) => n.nombre + ':' + n.x + ',' + n.y), ['A:0,0', 'B:4,0', 'C:6,2', 'D:2,3']);
    assert.strictEqual(e.barras.length, 4);
  });

  await prueba('Esc vuelve a la herramienta Seleccionar', async () => {
    assert.strictEqual(await p.evaluate(() => EA.app.editor.herramienta), 'sel');
    assert.strictEqual(await p.getAttribute('[data-herr="sel"]', 'aria-pressed'), 'true');
  });

  await prueba('seleccionar un nudo en el dibujo marca su fila', async () => {
    await pulsar(6, 2);
    const id = await p.evaluate(() => EA.app.editor.seleccion);
    const e = await estado();
    assert.strictEqual(id, porId(e, idD).id);
    assert.strictEqual(await p.getAttribute(`#lnudos [data-fila="${id}"]`, 'class'), 'row sel');
  });

  await prueba('arrastrar un nudo (con imán) y deshacerlo en un paso', async () => {
    const a = await pantalla(6, 2), b = await pantalla(7.1, 2.9);
    const pasos0 = await p.evaluate(() => EA.app.doc.atras.length);
    await arrastrar(a, b);
    let e = await estado();
    assert.deepStrictEqual([porId(e, idD).x, porId(e, idD).y], [7, 3]);
    assert.strictEqual(await p.evaluate(() => EA.app.doc.atras.length), pasos0 + 1);
    await p.click('#undo'); await fotograma();
    e = await estado();
    assert.deepStrictEqual([porId(e, idD).x, porId(e, idD).y], [6, 2]);
    await p.click('#redo'); await fotograma();
    assert.strictEqual(porId(await estado(), idD).x, 7);
  });

  await prueba('arrastrar con Mayús desactiva el imán', async () => {
    const a = await pantalla(7, 3), b = await pantalla(7.23, 3.11);
    await arrastrar(a, b, 'Shift');
    const D = porId(await estado(), idD);
    assert.ok(Math.abs(D.x - 7.23) < 0.03 && Math.abs(D.y - 3.11) < 0.03, `${D.x}, ${D.y}`);
    await p.keyboard.press('Control+z'); await fotograma();
  });

  await prueba('mover el nudo seleccionado con las flechas del teclado', async () => {
    await pulsar(7, 3);
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('Shift+ArrowUp'); await fotograma();
    const D = porId(await estado(), idD);
    assert.ok(Math.abs(D.x - 7.1) < 1e-9 && Math.abs(D.y - 4) < 1e-9, `${D.x}, ${D.y}`);
  });

  await prueba('editar coordenadas en la lista (coma decimal) y verlas en el dibujo', async () => {
    const id = porId(await estado(), idD).id;
    const x = p.locator(`#lnudos input[data-id="${id}"][data-campo="x"]`);
    await x.click(); await x.fill('6,5'); await p.keyboard.press('Tab'); await fotograma();
    const y = p.locator(`#lnudos input[data-id="${id}"][data-campo="y"]`);
    assert.ok(await y.evaluate((el) => el === document.activeElement), 'el foco pasa al campo y');
    await y.fill('2.25'); await p.keyboard.press('Enter'); await fotograma();
    const D = porId(await estado(), idD);
    assert.deepStrictEqual([D.x, D.y], [6.5, 2.25]);
  });

  await prueba('un valor no numérico no cambia el nudo y avisa', async () => {
    const id = porId(await estado(), idD).id;
    const x = p.locator(`#lnudos input[data-id="${id}"][data-campo="x"]`);
    await x.click(); await x.fill('abc'); await p.keyboard.press('Enter'); await fotograma();
    assert.strictEqual(porId(await estado(), idD).x, 6.5);
    assert.match(await p.textContent('#msgs'), /Escribe un número/);
  });

  await prueba('rueda del ratón sobre un campo activo', async () => {
    const id = porId(await estado(), idD).id;
    const x = p.locator(`#lnudos input[data-id="${id}"][data-campo="x"]`);
    await x.click();
    await x.hover(); await p.mouse.wheel(0, -100); await p.mouse.wheel(0, -100); await fotograma();
    await p.keyboard.press('Enter'); await fotograma();
    assert.ok(Math.abs(porId(await estado(), idD).x - 6.7) < 1e-9);
  });

  await prueba('las letras de los nudos se reordenan al moverlos', async () => {
    let e = await estado();
    const D0 = porId(e, idD);
    assert.strictEqual(D0.nombre, 'C');
    const x = p.locator(`#lnudos input[data-id="${idD}"][data-campo="y"]`);
    await x.click(); await x.fill('3,5'); await p.keyboard.press('Enter'); await fotograma();
    e = await estado();
    assert.strictEqual(porId(e, idD).nombre, 'D');
    await p.keyboard.press('Control+z'); await fotograma();
    assert.strictEqual(porId(await estado(), idD).nombre, 'C');
  });

  await prueba('dos barras que se cruzan: aparece un nudo en el cruce (y se deshace en un paso)', async () => {
    const e0 = await estado();
    await herramienta('barra');
    await pulsar(2, 3); await pulsar(2, -1);
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await fotograma();
    const e = await estado();
    assert.strictEqual(e.nudos.length, e0.nudos.length + 2);
    assert.ok(e.nudos.some((n) => Math.abs(n.x - 2) < 1e-9 && Math.abs(n.y) < 1e-9), 'nudo en (2, 0)');
    await p.keyboard.press('Control+z'); await fotograma();
    assert.strictEqual((await estado()).nudos.length, e0.nudos.length);
  });

  await prueba('eliminar una barra con ✕ en la lista', async () => {
    const e = await estado();
    const ult = e.barras[e.barras.length - 1].id;
    await p.click(`#lbarras [data-borrar="${ult}"]`); await fotograma();
    assert.strictEqual((await estado()).barras.length, e.barras.length - 1);
    await p.keyboard.press('Control+z'); await fotograma();
    assert.strictEqual((await estado()).barras.length, e.barras.length);
  });

  await prueba('eliminar una barra seleccionada en el dibujo con Supr', async () => {
    const n0 = (await estado()).barras.length;
    await pulsar(5.35, 1.125);  // punto medio de BH
    const id = await p.evaluate(() => EA.app.editor.seleccion);
    assert.ok(id && id[0] === 'b', 'barra seleccionada: ' + id);
    await p.keyboard.press('Delete'); await fotograma();
    const e = await estado();
    assert.strictEqual(e.barras.length, n0 - 1);
    assert.ok(!porId(e, idD), 'el nudo, que queda suelto, también se borra');
  });

  await prueba('eliminar un nudo con Supr elimina también sus barras', async () => {
    await pulsar(2, 3);
    await p.keyboard.press('Delete'); await fotograma();
    const e0 = await estado();
    assert.deepStrictEqual(e0.nudos.map((n) => n.nombre), ['A', 'B']);
    assert.strictEqual(e0.barras.length, 1);
    await p.keyboard.press('Control+z'); await fotograma();
    const e = await estado();
    assert.deepStrictEqual(e.nudos.map((n) => n.nombre), ['A', 'B', 'C']);
    assert.strictEqual(e.barras.length, 3);
  });

  await prueba('poner un apoyo fijo y uno móvil en los nudos', async () => {
    await herramienta('fijo'); await pulsar(0, 0);
    await herramienta('movil'); await pulsar(4, 0);
    await p.keyboard.press('Escape');
    const e = await estado();
    assert.deepStrictEqual(e.apoyos.map((a) => a.tipo), ['fijo', 'movil']);
    assert.match(await p.textContent('#recuento'), /r = 3 reacciones/);
  });

  await prueba('un apoyo fuera de un nudo no se pone y se avisa', async () => {
    await herramienta('fijo'); await pulsar(1, 1.5);
    assert.strictEqual((await estado()).apoyos.length, 2);
    assert.match(await p.textContent('#msgs'), /en los nudos/);
    await p.keyboard.press('Escape');
  });

  await prueba('apoyo móvil inclinado: ángulo en la lista y botones rápidos', async () => {
    const e = await estado();
    const m = e.apoyos.find((a) => a.tipo === 'movil').id;
    const f = p.locator(`#lapoyos input[data-id="${m}"][data-campo="angulo"]`);
    await f.click(); await f.fill('60'); await p.keyboard.press('Enter'); await fotograma();
    assert.strictEqual((await estado()).apoyos.find((a) => a.id === m).angulo, 60);
    assert.ok(await p.locator('#sv text', { hasText: 'α = 60,00°' }).count() === 1);
    await p.click(`#lapoyos [data-ang="0"][data-id="${m}"]`); await fotograma();
    assert.strictEqual((await estado()).apoyos.find((a) => a.id === m).angulo, 0);
    await p.click(`#lapoyos [data-ang="90"][data-id="${m}"]`); await fotograma();
  });

  await prueba('cambiar el tipo de apoyo (fijo ↔ móvil)', async () => {
    const e = await estado();
    const f = e.apoyos.find((a) => a.tipo === 'fijo').id;
    await p.click(`#lapoyos [data-tipo="movil"][data-id="${f}"]`); await fotograma();
    assert.strictEqual((await estado()).apoyos.find((a) => a.id === f).tipo, 'movil');
    await p.click(`#lapoyos [data-tipo="fijo"][data-id="${f}"]`); await fotograma();
    assert.strictEqual((await estado()).apoyos.find((a) => a.id === f).tipo, 'fijo');
  });

  await prueba('llevar un apoyo a otro nudo arrastrándolo', async () => {
    const a = await pantalla(4, 0), b = await pantalla(2, 3);
    a.y += 25;                                     // se agarra por el dibujo del apoyo
    await arrastrar(a, b);
    const e = await estado();
    const m = e.apoyos.find((x) => x.tipo === 'movil');
    assert.strictEqual(m.nudo, nudoPorNombre(e, 'C').id);
    await p.keyboard.press('Control+z'); await fotograma();
    const e2 = await estado();
    assert.strictEqual(e2.apoyos.find((x) => x.tipo === 'movil').nudo, nudoPorNombre(e2, 'B').id);
  });

  await prueba('añadir una carga en un nudo (10 kN hacia abajo)', async () => {
    await herramienta('carga'); await pulsar(2, 3); await p.keyboard.press('Escape');
    const c = (await estado()).cargas[0];
    assert.deepStrictEqual([c.P, c.angulo], [10, -90]);
    assert.ok(await p.locator('#sv text', { hasText: 'P₁ = 10 kN' }).count() === 1);
  });

  await prueba('cambiar valor, ángulo y dirección rápida de la carga; componentes', async () => {
    const id = (await estado()).cargas[0].id;
    const P = p.locator(`#lcargas input[data-id="${id}"][data-campo="P"]`);
    await P.click(); await P.fill('12,5'); await p.keyboard.press('Tab');
    await p.keyboard.type('30'); await p.keyboard.press('Enter'); await fotograma();
    let c = (await estado()).cargas[0];
    assert.deepStrictEqual([c.P, c.angulo], [12.5, 30]);
    assert.match(await p.textContent('#lcargas'), /Fx = 10,83 kN · Fy = 6,25 kN/);
    await p.click(`#lcargas [data-ang="180"][data-id="${id}"]`); await fotograma();
    c = (await estado()).cargas[0];
    assert.strictEqual(c.angulo, 180);
  });

  await prueba('un valor de carga negativo o nulo se rechaza', async () => {
    const id = (await estado()).cargas[0].id;
    const P = p.locator(`#lcargas input[data-id="${id}"][data-campo="P"]`);
    await P.click(); await P.fill('-3'); await p.keyboard.press('Enter'); await fotograma();
    assert.strictEqual((await estado()).cargas[0].P, 12.5);
    assert.match(await p.textContent('#msgs'), /debe ser positivo/);
  });

  await prueba('girar la carga con su tirador (imán de 5°)', async () => {
    await p.click(`#lcargas [data-ang="-90"][data-id="${(await estado()).cargas[0].id}"]`); await fotograma();
    await p.click('#bfit'); await fotograma();
    await pulsar(2, 3);   // selecciona el nudo; se selecciona la carga por su fila
    await p.click('#lcargas .row .nm'); await fotograma();
    const C = await pantalla(2, 3);
    const asa = await p.locator('#sv .ob-carga .asa-c').boundingBox();
    const a = { x: asa.x + asa.width / 2, y: asa.y + asa.height / 2 };
    // lleva el tirador a la izquierda del nudo, algo por encima: fuerza hacia la derecha y abajo
    const b = { x: C.x - 60, y: C.y - 33 };
    await arrastrar(a, b);
    const c = (await estado()).cargas[0];
    assert.ok(Math.abs(c.angulo % 5) === 0);
    assert.ok(c.angulo < -20 && c.angulo > -40, 'ángulo ' + c.angulo);
  });

  await prueba('llevar una carga a otro nudo arrastrándola', async () => {
    await p.click('#bfit'); await fotograma();
    const C = await pantalla(2, 3);
    const c0 = (await estado()).cargas[0];
    const u = { x: Math.cos(c0.angulo * Math.PI / 180), y: -Math.sin(c0.angulo * Math.PI / 180) };
    const a = { x: C.x - u.x * 40, y: C.y - u.y * 40 };
    await arrastrar(a, await pantalla(4, 0));
    const e = await estado();
    assert.strictEqual(e.cargas[0].nudo, nudoPorNombre(e, 'B').id);
  });

  await prueba('mostrar y ocultar cargas, cotas, ángulos y nombres de barras', async () => {
    const cuenta = (sel) => p.locator('#sv ' + sel).count();
    assert.ok(await cuenta('.ob-carga') > 0 && await cuenta('.cotas') > 0 && await cuenta('.angulos .angarc') > 0 && await cuenta('.nb') > 0);
    for (const v of ['cargas', 'cotas', 'angulos', 'nombres']) await p.click(`[data-ver="${v}"]`);
    await fotograma();
    assert.strictEqual(await cuenta('.ob-carga'), 0);
    assert.strictEqual(await cuenta('.cotas'), 0);
    assert.strictEqual(await cuenta('.angarc'), 0);
    assert.strictEqual(await cuenta('.nb'), 0);
    assert.strictEqual(await p.getAttribute('[data-ver="cotas"]', 'aria-pressed'), 'false');
    for (const v of ['cargas', 'cotas', 'angulos', 'nombres']) await p.click(`[data-ver="${v}"]`);
    await fotograma();
    assert.ok(await cuenta('.ob-carga') > 0);
  });

  await prueba('zoom con los botones y con la rueda; encuadrar', async () => {
    await p.click('#bfit'); await fotograma();
    const k0 = await p.evaluate(() => EA.app.editor.vista.k);
    await p.click('#bzi'); await fotograma();
    const k1 = await p.evaluate(() => EA.app.editor.vista.k);
    assert.ok(Math.abs(k1 / k0 - 1.25) < 1e-9);
    await p.click('#bzo'); await p.click('#bzo'); await fotograma();
    assert.ok(await p.evaluate(() => EA.app.editor.vista.k) < k0);
    const q = await pantalla(2, 1);
    await p.mouse.move(q.x, q.y); await p.mouse.wheel(0, -300); await fotograma();
    const q2 = await pantalla(2, 1);
    assert.ok(Math.abs(q2.x - q.x) < 1 && Math.abs(q2.y - q.y) < 1, 'la rueda acerca alrededor del cursor');
    await p.click('#bfit'); await fotograma();
    assert.ok(Math.abs(await p.evaluate(() => EA.app.editor.vista.k) - k0) < 1e-9);
  });

  await prueba('desplazar la vista arrastrando el fondo (sin cambiar la estructura)', async () => {
    const e0 = JSON.stringify(await estado());
    await pantalla(0, 0);
    const caja = await p.locator('#sv').boundingBox();
    const a = { x: caja.x + caja.width - 60, y: caja.y + 40 };
    const ox = await p.evaluate(() => EA.app.editor.vista.ox);
    await arrastrar(a, { x: a.x + 80, y: a.y + 30 });
    const ox1 = await p.evaluate(() => EA.app.editor.vista.ox);
    assert.ok(Math.abs(ox1 - ox - 80) < 1, `${ox} → ${ox1} desde ${a.x}, ${a.y}`);
    assert.strictEqual(JSON.stringify(await estado()), e0);
    await p.mouse.click(a.x - 20, a.y + 10); await fotograma();
    assert.strictEqual(await p.evaluate(() => EA.app.editor.seleccion), null, 'pulsar el fondo deselecciona');
  });

  await prueba('deshacer y rehacer con el teclado hasta el principio', async () => {
    const n = await p.evaluate(() => EA.app.doc.atras.length);
    for (let i = 0; i < n; i += 1) await p.keyboard.press('Control+z');
    await fotograma();
    assert.strictEqual(await p.evaluate(() => EA.app.doc.puedeDeshacer()), false);
    assert.strictEqual(await p.isDisabled('#undo'), true);
    for (let i = 0; i < n; i += 1) await p.keyboard.press('Control+y');
    await fotograma();
    assert.strictEqual(await p.evaluate(() => EA.app.doc.puedeRehacer()), false);
    assert.strictEqual((await estado()).cargas.length, 1);
  });

  await prueba('todos los ejemplos se cargan y se encuadran', async () => {
    const n = await p.evaluate(() => EA.EJEMPLOS.length);
    for (let i = 0; i < n; i += 1) {
      await p.selectOption('#ejemplo', String(i)); await fotograma();
      const r = await p.evaluate(() => {
        const ed = EA.app.editor;
        return EA.app.doc.estado.nudos.every((k) => ed.X(k.x) > 20 && ed.X(k.x) < ed.W - 20 && ed.Y(k.y) > 20 && ed.Y(k.y) < ed.H - 20);
      });
      assert.ok(r, 'ejemplo ' + i + ' dentro del dibujo');
    }
    // los exámenes dejan «Ocultar resultados» activado: se quita para las pruebas siguientes
    if (await ocultos()) { await ponerOcultos(false); await fotograma(); }
  });

  await prueba('Vaciar se puede deshacer', async () => {
    await vaciar();
    assert.strictEqual((await estado()).nudos.length, 0);
    await p.keyboard.press('Control+z'); await fotograma();
    assert.ok((await estado()).nudos.length > 0);
  });

  await prueba('atajos de teclado de las herramientas', async () => {
    for (const [k, h] of [['n', 'nudo'], ['b', 'barra'], ['f', 'fijo'], ['m', 'movil'], ['c', 'carga'], ['v', 'sel']]) {
      await p.keyboard.press(k);
      assert.strictEqual(await p.evaluate(() => EA.app.editor.herramienta), h);
    }
  });

  await prueba('modo oscuro', async () => {
    await p.click('#thm'); await fotograma();
    assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await p.screenshot({ path: path.join(__dirname, 'capturas', 'oscuro.png') });
    await p.click('#thm');
  });

  // ---------- v.01 ----------

  const cargar = async (i) => { await p.selectOption('#ejemplo', String(i)); await fotograma(); await p.click('#bfit'); await fotograma(); };
  const centro = async (sel) => { const bb = await p.locator(sel).boundingBox(); return { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 }; };

  await prueba('pulsar un apoyo abre su ventana y permite cambiarlo a móvil y a fijo', async () => {
    await cargar(0);
    const e = await estado();
    const f = e.apoyos.find((a) => a.tipo === 'fijo');
    const n = e.nudos.find((k) => k.id === f.nudo);
    const q = await pantalla(n.x, n.y);
    await p.mouse.click(q.x, q.y + 26); await fotograma();
    assert.ok(!(await p.locator('#pop').isHidden()), 'ventana abierta');
    assert.match(await p.textContent('#pop .pt'), /Apoyo fijo/);
    await p.click(`#pop [data-tipo="movil"]`); await fotograma();
    assert.strictEqual((await estado()).apoyos.find((a) => a.id === f.id).tipo, 'movil');
    await p.click(`#pop [data-tipo="fijo"]`); await fotograma();
    assert.strictEqual((await estado()).apoyos.find((a) => a.id === f.id).tipo, 'fijo');
    await p.click('#pop [data-cerrar]'); await fotograma();
    assert.ok(await p.locator('#pop').isHidden());
  });

  await prueba('girar un apoyo móvil con su tirador pasa por 180° sin saltos', async () => {
    const e = await estado();
    const m = e.apoyos.find((a) => a.tipo === 'movil');
    const n = e.nudos.find((k) => k.id === m.nudo);
    await p.evaluate((id) => EA.app.editor.seleccionar(id, false), m.id); await fotograma();
    const N = await pantalla(n.x, n.y);
    const a = await centro(`#sv [data-asa="${m.id}"] .asa-c`);
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    const vistos = [];
    for (const ang of [100, 130, 160, 175, 180, 185, 200]) {
      const t = ang * Math.PI / 180;
      await p.mouse.move(N.x - 58 * Math.cos(t), N.y + 58 * Math.sin(t), { steps: 2 });
      vistos.push((await estado()).apoyos.find((x) => x.id === m.id).angulo);
    }
    await p.mouse.up(); await fotograma();
    assert.deepStrictEqual(vistos, [100, 130, 160, 175, 180, 185, 200]);
    await p.keyboard.press('Control+z'); await fotograma();
    assert.strictEqual((await estado()).apoyos.find((x) => x.id === m.id).angulo, m.angulo);
  });

  await prueba('rueda del ratón sobre el ángulo de una carga en su ventana, también en negativos', async () => {
    const c = (await estado()).cargas[0];
    await p.evaluate((id) => EA.app.editor.seleccionar(id, true), c.id); await fotograma();
    const i = p.locator('#pop input[data-campo="angulo"]');
    await i.hover();
    for (let k = 0; k < 4; k += 1) { await p.mouse.wheel(0, 100); await p.waitForTimeout(40); }
    assert.strictEqual((await estado()).cargas[0].angulo, c.angulo - 20);
    for (let k = 0; k < 2; k += 1) { await p.mouse.wheel(0, -100); await p.waitForTimeout(40); }
    assert.strictEqual((await estado()).cargas[0].angulo, c.angulo - 10);
    await p.waitForTimeout(700);
    await p.keyboard.press('Escape'); await fotograma();
  });

  await prueba('añadir un nudo cerca de una barra lo pega a ella y la parte (imán a las barras)', async () => {
    await cargar(0);
    const e0 = await estado();
    const b = e0.barras[0];
    const A = e0.nudos.find((k) => k.id === b.a), B = e0.nudos.find((k) => k.id === b.b);
    await herramienta('nudo');
    const qa = await pantalla(A.x, A.y), qb = await pantalla(B.x, B.y);
    // a 0,37 de la barra y 6 px fuera de ella
    const t = 0.37, L = Math.hypot(qb.x - qa.x, qb.y - qa.y);
    const px = qa.x + t * (qb.x - qa.x) - 6 * (qb.y - qa.y) / L, py = qa.y + t * (qb.y - qa.y) + 6 * (qb.x - qa.x) / L;
    await p.mouse.click(px, py); await fotograma();
    await p.keyboard.press('Escape');
    const e = await estado();
    assert.strictEqual(e.nudos.length, e0.nudos.length + 1);
    assert.strictEqual(e.barras.length, e0.barras.length + 1);
  });

  await prueba('arrastrar el botón «Apoyo móvil» hasta un nudo pone el apoyo', async () => {
    await cargar(2);
    const e0 = await estado();
    const libre = e0.nudos.find((n) => !e0.apoyos.some((a) => a.nudo === n.id));
    // quita los apoyos para que el nudo libre lo reciba
    const a = await centro('[data-herr="movil"]');
    const q = await pantalla(libre.x, libre.y);
    await arrastrar(a, q);
    const e = await estado();
    assert.ok(e.apoyos.some((x) => x.nudo === libre.id && x.tipo === 'movil'));
    assert.strictEqual(await p.getAttribute('[data-herr="sel"]', 'aria-pressed'), 'true');
  });

  await prueba('aviso de isostatismo: isostática, mecanismo e hiperestática', async () => {
    await cargar(2);
    assert.match(await p.textContent('#iso'), /isostática/i);
    await p.keyboard.press('Control+z'); await fotograma();
    await cargar(6);
    assert.match(await p.textContent('#iso'), /mecanismo/i);
    assert.ok(await p.locator('#iso .msg.err').count() === 1);
  });

  await prueba('arrastrar un nudo cerca de la vertical de otro lo alinea y muestra la guía', async () => {
    await cargar(0);   // A(0,0), B(4,0), C(2,2)
    const C0 = nudoPorNombre(await estado(), 'C');
    const a = await pantalla(C0.x, C0.y), b = await pantalla(0, 3);
    b.x += 5;           // 5 px a la derecha de la vertical de A
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let i = 1; i <= 8; i += 1) await p.mouse.move(a.x + (b.x - a.x) * i / 8, a.y + (b.y - a.y) * i / 8);
    await fotograma();
    assert.ok(await p.locator('#sv .ref-guia').count() >= 1, 'guía visible');
    assert.match(await p.locator('#sv .previa .coord').last().textContent(), /misma x que A/);
    await p.mouse.up(); await fotograma();
    const C = porId(await estado(), C0.id);
    assert.strictEqual(C.x, 0);
    assert.strictEqual(await p.locator('#sv .ref-guia').count(), 0);
    await p.keyboard.press('Control+z'); await fotograma();
  });

  await prueba('arrastrar un nudo a menos de 0,50 m de otro: aviso, se une al existente y se deshace', async () => {
    await cargar(2);   // cercha de cuatro recuadros: G(6,3) y H(9,3)
    const e0 = await estado();
    const H = nudoPorNombre(e0, 'H'), G = nudoPorNombre(e0, 'G');
    const nb = e0.barras.length;
    const a = await pantalla(H.x, H.y), b = await pantalla(G.x + 0.35, G.y + 0.3);
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let i = 1; i <= 10; i += 1) await p.mouse.move(a.x + (b.x - a.x) * i / 10, a.y + (b.y - a.y) * i / 10);
    await fotograma();
    assert.match(await p.locator('#sv .aviso-union').textContent(), /se une a G/);
    await p.mouse.up(); await fotograma();
    const e = await estado();
    assert.ok(!porId(e, H.id), 'H eliminado');
    assert.strictEqual(e.nudos.length, e0.nudos.length - 1);
    assert.ok(e.barras.length < nb);
    assert.match(await p.textContent('#msgs'), /se han unido/);
    await p.keyboard.press('Control+z'); await fotograma();
    assert.ok(porId(await estado(), H.id));
  });

  await prueba('advertencia: estructura isostática próxima a una configuración inestable', async () => {
    await cargar(0);   // A(0,0), B(4,0), C(2,2)
    const C = nudoPorNombre(await estado(), 'C');
    await p.evaluate((id) => { EA.app.editor.aplicar((e) => EA.Modelo.moverNudo(e, id, 2, 0.05)); }, C.id);
    await fotograma();
    assert.match(await p.textContent('#iso'), /Estructura isostática/);
    assert.match(await p.textContent('#iso'), /Advertencia: la geometría de la estructura está próxima a una configuración inestable/);
    assert.ok(await p.locator('#res .tab').count() > 0, 'los resultados se siguen mostrando');
    await p.keyboard.press('Control+z'); await fotograma();
    assert.strictEqual(await p.locator('#iso .msg.wa').count(), 0);
  });

  await prueba('cotas con dos decimales y nombres de barra alineados con la barra', async () => {
    await cargar(2);
    const cotas = await p.locator('#sv .ctt').allTextContents();
    assert.ok(cotas.length && cotas.every((t) => /^\d+,\d\d$/.test(t)), cotas.join(' '));
    const tr = await p.locator('#sv text.nb').evaluateAll((l) => l.map((t) => t.getAttribute('transform')));
    assert.ok(tr.some((t) => t && /rotate\(-?[1-9]/.test(t)), 'alguna barra inclinada con su nombre girado');
  });

  // ---------- v.02 ----------

  await prueba('pulsar una cota la edita en su sitio (sin ventana) y cambiarla desplaza lo de la derecha', async () => {
    await cargar(2);   // cercha de cuatro recuadros: nudos en x = 0, 3, 6, 9, 12
    const cota = p.locator('#sv [data-cota^="kx"]').nth(1);
    const clave = await cota.getAttribute('data-cota');
    await cota.click(); await fotograma();
    assert.strictEqual(await p.locator('#pop .pt').count(), 0, 'sin ventana flotante');
    const i = p.locator('#pop input.cota-in[data-campo="cota"]');
    assert.ok(await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('cota-in')), 'el cuadro recibe el foco');
    // el cuadro queda encima del texto de la cota
    const bt = await cota.locator('.ctt').first().boundingBox(), bi = await i.boundingBox();
    assert.ok(Math.abs((bt.x + bt.width / 2) - (bi.x + bi.width / 2)) < 6 && Math.abs((bt.y + bt.height / 2) - (bi.y + bi.height / 2)) < 8, JSON.stringify([bt, bi]));
    assert.strictEqual(await i.inputValue(), '3');
    // Esc cancela sin cambiar nada y cierra
    await i.fill('5'); await p.keyboard.press('Escape'); await fotograma();
    assert.ok(await p.locator('#pop').isHidden());
    assert.deepStrictEqual([...new Set((await estado()).nudos.map((n) => n.x))].sort((a, b) => a - b), [0, 3, 6, 9, 12]);
    await cota.click(); await fotograma();
    await i.fill('4'); await p.keyboard.press('Enter'); await fotograma();
    assert.ok(await p.locator('#pop').isHidden(), 'Intro aplica y cierra');
    const xs = [...new Set((await estado()).nudos.map((n) => n.x))].sort((a, b) => a - b);
    assert.deepStrictEqual(xs, [0, 3, 7, 10, 13]);
    assert.ok(await p.locator('#sv .ctt', { hasText: '4,00' }).count() >= 1);
    void clave;
  });

  await prueba('cota 0: el nudo pasa a la vertical del otro, la cota desaparece y la ventana se cierra', async () => {
    await cargar(0);   // A(0,0), B(4,0), C(2,2): cotas x 2 y 2
    const e0 = await estado();
    const A = nudoPorNombre(e0, 'A'), C0 = nudoPorNombre(e0, 'C');
    const cota = p.locator(`#sv [data-cota="kx:${A.id}:${C0.id}"], #sv [data-cota="kx:${C0.id}:${A.id}"]`).first();
    await cota.click(); await fotograma();
    const i = p.locator('#pop input[data-campo="cota"]');
    await i.click(); await i.fill('0'); await p.keyboard.press('Enter'); await fotograma();
    const xs = [...new Set((await estado()).nudos.map((n) => n.x))].sort((a, b) => a - b);
    assert.deepStrictEqual(xs, [0, 2]);
    assert.strictEqual(await p.locator('#sv [data-cota^="kx"]').count(), 1);
    const cerrada = await p.locator('#pop').isHidden();
    await p.keyboard.press('Escape'); await p.keyboard.press('Control+z'); await fotograma();
    assert.ok(cerrada, 'ventana cerrada');
  });

  await prueba('candado de cota: bloquea la cota y el desplazamiento del nudo en ese eje', async () => {
    const cand = p.locator('#sv .cand[data-cand^="kx"]').first();
    await cand.click(); await fotograma();
    assert.strictEqual((await estado()).bloqueos.length, 1);
    assert.ok(await p.locator('#sv .cand.on').count() === 1);
    const k = (await estado()).bloqueos[0];
    const B = porId(await estado(), k.b);
    // arrastrar B: solo cambia su y
    await p.evaluate(() => { EA.app.editor.iman = false; });
    const a = await pantalla(B.x, B.y), b = await pantalla(B.x + 1, B.y + 0.5);
    await arrastrar(a, b);
    const B2 = porId(await estado(), k.b);
    assert.strictEqual(B2.x, B.x);
    await p.keyboard.press('Control+z'); await fotograma();
    await p.evaluate(() => { EA.app.editor.iman = true; });
    await p.locator('#sv .cand.on').first().click(); await fotograma();
    assert.strictEqual((await estado()).bloqueos.length, 0);
  });

  await prueba('candado de nudo: el nudo no se arrastra y lo indica', async () => {
    const e = await estado();
    const n = e.nudos[e.nudos.length - 1];
    await p.evaluate((id) => EA.app.editor.seleccionar(id, true), n.id); await fotograma();
    await p.click(`#pop [data-candado="${n.id}"]`); await fotograma();
    assert.ok(porId(await estado(), n.id).bloqueado);
    await p.click('#pop [data-cerrar]');
    const a = await pantalla(n.x, n.y), b = await pantalla(n.x + 1, n.y + 1);
    await arrastrar(a, b);
    const m = porId(await estado(), n.id);
    assert.deepStrictEqual([m.x, m.y], [n.x, n.y]);
    assert.match(await p.textContent('#msgs'), /candado/);
    await p.click(`#lnudos [data-candado="${n.id}"]`); await fotograma();
    assert.ok(!porId(await estado(), n.id).bloqueado);
  });

  await prueba('una segunda carga en el mismo nudo sale girada; el giro se pega a las barras', async () => {
    await cargar(0);
    const e0 = await estado();
    const c0 = e0.cargas[0];
    const n = porId(e0, c0.nudo);
    await herramienta('carga'); await pulsar(n.x, n.y); await fotograma();
    const e = await estado();
    assert.strictEqual(e.cargas.length, e0.cargas.length + 1);
    const c1 = e.cargas[e.cargas.length - 1];
    assert.ok(Math.abs(c1.angulo - c0.angulo) >= 20, `${c1.angulo} y ${c0.angulo}`);
    // girar la nueva carga cerca de la dirección de una barra del nudo: se pega a ella
    const b = e.barras.find((x) => x.a === n.id || x.b === n.id);
    const o = porId(e, b.a === n.id ? b.b : b.a);
    const ang = Math.atan2(o.y - n.y, o.x - n.x) * 180 / Math.PI;   // carga en la dirección de la barra
    await p.click('#pop [data-cerrar]');
    await p.evaluate((id) => EA.app.editor.seleccionar(id, false), c1.id); await fotograma();
    const N = await pantalla(n.x, n.y);
    const asa = await p.locator(`#sv [data-asa="${c1.id}"] .asa-c`).boundingBox();
    const t = (ang + 3) * Math.PI / 180;    // tres grados de más: el imán la lleva a la barra
    await arrastrar({ x: asa.x + asa.width / 2, y: asa.y + asa.height / 2 }, { x: N.x - 70 * Math.cos(t), y: N.y + 70 * Math.sin(t) });
    const c2 = (await estado()).cargas.find((x) => x.id === c1.id);
    assert.ok(Math.abs(c2.angulo - ang) < 1e-6, `${c2.angulo} frente a ${ang}`);
  });

  await prueba('quitar un nudo al que llegan dos barras deja una barra recta', async () => {
    await vaciar();
    await herramienta('barra');
    await pulsar(0, 0); await pulsar(2, 1); await pulsar(4, 0);
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await fotograma();
    assert.strictEqual((await estado()).barras.length, 2);
    await pulsar(2, 1);
    await p.click('#pop [data-unir]'); await fotograma();
    const e = await estado();
    assert.strictEqual(e.nudos.length, 2);
    assert.strictEqual(e.barras.length, 1);
  });

  await prueba('el imán a la rejilla está en la barra de la vista', async () => {
    assert.ok(await p.locator('.fhd .bbar #iman').count() === 1);
  });

  // ---------- v.03 ----------

  await prueba('referencias al dibujar una barra: punto medio y perpendicular', async () => {
    await vaciar();
    await herramienta('barra');
    await pulsar(0, 0); await pulsar(4, 0);
    await p.keyboard.press('Escape');
    // nueva barra desde (1, 3) hasta el pie de la perpendicular sobre AB, cerca de (1, 0)
    await pulsar(1, 3);
    const q = await pantalla(1.08, 0.05);
    await p.mouse.move(q.x, q.y); await fotograma();
    assert.match(await p.textContent('#sv .coord'), /Perpendicular/);
    await p.mouse.click(q.x, q.y); await fotograma();
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await fotograma();
    let e = await estado();
    assert.ok(nudoEn(e, 1, 0), 'nudo en el pie de la perpendicular');
    // punto medio de la barra de (1, 0) a (4, 0): (2,5; 0)
    await herramienta('nudo');
    const m = await pantalla(2.56, 0.06);
    await p.mouse.move(m.x, m.y); await fotograma();
    assert.match(await p.textContent('#sv .coord'), /Punto medio/);
    await p.mouse.click(m.x, m.y); await fotograma();
    await p.keyboard.press('Escape');
    e = await estado();
    assert.ok(nudoEn(e, 2.5, 0), 'nudo en el punto medio');
  });

  await prueba('carga en ejes locales: perpendicular a la barra', async () => {
    await cargar(4);   // cubierta a dos aguas
    const e = await estado();
    const c = e.cargas[0];
    await p.evaluate((id) => EA.app.editor.seleccionar(id, true), c.id); await fotograma();
    await p.click(`#pop [data-ejes="l"]`); await fotograma();
    await p.click(`#pop [data-angloc="90"]`); await fotograma();
    const c2 = (await estado()).cargas[0];
    assert.ok(c2.refBarra);
    assert.ok(Math.abs(c2.angLocal - 90) < 1e-9);
    const dir = await p.evaluate((x) => EA.Modelo.direccionBarra(EA.app.doc.estado, x.refBarra, x.nudo), c2);
    assert.ok(Math.abs(((c2.angulo - dir - 90) % 360 + 540) % 360 - 180) < 1e-6);
    assert.ok(await p.locator('#sv text', { hasText: 'local' }).count() >= 1);
    await p.click(`#pop [data-ejes="g"]`); await fotograma();
    assert.ok(!(await estado()).cargas[0].refBarra);
  });

  await prueba('apoyo en ejes locales y con imán a las barras al girarlo', async () => {
    const e = await estado();
    const a = e.apoyos.find((x) => x.tipo === 'movil');
    await p.evaluate((id) => EA.app.editor.seleccionar(id, true), a.id); await fotograma();
    await p.click(`#pop [data-ejes="l"]`); await fotograma();
    await p.click(`#pop [data-angloc="90"]`); await fotograma();
    const a2 = (await estado()).apoyos.find((x) => x.id === a.id);
    assert.ok(a2.refBarra && Math.abs(a2.angLocal - 90) < 1e-9);
    await p.click(`#pop [data-ejes="g"]`); await fotograma();
    await p.click('#pop [data-cerrar]');
    // girar con el tirador cerca de la dirección de una barra: se pega a ella
    const n = porId(await estado(), a.nudo);
    const b = (await estado()).barras.find((x) => x.a === n.id || x.b === n.id);
    const o = porId(await estado(), b.a === n.id ? b.b : b.a);
    const dir = Math.atan2(o.y - n.y, o.x - n.x) * 180 / Math.PI;   // α = dir: suelo del lado contrario a la barra
    await p.evaluate((id) => EA.app.editor.seleccionar(id, false), a.id); await fotograma();
    const N = await pantalla(n.x, n.y);
    const asa = await p.locator(`#sv [data-asa="${a.id}"] .asa-c`).boundingBox();
    const t = (dir + 2.5) * Math.PI / 180;
    await arrastrar({ x: asa.x + asa.width / 2, y: asa.y + asa.height / 2 }, { x: N.x - 58 * Math.cos(t), y: N.y + 58 * Math.sin(t) });
    const a3 = (await estado()).apoyos.find((x) => x.id === a.id);
    assert.ok(Math.abs(((a3.angulo - dir) % 360 + 540) % 360 - 180) < 1e-6, `${a3.angulo} frente a ${dir}`);
  });

  await prueba('líneas guía: un nudo nuevo sobre otra barra a la altura del último nudo', async () => {
    await cargar(4);   // cubierta: D (2; 1,5) en el faldón izquierdo, la barra EC en el derecho
    const e0 = await estado();
    await herramienta('nudo');
    // nudo nuevo en el faldón izquierdo, en (1; 0,75)
    const q = await pantalla(1, 0.75);
    await p.mouse.click(q.x, q.y); await fotograma();
    let e = await estado();
    assert.ok(nudoEn(e, 1, 0.75), 'primer nudo sobre la barra');
    // en el faldón derecho (de C (8, 0) a E (6; 1,5)), a la altura 0,75 está x = 7
    const r = await pantalla(7.05, 0.78);
    await p.mouse.move(r.x, r.y); await fotograma();
    assert.match(await p.textContent('#sv .coord'), /misma y que/);
    assert.ok(await p.locator('#sv .ref-guia').count() >= 1);
    await p.mouse.click(r.x, r.y); await fotograma();
    await p.keyboard.press('Escape');
    e = await estado();
    assert.ok(nudoEn(e, 7, 0.75), 'segundo nudo a la misma altura');
    assert.strictEqual(e.nudos.length, e0.nudos.length + 2);
  });

  // ---------- Fase 2: motor de cálculo ----------

  await prueba('resultados: triángulo del enunciado (axiles, estados y reacciones)', async () => {
    await vaciar();
    await herramienta('barra');
    await pulsar(0, 0); await pulsar(8, 0); await pulsar(4, 3); await pulsar(0, 0);
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await fotograma();
    assert.match(await p.textContent('#res'), /mecanismo/);   // sin apoyos todavía
    await herramienta('fijo'); await pulsar(0, 0);
    await herramienta('movil'); await pulsar(8, 0);
    await herramienta('carga'); await pulsar(4, 3);
    await p.keyboard.press('Escape'); await fotograma();
    const t = await p.textContent('#res');
    assert.match(t, /AB\+6,67⊕ Tracción/);
    assert.match(t, /BC−8,33⊖ Compresión/);
    assert.match(t, /RAy.*5,00/s);
    assert.ok(await p.locator('#res .compr b.mal').count() === 0);
  });

  await prueba('los resultados se recalculan al mover un nudo y desaparecen si la estructura deja de ser válida', async () => {
    const antes = await p.textContent('#res');
    const a = await pantalla(4, 3), b = await pantalla(4, 4);
    await arrastrar(a, b);
    assert.notStrictEqual(await p.textContent('#res'), antes);
    assert.match(await p.textContent('#res'), /Tracción/);
    // quitar el apoyo móvil: mecanismo, sin resultados
    const e = await estado();
    const m = e.apoyos.find((x) => x.tipo === 'movil');
    await p.click(`#lapoyos [data-borrar="${m.id}"]`); await fotograma();
    assert.ok(await p.locator('#res table').count() === 0);
    assert.match(await p.textContent('#res'), /No se muestran resultados/);
    await p.keyboard.press('Control+z'); await fotograma();
    assert.ok(await p.locator('#res table').count() === 1);
  });

  // ---------- Fase 3: representación de resultados ----------

  const opcion = (k) => p.locator(`[data-res="${k}"]`).getAttribute('aria-pressed');

  await prueba('resultados en el dibujo: tracción, compresión y nulas con su marca, rótulo y leyenda', async () => {
    await cargar(1);   // ménsula: tiene barras nulas
    const r = await p.evaluate(() => EA.Calculo.calcular(EA.app.doc.estado));
    for (const x of r.barras) {
      const cls = await p.locator(`#sv .ob-barra[data-id="${x.id}"] line.barra`).getAttribute('class');
      assert.ok(cls.includes('est-' + x.estado), `${x.nombre}: ${cls}`);
    }
    const nulas = r.barras.filter((x) => x.estado === 'nulo').length;
    assert.ok(nulas > 0);
    assert.strictEqual(await p.locator('#sv .resultados .nula').count(), nulas, 'marca de barra nula');
    const vals = await p.locator('#sv text.nval').evaluateAll((l) => l.map((t) => t.firstChild.textContent));
    assert.ok(vals.some((t) => /^\+\d+,\d\d kN$/.test(t)) && vals.some((t) => /^−\d+,\d\d kN$/.test(t)) && vals.includes('0,00 kN'), vals.join(' | '));
    // el valor va debajo del nombre de su barra, con el mismo giro
    const pares = await p.evaluate(() => [...document.querySelectorAll('#sv text.nval')].map((v) => {
      const n = document.querySelector(`#sv text.nb[data-barra="${v.dataset.barra}"]`);
      return n ? [v.getAttribute('transform').split(' ')[0], n.getAttribute('transform').split(' ')[0]] : null;
    }).filter(Boolean));
    assert.ok(pares.length && pares.every(([a, b]) => a === b), JSON.stringify(pares));
    // sin valores no se escribe nada sobre las barras (los colores bastan)
    await p.click('[data-res="valores"]'); await fotograma();
    assert.strictEqual(await p.locator('#sv text.nval').count(), 0);
    await p.click('[data-res="valores"]'); await fotograma();
    assert.match(await p.textContent('#leyenda'), /Tracción.*Compresión.*Nula/s);
    assert.ok(await p.locator('#sv .reacciones .reac').count() > 0, 'flechas de reacción');
  });

  await prueba('los rótulos de resultados no se solapan con nombres, cotas, cargas ni otros rótulos', async () => {
    for (const i of [1, 2, 3, 4]) {
      await cargar(i);
      const cruces = await p.evaluate(() => {
        // rectángulos orientados de los textos (getBBox y su giro) y separación por ejes
        const rect = (t) => {
          const bb = t.getBBox();
          const m = /rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)/.exec(t.getAttribute('transform') || '');
          const a = m ? Number(m[1]) * Math.PI / 180 : 0, ox = m ? Number(m[2]) : 0, oy = m ? Number(m[3]) : 0;
          const cx0 = bb.x + bb.width / 2, cy0 = bb.y + bb.height / 2, c = Math.cos(a), s = Math.sin(a);
          return { cx: ox + (cx0 - ox) * c - (cy0 - oy) * s, cy: oy + (cx0 - ox) * s + (cy0 - oy) * c, hw: bb.width / 2 - 1, hh: bb.height / 2 - 1, ux: c, uy: s };
        };
        const cruzan = (R, Q) => {
          const ejes = (q) => [[q.ux, q.uy], [-q.uy, q.ux]];
          const pr = (q, x) => ({ m: q.cx * x[0] + q.cy * x[1], e: q.hw * Math.abs(q.ux * x[0] + q.uy * x[1]) + q.hh * Math.abs(-q.uy * x[0] + q.ux * x[1]) });
          return [...ejes(R), ...ejes(Q)].every((x) => { const a = pr(R, x), b = pr(Q, x); return Math.abs(a.m - b.m) < a.e + b.e; });
        };
        const res = [...document.querySelectorAll('#sv text.nval, #sv text.reac-t, #sv text.nb')];
        const otros = [...document.querySelectorAll('#sv text.nb, #sv text.ctt, #sv text.ldt, #sv text.angt, #sv .ob-nudo text, #sv text.nval, #sv text.reac-t')];
        const mal = [];
        res.forEach((a) => {
          const A = rect(a);
          otros.forEach((b) => {
            if (a === b || (a.dataset.barra && a.dataset.barra === b.dataset.barra)) return;
            if (cruzan(A, rect(b))) mal.push(`${a.firstChild.textContent} / ${b.firstChild.textContent}`);
          });
        });
        return mal;
      });
      assert.deepStrictEqual(cruces, [], 'ejemplo ' + i);
      // ningún valor se pierde: cada barra tiene su rótulo o aparece en la nota «Sin sitio…»
      const r = await p.evaluate(() => EA.Calculo.calcular(EA.app.doc.estado));
      const conRotulo = await p.locator('#sv text.nval').evaluateAll((l) => l.map((t) => t.dataset.barra));
      const nota = (await p.locator('#sv .nota-res').count()) ? await p.textContent('#sv .nota-res') : '';
      r.barras.forEach((x) => assert.ok(conRotulo.includes(x.id) || nota.includes(x.nombre) || /valores sin sitio/.test(nota), `${x.nombre} en el ejemplo ${i}`));
    }
    // la barra seleccionada se rotula siempre
    await p.setViewportSize({ width: 700, height: 700 }); await fotograma(); await p.click('#bfit'); await fotograma();
    const sinSitio = await p.evaluate(() => { const ids = new Set([...document.querySelectorAll('#sv text.nval')].map((t) => t.dataset.barra)); return EA.app.doc.estado.barras.filter((b) => !ids.has(b.id)).map((b) => b.id); });
    if (sinSitio.length) {
      await p.evaluate((id) => EA.app.editor.seleccionar(id, false), sinSitio[0]); await fotograma();
      assert.strictEqual(await p.locator(`#sv text.nval[data-barra="${sinSitio[0]}"]`).count(), 1, 'rótulo de la seleccionada');
      await p.keyboard.press('Escape');
    }
    await p.setViewportSize(TAM); await fotograma();
  });

  await prueba('tabla ↔ dibujo: pulsar una fila destaca la barra y pulsar la barra destaca la fila', async () => {
    await cargar(4);
    const antes = JSON.stringify(await estado());
    const fila = p.locator('#res tr[data-barra]').nth(3);
    const id = await fila.getAttribute('data-barra');
    await fila.click(); await fotograma();
    assert.strictEqual(await p.evaluate(() => EA.app.editor.seleccion), id);
    assert.strictEqual(await p.locator(`#sv .ob-barra.sel[data-id="${id}"]`).count(), 1);
    assert.ok((await p.locator(`#res tr[data-barra="${id}"]`).getAttribute('class')).includes('sel'));
    // con el teclado
    const otra = p.locator('#res tr[data-barra]').nth(5);
    const id2 = await otra.getAttribute('data-barra');
    await otra.focus(); await p.keyboard.press('Enter'); await fotograma();
    assert.strictEqual(await p.evaluate(() => EA.app.editor.seleccion), id2);
    // desde el dibujo
    await p.keyboard.press('Escape'); await fotograma();
    const b = (await estado()).barras[0];
    const e = await estado();
    const A = e.nudos.find((n) => n.id === b.a), B = e.nudos.find((n) => n.id === b.b);
    const q = await pantalla(A.x + (B.x - A.x) * 0.3, A.y + (B.y - A.y) * 0.3);
    await p.mouse.click(q.x, q.y); await fotograma();
    assert.strictEqual(await p.evaluate(() => EA.app.editor.seleccion), b.id);
    assert.ok((await p.locator(`#res tr[data-barra="${b.id}"]`).getAttribute('class')).includes('sel'));
    assert.strictEqual(JSON.stringify(await estado()), antes, 'la geometría no cambia');
    await p.keyboard.press('Escape'); await fotograma();
  });

  await prueba('opciones: colores, valores y grosor por separado; ocultar quita todos los resultados', async () => {
    await cargar(4);
    assert.strictEqual(await opcion('grosor'), 'false');
    await p.click('[data-res="grosor"]'); await fotograma();
    const anchos = await p.locator('#sv line.barra').evaluateAll((l) => l.map((x) => parseFloat(x.style.strokeWidth)));
    assert.ok(anchos.every((w) => w >= 2.5 && w <= 13) && new Set(anchos).size > 1, anchos.join());
    await p.click('[data-res="grosor"]'); await fotograma();
    await p.click('[data-res="colores"]'); await fotograma();
    assert.strictEqual(await p.locator('#sv line.est-traccion, #sv line.est-compresion').count(), 0);
    assert.ok(await p.locator('#sv text.nval').count() > 0, 'quedan los valores con su signo');
    await p.click('[data-res="valores"]'); await fotograma();
    assert.strictEqual(await p.locator('#sv text.nval').count(), 0);
    await p.click('[data-res="colores"]'); await p.click('[data-res="valores"]'); await fotograma();
    // ocultar todo
    const barras = await p.locator('#sv .ob-barra').count();
    await p.click('[data-res="mostrar"]'); await fotograma();
    assert.strictEqual(await p.locator('#sv .resultados').count(), 0);
    assert.strictEqual(await p.locator('#sv [class*="est-"]').count(), 0);
    assert.strictEqual(await p.locator('#res table').count(), 0);
    assert.doesNotMatch(await p.textContent('#res'), /ΣF|kN/);
    assert.strictEqual((await p.textContent('#leyenda')).trim(), '');
    assert.strictEqual(await p.locator('#sv .ob-barra').count(), barras, 'la estructura sigue a la vista');
    assert.ok(await p.locator('#sv .ob-carga').count() > 0 && await p.locator('#sv .ob-apoyo').count() > 0);
    await p.click('[data-res="mostrar"]'); await fotograma();
    assert.ok(await p.locator('#sv .resultados').count() >= 1 && await p.locator('#res table').count() === 1);
  });

  await prueba('equilibrio global: ecuaciones en el orden de la aplicación de diagramas y croquis', async () => {
    await cargar(4);
    const t = await p.textContent('#res');
    const iM = t.indexOf('ΣMA = 0'), iY = t.indexOf('ΣFy = 0'), iX = t.indexOf('ΣFx = 0');
    assert.ok(iM >= 0 && iM < iY && iY < iX, 'ΣM, ΣFy, ΣFx');
    assert.match(t, /RC = 12,85 kN/);
    assert.match(t, /Comprobación: ΣM/);
    assert.match(t, /RAx = −9,42 kN · hacia la izquierda/);
    assert.ok(await p.locator('#res .paso svg.croquis').count() >= 4, 'un esquema en cada paso');
    assert.strictEqual(await p.locator('#res .pasof .mpt').evaluateAll((l) => l.filter((x) => !x.closest('.rv-plan')).length), 2, 'monigote en ΣM y en la comprobación');
    assert.ok(await p.locator('#res .pasof .cr-k').count() > 0, 'reacciones ya calculadas en violeta');
    assert.strictEqual(await p.locator('#res .esqfinal svg.croquis').count(), 1);
    assert.match(await p.textContent('#res .esqfinal'), /RC = 12,85 kN/);
    assert.ok(await p.locator('#res .esqfinal .cr-ctt').count() > 0, 'cotas en el esquema final');
    assert.strictEqual(await p.locator('#res .conv').count(), 1, 'criterio de signos');
  });

  await prueba('cercha triarticulada: reacciones separando la estructura por la rótula, con sus esquemas', async () => {
    await cargar(5);
    const t = await p.textContent('#res');
    assert.match(t, /Hay r = 4 reacciones y solo tres ecuaciones/);
    assert.match(t, /Rótula en F: ΣMF = 0 con las fuerzas de la subestructura de la derecha/);
    assert.ok(await p.locator('#res .pasof svg.croquis .cr-bd').count() > 0, 'la otra parte a trazos');
    assert.ok(await p.locator('#res .pasof svg.croquis .cr-art').count() > 0, 'rótula marcada');
    assert.strictEqual(await p.locator('#res .eq.res').count() >= 4, true);
    assert.match(t, /Comprobación: ΣM/);
    assert.match(await p.textContent('#res .esqfinal'), /RDx = 17,00 kN/);
  });

  await prueba('cota total: el cambio se reparte entre las cotas parciales (Warren de 12 a 14 m)', async () => {
    await cargar(3);
    const tot = p.locator('#sv [data-cota^="kx"]').last();
    await tot.locator('rect').click(); await fotograma();
    const inp = p.locator('#pop input[data-campo="cota"]');
    assert.match(await inp.getAttribute('aria-label'), /Distancia AD/);
    await inp.fill('14'); await inp.press('Enter'); await fotograma();
    const xs = (await estado()).nudos.map((n) => n.x).sort((a, b) => a - b);
    const dif = xs.slice(1).map((x, i) => x - xs[i]);
    assert.ok(dif.length === 6 && dif.every((d) => Math.abs(d - 14 / 6) < 1e-5), dif.join());
    await p.keyboard.press('Control+z'); await fotograma();
    // la rueda sobre el cuadro cambia la cota en vivo
    await tot.locator('rect').click(); await fotograma();
    const v0 = Number((await inp.inputValue()).replace(',', '.'));
    const bi = await inp.boundingBox();
    await p.mouse.move(bi.x + bi.width / 2, bi.y + bi.height / 2); await p.mouse.wheel(0, -100); await fotograma();
    const v1 = Number((await inp.inputValue()).replace(',', '.'));
    assert.ok(Math.abs(v1 - v0 - 0.05) < 1e-9, `paso de 0,05 m: ${v0} → ${v1}`);
    // el paso no depende del imán
    await p.evaluate(() => { EA.app.editor.iman = !EA.app.editor.iman; });
    await p.mouse.wheel(0, 100); await fotograma();
    const v2 = Number((await inp.inputValue()).replace(',', '.'));
    await p.evaluate(() => { EA.app.editor.iman = !EA.app.editor.iman; });
    assert.ok(Math.abs(v1 - v2 - 0.05) < 1e-9, `con el imán cambiado: ${v1} → ${v2}`);
    await p.mouse.wheel(0, -100); await fotograma();
    await p.keyboard.press('Enter'); await fotograma();
    const xs2 = (await estado()).nudos.map((n) => n.x);
    assert.ok(Math.abs(Math.max(...xs2) - Math.min(...xs2) - v1) < 1e-6, 'la rueda cambia la luz total');
    assert.ok(await p.locator('#pop').isHidden());
    await p.keyboard.press('Control+z'); await fotograma();
  });

  await prueba('la ventana flotante se arrastra por su título', async () => {
    await cargar(0);
    const e = await estado();
    const q = await pantalla(e.nudos[0].x, e.nudos[0].y);
    await p.mouse.click(q.x, q.y); await fotograma();
    const t = await p.locator('#pop .pt').boundingBox();
    const antes = await p.locator('#pop').boundingBox();
    await p.mouse.move(t.x + 20, t.y + 8); await p.mouse.down();
    await p.mouse.move(t.x + 80, t.y - 44, { steps: 5 }); await p.mouse.up(); await fotograma();
    const despues = await p.locator('#pop').boundingBox();
    assert.ok(Math.abs(despues.x - antes.x - 60) < 3 && Math.abs(despues.y - antes.y + 52) < 3, JSON.stringify([antes, despues]));
    // puede salir del recuadro del dibujo
    const t2 = await p.locator('#pop .pt').boundingBox();
    await p.mouse.move(t2.x + 20, t2.y + 8); await p.mouse.down();
    await p.mouse.move(t2.x + 620, t2.y + 8, { steps: 5 }); await p.mouse.up(); await fotograma();
    const fig = await p.locator('.fig').first().boundingBox(), fuera = await p.locator('#pop').boundingBox();
    assert.ok(fuera.x + fuera.width > fig.x + fig.width + 50, JSON.stringify([fig, fuera]));
    assert.match(await p.textContent('#pop'), /x|y/);
    assert.strictEqual(JSON.stringify(await estado()), JSON.stringify(e), 'mover la ventana no cambia la estructura');
    await p.click('#pop [data-cerrar]'); await fotograma();
  });

  await prueba('doble clic con la rueda encuadra el dibujo', async () => {
    await cargar(2);
    await p.click('#bzi'); await p.click('#bzi'); await fotograma();
    const k0 = await p.evaluate(() => EA.app.editor.vista.k);
    const c = await centro('#sv');
    await p.mouse.click(c.x, c.y, { button: 'middle' }); await p.mouse.click(c.x, c.y, { button: 'middle' }); await fotograma();
    const k1 = await p.evaluate(() => EA.app.editor.vista.k);
    await p.click('#bfit'); await fotograma();
    const k2 = await p.evaluate(() => EA.app.editor.vista.k);
    assert.ok(Math.abs(k1 - k2) < 1e-9 && Math.abs(k0 - k2) > 1e-6, [k0, k1, k2].join());
  });

  await prueba('tramo recto: dos nudos (o una barra) fijan la recta y los nudos pulsados pasan a ella', async () => {
    await cargar(1);   // ménsula: A-B-E y C-D-E en línea
    const nd = async (nom) => (await estado()).nudos.find((n) => n.nombre === nom);
    const col = (e, a, b, c) => { const [P, Q, R] = [a, b, c].map((k) => e.nudos.find((n) => n.nombre === k)); return Math.abs((Q.x - P.x) * (R.y - P.y) - (Q.y - P.y) * (R.x - P.x)) < 1e-6; };
    const n0 = (await estado()).nudos.length;
    const B = await nd('B'), C = await nd('C');
    await p.evaluate(([b, c]) => { EA.app.doc.aplicar((e) => EA.Modelo.moverNudo(e, b, 2.5, 0.5)); EA.app.doc.aplicar((e) => EA.Modelo.moverNudo(e, c, 0, 1.5)); }, [B.id, C.id]);
    await p.evaluate(() => EA.app.editor.dibujarYa());
    await herramienta('recto');
    // 1) recta A–E; se pulsa B
    let q = await pantalla(0, 0); await p.mouse.click(q.x, q.y);
    q = await pantalla(4, 2); await p.mouse.click(q.x, q.y); await fotograma();
    assert.strictEqual(await p.locator('#sv .recto-linea').count(), 1);
    q = await pantalla(2.5, 0.5); await p.mouse.click(q.x, q.y); await fotograma();
    let e = await estado();
    assert.ok(col(e, 'A', 'B', 'E'), 'A, B y E en línea');
    // 2) Esc borra la referencia; recta D–E; se pulsa C
    await p.keyboard.press('Escape'); await fotograma();
    assert.strictEqual(await p.locator('#sv .recto-ref').count(), 0);
    q = await pantalla(2, 2); await p.mouse.click(q.x, q.y);
    q = await pantalla(4, 2); await p.mouse.click(q.x, q.y);
    q = await pantalla(0, 1.5); await p.mouse.click(q.x, q.y); await fotograma();
    e = await estado();
    const c = e.nudos.find((n) => n.nombre === 'C');
    assert.ok(Math.abs(c.x) < 1e-6 && Math.abs(c.y - 2) < 1e-6, JSON.stringify(c));
    assert.strictEqual(e.nudos.length, n0, 'no se borra ningún nudo');
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await fotograma();
    assert.strictEqual(await p.evaluate(() => EA.app.editor.herramienta), 'sel');
  });

  await prueba('selección múltiple: Ctrl+clic, Mayús+clic y rectángulo; el cordón se mueve entero', async () => {
    await cargar(3);   // Warren: cordón inferior A-B-C-D (y = 0), superior E-F-G (y = 3)
    const e0 = await estado();
    const id = (a, b) => { const A = nudoPorNombre(e0, a), B = nudoPorNombre(e0, b); return e0.barras.find((k) => (k.a === A.id && k.b === B.id) || (k.a === B.id && k.b === A.id)).id; };
    const medio = async (a, b) => { const A = nudoPorNombre(e0, a), B = nudoPorNombre(e0, b); return pantalla((A.x + B.x) / 2, (A.y + B.y) / 2); };
    // Ctrl+clic en EF y Mayús+clic en FG
    let q = await medio('E', 'F'); await p.keyboard.down('Control'); await p.mouse.click(q.x, q.y); await p.keyboard.up('Control');
    q = await medio('F', 'G'); await p.keyboard.down('Shift'); await p.mouse.click(q.x, q.y); await p.keyboard.up('Shift'); await fotograma();
    assert.deepStrictEqual((await p.evaluate(() => EA.app.editor.multi)).sort(), [id('E', 'F'), id('F', 'G')].sort());
    assert.strictEqual(await p.locator('#sv .ob-barra.sel').count(), 2);
    assert.ok(await p.locator('#pop').isHidden(), 'sin ventana');
    assert.match(await p.textContent('#sv .multi-t'), /2 barras/);
    // arrastrar EF 1 m hacia arriba: E, F y G suben juntos; el cordón inferior no se mueve
    q = await medio('E', 'F'); const q2 = await pantalla(((nudoPorNombre(e0, 'E').x + nudoPorNombre(e0, 'F').x) / 2), 4);
    await arrastrar(q, q2);
    let e = await estado();
    ['E', 'F', 'G'].forEach((n) => assert.ok(Math.abs(nudoPorNombre(e, n).y - nudoPorNombre(e0, n).y - 1) < 1e-9 && nudoPorNombre(e, n).x === nudoPorNombre(e0, n).x, n));
    ['A', 'B', 'C', 'D'].forEach((n) => assert.strictEqual(nudoPorNombre(e, n).y, 0, n));
    // un solo paso de deshacer
    await p.keyboard.press('Control+z'); await fotograma();
    e = await estado();
    assert.strictEqual(nudoPorNombre(e, 'E').y, nudoPorNombre(e0, 'E').y);
    // Ctrl+clic otra vez quita una barra; Esc deselecciona
    q = await medio('F', 'G'); await p.keyboard.down('Control'); await p.mouse.click(q.x, q.y); await p.keyboard.up('Control'); await fotograma();
    assert.deepStrictEqual(await p.evaluate(() => EA.app.editor.multi), [id('E', 'F')]);
    await p.keyboard.press('Escape'); await fotograma();
    assert.strictEqual(await p.evaluate(() => EA.app.editor.multi.length), 0);
    // Mayús+arrastrar el fondo: rectángulo alrededor del cordón inferior
    const a = await pantalla(-1, 1.2), b = await pantalla(13, -0.3);
    await p.keyboard.down('Shift'); await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let i = 1; i <= 8; i += 1) await p.mouse.move(a.x + (b.x - a.x) * i / 8, a.y + (b.y - a.y) * i / 8);
    assert.strictEqual(await p.locator('#sv .multi-rect').count(), 1, 'se ve el rectángulo');
    await p.mouse.up(); await p.keyboard.up('Shift'); await fotograma();
    const m = (await p.evaluate(() => EA.app.editor.multi)).sort();
    assert.deepStrictEqual(m, [id('A', 'B'), id('B', 'C'), id('C', 'D')].sort());
    // flechas: el grupo entero
    await p.keyboard.press('ArrowRight'); await fotograma();
    e = await estado();
    ['A', 'B', 'C', 'D'].forEach((n) => assert.ok(Math.abs(nudoPorNombre(e, n).x - nudoPorNombre(e0, n).x - 0.1) < 1e-9, n));
    assert.strictEqual(nudoPorNombre(e, 'E').x, nudoPorNombre(e0, 'E').x);
    await p.keyboard.press('Control+z'); await p.keyboard.press('Escape'); await fotograma();
    // botón de selección múltiple: clics sin teclas
    await p.click('#bmsel');
    q = await medio('E', 'F'); await p.mouse.click(q.x, q.y);
    q = await medio('A', 'B'); await p.mouse.click(q.x, q.y); await fotograma();
    assert.strictEqual(await p.evaluate(() => EA.app.editor.multi.length), 2);
    await p.click('#bmsel'); await p.keyboard.press('Escape'); await fotograma();
    assert.strictEqual(await p.getAttribute('#bmsel', 'aria-pressed'), 'false');
    // Ctrl+A selecciona todas las barras
    await p.locator('#sv').focus().catch(() => {});
    await p.keyboard.press('Control+a'); await fotograma();
    assert.strictEqual(await p.evaluate(() => EA.app.editor.multi.length), e0.barras.length);
    await p.keyboard.press('Escape'); await fotograma();
  });

  // ---------- Fase 4: método de los nudos ----------
  const color = (sel, prop) => p.evaluate(([s0, pr]) => { const el = document.querySelector(s0); return el ? getComputedStyle(el)[pr] : null; }, [sel, prop]);
  const colorVar = (v) => p.evaluate((v0) => { const d = document.createElement('div'); d.style.color = `var(${v0})`; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; }, v);

  await prueba('método de los nudos: pasos, esquema numerado, cargas en verde azulado, reacciones en violeta y polígono', async () => {
    await cargar(3);
    const n = await p.$$eval('#nudos .nd-paso', (l) => l.length);
    const e0 = await estado();
    assert.strictEqual(n, e0.nudos.length);
    assert.strictEqual(await p.$$eval('#nudos .ndesq .rv-real a.cr-ord', (l) => l.length), e0.nudos.length);
    assert.match(await p.textContent('#nudos .nd-paso h4'), /^1\. Nudo A: dos incógnitas/);
    assert.strictEqual(await color('#nudos .rv-real .nd-sk line.nd-l', 'stroke'), await colorVar('--ld'));
    assert.strictEqual(await color('#nudos .rv-real .nd-sk line.nd-k', 'stroke'), await colorVar('--p'));
    assert.strictEqual(await color('#nudos .rv-real .nd-sk line.nd-u', 'stroke'), await colorVar('--cN'));
    assert.strictEqual(await color('#nudos .rv-real .nd-sk line.nd-u', 'strokeDasharray'), '5px, 3px');
    assert.ok(await p.$$eval('#nudos .nd-pol svg', (l) => l.length) >= n - 1, 'polígono de fuerzas en cada paso');
    assert.match(await p.textContent('#nudos .nd-paso:last-of-type'), /Como cierra el último nudo, la resolución es correcta/);
    // el planteamiento no se ve sin ocultar
    assert.strictEqual(await color('#nudos .rv-plan', 'display'), 'none');
  });

  await prueba('orden alternativo: al elegir otro nudo la secuencia se rehace; se vuelve al automático', async () => {
    await cargar(3);
    const antes = await p.$$eval('#nudos .nd-paso', (l) => l.map((d) => d.dataset.nudo));
    const chip = p.locator('#nudos .nd-paso').nth(1).locator('.nd-chip').first();
    const elegido = await chip.getAttribute('data-nudo');
    await chip.click(); await fotograma();
    const despues = await p.$$eval('#nudos .nd-paso', (l) => l.map((d) => d.dataset.nudo));
    assert.strictEqual(despues[0], antes[0], 'el paso anterior se mantiene');
    assert.strictEqual(despues[1], elegido, 'el nudo elegido pasa a ese paso');
    assert.notDeepStrictEqual(despues, antes);
    assert.strictEqual(despues.length, antes.length);
    assert.match(await p.textContent('#nudos #nd-paso-1 h4'), /elegido por ti/);
    assert.match(await p.textContent('#nudos .nd-paso:last-of-type'), /Como cierra el último nudo/);
    await p.click('#ndauto'); await fotograma();
    assert.deepStrictEqual(await p.$$eval('#nudos .nd-paso', (l) => l.map((d) => d.dataset.nudo)), antes);
    assert.strictEqual(await p.$('#ndauto'), null);
  });

  await prueba('esquema numerado ↔ pasos ↔ dibujo: un número lleva a su paso y marca el nudo', async () => {
    await cargar(3);
    await p.click('#nudos .ndesq .rv-real a.cr-ord[data-paso="3"]'); await fotograma();
    const id = await p.getAttribute('#nd-paso-3', 'data-nudo');
    assert.strictEqual(await p.evaluate(() => EA.app.editor.seleccion), id);
    assert.ok(await p.$eval('#nd-paso-3', (d) => d.classList.contains('sel')));
    await p.keyboard.press('Escape'); await fotograma();
  });

  await prueba('ocultar resultados: nada se delata (dibujo, colores, sentidos, polígono) y se descubre uno a uno', async () => {
    await cargar(5);
    assert.ok(await p.$('#sv g.resultados'));
    await p.check('#ocultar'); await fotograma();
    assert.ok(await p.evaluate(() => document.body.classList.contains('hideres')));
    assert.ok(await p.isChecked('#ocultar3'), 'las dos casillas a la vez');
    // dibujo de la estructura sin resultados (ni colores ni grosores ni reacciones) y sin leyenda
    assert.strictEqual(await p.$('#sv g.resultados'), null);
    assert.strictEqual(await p.$('#sv .reac-t'), null);
    assert.strictEqual(await p.$$eval('#sv .est-traccion, #sv .est-compresion', (l) => l.length), 0);
    assert.strictEqual((await p.textContent('#leyenda')).trim(), '');
    // texto tapado y sin su color (tracción, compresión)
    const sel = '#nudos .ndres td.est-t .rv';
    assert.match(await color(sel, 'filter'), /blur/);
    assert.strictEqual(await color(sel, 'color'), await colorVar('--mut'));
    assert.match(await color('#res td.v .rv', 'filter'), /blur/);
    assert.match(await color('#nudos .nd-paso .eq .rv', 'filter'), /blur/);
    // figuras: el planteamiento a la vista; la real, el polígono y el esquema final, ocultos
    assert.strictEqual(await color('#nudos .nd-paso .rv-real', 'display'), 'none');
    assert.strictEqual(await color('#nudos .nd-paso .rv-plan', 'display'), 'block');
    assert.strictEqual(await color('#nudos .nd-pol svg', 'visibility'), 'hidden');
    assert.strictEqual(await color('#res .esqfinal svg', 'visibility'), 'hidden');
    // (las cotas y las componentes de las cargas son datos, no resultados)
    const planTxt = await p.$$eval('#nudos .rv-plan, #res .rv-plan', (l) => l.map((d) => { const c = d.cloneNode(true); c.querySelectorAll('.sc-ct, .cr-lt.sc-compt').forEach((x) => x.remove()); return c.textContent; }).join(' '));
    assert.doesNotMatch(planTxt.replace(/[\d,]+°/g, ''), /\d,\d\d/, 'ningún valor en los planteamientos');
    // se descubre uno a uno
    await p.click('#nudos #nd-paso-0 .eq.res .rv'); await fotograma();
    assert.strictEqual(await color('#nudos #nd-paso-0 .eq.res .rv', 'filter'), 'none');
    assert.match(await color('#nudos #nd-paso-1 .eq.res .rv', 'filter'), /blur/);
    await p.click('#nudos #nd-paso-0 .rvw'); await fotograma();
    assert.strictEqual(await color('#nudos #nd-paso-0 .rv-real', 'display'), 'block');
    await p.click('#nudos #nd-paso-0 .nd-pol'); await fotograma();
    assert.strictEqual(await color('#nudos #nd-paso-0 .nd-pol svg', 'visibility'), 'visible');
    // los resultados descubiertos se mantienen al pulsar una opción del dibujo
    await p.click('[data-res="grosor"]'); await fotograma();
    assert.strictEqual(await color('#nudos #nd-paso-0 .eq.res .rv', 'filter'), 'none');
    await p.click('[data-res="grosor"]'); await fotograma();
    // al quitar la opción todo vuelve
    await p.uncheck('#ocultar3'); await fotograma();
    assert.ok(!(await p.isChecked('#ocultar')));
    assert.ok(await p.$('#sv g.resultados'));
    assert.strictEqual(await color('#nudos #nd-paso-1 .eq.res .rv', 'filter'), 'none');
  });

  await prueba('«Mostrar» apagado también oculta el método de los nudos', async () => {
    await p.click('[data-res="mostrar"]'); await fotograma();
    assert.match(await p.textContent('#nudos'), /Resultados ocultos/);
    await p.click('[data-res="mostrar"]'); await fotograma();
    assert.ok(await p.$('#nudos .nd-paso'));
  });

  // ---------- v.10: método de las secciones ----------
  const metodo = async (m) => { await p.click(`.metsel [data-metodo="${m}"]`); await fotograma(); };
  const barraCorte = async (n) => { await p.click(`#secciones g.sc-b[aria-label^="Barra ${n}"]`); await fotograma(); };
  const visible = (sel) => p.evaluate((s0) => { const el = document.querySelector(s0); return !!el && el.getClientRects().length > 0; }, sel);
  const textos = (sel) => p.$$eval(sel, (l) => l.map((d) => d.textContent.trim()));

  await prueba('selector de método: Nudos por defecto, Secciones y Ambos', async () => {
    await cargar(3);
    assert.strictEqual(await p.getAttribute('.metsel [data-metodo="nudos"]', 'aria-pressed'), 'true');
    assert.ok(await visible('#nudos .nd-paso'));
    assert.ok(!(await visible('#secciones .scplan')));
    await metodo('secciones');
    assert.ok(!(await visible('#nudos .nd-paso')));
    assert.ok(await visible('#secciones .scplan'));
    assert.strictEqual(await p.getAttribute('.metsel [data-metodo="secciones"]', 'aria-pressed'), 'true');
    assert.strictEqual(await p.getAttribute('.metsel [data-metodo="nudos"]', 'aria-pressed'), 'false');
    assert.strictEqual(await p.getAttribute('#ndsec', 'data-metodo'), 'secciones', 'el apartado no pierde su marca');
    await metodo('ambos');
    assert.ok(await visible('#nudos .nd-paso'));
    assert.ok(await visible('#secciones .scplan'));
    await metodo('nudos');
  });

  await prueba('corte de la Warren: faltan barras, pasos de Ritter, monigote, colores y contraste', async () => {
    await cargar(3);
    await metodo('secciones');
    assert.match(await p.textContent('#secciones .scctl'), /Faltan 3/);
    const e0 = await estado(), sel0 = await p.evaluate(() => EA.app.editor.seleccion);
    await barraCorte('BC');
    assert.match(await p.textContent('#secciones .scctl'), /1\. BC.*Faltan 2/s);
    await barraCorte('EF');
    assert.match(await p.textContent('#secciones .scctl'), /Falta 1\./);
    assert.strictEqual(await p.$('#secciones .sc-paso'), null);
    await barraCorte('BF');
    assert.doesNotMatch(await p.textContent('#secciones .scctl'), /Falta/);
    assert.strictEqual(await p.$$eval('#secciones .sc-paso', (l) => l.length), 3);
    assert.match(await p.textContent('#secciones .scpasos h3'), /Corte por BC, EF y BF/);
    // la parte propuesta es la más sencilla y está marcada
    assert.strictEqual(await p.$$eval('#secciones .scparte button', (l) => l.length), 2);
    assert.match(await p.textContent('#secciones .scparte button[aria-pressed="true"]'), /más sencilla/);
    // un paso por incógnita, momentos respecto a un nudo, monigote, cotas y colores
    const h4 = await textos('#secciones .sc-paso h4');
    assert.ok(h4.every((t) => /momentos respecto a|proyección/.test(t)), h4.join(' | '));
    assert.strictEqual(await p.$$eval('#secciones .sc-paso .sc-sk', (l) => l.filter((s) => s.querySelector('.mono')).length), h4.filter((t) => /momentos/.test(t)).length);
    assert.ok(await p.$('#secciones .sc-sk .sc-cota'));
    assert.strictEqual(await color('#secciones .sc-sk line.nd-u', 'stroke'), await colorVar('--cN'));
    assert.strictEqual(await color('#secciones .sc-sk line.nd-u', 'strokeDasharray'), '5px, 3px');
    assert.strictEqual(await color('#secciones .sc-sk line.cr-l', 'stroke'), await colorVar('--ld'));
    assert.strictEqual(await color('#secciones .sc-sk line.cr-k', 'stroke'), await colorVar('--p'));
    assert.match(await p.textContent('#secciones .scpasos'), /Despeje/);
    assert.match(await p.textContent('#secciones .scpasos'), /coinciden con el cálculo global de la estructura ✓/);
    assert.doesNotMatch(await p.textContent('#secciones .scpasos'), /método de los nudos ✓/, 'sin «Ambos» no se contrasta con los nudos');
    assert.strictEqual(await p.$$eval('#secciones .scpasos .okc', (l) => l.length), 3, 'ΣFx, ΣFy y ΣM se cumplen');
    // el editor no se entera: ni cambia la estructura ni la selección
    assert.deepStrictEqual(await estado(), e0);
    assert.strictEqual(await p.evaluate(() => EA.app.editor.seleccion), sel0);
  });

  await prueba('cuarta barra: se rechaza con aviso; quitar una barra y «Nuevo corte»', async () => {
    await barraCorte('AB');
    assert.match(await p.textContent('#secciones .sc-aviso'), /como máximo tres barras/);
    assert.strictEqual(await p.$$eval('#secciones g.sc-b.on', (l) => l.length), 3);
    assert.strictEqual(await p.$$eval('#secciones .sc-paso', (l) => l.length), 3, 'el corte sigue resuelto');
    await barraCorte('BF');
    assert.match(await p.textContent('#secciones .scctl'), /Falta 1\./);
    assert.strictEqual(await p.$('#secciones .sc-paso'), null);
    await barraCorte('AB');
    assert.match(await p.textContent('#secciones .sc-motivo'), /.+/, 'un corte no válido dice por qué');
    assert.strictEqual(await p.$('#secciones .scpasos'), null, 'y no da resultados');
    await p.click('#scnuevo'); await fotograma();
    assert.match(await p.textContent('#secciones .scctl'), /Faltan 3/);
    assert.strictEqual(await p.$$eval('#secciones g.sc-b.on', (l) => l.length), 0);
    for (const n of ['BC', 'EF', 'BF']) await barraCorte(n);
    assert.strictEqual(await p.$$eval('#secciones .sc-paso', (l) => l.length), 3);
  });

  await prueba('cambiar de parte: mismos esfuerzos y otra ecuación; el teclado también sirve', async () => {
    const res = await textos('#secciones .eq.res .rv');
    const eq0 = await textos('#secciones .sc-paso .eq');
    await p.click('#secciones .scparte button[aria-pressed="false"]'); await fotograma();
    assert.doesNotMatch(await p.textContent('#secciones .scparte button[aria-pressed="true"]'), /más sencilla/);
    assert.deepStrictEqual(await textos('#secciones .eq.res .rv'), res, 'los esfuerzos no dependen de la parte');
    assert.notDeepStrictEqual(await textos('#secciones .sc-paso .eq'), eq0);
    assert.strictEqual(await p.$$eval('#secciones .scfig g.sc-b.fuera', (l) => l.length) > 0, true, 'la otra parte, a trazos');
    await p.click('#secciones .scparte button[aria-pressed="false"]'); await fotograma();
    assert.deepStrictEqual(await textos('#secciones .sc-paso .eq'), eq0);
    // con el teclado: Intro sobre una barra la quita
    await p.focus('#secciones g.sc-b[aria-label^="Barra BF"]'); await p.keyboard.press('Enter'); await fotograma();
    assert.match(await p.textContent('#secciones .scctl'), /Falta 1\./);
    await p.focus('#secciones g.sc-b[aria-label^="Barra BF"]'); await p.keyboard.press(' '); await fotograma();
    assert.strictEqual(await p.$$eval('#secciones .sc-paso', (l) => l.length), 3);
  });

  await prueba('al cambiar de método se conservan el corte, la parte y el orden elegido en los nudos', async () => {
    await p.click('#secciones .scparte button[aria-pressed="false"]'); await fotograma();
    const parte = await p.textContent('#secciones .scparte button[aria-pressed="true"]');
    await metodo('nudos');
    const chip = p.locator('#nudos .nd-paso').nth(1).locator('.nd-chip').first();
    await chip.click(); await fotograma();
    const orden = await p.$$eval('#nudos .nd-paso', (l) => l.map((d) => d.dataset.nudo));
    await metodo('secciones');
    assert.strictEqual(await p.textContent('#secciones .scparte button[aria-pressed="true"]'), parte);
    assert.strictEqual(await p.$$eval('#secciones g.sc-b.on', (l) => l.length), 3);
    await metodo('ambos');
    assert.deepStrictEqual(await p.$$eval('#nudos .nd-paso', (l) => l.map((d) => d.dataset.nudo)), orden);
    assert.match(await p.textContent('#secciones .scpasos'), /y con el método de los nudos ✓/);
    await p.click('#ndauto'); await fotograma();
    await p.click('#secciones .scparte button[aria-pressed="false"]'); await fotograma();
    await metodo('secciones');
  });

  await prueba('ocultar resultados en las tres opciones: nada se delata y se descubre uno a uno', async () => {
    for (const m of ['secciones', 'ambos', 'nudos']) {
      await metodo(m);
      await p.check('#ocultar3'); await fotograma();
      assert.strictEqual(await p.$('#sv g.resultados'), null, m);
      if (m !== 'nudos') {
        assert.match(await color('#secciones .sc-paso .eq .rv', 'filter'), /blur/, m);
        assert.match(await color('#secciones .eq.res .rv', 'filter'), /blur/, m);
        assert.strictEqual(await color('#secciones .scpasos .rv .okc', 'color'), await colorVar('--mut'), 'el ✓ tampoco se ve en color');
        assert.strictEqual(await color('#secciones .pasof.rvd svg', 'visibility'), 'hidden', m);
        // los croquis de los pasos no llevan ningún resultado: los esfuerzos, a tracción supuesta y por su nombre
        const sk = (await textos('#secciones .sc-paso .sc-sk')).join(' ');
        assert.doesNotMatch(sk.replace(/= [\d,]+°/g, ''), /=\s*−?\d|kN|tracción|compresión/, `${m}: un resultado en un croquis`);
        assert.strictEqual(await p.$$eval('#secciones .sc-paso .sc-sk .sc-tra, #secciones .sc-paso .sc-sk .sc-com', (l) => l.length), 0);
      } else {
        assert.ok(!(await visible('#secciones .scplan')));
      }
      await p.uncheck('#ocultar3'); await fotograma();
    }
    await metodo('secciones');
    await p.check('#ocultar3'); await fotograma();
    await p.click('#secciones #sc-paso-0 .eq.res .rv'); await fotograma();
    assert.strictEqual(await color('#secciones #sc-paso-0 .eq.res .rv', 'filter'), 'none');
    assert.match(await color('#secciones #sc-paso-1 .eq.res .rv', 'filter'), /blur/);
    await p.click('#secciones .pasof.rvd'); await fotograma();
    assert.strictEqual(await color('#secciones .pasof.rvd svg', 'visibility'), 'visible');
    await p.uncheck('#ocultar3'); await fotograma();
    assert.strictEqual(await color('#secciones #sc-paso-1 .eq.res .rv', 'filter'), 'none');
  });

  await prueba('al editar la estructura el corte se recalcula; si se borra una barra del corte se avisa', async () => {
    const res0 = await textos('#secciones .eq.res .rv');
    // mover un nudo: el corte sigue y los valores cambian
    const e0 = await estado();
    const F = nudoPorNombre(e0, 'F');
    const y = p.locator(`#lnudos input[data-id="${F.id}"][data-campo="y"]`);
    await y.fill(String(F.y + 1).replace('.', ',')); await y.press('Enter'); await fotograma();
    assert.strictEqual(await p.$$eval('#secciones .sc-paso', (l) => l.length), 3);
    assert.notDeepStrictEqual(await textos('#secciones .eq.res .rv'), res0);
    await y.fill(String(F.y).replace('.', ',')); await y.press('Enter'); await fotograma();
    assert.deepStrictEqual(await textos('#secciones .eq.res .rv'), res0);
    // borrar BF desde la lista: la estructura deja de ser válida y no hay corte que resolver
    const e = await estado();
    const nom = (id) => e.nudos.find((k) => k.id === id).nombre;
    const bf = e.barras.find((b) => [nom(b.a), nom(b.b)].sort().join('') === 'BF');
    await p.click(`#lbarras [data-borrar="${bf.id}"]`); await fotograma();
    assert.strictEqual(await p.$('#secciones .scplan'), null);
    assert.ok((await p.textContent('#secciones')).trim().length > 0, 'se dice por qué no hay corte');
    // al volver a dibujar BF (otra barra) la estructura vuelve a ser válida y se avisa de la que falta
    const B = nudoPorNombre(e, 'B'), Fn = nudoPorNombre(e, 'F');
    await herramienta('barra'); await pulsar(B.x, B.y); await pulsar(Fn.x, Fn.y);
    await p.keyboard.press('Escape'); await fotograma();
    await p.keyboard.press('Escape'); await fotograma();
    assert.match(await p.textContent('#secciones .sc-aviso'), /ya no existe la barra BF/);
    assert.match(await p.textContent('#secciones .scctl'), /Falta 1\./);
    assert.strictEqual(await p.$('#secciones .scpasos'), null);
    await barraCorte('BF');
    assert.strictEqual(await p.$$eval('#secciones .sc-paso', (l) => l.length), 3);
    assert.strictEqual(await p.$('#secciones .sc-aviso'), null, 'el aviso desaparece al rehacer el corte');
    // cargar un ejemplo vacía el corte
    await cargar(5);
    assert.match(await p.textContent('#secciones .scctl'), /Faltan 3/);
    assert.strictEqual(await p.$('#secciones .sc-aviso'), null);
  });

  await prueba('triarticulada: dos barras paralelas se resuelven proyectando', async () => {
    for (const n of ['AE', 'BE', 'BF']) await barraCorte(n);
    assert.strictEqual(await p.$$eval('#secciones .sc-paso', (l) => l.length), 3);
    assert.match((await textos('#secciones .sc-paso h4')).join(' '), /proyección/);
    assert.doesNotMatch(await p.textContent('#secciones .scpasos'), /−0,00/);
    assert.match(await p.textContent('#secciones .scpasos'), /✓/);
  });

  await prueba('secciones en modo oscuro', async () => {
    await p.click('#thm'); await fotograma();
    assert.notStrictEqual(await color('#secciones .sc-sk line.nd-u', 'stroke'), 'rgb(0, 0, 0)');
    await p.locator('#secciones .scpasos').screenshot({ path: path.join(__dirname, 'capturas', 'secciones-oscuro.png') });
    await p.click('#thm'); await fotograma();
    await metodo('nudos');
  });

  // ---------- v.11: revisión (fase 6) ----------
  await prueba('rótulos: ningún texto se solapa con otro ni tapa un nudo en los croquis de los ejemplos', async () => {
    const problemas = await p.evaluate(async () => {
      const res = [];
      const div = document.createElement('div');
      div.style.cssText = 'position:absolute;left:0;top:0;width:1200px';
      document.body.appendChild(div);
      const ov = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
      const caja = (el) => { const r = el.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; };
      const revisar = (svg, ctx) => {
        const ts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim()).map((t) => Object.assign(caja(t), { t: t.textContent.trim() }));
        const ns = [...svg.querySelectorAll('circle.cr-n, circle.sc-n, circle.sc-o')].map(caja);
        const sr = caja(svg);
        ts.forEach((a, i) => {
          const A = (a.x1 - a.x0) * (a.y1 - a.y0);
          if (a.x0 < sr.x0 - 1 || a.x1 > sr.x1 + 1 || a.y0 < sr.y0 - 1 || a.y1 > sr.y1 + 1) res.push(`${ctx}: «${a.t}» se sale`);
          ts.slice(i + 1).forEach((b) => { const B = (b.x1 - b.x0) * (b.y1 - b.y0); if (ov(a, b) > 0.15 * Math.min(A, B)) res.push(`${ctx}: «${a.t}» / «${b.t}»`); });
          ns.forEach((c) => { if (ov(a, c) > 0.3 * (c.x1 - c.x0) * (c.y1 - c.y0)) res.push(`${ctx}: «${a.t}» tapa un nudo`); });
        });
      };
      const sel = document.getElementById('ejemplo');
      for (let i = 0; i < sel.options.length; i += 1) {
        if (sel.options[i].value === '') continue;
        sel.value = sel.options[i].value; sel.dispatchEvent(new Event('change'));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const e = EA.app.doc.estado, r = EA.Calculo.calcular(e);
        if (!r.valido) continue;
        document.querySelectorAll('#nudos svg, #res svg').forEach((s, q) => revisar(s, `ejemplo ${i}, nudos ${q}`));
        const b = e.barras.length;
        for (let x = 0; x < b; x += 1) for (let y = x + 1; y < b; y += 1) for (let z = y + 1; z < b; z += 1) {
          const A0 = EA.Secciones.analizar(e, r, [x, y, z], null);
          if (!A0.ok) continue;
          for (const s0 of [0, 1]) {
            const A = EA.Secciones.analizar(e, r, [x, y, z], A0.partes[s0][0]);
            div.innerHTML = EA.SeccionesG.html(e, r, A, EA.Resultados, { sel: [x, y, z] });
            div.querySelectorAll('svg').forEach((s, q) => revisar(s, `ejemplo ${i}, corte ${A.U.map((u) => u.n)}, parte ${s0}, croquis ${q}`));
          }
        }
      }
      div.remove();
      return res;
    });
    assert.deepStrictEqual(problemas, []);
  });

  await prueba('secciones: línea «Operando», despeje con paréntesis y comprobación de ΣM', async () => {
    await cargar(5);
    await metodo('secciones');
    for (const n of ['AE', 'BE', 'BF']) await barraCorte(n);
    const t = await p.textContent('#secciones .scpasos');
    assert.match(t, /Operando:/);
    assert.match(t, /Despeje: NAE = [\d,]+ \/ \(−[\d,]+\)/);
    assert.match(t, /ΣM[A-Z] = .*0,00 ✓/);
    assert.strictEqual(await p.$$eval('#secciones .scpasos .okc', (l) => l.length), 3);
  });

  await prueba('ocultar: al cambiar la estructura, lo que se había descubierto vuelve a taparse', async () => {
    await p.check('#ocultar3'); await fotograma();
    await p.click('#secciones #sc-paso-0 .eq.res .rv'); await fotograma();
    assert.strictEqual(await color('#secciones #sc-paso-0 .eq.res .rv', 'filter'), 'none');
    await metodo('nudos');
    await p.click('#nudos #nd-paso-0 .eq.res .rv'); await fotograma();
    assert.strictEqual(await color('#nudos #nd-paso-0 .eq.res .rv', 'filter'), 'none');
    await metodo('ambos');
    const e = await estado(), F = nudoPorNombre(e, 'F');
    const y = p.locator(`#lnudos input[data-id="${F.id}"][data-campo="y"]`);
    await y.fill(String(F.y + 0.5).replace('.', ',')); await y.press('Enter'); await fotograma();
    assert.match(await color('#secciones #sc-paso-0 .eq.res .rv', 'filter'), /blur/, 'secciones: valor nuevo tapado');
    assert.match(await color('#nudos #nd-paso-0 .eq.res .rv', 'filter'), /blur/, 'nudos: valor nuevo tapado');
    await y.fill(String(F.y).replace('.', ',')); await y.press('Enter'); await fotograma();
    await p.uncheck('#ocultar3'); await fotograma();
    await metodo('nudos');
  });

  await prueba('corte muy sensible (barras casi concurrentes): se avisa', async () => {
    await p.evaluate(() => EA.app.cargarEjemplo({ nombre: 'casi', nudos: [['A', 0, 0], ['B', 2, 0], ['C', 1, 0.05], ['D', 5, 0], ['E', 7, 0], ['F', 6, 1.55]], barras: [['A', 'B'], ['B', 'C'], ['A', 'C'], ['D', 'E'], ['E', 'F'], ['D', 'F'], ['B', 'D'], ['C', 'F'], ['C', 'D']], apoyos: [['A', 'fijo'], ['E', 'movil', 90]], cargas: [['F', 10, -90]] }));
    await fotograma();
    await metodo('secciones');
    const ids = await p.evaluate(() => {
      const e = EA.app.doc.estado, r = EA.Calculo.calcular(e), b = e.barras.length;
      for (let x = 0; x < b; x += 1) for (let y = x + 1; y < b; y += 1) for (let z = y + 1; z < b; z += 1) {
        const A = EA.Secciones.analizar(e, r, [x, y, z], null);
        if (A.ok && A.sensible) return [x, y, z].map((i) => e.barras[i].id);
      }
      return null;
    });
    assert.ok(ids, 'hay un corte sensible');
    for (const id of ids) { await p.evaluate((i) => document.querySelector(`#secciones [data-corte="${i}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), id); await fotograma(); }
    assert.match(await p.textContent('#secciones .sc-sensible'), /Corte muy sensible/);
    assert.match(await p.textContent('#iso'), /.+/);
    await cargar(3);
    await metodo('nudos');
  });

  // ---------- Elección del nudo inicial (método de los nudos) ----------
  const TRI = { nombre: 'tri', nudos: [['A', 0, 0], ['B', 8, 0], ['C', 4, 3]], barras: [['A', 'B'], ['A', 'C'], ['B', 'C']], apoyos: [['A', 'fijo'], ['B', 'movil', 90]], cargas: [['C', 10, -90]] };
  const cargarSpec = async (s) => { await p.evaluate((x) => EA.app.cargarEjemplo(x), s); await fotograma(); await p.click('#bfit'); await fotograma(); };
  const pasosNudos = () => p.$$eval('#nudos .nd-paso', (l) => l.map((d) => d.dataset.nudo));
  const pulsarEsquema = async (id) => { await p.locator(`#nudos .ndesq .cr-hit[data-pick="${id}"]:visible`).click(); await fotograma(); };
  const elegirInicio = async (id) => { await p.click('#ndelegir'); await fotograma(); await pulsarEsquema(id); };
  const textoPaso = (q) => p.textContent(`#nudos #nd-paso-${q}`);

  await prueba('nudo inicial: junto al orden aparece el nudo inicial y la acción «Elegir nudo inicial»', async () => {
    await metodo('nudos');
    await cargarSpec(TRI);
    assert.match(await p.textContent('#nudos .nd-inicio'), /Nudo inicial: \S+ \(automático\)/);
    assert.ok(await p.isVisible('#ndelegir'));
    assert.ok(await p.$('#nudos .ndesq figcaption .nd-ir'), 'se mantiene el selector de pasos');
    assert.strictEqual(await p.$('#ndiniauto'), null);
  });

  await prueba('nudo inicial: el triángulo empezado en A, B y C (desde el último paso) da el mismo resultado', async () => {
    const e = await estado();
    const id = (x, y) => nudoEn(e, x, y).id;
    const json0 = JSON.stringify(e);
    const nombre = (x, y) => nudoEn(e, x, y).nombre;
    const bar = (a, b) => [nombre(...a), nombre(...b)].sort().join('');
    for (const [x, y] of [[0, 0], [8, 0], [4, 3]]) {
      const n = await p.$$eval('#nudos .nd-ir', (l) => l.length);
      await p.click(`#nudos .nd-ir >> nth=${n - 1}`); await fotograma();   // en el último paso
      await p.click('#ndelegir'); await fotograma();
      assert.match(await p.textContent('#nudos .nd-pide'), /Selecciona el nudo por el que empezarías/);
      assert.ok(await p.isVisible('#ndcancelar'));
      assert.strictEqual(await p.$('#nudos .cr-marca'), null, 'no se delata qué nudos son válidos');
      const pick = await p.$$eval('#nudos .rv-real .cr-n', (l) => l.map((c) => c.getAttribute('class')));
      assert.ok(pick.length === 3 && pick.every((c) => c === 'cr-n cr-n-pick'), 'todos los círculos de nudo se resaltan igual');
      const sy0 = await p.evaluate(() => scrollY);
      await pulsarEsquema(id(x, y));
      await p.waitForTimeout(700);
      assert.strictEqual(await p.evaluate(() => scrollY), sy0, 'elegir el nudo no desplaza la página');
      assert.strictEqual(JSON.stringify(await estado()), json0, 'la elección no cambia el modelo');
      const ps = await pasosNudos();
      assert.strictEqual(ps[0], id(x, y), 'el nudo elegido es el paso 1');
      assert.match(await p.textContent('#nudos #nd-paso-0 h4'), /^1\. Nudo .*elegido por ti/);
      assert.match(await p.textContent('#nudos .nd-inicio'), new RegExp(`Nudo inicial: ${nombre(x, y)} \\(elegido por ti\\)`));
      assert.ok(!/\(paso \d+\)/.test(await textoPaso(0)), 'el paso 1 no hereda esfuerzos');
      assert.strictEqual(await p.$$eval('#nudos .rv-real .cr-n-ini', (l) => l.map((c) => c.dataset.nudo).join()), id(x, y), 'el círculo del nudo elegido se destaca');
      assert.strictEqual(await p.$('#nudos .nd-pide'), null);
      const res = await p.$$eval('#nudos .ndres tr[data-barra]', (l) => Object.fromEntries(l.map((tr) => [tr.cells[0].textContent.trim(), tr.cells[tr.cells.length - 1].textContent.trim()])));
      const txt = (await p.textContent('#nudos .ndpasos')).replace(/\s+/g, ' ');
      assert.match(txt, new RegExp(`N_?${bar([0, 0], [4, 3])}\\s*= −8,33 kN`));
      assert.match(txt, new RegExp(`N_?${bar([8, 0], [4, 3])}\\s*= −8,33 kN`));
      assert.match(txt, new RegExp(`N_?${bar([0, 0], [8, 0])}\\s*= 6,67 kN`));
      if (x === 4) {
        const t0 = (await p.textContent('#nudos #nd-paso-0 h4')).replace(/\s+/g, '');
        assert.ok(t0.includes(bar([0, 0], [4, 3])) && t0.includes(bar([8, 0], [4, 3])), 'en C se deducen AC y BC');
        assert.ok(!t0.includes(bar([0, 0], [8, 0])), 'AB después');
      }
      void res;
    }
  });

  await prueba('nudo inicial: navegar entre los pasos no cambia el inicio', async () => {
    const antes = await pasosNudos();
    const ini = await p.textContent('#nudos .nd-inicio');
    for (const q of [2, 0, 1]) { await p.click(`#nudos .nd-ir >> nth=${q}`); await fotograma(); }
    await p.locator('#nudos .rv-real .cr-ord').first().click(); await fotograma();
    assert.deepStrictEqual(await pasosNudos(), antes);
    assert.strictEqual(await p.textContent('#nudos .nd-inicio'), ini);
  });

  await prueba('nudo inicial: volver al inicio automático', async () => {
    await p.click('#ndiniauto'); await fotograma();
    assert.match(await p.textContent('#nudos .nd-inicio'), /\(automático\)/);
    assert.strictEqual(await p.$('#nudos .cr-n-ini'), null);
    assert.ok(!/elegido por ti/.test(await p.textContent('#nudos #nd-paso-0 h4')));
  });

  await prueba('nudo inicial: tres incógnitas, se explica en el nudo y se puede elegir otro', async () => {
    await cargar(1);   // ménsula
    const e = await estado(), n3 = nudoEn(e, 2, 2), ok0 = nudoEn(e, 4, 2);
    const antes = await pasosNudos();
    await elegirInicio(n3.id);
    assert.strictEqual(await p.textContent('#nudos .nd-globo'), `En ${n3.nombre} hay tres esfuerzos desconocidos y solo dos ecuaciones de equilibrio. Prueba con otro nudo.`);
    assert.ok(await p.$(`#nudos .cr-mal`), 'el nudo se marca');
    const g = await p.locator('#nudos .nd-globo').boundingBox(), m = await p.locator('#nudos .cr-mal:visible').boundingBox();
    assert.ok(Math.abs(g.y - (m.y + m.height / 2)) < 40 && g.x <= m.x + m.width && g.x + g.width >= m.x, 'el aviso está junto al nudo');
    assert.deepStrictEqual(await pasosNudos(), antes, 'se conserva la secuencia anterior');
    assert.ok(await p.isVisible('#nudos .nd-pide'), 'se puede probar otro');
    await pulsarEsquema(ok0.id);
    assert.strictEqual(await p.$('#nudos .nd-globo'), null);
    assert.strictEqual((await pasosNudos())[0], ok0.id);
  });

  await prueba('nudo inicial: dos barras alineadas, se explica; «Cancelar» deja la secuencia', async () => {
    await cargarSpec({ nombre: 'alin', nudos: [['A', 0, 0], ['D', 4, 0], ['C', 8, 0], ['E', 4, 3]], barras: [['A', 'D'], ['D', 'C'], ['A', 'E'], ['E', 'C']], apoyos: [['A', 'fijo'], ['C', 'movil', 90], ['D', 'movil', 90]], cargas: [['E', 10, -90], ['D', 6, -90]] });
    const e = await estado(), d = nudoEn(e, 4, 0);
    const antes = await pasosNudos();
    await elegirInicio(d.id);
    assert.strictEqual(await p.textContent('#nudos .nd-globo'), `En ${d.nombre} las dos barras desconocidas están alineadas y no puedes separar sus esfuerzos. Prueba con otro nudo.`);
    await p.click('#ndcancelar'); await fotograma();
    assert.strictEqual(await p.$('#nudos .nd-globo'), null);
    assert.strictEqual(await p.$('#nudos .nd-pide'), null);
    assert.deepStrictEqual(await pasosNudos(), antes);
    assert.match(await p.textContent('#nudos .nd-inicio'), /\(automático\)/);
  });

  await prueba('nudo inicial: al editar se revalida; si deja de ser posible se avisa y se vuelve al automático', async () => {
    await cargarSpec(TRI);
    let e = await estado();
    const C = nudoEn(e, 4, 3);
    await elegirInicio(C.id);
    // cambio que lo mantiene posible: subir C
    const y = p.locator(`#lnudos input[data-id="${C.id}"][data-campo="y"]`);
    await y.fill('3,5'); await y.press('Enter'); await fotograma();
    assert.strictEqual((await pasosNudos())[0], C.id, 'sigue siendo el paso 1');
    assert.match(await p.textContent('#nudos .nd-inicio'), /elegido por ti/);
    await y.fill('3'); await y.press('Enter'); await fotograma();
    // nudo en el centro de AB y barra hasta C: C pasa a tener tres barras
    await herramienta('nudo'); await pulsar(4, 0);
    await herramienta('barra'); await pulsar(4, 3); await pulsar(4, 0); await p.keyboard.press('Escape');
    await herramienta('sel');
    e = await estado();
    assert.strictEqual(e.barras.length, 5);
    const Cn = porId(e, C.id).nombre;   // los nombres se reordenan al añadir el nudo
    assert.match(await p.textContent('#nudos .nd-aviso'), new RegExp(`ya no se puede empezar por ${Cn}: En ${Cn} hay tres esfuerzos desconocidos.*Se vuelve al inicio automático`));
    assert.match(await p.textContent('#nudos .nd-inicio'), /\(automático\)/);
    assert.notStrictEqual((await pasosNudos())[0], C.id);
  });

  await prueba('nudo inicial: con «Ocultar resultados», pulsar en el esquema no destapa nada y el paso 1 sale tapado', async () => {
    await cargarSpec(TRI);
    await p.check('#ocultar3'); await fotograma();
    const e = await estado(), B = nudoEn(e, 8, 0);
    await elegirInicio(B.id);
    assert.strictEqual((await pasosNudos())[0], B.id);
    assert.strictEqual(await p.$('#nudos .ndesq .rvw.shown'), null, 'el esquema sigue tapado');
    assert.match(await color('#nudos #nd-paso-0 .eq.res .rv', 'filter'), /blur/);
    // el paso 1 nuevo vuelve a taparse aunque se hubiera destapado el anterior
    await p.click('#nudos #nd-paso-0 .eq.res .rv'); await fotograma();
    await elegirInicio(nudoEn(e, 4, 3).id);
    assert.match(await color('#nudos #nd-paso-0 .eq.res .rv', 'filter'), /blur/);
    await p.uncheck('#ocultar3'); await fotograma();
  });

  await prueba('nudo inicial: cercha de más de 30 nudos', async () => {
    const pp = 18, nudos = [], barras = [], cargas = [];
    for (let i = 0; i <= pp; i += 1) nudos.push(['I' + i, i * 3, 0]);
    for (let i = 1; i < pp; i += 1) { nudos.push(['S' + i, i * 3, 3]); cargas.push(['S' + i, 10, -90]); }
    for (let i = 0; i < pp; i += 1) barras.push(['I' + i, 'I' + (i + 1)]);
    for (let i = 1; i < pp - 1; i += 1) barras.push(['S' + i, 'S' + (i + 1)]);
    barras.push(['I0', 'S1'], ['I' + pp, 'S' + (pp - 1)]);
    for (let i = 1; i < pp; i += 1) barras.push(['I' + i, 'S' + i]);
    for (let i = 1; i < pp - 1; i += 1) barras.push(i < pp / 2 ? ['S' + i, 'I' + (i + 1)] : ['I' + i, 'S' + (i + 1)]);
    await cargarSpec({ nombre: 'pratt', nudos, barras, apoyos: [['I0', 'fijo'], ['I' + pp, 'movil', 90]], cargas });
    const e = await estado();
    assert.strictEqual(e.nudos.length, 36);
    const fin = nudoEn(e, 54, 0), auto = await pasosNudos();
    assert.notStrictEqual(auto[0], fin.id);
    const t0 = Date.now();
    await elegirInicio(fin.id);
    const ms = Date.now() - t0;
    const ps = await pasosNudos();
    assert.strictEqual(ps[0], fin.id);
    assert.strictEqual(ps.length, 36);
    assert.match(await p.textContent('#nudos .nd-paso:last-of-type'), /Como cierra el último nudo/);
    assert.strictEqual(await p.$('#nudos .msg.err'), null);
    console.log(`    (36 nudos: elección y repintado en ${ms} ms)`);
    await cargar(3);
  });

  // ---------- Equilibrio por cuerpos: dos articulaciones interiores (examen de 2002) ----------
  const EXA = await p.evaluate(() => [...document.querySelectorAll('#ejemplo option')].find((o) => /examen de 2002/.test(o.textContent)).value);
  const textoEq = () => p.evaluate(() => document.querySelector('.eqbox').innerText.replace(/\s+/g, ' '));

  await prueba('dos articulaciones: conjunto, tabla, tres diagramas de sólido libre y siete pasos', async () => {
    await cargar(EXA);
    assert.strictEqual(await p.locator('.eqbox .cpo-conj').count(), 1);
    assert.strictEqual(await p.locator('.eqbox .cpo-fig').count(), 3);
    assert.strictEqual(await p.locator('.eqbox .cpo-paso').count(), 7);
    assert.strictEqual(await p.locator('.eqbox .cpo-tab tbody tr').count(), 3);
    const e = await estado(), B = nudoEn(e, 2, 6).nombre, C = nudoEn(e, 14, 6).nombre;
    const t = await textoEq();
    assert.ok(t.includes(`Paso 1. Cuerpo central: ΣM${B} = 0`), 'paso 1');
    assert.ok(t.includes(`${C}y = 15,00 kN`) && t.includes(`${B}x = 5,00 kN`) && t.includes(`${C}x = −5,00 kN`));
    assert.ok(/es nula con este caso de carga/.test(t));
    assert.strictEqual((t.match(/✗/g) || []).length, 0);
    // las fuerzas de enlace, en su color, distintas de las reacciones
    assert.ok(await p.locator('.eqbox .cpo-fig .cr-e').count() >= 8);
    const ce = await color('.eqbox .cpo-fig .cr-e', 'stroke'), cr = await color('.eqbox .cpo-fig .cr-r', 'stroke');
    assert.notStrictEqual(ce, cr);
    // resumen final con las fuerzas de las articulaciones y los nudos y secciones, sin errores
    assert.match(await p.textContent('.rfbox'), /Fuerzas en las articulaciones interiores/);
    assert.ok(await p.locator('#nudos .nd-paso').count() >= 14);
    assert.strictEqual(await p.$('#nudos .msg.err'), null);
  });

  await prueba('dos articulaciones: carga horizontal de 6 kN en (8, 6), D trabaja', async () => {
    const s = await p.evaluate(() => EA.app.doc.estado);
    void s;
    const spec = await p.evaluate(() => { const x = [...document.querySelectorAll('#ejemplo option')].find((o) => /examen de 2002/.test(o.textContent)); return x.value; });
    void spec;
    await p.evaluate(() => {
      const L = EA.app.doc.estado.nudos.find((n) => n.x === 8 && n.y === 6);
      EA.app.doc.aplicar((e) => EA.Modelo.anadirCarga(e, L.id, 6, 0));
      EA.app.actualizar(false);
    });
    await fotograma();
    const e = await estado(), C = nudoEn(e, 14, 6).nombre, D = nudoEn(e, 16, 3).nombre, E = nudoEn(e, 16, 0).nombre;
    const t = await textoEq();
    assert.ok(t.includes(`${C}x = −11,00 kN`), 'Cx');
    assert.ok(t.includes(`R${D} = −12,00 kN`), 'Dx');
    assert.ok(t.includes(`R${E}x = 1,00 kN`) && t.includes(`R${E}y = 15,00 kN`));
    assert.ok(!/es nula con este caso de carga/.test(t));
  });

  await prueba('dos articulaciones: al editar se recalcula; si deja de haber tres partes, procedimiento general', async () => {
    await cargar(EXA);
    let e = await estado();
    const C = nudoEn(e, 14, 6);
    const y = p.locator(`#lnudos input[data-id="${C.id}"][data-campo="y"]`);
    await y.fill('5,5'); await y.press('Enter'); await fotograma();
    assert.strictEqual(await p.locator('.eqbox .cpo-paso').count() > 0, true, 'sigue por cuerpos');
    const dif = await p.evaluate(() => { const r = EA.Calculo.calcular(EA.app.doc.estado), pr = EA.Equilibrio.procedimiento(EA.app.doc.estado, r); return pr.metodo === 'cuerpos' ? pr.cuerpos.difMotor : -1; });
    assert.ok(dif >= 0 && dif < 1e-9);
    await y.fill('6'); await y.press('Enter'); await fotograma();
    // barra del cuerpo central al derecho (y se quita una diagonal del central): dos partes
    await p.evaluate(() => {
      const es = EA.app.doc.estado, en = (x, yy) => es.nudos.find((n) => Math.abs(n.x - x) < 1e-9 && Math.abs(n.y - yy) < 1e-9).id;
      const b = es.barras.find((x) => [x.a, x.b].includes(en(8, 6)) && [x.a, x.b].includes(en(11, 4.5)));
      EA.app.doc.aplicar((e2) => { EA.Modelo.eliminar(e2, b.id); return EA.Modelo.anadirBarra(e2, en(11, 4.5), en(15.2, 2.4)); });
      EA.app.actualizar(false);
    });
    await fotograma();
    const valido = await p.evaluate(() => EA.Calculo.calcular(EA.app.doc.estado).valido);
    assert.ok(valido, 'sigue siendo isostática');
    assert.strictEqual(await p.locator('.eqbox .cpo-paso').count(), 0, 'ya no se presenta por cuerpos');
    assert.match(await textoEq(), /Rótula en|no se pueden obtener solo con el equilibrio global/, 'procedimiento general');
    await p.keyboard.press('Control+z'); await fotograma();
    await p.evaluate(() => EA.app.actualizar(false)); await fotograma();
    assert.strictEqual(await p.locator('.eqbox .cpo-paso').count(), 7, 'al deshacer vuelve');
  });

  await prueba('dos articulaciones: «Ocultar resultados» tapa valores y esquemas', async () => {
    await cargar(EXA);
    await p.check('#ocultar'); await fotograma();
    const res = await p.$$eval('.eqbox .cpo-paso .eq.res .rv', (l) => l.map((x) => getComputedStyle(x).filter));
    assert.ok(res.length >= 9 && res.every((f) => /blur/.test(f)));
    const vis = await p.$$eval('.eqbox .cpo-paso .rvw', (l) => l.map((w) => [getComputedStyle(w.querySelector('.rv-plan')).display, getComputedStyle(w.querySelector('.rv-real')).display]));
    assert.ok(vis.length >= 6 && vis.every(([a, b]) => a !== 'none' && b === 'none'), 'se ve el planteamiento');
    const plan = await p.$$eval('.eqbox .cpo-paso .rv-plan svg', (l) => l.map((s) => s.textContent).join(' '));
    assert.ok(!/kN/.test(plan), 'sin valores en los esquemas de planteamiento');
    await p.uncheck('#ocultar'); await fotograma();
    await cargar(3);
  });

  await prueba('móvil: el dibujo se adapta al ancho y se puede añadir un nudo tocando', async () => {
    const m = await navegador.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'es-ES' });
    await m.goto(URL); await m.waitForTimeout(300);
    const W = await m.evaluate(() => EA.app.editor.W);
    assert.ok(W < 390, 'ancho ' + W);
    await m.click('[data-herr="nudo"]');
    await m.locator('#sv').scrollIntoViewIfNeeded();
    const q = await m.evaluate(() => { const ed = EA.app.editor; const k = new DOMPoint(ed.X(3), ed.Y(1)).matrixTransform(ed.svg.getScreenCTM()); return { x: k.x, y: k.y }; });
    await m.touchscreen.tap(q.x, q.y);
    await m.waitForTimeout(100);
    assert.strictEqual(await m.evaluate(() => EA.app.doc.estado.nudos.length), 4);
    await m.screenshot({ path: path.join(__dirname, 'capturas', 'movil.png'), fullPage: false });
    await m.close();
  });

  // ---------- v1.0: ejemplo cargado, ocultar junto al selector y alcance de secciones ----------
  await prueba('ejemplo cargado: nombre y enunciado junto al editor; al modificarlo se indica; al deshacer vuelve', async () => {
    await cargar(7);
    assert.match(await p.textContent('#exinfo'), /^Ejemplo Tres subestructuras unidas por dos articulaciones \(examen de 2002\)/);
    assert.match(await p.textContent('#exinfo .exnota'), /Cercha de examen \(2002\)/);
    assert.strictEqual(await p.$eval('#ejemplo', (s) => s.value), '');
    await p.evaluate(() => { const d = EA.app.doc; const e = JSON.parse(JSON.stringify(d.estado)); e.cargas[0].P = 20; d.aplicar ? d.reemplazar(e) : 0; EA.app.actualizar(false); });
    await fotograma();
    assert.match(await p.textContent('#exinfo'), /^Modificación del ejemplo Tres subestructuras/);
    assert.ok(await p.$eval('#exinfo', (x) => x.classList.contains('mod')));
    await p.click('#undo'); await fotograma();
    assert.match(await p.textContent('#exinfo'), /^Ejemplo Tres subestructuras/);
    await cargar(0);
    assert.strictEqual(await p.textContent('#exinfo .exn b'), 'Triángulo con carga en el vértice');
    assert.strictEqual(await p.$('#exinfo .exnota'), null, 'sin enunciado');
    await p.click('#clr'); await fotograma();
    assert.ok(await p.$eval('#exinfo', (x) => x.hidden));
    await cargar(3);
    assert.match(await p.textContent('#exinfo'), /Celosía Warren/);
  });

  await prueba('ocultar sobre el dibujo: se activa antes de cargar y los tres controles van sincronizados', async () => {
    await ponerOcultos(true); await fotograma();
    assert.deepStrictEqual(await controles(), [true, true, true]);
    await cargar(4);
    assert.ok(await p.evaluate(() => document.body.classList.contains('hideres')), 'sigue activo al cargar');
    const tapados = await p.$$eval('#res .rv', (l) => l.length && l.every((x) => /blur/.test(getComputedStyle(x).filter)));
    assert.ok(tapados, 'valores tapados al cargar');
    await p.locator('#res .rv').first().click(); await fotograma();
    assert.strictEqual(await p.$$eval('#res .rv.shown', (l) => l.length), 1, 'se descubre uno a uno');
    await p.uncheck('#ocultar3'); await fotograma();
    assert.deepStrictEqual(await controles(), [false, false, false]);
    await cargar(3);
  });

  // ---------- Exámenes reales ----------
  await prueba('exámenes: grupo propio, se abren con los resultados ocultos, con su enunciado y sin aclaraciones docentes', async () => {
    const ex = await p.$$eval('#ejemplo optgroup', (l) => l.filter((g) => g.label === 'Exámenes').map((g) => [...g.querySelectorAll('option')].map((o) => [o.value, o.textContent])));
    assert.strictEqual(ex.length, 1);
    assert.deepStrictEqual(ex[0].map((x) => x[1]), ['Examen de 1988', 'Examen de 1990', 'Examen de 2000', 'Examen de 2015', 'Examen de 2025']);
    assert.ok(await p.$$eval('#ejemplo option', (l) => l.some((o) => /examen de 2002/.test(o.textContent))), 'el de 2002 sigue en su grupo');
    const esperado = { 1988: [5, 6], 1990: [9, 15], 2000: [7, 11], 2015: [11, 19], 2025: [11, 19] };
    for (const [v, nombre] of ex[0]) {
      assert.ok(!(await ocultos()));
      await cargar(Number(v));
      const y = nombre.slice(-4);
      assert.ok(await ocultos(), y + ': resultados ocultos al abrir');
      const e = await estado();
      assert.deepStrictEqual([e.nudos.length, e.barras.length], esperado[y], y);
      assert.ok(await p.evaluate(() => EA.Calculo.calcular(EA.app.doc.estado).valido), y + ' válido');
      assert.match(await p.textContent('#exinfo .exenun'), /^Enunciado /);
      assert.doesNotMatch(await p.textContent('#exinfo'), /aclaraciones/i, y + ': sin aclaraciones docentes');
      const tapados = await p.$$eval('#res .rv', (l) => l.length && l.every((x) => /blur/.test(getComputedStyle(x).filter)));
      assert.ok(tapados, y + ': valores tapados');
      if (y === '2025') {
        assert.match(await p.textContent('#exinfo .exenun'), /reacciones de vínculo en H y K.*HI, DI y DB.*IJ, IE e IB/);
        await p.screenshot({ path: path.join(__dirname, 'capturas', 'examen-2025.png') });
      }
      if (y === '2015') assert.match(await p.textContent('#exinfo .exenun'), /GI, GF y DF exclusivamente por el método de las secciones/);
      await ponerOcultos(false); await fotograma();
    }
    // la carga de un examen se puede deshacer (no borra sin remedio el trabajo anterior)
    await cargar(3);
    const antes = JSON.stringify(await estado());
    await cargar(Number(ex[0][0][0]));
    await ponerOcultos(false); await fotograma();
    await p.click('#undo'); await fotograma();
    assert.strictEqual(JSON.stringify(await estado()), antes, 'deshacer recupera la estructura anterior');
  });

  await prueba('secciones: alcance explicado y aviso cuando no hay ningún corte válido de tres barras', async () => {
    await p.click('.metsel [data-metodo="secciones"]'); await fotograma();
    assert.match(await p.textContent('#secciones .sc-alcance'), /solo resuelve cortes de exactamente tres barras/);
    assert.strictEqual(await p.$('#secciones .sc-sincorte'), null, 'Warren admite cortes');
    await cargar(0);
    assert.match(await p.textContent('#secciones .sc-sincorte'), /no admite ningún corte válido de tres barras/);
    await cargar(3);
    await p.click('.metsel [data-metodo="nudos"]'); await fotograma();
  });

  // ---------- v1.0: La teoría en una página ----------
  await prueba('teoría: ocho bloques en dos columnas, croquis con descripción y sin desborde', async () => {
    const r = await p.evaluate(() => ({
      bloques: [...document.querySelectorAll('#teoria .thc')].map((c) => [...c.querySelectorAll('h3')].map((h) => h.textContent.slice(0, 2)).join('')),
      figs: document.querySelectorAll('#teoria svg.th-fig[role="img"][aria-label]').length,
      titulo: document.querySelector('#teoria h2').textContent,
      desb: document.documentElement.scrollWidth > document.documentElement.clientWidth
    }));
    assert.deepStrictEqual(r.bloques, ['1.2.3.4.', '5.6.7.8.']);
    assert.strictEqual(r.figs, 14);
    assert.strictEqual(r.titulo, 'La teoría en una página.');
    assert.ok(!r.desb);
  });

  await prueba('teoría: consultarla no cambia la estructura, el nudo inicial, el corte ni «Ocultar resultados»', async () => {
    await cargar(3);
    await p.click('.metsel [data-metodo="nudos"]'); await fotograma();
    await p.click('#ndelegir'); await fotograma();
    const ids = await p.$$eval('#nudos .ndesq .cr-hit[data-pick]', (l) => [...new Set(l.map((x) => x.dataset.pick))]);
    await p.locator(`#nudos .ndesq .cr-hit[data-pick="${ids[ids.length - 1]}"]:visible`).click(); await fotograma();
    await p.click('.metsel [data-metodo="secciones"]'); await fotograma();
    const corte = await p.$$eval('#secciones [data-corte]', (l) => l.map((x) => x.dataset.corte));
    if (corte.length) { await p.evaluate((i) => document.querySelector(`#secciones [data-corte="${i}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), corte[0]); await fotograma(); }
    await p.check('#ocultar'); await fotograma();
    const foto = () => p.evaluate(() => ({ e: JSON.stringify(EA.app.doc.estado), ini: (document.querySelector('.nd-inicio') || {}).textContent || '', sec: document.getElementById('secciones').innerHTML, nd: document.getElementById('nudos').innerHTML, oc: document.getElementById('ocultar').checked, met: document.getElementById('ndsec').dataset.metodo }));
    const antes = await foto();
    await p.locator('#teoria').scrollIntoViewIfNeeded(); await fotograma();
    await p.click('#teoria #th5 h3'); await fotograma();
    await p.evaluate(() => window.scrollTo(0, 0)); await fotograma();
    assert.deepStrictEqual(await foto(), antes);
    assert.ok(antes.oc && antes.met === 'secciones');
    await p.uncheck('#ocultar'); await fotograma();
    await cargar(3);
  });

  // ---------- idiomas: castellano, galego, English ----------
  await prueba('idioma al abrir: ?lang, después la elección guardada, después el navegador y, si no, inglés', async () => {
    const abrir = async (locale, url, guardado) => {
      const q = await navegador.newPage({ locale });
      if (guardado) { await q.goto(URL); await q.evaluate((g) => localStorage.setItem('articuladas-idioma', g), guardado); }
      await q.goto(url); await q.waitForTimeout(200);
      const r = await q.evaluate(() => ({ lang: document.documentElement.lang, h1: document.querySelector('h1').textContent, boton: document.querySelector('#lsw [aria-pressed="true"]').dataset.lang }));
      await q.close();
      return r;
    };
    let r = await abrir('gl-ES', URL);
    assert.deepStrictEqual([r.lang, r.boton], ['gl', 'gl']);
    assert.match(r.h1, /Estruturas articuladas planas/);
    r = await abrir('fr-FR', URL);
    assert.deepStrictEqual([r.lang, r.boton], ['en', 'en'], 'idioma no admitido: inglés');
    assert.match(r.h1, /Plane pin-jointed structures/);
    r = await abrir('es-ES', URL + '?lang=en');
    assert.strictEqual(r.lang, 'en', '?lang manda sobre el navegador');
    r = await abrir('es-ES', URL, 'gl');
    assert.strictEqual(r.lang, 'gl', 'la elección guardada manda sobre el navegador');
    r = await abrir('es-ES', URL + '?lang=en', 'gl');
    assert.strictEqual(r.lang, 'en', '?lang manda sobre la elección guardada');
  });

  await prueba('cambiar de idioma a mitad de la resolución conserva estructura, método, corte, parte, orden y resultados ocultos', async () => {
    await cargar(3);
    await metodo('ambos');
    for (const b of ['BC', 'EF', 'BF']) await barraCorte(b);
    await p.click('#secciones .scparte button[aria-pressed="false"]'); await fotograma();
    await p.locator('#nudos .nd-paso').nth(1).locator('.nd-chip').first().click(); await fotograma();
    await p.check('#ocultar3'); await fotograma();
    await p.click('#secciones #sc-paso-0 .eq.res .rv'); await fotograma();
    const foto = () => p.evaluate(() => ({
      estado: JSON.stringify(EA.app.doc.estado),
      metodo: document.querySelector('.metsel [aria-pressed="true"]').dataset.metodo,
      corte: [...document.querySelectorAll('#secciones g.sc-b.on')].map((g) => g.dataset.corte).join(),
      parte: [...document.querySelectorAll('#secciones .scparte button')].findIndex((b) => b.getAttribute('aria-pressed') === 'true'),
      orden: [...document.querySelectorAll('#nudos .nd-paso')].map((d) => d.dataset.nudo).join(),
      ocultar: [...document.querySelectorAll('.ocultar-chk')].map((c) => c.checked).join(),
      visto0: getComputedStyle(document.querySelector('#secciones #sc-paso-0 .eq.res .rv')).filter,
      visto1: getComputedStyle(document.querySelector('#secciones #sc-paso-1 .eq.res .rv')).filter,
      pasos: document.querySelectorAll('#secciones .sc-paso').length,
      valores: [...document.querySelectorAll('#res td.num, #res td')].map((td) => td.textContent).filter((t) => /\d[.,]\d\d/.test(t)).map((t) => t.replace(',', '.')).join('|')
    }));
    const antes = await foto();
    assert.ok(antes.valores.length > 0 && antes.pasos === 3 && antes.visto1 !== 'none' && antes.visto0 === 'none', JSON.stringify(antes));
    for (const l of ['en', 'gl', 'es']) {
      await p.click(`#lsw button[data-lang="${l}"]`); await fotograma();
      assert.strictEqual(await p.evaluate(() => document.documentElement.lang), l);
      assert.deepStrictEqual(await foto(), antes, `al pasar a ${l}`);
      const txt = await p.textContent('#res');
      if (l === 'en') {
        assert.match(await p.textContent('h1'), /Plane pin-jointed structures/);
        assert.match(txt, /\d\.\d\d/); assert.doesNotMatch(txt, /\d,\d\d/, 'punto decimal en inglés');
        assert.doesNotMatch(await p.textContent('#secciones'), /Corte por|momentos respecto a/);
      } else {
        assert.match(txt, /\d,\d\d/); assert.doesNotMatch(txt, /\d\.\d\d/, 'coma decimal');
      }
    }
    assert.match(await p.textContent('h1'), /Estructuras articuladas planas/);
    await p.uncheck('#ocultar3'); await fotograma();
    await p.click('#ndauto'); await fotograma();
    await cargar(3);
  });

  // ---------- Mis estructuras, exportar e importar (como en la aplicación de inercias) ----------
  const fs = require('fs');
  const exportar = async (x) => {
    await p.click('#msexp');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click(`#msmenu [data-x="${x}"]`)]);
    const b = fs.readFileSync(await d.path());
    return { nombre: d.suggestedFilename(), texto: b.toString('utf8'), bytes: b };
  };
  const importar = async (nombre, contenido) => {
    await p.setInputFiles('#msimp', { name: nombre, mimeType: /\.svg$/.test(nombre) ? 'image/svg+xml' : 'application/json', buffer: Buffer.from(contenido) });
    await p.waitForTimeout(150); await fotograma();
  };
  const idioma = async (l) => { await p.click(`#lsw button[data-lang="${l}"]`); await fotograma(); };
  const nota = () => p.textContent('#bmsg');
  const guardadas = () => p.evaluate(() => JSON.parse(localStorage.getItem('articuladas.estructuras.v1') || '[]'));
  // estructura con apoyo inclinado, carga en ejes locales, nudo con candado y cota bloqueada
  const prepararCompleta = async () => {
    await cargar(11);   // examen de 2015: apoyo móvil inclinado y carga perpendicular al cordón
    await p.evaluate(() => {
      const M = EA.Modelo, d = EA.app.doc;
      d.aplicar((e) => {
        const c = e.cargas[0], b = e.barras.find((x) => x.a === c.nudo || x.b === c.nudo);
        M.referirA(e, c.id, b.id);
        M.alternarBloqueoNudo(e, e.nudos[0].id);
        const cx = M.cadenaCotas(e, 'x');
        M.alternarCandadoCota(e, 'x', cx[1].rep, cx[2].rep);
      });
      EA.app.actualizar(false);
    });
    await fotograma();
  };

  await prueba('mis estructuras: guardar, «Guardado ✓», sobrescribir con confirmación, abrir y borrar con confirmación', async () => {
    await p.evaluate(() => localStorage.removeItem('articuladas.estructuras.v1'));
    await cargar(3);
    await p.fill('#msname', '');
    await p.click('#mssave');
    assert.match(await nota(), /Escribe un nombre/);
    await p.fill('#msname', 'Warren de prueba');
    await p.click('#mssave'); await fotograma();
    assert.strictEqual((await guardadas()).length, 1);
    assert.match(await p.textContent('#mssave'), /Guardado ✓/);
    assert.ok(await p.isDisabled('#mssave'));
    assert.ok(await p.isVisible('#msdel'), 'papelera de la estructura abierta');
    assert.ok(await p.$eval('#ejemplo', (s) => [...s.options].some((o) => /Warren de prueba · 7 nudos, 11 barras/.test(o.textContent))), 'aparece en «Mis estructuras» del selector');
    // un cambio: vuelve «Guardar»; con el mismo nombre pide confirmación
    await p.evaluate(() => { EA.app.doc.aplicar((e) => { e.cargas[0].P = 7; }); EA.app.actualizar(false); });
    await fotograma();
    assert.match(await p.textContent('#mssave'), /^Guardar$/);
    await p.click('#mssave'); await fotograma();
    assert.ok(await p.isVisible('#mscf'), '¿Sobrescribir?');
    assert.match(await nota(), /Ya existe una estructura llamada «Warren de prueba»/);
    await p.click('#msno'); await fotograma();
    assert.strictEqual((await guardadas())[0].estructura.cargas[0].P, 5, 'No: no se sobrescribe');
    await p.click('#mssave'); await p.click('#msyes'); await fotograma();
    assert.strictEqual((await guardadas())[0].estructura.cargas[0].P, 7, 'Sí: se sobrescribe');
    // abrir desde el selector: la misma estructura, y se puede deshacer
    const guardada = (await guardadas())[0].estructura;
    await cargar(0);
    const antes = await estado();
    await p.selectOption('#ejemplo', 'u:0'); await fotograma();
    const e = await estado();
    assert.deepStrictEqual({ nudos: e.nudos, barras: e.barras, apoyos: e.apoyos, cargas: e.cargas }, { nudos: guardada.nudos, barras: guardada.barras, apoyos: guardada.apoyos, cargas: guardada.cargas });
    assert.strictEqual(await p.inputValue('#msname'), 'Warren de prueba');
    assert.match(await nota(), /Abierta «Warren de prueba»/);
    await p.click('#undo'); await fotograma();
    assert.deepStrictEqual((await estado()).nudos, antes.nudos, 'abrir se deshace');
    await p.click('#redo'); await fotograma();
    // borrar: pide confirmación; la estructura sigue en el editor
    await p.click('#msdel'); await fotograma();
    assert.ok(await p.isVisible('#msdcf'));
    await p.click('#msdno'); await fotograma();
    assert.strictEqual((await guardadas()).length, 1);
    await p.click('#msdel'); await p.click('#msdyes'); await fotograma();
    assert.strictEqual((await guardadas()).length, 0);
    assert.strictEqual((await estado()).nudos.length, 7, 'la estructura sigue en el editor');
    assert.match(await nota(), /Borrada «Warren de prueba»/);
  });

  await prueba('JSON de la estructura actual: ida y vuelta entre idiomas con apoyo inclinado, carga local, candados, método, corte, parte y orden', async () => {
    await prepararCompleta();
    await metodo('ambos');
    const nb = await p.evaluate(() => { const e = EA.app.doc.estado, M = EA.Modelo; return e.barras.map((b) => [b.id, M.nombreBarra(e, b)]); });
    const corteIds = ['IJ', 'IK', 'HJ'].map((n) => (nb.find(([, m]) => m === n || m === n.split('').reverse().join('')) || [])[0]).filter(Boolean);
    for (const id of corteIds) { await p.evaluate((i) => document.querySelector(`#secciones [data-corte="${i}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), id); await fotograma(); }
    await p.click('#secciones .scparte button[aria-pressed="false"]').catch(() => {}); await fotograma();
    const ej0 = await p.evaluate(() => EA.app.ejercicioActual());
    const e0 = await estado();
    assert.ok(e0.cargas[0].refBarra && e0.nudos[0].bloqueado && e0.bloqueos.length, 'preparada');
    await p.fill('#msname', 'Examen 2015 con candados');
    const f = await exportar('one');
    assert.strictEqual(f.nombre, 'Examen_2015_con_candados.json');
    const o = JSON.parse(f.texto);
    assert.strictEqual(o.app, 'estructuras-articuladas'); assert.strictEqual(o.v, 1);
    assert.strictEqual(o.unidades.longitud, 'm'); assert.strictEqual(o.unidades.fuerza, 'kN');
    assert.strictEqual(o.ejercicio.ejemplo, 'Examen de 2015');
    // otro idioma, otra estructura y vuelta a abrir el archivo
    await idioma('en');
    await cargar(0);
    await importar(f.nombre, f.texto);
    assert.deepStrictEqual(await estado(), e0, 'el modelo es el mismo');
    assert.deepStrictEqual(await p.evaluate(() => EA.app.ejercicioActual()), ej0, 'método, corte, parte, orden y ejemplo de origen');
    assert.match(await p.textContent('#exinfo'), /2015 exam/, 'se reconoce el examen de origen');
    assert.match(await nota(), /Examen 2015 con candados/);
    await idioma('es');
    await p.click('#secciones #scnuevo').catch(() => {});
    await metodo('nudos');
  });

  await prueba('SVG de la estructura actual: mm a escala 1:100, capas y metadatos; se vuelve a abrir igual', async () => {
    await prepararCompleta();
    const e0 = await estado();
    await p.fill('#msname', 'Cercha SVG');
    const f = await exportar('svg');
    assert.strictEqual(f.nombre, 'Cercha_SVG.svg');
    assert.match(f.texto, /<svg[^>]+width="[\d.]+mm" height="[\d.]+mm"/);
    assert.match(f.texto, /data-escala="1:100"/);
    ['barras', 'nudos', 'apoyos', 'cargas', 'cotas', 'rotulos'].forEach((c) => assert.match(f.texto, new RegExp(`<g id="${c}" inkscape:groupmode="layer"`), c));
    assert.match(f.texto, /<metadata id="estructuras-articuladas">/);
    // 1 m = 10 mm: la luz de 10 m mide 100 mm entre los nudos extremos
    const xs = [...f.texto.matchAll(/<circle id="nudo-[A-Z]+" cx="([\d.]+)"/g)].map((m) => Number(m[1]));
    assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 100) < 1e-6, 'escala 1:100');
    await idioma('gl');
    await cargar(0);
    await importar(f.nombre, f.texto);
    assert.deepStrictEqual(await estado(), e0);
    await idioma('es');
  });

  await prueba('copia de seguridad: se restaura sin sobrescribir («nombre (2)») y sin repetir lo idéntico', async () => {
    await p.evaluate(() => localStorage.removeItem('articuladas.estructuras.v1'));
    await cargar(3); await p.fill('#msname', 'Uno'); await p.click('#mssave');
    await cargar(4); await p.fill('#msname', 'Dos'); await p.click('#mssave');
    await fotograma();
    const f = await exportar('json');
    assert.strictEqual(f.nombre, 'mis-estructuras-articuladas.json');
    const o = JSON.parse(f.texto);
    assert.deepStrictEqual(o.estructuras.map((x) => x.name), ['Uno', 'Dos']);
    // «Uno» cambia en el navegador: al restaurar, la de la copia entra como «Uno (2)»; «Dos» es idéntica y se salta
    await p.selectOption('#ejemplo', 'u:0'); await fotograma();
    await p.evaluate(() => { EA.app.doc.aplicar((e) => { e.cargas[0].P = 9; }); EA.app.actualizar(false); });
    await p.click('#mssave'); await p.click('#msyes'); await fotograma();
    const antes = await estado();
    await importar(f.nombre, f.texto);
    assert.deepStrictEqual((await guardadas()).map((x) => x.name), ['Uno', 'Dos', 'Uno (2)']);
    assert.match(await nota(), /1 estructura añadida/);
    assert.deepStrictEqual(await estado(), antes, 'restaurar la copia no cambia el editor');
    await importar(f.nombre, f.texto);
    assert.match(await nota(), /No había estructuras nuevas/);
  });

  await prueba('importar: archivos no válidos, incompletos, de otra versión o de la aplicación de inercias no cambian nada', async () => {
    await cargar(3);
    const antes = await estado(), lista = await guardadas();
    const casos = [
      ['roto.json', '{"app":"estructuras-articuladas",', /No se ha podido leer/],
      ['futuro.json', JSON.stringify({ app: 'estructuras-articuladas', v: 9, estructura: {} }), /versión más moderna/],
      ['inercia.json', JSON.stringify({ app: 'ejes-principales-inercia', v: 1, BP: [{ t: 'rect', d: { b: 10, h: 20 } }] }), /momentos de inercia/],
      ['incompleta.json', JSON.stringify({ app: 'estructuras-articuladas', v: 1, estructura: { nudos: [{ id: 'n1', nombre: 'A', x: 0, y: 0 }], barras: [{ id: 'b1', a: 'n1', b: 'n9' }], apoyos: [], cargas: [] } }), /barra con datos no válidos/],
      ['otra.json', JSON.stringify({ hola: 1 }), /No se ha podido leer/],
      ['roto.svg', '<svg xmlns="http://www.w3.org/2000/svg"><line', /SVG no es válido/]
    ];
    for (const [n, t, re] of casos) {
      await importar(n, t);
      assert.match(await nota(), re, n);
      assert.ok(await p.evaluate(() => document.getElementById('bmsg').classList.contains('err')), n);
      assert.deepStrictEqual(await estado(), antes, n);
      assert.deepStrictEqual(await guardadas(), lista, n);
    }
  });

  await prueba('SVG de otro programa: vista previa con la escala, sin flechas, textos ni cotas como barras; cancelar no cambia nada', async () => {
    await cargar(3);
    const antes = await estado();
    // cercha de 3 recuadros dibujada en mm (escala 1:100), con una carga (flecha), un texto y una cota discontinua
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200mm" height="100mm" viewBox="0 0 200 100">
      <style>.b{fill:none;stroke:#000;stroke-width:.5}</style>
      <g id="estructura"><polyline class="b" points="20,80 60,80 100,80 140,80"/><line class="b" x1="20" y1="80" x2="60" y2="40"/><line class="b" x1="60" y1="40" x2="100" y2="40"/>
      <line class="b" x1="100" y1="40" x2="140" y2="80"/><line class="b" x1="60" y1="40" x2="60" y2="80"/><line class="b" x1="100" y1="40" x2="100" y2="80"/><path class="b" d="M60 80 L100 40"/></g>
      <line x1="80" y1="10" x2="80" y2="35" stroke="#000" marker-end="url(#m)"/><path d="M80 40 L77 33 L83 33 Z" fill="#000"/>
      <text x="85" y="20">P = 10 kN</text><line x1="20" y1="92" x2="140" y2="92" stroke="#000" stroke-dasharray="2 1"/>
      <path d="M20 80 C 40 95, 60 95, 80 80" fill="none" stroke="#000"/></svg>`;
    await importar('cercha-cad.svg', svg);
    assert.ok(await p.isVisible('#svgdlg'), 'vista previa');
    assert.strictEqual(await p.inputValue('#svgesc'), '100');
    const info = await p.textContent('#svginfo');
    assert.match(info, /6 nudos y 9 barras/, info);
    assert.match(info, /12,00 × 4,00 m/);
    assert.match(info, /no tiene apoyos ni cargas/);
    assert.match(info, /1 texto,.*1 flecha,.*1 figura rellena.*1 trazo discontinuo.*1 curva o arco/, info);
    // otra escala cambia la medida; a 1:10 los nudos quedan demasiado cerca y no se puede aceptar
    await p.selectOption('#svgesc', '50'); await fotograma();
    assert.match(await p.textContent('#svginfo'), /6,00 × 2,00 m/);
    await p.selectOption('#svgesc', '10'); await fotograma();
    assert.match(await p.textContent('#svgerr'), /a menos de 0,50 m/);
    assert.ok(await p.isDisabled('#svggo'));
    await p.click('#svgno'); await fotograma();
    assert.ok(!(await p.isVisible('#svgdlg')));
    assert.deepStrictEqual(await estado(), antes, 'cancelar no cambia nada');
    // aceptar a 1:100
    await importar('cercha-cad.svg', svg);
    await p.click('#svggo'); await fotograma();
    const e = await estado();
    assert.strictEqual(e.nudos.length, 6); assert.strictEqual(e.barras.length, 9);
    assert.strictEqual(e.apoyos.length, 0); assert.strictEqual(e.cargas.length, 0);
    assert.match(await nota(), /Añade los apoyos y las cargas/);
    await p.click('#undo'); await fotograma();
    assert.deepStrictEqual(await estado(), antes, 'se deshace');
  });

  // ---------- Ejercicio · PDF ----------
  const pdf = async (marcar) => {
    await p.click('#msexp'); await p.click('#msmenu [data-x="pdf"]'); await fotograma();
    if (marcar) for (const [k, v] of Object.entries(marcar)) { if (v) await p.check(`#pdfdlg [data-pb="${k}"]`); else await p.uncheck(`#pdfdlg [data-pb="${k}"]`); }
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('#pdfgo')]);
    const b = fs.readFileSync(await d.path());
    return { nombre: d.suggestedFilename(), bytes: b, datos: await p.evaluate(() => { const c = EA.app.ultimaCaptura; return { R: !!c.R, N: !!c.N, S: !!c.S, T: !!c.T, textos: c.figEnunciado.ops.filter((q) => q.t === 't').map((q) => q.s), paginas: EA.app.ultimoPDF.paginas }; }) };
  };
  const paginasPDF = (b) => (b.toString('latin1').match(/\/Type \/Page /g) || []).length;

  await prueba('PDF: el enunciado se descarga solo y no revela resultados; en modo oculto ningún apartado va marcado', async () => {
    await cargar(12);   // examen de 2025: se abre con los resultados ocultos
    await p.fill('#msname', '');   // sin nombre propio: el PDF toma el del examen
    assert.ok(await p.isChecked('#ocultar'));
    await p.click('#msexp'); await p.click('#msmenu [data-x="pdf"]'); await fotograma();
    assert.deepStrictEqual(await p.$$eval('#pdfdlg [data-pb]', (l) => l.map((c) => c.checked)), [false, false, false, false], 'en modo oculto hay que elegir expresamente');
    assert.match(await p.textContent('#pdfon'), /Ocultar resultados/);
    assert.ok(await p.isDisabled('#pdfdlg [data-pb="S"]'), 'sin corte elegido no hay método de las secciones');
    assert.match(await p.textContent('#pdfon'), /elige antes en el apartado 3/);
    await p.click('#pdfno');
    const r = await pdf();
    assert.ok(r.bytes.slice(0, 5).toString() === '%PDF-');
    assert.match(r.nombre, /^ejercicio_Examen_de_2025_enunciado\.pdf$/);
    assert.deepStrictEqual([r.datos.R, r.datos.N, r.datos.S, r.datos.T], [false, false, false, false]);
    assert.strictEqual(paginasPDF(r.bytes), 1);
    // en el esquema del enunciado solo hay nudos, cargas y cotas: ningún axil ni reacción
    assert.ok(!r.datos.textos.some((t) => /^[+−]\d|R[ₓᵧ]|R[A-K]/.test(t)), r.datos.textos.join(' '));
    assert.ok(r.datos.textos.some((t) => /P₁ = 10 kN/.test(t)));
    const txt = r.bytes.toString('latin1');
    assert.ok(/FontFile2/.test(txt) && !/DCTDecode/.test(txt), 'tipografía incrustada y figuras vectoriales (sin imágenes)');
    await p.uncheck('#ocultar'); await fotograma();
  });

  await prueba('PDF: solución completa de la Warren con el corte elegido, en inglés y desde el modo oscuro', async () => {
    await p.emulateMedia({ colorScheme: 'dark' });
    await cargar(3);
    await p.fill('#msname', '');
    await metodo('ambos');
    for (const b of ['BC', 'EF', 'BF']) await barraCorte(b);
    await idioma('en');
    const r = await pdf({ R: true, N: true, S: true, T: true });
    assert.deepStrictEqual([r.datos.R, r.datos.N, r.datos.S, r.datos.T], [true, true, true, true]);
    assert.ok(r.datos.paginas >= 5, 'varias páginas: ' + r.datos.paginas);
    assert.strictEqual(paginasPDF(r.bytes), r.datos.paginas);
    assert.match(await nota(), /pages/);
    // los trazos del enunciado salen con los colores del tema claro (tinta oscura sobre el papel)
    const oscuros = await p.evaluate(() => EA.app.ultimaCaptura.figEnunciado.ops.filter((q) => q.t === 'p' && q.stroke).every((q) => q.stroke.reduce((a, v) => a + v, 0) < 2.4));
    assert.ok(oscuros, 'trazos legibles sobre papel blanco');
    await idioma('es');
    await p.emulateMedia({ colorScheme: 'light' });
    await metodo('nudos');
    if (await p.isChecked('#ocultar')) { await p.uncheck('#ocultar'); await fotograma(); }
  });

  await prueba('sin errores de JavaScript', async () => {
    assert.deepStrictEqual(errores, []);
  });

  await p.selectOption('#ejemplo', '4'); await fotograma();
  await p.screenshot({ path: path.join(__dirname, 'capturas', 'claro.png') });
  await navegador.close();
  console.log(`\n${ok} pruebas superadas, ${fallos.length} con fallos.`);
  if (fallos.length) process.exitCode = 1;
})();
