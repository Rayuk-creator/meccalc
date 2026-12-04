/* Elettrotecnica ed elettronica, Automazione (digitale), Conversioni di unità. */
(function (C) {
  'use strict';
  const { fmt, fq, CalcError, formulaCalc } = C;
  const EL = 'Elettrotecnica ed elettronica', AU = 'Automazione e sistemi', CV = 'Conversioni';
  const PI = Math.PI, RPM = 2 * PI / 60, SQ3 = Math.sqrt(3);
  const pos = (x, n) => { if (!(x > 0)) throw new CalcError(n + ' deve essere maggiore di zero'); };

  C.addTopics([
    { id: 'cc', label: 'Corrente continua', area: EL },
    { id: 'componenti', label: 'Componenti e codice colori', area: EL },
    { id: 'ca', label: 'Corrente alternata e trifase', area: EL },
    { id: 'macchine-el', label: 'Motori e trasformatori', area: EL },
    { id: 'digitale', label: 'Logica e numeri binari', area: AU },
    { id: 'conversioni', label: 'Unità di misura', area: CV },
  ]);

  function numList(t, q, u) {
    const list = t.split(/[\s;]+/).filter(Boolean).map(x => C.evaluate(x));
    if (!list.length) throw new CalcError('Inserisci almeno un valore');
    list.forEach(x => { if (!(x > 0)) throw new CalcError('Tutti i valori devono essere maggiori di zero'); });
    return list.map(x => C.toBase(q, u, x));
  }

  /* ---------- codice colori ---------- */
  const COL = ['nero', 'marrone', 'rosso', 'arancio', 'giallo', 'verde', 'blu', 'viola', 'grigio', 'bianco'];
  const digitOpts = {}; COL.forEach((c, i) => { digitOpts[String(i)] = c + ' (' + i + ')'; });
  const multOpts = {}; COL.slice(0, 10).forEach((c, i) => { multOpts[String(i)] = c + ' (×10^' + i + ')'; }); multOpts['-1'] = 'oro (×0,1)'; multOpts['-2'] = 'argento (×0,01)';
  const tolOpts = { '1': 'marrone ±1 %', '2': 'rosso ±2 %', '0.5': 'verde ±0,5 %', '0.25': 'blu ±0,25 %', '0.1': 'viola ±0,1 %', '0.05': 'grigio ±0,05 %', '5': 'oro ±5 %', '10': 'argento ±10 %', '20': 'nessuna ±20 %' };
  const ohm = x => x >= 1e6 ? fmt(x / 1e6) + ' MΩ' : x >= 1e3 ? fmt(x / 1e3) + ' kΩ' : fmt(x) + ' Ω';

  /* ---------- logica booleana ---------- */
  function boolCompile(src) {
    const s = src.toUpperCase().replace(/⊕/g, '^').replace(/[·∙×]/g, '*').replace(/¬/g, '!').replace(/[’‘´`]/g, "'");
    const tk = []; let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[A-Z]/.test(c)) {
        let j = i; while (j < s.length && /[A-Z]/.test(s[j])) j++;
        const w = s.slice(i, j);
        if (['AND', 'OR', 'NOT', 'XOR'].indexOf(w) >= 0) tk.push({ t: w });
        else w.split('').forEach(ch => tk.push({ t: 'var', v: ch }));
        i = j; continue;
      }
      if (c === '0' || c === '1') { tk.push({ t: 'const', v: c === '1' }); i++; continue; }
      const map = { '+': 'OR', '|': 'OR', '*': 'AND', '&': 'AND', '!': 'NOT', '~': 'NOT', '^': 'XOR', '(': '(', ')': ')', "'": 'POST' };
      if (map[c]) { tk.push({ t: map[c] }); i++; continue; }
      throw new CalcError('Simbolo non valido: «' + c + '»');
    }
    let p = 0;
    const peek = () => tk[p], next = () => tk[p++];
    function or() { let a = xor(); while (peek() && peek().t === 'OR') { next(); const l = a, r = xor(); a = e => l(e) || r(e); } return a; }
    function xor() { let a = and(); while (peek() && peek().t === 'XOR') { next(); const l = a, r = and(); a = e => l(e) !== r(e); } return a; }
    function and() {
      let a = not();
      for (;;) {
        const t = peek();
        if (t && t.t === 'AND') { next(); const l = a, r = not(); a = e => l(e) && r(e); }
        else if (t && (t.t === 'var' || t.t === 'const' || t.t === '(' || t.t === 'NOT')) { const l = a, r = not(); a = e => l(e) && r(e); }
        else break;
      }
      return a;
    }
    function not() { if (peek() && peek().t === 'NOT') { next(); const a = not(); return e => !a(e); } return post(); }
    function post() { let a = prim(); while (peek() && peek().t === 'POST') { next(); const b = a; a = e => !b(e); } return a; }
    function prim() {
      const t = next();
      if (!t) throw new CalcError('Espressione incompleta');
      if (t.t === 'var') return e => e[t.v];
      if (t.t === 'const') return () => t.v;
      if (t.t === '(') { const a = or(); if (!peek() || peek().t !== ')') throw new CalcError('Manca una parentesi «)»'); next(); return a; }
      throw new CalcError('Simbolo inatteso: ' + t.t);
    }
    const f = or();
    if (p < tk.length) throw new CalcError('Simbolo inatteso: ' + (tk[p].v || tk[p].t));
    const vars = []; tk.forEach(t => { if (t.t === 'var' && vars.indexOf(t.v) < 0) vars.push(t.v); });
    vars.sort();
    return { f: f, vars: vars };
  }
  const OVER = '̅';
  function termText(mask, bits, vars) { // mask: 1 = variabile presente
    const n = vars.length, parts = [];
    for (let k = 0; k < n; k++) { const b = 1 << (n - 1 - k); if (mask & b) parts.push(vars[k] + ((bits & b) ? '' : OVER)); }
    return parts.length ? parts.join('·') : '1';
  }
  function minimize(ones, n) {
    if (!ones.length) return '0';
    if (ones.length === 1 << n) return '1';
    const full = (1 << n) - 1;
    let cur = ones.map(m => ({ bits: m, mask: full, cov: [m] }));
    const primes = [];
    while (cur.length) {
      const used = new Array(cur.length).fill(false), nxt = [], seen = {};
      for (let a = 0; a < cur.length; a++) for (let b = a + 1; b < cur.length; b++) {
        const x = cur[a], y = cur[b];
        if (x.mask !== y.mask) continue;
        const diff = (x.bits ^ y.bits) & x.mask;
        if (diff && !(diff & (diff - 1))) {
          used[a] = used[b] = true;
          const mask = x.mask & ~diff, bits = x.bits & mask, key = mask + ':' + bits;
          if (!seen[key]) { seen[key] = 1; nxt.push({ bits: bits, mask: mask, cov: x.cov.concat(y.cov) }); }
        }
      }
      cur.forEach((t, k) => { if (!used[k] && !primes.some(p => p.mask === t.mask && p.bits === t.bits)) primes.push(t); });
      cur = nxt;
    }
    const lits = t => { let c = 0, m = t.mask; while (m) { c += m & 1; m >>= 1; } return c; };
    // copertura esatta: prova insiemi di implicanti primi di dimensione crescente
    let best = null;
    const idx = primes.map((_, k) => k);
    for (let size = 1; size <= primes.length && !best; size++) {
      const comb = [];
      (function rec(start) {
        if (comb.length === size) {
          const cov = {}; comb.forEach(k => primes[k].cov.forEach(m => { cov[m] = 1; }));
          if (ones.every(m => cov[m])) { const L = comb.reduce((s, k) => s + lits(primes[k]), 0); if (!best || L < best.L) best = { set: comb.slice(), L: L }; }
          return;
        }
        for (let k = start; k < idx.length; k++) { comb.push(k); rec(k + 1); comb.pop(); }
      })(0);
      if (size > 12) break;
    }
    return best.set.map(k => primes[k]);
  }

  C.addCalcs([
    /* ================= CORRENTE CONTINUA ================= */
    formulaCalc({
      id: 'ele-ohm', topic: 'cc', title: 'Legge di Ohm',
      formula: ['V = R · I'], keywords: 'ohm tensione corrente resistenza',
      vars: [{ k: 'V', sym: 'V', label: 'Tensione', q: 'volt', u: 'V' }, { k: 'R', sym: 'R', label: 'Resistenza', q: 'ohm', u: 'Ω' }, { k: 'I', sym: 'I', label: 'Corrente', q: 'amp', u: 'A' }],
      solve: { V: v => v.R * v.I, R: v => v.V / v.I, I: v => v.V / v.R },
      expr: { V: 'V = R · I', R: 'R = V / I', I: 'I = V / R' },
      example: { trova: 'I', V: '24', R: '120' },
    }),
    {
      id: 'ele-potenza', topic: 'cc', title: 'Potenza elettrica (corrente continua)',
      formula: ['P = V·I = R·I² = V²/R', 'Energia: E = P·t'], keywords: 'potenza effetto joule energia',
      inputs: [
        { k: 'noti', kind: 'select', label: 'Dati noti', options: { VI: 'Tensione e corrente', RI: 'Resistenza e corrente', VR: 'Tensione e resistenza' } },
        { k: 'V', label: 'Tensione V', q: 'volt', u: 'V', show: v => v.noti !== 'RI' },
        { k: 'I', label: 'Corrente I', q: 'amp', u: 'A', show: v => v.noti !== 'VR' },
        { k: 'R', label: 'Resistenza R', q: 'ohm', u: 'Ω', show: v => v.noti !== 'VI' },
        { k: 't', label: 'Tempo di funzionamento t (per l’energia)', q: 'time', u: 'h', optional: true },
      ],
      example: { noti: 'VI', V: '230', I: '5', t: '2' },
      run(v) {
        let V = v.V, I = v.I, R = v.R;
        if (v.noti === 'VI') { pos(I, 'I'); R = V / I; } else if (v.noti === 'RI') V = R * I; else { pos(R, 'R'); I = V / R; }
        const P = V * I;
        const res = [{ l: 'Tensione', sym: 'V', val: V, q: 'volt' }, { l: 'Corrente', sym: 'I', val: I, q: 'amp' }, { l: 'Resistenza', sym: 'R', val: R, q: 'ohm' }, { l: 'Potenza', sym: 'P', val: P, q: 'power' }];
        const steps = ['P = V·I = ' + fmt(V) + ' V · ' + fmt(I) + ' A = ' + fq(P, 'power')];
        if (v.t > 0) { res.push({ l: 'Energia', sym: 'E', val: P * v.t, q: 'energy' }); steps.push('E = P·t = ' + fmt(P * v.t / 3.6e6) + ' kWh'); }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'ele-resistenze', topic: 'cc', title: 'Resistenze in serie e in parallelo',
      formula: ['Serie: R = R₁ + R₂ + …', 'Parallelo: 1/R = 1/R₁ + 1/R₂ + …'], keywords: 'serie parallelo resistenza equivalente',
      inputs: [{ k: 'l', kind: 'text', label: 'Valori (separati da spazio)', placeholder: '100 220 470' }, { k: 'u', kind: 'select', label: 'Unità dei valori', options: { 'Ω': 'Ω', 'kΩ': 'kΩ', 'MΩ': 'MΩ' } }],
      example: { l: '100 220 470', u: 'Ω' },
      run(v) {
        const R = numList(v.l, 'ohm', v.u), s = R.reduce((a, b) => a + b, 0), p = 1 / R.reduce((a, b) => a + 1 / b, 0);
        return { res: [{ l: 'Serie', sym: 'Rs', text: ohm(s) }, { l: 'Parallelo', sym: 'Rp', text: ohm(p) }], steps: ['Rs = ' + R.map(ohm).join(' + ') + ' = ' + ohm(s), '1/Rp = ' + R.map(x => '1/' + ohm(x)).join(' + ') + ' → Rp = ' + ohm(p)] };
      },
    },
    {
      id: 'ele-partitore', topic: 'cc', title: 'Partitore di tensione',
      formula: ['Vout = Vin · R₂ / (R₁ + R₂)'], keywords: 'partitore tensione',
      inputs: [{ k: 'Vin', label: 'Tensione di ingresso Vin', q: 'volt', u: 'V' }, { k: 'R1', label: 'R₁ (verso Vin)', q: 'ohm', u: 'kΩ' }, { k: 'R2', label: 'R₂ (verso massa, ai capi di Vout)', q: 'ohm', u: 'kΩ' }],
      example: { Vin: '12', R1: '10', R2: '4.7' },
      run(v) { pos(v.R1 + v.R2, 'R₁ + R₂'); const I = v.Vin / (v.R1 + v.R2), Vo = I * v.R2; return { res: [{ l: 'Tensione di uscita', sym: 'Vout', val: Vo, q: 'volt' }, { l: 'Corrente nel partitore', sym: 'I', val: I, q: 'amp' }], steps: ['Vout = Vin·R₂/(R₁+R₂) = ' + fq(Vo, 'volt'), 'I = Vin/(R₁+R₂) = ' + fmt(I * 1000) + ' mA (a vuoto)'] }; },
    },
    formulaCalc({
      id: 'ele-resistivita', topic: 'cc', title: 'Resistenza di un conduttore',
      formula: ['R = ρ · L / S', 'ρ rame = 0,0175 Ω·mm²/m ; alluminio = 0,028 Ω·mm²/m (a 20 °C)'], keywords: 'resistività cavo filo sezione rame',
      vars: [
        { k: 'R', sym: 'R', label: 'Resistenza', q: 'ohm', u: 'Ω' }, { k: 'rho', sym: 'ρ', label: 'Resistività', q: 'resist', u: 'Ω·mm²/m', presets: ['0.0175', '0.028'] },
        { k: 'L', sym: 'L', label: 'Lunghezza', q: 'lenSI', u: 'm' }, { k: 'S', sym: 'S', label: 'Sezione', q: 'area', u: 'mm²' },
      ],
      solve: { R: v => v.rho * v.L / v.S, rho: v => v.R * v.S / v.L, L: v => v.R * v.S / v.rho, S: v => v.rho * v.L / v.R },
      expr: { R: 'R = ρ·L/S', rho: 'ρ = R·S/L', L: 'L = R·S/ρ', S: 'S = ρ·L/R' },
      example: { trova: 'R', rho: '0.0175', L: '50', S: '2.5' },
    }),

    /* ================= COMPONENTI ================= */
    {
      id: 'ele-colori', topic: 'componenti', title: 'Codice colori dei resistori',
      formula: ['4 bande: cifra, cifra, moltiplicatore, tolleranza', '5 bande: cifra, cifra, cifra, moltiplicatore, tolleranza', 'IEC 60062'], keywords: 'resistore colori bande',
      inputs: [
        { k: 'nb', kind: 'select', label: 'Numero di bande', options: { '4': '4 bande', '5': '5 bande' } },
        { k: 'b1', kind: 'select', label: '1ª banda', options: digitOpts }, { k: 'b2', kind: 'select', label: '2ª banda', options: digitOpts },
        { k: 'b3', kind: 'select', label: '3ª banda (cifra)', options: digitOpts, show: v => v.nb === '5' },
        { k: 'm', kind: 'select', label: 'Moltiplicatore', options: multOpts }, { k: 't', kind: 'select', label: 'Tolleranza', options: tolOpts },
      ],
      example: { nb: '4', b1: '4', b2: '7', m: '3', t: '5' },
      run(v) {
        const digits = v.nb === '5' ? Number(v.b1) * 100 + Number(v.b2) * 10 + Number(v.b3) : Number(v.b1) * 10 + Number(v.b2);
        const R = digits * Math.pow(10, Number(v.m)), t = Number(v.t);
        return {
          res: [{ l: 'Valore nominale', sym: 'R', text: ohm(R) }, { l: 'Tolleranza', sym: '±', text: '±' + fmt(t) + ' %' }, { l: 'Valore minimo', sym: 'R_min', text: ohm(R * (1 - t / 100)) }, { l: 'Valore massimo', sym: 'R_max', text: ohm(R * (1 + t / 100)) }],
          steps: ['R = ' + digits + ' × 10^' + v.m + ' = ' + ohm(R) + ' ±' + fmt(t) + ' %'],
        };
      },
    },
    {
      id: 'ele-condensatori', topic: 'componenti', title: 'Condensatori in serie e in parallelo',
      formula: ['Parallelo: C = C₁ + C₂ + …', 'Serie: 1/C = 1/C₁ + 1/C₂ + …'], keywords: 'capacità condensatore',
      inputs: [{ k: 'l', kind: 'text', label: 'Valori (separati da spazio)', placeholder: '10 22 47' }, { k: 'u', kind: 'select', label: 'Unità dei valori', options: { 'µF': 'µF', 'nF': 'nF', 'pF': 'pF', 'mF': 'mF', 'F': 'F' } }],
      example: { l: '10 22 47', u: 'µF' },
      run(v) {
        const Cs = numList(v.l, 'farad', v.u), p = Cs.reduce((a, b) => a + b, 0), s = 1 / Cs.reduce((a, b) => a + 1 / b, 0);
        const f = C.unitFactor('farad', v.u);
        return { res: [{ l: 'Parallelo', sym: 'Cp', text: fmt(p / f) + ' ' + v.u }, { l: 'Serie', sym: 'Cs', text: fmt(s / f) + ' ' + v.u }], steps: ['Cp = somma = ' + fmt(p / f) + ' ' + v.u, '1/Cs = somma degli inversi → Cs = ' + fmt(s / f) + ' ' + v.u] };
      },
    },
    {
      id: 'ele-rc', topic: 'componenti', title: 'Circuito RC: carica e scarica',
      formula: ['τ = R·C', 'Carica: vC(t) = V·(1 − e^(−t/τ))', 'Scarica: vC(t) = V₀·e^(−t/τ)', 'Dopo 5τ il transitorio è praticamente finito (99,3 %)'], keywords: 'costante di tempo condensatore transitorio',
      inputs: [
        { k: 'R', label: 'Resistenza R', q: 'ohm', u: 'kΩ' }, { k: 'C', label: 'Capacità C', q: 'farad', u: 'µF' }, { k: 'V', label: 'Tensione V (alimentazione o iniziale)', q: 'volt', u: 'V' },
        { k: 'tipo', kind: 'select', label: 'Fase', options: { c: 'Carica', s: 'Scarica' } },
        { k: 't', label: 'Istante t', q: 'time', u: 's', optional: true },
      ],
      example: { R: '10', C: '100', V: '12', tipo: 'c', t: '1' },
      run(v) {
        pos(v.R, 'R'); pos(v.C, 'C');
        const tau = v.R * v.C, res = [{ l: 'Costante di tempo', sym: 'τ', val: tau, q: 'time' }, { l: 'Durata del transitorio (5τ)', sym: '5τ', val: 5 * tau, q: 'time' }];
        const steps = ['τ = R·C = ' + fmt(v.R) + ' Ω · ' + fmt(v.C) + ' F = ' + fq(tau, 'time')];
        if (v.t !== undefined) {
          const e = Math.exp(-v.t / tau), vc = v.tipo === 'c' ? v.V * (1 - e) : v.V * e, i = (v.tipo === 'c' ? v.V * e : v.V * e) / v.R;
          res.push({ l: 'Tensione sul condensatore', sym: 'vC', val: vc, q: 'volt' }, { l: 'Corrente', sym: 'i', val: i, q: 'amp' });
          steps.push('vC = ' + (v.tipo === 'c' ? 'V·(1 − e^(−t/τ))' : 'V₀·e^(−t/τ)') + ' = ' + fq(vc, 'volt'), 'i = (V/R)·e^(−t/τ) = ' + fmt(i * 1000) + ' mA');
        }
        return { res: res, steps: steps };
      },
    },

    /* ================= ALTERNATA ================= */
    {
      id: 'ele-mono', topic: 'ca', title: 'Potenze in monofase',
      formula: ['P = V·I·cos φ (attiva)', 'Q = V·I·sin φ (reattiva)', 'S = V·I (apparente)'], keywords: 'monofase fattore di potenza',
      inputs: [{ k: 'V', label: 'Tensione V', q: 'volt', u: 'V', def: '230' }, { k: 'I', label: 'Corrente I', q: 'amp', u: 'A' }, { k: 'cf', label: 'Fattore di potenza cos φ', q: 'none', u: '' }],
      example: { V: '230', I: '10', cf: '0.85' },
      run(v) {
        if (!(v.cf >= 0 && v.cf <= 1)) throw new CalcError('cos φ deve essere compreso tra 0 e 1');
        const S = v.V * v.I, P = S * v.cf, Q = S * Math.sqrt(1 - v.cf * v.cf);
        return { res: [{ l: 'Potenza attiva', sym: 'P', val: P, q: 'power' }, { l: 'Potenza reattiva', sym: 'Q', val: Q, q: 'var' }, { l: 'Potenza apparente', sym: 'S', val: S, q: 'va' }], steps: ['S = V·I = ' + fq(S, 'va'), 'P = S·cos φ = ' + fq(P, 'power'), 'Q = S·sin φ = ' + fq(Q, 'var')] };
      },
    },
    {
      id: 'ele-trifase', topic: 'ca', title: 'Sistema trifase',
      formula: ['P = √3·V·I·cos φ ;  Q = √3·V·I·sin φ ;  S = √3·V·I', 'V = tensione concatenata, I = corrente di linea', 'Stella: Vf = V/√3, If = I ;  Triangolo: Vf = V, If = I/√3'], keywords: 'trifase stella triangolo concatenata',
      inputs: [{ k: 'V', label: 'Tensione concatenata V', q: 'volt', u: 'V', def: '400' }, { k: 'I', label: 'Corrente di linea I', q: 'amp', u: 'A' }, { k: 'cf', label: 'cos φ', q: 'none', u: '' }],
      example: { V: '400', I: '16', cf: '0.85' },
      run(v) {
        if (!(v.cf >= 0 && v.cf <= 1)) throw new CalcError('cos φ deve essere compreso tra 0 e 1');
        const S = SQ3 * v.V * v.I, P = S * v.cf, Q = S * Math.sqrt(1 - v.cf * v.cf);
        return {
          res: [{ l: 'Potenza attiva', sym: 'P', val: P, q: 'power' }, { l: 'Potenza reattiva', sym: 'Q', val: Q, q: 'var' }, { l: 'Potenza apparente', sym: 'S', val: S, q: 'va' }, { l: 'Tensione di fase (stella)', sym: 'Vf', val: v.V / SQ3, q: 'volt' }, { l: 'Corrente di fase (triangolo)', sym: 'If', val: v.I / SQ3, q: 'amp' }],
          steps: ['S = √3·V·I = ' + fq(S, 'va'), 'P = S·cos φ = ' + fq(P, 'power'), 'Q = S·sin φ = ' + fq(Q, 'var')],
        };
      },
    },

    /* ================= MACCHINE ================= */
    {
      id: 'ele-asincrono', topic: 'macchine-el', title: 'Motore asincrono trifase',
      formula: ['n₀ = 60·f / p  (p = coppie polari)', 's = (n₀ − n)/n₀', 'M = P / ω', 'P assorbita = √3·V·I·cos φ ;  η = P_resa / P_assorbita'], keywords: 'motore elettrico scorrimento sincronismo coppie polari',
      inputs: [
        { k: 'f', label: 'Frequenza f', q: 'freq', u: 'Hz', def: '50' }, { k: 'p', label: 'Coppie polari p', q: 'none', u: '', hint: '2 poli → p = 1 ; 4 poli → p = 2' },
        { k: 'n', label: 'Velocità del rotore n', q: 'omega', u: 'giri/min' },
        { k: 'P', label: 'Potenza resa all’albero P', q: 'power', u: 'kW', optional: true },
        { k: 'V', label: 'Tensione concatenata V', q: 'volt', u: 'V', optional: true }, { k: 'I', label: 'Corrente I', q: 'amp', u: 'A', optional: true }, { k: 'cf', label: 'cos φ', q: 'none', u: '', optional: true },
      ],
      example: { f: '50', p: '2', n: '1450', P: '7.5', V: '400', I: '15', cf: '0.83' },
      run(v) {
        pos(v.f, 'f'); pos(v.p, 'p');
        const n0 = 60 * v.f / v.p, n = v.n / RPM, s = (n0 - n) / n0;
        const res = [{ l: 'Velocità di sincronismo', sym: 'n₀', text: fmt(n0) + ' giri/min' }, { l: 'Scorrimento', sym: 's', text: fmt(s * 100, 4) + ' %' }];
        const steps = ['n₀ = 60·f/p = 60·' + fmt(v.f) + '/' + fmt(v.p) + ' = ' + fmt(n0) + ' giri/min', 's = (n₀ − n)/n₀ = ' + fmt(s, 4)];
        if (v.P > 0 && v.n > 0) {
          const M = v.P / v.n; res.push({ l: 'Coppia all’albero', sym: 'M', val: M, q: 'torque' }); steps.push('M = P/ω = ' + fq(M, 'torque'));
          if (v.V > 0 && v.I > 0 && v.cf > 0) { const Pa = SQ3 * v.V * v.I * v.cf, eta = v.P / Pa; res.push({ l: 'Potenza assorbita', sym: 'Pa', val: Pa, q: 'power' }, { l: 'Rendimento', sym: 'η', val: eta, q: 'none' }); steps.push('Pa = √3·V·I·cos φ = ' + fq(Pa, 'power'), 'η = P/Pa = ' + fmt(eta, 4)); }
        }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'ele-trasformatore', topic: 'macchine-el', title: 'Trasformatore ideale',
      formula: ['k = V₁/V₂ = N₁/N₂ = I₂/I₁'], keywords: 'trasformatore spire rapporto di trasformazione',
      inputs: [{ k: 'V1', label: 'Tensione primaria V₁', q: 'volt', u: 'V' }, { k: 'N1', label: 'Spire primario N₁', q: 'none', u: '' }, { k: 'N2', label: 'Spire secondario N₂', q: 'none', u: '' }, { k: 'I2', label: 'Corrente secondaria I₂', q: 'amp', u: 'A', optional: true }],
      example: { V1: '230', N1: '1000', N2: '52', I2: '4' },
      run(v) {
        pos(v.N1, 'N₁'); pos(v.N2, 'N₂');
        const k = v.N1 / v.N2, V2 = v.V1 / k, res = [{ l: 'Rapporto di trasformazione', sym: 'k', val: k, q: 'none' }, { l: 'Tensione secondaria', sym: 'V₂', val: V2, q: 'volt' }];
        const steps = ['k = N₁/N₂ = ' + fmt(k, 5), 'V₂ = V₁/k = ' + fq(V2, 'volt')];
        if (v.I2 > 0) { res.push({ l: 'Corrente primaria', sym: 'I₁', val: v.I2 / k, q: 'amp' }, { l: 'Potenza apparente', sym: 'S', val: V2 * v.I2, q: 'va' }); steps.push('I₁ = I₂/k = ' + fq(v.I2 / k, 'amp')); }
        return { res: res, steps: steps };
      },
    },

    /* ================= DIGITALE ================= */
    {
      id: 'dig-basi', topic: 'digitale', title: 'Conversione tra basi numeriche',
      formula: ['Decimale ↔ binario ↔ ottale ↔ esadecimale', 'Numeri negativi: complemento a 2 su 8, 16 o 32 bit'], keywords: 'binario esadecimale ottale complemento a due bit byte',
      inputs: [{ k: 'n', kind: 'text', label: 'Numero', placeholder: 'es. 202 oppure 11001010' }, { k: 'b', kind: 'select', label: 'Base del numero inserito', options: { '10': 'Decimale (10)', '2': 'Binario (2)', '16': 'Esadecimale (16)', '8': 'Ottale (8)' } }],
      example: { n: '202', b: '10' },
      run(v) {
        const b = Number(v.b), t = v.n.replace(/[\s_]/g, '').toUpperCase();
        const neg = t[0] === '-', body = neg ? t.slice(1) : t;
        const valid = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^[0-9]+$/, 16: /^[0-9A-F]+$/ }[b];
        if (!valid.test(body)) throw new CalcError('Cifre non valide per la base ' + b);
        if (neg && b !== 10) throw new CalcError('Il segno meno si usa solo con i decimali');
        let x = 0n; for (const ch of body) x = x * BigInt(b) + BigInt(parseInt(ch, 16));
        const val = neg ? -x : x;
        const res = [];
        const group = (s, n) => s.replace(new RegExp('\\B(?=(.{' + n + '})+$)', 'g'), ' ');
        if (!neg) {
          res.push({ l: 'Decimale', sym: '(10)', text: x.toString(10) }, { l: 'Binario', sym: '(2)', text: group(x.toString(2), 4) }, { l: 'Esadecimale', sym: '(16)', text: x.toString(16).toUpperCase() }, { l: 'Ottale', sym: '(8)', text: x.toString(8) });
          res.push({ l: 'Bit necessari', sym: '', text: String(x === 0n ? 1 : x.toString(2).length) });
        } else {
          res.push({ l: 'Decimale', sym: '(10)', text: val.toString() });
          [8, 16, 32].forEach(n => { if (x <= (1n << BigInt(n - 1))) { const c = ((1n << BigInt(n)) - x); res.push({ l: 'Complemento a 2 su ' + n + ' bit', sym: '', text: group(c.toString(2).padStart(n, '0'), 4) + '  (0x' + c.toString(16).toUpperCase() + ')' }); } });
        }
        const steps = b === 10 && !neg ? ['Divisioni successive per 2: i resti letti dal basso danno il binario'] : ['Somma delle cifre per le potenze della base'];
        return { res: res, steps: steps };
      },
    },
    {
      id: 'dig-verita', topic: 'digitale', title: 'Tabella di verità e semplificazione',
      formula: ['AND: A·B (anche AB, A*B, A and B)', 'OR: A + B (anche A or B)', 'NOT: A′ (anche !A, not A) ;  XOR: A ^ B', 'Fino a 6 variabili (lettere maiuscole)'],
      keywords: 'logica booleana porte logiche karnaugh mintermini somma di prodotti algebra di boole',
      inputs: [{ k: 'e', kind: 'text', label: 'Espressione logica', placeholder: "es. A·B + A'·C" }],
      example: { e: "A·B + A'·C + B·C" },
      run(v) {
        const { f, vars } = boolCompile(v.e);
        const n = vars.length;
        if (!n) throw new CalcError('Usa almeno una variabile (A, B, C…)');
        if (n > 6) throw new CalcError('Al massimo 6 variabili');
        const rows = [], ones = [], zeros = [];
        for (let i = 0; i < (1 << n); i++) {
          const env = {}; vars.forEach((x, k) => { env[x] = !!(i & (1 << (n - 1 - k))); });
          const y = f(env) ? 1 : 0;
          (y ? ones : zeros).push(i);
          rows.push({ cells: vars.map(x => env[x] ? 1 : 0).concat([y]), hl: !!y });
        }
        const sop = ones.map(m => termText((1 << n) - 1, m, vars)).join(' + ') || '0';
        const pos2 = zeros.map(m => '(' + vars.map((x, k) => x + ((m & (1 << (n - 1 - k))) ? OVER : '')).join(' + ') + ')').join('·') || '1';
        const mn = minimize(ones, n);
        const minText = typeof mn === 'string' ? mn : mn.map(t => termText(t.mask, t.bits, vars)).join(' + ');
        return {
          res: [{ l: 'Forma minima (somma di prodotti)', sym: 'Y', text: minText }, { l: 'Mintermini', sym: 'Y', text: 'Σm(' + ones.join(', ') + ')' }],
          table: { head: vars.concat(['Y']), rows: rows },
          steps: ['Forma canonica SOP: Y = ' + sop, 'Forma canonica POS: Y = ' + pos2, 'Forma minima (metodo di Quine–McCluskey, equivalente alla mappa di Karnaugh): Y = ' + minText],
        };
      },
    },

    /* ================= CONVERSIONI ================= */
    (function () {
      const Q = { lenSI: 'Lunghezza', areaSI: 'Superficie', volume: 'Volume', mass: 'Massa', time: 'Tempo', speed: 'Velocità', omega: 'Velocità di rotazione', force: 'Forza', torque: 'Momento / coppia', pressure: 'Pressione', stress: 'Tensione (MPa)', power: 'Potenza', energy: 'Energia', flow: 'Portata', tempK: 'Temperatura', density: 'Densità', angle: 'Angolo', inertia: 'Momento d’inerzia di superficie', modulus: 'Modulo di resistenza' };
      const keys = Object.keys(Q);
      return {
        id: 'conv-unita', topic: 'conversioni', title: 'Convertitore di unità di misura',
        formula: ['Fattori esatti: 1 bar = 10⁵ Pa ;  1 CV = 735,49875 W ;  1 atm = 101 325 Pa ;  1 kWh = 3,6 MJ ;  T(K) = T(°C) + 273,15'],
        keywords: 'conversione unità di misura equivalenze',
        inputs: [{ k: 'g', kind: 'select', label: 'Grandezza', options: Q }].concat(keys.map(k => ({ k: 'x_' + k, label: 'Valore', q: k, u: C.UNITS[k].list[0][0], show: v => v.g === k }))),
        example: { g: 'pressure', x_pressure: '6' },
        run(v) {
          const q = v.g, x = v['x_' + q];
          const rows = C.UNITS[q].list.map(([u]) => [u, fmt(C.fromBase(q, u, x), 8)]);
          return { table: { head: ['Unità', 'Valore'], rows: rows }, steps: ['Valore nell’unità di riferimento: ' + fq(x, q, 8)] };
        },
      };
    })(),
  ]);
  C.boolCompile = boolCompile; C.minimize = minimize;
})(typeof module !== 'undefined' && module.exports ? require('../core.js') : window.Core);
