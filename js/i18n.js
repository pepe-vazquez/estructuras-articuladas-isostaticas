/* =====================================================================
   Estructuras articuladas planas · Idiomas
   Castellano (idioma de origen), galego e English, con el mismo criterio
   que la aplicación de ejes principales de inercia:
     · idioma al abrir: ?lang=xx en la dirección; si no, la elección guardada
       en este navegador; si no, el del navegador (si está admitido); si no,
       inglés. La elección manual se guarda;
     · selector en la cabecera, un botón por idioma;
     · coma decimal en castellano y gallego, punto en inglés.
   Los textos se escriben en castellano en el código y se traducen con
   t('texto en castellano', valores…). Los diccionarios de cada idioma están
   en js/idiomas/*.js: la clave es el texto en castellano. Si falta una
   clave, se muestra el castellano. {0}, {1}… se sustituyen por valores.
   Para añadir un idioma: copia js/idiomas/en.js, traduce los valores y
   añade su bloque a IDIOMAS.
   ===================================================================== */
(function (raiz) {
  'use strict';

  const IDIOMAS = {
    es: { nombre: 'Español', html: 'es', locale: 'es-ES', dec: ',' },
    gl: { nombre: 'Galego', html: 'gl', locale: 'gl-ES', dec: ',' },
    en: { nombre: 'English', html: 'en', locale: 'en-GB', dec: '.' }
  };
  const CLAVE = 'articuladas-idioma';
  raiz.EA = raiz.EA || {};
  const DIC = raiz.EA.IDIOMAS_DIC = raiz.EA.IDIOMAS_DIC || {};   // js/idiomas/*.js añaden aquí sus textos

  function inicial() {
    try { const q = new URLSearchParams(raiz.location.search).get('lang'); if (q && IDIOMAS[q]) return q; } catch (_) { /* sin dirección */ }
    try { const s = raiz.localStorage.getItem(CLAVE); if (s && IDIOMAS[s]) return s; } catch (_) { /* sin almacenamiento */ }
    const nav = (raiz.navigator && (raiz.navigator.languages && raiz.navigator.languages.length ? raiz.navigator.languages : [raiz.navigator.language || 'en'])) || ['en'];
    for (const l of nav.map((x) => String(x).slice(0, 2).toLowerCase())) {
      if (IDIOMAS[l]) return l;
      if (l === 'ca' || l === 'eu') return 'es';
    }
    return 'en';
  }
  let L = typeof raiz.document !== 'undefined' ? inicial() : 'es';

  const sust = (v, a) => (a.length ? String(v).replace(/\{(\d+)\}/g, (m, i) => (a[i] != null ? a[i] : m)) : v);
  function t(s, ...a) {
    const d = L === 'es' ? null : DIC[L];
    let v = d && Object.prototype.hasOwnProperty.call(d, s) ? d[s] : s;
    if (typeof v === 'function') return v(...a);
    return sust(v, a);
  }
  const falta = (l, s) => !(DIC[l] && Object.prototype.hasOwnProperty.call(DIC[l], s));

  // ---- textos fijos de la página ----
  // · elementos con data-t: se traduce su contenido HTML entero;
  // · atributos title, aria-label, placeholder y alt de cualquier elemento;
  // · textos sueltos (nodos de texto) que tengan traducción.
  const ORIG = new WeakMap();
  const ATR = ['title', 'aria-label', 'placeholder', 'alt'];
  function aplicar(raizDom) {
    const doc = raiz.document; if (!doc) return;
    const base = raizDom || doc.body;
    base.querySelectorAll('[data-t]').forEach((el) => {
      if (!ORIG.has(el)) ORIG.set(el, el.innerHTML.trim());
      const h = t(ORIG.get(el));
      if (el.innerHTML !== h) el.innerHTML = h;
    });
    base.querySelectorAll(ATR.map((a) => `[${a}]`).join(',')).forEach((el) => {
      if (el.parentElement && el.parentElement.closest('[data-no-t]')) return;   // los atributos del propio contenedor sí
      let o = ORIG.get(el);
      if (!o) { o = {}; ATR.forEach((a) => { if (el.hasAttribute(a)) o[a] = el.getAttribute(a); }); ORIG.set(el, o); }
      Object.keys(o).forEach((a) => { const v = t(o[a]); if (el.getAttribute(a) !== v) el.setAttribute(a, v); });
    });
    const it = doc.createTreeWalker(base, 4);
    for (let n = it.nextNode(); n; n = it.nextNode()) {
      if (n.parentElement && n.parentElement.closest('[data-t], [data-no-t], script, style')) continue;
      let o = ORIG.get(n);
      if (o === undefined) {
        const s = n.nodeValue.trim();
        o = s && (!falta('gl', s) || !falta('en', s)) ? s : null;
        ORIG.set(n, o);
      }
      if (o) { const v = n.nodeValue.replace(n.nodeValue.trim(), t(o)); if (v !== n.nodeValue) n.nodeValue = v; }
    }
  }

  const avisos = [];
  function setLang(l) {
    if (!IDIOMAS[l] || l === L) return;
    L = l;
    try { raiz.localStorage.setItem(CLAVE, l); } catch (_) { /* sin almacenamiento */ }
    pintar();
    avisos.forEach((f) => f(l));
  }
  function pintar() {
    const doc = raiz.document; if (!doc) return;
    doc.documentElement.lang = IDIOMAS[L].html;
    if (!ORIG.has(doc)) ORIG.set(doc, doc.title);
    doc.title = t(ORIG.get(doc));
    aplicar();
    const w = doc.getElementById('lsw');
    if (w) { w.setAttribute('aria-label', t('Idioma')); w.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === L))); }
  }
  function montarSelector() {
    const w = raiz.document && raiz.document.getElementById('lsw');
    if (!w || w.childElementCount) return;
    Object.keys(IDIOMAS).forEach((l) => {
      const b = raiz.document.createElement('button');
      b.type = 'button'; b.dataset.lang = l; b.lang = IDIOMAS[l].html; b.textContent = l.toUpperCase(); b.title = IDIOMAS[l].nombre;
      b.addEventListener('click', () => setLang(l));
      w.appendChild(b);
    });
    w.setAttribute('data-no-t', '');
  }

  const I18n = {
    IDIOMAS, DIC, CLAVE, t, falta, aplicar, pintar, montarSelector, setLang,
    lang: () => L,
    dec: () => IDIOMAS[L].dec,
    locale: () => IDIOMAS[L].locale,
    alCambiar: (f) => avisos.push(f),
    _poner: (l) => { if (IDIOMAS[l]) L = l; },   // solo para las pruebas
    _inicial: inicial
  };
  raiz.EA = raiz.EA || {};
  raiz.EA.I18n = I18n;
  if (typeof module !== 'undefined' && module.exports) module.exports = I18n;
})(typeof window !== 'undefined' ? window : globalThis);
