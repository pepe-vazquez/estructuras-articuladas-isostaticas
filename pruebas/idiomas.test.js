/* Pruebas de los idiomas (castellano, galego, English), sin navegador:
   · todos los textos de la aplicación tienen traducción al gallego y al inglés
     (llamadas t('…') de los archivos js, textos fijos de index.html y textos de
     los ejemplos y exámenes); si falta alguno, se lista;
   · cada traducción conserva los valores {0}, {1}… y las etiquetas HTML de su clave;
   · si falta una clave, se muestra el castellano;
   · idioma al abrir: ?lang= en la dirección, después la elección guardada, después
     el idioma del navegador (si está admitido) y, si no, inglés;
   · coma decimal en castellano y gallego, punto en inglés;
   · los textos de los pasos de resolución cambian de idioma y los valores no.
   Ejecutar desde la carpeta de la aplicación:  node pruebas/idiomas.test.js */
'use strict';

const assert = require('assert');
const path = require('path');
const fs = require('fs');
globalThis.EA = {};
require('../js/idiomas/gl.js');
require('../js/idiomas/en.js');
const I18n = require('../js/i18n.js');
globalThis.EA.I18n = I18n;
const { claves } = require('./claves.js');

let ok = 0;
function prueba(nombre, fn) {
  try { fn(); ok += 1; } catch (err) { console.error('✗ ' + nombre + '\n  ' + err.message); process.exitCode = 1; }
}

const C = claves();
const DIC = globalThis.EA.IDIOMAS_DIC;

prueba('todas las claves tienen traducción al gallego y al inglés', () => {
  const faltan = [];
  ['gl', 'en'].forEach((l) => C.forEach((archivo, k) => {
    if (k.startsWith('\u0000')) faltan.push(`${l}: ${k.slice(1)} (cadena partida con +)`);
    else if (!Object.prototype.hasOwnProperty.call(DIC[l], k)) faltan.push(`${l} · ${archivo}: ${JSON.stringify(k).slice(0, 110)}`);
  }));
  assert.ok(!faltan.length, `faltan ${faltan.length} traducciones:\n  ` + faltan.join('\n  '));
});

prueba('las traducciones conservan los valores {n} y las etiquetas HTML', () => {
  const ph = (s) => (s.match(/\{\d+\}/g) || []).sort().join();
  const tags = (s) => (s.match(/<\/?[a-z][a-z0-9]*/gi) || []).sort().join();
  const mal = [];
  ['gl', 'en'].forEach((l) => Object.entries(DIC[l]).forEach(([k, v]) => {
    if (typeof v !== 'string') return;
    if (ph(k) !== ph(v)) mal.push(`${l} valores: ${k.slice(0, 60)}`);
    if (tags(k) !== tags(v)) mal.push(`${l} etiquetas: ${k.slice(0, 60)}`);
  }));
  assert.ok(!mal.length, mal.join('\n  '));
});

prueba('sin clave, el castellano; con valores, sustituidos', () => {
  I18n._poner('en');
  assert.strictEqual(I18n.t('Texto que no está en ningún diccionario'), 'Texto que no está en ningún diccionario');
  assert.strictEqual(I18n.t('Paso {0}: nudo {1}', 3, 'B'), 'Step 3: joint B');
  I18n._poner('gl');
  assert.strictEqual(I18n.t('Paso {0}: nudo {1}', 3, 'B'), 'Paso 3: nó B');
  I18n._poner('es');
  assert.strictEqual(I18n.t('Paso {0}: nudo {1}', 3, 'B'), 'Paso 3: nudo B');
});

prueba('idioma al abrir: dirección, elección guardada, navegador e inglés', () => {
  const g = globalThis;
  const antes = { location: g.location, localStorage: g.localStorage, navigator: Object.getOwnPropertyDescriptor(g, 'navigator') };
  const poner = (q, guardado, langs) => {
    g.location = { search: q };
    g.localStorage = { getItem: () => guardado, setItem: () => {} };
    Object.defineProperty(g, 'navigator', { value: { languages: langs, language: langs[0] }, configurable: true, writable: true });
    return I18n._inicial();
  };
  try {
    assert.strictEqual(poner('?lang=gl', 'en', ['es-ES']), 'gl', 'la dirección manda');
    assert.strictEqual(poner('?lang=xx', 'en', ['es-ES']), 'en', 'un ?lang no admitido no cuenta');
    assert.strictEqual(poner('', 'gl', ['en-GB']), 'gl', 'después, la elección guardada');
    assert.strictEqual(poner('', null, ['gl-ES', 'es']), 'gl', 'después, el navegador');
    assert.strictEqual(poner('', null, ['fr-FR', 'es-ES']), 'es', 'el primero admitido de la lista del navegador');
    assert.strictEqual(poner('', null, ['ca-ES']), 'es', 'catalán y euskera: castellano, como en Inercias');
    assert.strictEqual(poner('', null, ['fr-FR', 'de']), 'en', 'si ninguno está admitido, inglés');
  } finally {
    g.location = antes.location; g.localStorage = antes.localStorage;
    if (antes.navigator) Object.defineProperty(g, 'navigator', antes.navigator); else delete g.navigator;
  }
});

