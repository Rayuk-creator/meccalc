/* Meccanica applicata (unità SI) e Organi di macchine (N, mm, MPa). */
(function (C) {
  'use strict';
  const { fmt, fq, CalcError, verdict, formulaCalc } = C;
  const MA = 'Meccanica applicata', OM = 'Organi di macchine';
  const PI = Math.PI, RPM = 2 * PI / 60;
  const pos = (x, n) => { if (!(x > 0)) throw new CalcError(n + ' deve essere maggiore di zero'); };
  const G_IN = { k: 'g', label: 'Accelerazione di gravità g', q: 'accel', u: 'm/s²', def: '9.81', presets: ['9.81', '9.80665'] };
  const rpm = w => fmt(w / RPM) + ' giri/min';

  C.addTopics([
    { id: 'cinematica', label: 'Cinematica', area: MA },
    { id: 'dinamica', label: 'Dinamica, lavoro, energia', area: MA },
    { id: 'attrito', label: 'Attrito, piano inclinato, leve', area: MA },
    { id: 'inerzia', label: 'Momenti d’inerzia e volano', area: MA },
    { id: 'ingranaggi', label: 'Ruote dentate e rotismi', area: OM },
    { id: 'flessibili', label: 'Cinghie e catene', area: OM },
    { id: 'viti', label: 'Viti e bulloni', area: OM },
    { id: 'alberi', label: 'Linguette e cuscinetti', area: OM },
    { id: 'molle', label: 'Molle', area: OM },
  ]);

  // filettature metriche ISO a passo grosso (ISO 261 / UNI 4535)
  const METRIC = [[1, .25], [1.2, .25], [1.6, .35], [2, .4], [2.5, .45], [3, .5], [4, .7], [5, .8], [6, 1], [8, 1.25], [10, 1.5], [12, 1.75], [14, 2], [16, 2], [18, 2.5], [20, 2.5], [22, 2.5], [24, 3], [27, 3], [30, 3.5], [33, 3.5], [36, 4], [39, 4], [42, 4.5], [45, 4.5], [48, 5], [52, 5], [56, 5.5], [60, 5.5], [64, 6]];
  const mOpts = {}; METRIC.forEach(([d, p]) => { mOpts[String(d)] = 'M' + fmt(d) + ' × ' + fmt(p); });
  mOpts.fine = 'Altro passo (inserisco d e P)';
  function thread(v) {
    let d, P;
    if (v.M === 'fine') { d = v.d; P = v.P; pos(d, 'd'); pos(P, 'P'); }
    else { const r = METRIC.filter(x => String(x[0]) === v.M)[0]; d = r[0]; P = r[1]; }
    const d2 = d - 0.649519 * P, d3 = d - 1.226869 * P, d1 = d - 1.082532 * P;
    const As = PI / 4 * Math.pow((d2 + d3) / 2, 2);
    return { d, P, d2, d3, d1, As };
  }
  const BOLT = { '4.6': [400, 240], '4.8': [400, 320], '5.6': [500, 300], '5.8': [500, 400], '6.8': [600, 480], '8.8': [800, 640], '9.8': [900, 720], '10.9': [1000, 900], '12.9': [1200, 1080] };

  C.addCalcs([
    /* ================= CINEMATICA ================= */
    formulaCalc({
      id: 'cin-mru', topic: 'cinematica', title: 'Moto rettilineo uniforme',
      formula: ['s = v · t'], keywords: 'velocità spazio tempo',
      vars: [{ k: 's', sym: 's', label: 'Spazio', q: 'lenSI', u: 'm' }, { k: 'v', sym: 'v', label: 'Velocità', q: 'speed', u: 'm/s' }, { k: 't', sym: 't', label: 'Tempo', q: 'time', u: 's' }],
      solve: { s: v => v.v * v.t, v: v => v.s / v.t, t: v => v.s / v.v },
      expr: { s: 's = v · t', v: 'v = s / t', t: 't = s / v' },
      example: { trova: 'v', s: '100', t: '8' },
    }),
    {
      id: 'cin-mua', topic: 'cinematica', title: 'Moto uniformemente accelerato',
      formula: ['v = v₀ + a·t', 's = v₀·t + ½·a·t²', 'v² = v₀² + 2·a·s'],
      keywords: 'accelerazione velocità spazio',
      inputs: [
        { k: 'v0', label: 'Velocità iniziale v₀', q: 'speed', u: 'm/s', def: '0' },
        { k: 'a', label: 'Accelerazione a (negativa se decelera)', q: 'accel', u: 'm/s²' },
        { k: 't', label: 'Tempo t', q: 'time', u: 's' },
      ],
      example: { v0: '0', a: '2', t: '5' },
      run(v) {
        const vf = v.v0 + v.a * v.t, s = v.v0 * v.t + 0.5 * v.a * v.t * v.t;
        return {
          res: [{ l: 'Velocità finale', sym: 'v', val: vf, q: 'speed' }, { l: 'Spazio percorso', sym: 's', val: s, q: 'lenSI' }],
          steps: ['v = v₀ + a·t = ' + fmt(v.v0) + ' + ' + fmt(v.a) + '·' + fmt(v.t) + ' = ' + fq(vf, 'speed'), 's = v₀·t + ½·a·t² = ' + fq(s, 'lenSI')],
        };
      },
    },
    {
      id: 'cin-frenata', topic: 'cinematica', title: 'Accelerazione o frenata nota la distanza',
      formula: ['a = (v² − v₀²) / (2·s)', 't = (v − v₀) / a'],
      keywords: 'frenata arresto spazio di frenata decelerazione',
      inputs: [
        { k: 'v0', label: 'Velocità iniziale v₀', q: 'speed', u: 'km/h' },
        { k: 'v', label: 'Velocità finale v', q: 'speed', u: 'km/h', def: '0' },
        { k: 's', label: 'Spazio s', q: 'lenSI', u: 'm' },
      ],
      example: { v0: '50', v: '0', s: '20' },
      run(v) {
        pos(v.s, 's');
        const a = (v.v * v.v - v.v0 * v.v0) / (2 * v.s);
        if (a === 0) throw new CalcError('Velocità iniziale e finale uguali: moto uniforme');
        const t = (v.v - v.v0) / a;
        return {
          res: [{ l: 'Accelerazione', sym: 'a', val: a, q: 'accel' }, { l: 'Tempo', sym: 't', val: t, q: 'time' }],
          steps: ['a = (v² − v₀²)/(2·s) = (' + fmt(v.v) + '² − ' + fmt(v.v0) + '²)/(2·' + fmt(v.s) + ') = ' + fq(a, 'accel') + (a < 0 ? '  (decelerazione)' : ''), 't = (v − v₀)/a = ' + fq(t, 'time')],
        };
      },
    },
    {
      id: 'cin-circ', topic: 'cinematica', title: 'Moto circolare uniforme',
      formula: ['ω = 2·π·n/60', 'v = ω·r', 'ac = ω²·r = v²/r', 'Fc = m·ω²·r', 'T = 2·π/ω ;  f = 1/T'],
      keywords: 'velocità angolare periferica centrifuga giri',
      inputs: [
        { k: 'n', label: 'Velocità di rotazione n', q: 'omega', u: 'giri/min' },
        { k: 'r', label: 'Raggio r', q: 'lenSI', u: 'mm' },
        { k: 'm', label: 'Massa m (per la forza centrifuga)', q: 'mass', u: 'kg', optional: true },
      ],
      example: { n: '1500', r: '100', m: '2' },
      run(v) {
        pos(v.n, 'n'); pos(v.r, 'r');
        const w = v.n, vt = w * v.r, ac = w * w * v.r, T = 2 * PI / w;
        const res = [
          { l: 'Velocità angolare', sym: 'ω', val: w, q: 'omega' },
          { l: 'Velocità periferica', sym: 'v', val: vt, q: 'speed' },
          { l: 'Accelerazione centripeta', sym: 'ac', val: ac, q: 'accel' },
          { l: 'Periodo', sym: 'T', val: T, q: 'time' },
          { l: 'Frequenza', sym: 'f', val: 1 / T, q: 'freq' },
        ];
        const steps = ['ω = 2·π·n/60 = ' + fq(w, 'omega'), 'v = ω·r = ' + fmt(w) + ' · ' + fmt(v.r) + ' = ' + fq(vt, 'speed'), 'ac = ω²·r = ' + fq(ac, 'accel'), 'T = 2π/ω = ' + fq(T, 'time')];
        if (v.m > 0) { const F = v.m * ac; steps.push('Fc = m·ω²·r = ' + fmt(v.m) + ' · ' + fmt(ac) + ' = ' + fq(F, 'force')); res.push({ l: 'Forza centrifuga', sym: 'Fc', val: F, q: 'force' }); }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'cin-caduta', topic: 'cinematica', title: 'Caduta libera',
      formula: ['t = √(2·h/g)', 'v = √(2·g·h)'], keywords: 'gravità altezza',
      inputs: [{ k: 'h', label: 'Altezza h', q: 'lenSI', u: 'm' }, G_IN],
      example: { h: '10', g: '9.81' },
      run(v) {
        pos(v.h, 'h'); pos(v.g, 'g');
        const t = Math.sqrt(2 * v.h / v.g), vv = Math.sqrt(2 * v.g * v.h);
        return { res: [{ l: 'Tempo di caduta', sym: 't', val: t, q: 'time' }, { l: 'Velocità all’arrivo', sym: 'v', val: vv, q: 'speed' }], steps: ['t = √(2h/g) = ' + fq(t, 'time'), 'v = √(2gh) = ' + fq(vv, 'speed')] };
      },
    },

    /* ================= DINAMICA ================= */
    formulaCalc({
      id: 'din-newton', topic: 'dinamica', title: 'Secondo principio della dinamica',
      formula: ['F = m · a'], keywords: 'forza massa accelerazione newton',
      vars: [{ k: 'F', sym: 'F', label: 'Forza', q: 'force', u: 'N' }, { k: 'm', sym: 'm', label: 'Massa', q: 'mass', u: 'kg' }, { k: 'a', sym: 'a', label: 'Accelerazione', q: 'accel', u: 'm/s²' }],
      solve: { F: v => v.m * v.a, m: v => v.F / v.a, a: v => v.F / v.m },
      expr: { F: 'F = m · a', m: 'm = F / a', a: 'a = F / m' },
      example: { trova: 'F', m: '1200', a: '2.5' },
    }),
    {
      id: 'din-lavoro', topic: 'dinamica', title: 'Lavoro e potenza',
      formula: ['L = F · s · cos α', 'P = L / t'], keywords: 'lavoro potenza energia',
      inputs: [
        { k: 'F', label: 'Forza F', q: 'force', u: 'N' },
        { k: 's', label: 'Spostamento s', q: 'lenSI', u: 'm' },
        { k: 'al', label: 'Angolo tra forza e spostamento α', q: 'angle', u: '°', def: '0' },
        { k: 't', label: 'Tempo t (per la potenza)', q: 'time', u: 's', optional: true },
      ],
      example: { F: '500', s: '10', al: '0', t: '20' },
      run(v) {
        const L = v.F * v.s * Math.cos(v.al * PI / 180);
        const res = [{ l: 'Lavoro', sym: 'L', val: L, q: 'energy' }], steps = ['L = F·s·cos α = ' + fmt(v.F) + ' · ' + fmt(v.s) + ' · cos ' + fmt(v.al) + '° = ' + fq(L, 'energy')];
        if (v.t > 0) { res.push({ l: 'Potenza media', sym: 'P', val: L / v.t, q: 'power' }); steps.push('P = L/t = ' + fq(L / v.t, 'power')); }
        return { res: res, steps: steps };
      },
    },
    formulaCalc({
      id: 'din-potenza', topic: 'dinamica', title: 'Potenza, forza e velocità',
      formula: ['P = F · v'], keywords: 'potenza velocità',
      vars: [{ k: 'P', sym: 'P', label: 'Potenza', q: 'power', u: 'kW' }, { k: 'F', sym: 'F', label: 'Forza', q: 'force', u: 'N' }, { k: 'v', sym: 'v', label: 'Velocità', q: 'speed', u: 'm/s' }],
      solve: { P: v => v.F * v.v, F: v => v.P / v.v, v: v => v.P / v.F },
      expr: { P: 'P = F · v', F: 'F = P / v', v: 'v = P / F' },
      example: { trova: 'P', F: '2000', v: '1.5' },
    }),
    formulaCalc({
      id: 'din-coppia', topic: 'dinamica', title: 'Potenza, coppia e giri',
      formula: ['P = M · ω', 'M [N·m] = 9549,3 · P [kW] / n [giri/min]'], keywords: 'coppia momento motore giri potenza',
      vars: [{ k: 'P', sym: 'P', label: 'Potenza', q: 'power', u: 'kW' }, { k: 'M', sym: 'M', label: 'Coppia', q: 'torque', u: 'N·m' }, { k: 'n', sym: 'n', label: 'Velocità di rotazione', q: 'omega', u: 'giri/min' }],
      solve: { P: v => v.M * v.n, M: v => v.P / v.n, n: v => v.P / v.M },
      expr: { P: 'P = M · ω', M: 'M = P / ω', n: 'ω = P / M' },
      example: { trova: 'M', P: '15', n: '1460' },
    }),
    {
      id: 'din-energia', topic: 'dinamica', title: 'Energia cinetica e potenziale',
      formula: ['Ec = ½ · m · v²', 'Ep = m · g · h', 'Em = Ec + Ep'], keywords: 'energia meccanica conservazione',
      inputs: [{ k: 'm', label: 'Massa m', q: 'mass', u: 'kg' }, { k: 'v', label: 'Velocità v', q: 'speed', u: 'm/s', def: '0' }, { k: 'h', label: 'Altezza h', q: 'lenSI', u: 'm', def: '0' }, G_IN],
      example: { m: '10', v: '5', h: '2', g: '9.81' },
      run(v) {
        const Ec = 0.5 * v.m * v.v * v.v, Ep = v.m * v.g * v.h;
        return { res: [{ l: 'Energia cinetica', sym: 'Ec', val: Ec, q: 'energy' }, { l: 'Energia potenziale', sym: 'Ep', val: Ep, q: 'energy' }, { l: 'Energia meccanica', sym: 'Em', val: Ec + Ep, q: 'energy' }], steps: ['Ec = ½·m·v² = ' + fq(Ec, 'energy'), 'Ep = m·g·h = ' + fq(Ep, 'energy')] };
      },
    },
    {
      id: 'din-rendimento', topic: 'dinamica', title: 'Rendimento di una catena di trasmissione',
      formula: ['η = Pu / Pa', 'ηtot = η₁ · η₂ · η₃ · …', 'Pu = ηtot · Pa ;  Pperse = Pa − Pu'], keywords: 'rendimento perdite potenza utile',
      inputs: [
        { k: 'Pa', label: 'Potenza assorbita (in ingresso) Pa', q: 'power', u: 'kW' },
        { k: 'e1', label: 'Rendimento η₁', q: 'none', u: '' },
        { k: 'e2', label: 'Rendimento η₂', q: 'none', u: '', optional: true },
        { k: 'e3', label: 'Rendimento η₃', q: 'none', u: '', optional: true },
        { k: 'e4', label: 'Rendimento η₄', q: 'none', u: '', optional: true },
      ],
      example: { Pa: '10', e1: '0.98', e2: '0.97', e3: '0.95' },
      run(v) {
        const es = [v.e1, v.e2, v.e3, v.e4].filter(x => x !== undefined);
        es.forEach(e => { if (!(e > 0 && e <= 1)) throw new CalcError('Ogni rendimento deve essere compreso tra 0 e 1 (es. 0,95)'); });
        const et = es.reduce((a, b) => a * b, 1), Pu = et * v.Pa;
        return {
          res: [{ l: 'Rendimento totale', sym: 'ηtot', val: et, q: 'none' }, { l: 'Potenza utile', sym: 'Pu', val: Pu, q: 'power' }, { l: 'Potenza persa', sym: 'Pp', val: v.Pa - Pu, q: 'power' }],
          steps: ['ηtot = ' + es.map(e => fmt(e)).join(' · ') + ' = ' + fmt(et, 4) + ' (' + fmt(et * 100, 4) + ' %)', 'Pu = ηtot·Pa = ' + fq(Pu, 'power')],
        };
      },
    },

    /* ================= ATTRITO ================= */
    formulaCalc({
      id: 'att-radente', topic: 'attrito', title: 'Attrito radente',
      formula: ['Fa = μ · N'], keywords: 'coefficiente di attrito',
      vars: [{ k: 'F', sym: 'Fa', label: 'Forza d’attrito', q: 'force', u: 'N' }, { k: 'mu', sym: 'μ', label: 'Coefficiente d’attrito', q: 'none', u: '' }, { k: 'N', sym: 'N', label: 'Forza normale', q: 'force', u: 'N' }],
      solve: { F: v => v.mu * v.N, mu: v => v.F / v.N, N: v => v.F / v.mu },
      expr: { F: 'Fa = μ · N', mu: 'μ = Fa / N', N: 'N = Fa / μ' },
      example: { trova: 'F', mu: '0.15', N: '1000' },
    }),
    {
      id: 'att-piano', topic: 'attrito', title: 'Piano inclinato con attrito',
      formula: ['P = m·g ;  P∥ = P·sin α ;  P⊥ = P·cos α', 'Salita a velocità costante: F = P·(sin α + μ·cos α)', 'Discesa / trattenuta: F = P·(sin α − μ·cos α)', 'Angolo d’attrito φ = arctan μ ;  autobloccante se α ≤ φ'],
      keywords: 'rampa forza parallela',
      inputs: [{ k: 'm', label: 'Massa m', q: 'mass', u: 'kg' }, { k: 'al', label: 'Inclinazione α', q: 'angle', u: '°' }, { k: 'mu', label: 'Coefficiente d’attrito μ', q: 'none', u: '' }, G_IN],
      example: { m: '100', al: '20', mu: '0.2', g: '9.81' },
      run(v) {
        const r = v.al * PI / 180, P = v.m * v.g, Pp = P * Math.sin(r), Pn = P * Math.cos(r);
        const Fs = Pp + v.mu * Pn, Fd = Pp - v.mu * Pn, phi = Math.atan(v.mu) * 180 / PI;
        const self = v.al <= phi;
        return {
          res: [
            { l: 'Peso', sym: 'P', val: P, q: 'force' }, { l: 'Componente parallela', sym: 'P∥', val: Pp, q: 'force' }, { l: 'Componente normale', sym: 'P⊥', val: Pn, q: 'force' },
            { l: 'Forza per salire', sym: 'F↑', val: Fs, q: 'force' }, { l: 'Forza per trattenere in discesa', sym: 'F↓', val: Fd, q: 'force' },
            { l: 'Angolo d’attrito', sym: 'φ', text: fmt(phi) + '°' },
          ],
          steps: ['P = m·g = ' + fq(P, 'force'), 'P∥ = P·sin α = ' + fq(Pp, 'force') + ' ;  P⊥ = P·cos α = ' + fq(Pn, 'force'), 'F↑ = P∥ + μ·P⊥ = ' + fq(Fs, 'force'), 'F↓ = P∥ − μ·P⊥ = ' + fq(Fd, 'force') + (Fd <= 0 ? '  → il corpo resta fermo da solo' : ''), 'φ = arctan μ = ' + fmt(phi) + '°'],
          check: { ok: self, text: self ? 'Autobloccante: α ≤ φ, il corpo non scivola da solo' : 'Non autobloccante: α > φ, il corpo scivola se non trattenuto' },
        };
      },
    },
    formulaCalc({
      id: 'att-leva', topic: 'attrito', title: 'Leve (equilibrio dei momenti)',
      formula: ['F · a = R · b', 'a = braccio della forza motrice, b = braccio della resistenza'], keywords: 'leva vantaggio braccio',
      vars: [
        { k: 'F', sym: 'F', label: 'Forza motrice', q: 'force', u: 'N' }, { k: 'a', sym: 'a', label: 'Braccio della forza', q: 'lenSI', u: 'mm' },
        { k: 'R', sym: 'R', label: 'Resistenza', q: 'force', u: 'N' }, { k: 'b', sym: 'b', label: 'Braccio della resistenza', q: 'lenSI', u: 'mm' },
      ],
      solve: { F: v => v.R * v.b / v.a, a: v => v.R * v.b / v.F, R: v => v.F * v.a / v.b, b: v => v.F * v.a / v.R },
      expr: { F: 'F = R·b / a', a: 'a = R·b / F', R: 'R = F·a / b', b: 'b = F·a / R' },
      example: { trova: 'F', a: '600', R: '1200', b: '150' },
    }),

    /* ================= INERZIA ================= */
    {
      id: 'ine-massa', topic: 'inerzia', title: 'Momento d’inerzia di massa',
      formula: ['Disco pieno: I = ½·m·r²', 'Cilindro cavo: I = ½·m·(R² + r²)', 'Anello sottile: I = m·r²', 'Asta (asse nel centro): I = m·L²/12 ;  (asse all’estremo): m·L²/3', 'Sfera piena: I = 2/5·m·r²', 'Steiner: I = I_G + m·d²'],
      keywords: 'inerzia rotazione steiner',
      inputs: [
        { k: 'forma', kind: 'select', label: 'Forma', options: { disco: 'Disco o cilindro pieno', cavo: 'Cilindro cavo', anello: 'Anello sottile', asta_c: 'Asta sottile, asse nel centro', asta_e: 'Asta sottile, asse all’estremo', sfera: 'Sfera piena' } },
        { k: 'm', label: 'Massa m', q: 'mass', u: 'kg' },
        { k: 'r', label: 'Raggio r (interno per il cilindro cavo)', q: 'lenSI', u: 'mm', show: v => v.forma !== 'asta_c' && v.forma !== 'asta_e' },
        { k: 'R', label: 'Raggio esterno R', q: 'lenSI', u: 'mm', show: v => v.forma === 'cavo' },
        { k: 'L', label: 'Lunghezza L', q: 'lenSI', u: 'mm', show: v => v.forma === 'asta_c' || v.forma === 'asta_e' },
        { k: 'd', label: 'Distanza dall’asse baricentrico d (Steiner)', q: 'lenSI', u: 'mm', optional: true },
        { k: 'n', label: 'Velocità di rotazione (per l’energia)', q: 'omega', u: 'giri/min', optional: true },
      ],
      example: { forma: 'disco', m: '20', r: '150', n: '1500' },
      run(v) {
        let I, f;
        switch (v.forma) {
          case 'disco': I = 0.5 * v.m * v.r * v.r; f = '½·m·r²'; break;
          case 'cavo': I = 0.5 * v.m * (v.R * v.R + v.r * v.r); f = '½·m·(R² + r²)'; break;
          case 'anello': I = v.m * v.r * v.r; f = 'm·r²'; break;
          case 'asta_c': I = v.m * v.L * v.L / 12; f = 'm·L²/12'; break;
          case 'asta_e': I = v.m * v.L * v.L / 3; f = 'm·L²/3'; break;
          case 'sfera': I = 0.4 * v.m * v.r * v.r; f = '2/5·m·r²'; break;
        }
        const steps = ['I = ' + f + ' = ' + fq(I, 'massInertia')];
        const res = [{ l: 'Momento d’inerzia', sym: 'I', val: I, q: 'massInertia' }];
        if (v.d > 0) { I = I + v.m * v.d * v.d; steps.push('Steiner: I = I_G + m·d² = ' + fq(I, 'massInertia')); res.push({ l: 'Rispetto all’asse spostato', sym: 'I', val: I, q: 'massInertia' }); }
        if (v.n > 0) { const E = 0.5 * I * v.n * v.n; steps.push('Ec = ½·I·ω² = ' + fq(E, 'energy')); res.push({ l: 'Energia cinetica di rotazione', sym: 'Ec', val: E, q: 'energy' }); }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'ine-volano', topic: 'inerzia', title: 'Volano',
      formula: ['I = ΔE / (δ · ωm²)', 'δ = (ωmax − ωmin)/ωm  grado di irregolarità', 'Corona: m ≈ I / Rm²'],
      keywords: 'volano irregolarità energia',
      inputs: [
        { k: 'dE', label: 'Energia eccedente ΔE', q: 'energy', u: 'J' },
        { k: 'n', label: 'Velocità media n', q: 'omega', u: 'giri/min' },
        { k: 'd', label: 'Grado di irregolarità δ', q: 'none', u: '', hint: 'Es. 1/20 per pompe, 1/100–1/300 per generatori: puoi scrivere 1/50' },
        { k: 'R', label: 'Raggio medio della corona Rm', q: 'lenSI', u: 'mm', optional: true },
      ],
      example: { dE: '2000', n: '600', d: '1/50', R: '400' },
      run(v) {
        pos(v.n, 'n'); pos(v.d, 'δ');
        const I = v.dE / (v.d * v.n * v.n);
        const res = [{ l: 'Momento d’inerzia necessario', sym: 'I', val: I, q: 'massInertia' }];
        const steps = ['ωm = ' + fq(v.n, 'omega'), 'I = ΔE/(δ·ωm²) = ' + fmt(v.dE) + ' / (' + fmt(v.d) + ' · ' + fmt(v.n) + '²) = ' + fq(I, 'massInertia')];
        if (v.R > 0) { const m = I / (v.R * v.R); steps.push('m ≈ I/Rm² = ' + fq(m, 'mass') + ' (massa concentrata nella corona)'); res.push({ l: 'Massa della corona', sym: 'm', val: m, q: 'mass' }); }
        return { res: res, steps: steps };
      },
    },

    /* ================= INGRANAGGI ================= */
    {
      id: 'ing-ruota', topic: 'ingranaggi', title: 'Ruota dentata cilindrica a denti diritti',
      formula: ['d = m·z ;  p = π·m', 'da = m·(z + 2) ;  df = m·(z − 2,5)', 'ha = m ;  hf = 1,25·m ;  h = 2,25·m', 'db = d·cos α'],
      keywords: 'ingranaggio modulo dentatura primitivo testa piede UNI 6587',
      note: 'Proporzionamento normale UNI (ISO 53): α = 20°, ha = m, hf = 1,25·m. Moduli unificati, serie I: 1 – 1,25 – 1,5 – 2 – 2,5 – 3 – 4 – 5 – 6 – 8 – 10 – 12 – 16 – 20 – 25 – 32 – 40 – 50.',
      inputs: [
        { k: 'm', label: 'Modulo m', q: 'length', u: 'mm' },
        { k: 'z', label: 'Numero di denti z', q: 'none', u: '' },
        { k: 'a', label: 'Angolo di pressione α', q: 'angle', u: '°', def: '20' },
      ],
      example: { m: '3', z: '24', a: '20' },
      run(v) {
        pos(v.m, 'm'); if (!(v.z >= 6) || Math.floor(v.z) !== v.z) throw new CalcError('z deve essere un intero (almeno 6)');
        const d = v.m * v.z, da = v.m * (v.z + 2), df = v.m * (v.z - 2.5), db = d * Math.cos(v.a * PI / 180), p = PI * v.m;
        const steps = ['d = m·z = ' + fmt(v.m) + '·' + fmt(v.z) + ' = ' + fq(d, 'length'), 'da = m·(z+2) = ' + fq(da, 'length'), 'df = m·(z−2,5) = ' + fq(df, 'length'), 'db = d·cos α = ' + fq(db, 'length'), 'p = π·m = ' + fq(p, 'length')];
        const zmin = 2 / Math.pow(Math.sin(v.a * PI / 180), 2);
        if (v.z < zmin) steps.push('Attenzione: z < z_min = 2/sin²α ≈ ' + fmt(zmin, 3) + ' → interferenza (sottotaglio) senza correzione');
        return {
          res: [
            { l: 'Diametro primitivo', sym: 'd', val: d, q: 'length' }, { l: 'Diametro di testa', sym: 'da', val: da, q: 'length' }, { l: 'Diametro di piede', sym: 'df', val: df, q: 'length' },
            { l: 'Diametro di base', sym: 'db', val: db, q: 'length' }, { l: 'Passo', sym: 'p', val: p, q: 'length' }, { l: 'Spessore del dente (sul primitivo)', sym: 's', val: p / 2, q: 'length' },
            { l: 'Addendum', sym: 'ha', val: v.m, q: 'length' }, { l: 'Dedendum', sym: 'hf', val: 1.25 * v.m, q: 'length' }, { l: 'Altezza del dente', sym: 'h', val: 2.25 * v.m, q: 'length' },
          ],
          steps: steps,
        };
      },
    },
    {
      id: 'ing-coppia', topic: 'ingranaggi', title: 'Coppia di ruote dentate',
      formula: ['i = z₂/z₁ = n₁/n₂ = d₂/d₁', 'a = m·(z₁ + z₂)/2', 'Ft = 2·Mt₁/d₁ ;  Fr = Ft·tan α', 'Mt₂ = Mt₁·i·η'],
      keywords: 'ingranaggio rapporto di trasmissione interasse forza tangenziale',
      inputs: [
        { k: 'm', label: 'Modulo m', q: 'length', u: 'mm' },
        { k: 'z1', label: 'Denti del pignone (motore) z₁', q: 'none', u: '' },
        { k: 'z2', label: 'Denti della ruota (condotta) z₂', q: 'none', u: '' },
        { k: 'n1', label: 'Giri del pignone n₁', q: 'omega', u: 'giri/min', optional: true },
        { k: 'P', label: 'Potenza trasmessa P', q: 'power', u: 'kW', optional: true },
        { k: 'eta', label: 'Rendimento η', q: 'none', u: '', optional: true, def: '0.98' },
        { k: 'a', label: 'Angolo di pressione α', q: 'angle', u: '°', def: '20' },
      ],
      example: { m: '3', z1: '20', z2: '60', n1: '1450', P: '5.5', eta: '0.98', a: '20' },
      run(v) {
        pos(v.m, 'm'); pos(v.z1, 'z₁'); pos(v.z2, 'z₂');
        const i = v.z2 / v.z1, d1 = v.m * v.z1, d2 = v.m * v.z2, a = v.m * (v.z1 + v.z2) / 2;
        const res = [{ l: 'Rapporto di trasmissione', sym: 'i', val: i, q: 'none' }, { l: 'Interasse', sym: 'a', val: a, q: 'length' }, { l: 'Diametro primitivo pignone', sym: 'd₁', val: d1, q: 'length' }, { l: 'Diametro primitivo ruota', sym: 'd₂', val: d2, q: 'length' }];
        const steps = ['i = z₂/z₁ = ' + fmt(v.z2) + '/' + fmt(v.z1) + ' = ' + fmt(i, 4), 'd₁ = m·z₁ = ' + fq(d1, 'length') + ' ;  d₂ = m·z₂ = ' + fq(d2, 'length'), 'a = m·(z₁+z₂)/2 = ' + fq(a, 'length')];
        if (v.n1 > 0) {
          const n2 = v.n1 / i, vt = v.n1 * d1 / 2 / 1000;
          res.push({ l: 'Velocità della ruota', sym: 'n₂', val: n2, q: 'omega' }, { l: 'Velocità periferica', sym: 'v', val: vt, q: 'speed' });
          steps.push('n₂ = n₁/i = ' + rpm(n2), 'v = ω₁·d₁/2 = ' + fq(vt, 'speed'));
          if (v.P > 0) {
            const eta = v.eta > 0 ? v.eta : 1;
            const M1 = v.P / v.n1, M2 = M1 * i * eta, Ft = 2 * M1 * 1000 / d1, Fr = Ft * Math.tan(v.a * PI / 180);
            res.push({ l: 'Coppia sul pignone', sym: 'Mt₁', val: M1, q: 'torque' }, { l: 'Coppia sulla ruota', sym: 'Mt₂', val: M2, q: 'torque' }, { l: 'Forza tangenziale', sym: 'Ft', val: Ft, q: 'force' }, { l: 'Forza radiale', sym: 'Fr', val: Fr, q: 'force' });
            steps.push('Mt₁ = P/ω₁ = ' + fq(M1, 'torque'), 'Mt₂ = Mt₁·i·η = ' + fq(M2, 'torque'), 'Ft = 2·Mt₁/d₁ = 2·' + fmt(M1 * 1000) + ' N·mm / ' + fmt(d1) + ' mm = ' + fq(Ft, 'force'), 'Fr = Ft·tan α = ' + fq(Fr, 'force'));
          }
        }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'ing-rotismo', topic: 'ingranaggi', title: 'Rotismo ordinario (più coppie in serie)',
      formula: ['i = (z₂·z₄·z₆…) / (z₁·z₃·z₅…)', 'n_uscita = n_ingresso / i'],
      keywords: 'riduttore treno di ingranaggi rapporto totale',
      inputs: [
        { k: 'zm', kind: 'text', label: 'Denti delle ruote motrici (separati da spazio)', placeholder: '20 18' },
        { k: 'zc', kind: 'text', label: 'Denti delle ruote condotte (separati da spazio)', placeholder: '60 54' },
        { k: 'n', label: 'Giri in ingresso n', q: 'omega', u: 'giri/min', optional: true },
      ],
      example: { zm: '20 18', zc: '60 54', n: '1450' },
      run(v) {
        const parse = t => t.split(/[\s;]+/).filter(Boolean).map(x => { const n = Number(x.replace(',', '.')); if (!(n > 0)) throw new CalcError('Valore non valido: ' + x); return n; });
        const a = parse(v.zm), b = parse(v.zc);
        if (a.length !== b.length) throw new CalcError('Servono tante ruote motrici quante condotte');
        const i = b.reduce((p, x) => p * x, 1) / a.reduce((p, x) => p * x, 1);
        const res = [{ l: 'Rapporto totale', sym: 'i', val: i, q: 'none' }];
        const steps = ['i = (' + b.join('·') + ') / (' + a.join('·') + ') = ' + fmt(i, 6)];
        if (v.n > 0) { res.push({ l: 'Giri in uscita', sym: 'n_u', val: v.n / i, q: 'omega' }); steps.push('n_u = n/i = ' + rpm(v.n / i)); }
        return { res: res, steps: steps };
      },
    },

    /* ================= CINGHIE E CATENE ================= */
    {
      id: 'tra-cinghia', topic: 'flessibili', title: 'Trasmissione a cinghia',
      formula: ['i = d₂/d₁', 'L = 2·a + π·(d₁ + d₂)/2 + (d₂ − d₁)²/(4·a)', 'α₁ = 180° − 2·arcsin((d₂ − d₁)/(2·a))', 'T₁ − T₂ = Ft = 2·Mt/d₁ ;  T₁/T₂ = e^(μ·α₁)'],
      keywords: 'cinghia puleggia lunghezza angolo di avvolgimento tiri Eulero',
      note: 'Per cinghie trapezoidali usa il coefficiente d’attrito apparente μ′ = μ/sin(β/2). Lunghezza: scegli poi la cinghia unificata più vicina.',
      inputs: [
        { k: 'd1', label: 'Diametro puleggia motrice d₁', q: 'length', u: 'mm' },
        { k: 'd2', label: 'Diametro puleggia condotta d₂', q: 'length', u: 'mm' },
        { k: 'a', label: 'Interasse a', q: 'length', u: 'mm' },
        { k: 'n1', label: 'Giri motrice n₁', q: 'omega', u: 'giri/min', optional: true },
        { k: 'P', label: 'Potenza P', q: 'power', u: 'kW', optional: true },
        { k: 'mu', label: 'Coefficiente d’attrito μ', q: 'none', u: '', optional: true },
      ],
      example: { d1: '100', d2: '250', a: '500', n1: '1450', P: '3', mu: '0.5' },
      run(v) {
        pos(v.d1, 'd₁'); pos(v.d2, 'd₂'); pos(v.a, 'a');
        const i = v.d2 / v.d1, dd = v.d2 - v.d1;
        if (Math.abs(dd) >= 2 * v.a) throw new CalcError('Interasse troppo piccolo per queste pulegge');
        const L = 2 * v.a + PI * (v.d1 + v.d2) / 2 + dd * dd / (4 * v.a);
        const al = PI - 2 * Math.asin(dd / (2 * v.a));
        const res = [{ l: 'Rapporto di trasmissione', sym: 'i', val: i, q: 'none' }, { l: 'Lunghezza primitiva', sym: 'L', val: L, q: 'length' }, { l: 'Angolo di avvolgimento sulla minore', sym: 'α₁', text: fmt(Math.min(al, 2 * PI - al) * 180 / PI) + '°' }];
        const steps = ['i = d₂/d₁ = ' + fmt(i, 4), 'L = 2a + π(d₁+d₂)/2 + (d₂−d₁)²/(4a) = ' + fq(L, 'length'), 'α₁ = 180° − 2·arcsin((d₂−d₁)/(2a)) = ' + fmt(al * 180 / PI) + '°'];
        const amin = Math.min(al, 2 * PI - al);
        if (v.n1 > 0) {
          const vt = v.n1 * v.d1 / 2 / 1000;
          res.push({ l: 'Velocità della cinghia', sym: 'v', val: vt, q: 'speed' }, { l: 'Giri condotta', sym: 'n₂', val: v.n1 / i, q: 'omega' });
          steps.push('v = ω₁·d₁/2 = ' + fq(vt, 'speed'), 'n₂ = n₁/i = ' + rpm(v.n1 / i));
          if (v.P > 0) {
            const Ft = v.P / vt; const M1 = v.P / v.n1;
            res.push({ l: 'Forza tangenziale (tiro utile)', sym: 'Ft', val: Ft, q: 'force' }, { l: 'Coppia motrice', sym: 'Mt₁', val: M1, q: 'torque' });
            steps.push('Ft = P/v = ' + fq(Ft, 'force'));
            if (v.mu > 0) {
              const e = Math.exp(v.mu * amin), T2 = Ft / (e - 1), T1 = T2 * e;
              res.push({ l: 'Tiro sul ramo teso', sym: 'T₁', val: T1, q: 'force' }, { l: 'Tiro sul ramo lento', sym: 'T₂', val: T2, q: 'force' });
              steps.push('e^(μ·α₁) = e^(' + fmt(v.mu) + '·' + fmt(amin, 4) + ' rad) = ' + fmt(e, 4), 'T₂ = Ft/(e^(μα) − 1) = ' + fq(T2, 'force') + ' ;  T₁ = T₂·e^(μα) = ' + fq(T1, 'force'), 'Carico sull’albero ≈ T₁ + T₂ = ' + fq(T1 + T2, 'force'));
            }
          }
        }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'tra-catena', topic: 'flessibili', title: 'Trasmissione a catena',
      formula: ['i = z₂/z₁', 'dp = p / sin(180°/z)', 'v = z₁·p·n₁/60 000  (p in mm, n in giri/min)'],
      keywords: 'catena rocchetto pignone passo',
      inputs: [
        { k: 'p', label: 'Passo della catena p', q: 'length', u: 'mm', hint: 'Es. 12,7 mm (1/2″), 15,875 mm (5/8″), 19,05 mm (3/4″)' },
        { k: 'z1', label: 'Denti del pignone z₁', q: 'none', u: '' },
        { k: 'z2', label: 'Denti della corona z₂', q: 'none', u: '' },
        { k: 'n1', label: 'Giri del pignone n₁', q: 'omega', u: 'giri/min', optional: true },
      ],
      example: { p: '15.875', z1: '19', z2: '57', n1: '300' },
      run(v) {
        pos(v.p, 'p'); pos(v.z1, 'z₁'); pos(v.z2, 'z₂');
        const dp = z => v.p / Math.sin(PI / z);
        const res = [{ l: 'Rapporto', sym: 'i', val: v.z2 / v.z1, q: 'none' }, { l: 'Diametro primitivo pignone', sym: 'dp₁', val: dp(v.z1), q: 'length' }, { l: 'Diametro primitivo corona', sym: 'dp₂', val: dp(v.z2), q: 'length' }];
        const steps = ['dp = p/sin(180°/z): dp₁ = ' + fq(dp(v.z1), 'length') + ' ;  dp₂ = ' + fq(dp(v.z2), 'length')];
        if (v.n1 > 0) { const vm = v.z1 * v.p * (v.n1 / RPM) / 60000; res.push({ l: 'Velocità media della catena', sym: 'v', val: vm, q: 'speed' }, { l: 'Giri corona', sym: 'n₂', val: v.n1 * v.z1 / v.z2, q: 'omega' }); steps.push('v = z₁·p·n₁/60 000 = ' + fq(vm, 'speed')); }
        return { res: res, steps: steps };
      },
    },

    /* ================= VITI ================= */
    {
      id: 'vit-metrica', topic: 'viti', title: 'Filettatura metrica ISO – dimensioni',
      formula: ['d₂ = d − 0,6495·P (diametro medio)', 'd₃ = d − 1,2269·P (nocciolo vite)', 'D₁ = d − 1,0825·P (nocciolo madrevite)', 'As = π/4·((d₂ + d₃)/2)²  (sezione resistente)', 'Foro per maschiatura ≈ d − P'],
      keywords: 'filetto passo nocciolo sezione resistente maschio vite',
      inputs: [
        { k: 'M', kind: 'select', label: 'Filettatura (passo grosso)', options: mOpts },
        { k: 'd', label: 'Diametro nominale d', q: 'length', u: 'mm', show: v => v.M === 'fine' },
        { k: 'P', label: 'Passo P', q: 'length', u: 'mm', show: v => v.M === 'fine' },
      ],
      example: { M: '10' },
      run(v) {
        const t = thread(v);
        return {
          res: [
            { l: 'Diametro nominale', sym: 'd', val: t.d, q: 'length' }, { l: 'Passo', sym: 'P', val: t.P, q: 'length' },
            { l: 'Diametro medio', sym: 'd₂', val: t.d2, q: 'length' }, { l: 'Nocciolo della vite', sym: 'd₃', val: t.d3, q: 'length' },
            { l: 'Nocciolo della madrevite', sym: 'D₁', val: t.d1, q: 'length' }, { l: 'Sezione resistente', sym: 'As', val: t.As, q: 'area' },
            { l: 'Foro per maschiatura', sym: 'd_foro', val: t.d - t.P, q: 'length' },
          ],
          steps: ['d₂ = ' + fmt(t.d) + ' − 0,6495·' + fmt(t.P) + ' = ' + fq(t.d2, 'length'), 'd₃ = ' + fmt(t.d) + ' − 1,2269·' + fmt(t.P) + ' = ' + fq(t.d3, 'length'), 'As = π/4·((d₂+d₃)/2)² = ' + fq(t.As, 'area')],
        };
      },
    },
    {
      id: 'vit-bullone', topic: 'viti', title: 'Bullone a trazione – verifica',
      formula: ['σ = F / As', 'σamm = Re / ν', 'Classe a.b: Rm = 100·a ;  Re = 10·a·b (MPa)'],
      keywords: 'bullone vite trazione classe 8.8 sezione resistente',
      inputs: [
        { k: 'M', kind: 'select', label: 'Filettatura', options: mOpts },
        { k: 'd', label: 'Diametro nominale d', q: 'length', u: 'mm', show: v => v.M === 'fine' },
        { k: 'P', label: 'Passo P', q: 'length', u: 'mm', show: v => v.M === 'fine' },
        { k: 'cl', kind: 'select', label: 'Classe di resistenza', options: (() => { const o = {}; Object.keys(BOLT).forEach(k => { o[k] = k + ' (Rm ' + BOLT[k][0] + ', Re ' + BOLT[k][1] + ' MPa)'; }); return o; })() },
        { k: 'F', label: 'Forza assiale sul bullone F', q: 'force', u: 'N' },
        { k: 'nu', label: 'Coefficiente di sicurezza ν su Re', q: 'none', u: '', def: '2' },
      ],
      example: { M: '12', cl: '8.8', F: '20000', nu: '2' },
      run(v) {
        const t = thread(v), [Rm, Re] = BOLT[v.cl];
        pos(v.nu, 'ν');
        const s = v.F / t.As, amm = Re / v.nu;
        return {
          res: [{ l: 'Sezione resistente', sym: 'As', val: t.As, q: 'area' }, { l: 'Tensione nel bullone', sym: 'σ', val: s, q: 'stress' }, { l: 'Tensione ammissibile', sym: 'σamm', val: amm, q: 'stress' }, { l: 'Forza massima ammissibile', sym: 'F_amm', val: amm * t.As, q: 'force' }],
          steps: ['As = ' + fq(t.As, 'area'), 'σ = F/As = ' + fq(v.F, 'force') + ' / ' + fq(t.As, 'area') + ' = ' + fq(s, 'stress'), 'Classe ' + v.cl + ': Rm = ' + Rm + ' MPa, Re = ' + Re + ' MPa → σamm = Re/ν = ' + fq(amm, 'stress')],
          check: verdict(s, amm, 'σ', 'σamm'),
        };
      },
    },
    {
      id: 'vit-coppia', topic: 'viti', title: 'Coppia sul filetto e rendimento della vite',
      formula: ['α = arctan(P / (π·d₂))  angolo dell’elica', 'φ′ = arctan(μ / cos 30°)  attrito apparente (filetto a 60°)', 'Mt = F·(d₂/2)·tan(α + φ′)', 'η = tan α / tan(α + φ′) ;  autobloccante se α ≤ φ′'],
      keywords: 'serraggio vite di manovra madrevite rendimento',
      note: 'È la coppia per vincere l’attrito sul filetto. Per il serraggio di un bullone va aggiunto l’attrito sotto la testa o il dado.',
      inputs: [
        { k: 'M', kind: 'select', label: 'Filettatura', options: mOpts },
        { k: 'd', label: 'Diametro nominale d', q: 'length', u: 'mm', show: v => v.M === 'fine' },
        { k: 'P', label: 'Passo P', q: 'length', u: 'mm', show: v => v.M === 'fine' },
        { k: 'F', label: 'Forza assiale F', q: 'force', u: 'N' },
        { k: 'mu', label: 'Coefficiente d’attrito nel filetto μ', q: 'none', u: '', def: '0.15' },
      ],
      example: { M: '12', F: '20000', mu: '0.15' },
      run(v) {
        const t = thread(v);
        const al = Math.atan(t.P / (PI * t.d2)), ph = Math.atan(v.mu / Math.cos(PI / 6));
        const Mt = v.F * t.d2 / 2 * Math.tan(al + ph), eta = Math.tan(al) / Math.tan(al + ph);
        return {
          res: [{ l: 'Coppia sul filetto', sym: 'Mt', val: Mt, q: 'moment' }, { l: 'Rendimento', sym: 'η', val: eta, q: 'none' }, { l: 'Angolo dell’elica', sym: 'α', text: fmt(al * 180 / PI) + '°' }, { l: 'Angolo d’attrito apparente', sym: 'φ′', text: fmt(ph * 180 / PI) + '°' }],
          steps: ['α = arctan(P/(π·d₂)) = arctan(' + fmt(t.P) + '/(π·' + fmt(t.d2) + ')) = ' + fmt(al * 180 / PI) + '°', 'φ′ = arctan(μ/cos 30°) = ' + fmt(ph * 180 / PI) + '°', 'Mt = F·d₂/2·tan(α+φ′) = ' + fq(Mt, 'moment'), 'η = tan α / tan(α+φ′) = ' + fmt(eta, 4)],
          check: { ok: al <= ph, text: al <= ph ? 'Vite autobloccante (α ≤ φ′)' : 'Vite NON autobloccante (α > φ′)' },
        };
      },
    },

    /* ================= LINGUETTE E CUSCINETTI ================= */
    {
      id: 'alb-linguetta', topic: 'alberi', title: 'Linguetta – verifica',
      formula: ['F = 2·Mt / d', 'Taglio: τ = F / (b·l)', 'Pressione sul fianco: p = F / (t·l)  con t ≈ h/2'],
      keywords: 'linguetta chiavetta mozzo albero UNI 6604',
      note: 'b e h dalla tabella UNI 6604 in base al diametro dell’albero; l = lunghezza utile (senza le estremità arrotondate).',
      inputs: [
        { k: 'Mt', label: 'Momento torcente Mt', q: 'moment', u: 'N·m' },
        { k: 'd', label: 'Diametro dell’albero d', q: 'length', u: 'mm' },
        { k: 'b', label: 'Larghezza linguetta b', q: 'length', u: 'mm' },
        { k: 'h', label: 'Altezza linguetta h', q: 'length', u: 'mm' },
        { k: 'l', label: 'Lunghezza utile l', q: 'length', u: 'mm' },
        { k: 't', label: 'Altezza di contatto nel mozzo t (se vuoto: h/2)', q: 'length', u: 'mm', optional: true },
        { k: 'tamm', label: 'τamm', q: 'stress', u: 'MPa', optional: true },
        { k: 'pamm', label: 'p amm', q: 'stress', u: 'MPa', optional: true },
      ],
      example: { Mt: '300', d: '40', b: '12', h: '8', l: '50', tamm: '60', pamm: '100' },
      run(v) {
        ['d', 'b', 'h', 'l'].forEach(k => pos(v[k], k));
        const F = 2 * Math.abs(v.Mt) / v.d, tau = F / (v.b * v.l), t = v.t > 0 ? v.t : v.h / 2, p = F / (t * v.l);
        const c1 = verdict(tau, v.tamm, 'τ', 'τamm'), c2 = verdict(p, v.pamm, 'p', 'p amm');
        let check = c1 || c2;
        if (c1 && c2) check = { ok: c1.ok && c2.ok, text: c1.text + '\n' + c2.text };
        return {
          res: [{ l: 'Forza sulla linguetta', sym: 'F', val: F, q: 'force' }, { l: 'Tensione di taglio', sym: 'τ', val: tau, q: 'stress' }, { l: 'Pressione sul fianco', sym: 'p', val: p, q: 'stress' }],
          steps: ['F = 2·Mt/d = 2·' + fmt(Math.abs(v.Mt)) + '/' + fmt(v.d) + ' = ' + fq(F, 'force'), 'τ = F/(b·l) = ' + fq(tau, 'stress'), 't = ' + fq(t, 'length') + ' ;  p = F/(t·l) = ' + fq(p, 'stress')],
          check: check,
        };
      },
    },
    {
      id: 'alb-cuscinetto', topic: 'alberi', title: 'Cuscinetto volvente – durata',
      formula: ['P = X·Fr + Y·Fa  (carico dinamico equivalente)', 'L₁₀ = (C/P)^p  milioni di giri ;  p = 3 sfere, 10/3 rulli', 'L₁₀h = L₁₀·10⁶ / (60·n)'],
      keywords: 'cuscinetto durata carico dinamico ISO 281 sfere rulli',
      note: 'ISO 281. X e Y dal catalogo del cuscinetto (carico solo radiale: X = 1, Y = 0).',
      inputs: [
        { k: 'C', label: 'Coefficiente di carico dinamico C', q: 'force', u: 'kN' },
        { k: 'Fr', label: 'Carico radiale Fr', q: 'force', u: 'N' },
        { k: 'Fa', label: 'Carico assiale Fa', q: 'force', u: 'N', def: '0' },
        { k: 'X', label: 'Coefficiente X', q: 'none', u: '', def: '1' },
        { k: 'Y', label: 'Coefficiente Y', q: 'none', u: '', def: '0' },
        { k: 'tipo', kind: 'select', label: 'Tipo', options: { '3': 'A sfere (p = 3)', '3.3333333333333335': 'A rulli (p = 10/3)' } },
        { k: 'n', label: 'Velocità n', q: 'omega', u: 'giri/min' },
      ],
      example: { C: '30.7', Fr: '3000', Fa: '0', X: '1', Y: '0', tipo: '3', n: '1500' },
      run(v) {
        pos(v.C, 'C'); pos(v.n, 'n');
        const P = v.X * v.Fr + v.Y * v.Fa; pos(P, 'P');
        const p = Number(v.tipo), L = Math.pow(v.C / P, p), Lh = L * 1e6 / (60 * v.n / RPM);
        return {
          res: [{ l: 'Carico equivalente', sym: 'P', val: P, q: 'force' }, { l: 'Durata in milioni di giri', sym: 'L₁₀', val: L, q: 'none' }, { l: 'Durata in ore', sym: 'L₁₀h', text: fmt(Lh) + ' h' }],
          steps: ['P = X·Fr + Y·Fa = ' + fq(P, 'force'), 'L₁₀ = (C/P)^p = (' + fmt(v.C) + '/' + fmt(P) + ')^' + fmt(p, 4) + ' = ' + fmt(L) + ' milioni di giri', 'L₁₀h = L₁₀·10⁶/(60·n) = ' + fmt(Lh) + ' h  (n = ' + rpm(v.n) + ')'],
        };
      },
    },
    {
      id: 'alb-cuscinetto-c', topic: 'alberi', title: 'Cuscinetto volvente – carico dinamico richiesto',
      formula: ['L₁₀ = 60·n·L₁₀h / 10⁶', 'C = P · L₁₀^(1/p)'],
      keywords: 'cuscinetto scelta catalogo',
      inputs: [
        { k: 'P', label: 'Carico dinamico equivalente P', q: 'force', u: 'N' },
        { k: 'Lh', label: 'Durata richiesta L₁₀h (ore)', q: 'none', u: '', hint: 'Es. 20 000 h per macchine usate 8 h al giorno' },
        { k: 'n', label: 'Velocità n', q: 'omega', u: 'giri/min' },
        { k: 'tipo', kind: 'select', label: 'Tipo', options: { '3': 'A sfere (p = 3)', '3.3333333333333335': 'A rulli (p = 10/3)' } },
      ],
      example: { P: '3000', Lh: '20000', n: '1500', tipo: '3' },
      run(v) {
        pos(v.P, 'P'); pos(v.Lh, 'L₁₀h'); pos(v.n, 'n');
        const p = Number(v.tipo), L = 60 * (v.n / RPM) * v.Lh / 1e6, Cr = v.P * Math.pow(L, 1 / p);
        return { res: [{ l: 'Durata in milioni di giri', sym: 'L₁₀', val: L, q: 'none' }, { l: 'Coefficiente di carico dinamico minimo', sym: 'C', val: Cr, q: 'force' }], steps: ['L₁₀ = 60·n·L₁₀h/10⁶ = ' + fmt(L), 'C = P·L₁₀^(1/p) = ' + fq(Cr, 'force') + ' → scegli a catalogo un cuscinetto con C maggiore'] };
      },
    },

    /* ================= MOLLE ================= */
    {
      id: 'mol-elica', topic: 'molle', title: 'Molla elicoidale cilindrica (compressione/trazione)',
      formula: ['c = D/d (indice della molla)', 'τ = k · 8·F·D / (π·d³)', 'f = 8·F·D³·n / (G·d⁴)  (freccia)', 'R = F/f = G·d⁴ / (8·D³·n)  (rigidezza)', 'Wahl: k = (4c − 1)/(4c − 4) + 0,615/c ;  Bergsträsser (EN 13906-1): k = (c + 0,5)/(c − 0,75)'],
      keywords: 'molla rigidezza freccia spire filo',
      inputs: [
        { k: 'F', label: 'Forza F', q: 'force', u: 'N' },
        { k: 'D', label: 'Diametro medio dell’avvolgimento D', q: 'length', u: 'mm' },
        { k: 'd', label: 'Diametro del filo d', q: 'length', u: 'mm' },
        { k: 'n', label: 'Spire attive n', q: 'none', u: '' },
        { k: 'G', label: 'G', q: 'stress', u: 'MPa', def: '81500', presets: ['80000', '81500'], hint: 'Acciaio per molle: G ≈ 81 500 MPa (EN 13906-1)' },
        { k: 'kc', kind: 'select', label: 'Fattore di correzione', options: { wahl: 'Wahl', berg: 'Bergsträsser (EN 13906-1)', no: 'Nessuno (k = 1)' } },
        { k: 'amm', label: 'τamm', q: 'stress', u: 'MPa', optional: true },
      ],
      example: { F: '500', D: '40', d: '5', n: '8', G: '81500', kc: 'wahl', amm: '600' },
      run(v) {
        ['F', 'D', 'd', 'n', 'G'].forEach(k => pos(v[k], k));
        const c = v.D / v.d;
        const k = v.kc === 'wahl' ? (4 * c - 1) / (4 * c - 4) + 0.615 / c : v.kc === 'berg' ? (c + 0.5) / (c - 0.75) : 1;
        const tau = k * 8 * v.F * v.D / (PI * Math.pow(v.d, 3));
        const f = 8 * v.F * Math.pow(v.D, 3) * v.n / (v.G * Math.pow(v.d, 4));
        return {
          res: [{ l: 'Indice della molla', sym: 'c', val: c, q: 'none' }, { l: 'Fattore di correzione', sym: 'k', val: k, q: 'none' }, { l: 'Tensione tangenziale', sym: 'τ', val: tau, q: 'stress' }, { l: 'Freccia', sym: 'f', val: f, q: 'length' }, { l: 'Rigidezza', sym: 'R', text: fmt(v.F / f) + ' N/mm' }],
          steps: ['c = D/d = ' + fmt(c, 4), 'k = ' + fmt(k, 4), 'τ = k·8·F·D/(π·d³) = ' + fq(tau, 'stress'), 'f = 8·F·D³·n/(G·d⁴) = ' + fq(f, 'length'), 'R = F/f = ' + fmt(v.F / f) + ' N/mm'],
          check: verdict(tau, v.amm, 'τ', 'τamm'),
        };
      },
    },
  ]);
})(typeof module !== 'undefined' && module.exports ? require('../core.js') : window.Core);
