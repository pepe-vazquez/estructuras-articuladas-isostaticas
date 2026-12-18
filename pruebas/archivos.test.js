/* Pruebas de los archivos (sin navegador):
   · cada ejemplo y examen se exporta en JSON y en SVG (con metadatos) y se vuelve a leer
     idéntico: nudos, barras, apoyos, cargas, cotas bloqueadas y ejercicio;
   · un archivo exportado en un idioma se abre en los otros dos (los números no llevan
     formato de idioma y el ejemplo de origen se guarda por su nombre en castellano);
   · archivos de la aplicación de inercias, de una versión más moderna o dañados dan un
     error claro y no cambian nada;
   · la copia de seguridad se fusiona sin sobrescribir: lo idéntico se salta (también si ya
     se había importado antes con «nombre (2)») y un nombre repetido se numera;
   · el SVG está a escala 1:100 en mm, con capas, y su lectura como dibujo ajeno (solo
     trazos rectos) reconstruye los nudos y las barras.
   Ejecutar desde la carpeta de la aplicación:  node pruebas/archivos.test.js */
'use strict';

const assert = require('assert');
globalThis.EA = {};
require('../js/idiomas/gl.js');
require('../js/idiomas/en.js');
const I18n = require('../js/i18n.js');
globalThis.EA.I18n = I18n;
const M = require('../js/editor/modelo.js');
const Ar = require('../js/archivos/formato.js');
const EJEMPLOS = require('../datos/ejemplos.js');

let ok = 0;
function prueba(nombre, fn) {
  try { fn(); ok += 1; } catch (err) { console.error('✗ ' + nombre + '\n  ' + (err.stack || err.message)); process.exitCode = 1; }
}
const geo = (e) => JSON.stringify(Ar.copiaEstado(e));
const idioma = (l) => I18n._poner(l);

prueba('JSON: ida y vuelta de todos los ejemplos y exámenes, en los tres idiomas', () => {
  for (const l of ['es', 'gl', 'en']) {
    idioma(l);
    EJEMPLOS.forEach((ej, i) => {
      const e = M.desdeEjemplo(ej);
      const ejer = { ejemplo: ej.nombre, metodo: 'nudos', corte: [], parte: null, ordenNudos: [], nudoInicial: null, ocultar: !!ej.ocultar };
      const txt = Ar.textoEstructura(e, ejer, 'prueba ' + i);
      for (const l2 of ['es', 'gl', 'en']) {
        idioma(l2);
        const r = Ar.leerJSON(txt);
        assert.ok(!r.error, ej.nombre + ' (' + l + '→' + l2 + '): ' + r.error);
        assert.strictEqual(r.tipo, 'estructura');
        assert.strictEqual(geo(r.estado), geo(e), ej.nombre);
        assert.strictEqual(r.ejercicio.ejemplo, ej.nombre);
        assert.strictEqual(!!r.ejercicio.ocultar, !!ej.ocultar);
      }
      idioma(l);
    });
  }
  idioma('es');
});

prueba('SVG: escala 1:100 en mm, capas y metadatos que se vuelven a leer idénticos', () => {
  EJEMPLOS.forEach((ej) => {
    const e = M.desdeEjemplo(ej);
    const svg = Ar.svgEstructura(e, null, ej.nombre);
    assert.match(svg, /width="[\d.]+mm"/);
    assert.match(svg, /data-escala="1:100"/);
    for (const capa of ['BARRAS', 'NUDOS', 'APOYOS', 'CARGAS', 'COTAS']) assert.ok(svg.includes('inkscape:label="' + capa + '"'), capa);
    const meta = Ar.metadatosSVG(svg);
    assert.ok(meta, 'metadatos');
    const r = Ar.leerJSON(meta);
    assert.ok(!r.error, r.error);
    assert.strictEqual(geo(r.estado), geo(e), ej.nombre);
  });
  const sin = Ar.svgEstructura(M.desdeEjemplo(EJEMPLOS[3]), null, 'x', { sinMetadatos: true });
  assert.strictEqual(Ar.metadatosSVG(sin), null);
});

prueba('las capas del SVG se nombran en el idioma de la página', () => {
  idioma('en');
  const svg = Ar.svgEstructura(M.desdeEjemplo(EJEMPLOS[0]), null, 'x');
  assert.ok(svg.includes('inkscape:label="MEMBERS"') && svg.includes('inkscape:label="JOINTS"'));
  idioma('es');
});

