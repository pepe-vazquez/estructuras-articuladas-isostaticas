/* =====================================================================
   Estructuras articuladas planas · Geometría plana
   Funciones puras (sin DOM) que comparten el editor y, más adelante,
   el motor de cálculo. Unidades: metros y grados.
   ===================================================================== */
(function (raiz) {
  'use strict';

  const EPS = 1e-9;
  const GRAD = Math.PI / 180;

  // Distancia entre dos puntos {x, y}.
  function distancia(p, q) {
    return Math.hypot(q.x - p.x, q.y - p.y);
  }

  // Producto vectorial (componente z) de los vectores pq y pr.
  function cruz(p, q, r) {
    return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  }

  // Ángulo en grados, normalizado al intervalo (−180, 180].
  function normalizarAngulo(a) {
    let r = ((a % 360) + 360) % 360;
    if (r > 180) r -= 360;
    if (Math.abs(r) < EPS) r = 0;
    return r;
  }

  // Ángulo agudo (0 a 90°) de un segmento con la horizontal.
  function anguloConHorizontal(p, q) {
    const dx = Math.abs(q.x - p.x);
    const dy = Math.abs(q.y - p.y);
    return Math.atan2(dy, dx) / GRAD;
  }

  // Proyección del punto p sobre el segmento ab.
  // Devuelve t (0 en a, 1 en b) y la distancia del punto a la recta.
  function proyeccionEnSegmento(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const L2 = dx * dx + dy * dy;
    if (L2 < EPS) return { t: 0, d: distancia(p, a) };
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2;
    const d = Math.abs(dx * (p.y - a.y) - dy * (p.x - a.x)) / Math.sqrt(L2);
    return { t, d };
  }

  // ¿Se cortan los segmentos ab y cd en un punto interior de los dos?
  // Si comparten un extremo no se considera cruce.
  function cruceInterior(a, b, c, d, tol) {
    const t = tol || 1e-6;
    const d1 = cruz(a, b, c);
    const d2 = cruz(a, b, d);
    const d3 = cruz(c, d, a);
    const d4 = cruz(c, d, b);
    const escala = Math.max(distancia(a, b), distancia(c, d), 1);
    const lim = t * escala;
    return ((d1 > lim && d2 < -lim) || (d1 < -lim && d2 > lim)) &&
           ((d3 > lim && d4 < -lim) || (d3 < -lim && d4 > lim));
  }

  // ¿Están los segmentos ab y cd sobre la misma recta y se solapan en una longitud?
  function solapeColineal(a, b, c, d, tol) {
    const t = tol || 1e-6;
    const L = distancia(a, b);
    if (L < EPS) return false;
    const escala = Math.max(L, 1);
    if (Math.abs(cruz(a, b, c)) > t * escala * escala) return false;
    if (Math.abs(cruz(a, b, d)) > t * escala * escala) return false;
    const ux = (b.x - a.x) / L;
    const uy = (b.y - a.y) / L;
    const s = (p) => (p.x - a.x) * ux + (p.y - a.y) * uy;
    const lo = Math.max(0, Math.min(s(c), s(d)));
    const hi = Math.min(L, Math.max(s(c), s(d)));
    return hi - lo > t * escala;
  }

  // Redondeo a una rejilla de paso «paso».
  function aRejilla(v, paso) {
    if (!paso) return v;
    const r = Math.round(v / paso) * paso;
    return Math.abs(r) < EPS ? 0 : Number(r.toFixed(6));
  }

  const Geometria = {
    EPS,
    GRAD,
    distancia,
    cruz,
    normalizarAngulo,
    anguloConHorizontal,
    proyeccionEnSegmento,
    cruceInterior,
    solapeColineal,
    aRejilla
  };

  raiz.EA = raiz.EA || {};
  raiz.EA.Geometria = Geometria;
  if (typeof module !== 'undefined') module.exports = Geometria;
})(typeof window !== 'undefined' ? window : globalThis);
