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

  const Num = { quadratic, cubic, system, solve, findRoots, findExtrema, analyze, table, autoRange, snap };
  if (typeof module !== 'undefined' && module.exports) module.exports = Num;
  else root.Num = Num;
})(typeof window !== 'undefined' ? window : this);