prueba('separador decimal: coma en castellano y gallego, punto en inglés', () => {
  const S = require('../js/graficos/svg.js');
  I18n._poner('es'); assert.strictEqual(S.num(-2.5), '−2,50');
  I18n._poner('gl'); assert.strictEqual(S.num(-2.5), '−2,50');
  I18n._poner('en'); assert.strictEqual(S.num(-2.5), '−2.50'); assert.strictEqual(S.numCorto(4.618802), '4.62');
  I18n._poner('es');
});

prueba('los pasos del método de los nudos y de las secciones cambian de idioma; los valores no', () => {
  const M = require('../js/editor/modelo.js'); globalThis.EA.Modelo = M;
  globalThis.EA.Svg = require('../js/graficos/svg.js');
  globalThis.EA.Motor = require('../js/nucleo/motor.js');
  Object.assign(globalThis.EA, { Isostatismo: require('../js/didactica/isostatismo.js') });
  const Calculo = require('../js/didactica/calculo.js'); globalThis.EA.Calculo = Calculo;
  globalThis.EA.Cuerpos = require('../js/didactica/cuerpos.js');
  globalThis.EA.Equilibrio = require('../js/didactica/equilibrio.js');
  globalThis.EA.Resultados = require('../js/graficos/resultados.js');
  globalThis.EA.CuerposG = require('../js/graficos/cuerpos.js');
  const Nudos = require('../js/didactica/nudos.js'); globalThis.EA.Nudos = Nudos;
  const NG = require('../js/graficos/nudos.js');
  const EJ = require('../datos/ejemplos.js');
  const e = M.desdeEjemplo(EJ.find((x) => x.nombre === 'Examen de 1990'));
  const r = Calculo.calcular(e);
  const T = Nudos.resolver(e, r, []);
  const txt = (l) => { I18n._poner(l); return NG.pasos(T, {}).replace(/<[^>]*>/g, ' '); };
  const es = txt('es'), en = txt('en'), gl = txt('gl');
  I18n._poner('es');
  assert.match(es, /Nudo/); assert.doesNotMatch(en, /\bNudo\b/); assert.match(en, /Joint/); assert.match(gl, /Nó/);
  // los mismos números en los tres idiomas (con su separador decimal)
  const nums = (s) => (s.match(/−?\d+[.,]\d+/g) || []).map((x) => x.replace(',', '.'));
  assert.deepStrictEqual(nums(en), nums(es));
  assert.deepStrictEqual(nums(gl), nums(es));
});

prueba('criterios comunes: «subestructura», no «parte»; «no genera momento», no «no da momento»; carga en verde azulado', () => {
  const malas = (d, re) => Object.entries(d).flat().filter((x) => typeof x === 'string' && re.test(x.replace(/[Ff]orma parte d/g, '')) && !/la parte en dos|parte de arriba/.test(x));
  const dic = (l) => fs.readFileSync(path.join(__dirname, '..', 'js/idiomas', l + '.js'), 'utf8').split('\n');
  assert.deepStrictEqual(malas(dic('gl'), /(^|[^\wá-ú])[Pp]artes?([^\wá-ú]|$)|dan? momento|dá momento/), []);
  assert.deepStrictEqual(malas(dic('en').filter((l) => /subestructura|momento/.test(l)), /\b(the|this|that|one|each|other|two|three) parts?\b|gives? no moment/i), []);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'css/estilos.css'), 'utf8'), /--ld: light-dark\(#0b7285,/);
});

prueba('no hay claves sobrantes en los diccionarios (aviso, no error)', () => {
  const sobran = Object.keys(DIC.en).filter((k) => !C.has(k));
  if (sobran.length) console.log(`  aviso: ${sobran.length} claves de los diccionarios ya no se usan: ` + sobran.slice(0, 5).map((k) => JSON.stringify(k.slice(0, 40))).join(', '));
});

console.log(`${ok} pruebas de idiomas superadas (${C.size} textos, ${path.basename(__filename)}).`);
