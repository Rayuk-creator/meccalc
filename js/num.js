/* MeccaCalc — equazioni, risolutore e studio delle funzioni (calcolo numerico).
   Nessuna dipendenza dall'interfaccia: si prova con node test/test3.js */
(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' && module.exports ? require('./core.js') : root.Core;
  const CalcError = C.CalcError;
  const SIG = 10;
  const f = x => C.fmt(x, SIG);
  const par = x => (x < 0 ? '(' + f(x) + ')' : f(x));          // numero tra parentesi se negativo
  
  // valori quasi interi o quasi nulli resi esatti (errori di arrotondamento del calcolatore)
  function snap(x, scale) {
    if (!isFinite(x)) return x;
    if (Math.abs(x) <= 1e-12 * Math.max(1, scale || 0)) return 0;
    const r = Math.round(x);
    if (Math.abs(x - r) <= 1e-11 * Math.max(1, Math.abs(x))) return r;
    return x;
  }
  const num = (v, name) => {
    if (typeof v !== 'number' || !isFinite(v)) throw new CalcError('Manca il coefficiente ' + name);
    return v;
  };
  const SUBD = '₀₁₂₃₄₅₆₇₈₉';
  const sub = n => String(n).split('').map(c => SUBD[c]).join('');
  const SUB = [0, 1, 2, 3].map(sub);
  // polinomio scritto come a scuola: «x² − 5x + 6» (niente 1·, niente termini nulli)
  function poly(coefs, vars) {
    let out = '';
    coefs.forEach((c, i) => {
      if (c === 0) return;
      const v = vars[i], a = Math.abs(c);
      const body = v ? (a === 1 ? '' : f(a)) + v : f(a);
      out += out ? (c < 0 ? ' − ' : ' + ') + body : (c < 0 ? '−' : '') + body;
    });
    return out || '0';
  }

  /* ======================= EQUAZIONE DI 2° GRADO ======================= */
  function quadRoots(a, b, c) {
    // radici di a·x² + b·x + c (a ≠ 0), forma numericamente stabile
    const scale = Math.max(b * b, Math.abs(4 * a * c));
    let D = b * b - 4 * a * c;
    if (Math.abs(D) <= 1e-12 * scale) D = 0;
    if (D > 0) {
      const q = -(b + (b >= 0 ? 1 : -1) * Math.sqrt(D)) / 2;
      let x1 = q / a, x2 = q !== 0 ? c / q : -x1;
      x1 = snap(x1); x2 = snap(x2);
      return { D: D, real: [Math.min(x1, x2), Math.max(x1, x2)] };
    }
    if (D === 0) return { D: 0, real: [snap(-b / (2 * a)), snap(-b / (2 * a))] };
    return { D: D, re: snap(-b / (2 * a)), im: Math.sqrt(-D) / (2 * Math.abs(a)) };
  }

  function quadratic(a, b, c) {
    num(a, 'a'); num(b, 'b'); num(c, 'c');
    const steps = [];
    const res = [];
    if (a === 0) {
      if (b === 0) throw new CalcError(c === 0 ? 'a = b = c = 0: ogni x è soluzione (identità)' : 'a = b = 0: equazione impossibile');
      const x = snap(-c / b);
      steps.push('a = 0: l’equazione è di 1° grado: ' + poly([b, c], ['x', '']) + ' = 0');
      steps.push('x = −c / b = −' + par(c) + ' / ' + par(b) + ' = ' + f(x));
      res.push({ l: 'Soluzione', sym: 'x', val: x, q: 'none', sig: SIG });
      return { res: res, steps: steps };
    }
    steps.push('Equazione: ' + poly([a, b, c], ['x²', 'x', '']) + ' = 0   (a = ' + f(a) + ' ; b = ' + f(b) + ' ; c = ' + f(c) + ')');
    const r = quadRoots(a, b, c);
    steps.push('Δ = b² − 4·a·c = ' + par(b) + '² − 4·' + par(a) + '·' + par(c) + ' = ' + f(r.D));
    if (r.real && r.D > 0) {
      steps.push('Δ > 0: due soluzioni reali e distinte');
      steps.push('x = (−b ± √Δ) / (2·a) = (' + f(-b) + ' ± √' + f(r.D) + ') / ' + par(2 * a) + ' = (' + f(-b) + ' ± ' + f(Math.sqrt(r.D)) + ') / ' + par(2 * a));
      steps.push('x₁ = ' + f(r.real[0]) + ' ;  x₂ = ' + f(r.real[1]));
      res.push({ l: 'Prima soluzione', sym: 'x₁', val: r.real[0], q: 'none', sig: SIG }, { l: 'Seconda soluzione', sym: 'x₂', val: r.real[1], q: 'none', sig: SIG });
      steps.push('Scomposizione: ' + (a === 1 ? '' : a === -1 ? '−' : f(a) + '·') + '(' + poly([1, -r.real[0]], ['x', '']) + ')·(' + poly([1, -r.real[1]], ['x', '']) + ')');
    } else if (r.real) {
      steps.push('Δ = 0: due soluzioni reali coincidenti');
      steps.push('x₁ = x₂ = −b / (2·a) = ' + f(-b) + ' / ' + par(2 * a) + ' = ' + f(r.real[0]));
      res.push({ l: 'Soluzione doppia', sym: 'x₁ = x₂', val: r.real[0], q: 'none', sig: SIG });
    } else {
      steps.push('Δ < 0: nessuna soluzione reale (le soluzioni sono complesse coniugate)');
      steps.push('x = −b/(2a) ± i·√(−Δ)/(2|a|) = ' + f(r.re) + ' ± ' + f(r.im) + '·i');
      res.push({ l: 'Soluzioni reali', text: 'nessuna (Δ < 0)' });
      res.push({ l: 'Soluzioni complesse', text: 'x = ' + f(r.re) + ' ± ' + f(r.im) + ' i' });
    }
    const xv = snap(-b / (2 * a)), yv = snap(-r.D / (4 * a));
    steps.push('Vertice della parabola: xV = −b/(2a) = ' + f(xv) + ' ;  yV = −Δ/(4a) = ' + f(yv));
    res.push({ l: 'Vertice della parabola', text: 'V(' + f(xv) + ' ; ' + f(yv) + ')' });
    return { res: res, steps: steps };
  }

  /* ======================= EQUAZIONE DI 3° GRADO ======================= */
  function cubicRealRoot(a, b, c, d) {
    const B = b / a, Cc = c / a, D = d / a;
    const p = Cc - B * B / 3, q = 2 * B * B * B / 27 - B * Cc / 3 + D;
    const disc = q * q / 4 + p * p * p / 27;
    let t;
    if (Math.abs(p) < 1e-14 && Math.abs(q) < 1e-14) t = 0;
    else if (disc > 0) { const s = Math.sqrt(disc); t = Math.cbrt(-q / 2 + s) + Math.cbrt(-q / 2 - s); }
    else {
      const r = 2 * Math.sqrt(-p / 3);
      const arg = Math.max(-1, Math.min(1, (3 * q) / (2 * p) * Math.sqrt(-3 / p)));
      t = r * Math.cos(Math.acos(arg) / 3);
    }
    let x = t - B / 3;
    // affinamento con Newton sul polinomio originale
    for (let i = 0; i < 8; i++) {
      const fx = ((a * x + b) * x + c) * x + d, dfx = (3 * a * x + 2 * b) * x + c;
      if (dfx === 0) break;
      const nx = x - fx / dfx;
      if (!isFinite(nx) || Math.abs(nx - x) <= 1e-16 * Math.max(1, Math.abs(x))) { if (isFinite(nx)) x = nx; break; }
      x = nx;
    }
    return snap(x);
  }

  function cubic(a, b, c, d) {
    num(a, 'a'); num(b, 'b'); num(c, 'c'); num(d, 'd');
    if (a === 0) {
      const r = quadratic(b, c, d);
      r.steps.unshift('a = 0: l’equazione è di 2° grado (b·x² + c·x + d = 0)');
      return r;
    }
    const steps = ['Equazione: ' + poly([a, b, c, d], ['x³', 'x²', 'x', '']) + ' = 0   (a = ' + f(a) + ' ; b = ' + f(b) + ' ; c = ' + f(c) + ' ; d = ' + f(d) + ')'];
    const x1 = cubicRealRoot(a, b, c, d);
    steps.push('Un’equazione di 3° grado ha sempre almeno una soluzione reale: x₁ = ' + f(x1) + '   (formula di Cardano)');
    const b2 = snap(b + a * x1, Math.abs(b)), c2 = snap(c + b2 * x1, Math.abs(c));
    steps.push('Divisione di Ruffini per (' + poly([1, -x1], ['x', '']) + '): ' + poly([a, b2, c2], ['x²', 'x', '']) + ' = 0   (resto ' + f(snap(d + c2 * x1, Math.abs(d))) + ')');
    const r = quadRoots(a, b2, c2);
    steps.push('Δ = ' + par(b2) + '² − 4·' + par(a) + '·' + par(c2) + ' = ' + f(r.D));
    const res = [];
    if (r.real) {
      const all = [x1, r.real[0], r.real[1]].sort((u, v) => u - v);
      steps.push(r.D > 0 ? 'Δ > 0: altre due soluzioni reali' : 'Δ = 0: altre due soluzioni coincidenti');
      steps.push('Soluzioni in ordine crescente: ' + all.map((x, i) => 'x' + SUB[i + 1] + ' = ' + f(x)).join(' ;  '));
      all.forEach((x, i) => res.push({ l: (['Prima', 'Seconda', 'Terza'])[i] + ' soluzione', sym: 'x' + SUB[i + 1], val: x, q: 'none', sig: SIG }));
    } else {
      steps.push('Δ < 0: le altre due soluzioni sono complesse: x = ' + f(r.re) + ' ± ' + f(r.im) + '·i');
      res.push({ l: 'Unica soluzione reale', sym: 'x₁', val: x1, q: 'none', sig: SIG });
      res.push({ l: 'Soluzioni complesse', text: 'x = ' + f(r.re) + ' ± ' + f(r.im) + ' i' });
    }
    return { res: res, steps: steps };
  }

  /* ======================= SISTEMI LINEARI 2×2 e 3×3 (Cramer) ======================= */
  const det2 = m => m[0][0] * m[1][1] - m[0][1] * m[1][0];
  const det3 = m => m[0][0] * m[1][1] * m[2][2] + m[0][1] * m[1][2] * m[2][0] + m[0][2] * m[1][0] * m[2][1]
    - m[0][2] * m[1][1] * m[2][0] - m[0][0] * m[1][2] * m[2][1] - m[0][1] * m[1][0] * m[2][2];
  function rank(m, tol) {
    m = m.map(r => r.slice());
    let rk = 0;
    const rows = m.length, cols = m[0].length;
    for (let c = 0; c < cols && rk < rows; c++) {
      let piv = rk;
      for (let r = rk + 1; r < rows; r++) if (Math.abs(m[r][c]) > Math.abs(m[piv][c])) piv = r;
      if (Math.abs(m[piv][c]) <= tol) continue;
      [m[rk], m[piv]] = [m[piv], m[rk]];
      for (let r = 0; r < rows; r++) if (r !== rk) { const k = m[r][c] / m[rk][c]; for (let j = c; j < cols; j++) m[r][j] -= k * m[rk][j]; }
      rk++;
    }
    return rk;
  }

  function system(A, B) {
    const n = A.length;
    if (n !== 2 && n !== 3) throw new CalcError('Sono previsti sistemi 2×2 e 3×3');
    A.forEach((row, i) => { row.forEach((v, j) => num(v, (['a', 'b', 'c'])[j] + SUB[i + 1])); num(B[i], (n === 2 ? 'c' : 'd') + SUB[i + 1]); });
    const names = n === 2 ? ['x', 'y'] : ['x', 'y', 'z'];
    const det = n === 2 ? det2 : det3;
    const steps = [];
    A.forEach((row, i) => steps.push('Equazione ' + (i + 1) + ': ' + poly(row, names) + ' = ' + f(B[i])));
    const scale = A.reduce((s, r) => s * Math.max(1e-300, Math.hypot.apply(null, r)), 1);
    const D = det(A);
    steps.push('D = determinante dei coefficienti' + (n === 3 ? ' (regola di Sarrus)' : ' = a₁·b₂ − a₂·b₁ = ' + par(A[0][0]) + '·' + par(A[1][1]) + ' − ' + par(A[1][0]) + '·' + par(A[0][1])) + ' = ' + f(snap(D, scale)));
    const res = [];
    if (Math.abs(D) <= 1e-12 * scale) {
      const tol = 1e-12 * Math.max(1, ...A.map(r => Math.max(...r.map(Math.abs))), ...B.map(Math.abs));
      const rA = rank(A, tol), rAB = rank(A.map((r, i) => r.concat([B[i]])), tol);
      if (rA === rAB) {
        steps.push('D = 0 e le equazioni sono compatibili (rango ' + rA + '): sistema INDETERMINATO, infinite soluzioni');
        res.push({ l: 'Risultato', text: 'Sistema indeterminato: infinite soluzioni' });
      } else {
        steps.push('D = 0 e le equazioni sono incompatibili: sistema IMPOSSIBILE, nessuna soluzione');
        res.push({ l: 'Risultato', text: 'Sistema impossibile: nessuna soluzione' });
      }
      return { res: res, steps: steps };
    }
    steps.push('D ≠ 0: il sistema ha una sola soluzione (regola di Cramer: ogni incognita = D dell’incognita / D)');
    const sol = names.map((nm, j) => {
      const M = A.map((r, i) => r.map((v, k) => (k === j ? B[i] : v)));
      const Dj = snap(det(M), scale);
      const v = snap(Dj / D);
      steps.push('D' + nm + ' = ' + f(Dj) + '   (colonna di ' + nm + ' sostituita dai termini noti)  →  ' + nm + ' = ' + f(Dj) + ' / ' + par(snap(D, scale)) + ' = ' + f(v));
      res.push({ l: 'Incognita ' + nm, sym: nm, val: v, q: 'none', sig: SIG });
      return v;
    });
    A.forEach((row, i) => {
      const lhs = row.reduce((s, v, j) => s + v * sol[j], 0);
      steps.push('Verifica equazione ' + (i + 1) + ': ' + f(snap(lhs, Math.abs(B[i]))) + ' = ' + f(B[i]) + (Math.abs(lhs - B[i]) <= 1e-9 * Math.max(1, Math.abs(B[i])) ? '  ✓' : '  ✗'));
    });
    return { res: res, steps: steps };
  }

  /* ======================= RICERCA NUMERICA ======================= */
  function safe(fn) { return x => { try { const y = fn(x); return isFinite(y) ? y : NaN; } catch (e) { return NaN; } }; }

  function golden(fn, a, b, wantMax) {
    const g = (Math.sqrt(5) - 1) / 2;
    const val = x => { const y = fn(x); return isNaN(y) ? (wantMax ? -Infinity : Infinity) : (wantMax ? y : y); };
    let c = b - g * (b - a), d = a + g * (b - a), fc = val(c), fd = val(d);
    for (let i = 0; i < 200 && Math.abs(b - a) > 1e-15 * Math.max(1, Math.abs(a) + Math.abs(b)); i++) {
      if (wantMax ? fc > fd : fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = val(c); }
      else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = val(d); }
    }
    return (a + b) / 2;
  }

  function sample(fn, a, b, n) {
    const xs = [], ys = [];
    for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; xs.push(x); ys.push(fn(x)); }
    return { xs: xs, ys: ys };
  }

  // tutti gli zeri di fn in [a; b]: cambi di segno + bisezione, e zeri «a tangente» (x² = 0)
  function findRoots(fn0, a, b, n) {
    const fn = safe(fn0);
    n = n || 4000;
    const { xs, ys } = sample(fn, a, b, n);
    const out = [];
    const tolX = 1e-9 * (b - a);
    const add = (x, kind) => { x = snap(x, b - a); if (!out.some(r => Math.abs(r.x - x) <= tolX)) out.push({ x: x, kind: kind }); };
    for (let i = 0; i <= n; i++) {
      if (ys[i] === 0) { add(xs[i], 'semplice'); continue; }
      if (i < n && isFinite(ys[i]) && isFinite(ys[i + 1]) && ys[i] * ys[i + 1] < 0) {
        let lo = xs[i], hi = xs[i + 1], flo = ys[i];
        for (let k = 0; k < 200; k++) {
          const m = (lo + hi) / 2;
          if (m === lo || m === hi) break;
          const fm = fn(m);
          if (isNaN(fm)) break;
          if (fm === 0) { lo = hi = m; break; }
          if ((fm < 0) === (flo < 0)) { lo = m; flo = fm; } else hi = m;
        }
        const r = (lo + hi) / 2, fr = fn(r);
        // scarta gli asintoti verticali (dove f cambia segno passando per l'infinito)
        if (isFinite(fr) && Math.abs(fr) <= 1e-6 * Math.max(Math.abs(ys[i]), Math.abs(ys[i + 1]))) add(r, 'semplice');
      }
      // zero senza cambio di segno: minimo di |f| che tocca lo zero
      if (i > 0 && i < n && [ys[i - 1], ys[i], ys[i + 1]].every(isFinite) && ys[i - 1] * ys[i + 1] > 0 && ys[i] * ys[i - 1] > 0 &&
          Math.abs(ys[i]) <= Math.abs(ys[i - 1]) && Math.abs(ys[i]) <= Math.abs(ys[i + 1])) {
        const m = golden(x => Math.abs(fn(x)), xs[i - 1], xs[i + 1], false);
        const fm = fn(m);
        if (isFinite(fm) && Math.abs(fm) <= 1e-10 * Math.max(Math.abs(ys[i - 1]), Math.abs(ys[i + 1]))) add(m, 'tangente');
      }
    }
    return out.sort((u, v) => u.x - v.x);
  }

  // massimi e minimi relativi interni a [a; b]
  function findExtrema(fn0, a, b, n) {
    const fn = safe(fn0);
    n = n || 4000;
    const { xs, ys } = sample(fn, a, b, n);
    const out = [];
    for (let i = 1; i < n; i++) {
      const y0 = ys[i - 1], y1 = ys[i], y2 = ys[i + 1];
      if (![y0, y1, y2].every(isFinite)) continue;
      const isMax = y1 > y0 && y1 >= y2, isMin = y1 < y0 && y1 <= y2;
      if (!isMax && !isMin) continue;
      let x = golden(fn, xs[i - 1], xs[i + 1], isMax);
      // affinamento: punto in cui la derivata (rapporto incrementale centrato) si annulla
      const h = (b - a) * 1e-7;
      const der = t => (fn(t + h) - fn(t - h)) / (2 * h);
      let lo = xs[i - 1], hi = xs[i + 1], dlo = der(lo), dhi = der(hi);
      if (isFinite(dlo) && isFinite(dhi) && dlo * dhi < 0) {
        for (let k = 0; k < 100; k++) {
          const m = (lo + hi) / 2;
          if (m === lo || m === hi) break;
          const dm = der(m);
          if (!isFinite(dm)) break;
          if (dm === 0) { lo = hi = m; break; }
          if ((dm < 0) === (dlo < 0)) { lo = m; dlo = dm; } else hi = m;
        }
        const xr = (lo + hi) / 2;
        if (isMax ? fn(xr) >= fn(x) - 1e-12 * Math.abs(fn(x)) : fn(xr) <= fn(x) + 1e-12 * Math.abs(fn(x))) x = xr;
      }
      const y = fn(x);
      if (!isFinite(y)) continue;
      // scarta i falsi estremi vicino a un asintoto
      if (Math.abs(y - y1) > 2 * Math.max(Math.abs(y1 - y0), Math.abs(y1 - y2)) + 1e-12 * Math.max(1, Math.abs(y1))) continue;
      const xs2 = snap(x, b - a);
      if (out.some(e => Math.abs(e.x - xs2) <= 1e-7 * (b - a))) continue;
      out.push({ x: xs2, y: snap(y, Math.abs(y1)), kind: isMax ? 'max' : 'min' });
    }
    return out;
  }

  /* ======================= RISOLUTORE (SOLVE) ======================= */
  function splitEquation(src) {
    const s = String(src || '').trim();
    if (!s) throw new CalcError('Scrivi l’equazione (es. 2X² − 3 = X)');
    const parts = s.split('=');
    if (parts.length > 2) throw new CalcError('Nell’equazione ci può essere un solo segno «=»');
    if (parts.length === 2 && (!parts[0].trim() || !parts[1].trim())) throw new CalcError('Manca un membro dell’equazione');
    return parts.length === 2 ? [parts[0].trim(), parts[1].trim()] : [s, '0'];
  }
  function dependsOnX(src, opts) {
    const v = Object.assign({}, opts.vars || {}); delete v.X;
    try { C.evaluate(src, Object.assign({}, opts, { vars: v })); return false; }
    catch (e) { if (/memoria X/.test(e.message)) return true; throw e; }
  }

  // opts: angle, vars, guess (valore di partenza) oppure from/to (cerca tutte in un intervallo)
  function solve(src, opts) {
    opts = opts || {};
    const [L, R] = splitEquation(src);
    if (!dependsOnX(L, opts) && !dependsOnX(R, opts)) throw new CalcError('Nell’equazione manca l’incognita X');
    const fL = C.compile(L, opts), fR = C.compile(R, opts);
    fL(1.2345); fR(1.2345); // errori di scrittura subito
    const g = x => fL(x) - fR(x);
    const steps = ['Equazione: ' + L + ' = ' + R, 'Si cerca X per cui f(X) = (' + L + ') − (' + R + ') vale 0'];
    let roots;
    const ranged = typeof opts.from === 'number' && typeof opts.to === 'number';
    if (ranged) {
      if (!(opts.to > opts.from)) throw new CalcError('L’intervallo deve avere «da» minore di «a»');
      roots = findRoots(g, opts.from, opts.to, 20000);
      steps.push('Metodo: f(X) calcolata in 20 000 punti tra ' + f(opts.from) + ' e ' + f(opts.to) + '; dove cambia segno la soluzione si stringe per bisezione fino alla precisione del calcolatore');
    } else {
      const x0 = typeof opts.guess === 'number' ? opts.guess : 0;
      roots = [];
      let w = 1;
      for (let k = 0; k < 8 && !roots.length; k++, w *= 10) {
        const span = w * Math.max(1, Math.abs(x0));
        roots = findRoots(g, x0 - span, x0 + span, 4000);
      }
      if (roots.length) {
        roots.sort((u, v) => (Math.abs(u.x - x0) - Math.abs(v.x - x0)) || (v.x - u.x));
        roots = [roots[0]];
      }
      steps.push('Metodo: partendo da X = ' + f(x0) + ' si allarga la ricerca finché f(X) cambia segno, poi bisezione: si trova la soluzione più vicina al valore di partenza');
      steps.push('Ci possono essere altre soluzioni: per trovarle tutte usa «Cerca in un intervallo»');
    }
    const res = [];
    if (!roots.length) {
      steps.push(ranged ? 'Nessuna soluzione reale nell’intervallo' : 'Nessuna soluzione reale trovata (cercata fino a ±10⁷ volte il valore di partenza)');
      res.push({ l: 'Risultato', text: 'Nessuna soluzione trovata' });
      return { res: res, steps: steps, roots: [] };
    }
    roots.forEach((r, i) => {
      const nm = roots.length > 1 ? 'X' + sub(i + 1) : 'X';
      const lv = fL(r.x), rv = fR(r.x);
      steps.push(nm + ' = ' + f(r.x) + '   → verifica: primo membro ' + f(snap(lv, Math.abs(rv))) + ' ; secondo membro ' + f(snap(rv, Math.abs(lv))) + (r.kind === 'tangente' ? '   (zero doppio: precisione minore, circa 7 cifre)' : ''));
      res.push({ l: roots.length > 1 ? 'Soluzione ' + (i + 1) : 'Soluzione', sym: nm, val: r.x, q: 'none', sig: r.kind === 'tangente' ? 7 : SIG });
    });
    if (ranged && roots.length > 1) steps.push('Trovate ' + roots.length + ' soluzioni nell’intervallo');
    return { res: res, steps: steps, roots: roots.map(r => r.x) };
  }

  /* ======================= EQUAZIONI FRATTE ======================= */
  // polinomi come vettori di coefficienti dal grado 0 in su: [c0, c1, c2…]
  const pTrim = p => {
    const m = Math.max.apply(null, p.map(Math.abs).concat([0]));
    const q = p.map(c => snap(Math.abs(c) <= 1e-12 * m ? 0 : c));
    while (q.length > 1 && q[q.length - 1] === 0) q.pop();
    return q.length ? q : [0];
  };
  const pDeg = p => { const q = pTrim(p); return q.length === 1 && q[0] === 0 ? -1 : q.length - 1; };
  const pIsConst = p => pDeg(p) <= 0;
  const pAdd = (a, b) => pTrim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] || 0) + (b[i] || 0)));
  const pScale = (a, k) => pTrim(a.map(c => c * k));
  const pMul = (a, b) => { const r = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] += x * y; })); return pTrim(r); };
  const pEval = (p, x) => p.reduceRight((acc, c) => acc * x + c, 0);
  const pSize = (p, x) => p.reduceRight((acc, c) => acc * Math.abs(x) + Math.abs(c), 0);
  function pDiv(a, b) { // divisione con resto
    a = pTrim(a); b = pTrim(b);
    const db = b.length - 1, q = new Array(Math.max(1, a.length - db)).fill(0), r = a.slice();
    for (let i = a.length - 1; i >= db; i--) {
      const k = r[i] / b[db]; q[i - db] = k;
      for (let j = 0; j <= db; j++) r[i - db + j] -= k * b[j];
      r[i] = 0;
    }
    return { q: pTrim(q), r: pTrim(r.slice(0, Math.max(1, db))) };
  }
  const pSame = (a, b) => { a = pTrim(a); b = pTrim(b); const m = Math.max.apply(null, a.concat(b).map(Math.abs)); return a.length === b.length && a.every((c, i) => Math.abs(c - b[i]) <= 1e-10 * Math.max(1, m)); };
  const SUPD = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const xPow = n => n === 0 ? '' : n === 1 ? 'x' : 'x' + String(n).split('').map(c => SUPD[c]).join('');
  const pf = p => { const q = pTrim(p); return poly(q.slice().reverse(), q.map((_, i) => xPow(q.length - 1 - i))); };
  // valore «pulito»: frazione con denominatore piccolo se il numero lo è
  function niceRat(x) {
    const fr = C.toFraction(x, 1000);
    return fr && Math.abs(fr[0] / fr[1] - x) <= 1e-9 * Math.max(1, Math.abs(x)) ? fr : null;
  }
  const fx = x => { const r = niceRat(x); return r && r[1] !== 1 ? (r[0] < 0 ? '−' : '') + Math.abs(r[0]) + '/' + r[1] : f(x); };

  // zeri reali di un polinomio con molteplicità; resta il fattore senza zeri reali
  function pRoots(p) {
    p = pTrim(p);
    const n = p.length - 1;
    let cand = [];
    if (n === 1) cand = [-p[0] / p[1]];
    else if (n === 2) { const r = quadRoots(p[2], p[1], p[0]); cand = r.real || []; }
    else if (n === 3) {
      const x1 = cubicRealRoot(p[3], p[2], p[1], p[0]);
      const b2 = p[2] + p[3] * x1, c2 = p[1] + b2 * x1, r = quadRoots(p[3], b2, c2);
      cand = [x1].concat(r.real || []);
    } else if (n > 3) {
      const B = 1 + Math.max.apply(null, p.slice(0, n).map(c => Math.abs(c / p[n])));
      cand = findRoots(x => pEval(p, x), -B, B, 40000).map(r => r.x);
    }
    cand = cand.map(x => { const r = niceRat(x); return snap(r ? r[0] / r[1] : x); }).sort((u, v) => u - v);
    const roots = [];
    let rest = p;
    cand.forEach(x => {
      if (roots.some(r => Math.abs(r.x - x) <= 1e-9 * Math.max(1, Math.abs(x)))) return;
      let m = 0;
      while (pDeg(rest) > 0 && Math.abs(pEval(rest, x)) <= 1e-9 * Math.max(1e-300, pSize(rest, x))) {
        const rr = niceRat(x);
        rest = pDiv(rest, rr ? [-rr[0], rr[1]] : [-x, 1]).q; m++;
      }
      if (m) roots.push({ x: x, m: m });
    });
    return { roots: roots, rest: pTrim(rest) };
  }
  // fattori di un denominatore: (x − 2), (2x + 1), x … ; quelli con zeri non razionali restano insieme
  function factorize(p) {
    const { roots, rest } = pRoots(p);
    const fac = [];
    let other = rest;
    roots.forEach(r => {
      const rr = niceRat(r.x);
      if (rr) {
        const poly1 = [-rr[0], rr[1]];
        const str = rr[0] === 0 ? 'x' : '(' + pf(poly1) + ')';
        fac.push({ key: 'r' + rr[0] + '/' + rr[1], poly: poly1, str: str, m: r.m, x: r.x });
      } else for (let k = 0; k < r.m; k++) other = pMul(other, [-r.x, 1]);
    });
    if (pDeg(other) > 0) {
      const lead = other[other.length - 1], mon = pScale(other, 1 / lead);
      fac.push({ key: 'p' + mon.map(c => c.toPrecision(9)).join(','), poly: mon, str: '(' + pf(mon) + ')', m: 1, x: Infinity });
      other = [lead];
    }
    return { roots: roots, fac: fac, k: other[0] };
  }
  const facStr = (k, fac) => {
    const body = fac.map(x => x.str + (x.m > 1 ? xPow(x.m).slice(1) : '')).join('·');
    const kk = Math.abs(k - 1) <= 1e-12 ? '' : Math.abs(k + 1) <= 1e-12 ? '−' : f(k) + '·';
    return kk + body;
  };

  // l'espressione diventa una frazione di polinomi {n, d}; dens raccoglie i denominatori con la x
  function ratParse(src, opts) {
    const tk = Array.isArray(src) ? src : C.tokenize(src);
    if (!tk.length) throw new CalcError('Membro vuoto');
    let p = 0;
    const peek = () => tk[p], next = () => tk[p++];
    const dens = [];
    let hasX = false;
    const K = v => ({ n: [v], d: [1] });
    const isK = a => pIsConst(a.n) && pIsConst(a.d);
    const kv = a => a.n[0] / a.d[0];
    const add = (a, b, s) => pSame(a.d, b.d) ? { n: pAdd(a.n, pScale(b.n, s)), d: a.d } : { n: pAdd(pMul(a.n, b.d), pScale(pMul(b.n, a.d), s)), d: pMul(a.d, b.d) };
    const mul = (a, b) => ({ n: pMul(a.n, b.n), d: pMul(a.d, b.d) });
    function div(a, b) {
      if (pDeg(b.n) < 0) throw new CalcError('Divisione per zero');
      if (!pIsConst(b.n)) dens.push(b.d.length === 1 ? pScale(b.n, 1 / b.d[0]) : b.n);
      return { n: pMul(a.n, b.d), d: pMul(a.d, b.n) };
    }
    // tratto di soli numeri (funzioni, radici, postfissi): lo calcola la calcolatrice
    function numeric(slice, what) {
      if (slice.some(t => t.t === 'var' && t.v === 'X')) throw new CalcError(what + ' con la x dentro: non è un’equazione fratta. Usa «Equazione qualsiasi»');
      return K(C.evaluate(null, Object.assign({}, opts, { tokens: slice })));
    }
    function groupEnd(i) { // indice dopo la parentesi che chiude quella aperta in i
      let lvl = 0;
      for (let j = i; j < tk.length; j++) { if (tk[j].t === '(') lvl++; else if (tk[j].t === ')' && --lvl === 0) return j + 1; }
      return tk.length;
    }
    const startsPrimary = t => t && (t.t === 'num' || t.t === 'var' || t.t === '(' || t.t === 'root' || (t.t === 'id' && t.v !== 'ncr' && t.v !== 'npr'));
    function expr() {
      let v = term();
      while (peek() && (peek().t === '+' || peek().t === '-')) { const s = next().t === '+' ? 1 : -1; v = add(v, term(), s); }
      return v;
    }
    function term() {
      let v = unary();
      for (;;) {
        const t = peek();
        if (t && (t.t === '*' || t.t === '/')) { next(); const r = unary(); v = t.t === '*' ? mul(v, r) : div(v, r); }
        else if (startsPrimary(t)) v = mul(v, frac());
        else return v;
      }
    }
    function unary() {
      const t = peek();
      if (t && t.t === '-') { next(); const v = unary(); return { n: pScale(v.n, -1), d: v.d }; }
      if (t && t.t === '+') { next(); return unary(); }
      return frac();
    }
    function signed() {
      const t = peek();
      if (t && t.t === '-') { next(); const v = signed(); return { n: pScale(v.n, -1), d: v.d }; }
      if (t && t.t === '+') { next(); return signed(); }
      return power();
    }
    function frac() {
      const a = power();
      if (!peek() || peek().t !== 'frac') return a;
      next();
      if (!peek()) throw new CalcError('Frazione incompleta');
      const b = signed();
      if (peek() && peek().t === 'frac') {
        next(); const c = signed();
        const bc = div(b, c);
        return isK(a) && kv(a) < 0 ? add(a, bc, -1) : add(a, bc, 1);
      }
      return div(a, b);
    }
    function power() {
      const start = p;
      let base = postfix();
      for (;;) {
        const t = peek();
        if (t && t.t === '^') {
          next();
          const e = signed();
          if (!isK(e)) throw new CalcError('La x all’esponente non è un’equazione fratta: usa «Equazione qualsiasi»');
          const ev = kv(e);
          if (isK(base)) return K(Math.pow(kv(base), ev));
          if (!Number.isInteger(ev) || Math.abs(ev) > 30) throw new CalcError('Con la x alla base, l’esponente deve essere un numero intero');
          let r = K(1);
          for (let k = 0; k < Math.abs(ev); k++) r = mul(r, base);
          return ev < 0 ? div(K(1), r) : r;
        }
        if (t && (t.t === 'xroot' || (t.t === 'id' && (t.v === 'ncr' || t.v === 'npr')))) {
          // radice n-esima o nCr: solo numeri
          next(); signed();
          return numeric(tk.slice(start, p), t.t === 'xroot' ? 'Radice' : 'nCr/nPr');
        }
        return base;
      }
    }
    function postfix() {
      const start = p;
      let v = primary();
      while (peek() && (peek().t === '!' || peek().t === '%' || peek().t === '°')) {
        const t = next();
        if (t.t === '%') { v = { n: pScale(v.n, 0.01), d: v.d }; continue; }
        if (!isK(v)) throw new CalcError('«' + t.t + '» si può usare solo sui numeri');
        v = numeric(tk.slice(start, p), '«' + t.t + '»');
      }
      return v;
    }
    function primary() {
      const t = next();
      if (!t) throw new CalcError('Espressione incompleta');
      if (t.t === 'num') return K(t.v);
      if (t.t === '(') { const v = expr(); if (peek() && peek().t === ')') next(); else if (peek()) throw new CalcError('Manca una parentesi «)»'); return v; }
      if (t.t === 'var') {
        if (t.v === 'X') { hasX = true; return { n: [0, 1], d: [1] }; }
        return numeric([t], 'Memoria');
      }
      if (t.t === 'root' || (t.t === 'id' && C.evaluate && !['pi', 'e', 'ans'].includes(t.v))) {
        // funzione o radice: calcolata come numero (senza x dentro)
        const i0 = p - 1;
        let j = p;
        if (tk[j] && tk[j].t === '(') j = groupEnd(j);
        else { if (!tk[j]) throw new CalcError('Espressione incompleta'); j++; }
        p = j;
        return numeric(tk.slice(i0, j), t.t === 'root' ? 'Radice' : 'Funzione «' + t.v + '»');
      }
      if (t.t === 'id') return numeric([t], 'Costante');
      if (t.t === 'frac') throw new CalcError('Frazione: scrivi prima il numeratore');
      throw new CalcError('Simbolo inatteso: «' + t.t + '»');
    }
    const v = expr();
    if (p < tk.length) throw new CalcError(tk[p].t === ')' ? 'C’è una parentesi «)» di troppo' : 'Simbolo inatteso nell’equazione');
    return { v: v, dens: dens, hasX: hasX };
  }

  // equazione fratta col metodo di scuola: C.E., m.c.m., equazione intera, soluzioni accettabili
  function fractional(src, opts) {
    opts = Object.assign({}, opts || {});
    const [Ls, Rs] = splitEquation(src);
    const L = ratParse(Ls, opts), R = ratParse(Rs, opts);
    if (!L.hasX && !R.hasX) throw new CalcError('Nell’equazione manca l’incognita x');
    const steps = ['Equazione: ' + Ls + ' = ' + Rs];
    const res = [];
    // denominatori e loro scomposizione
    const seen = [], mcm = {}, ce = [];
    let kmcm = 1; // parte numerica del m.c.m. (m.c.m. dei coefficienti interi)
    const gcdI = (a, b) => b ? gcdI(b, a % b) : Math.abs(a);
    L.dens.concat(R.dens).forEach(d => {
      if (seen.some(s => pSame(s, d) || pSame(pScale(s, -1), d))) return;
      seen.push(d);
      const F = factorize(d);
      const fs = facStr(F.k, F.fac);
      const plain = F.fac.length === 1 && F.fac[0].m === 1 && (F.fac[0].str === 'x' || Math.abs(F.k - 1) <= 1e-12);
      steps.push('Denominatore ' + pf(d) + (plain ? '' : ' = ' + fs));
      F.fac.forEach(x => { if (!mcm[x.key] || mcm[x.key].m < x.m) mcm[x.key] = x; });
      const kk = Math.abs(F.k);
      if (kmcm && Number.isInteger(kk) && kk > 0 && kk < 1e6) kmcm = kmcm * kk / gcdI(kmcm, kk); else kmcm = 0;
      F.roots.forEach(r => { if (!ce.some(c => Math.abs(c - r.x) <= 1e-9 * Math.max(1, Math.abs(r.x)))) ce.push(r.x); });
    });
    ce.sort((u, v) => u - v);
    const facs = Object.keys(mcm).map(k => mcm[k]).sort((a, b) => a.poly.length - b.poly.length || (a.str === 'x' ? -1 : b.str === 'x' ? 1 : a.x - b.x));
    if (!seen.length) steps.push('Nessun denominatore contiene la x: l’equazione è intera (nessuna condizione di esistenza)');
    else {
      steps.push('Condizioni di esistenza (C.E.): ' + (ce.length ? ce.map(c => 'x ≠ ' + fx(c)).join(' ;  ') + '   (i denominatori non possono valere 0)' : 'nessuna, i denominatori non si annullano mai'));
      const m1 = facStr(kmcm > 1 ? kmcm : 1, facs);
      steps.push('Minimo comune multiplo dei denominatori: m.c.m. = ' + (facs.length === 1 && facs[0].m === 1 && !(kmcm > 1) ? m1.replace(/^\((.*)\)$/, '$1') : m1));
    }
    // tutto al primo membro e moltiplicato per il m.c.m.
    const T = { n: pAdd(pMul(L.v.n, R.v.d), pScale(pMul(R.v.n, L.v.d), -1)), d: pMul(L.v.d, R.v.d) };
    let M = [1];
    facs.forEach(x => { for (let k = 0; k < x.m; k++) M = pMul(M, x.poly); });
    let Np;
    const dv = pDiv(pMul(T.n, M), T.d);
    const scale = Math.max.apply(null, pMul(T.n, M).map(Math.abs).concat([1]));
    Np = dv.r.every(c => Math.abs(c) <= 1e-8 * scale) ? dv.q : T.n;
    // coefficienti interi semplici se possibile, primo coefficiente positivo
    let Nq = pTrim(Np);
    const rats = Nq.map(c => niceRat(c));
    if (rats.every(r => r)) {
      const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
      const lcmD = rats.reduce((l, r) => l * r[1] / gcd(l, r[1]), 1);
      const ints = rats.map(r => r[0] * lcmD / r[1]);
      const g = ints.reduce((a, b) => gcd(a, b), 0) || 1;
      Nq = ints.map(c => c / g);
    }
    if (Nq[Nq.length - 1] < 0) Nq = pScale(Nq, -1);
    steps.push((seen.length ? 'Moltiplico i due membri per il m.c.m., porto tutto al primo membro e semplifico: ' : 'Porto tutto al primo membro e semplifico: ') + 'equazione intera ' + pf(Nq) + ' = 0');
    const deg = pDeg(Nq);
    let roots = [];
    const ceText = ce.length ? ce.map(c => 'x ≠ ' + fx(c)).join(' ;  ') : '';
    if (seen.length) res.push({ l: 'Condizioni di esistenza', text: ceText || 'nessuna' });
    if (deg <= 0) {
      if (deg < 0) {
        steps.push('0 = 0: l’equazione è indeterminata (un’identità): va bene ogni x' + (ce.length ? ' che rispetta le C.E.' : ''));
        res.push({ l: 'Risultato', text: 'Indeterminata: ogni x' + (ce.length ? ' con ' + ceText : '') });
      } else {
        steps.push(f(Nq[0]) + ' = 0 è falso: l’equazione è impossibile');
        res.push({ l: 'Risultato', text: 'Equazione impossibile (nessuna soluzione)' });
      }
      return { res: res, steps: steps, roots: [] };
    }
    if (deg === 1) {
      roots = [snap(-Nq[0] / Nq[1])];
      steps.push('1° grado: x = ' + par(-Nq[0]) + ' / ' + par(Nq[1]) + ' = ' + fx(roots[0]));
    } else if (deg === 2 || deg === 3) {
      const r = deg === 2 ? quadratic(Nq[2], Nq[1], Nq[0]) : cubic(Nq[3], Nq[2], Nq[1], Nq[0]);
      r.steps.slice(1).filter(s => !/^Vertice/.test(s)).forEach(s => steps.push(s));
      roots = r.res.filter(x => typeof x.val === 'number').map(x => x.val);
    } else {
      const R2 = pRoots(Nq);
      roots = R2.roots.map(r => r.x);
      steps.push('Equazione di grado ' + deg + ': soluzioni reali cercate con la ricerca degli zeri (e controllate con Ruffini)' + (roots.length ? ': ' + roots.map(fx).join(' ;  ') : ''));
    }
    roots = roots.filter((x, i) => roots.findIndex(y => Math.abs(y - x) <= 1e-9 * Math.max(1, Math.abs(x))) === i).sort((u, v) => u - v);
    const fL = C.compile(Ls, opts), fR = C.compile(Rs, opts);
    const good = [];
    roots.forEach(x => {
      const bad = ce.find(c => Math.abs(c - x) <= 1e-9 * Math.max(1, Math.abs(c)));
      if (bad !== undefined) { steps.push('x = ' + fx(x) + '  → NON accettabile: annulla un denominatore (C.E. x ≠ ' + fx(bad) + ')'); return; }
      let ver = '';
      try { const a = fL(x), b = fR(x); ver = ' (verifica: primo membro ' + f(snap(a, Math.abs(b))) + ' ; secondo membro ' + f(snap(b, Math.abs(a))) + ')'; } catch (e) { /* nessuna verifica */ }
      steps.push('x = ' + fx(x) + '  → accettabile' + ver);
      good.push(x);
    });
    if (!roots.length) steps.push('L’equazione intera non ha soluzioni reali');
    if (!good.length) {
      res.push({ l: 'Risultato', text: 'Equazione impossibile' + (roots.length ? ' (le soluzioni trovate non rispettano le C.E.)' : ' (nessuna soluzione reale)') });
    } else good.forEach((x, i) => {
      const nm = good.length > 1 ? 'x' + sub(i + 1) : 'x', rr = niceRat(x);
      const item = { l: good.length > 1 ? 'Soluzione ' + (i + 1) : 'Soluzione', sym: nm, val: x, q: 'none', sig: SIG };
      if (rr && rr[1] !== 1) { delete item.val; item.text = fx(x) + ' = ' + f(x); }
      res.push(item);
    });
    return { res: res, steps: steps, roots: good };
  }

  /* ======================= CAMPO DI ESISTENZA ======================= */
  // insiemi come liste ordinate di intervalli {a, b, ca, cb} (ca/cb: estremo compreso)
  const ALL = () => [{ a: -Infinity, b: Infinity, ca: false, cb: false }];
  function setNorm(list) {
    const L = list.filter(I => I.a < I.b || (I.a === I.b && I.ca && I.cb)).sort((u, v) => u.a - v.a || (v.ca - u.ca));
    const out = [];
    L.forEach(I => {
      const P = out[out.length - 1];
      if (P && (I.a < P.b || (I.a === P.b && (P.cb || I.ca)))) {
        if (I.b > P.b || (I.b === P.b && I.cb)) { P.b = I.b; P.cb = I.cb; }
        if (I.a === P.a && I.ca) P.ca = true;
      } else out.push(Object.assign({}, I));
    });
    return out;
  }
  function setAnd(A, B) {
    const out = [];
    A.forEach(I => B.forEach(J => {
      let a, ca, b, cb;
      if (I.a > J.a) { a = I.a; ca = I.ca; } else if (J.a > I.a) { a = J.a; ca = J.ca; } else { a = I.a; ca = I.ca && J.ca; }
      if (I.b < J.b) { b = I.b; cb = I.cb; } else if (J.b < I.b) { b = J.b; cb = J.cb; } else { b = I.b; cb = I.cb && J.cb; }
      if (a < b || (a === b && ca && cb)) out.push({ a: a, b: b, ca: ca, cb: cb });
    }));
    return setNorm(out);
  }
  const without = pts => { // ℝ tolti alcuni punti
    const P = pts.slice().sort((u, v) => u - v);
    const out = []; let a = -Infinity;
    P.forEach(p => { out.push({ a: a, b: p, ca: false, cb: false }); a = p; });
    out.push({ a: a, b: Infinity, ca: false, cb: false });
    return setNorm(out);
  };
  // segno di n/d: dove è ≥ 0 (strict: > 0)
  function signSet(R, strict) {
    const zn = pRoots(R.n).roots.map(r => r.x), zd = pRoots(R.d).roots.map(r => r.x);
    const crit = zn.concat(zd).sort((u, v) => u - v).filter((x, i, A) => i === 0 || x !== A[i - 1]);
    if (pDeg(R.n) < 0) return strict ? [] : without(zd);
    const val = x => pEval(R.n, x) / pEval(R.d, x);
    const out = [];
    const pts = [-Infinity].concat(crit, [Infinity]);
    for (let i = 0; i + 1 < pts.length; i++) {
      const lo = pts[i], hi = pts[i + 1];
      const mid = lo === -Infinity ? (hi === Infinity ? 0 : hi - 1) : hi === Infinity ? lo + 1 : (lo + hi) / 2;
      if (val(mid) > 0) out.push({ a: lo, b: hi, ca: false, cb: false });
    }
    if (!strict) zn.forEach(x => { if (!zd.some(z => z === x)) out.push({ a: x, b: x, ca: true, cb: true }); });
    return setNorm(out);
  }
  // numeri come a scuola: 1/2, √2, −√3/2… altrimenti decimale
  function fxs(x) {
    if (x === 0) return '0';
    if (niceRat(x)) return fx(x);
    const r = niceRat(x * x);
    if (r && r[1] === 1 && r[0] < 1e6) return (x < 0 ? '−' : '') + '√' + r[0];
    if (r && r[1] <= 100) return (x < 0 ? '−' : '') + '√(' + r[0] + '/' + r[1] + ')';
    return f(x);
  }
  function setText(S) {
    if (!S.length) return { ineq: 'nessun valore di x', iv: '∅' };
    if (S.length === 1 && S[0].a === -Infinity && S[0].b === Infinity) return { ineq: 'ogni x reale', iv: 'ℝ' };
    const iv = S.map(I => I.a === I.b ? '{' + fxp(I.a) + '}' : (I.ca ? '[' : ']') + (I.a === -Infinity ? '−∞' : fxp(I.a)) + ' ; ' + (I.b === Infinity ? '+∞' : fxp(I.b)) + (I.cb ? ']' : '[')).join(' ∪ ');
    // ℝ meno alcuni punti
    const holes = S[0].a === -Infinity && S[S.length - 1].b === Infinity && S.every((I, i) => i === 0 || (I.a === S[i - 1].b && !I.ca && !S[i - 1].cb));
    if (holes) return { ineq: S.slice(1).map(I => 'x ≠ ' + fxp(I.a)).join(' ;  '), iv: iv };
    const ineq = S.map(I => {
      if (I.a === I.b) return 'x = ' + fxp(I.a);
      if (I.a === -Infinity) return 'x ' + (I.cb ? '≤ ' : '< ') + fxp(I.b);
      if (I.b === Infinity) return 'x ' + (I.ca ? '≥ ' : '> ') + fxp(I.a);
      return fxp(I.a) + (I.ca ? ' ≤ ' : ' < ') + 'x' + (I.cb ? ' ≤ ' : ' < ') + fxp(I.b);
    }).join('  ∨  ');
    return { ineq: ineq, iv: iv };
  }
  // testo di un pezzo di espressione (dai simboli)
  function tokText(tk) {
    let out = '';
    tk.forEach(t => {
      const sym = { '*': '·', '/': '/', '^': '^', '(': '(', ')': ')', '-': ' − ', '+': ' + ', '!': '!', '%': '%', ';': ' ; ', root: '√', frac: '⌟', xroot: 'ˣ√', '°': '°' }[t.t];
      if (t.t === 'num') out += C.fmt(t.v, 12);
      else if (t.t === 'var') out += t.v === 'X' ? 'x' : t.v;
      else if (t.t === 'id') out += t.v === 'pi' ? 'π' : t.v;
      else out += sym !== undefined ? sym : t.t;
    });
    return out.replace(/^ − /, '−').replace(/\( − /g, '(−').replace(/\s+/g, ' ').trim()
      .replace(/(\d)·([a-zπ(√])/g, '$1$2').replace(/\^2(?![\d.])/g, '²').replace(/\^3(?![\d.])/g, '³');
  }
  // condizioni di esistenza di f(x) e insieme dove f è definita
  // opts.from/opts.to: intervallo per le condizioni che non si risolvono esattamente
  function domain(src, opts) {
    opts = opts || {};
    const tk = C.tokenize(src);
    if (!tk.length) throw new CalcError('Espressione vuota');
    const deg = opts.angle !== 'rad';
    const hasX = (i, j) => tk.slice(i, j).some(t => t.t === 'var' && t.v === 'X');
    const conds = [];
    const add = (kind, i, j, why) => { if (hasX(i, j)) conds.push({ kind: kind, tk: tk.slice(i, j), why: why }); };
    const constVal = (i, j) => { try { return C.evaluate(null, Object.assign({}, opts, { tokens: tk.slice(i, j) })); } catch (e) { return NaN; } };
    let p = 0;
    const peek = () => tk[p], next = () => tk[p++];
    const INF = t => t && t.t === 'id' && (t.v === 'ncr' || t.v === 'npr');
    const starts = t => t && (t.t === 'num' || t.t === 'var' || t.t === '(' || t.t === 'root' || (t.t === 'id' && !INF(t)));
    const FN = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sqrt', 'cbrt', 'ln', 'log', 'exp', 'abs', 'pol', 'rec'];
    function expr() { term(); while (peek() && (peek().t === '+' || peek().t === '-')) { next(); term(); } }
    function term() {
      unary();
      for (;;) {
        const t = peek();
        if (t && (t.t === '*' || t.t === '/')) { next(); const i = p; unary(); if (t.t === '/') add('ne0', i, p, 'denominatore'); }
        else if (starts(t)) frac();
        else return;
      }
    }
    function unary() { const t = peek(); if (t && (t.t === '-' || t.t === '+')) { next(); return unary(); } frac(); }
    function part() { const t = peek(); if (t && (t.t === '-' || t.t === '+')) { next(); return part(); } power(); }
    function frac() {
      power();
      if (!peek() || peek().t !== 'frac') return;
      next(); let i = p; part();
      if (peek() && peek().t === 'frac') { next(); const k = p; part(); add('ne0', k, p, 'denominatore'); }
      else add('ne0', i, p, 'denominatore');
    }
    function power() {
      const b0 = p; postfix(); const b1 = p;
      for (;;) {
        const t = peek();
        if (t && t.t === '^') {
          next(); const e0 = p; part(); const e1 = p;
          if (hasX(e0, e1)) add('gt0', b0, b1, 'base di una potenza con la x all’esponente');
          else {
            const ev = constVal(e0, e1);
            if (Number.isInteger(ev)) { if (ev < 0) add('ne0', b0, b1, 'base di una potenza con esponente negativo'); }
            else if (isFinite(ev)) add(ev < 0 ? 'gt0' : 'ge0', b0, b1, 'base di una potenza con esponente non intero');
          }
          return;
        }
        if (t && t.t === 'xroot') {
          next(); const r0 = p; part();
          const n = constVal(b0, b1);
          if (!(Number.isInteger(n) && Math.abs(n) % 2 === 1)) add('ge0', r0, p, 'radicando di una radice di indice pari');
          return;
        }
        if (INF(t)) { next(); postfix(); continue; }
        return;
      }
    }
    function postfix() { primary(); while (peek() && ['!', '%', '°'].includes(peek().t)) next(); }
    function args() { // dentro le parentesi, separati da «;»: restituisce i tratti
      const A = []; let i = p;
      expr();
      A.push([i, p]);
      while (peek() && peek().t === ';') { next(); i = p; expr(); A.push([i, p]); }
      if (peek() && peek().t === ')') next();
      return A;
    }
    function primary() {
      const t = next();
      if (!t) throw new CalcError('Espressione incompleta');
      if (t.t === '(') { expr(); if (peek() && peek().t === ')') next(); return; }
      if (t.t === 'root') { const i = p; power(); add('ge0', i, p, 'radicando della radice quadrata'); return; }
      if (t.t === 'id' && FN.includes(t.v)) {
        let A;
        if (peek() && peek().t === '(') { next(); A = args(); } else { const i = p; postfix(); A = [[i, p]]; }
        const [i, j] = A[0];
        if (t.v === 'sqrt') add('ge0', i, j, 'radicando della radice quadrata');
        else if (t.v === 'ln') add('gt0', i, j, 'argomento del logaritmo');
        else if (t.v === 'log') {
          if (A.length === 2) { add('gt0', i, j, 'base del logaritmo'); add('ne1', i, j, 'base del logaritmo'); add('gt0', A[1][0], A[1][1], 'argomento del logaritmo'); }
          else add('gt0', i, j, 'argomento del logaritmo');
        } else if (t.v === 'tan') add('cos', i, j, 'argomento della tangente');
        else if (t.v === 'asin' || t.v === 'acos') add('pm1', i, j, 'argomento di ' + (t.v === 'asin' ? 'arcoseno' : 'arcocoseno'));
        return;
      }
      if (t.t === 'num' || t.t === 'var' || t.t === 'id') return;
      throw new CalcError('Simbolo inatteso');
    }
    expr();
    // risoluzione delle condizioni
    const steps = [];
    let S = ALL(), exact = true;
    const periodic = [], numConds = [];
    const seen = {};
    const U = deg ? { h: '90°', p: '180°', hv: 90, pv: 180 } : { h: 'π/2', p: 'π', hv: Math.PI / 2, pv: Math.PI };
    conds.forEach(c => {
      let e = tokText(c.tk);
      if (e[0] === '(' && e[e.length - 1] === ')') { // toglie le parentesi esterne se racchiudono tutto
        let lvl = 0, whole = true;
        for (let k = 0; k < e.length - 1; k++) { if (e[k] === '(') lvl++; else if (e[k] === ')') lvl--; if (lvl === 0) { whole = false; break; } }
        if (whole) e = e.slice(1, -1);
      }
      const key = c.kind + '|' + e;
      if (seen[key]) return; seen[key] = true;
      const rel = { ne0: ' ≠ 0', ge0: ' ≥ 0', gt0: ' > 0', ne1: ' ≠ 1', pm1: '', cos: '' }[c.kind];
      const head = c.why[0].toUpperCase() + c.why.slice(1) + ': ' + (c.kind === 'pm1' ? '−1 ≤ ' + e + ' ≤ 1' : c.kind === 'cos' ? e + ' ≠ ' + U.h + ' + k·' + U.p : e + rel);
      let R = null;
      try { R = ratParse(c.tk, opts).v; } catch (err) { R = null; }
      if (!R) { exact = false; numConds.push(c); steps.push(head + '   (risolta con il calcolo, nell’intervallo del grafico)'); return; }
      let T;
      if (c.kind === 'ne0') T = pDeg(R.n) < 0 ? [] : without(pRoots(R.n).roots.map(r => r.x));
      else if (c.kind === 'ne1') T = (() => { const n = pAdd(R.n, pScale(R.d, -1)); return pDeg(n) < 0 ? [] : without(pRoots(n).roots.map(r => r.x)); })();
      else if (c.kind === 'ge0' || c.kind === 'gt0') T = signSet(R, c.kind === 'gt0');
      else if (c.kind === 'pm1') T = setAnd(signSet({ n: pAdd(R.n, R.d), d: R.d }, false), signSet({ n: pAdd(R.d, pScale(R.n, -1)), d: R.d }, false));
      else { // tangente: argomento lineare a·x + b ≠ 90° + k·180°
        if (pIsConst(R.d) && pDeg(R.n) === 1) {
          const a = R.n[1] / R.d[0], b = R.n[0] / R.d[0];
          let txt;
          if (a === 1 && b === 0) txt = 'x ≠ ' + U.h + ' + k·' + U.p;
          else txt = 'x ≠ (' + U.h + (b ? (b > 0 ? ' − ' : ' + ') + fx(Math.abs(b)) : '') + ' + k·' + U.p + ')' + (a !== 1 ? ' / ' + par(a) : '');
          periodic.push({ a: a, b: b, txt: txt, hv: U.hv, pv: U.pv });
          steps.push(head + (txt === e + ' ≠ ' + U.h + ' + k·' + U.p ? '' : '  →  ' + txt) + '   (k intero)');
        } else { exact = false; numConds.push(c); steps.push(head + '   (risolta con il calcolo, nell’intervallo del grafico)'); }
        return;
      }
      const tt = setText(T);
      steps.push(head + (tt.ineq === e + rel ? '' : '  →  ' + tt.ineq));
      S = setAnd(S, T);
    });
    if (!conds.length) steps.push('Nessuna condizione: niente denominatori, radici di indice pari, logaritmi o tangenti con la x');
    // parte non esatta: si cerca dove f è calcolabile nell'intervallo del grafico
    let range = null;
    if (!exact && typeof opts.from === 'number' && typeof opts.to === 'number' && opts.to > opts.from) {
      const F = safe(C.compile(src, opts)), a = opts.from, b = opts.to, n = 4000;
      const ok = x => !isNaN(F(x));
      const xs = [], oks = [];
      for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; xs.push(x); oks.push(ok(x)); }
      const edge = (lo, hi, okLo) => { for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (ok(m) === okLo) lo = m; else hi = m; } const r = niceRat((lo + hi) / 2); return r ? r[0] / r[1] : snap((lo + hi) / 2); };
      const N2 = [];
      let start = oks[0] ? a : null;
      for (let i = 1; i <= n; i++) {
        if (oks[i] && !oks[i - 1]) start = edge(xs[i - 1], xs[i], false);
        if (!oks[i] && oks[i - 1]) { const e = edge(xs[i - 1], xs[i], true); N2.push({ a: start, b: e, ca: ok(start), cb: ok(e) }); start = null; }
      }
      if (start !== null) N2.push({ a: start, b: b, ca: true, cb: true });
      const Sn = setNorm(N2.map(I => Object.assign(I, { ca: I.a === a ? true : I.ca, cb: I.b === b ? true : I.cb })));
      S = setAnd(S, Sn);
      // punti isolati (denominatore o argomento che si annulla in un solo punto): il campionamento non li vede
      numConds.filter(c => c.kind === 'ne0' || c.kind === 'gt0' || c.kind === 'cos').forEach(c => {
        const g = x => { const v = C.evaluate(null, Object.assign({}, opts, { tokens: c.tk, vars: Object.assign({}, opts.vars || {}, { X: x }) })); return c.kind === 'cos' ? Math.cos(deg ? v * Math.PI / 180 : v) : v; };
        const z = findRoots(g, a, b, 4000).map(r => { const q = niceRat(r.x); return q ? q[0] / q[1] : r.x; });
        if (z.length) S = setAnd(S, without(z));
      });
      range = [a, b];
    }
    let periodicOut = periodic;
    const tt = setText(S);
    let text = tt.ineq, iv = tt.iv;
    if (periodic.length) {
      const extra = periodic.map(q => q.txt).join(' ;  ');
      text = text === 'ogni x reale' ? extra : text + ' ;  ' + extra;
      iv = iv + ' tranne x = ' + extra.replace(/x ≠ /g, '');
    }
    return { conds: steps, set: S, periodic: periodicOut, exact: exact, range: range, text: text, iv: iv,
      has: x => S.some(I => (x > I.a || (x === I.a && I.ca)) && (x < I.b || (x === I.b && I.cb))) &&
        !periodic.some(q => { const k = ((q.a * x + q.b) - U.hv) / U.pv; return Math.abs(k - Math.round(k)) < 1e-12; }) };
  }

  /* ======================= SEGNO E ASINTOTI ======================= */
  // numeri con π riconosciuto (atan → π/2) oltre a frazioni e radici
  function fxp(x) {
    if (x === 0) return '0';
    if (!niceRat(x)) {
      const r = niceRat(x / Math.PI);
      if (r && r[1] <= 12) return (r[0] < 0 ? '−' : '') + (Math.abs(r[0]) === 1 ? '' : Math.abs(r[0])) + 'π' + (r[1] === 1 ? '' : '/' + r[1]);
    }
    return fxs(x);
  }
  const lin = (m, q) => { // y = m·x + q scritto bene
    let t = m === 0 ? '' : (m === 1 ? '' : m === -1 ? '−' : fxp(m)) + 'x';
    if (q !== 0 || !t) t += t ? (q < 0 ? ' − ' : ' + ') + fxp(Math.abs(q)) : fxp(q);
    return 'y = ' + t;
  };
  function study(src, opts) {
    opts = opts || {};
    const D = domain(src, opts);
    const F0 = C.compile(src, opts), F = safe(F0);
    let R = null;
    try { R = ratParse(src, opts).v; } catch (e) { R = null; }
    const a = typeof opts.from === 'number' ? opts.from : -10, b = typeof opts.to === 'number' ? opts.to : 10;
    const out = { domain: D, rational: !!R };

    /* ---- segno ---- */
    let pos, neg, zero, signExact;
    if (R && pDeg(R.n) >= 0) {
      pos = setAnd(signSet(R, true), D.set);
      neg = setAnd(signSet({ n: pScale(R.n, -1), d: R.d }, true), D.set);
      zero = pRoots(R.n).roots.map(r => r.x).filter(x => D.has(x));
      signExact = true;
    } else if (R) { pos = []; neg = []; zero = null; signExact = true; } // f ≡ 0
    else {
      const n = 4000, xs = [], sg = [];
      const sgn = x => { const y = F(x); return isNaN(y) ? NaN : y > 0 ? 1 : y < 0 ? -1 : 0; };
      for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; xs.push(x); sg.push(sgn(x)); }
      // tratti dove f «vale 0» per più punti di fila: valori troppo piccoli arrotondati a 0 (es. e^(1/x) vicino a 0⁻)
      for (let i = 0; i <= n; i++) if (sg[i] === 0 && (sg[i - 1] === 0 || sg[i + 1] === 0)) {
        let j = i; while (j <= n && sg[j] === 0) j++;
        const l = i > 0 ? sg[i - 1] : NaN, r = j <= n ? sg[j] : NaN, fill = Math.abs(l) === 1 ? l : Math.abs(r) === 1 ? r : 0;
        if (fill) for (let k = i; k < j; k++) sg[k] = fill;
        i = j;
      }
      const sgn0 = sgn;
      const edge = (lo, hi, s0) => { for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; const sm = sgn0(m); if (sm === s0 || (sm === 0 && s0 !== 0)) lo = m; else hi = m; } const q = niceRat((lo + hi) / 2); return q ? q[0] / q[1] : snap((lo + hi) / 2); };
      const runs = s => {
        const L = []; let st = sg[0] === s ? a : null;
        for (let i = 1; i <= n; i++) {
          if (sg[i] === s && sg[i - 1] !== s) st = edge(xs[i - 1], xs[i], sg[i - 1]);
          if (sg[i] !== s && sg[i - 1] === s) { L.push({ a: st, b: edge(xs[i - 1], xs[i], s), ca: st === a && sgn0(a) === s, cb: false }); st = null; }
        }
        if (st !== null) L.push({ a: st, b: b, ca: st === a && sgn0(a) === s, cb: sgn0(b) === s });
        return setAnd(setNorm(L), D.set);
      };
      pos = runs(1); neg = runs(-1);
      zero = findRoots(F0, a, b, 4000).map(r => r.x);
      D.set.forEach(I => [[I.a, I.ca], [I.b, I.cb]].forEach(([x, cl]) => { if (cl && isFinite(x) && x > a && x < b && F(x) === 0 && !zero.some(z => Math.abs(z - x) <= 1e-9 * Math.max(1, Math.abs(x)))) zero.push(x); }));
      zero.sort((u, v) => u - v);
      signExact = false;
    }
    out.sign = { pos: setText(pos).ineq, neg: setText(neg).ineq, zero: zero === null ? 'per ogni x del campo di esistenza (f vale sempre 0)' : zero.length ? zero.map(x => 'x = ' + fxp(x)).join(' ;  ') : 'mai', exact: signExact, posSet: pos, negSet: neg };

    /* ---- asintoti verticali ---- */
    const vert = [], steps = [];
    const side = (c, s) => { // limite per x → c da un lato: +1 / −1 (infinito) o 0 (finito o non definito)
      const sc = Math.max(1, Math.abs(c));
      let last = 1;
      const v = [2, 3, 6, 9].map(k => {
        try { const y = F0(c + s * sc * Math.pow(10, -k)); if (y) last = Math.sign(y); return y; }
        catch (e) { return /troppo grande/i.test(e.message) ? last * Infinity : NaN; } // troppo grande da calcolare: va all'infinito
      });
      if (v.some(y => isNaN(y))) return 0;
      const m = v.map(Math.abs);
      if (m[3] === Infinity) return m[1] <= m[2] ? Math.sign(v[3]) : 0;
      return m[1] < m[2] && m[2] < m[3] && m[3] >= 1.3 * m[2] && m[3] > 1 && Math.sign(v[2]) === Math.sign(v[3]) ? Math.sign(v[3]) : 0;
    };
    const inf = s => (s > 0 ? '+∞' : '−∞');
    const pushV = (c, how) => {
      const l = D.has(c - 1e-9 * Math.max(1, Math.abs(c))) || (!R && !isNaN(F(c - 1e-6 * Math.max(1, Math.abs(c))))) ? side(c, -1) : 0;
      const r = D.has(c + 1e-9 * Math.max(1, Math.abs(c))) || (!R && !isNaN(F(c + 1e-6 * Math.max(1, Math.abs(c))))) ? side(c, 1) : 0;
      if (!l && !r) return false;
      const lim = (l ? 'x → ' + fxp(c) + '⁻: f → ' + inf(l) : '') + (l && r ? ' ;  ' : '') + (r ? 'x → ' + fxp(c) + '⁺: f → ' + inf(r) : '');
      vert.push({ x: c, text: 'x = ' + fxp(c), lim: lim });
      steps.push('Asintoto verticale x = ' + fxp(c) + (how ? ' (' + how + ')' : '') + ':  ' + lim);
      return true;
    };
    if (R) {
      const zn = pRoots(R.n).roots;
      pRoots(R.d).roots.forEach(r => {
        const mn = (zn.find(z => Math.abs(z.x - r.x) <= 1e-9 * Math.max(1, Math.abs(r.x))) || { m: 0 }).m;
        if (r.m > mn) pushV(r.x, 'il denominatore si annulla e il numeratore no' + (mn ? ' abbastanza' : ''));
        else steps.push('x = ' + fxp(r.x) + ': il fattore si semplifica, niente asintoto (discontinuità eliminabile: un punto mancante)');
      });
    } else {
      const cand = [];
      D.set.forEach(I => { if (isFinite(I.a) && !I.ca) cand.push(I.a); if (isFinite(I.b) && !I.cb) cand.push(I.b); });
      cand.filter((x, i) => cand.indexOf(x) === i).sort((u, v) => u - v).forEach(c => pushV(c, ''));
    }
    // tangente: asintoti periodici
    const per = D.periodic.map(q => q.txt.replace('x ≠', 'x ='));
    per.forEach(t => steps.push('Asintoti verticali ' + t + ' (k intero), dove la tangente non è definita'));

    /* ---- asintoti orizzontali e obliqui ---- */
    const hor = {};
    if (R && pDeg(R.n) >= 0) {
      const dn = pDeg(R.n), dd = pDeg(R.d);
      const ln = R.n[R.n.length - 1], ld = R.d[R.d.length - 1];
      let txt = null, kind = null;
      if (dn < dd) { txt = 'y = 0'; kind = 'orizzontale'; steps.push('Grado del numeratore (' + dn + ') minore di quello del denominatore (' + dd + '): asintoto orizzontale y = 0'); }
      else if (dn === dd) { txt = 'y = ' + fxp(snap(ln / ld)); kind = 'orizzontale'; steps.push('Numeratore e denominatore dello stesso grado (' + dn + '): asintoto orizzontale y = rapporto dei primi coefficienti = ' + fxp(snap(ln)) + ' / ' + fxp(snap(ld)) + ' = ' + fxp(snap(ln / ld))); }
      else if (dn === dd + 1) {
        const q = pDiv(R.n, R.d).q;
        txt = lin(snap(q[1] || 0), snap(q[0] || 0)); kind = 'obliquo';
        steps.push('Grado del numeratore (' + dn + ') = grado del denominatore + 1: asintoto obliquo; il quoziente della divisione dei polinomi è ' + txt.slice(4) + ' → ' + txt);
      } else steps.push('Grado del numeratore (' + dn + ') maggiore di quello del denominatore + 1: per x → ±∞ f va all’infinito, nessun asintoto orizzontale o obliquo');
      const okP = D.has(1e12), okM = D.has(-1e12);
      if (txt) { if (okP) hor.plus = { txt: txt, kind: kind }; if (okM) hor.minus = { txt: txt, kind: kind }; }
      if (txt && kind === 'obliquo') { const q = pDiv(R.n, R.d).q; hor.m = snap(q[1] || 0); hor.q = snap(q[0] || 0); }
      else if (txt) { hor.m = 0; hor.q = snap(ln / ld); if (dn < dd) hor.q = 0; }
      if (txt) { if (hor.plus) Object.assign(hor.plus, { m: hor.m, q: hor.q }); if (hor.minus) Object.assign(hor.minus, { m: hor.m, q: hor.q }); }
    } else if (!R) {
      [1, -1].forEach(s => {
        const X = [1e4, 1e6, 1e8].map(x => s * x), Y = X.map(x => F(x));
        if (Y.some(y => !isFinite(y))) return;
        // estrapolazione di Aitken: stima il limite dai tre valori
        const lim = v => { const d1 = v[1] - v[0], d2 = v[2] - v[1], den = d2 - d1; return den !== 0 && Math.abs(d2) < Math.abs(d1) ? v[2] - d2 * d2 / den : v[2]; };
        const conv = v => { const d1 = Math.abs(v[1] - v[0]), d2 = Math.abs(v[2] - v[1]); return d2 <= Math.max(1e-9 * Math.max(1, Math.abs(v[2])), 0.5 * d1) && d2 <= 1e-2 * Math.max(1, Math.abs(v[2])); };
        const nice = v => {
          if (Math.abs(v) <= 1e-7) return 0;
          const tol = 1e-6 * Math.max(1, Math.abs(v));
          for (let q = 1; q <= 12; q++) { const p = Math.round(v / Math.PI * q); if (p && Math.abs(p / q * Math.PI - v) <= 1e-7 * Math.max(1, Math.abs(v))) return p / q * Math.PI; }
          for (let q = 1; q <= 100; q++) { const p = Math.round(v * q); if (Math.abs(p / q - v) <= tol) return p / q; }
          return v;
        };
        const key = s > 0 ? 'plus' : 'minus', dir = s > 0 ? '+∞' : '−∞';
        if (conv(Y)) { const L = nice(lim(Y)); hor[key] = { txt: 'y = ' + fxp(L), kind: 'orizzontale', m: 0, q: L }; steps.push('Per x → ' + dir + ': f(x) si avvicina a ' + fxp(L) + ' → asintoto orizzontale y = ' + fxp(L) + ' (trovato col calcolo)'); return; }
        const M = Y.map((y, i) => y / X[i]);
        if (conv(M) && Math.abs(M[2]) > 1e-9) {
          const m = nice(lim(M)), Q = X.map((x, i) => Y[i] - m * x);
          if (conv(Q)) { const q = nice(lim(Q)); hor[key] = { txt: lin(m, q), kind: 'obliquo', m: m, q: q }; steps.push('Per x → ' + dir + ': f(x)/x → ' + fxp(m) + ' e f(x) − ' + fxp(m) + 'x → ' + fxp(q) + ' → asintoto obliquo ' + lin(m, q) + ' (trovato col calcolo)'); return; }
        }
        steps.push('Per x → ' + dir + ': nessun asintoto orizzontale o obliquo');
      });
    }
    if (!vert.length && !per.length) steps.unshift('Nessun asintoto verticale' + (R ? '' : ' (cercato ai bordi del campo di esistenza)'));
    out.asym = { vert: vert, periodic: per, plus: hor.plus || null, minus: hor.minus || null, steps: steps };
    return out;
  }

  /* ======================= STUDIO DI FUNZIONE ======================= */
  function analyze(fSrc, gSrc, a, b, opts) {
    opts = opts || {};
    if (!(b > a)) throw new CalcError('Intervallo di x non valido');
    const F = C.compile(fSrc, opts);
    const G = gSrc ? C.compile(gSrc, opts) : null;
    const out = { zerosF: findRoots(F, a, b), extF: findExtrema(F, a, b), y0F: safe(F)(0) };
    if (G) {
      out.zerosG = findRoots(G, a, b);
      out.extG = findExtrema(G, a, b);
      out.y0G = safe(G)(0);
      out.inter = findRoots(x => F(x) - G(x), a, b).map(r => ({ x: r.x, y: safe(F)(r.x), kind: r.kind }));
    }
    return out;
  }

  function table(fSrc, gSrc, start, end, step, opts) {
    if (![start, end, step].every(v => typeof v === 'number' && isFinite(v))) throw new CalcError('Completa inizio, fine e passo');
    if (step === 0) throw new CalcError('Il passo non può essere 0');
    if ((end - start) / step < 0) throw new CalcError('Con questo passo dall’inizio non si arriva alla fine (controlla il segno del passo)');
    const n = Math.floor((end - start) / step + 1e-9) + 1;
    if (n > 1000) throw new CalcError('Troppe righe (' + n + '): al massimo 1000, aumenta il passo');
    const F = C.compile(fSrc, opts), G = gSrc ? C.compile(gSrc, opts) : null;
    const cell = (fn, x) => { try { const y = fn(x); return isFinite(y) ? C.fmt(y, 8) : 'non definita'; } catch (e) { return 'non definita'; } };
    const rows = [];
    for (let i = 0; i < n; i++) {
      const x = Number((start + i * step).toPrecision(12));
      rows.push(G ? [C.fmt(x, 10), cell(F, x), cell(G, x)] : [C.fmt(x, 10), cell(F, x)]);
    }
    return { head: G ? ['x', 'f(x)', 'g(x)'] : ['x', 'f(x)'], rows: rows };
  }

  // intervallo automatico delle y: ignora i valori estremi (asintoti) usando i percentili
  function autoRange(fns, a, b) {
    const vals = [];
    fns.forEach(fn => { const s = safe(fn); for (let i = 0; i <= 600; i++) { const y = s(a + (b - a) * i / 600); if (isFinite(y)) vals.push(y); } });
    if (!vals.length) return [-10, 10];
    vals.sort((u, v) => u - v);
    let lo = vals[Math.floor(vals.length * 0.03)], hi = vals[Math.ceil(vals.length * 0.97) - 1];
    // senza asintoti (valori estremi non esagerati) si mostra tutta la curva
    const min = vals[0], max = vals[vals.length - 1];
    if (max - min <= 4 * Math.max(hi - lo, 1e-12)) { lo = min; hi = max; }
    if (hi - lo < 1e-9 * Math.max(1, Math.abs(hi))) { const m = Math.max(1, Math.abs(hi)); lo -= m; hi += m; }
    const pad = (hi - lo) * 0.12;
    return [lo - pad, hi + pad];
  }

  const Num = { quadratic, cubic, system, solve, fractional, domain, study, findRoots, findExtrema, analyze, table, autoRange, snap };
  if (typeof module !== 'undefined' && module.exports) module.exports = Num;
  else root.Num = Num;
})(typeof window !== 'undefined' ? window : this);
