/* =====================================================================
   Estructuras articuladas planas · Textos que hay que traducir
   Reúne, sin ejecutar la aplicación, todas las claves de traducción:
     · las llamadas _t('…') de los archivos js (también _t([...])[k]);
     · los textos de los ejemplos y exámenes (grupo, nombre, nota,
       enunciado, aclaraciones);
     · los textos fijos de index.html: elementos con data-t (su HTML),
       textos sueltos, atributos title, aria-label, placeholder y alt,
       data-txt de los botones y el título de la página.
   Lo usan la prueba de idiomas y la herramienta que lista lo que falta.
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const ARCHIVOS_JS = () => {
  const l = [];
  const rec = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((x) => {
    const p = path.join(d, x.name);
    if (x.isDirectory()) { if (x.name !== 'idiomas') rec(p); } else if (x.name.endsWith('.js')) l.push(p);
  });
  rec(path.join(RAIZ, 'js'));
  return l;
};

// lee un literal de cadena ('…', "…" o `…` sin ${}) que empieza en s[i]; devuelve [texto, fin]
function literal(s, i) {
  const q = s[i];
  let j = i + 1, t = '';
  while (j < s.length && s[j] !== q) {
    if (s[j] === '\\') {
      const c = s[j + 1];
      t += c === 'n' ? '\n' : c === 't' ? '\t' : c;
      j += 2;
      continue;
    }
    if (q === '`' && s[j] === '$' && s[j + 1] === '{') return [null, j];
    t += s[j];
    j += 1;
  }
  return [t, j + 1];
}

function clavesJs(src, archivo, salida) {
  // listas de palabras que se traducen al usarlas: [ '…', '…' ];   // se traducen al usarlas
  src.split('\n').filter((l) => l.includes('se traducen al usarlas')).forEach((l) => {
    (l.match(/'([^'\\]*)'/g) || []).forEach((q) => salida.set(q.slice(1, -1), archivo));
  });
  const re = /_t\(\s*/g;
  let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length;
    if (src[i] === '[') {
      // _t(['a', 'b', 'c'][k])
      i += 1;
      for (;;) {
        while (/[\s,]/.test(src[i])) i += 1;
        if (!/['"`]/.test(src[i])) break;
        const [t, f] = literal(src, i);
        if (t !== null) salida.set(t, archivo);
        i = f;
      }
      continue;
    }
    if (!/['"`]/.test(src[i])) continue;   // _t(variable): se cubre por otras vías
    const [t, f] = literal(src, i);
    if (t !== null) salida.set(t, archivo);
    // cadena concatenada en la misma llamada: no se admite (la clave sería parcial)
    let k = f; while (/\s/.test(src[k])) k += 1;
    if (src[k] === '+') salida.set('\u0000CONCAT ' + archivo + ': ' + t.slice(0, 40), archivo);
  }
}

const ATR = ['title', 'aria-label', 'placeholder', 'alt'];
const ent = (s) => s.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

// HTML estático sencillo: se recorre con una pila de etiquetas
function clavesHtml(html, salida) {
  const cuerpo = html.slice(html.indexOf('<body'));
  const tit = /<title>([^<]*)<\/title>/.exec(html);
  if (tit) salida.set(ent(tit[1].trim()), 'index.html');
  const re = /<(\/?)([a-zA-Z0-9]+)([^>]*?)(\/?)>|([^<]+)/g;
  const pila = [];   // { tag, t (data-t), no (data-no-t) }
  const dentro = (k) => pila.some((x) => x[k]);
  let m;
  while ((m = re.exec(cuerpo))) {
    if (m[5] !== undefined) {
      const s = ent(m[5]).trim();
      if (s && !dentro('t') && !dentro('no') && !dentro('script') && !/^[\d\s.,−+×·:;()\-–=/%°]+$/.test(s)) salida.set(s, 'index.html');
      continue;
    }
    const [, cierra, tag, atr, auto] = m;
    const t = tag.toLowerCase();
    if (cierra) {
      for (let k = pila.length - 1; k >= 0; k -= 1) if (pila[k].tag === t) { pila.length = k; break; }
      continue;
    }
    const tiene = (a) => new RegExp(`(^|\\s)${a}(\\s|=|$)`).test(atr);
    const val = (a) => { const r = new RegExp(`(?:^|\\s)${a}="([^"]*)"`).exec(atr); return r ? ent(r[1]) : null; };
    if (!dentro('no')) {   // los atributos de un contenedor data-no-t sí se traducen
      ATR.forEach((a) => { const v = val(a); if (v && v.trim()) salida.set(v, 'index.html'); });
      const dt = val('data-txt'); if (dt) salida.set(dt, 'index.html');
    }
    if (tiene('data-t')) {
      // HTML interior completo, tal como lo lee el navegador (innerHTML, recortado)
      const ini = m.index + m[0].length;
      let prof = 1, j = ini;
      const r2 = new RegExp(`<(/?)${t}\\b[^>]*>`, 'g');
      r2.lastIndex = ini;
      let q;
      while ((q = r2.exec(cuerpo))) { prof += q[1] ? -1 : 1; if (!prof) { j = q.index; break; } }
      salida.set(cuerpo.slice(ini, j).trim(), 'index.html');
    }
    const vacio = auto || /^(br|img|input|meta|link|hr|circle|path|line|rect)$/.test(t);
    if (!vacio) pila.push({ tag: t, t: tiene('data-t'), no: tiene('data-no-t'), script: t === 'script' || t === 'style' || t === 'svg' });
  }
}

function claves() {
  const salida = new Map();
  ARCHIVOS_JS().forEach((f) => clavesJs(fs.readFileSync(f, 'utf8'), path.relative(RAIZ, f), salida));
  clavesHtml(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8'), salida);
  const EJ = require(path.join(RAIZ, 'datos', 'ejemplos.js'));
  EJ.forEach((e) => {
    [e.grupo, e.nombre, e.nota, e.enunciado, ...(e.aclaraciones || [])].forEach((s) => { if (s) salida.set(s, 'datos/ejemplos.js'); });
  });
  salida.set('Idioma', 'js/i18n.js');
  return salida;
}

module.exports = { claves };
if (require.main === module) {
  const c = claves();
  console.log(JSON.stringify([...c.entries()], null, 1));
}
