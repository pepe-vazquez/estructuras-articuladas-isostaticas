/* Disponibilidad común de las aplicaciones.
   Los códigos se leen de apps/datos/disponibilidad.json; si no se puede, se usan los de CODIGOS.
   Cuando uno de ellos corresponde al momento actual (hora peninsular española) se muestra un
   aviso en lugar de la aplicación, que después reaparece como estaba. */
(function () {
  'use strict';
  const CODIGOS = ['cd6e7e3a0e0f5f', '111c1bf710a8b6'];
  const DATOS = 'https://pepe-vazquez.github.io/apps/datos/disponibilidad.json';
  const RELEER = 5 * 60 * 1000, COMPROBAR = 10 * 1000, ESPERA = 5 * 1000;
  const TEXTOS = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(
    'eyJlcyI6WyJDZXJyYWRvIHBvciBldmFsdWFjacOzbi4iLCJWdWVsdmUgYSBpbnRlbnRhcmxvIG3DoXMgdGFyZGUuIl0sImdsIjpb' +
    'IlBlY2hhZG8gcG9yIGF2YWxpYWNpw7NuLiIsIlZvbHZlIGludGVudGFsbyBtw6FpcyB0YXJkZS4iXSwiZW4iOlsiQ2xvc2VkIGZv' +
    'ciBhc3Nlc3NtZW50LiIsIlBsZWFzZSB0cnkgYWdhaW4gbGF0ZXIuIl19'
  ), (c) => c.charCodeAt(0))));
  const reloj = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  });
  const equipo = () => performance.timeOrigin + performance.now();
  let codigos = CODIGOS, desfase = Date.now() - equipo(), aviso = null;

  // Resumen de un texto en 32 bits.
  function resumen(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  // Código: 8 cifras hexadecimales que dependen del día y 6 con el intervalo en minutos.
  function cerrada() {
    const p = {};
    reloj.formatToParts(new Date(equipo() + desfase)).forEach((x) => { p[x.type] = x.value; });
    const dia = p.year + '-' + p.month + '-' + p.day, minuto = +p.hour * 60 + +p.minute;
    return codigos.some((c) => {
      if (!/^[0-9a-f]{14}$/.test(c) || parseInt(c.slice(0, 8), 16) !== resumen('d' + dia)) return false;
      const v = parseInt(c.slice(8), 16) ^ (resumen('h' + dia) & 0xffffff);
      return (v >> 12) <= minuto && minuto < (v & 0xfff);
    });
  }

  function comprobar() {
    const cerrar = cerrada();
    if (cerrar === !!aviso) return;
    if (cerrar) {
      const t = TEXTOS[(document.documentElement.lang || 'es').slice(0, 2)] || TEXTOS.es;
      aviso = document.createElement('div');
      aviso.setAttribute('role', 'alert');
      aviso.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;' +
        'justify-content:center;gap:8px;padding:24px;text-align:center;font-family:Archivo,system-ui,sans-serif;' +
        'background:var(--bg,#fff);color:var(--ink,#16191d)';
      t.forEach((texto, i) => {
        const p = document.createElement('p');
        p.textContent = texto;
        p.style.cssText = i ? 'margin:0;font-size:16px' : 'margin:0;font-size:22px;font-weight:700';
        aviso.appendChild(p);
      });
      document.documentElement.appendChild(aviso);
    } else {
      aviso.remove();
      aviso = null;
    }
    document.body.inert = cerrar;
    document.body.style.visibility = cerrar ? 'hidden' : '';
    document.documentElement.style.overflow = cerrar ? 'hidden' : '';
  }

  async function leer() {
    const corte = new AbortController(), fin = setTimeout(() => corte.abort(), ESPERA);
    try {
      const r = await fetch(DATOS, { cache: 'no-store', signal: corte.signal });
      const d = r.ok ? await r.json() : null;
      if (d && Array.isArray(d.codigos)) {
        codigos = d.codigos;
        // La hora la da el servidor; si no se puede leer, se usa la del equipo.
        const h = Date.parse(r.headers.get('date'));
        desfase = (isNaN(h) ? Date.now() : h) - equipo();
      }
    } catch (_) { /* sin conexión o archivo no válido: se mantiene lo último conocido */ }
    clearTimeout(fin);
    comprobar();
  }

  function iniciar() {
    leer();
    setInterval(leer, RELEER);
    setInterval(comprobar, COMPROBAR);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) leer(); });
  }
  if (document.body) iniciar();
  else document.addEventListener('DOMContentLoaded', iniciar);
})();
