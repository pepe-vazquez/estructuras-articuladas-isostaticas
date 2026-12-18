/* =====================================================================
   Estructuras articuladas planas · Motor de cálculo
   Funciones puras, sin DOM ni textos para el estudiante: reciben un modelo
   numérico y devuelven números y códigos. Los procedimientos docentes
   (js/didactica/) y la aplicación redactan las explicaciones.

   Hipótesis: barras rectas articuladas en sus dos extremos, cargas puntuales
   solo en los nudos, esfuerzos solo axiles, peso propio despreciable y
   equilibrio planteado en la geometría sin deformar. Dos barras solo están
   unidas si comparten un nudo: un cruce geométrico no las une.

   Convenio: N > 0 tracción, N < 0 compresión; x → derecha, y ↑ arriba,
   momentos antihorarios positivos.

   Modelo de cálculo (índices, no ids):
     nudos:      [{ x, y }]
     barras:     [{ a, b }]               índices de nudo
     reacciones: [{ k, ux, uy }]          nudo y dirección unitaria de cada reacción
     cargas:     [{ k, fx, fy }]          kN

   Procedimiento:
     1. Matriz de equilibrio A (2n × (b + r)): ΣFx = 0 y ΣFy = 0 en cada nudo.
        Cada barra entra con su vector unitario, calculado con las coordenadas
        (sin ángulos ni cuadrantes): una barra a tracción tira de sus dos nudos
        hacia dentro. Cada reacción entra con su dirección unitaria.
     2. Rango q de A por descomposición en valores singulares (Jacobi), con una
        tolerancia relativa al mayor valor singular.
          m = 2n − q     mecanismos infinitesimales
          h = b + r − q  estados de autoequilibrio (redundancias)
        Isostática estable solo si m = 0 y h = 0. No depende de las cargas.
     3. Si es isostática: A·x = −F (eliminación gaussiana con pivote parcial).
        Con tres reacciones independientes, las reacciones se obtienen del
        equilibrio global y se comparan con las del sistema conjunto.
     4. Comprobaciones: equilibrio global (ΣFx, ΣFy, ΣM), equilibrio de cada nudo
        y acción–reacción en los dos extremos de cada barra.
   ===================================================================== */