prueba('errores claros: inercias, versión futura, archivo dañado o estructura no válida', () => {
  assert.match(Ar.leerJSON('{"app":"ejes-principales-inercia","v":1,"BP":[]}').error, /momentos de inercia/);
  assert.match(Ar.leerJSON('{"app":"estructuras-articuladas","v":99,"estructura":{}}').error, /más moderna/);
  assert.match(Ar.leerJSON('no es json').error, /exportado desde esta página/);
  assert.match(Ar.leerJSON('{"app":"otra","v":1}').error, /exportado desde esta página/);
  assert.match(Ar.leerJSON('{"app":"estructuras-articuladas","v":1}').error, /Falta la estructura/);
  const e = Ar.copiaEstado(M.desdeEjemplo(EJEMPLOS[0]));
  e.nudos[0].x = 'a';
  assert.ok(Ar.leerJSON(JSON.stringify({ app: 'estructuras-articuladas', v: 1, estructura: e })).error);
  const e2 = Ar.copiaEstado(M.desdeEjemplo(EJEMPLOS[0]));
  e2.barras.push({ id: 999, a: e2.nudos[0].id, b: 12345 });
  assert.ok(Ar.leerJSON(JSON.stringify({ app: 'estructuras-articuladas', v: 1, estructura: e2 })).error, 'barra a un nudo inexistente');
});

prueba('copia de seguridad: fusionar sin sobrescribir y sin duplicar al repetir la importación', () => {
  const a = Ar.copiaEstado(M.desdeEjemplo(EJEMPLOS[0])), b = Ar.copiaEstado(M.desdeEjemplo(EJEMPLOS[3]));
  const guardadas = [{ name: 'Uno', estructura: a }];
  const copia = Ar.leerJSON(Ar.textoCopia([{ name: 'Uno', date: '', estructura: b }, { name: 'Dos', date: '', estructura: a }, { name: 'Mala', estructura: { nudos: 1 } }]));
  assert.strictEqual(copia.tipo, 'copia');
  assert.strictEqual(copia.malas, 1);
  const r1 = Ar.fusionar(guardadas, copia.lista);
  assert.deepStrictEqual(r1.lista.map((z) => z.name), ['Uno', 'Uno (2)', 'Dos']);
  assert.deepStrictEqual([r1.nuevas, r1.iguales, r1.renombradas], [2, 0, 1]);
  const r2 = Ar.fusionar(r1.lista, copia.lista);
  assert.strictEqual(r2.lista.length, 3, 'la misma copia otra vez no añade nada');
  assert.deepStrictEqual([r2.nuevas, r2.iguales], [0, 2]);
  assert.match(Ar.leerJSON(Ar.textoCopia([{ name: 'x', estructura: {} }])).error, /ninguna estructura válida/);
});

prueba('dibujo ajeno: los trazos rectos se convierten en nudos y barras a la escala elegida', () => {
  // triángulo de 4 m × 3 m dibujado a 1:100 (40 mm × 30 mm); los extremos se unen si quedan
  // a menos de 1 cm del modelo (0,1 mm del dibujo a 1:100) y la barra repetida se ignora
  const seg = [[[0, 0], [40, 0]], [[40.05, 0.02], [20, 30]], [[20.03, 29.96], [0.04, -0.03]], [[0, 0], [40, 0]]];
  const r = Ar.interpretar(seg, 100);
  assert.ok(!r.error, r.error);
  assert.strictEqual(r.estado.nudos.length, 3);
  assert.strictEqual(r.estado.barras.length, 3);
  assert.strictEqual(r.estado.apoyos.length + r.estado.cargas.length, 0, 'no se inventan apoyos ni cargas');
  const xs = r.estado.nudos.map((n) => n.x), ys = r.estado.nudos.map((n) => n.y);
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 4) < 0.05 && Math.abs(Math.max(...ys) - Math.min(...ys) - 3) < 0.05);
  assert.ok(r.notas.some((t) => /repetidas/.test(t)));
  // un extremo que no llega (3 cm del modelo) no se une en silencio: error claro
  const mal = Ar.interpretar([[[0, 0], [40, 0]], [[40.3, 0.2], [20, 30]], [[20, 30], [0, 0]]], 100);
  assert.match(mal.error, /quedan a menos de/);
  assert.ok(Ar.interpretar([], 100).error);
  assert.strictEqual(Ar.escalaPropuesta(seg) > 0, true);
});

prueba('nombres de archivo sin acentos ni símbolos', () => {
  assert.strictEqual(Ar.nombreArchivo('Cercha 4 recuadros (Pratt) · ñ', 'x'), 'Cercha_4_recuadros_Pratt_n');
  assert.strictEqual(Ar.nombreArchivo('', 'estructura'), 'estructura');
});

console.log(`${ok} pruebas de archivos superadas (archivos.test.js).`);