(function (raiz) {
  'use strict';

  const TOL_RANGO = 1e-9;      // valor singular nulo: σ < TOL_RANGO · σmax
  // Próxima a una configuración inestable: una fuerza unidad en algún nudo produce axiles y
  // reacciones de módulo conjunto mayor que LIM_AMPLIFICACION (ver «amplificacion»). El
  // criterio es la amplificación, no un ángulo. Solo como referencia orientativa: en un nudo
  // con dos barras simétricas el límite de 20 equivale a unos 3° de desalineación, pero esa
  // equivalencia no es general. En los ejemplos y en cerchas habituales (luz/canto ≤ 15) λ < 12.
  const LIM_AMPLIFICACION = 20;
  const TOL_GEOM = 1e-9;       // longitudes, relativa al tamaño de la estructura
  const TOL_NULO = 1e-5;       // esfuerzo nulo, relativo a la mayor carga aplicada
  const TOL_NULO_ABS = 1e-9;   // esfuerzo nulo, absoluto (kN): ruido numérico, también sin cargas
                               // (absorbe ángulos introducidos con decimales: 33,69° frente a atan(2/3))

  // ---------- Álgebra ----------

  function transpuesta(A) {
    return A[0].map((_, j) => A.map((f) => f[j]));
  }

  // Valores singulares de A (filas × columnas), de mayor a menor, por el método de Jacobi de un lado.
  function valoresSingulares(A) {
    const d = jacobi(A);
    return d ? d.s.slice().sort((x, y) => y - x) : [];
  }

  // Método de Jacobi de un lado: gira las columnas de A (A·V) hasta que son ortogonales.
  // Devuelve U = A·V (columna i = σᵢ·uᵢ) y s (σᵢ de cada columna, sin ordenar).
  function jacobi(A) {
    const m = A.length;
    const p = m ? A[0].length : 0;
    if (!m || !p) return null;
    const U0 = m >= p ? A : transpuesta(A);
    const filas = U0.length, cols = U0[0].length;
    // por columnas (Float64Array): mismas operaciones, en memoria contigua (más rápido)
    const C = [];
    for (let j = 0; j < cols; j += 1) { const v = new Float64Array(filas); for (let k = 0; k < filas; k += 1) v[k] = U0[k][j]; C.push(v); }
    for (let barrido = 0; barrido < 80; barrido += 1) {
      let giro = false;
      for (let i = 0; i < cols - 1; i += 1) {
        const Ci = C[i];
        for (let j = i + 1; j < cols; j += 1) {
          const Cj = C[j];
          let a = 0, b = 0, c = 0;
          for (let k = 0; k < filas; k += 1) {
            const x = Ci[k], y = Cj[k];
            a += x * x;
            b += y * y;
            c += x * y;
          }
          if (c === 0 || Math.abs(c) <= 1e-15 * Math.sqrt(a * b)) continue;
          giro = true;
          const z = (b - a) / (2 * c);
          const t = (z >= 0 ? 1 : -1) / (Math.abs(z) + Math.sqrt(1 + z * z));
          const cs = 1 / Math.sqrt(1 + t * t), sn = cs * t;
          for (let k = 0; k < filas; k += 1) {
            const ui = Ci[k], uj = Cj[k];
            Ci[k] = cs * ui - sn * uj;
            Cj[k] = sn * ui + cs * uj;
          }
        }
      }
      if (!giro) break;
    }
    const s = C.map((v) => { let q = 0; for (let k = 0; k < filas; k += 1) q += v[k] * v[k]; return Math.sqrt(q); });
    const U = [];
    for (let k = 0; k < filas; k += 1) { const f = new Array(cols); for (let j = 0; j < cols; j += 1) f[j] = C[j][k]; U.push(f); }
    return { U, s };
  }

  // Amplificación geométrica de una estructura isostática (matriz de equilibrio A cuadrada
  // y regular): el mayor valor de ‖x‖ (axiles y reacciones) que produce una fuerza unidad
  // aplicada en un nudo, en cualquier dirección. Con la SVD, A⁻¹ = V·Σ⁻¹·Uᵀ y, como V es
  // ortogonal, ‖A⁻¹·f‖ = ‖Σ⁻¹·Uᵀ·f‖. Solo depende de la geometría y de los apoyos.
  // Devuelve { valor, k } (k: nudo donde se alcanza).
  function amplificacion(A, dPrevia) {
    const d = dPrevia || jacobi(A);
    if (!d || A.length !== A[0].length || d.s.some((v) => !(v > 0))) return { valor: Infinity, k: -1 };
    const { U, s } = d;
    const fila = (j) => s.map((si, i) => U[j][i] / (si * si));   // Σ⁻¹·Uᵀ·e_j
    let mejor = { valor: 0, k: -1 };
    for (let k = 0; 2 * k + 1 < A.length; k += 1) {
      const a = fila(2 * k), b = fila(2 * k + 1);
      let aa = 0, bb = 0, ab = 0;
      for (let i = 0; i < a.length; i += 1) { aa += a[i] * a[i]; bb += b[i] * b[i]; ab += a[i] * b[i]; }
      const v = Math.sqrt((aa + bb + Math.sqrt((aa - bb) * (aa - bb) + 4 * ab * ab)) / 2);
      if (v > mejor.valor) mejor = { valor: v, k };
    }
    return mejor;
  }

  // Rango numérico y valores singulares extremos (dPrevia: descomposición ya hecha de A).
  function analizarRango(A, dPrevia) {
    const d = dPrevia || jacobi(A);
    const s = d ? d.s.slice().sort((x, y) => y - x) : [];
    if (!s.length || s[0] === 0) return { rango: 0, s, smax: 0, sminNoNulo: 0 };
    const tol = TOL_RANGO * s[0];
    const nz = s.filter((v) => v > tol);
    return { rango: nz.length, s, smax: s[0], sminNoNulo: nz[nz.length - 1] };
  }

  function rango(A) { return analizarRango(A).rango; }

  // Resuelve A·x = c (A cuadrada) por eliminación gaussiana con pivote parcial.
  function resolverLineal(A, c) {
    const n = A.length;
    const M = A.map((f, i) => [...f, c[i]]);
    for (let k = 0; k < n; k += 1) {
      let p = k;
      for (let i = k + 1; i < n; i += 1) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
      if (Math.abs(M[p][k]) < 1e-300) return null;
      [M[k], M[p]] = [M[p], M[k]];
      for (let i = k + 1; i < n; i += 1) {
        const f = M[i][k] / M[k][k];
        if (f) for (let j = k; j <= n; j += 1) M[i][j] -= f * M[k][j];
      }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i -= 1) {
      let v = M[i][n];
      for (let j = i + 1; j < n; j += 1) v -= M[i][j] * x[j];
      x[i] = v / M[i][i];
    }
    return x;
  }

  // ---------- Matrices del modelo ----------

  function vectorBarra(m, b) {
    const P = m.nudos[b.a], Q = m.nudos[b.b];
    const L = Math.hypot(Q.x - P.x, Q.y - P.y);
    return { L, ux: L ? (Q.x - P.x) / L : 0, uy: L ? (Q.y - P.y) / L : 0 };
  }

  // Matriz de equilibrio de los nudos: filas 2k (ΣFx) y 2k + 1 (ΣFy) del nudo k;
  // columnas: el axil de cada barra (tracción +) y después cada reacción.
  function matrizEquilibrio(m, sinReacciones) {
    const n = m.nudos.length, nb = m.barras.length, nr = sinReacciones ? 0 : m.reacciones.length;
    const A = [];
    for (let k = 0; k < 2 * n; k += 1) A.push(new Array(nb + nr).fill(0));
    m.barras.forEach((b, i) => {
      const { ux, uy } = vectorBarra(m, b);
      // la barra a tracción tira del nudo a hacia b y del nudo b hacia a
      A[2 * b.a][i] += ux; A[2 * b.a + 1][i] += uy;
      A[2 * b.b][i] -= ux; A[2 * b.b + 1][i] -= uy;
    });
    if (!sinReacciones) {
      m.reacciones.forEach((r, j) => {
        A[2 * r.k][nb + j] += r.ux;
        A[2 * r.k + 1][nb + j] += r.uy;
      });
    }
    return A;
  }

  // Vector de cargas F (2n): Fx y Fy de cada nudo.
  function vectorCargas(m) {
    const F = new Array(2 * m.nudos.length).fill(0);
    m.cargas.forEach((c) => { F[2 * c.k] += c.fx; F[2 * c.k + 1] += c.fy; });
    return F;
  }

  // Punto de referencia para los momentos: el centro de los nudos
  // (mejor condicionado que el origen si la estructura está lejos de él).
  function centro(m) {
    const n = m.nudos.length || 1;
    return {
      x: m.nudos.reduce((s, p) => s + p.x, 0) / n,
      y: m.nudos.reduce((s, p) => s + p.y, 0) / n
    };
  }

  // Ecuaciones del sólido rígido (ΣFx, ΣFy, ΣM respecto a O) para las reacciones.
  function matrizGlobal(m, O) {
    const A = [[], [], []];
    m.reacciones.forEach((r) => {
      const P = m.nudos[r.k];
      A[0].push(r.ux);
      A[1].push(r.uy);
      A[2].push((P.x - O.x) * r.uy - (P.y - O.y) * r.ux);
    });
    return A;
  }

  function rangoReacciones(m) {
    return m.reacciones.length ? rango(matrizGlobal(m, centro(m))) : 0;
  }

  // Número de partes conectadas por barras (un nudo suelto es una parte).
  function partes(m) {
    const padre = m.nudos.map((_, i) => i);
    const raizDe = (x) => (padre[x] === x ? x : (padre[x] = raizDe(padre[x])));
    m.barras.forEach((b) => { padre[raizDe(b.a)] = raizDe(b.b); });
    return new Set(m.nudos.map((_, i) => raizDe(i))).size;
  }

  // Tamaño de la estructura (diagonal de su caja), para las tolerancias geométricas.
  function escala(m) {
    if (!m.nudos.length) return 1;
    const xs = m.nudos.map((p) => p.x), ys = m.nudos.map((p) => p.y);
    return Math.max(Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), 1e-6);
  }

  // ---------- Validación de la geometría ----------
  // Lista de { codigo, grave, ... }. Los graves impiden calcular.
  //   barra-nula, barra-duplicada, nudos-coincidentes, nudo-aislado (graves)
  //   desconectada, alineada, sin-apoyos, pocas-reacciones, reacciones-concurrentes
  function validar(m) {
    const lista = [];
    const L0 = TOL_GEOM * escala(m);
    m.barras.forEach((b, i) => {
      if (b.a === b.b || vectorBarra(m, b).L <= L0) lista.push({ codigo: 'barra-nula', grave: true, barras: [i] });
    });
    const vistas = new Map();
    m.barras.forEach((b, i) => {
      const k = Math.min(b.a, b.b) + '-' + Math.max(b.a, b.b);
      if (vistas.has(k)) lista.push({ codigo: 'barra-duplicada', grave: true, barras: [vistas.get(k), i] });
      else vistas.set(k, i);
    });
    for (let i = 0; i < m.nudos.length; i += 1) {
      for (let j = i + 1; j < m.nudos.length; j += 1) {
        if (Math.hypot(m.nudos[i].x - m.nudos[j].x, m.nudos[i].y - m.nudos[j].y) <= L0) {
          lista.push({ codigo: 'nudos-coincidentes', grave: true, nudos: [i, j] });
        }
      }
    }
    m.nudos.forEach((_, k) => {
      if (!m.barras.some((b) => b.a === k || b.b === k)) lista.push({ codigo: 'nudo-aislado', grave: true, nudos: [k] });
    });
    const p = partes(m);
    if (m.barras.length && p > 1) lista.push({ codigo: 'desconectada', grave: false, partes: p });
    if (m.nudos.length >= 3 && m.barras.length) {
      const O = centro(m);
      const sv = valoresSingulares(m.nudos.map((q) => [q.x - O.x, q.y - O.y]));
      if (sv.length === 2 && sv[1] <= 1e-9 * Math.max(sv[0], 1e-12)) lista.push({ codigo: 'alineada', grave: false });
    }
    if (!m.reacciones.length) lista.push({ codigo: 'sin-apoyos', grave: false });
    else if (rangoReacciones(m) < 3) {
      lista.push({ codigo: m.reacciones.length < 3 ? 'pocas-reacciones' : 'reacciones-concurrentes', grave: false });
    }
    return lista;
  }

  // ---------- Clasificación (independiente de las cargas) ----------
  //   'vacia'          sin barras
  //   'isostatica'     m = 0 y h = 0
  //   'hiperestatica'  m = 0 y h > 0 (estable, con redundancias)
  //   'mecanismo'      m > 0 y h = 0
  //   'mixta'          m > 0 y h > 0 (mecanismos y redundancias a la vez)
  // Mecanismos internos: los de la estructura sin apoyos, descontados sus 3
  // movimientos de sólido rígido (2n − q_b − 3); externos: el resto (m − internos).
  // Redundancias internas: autoequilibrio de las barras solas (b − q_b); de apoyo: el resto.
  // La clasificación solo depende de la geometría, las barras y los apoyos, y se pide varias
  // veces por actualización (diagnóstico y cálculo): se recuerda la última.
  let ultima = { clave: null, C: null };
  function clasificar(m) {
    const clave = JSON.stringify([m.nudos, m.barras, m.reacciones]);
    if (clave === ultima.clave) return Object.assign({}, ultima.C);
    const C = clasificarSinMemoria(m);
    ultima = { clave, C };
    return Object.assign({}, C);
  }
  function clasificarSinMemoria(m) {
    const n = m.nudos.length, b = m.barras.length, r = m.reacciones.length;
    const base = {
      n, b, r, ecuaciones: 2 * n, incognitas: b + r, cumpleRecuento: b + r === 2 * n,
      partes: partes(m), rangoReacciones: rangoReacciones(m)
    };
    if (!b) return Object.assign(base, { tipo: 'vacia', rango: 0, m: 2 * n, h: r, mInt: 0, mExt: 2 * n, hInt: 0, hExt: r });
    const A0 = matrizEquilibrio(m), D0 = jacobi(A0);   // una sola descomposición para rango y amplificación
    const R = analizarRango(A0, D0);
    const q = R.rango;
    const mec = 2 * n - q, h = b + r - q;
    // si el conjunto es isostático (q = b + r), las columnas de las barras son independientes y
    // q_b = b sin calcularlo (es la mitad del coste con estructuras grandes)
    const qb = mec === 0 && h === 0 ? b : rango(matrizEquilibrio(m, true));
    const libres = 2 * n - qb;                         // movimientos posibles sin apoyos
    const mInt = Math.min(mec, Math.max(0, libres - 3));
    const mExt = mec - mInt;
    const hInt = b - qb;
    const hExt = h - hInt;
    let tipo;
    if (mec === 0 && h === 0) tipo = 'isostatica';
    else if (mec === 0) tipo = 'hiperestatica';
    else if (h === 0) tipo = 'mecanismo';
    else tipo = 'mixta';
    const condicion = R.smax ? R.sminNoNulo / R.smax : 0;
    const amp = tipo === 'isostatica' ? amplificacion(A0, D0) : { valor: Infinity, k: -1 };
    return Object.assign(base, {
      tipo, rango: q, rangoBarras: qb, m: mec, h, mInt, mExt, hInt, hExt,
      condicion, amplificacion: amp.valor, nudoCritico: amp.k,
      casiMecanismo: tipo === 'isostatica' && amp.valor > LIM_AMPLIFICACION
    });
  }

  // ---------- Resolución ----------
  // Devuelve { valido, C, validacion } y, si la estructura es isostática y está bien definida:
  //   N[] (axiles, kN), R[] (reacciones según su dirección, kN), estados[] ('traccion' |
  //   'compresion' | 'nulo'), metodoReacciones ('global' | 'conjunto') y comprobaciones.
  function resolver(m) {
    const validacion = validar(m);
    const C = clasificar(m);
    const salida = { valido: false, C, validacion };
    if (validacion.some((v) => v.grave) || C.tipo !== 'isostatica') return salida;
    const nb = m.barras.length;
    const A = matrizEquilibrio(m);
    const F = vectorCargas(m);
    const x = resolverLineal(A, F.map((v) => -v));
    if (!x || x.some((v) => !Number.isFinite(v))) return salida;
    let N = x.slice(0, nb);
    let R = x.slice(nb);

    // Reacciones por equilibrio global cuando hay exactamente tres reacciones independientes.
    let metodoReacciones = 'conjunto';
    let difReacciones = 0;
    const O = centro(m);
    if (m.reacciones.length === 3 && rangoReacciones(m) === 3) {
      let sx = 0, sy = 0, sm = 0;
      m.cargas.forEach((c) => {
        const P = m.nudos[c.k];
        sx += c.fx; sy += c.fy; sm += (P.x - O.x) * c.fy - (P.y - O.y) * c.fx;
      });
      const Rg = resolverLineal(matrizGlobal(m, O), [-sx, -sy, -sm]);
      if (Rg && Rg.every(Number.isFinite)) {
        metodoReacciones = 'global';
        difReacciones = Math.max(...Rg.map((v, i) => Math.abs(v - R[i])));
        R = Rg;
      }
    }

    // Esfuerzos nulos: por debajo de TOL_NULO veces la mayor carga aplicada. La escala son
    // solo las cargas (no los axiles ni las reacciones, que en una estructura próxima a una
    // configuración inestable pueden ser enormes y harían «nulas» fuerzas pequeñas pero reales).
    // Es independiente del redondeo con que se muestran los resultados (dos decimales).
    const Fmax = m.cargas.reduce((v, c) => Math.max(v, Math.hypot(c.fx, c.fy)), 0);
    const escF = Fmax;
    const umbral = Math.max(TOL_NULO * Fmax, TOL_NULO_ABS);   // absoluta: casos sin cargas
    const cero = (v) => (Math.abs(v) <= umbral ? 0 : v);
    const N0 = N, R0 = R;   // sin redondear: para las comprobaciones
    N = N.map(cero);
    R = R.map(cero);

    // Comprobaciones (con los valores sin redondear para la presentación).
    let sumFx = 0, sumFy = 0, sumM = 0;
    m.cargas.forEach((c) => {
      const P = m.nudos[c.k];
      sumFx += c.fx; sumFy += c.fy; sumM += P.x * c.fy - P.y * c.fx;
    });
    m.reacciones.forEach((r, j) => {
      const P = m.nudos[r.k];
      const fx = R0[j] * r.ux, fy = R0[j] * r.uy;
      sumFx += fx; sumFy += fy; sumM += P.x * fy - P.y * fx;
    });
    const res = F.slice();
    m.barras.forEach((b, i) => {
      const { ux, uy } = vectorBarra(m, b);
      res[2 * b.a] += N0[i] * ux; res[2 * b.a + 1] += N0[i] * uy;
      res[2 * b.b] -= N0[i] * ux; res[2 * b.b + 1] -= N0[i] * uy;
    });
    m.reacciones.forEach((r, j) => { res[2 * r.k] += R0[j] * r.ux; res[2 * r.k + 1] += R0[j] * r.uy; });
    const maxNudo = Math.max(0, ...res.map(Math.abs));
    // acción y reacción: la fuerza de la barra sobre su nudo inicial y sobre su nudo final
    const maxBarra = Math.max(0, ...m.barras.map((b, i) => {
      const { ux, uy } = vectorBarra(m, b);
      const sobreA = [N0[i] * ux, N0[i] * uy];
      const sobreB = [-N0[i] * ux, -N0[i] * uy];
      return Math.hypot(sobreA[0] + sobreB[0], sobreA[1] + sobreB[1]);
    }));
    const tolF = 1e-7 * Math.max(escF, ...N0.map(Math.abs), ...R0.map(Math.abs), 1);   // error de redondeo
    const tolM = tolF * Math.max(escala(m), Math.hypot(O.x, O.y), 1);
    const comprobaciones = {
      sumFx, sumFy, sumM, maxNudo, maxBarra, difReacciones,
      okFx: Math.abs(sumFx) <= tolF, okFy: Math.abs(sumFy) <= tolF, okM: Math.abs(sumM) <= tolM,
      okNudos: maxNudo <= tolF, okBarras: maxBarra <= tolF, okReacciones: difReacciones <= tolF
    };
    comprobaciones.ok = comprobaciones.okFx && comprobaciones.okFy && comprobaciones.okM &&
      comprobaciones.okNudos && comprobaciones.okBarras && comprobaciones.okReacciones;
    const estados = N.map((v) => (v > 0 ? 'traccion' : v < 0 ? 'compresion' : 'nulo'));
    return { valido: true, C, validacion, N, R, estados, metodoReacciones, comprobaciones };
  }

  const Motor = {
    TOL_RANGO, LIM_AMPLIFICACION, TOL_NULO, TOL_NULO_ABS, TOL_GEOM, amplificacion,
    valoresSingulares, analizarRango, rango, resolverLineal,
    matrizEquilibrio, vectorCargas, matrizGlobal, rangoReacciones, partes, escala, centro,
    validar, clasificar, resolver
  };

  raiz.EA = raiz.EA || {};
  raiz.EA.Motor = Motor;
  if (typeof module !== 'undefined') module.exports = Motor;
})(typeof window !== 'undefined' ? window : globalThis);
