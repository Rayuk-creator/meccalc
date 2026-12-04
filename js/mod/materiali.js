/* Tecnologia dei materiali: prove meccaniche, designazione, proprietà. */
(function (C) {
  'use strict';
  const { fmt, fq, CalcError } = C;
  const TM = 'Tecnologia dei materiali';
  const PI = Math.PI;
  const pos = (x, n) => { if (!(x > 0)) throw new CalcError(n + ' deve essere maggiore di zero'); };

  C.addTopics([
    { id: 'prove', label: 'Prove meccaniche', area: TM },
    { id: 'designazione', label: 'Designazione', area: TM },
    { id: 'proprieta', label: 'Proprietà e massa', area: TM },
  ]);

  // valori medi indicativi a 20 °C (variano con la lega e lo stato)
  const MATS = [
    { id: 'acciaio', n: 'Acciaio', rho: 7850, E: 210000, a: 12, k: 50 },
    { id: 'inox', n: 'Acciaio inox austenitico', rho: 7900, E: 200000, a: 16, k: 15 },
    { id: 'ghisa', n: 'Ghisa grigia', rho: 7200, E: 100000, a: 10.5, k: 50 },
    { id: 'alluminio', n: 'Alluminio e leghe', rho: 2700, E: 70000, a: 23, k: 160 },
    { id: 'rame', n: 'Rame', rho: 8960, E: 120000, a: 16.5, k: 390 },
    { id: 'ottone', n: 'Ottone', rho: 8500, E: 100000, a: 19, k: 110 },
    { id: 'bronzo', n: 'Bronzo', rho: 8800, E: 110000, a: 18, k: 60 },
    { id: 'titanio', n: 'Titanio e leghe', rho: 4500, E: 110000, a: 8.6, k: 20 },
    { id: 'piombo', n: 'Piombo', rho: 11340, E: 16000, a: 29, k: 35 },
    { id: 'zinco', n: 'Zinco', rho: 7140, E: 100000, a: 30, k: 115 },
  ];
  const matOptions = () => { const o = {}; MATS.forEach(m => { o[m.id] = m.n; }); o.custom = 'Inserisco io il valore'; return o; };
  const mat = id => MATS.filter(m => m.id === id)[0];

  /* ---------- designazione acciai (UNI EN 10027-1:2016) ---------- */
  const FACT = { Cr: 4, Co: 4, Mn: 4, Ni: 4, Si: 4, W: 4, Al: 10, Be: 10, Cu: 10, Mo: 10, Nb: 10, Pb: 10, Ta: 10, Ti: 10, V: 10, Zr: 10, Ce: 100, N: 100, P: 100, S: 100, B: 1000 };
  const NAMES = { C: 'carbonio', Cr: 'cromo', Co: 'cobalto', Mn: 'manganese', Ni: 'nichel', Si: 'silicio', W: 'tungsteno', Al: 'alluminio', Be: 'berillio', Cu: 'rame', Mo: 'molibdeno', Nb: 'niobio', Pb: 'piombo', Ta: 'tantalio', Ti: 'titanio', V: 'vanadio', Zr: 'zirconio', Ce: 'cerio', N: 'azoto', P: 'fosforo', S: 'zolfo', B: 'boro' };
  const USO = { S: 'acciaio per impieghi strutturali', E: 'acciaio per costruzioni meccaniche', P: 'acciaio per recipienti a pressione', L: 'acciaio per tubi di condotte', B: 'acciaio per cemento armato', Y: 'acciaio per cemento armato precompresso', R: 'acciaio per rotaie', H: 'prodotto piano laminato a freddo ad alta resistenza per formatura a freddo', D: 'prodotto piano per formatura a freddo', T: 'acciaio per banda stagnata', M: 'acciaio magnetico' };
  const TEMP = { R: '+20 °C', '0': '0 °C', '2': '−20 °C', '3': '−30 °C', '4': '−40 °C', '5': '−50 °C', '6': '−60 °C' };
  const SUFF = { N: 'normalizzato o laminato normalizzante', M: 'laminato termomeccanico', Q: 'bonificato (temprato e rinvenuto)', W: 'resistente alla corrosione atmosferica (patinabile)', H: 'profilati cavi', C: 'adatto alla formatura a freddo', L: 'per basse temperature', G: 'altre caratteristiche' };

  function elementsPart(els, nums, divide) {
    const list = els.match(/[A-Z][a-z]?/g) || [];
    const out = [];
    list.forEach((e, i) => {
      if (!NAMES[e]) throw new CalcError('Simbolo chimico non riconosciuto: ' + e);
      if (i < nums.length) {
        const f = divide ? (FACT[e] || 1) : 1;
        out.push(NAMES[e] + ' (' + e + ') ≈ ' + fmt(nums[i] / f, 4) + ' %' + (divide ? '  (' + nums[i] + ' : ' + f + ')' : ''));
      } else out.push(NAMES[e] + ' (' + e + ') presente in quantità minore, non indicata');
    });
    return out;
  }

  function designazione(raw) {
    const t = raw.replace(/\s+/g, '').replace(/–/g, '-');
    let m;
    const R = [];
    // ghise
    if ((m = t.match(/^(?:EN-?)?GJ([LSMV])([BW])?-(\d+)(?:-(\d+))?/i))) {
      const tipo = { L: 'ghisa a grafite lamellare (grigia)', S: 'ghisa a grafite sferoidale', M: 'ghisa malleabile', V: 'ghisa a grafite vermicolare' }[m[1].toUpperCase()];
      R.push({ l: 'Materiale', text: tipo + (m[2] ? (m[2].toUpperCase() === 'B' ? ', a cuore nero' : ', a cuore bianco') : '') + ' (UNI EN 1560)' });
      R.push({ l: 'Resistenza a trazione minima', text: 'Rm ≥ ' + m[3] + ' MPa' });
      if (m[4]) R.push({ l: 'Allungamento minimo', text: 'A ≥ ' + m[4] + ' %' });
      return R;
    }
    // acciai rapidi HS6-5-2-5 : W-Mo-V-Co
    if ((m = t.match(/^HS(\d+(?:[.,]\d+)?)-(\d+(?:[.,]\d+)?)-(\d+(?:[.,]\d+)?)(?:-(\d+(?:[.,]\d+)?))?$/i))) {
      R.push({ l: 'Materiale', text: 'acciaio rapido per utensili' });
      R.push({ l: 'Composizione', text: 'W ' + m[1] + ' %, Mo ' + m[2] + ' %, V ' + m[3] + ' %' + (m[4] ? ', Co ' + m[4] + ' %' : '') });
      return R;
    }
    // acciai altolegati X5CrNi18-10
    if ((m = t.match(/^X(\d+)((?:[A-Z][a-z]?)+)([\d.,-]+)$/))) {
      const nums = m[3].split('-').map(x => parseFloat(x.replace(',', '.')));
      R.push({ l: 'Materiale', text: 'acciaio legato con almeno un elemento ≥ 5 % (altolegato)' });
      R.push({ l: 'Carbonio', text: 'C ≈ ' + fmt(Number(m[1]) / 100, 3) + ' %  (' + m[1] + ' : 100)' });
      elementsPart(m[2], nums, false).forEach(x => R.push({ l: 'Lega', text: x }));
      return R;
    }
    // acciai non legati C40, C45E
    if ((m = t.match(/^C(\d+)([ERDCSUW]?)$/))) {
      R.push({ l: 'Materiale', text: 'acciaio non legato (Mn < 1 %)' });
      R.push({ l: 'Carbonio', text: 'C ≈ ' + fmt(Number(m[1]) / 100, 3) + ' %  (' + m[1] + ' : 100)' });
      const s = { E: 'tenore massimo di zolfo prescritto', R: 'campo di zolfo prescritto', D: 'per trafilatura', C: 'per formatura a freddo', S: 'per molle', U: 'per utensili', W: 'per filo saldante' }[m[2]];
      if (s) R.push({ l: 'Simbolo aggiuntivo ' + m[2], text: s });
      return R;
    }
    // acciai basso legati 42CrMo4, 39NiCrMo3, 16MnCr5
    if ((m = t.match(/^(\d+)((?:[A-Z][a-z]?)+)([\d.,-]+)$/))) {
      const nums = m[3].split('-').map(x => parseFloat(x.replace(',', '.')));
      R.push({ l: 'Materiale', text: 'acciaio debolmente legato (ogni elemento < 5 %)' });
      R.push({ l: 'Carbonio', text: 'C ≈ ' + fmt(Number(m[1]) / 100, 3) + ' %  (' + m[1] + ' : 100)' });
      elementsPart(m[2], nums, true).forEach(x => R.push({ l: 'Lega', text: x }));
      return R;
    }
    // acciai designati per impiego: S235JR, S355J2+N, E295, P265GH, B450C
    if ((m = t.match(/^(G)?([SEPLBYRHDTM])(\d+)([A-Z0-9]*)(\+[A-Z]+)?$/))) {
      R.push({ l: 'Materiale', text: (m[1] ? 'getto in ' : '') + USO[m[2]] });
      if (m[2] === 'B') R.push({ l: 'Caratteristica', text: 'tensione caratteristica di snervamento fyk = ' + m[3] + ' MPa' });
      else R.push({ l: 'Snervamento minimo', text: 'Re ≥ ' + m[3] + ' MPa (per gli spessori più piccoli)' });
      let rest = m[4];
      const r = rest.match(/^([JKL])([R0-6])/);
      if (r) {
        R.push({ l: 'Resilienza', text: 'energia minima ' + ({ J: '27 J', K: '40 J', L: '60 J' })[r[1]] + ' a ' + TEMP[r[2]] + ' (prova Charpy)' });
        rest = rest.slice(2);
      }
      if (m[2] === 'B' && rest) R.push({ l: 'Classe di duttilità', text: rest });
      else if (rest) rest.split('').forEach(ch => { if (SUFF[ch]) R.push({ l: 'Simbolo ' + ch, text: SUFF[ch] }); });
      if (m[5]) R.push({ l: 'Stato di fornitura', text: m[5] + ({ '+N': ' (normalizzato)', '+AR': ' (grezzo di laminazione)', '+QT': ' (bonificato)', '+A': ' (ricotto)', '+C': ' (incrudito a freddo)' }[m[5]] || '') });
      return R;
    }
    throw new CalcError('Designazione non riconosciuta. Esempi: S235JR, S355J2, E295, C40, 42CrMo4, 39NiCrMo3, X5CrNi18-10, HS6-5-2, EN-GJL-250, EN-GJS-400-15');
  }

  C.addCalcs([
    /* ---------- PROVE ---------- */
    {
      id: 'pro-trazione', topic: 'prove', title: 'Prova di trazione',
      formula: ['S₀ = π·d₀²/4', 'ReH = Fe / S₀ ;  Rm = Fm / S₀', 'A % = (Lu − L₀)/L₀ · 100', 'Z % = (S₀ − Su)/S₀ · 100'],
      keywords: 'snervamento rottura allungamento strizione provino UNI EN ISO 6892',
      note: 'UNI EN ISO 6892-1. Provino proporzionale: L₀ = 5,65·√S₀ (= 5·d₀ per provini cilindrici).',
      inputs: [
        { k: 'd0', label: 'Diametro iniziale del provino d₀', q: 'length', u: 'mm' },
        { k: 'Fe', label: 'Forza di snervamento Fe', q: 'force', u: 'N', optional: true },
        { k: 'Fm', label: 'Forza massima Fm', q: 'force', u: 'N' },
        { k: 'L0', label: 'Lunghezza iniziale tra i riferimenti L₀', q: 'length', u: 'mm', optional: true },
        { k: 'Lu', label: 'Lunghezza finale Lu', q: 'length', u: 'mm', optional: true },
        { k: 'du', label: 'Diametro minimo dopo la rottura du', q: 'length', u: 'mm', optional: true },
      ],
      example: { d0: '10', Fe: '20000', Fm: '33000', L0: '50', Lu: '63', du: '6.5' },
      run(v) {
        pos(v.d0, 'd₀');
        const S0 = PI * v.d0 * v.d0 / 4;
        const steps = ['S₀ = π·d₀²/4 = π·' + fmt(v.d0) + '²/4 = ' + fq(S0, 'area')];
        const res = [{ l: 'Sezione iniziale', sym: 'S₀', val: S0, q: 'area' }];
        if (v.Fe > 0) { const Re = v.Fe / S0; steps.push('ReH = Fe/S₀ = ' + fq(v.Fe, 'force') + ' / ' + fq(S0, 'area') + ' = ' + fq(Re, 'stress')); res.push({ l: 'Carico unitario di snervamento', sym: 'ReH', val: Re, q: 'stress' }); }
        const Rm = v.Fm / S0;
        steps.push('Rm = Fm/S₀ = ' + fq(v.Fm, 'force') + ' / ' + fq(S0, 'area') + ' = ' + fq(Rm, 'stress'));
        res.push({ l: 'Resistenza a trazione', sym: 'Rm', val: Rm, q: 'stress' });
        if (v.Fe > 0) res.push({ l: 'Rapporto di snervamento', sym: 'Re/Rm', val: v.Fe / v.Fm, q: 'none' });
        if (v.L0 > 0 && v.Lu > 0) {
          const A = (v.Lu - v.L0) / v.L0 * 100;
          steps.push('A = (Lu − L₀)/L₀·100 = (' + fmt(v.Lu) + ' − ' + fmt(v.L0) + ')/' + fmt(v.L0) + '·100 = ' + fmt(A, 4) + ' %');
          res.push({ l: 'Allungamento percentuale dopo rottura', sym: 'A', val: A, q: 'percent' });
          const Lp = 5.65 * Math.sqrt(S0);
          steps.push('L₀ proporzionale = 5,65·√S₀ = ' + fq(Lp, 'length') + (Math.abs(v.L0 - Lp) / Lp < 0.02 ? ' → provino proporzionale' : ' → provino non proporzionale: indica A con la lunghezza usata (es. A' + fmt(v.L0) + 'mm)'));
        }
        if (v.du > 0) {
          const Su = PI * v.du * v.du / 4, Z = (S0 - Su) / S0 * 100;
          steps.push('Su = π·du²/4 = ' + fq(Su, 'area') + ' ;  Z = (S₀ − Su)/S₀·100 = ' + fmt(Z, 4) + ' %');
          res.push({ l: 'Strizione percentuale', sym: 'Z', val: Z, q: 'percent' });
        }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'pro-brinell', topic: 'prove', title: 'Durezza Brinell (HBW)',
      formula: ['HBW = 0,102 · 2·F / (π·D·(D − √(D² − d²)))', 'F in N, D e d in mm ;  d = (d₁ + d₂)/2'],
      keywords: 'durezza sfera impronta UNI EN ISO 6506',
      note: 'UNI EN ISO 6506-1. Prova valida se 0,24·D ≤ d ≤ 0,6·D. Grado di carico 0,102·F/D² = 30 per acciai e ghise.',
      inputs: [
        { k: 'F', label: 'Forza di prova F', q: 'force', u: 'N', presets: ['29420', '7355', '2452'], hint: '29 420 N = 3000 kgf (sfera 10 mm, acciai)' },
        { k: 'D', label: 'Diametro della sfera D', q: 'length', u: 'mm', def: '10' },
        { k: 'd1', label: 'Diametro dell’impronta d₁', q: 'length', u: 'mm' },
        { k: 'd2', label: 'Diametro dell’impronta d₂ (perpendicolare)', q: 'length', u: 'mm', optional: true },
      ],
      example: { F: '29420', D: '10', d1: '4.2', d2: '4.3' },
      run(v) {
        pos(v.D, 'D'); pos(v.d1, 'd₁');
        const d = v.d2 > 0 ? (v.d1 + v.d2) / 2 : v.d1;
        if (d >= v.D) throw new CalcError('L’impronta deve essere minore della sfera');
        const HB = 0.102 * 2 * v.F / (PI * v.D * (v.D - Math.sqrt(v.D * v.D - d * d)));
        const kgf = 0.102 * v.F;
        const steps = [
          'd = (d₁ + d₂)/2 = ' + fq(d, 'length'),
          'HBW = 0,102·2·F / (π·D·(D − √(D² − d²))) = 0,102·2·' + fmt(v.F) + ' / (π·' + fmt(v.D) + '·(' + fmt(v.D) + ' − √(' + fmt(v.D) + '² − ' + fmt(d) + '²))) = ' + fmt(HB, 4),
          'Grado di carico 0,102·F/D² = ' + fmt(kgf / (v.D * v.D), 3),
          'Scrittura: ' + fmt(HB, 3) + ' HBW ' + fmt(v.D) + '/' + fmt(kgf, 4),
        ];
        const ok = d >= 0.24 * v.D && d <= 0.6 * v.D;
        return {
          res: [{ l: 'Durezza Brinell', sym: 'HBW', val: HB, q: 'none' }, { l: 'Diametro medio impronta', sym: 'd', val: d, q: 'length' }],
          steps: steps,
          check: { ok: ok, text: ok ? 'Prova valida: 0,24·D ≤ d ≤ 0,6·D' : 'Prova NON valida: d deve essere compreso tra ' + fmt(0.24 * v.D) + ' e ' + fmt(0.6 * v.D) + ' mm' },
        };
      },
    },
    {
      id: 'pro-vickers', topic: 'prove', title: 'Durezza Vickers (HV)',
      formula: ['HV = 0,1891 · F / d²', 'F in N, d = (d₁ + d₂)/2 in mm'],
      keywords: 'durezza piramide diamante UNI EN ISO 6507',
      note: 'UNI EN ISO 6507-1. 0,1891 = 0,102·2·sin(136°/2).',
      inputs: [
        { k: 'F', label: 'Forza di prova F', q: 'force', u: 'N', presets: ['294.2', '98.07', '49.03'], hint: '294,2 N = HV30 ; 98,07 N = HV10' },
        { k: 'd1', label: 'Diagonale d₁', q: 'length', u: 'mm' },
        { k: 'd2', label: 'Diagonale d₂', q: 'length', u: 'mm', optional: true },
      ],
      example: { F: '294.2', d1: '0.42', d2: '0.43' },
      run(v) {
        pos(v.d1, 'd₁');
        const d = v.d2 > 0 ? (v.d1 + v.d2) / 2 : v.d1;
        const HV = 0.1891 * v.F / (d * d);
        return {
          res: [{ l: 'Durezza Vickers', sym: 'HV', val: HV, q: 'none' }],
          steps: ['d = (d₁ + d₂)/2 = ' + fq(d, 'length'), 'HV = 0,1891·F/d² = 0,1891·' + fmt(v.F) + '/' + fmt(d) + '² = ' + fmt(HV, 4), 'Scrittura: ' + fmt(HV, 3) + ' HV' + fmt(0.102 * v.F, 3)],
        };
      },
    },
    {
      id: 'pro-charpy', topic: 'prove', title: 'Resilienza (pendolo di Charpy)',
      formula: ['K = m·g·L·(cos β − cos α)', 'α = angolo di partenza, β = angolo di risalita'],
      keywords: 'resilienza tenacità urto pendolo KV UNI EN ISO 148',
      note: 'UNI EN ISO 148-1. Provino 10×10×55 mm con intaglio a V (KV).',
      inputs: [
        { k: 'm', label: 'Massa del pendolo m', q: 'mass', u: 'kg' },
        { k: 'L', label: 'Distanza del baricentro dall’asse L', q: 'lenSI', u: 'm' },
        { k: 'a', label: 'Angolo di partenza α', q: 'angle', u: '°' },
        { k: 'b', label: 'Angolo di risalita β', q: 'angle', u: '°' },
        { k: 'g', label: 'g', q: 'accel', u: 'm/s²', def: '9.81', presets: ['9.81', '9.80665'] },
      ],
      example: { m: '20', L: '0.8', a: '150', b: '60', g: '9.81' },
      run(v) {
        const r = Math.PI / 180;
        const K = v.m * v.g * v.L * (Math.cos(v.b * r) - Math.cos(v.a * r));
        const E0 = v.m * v.g * v.L * (1 - Math.cos(v.a * r));
        return {
          res: [{ l: 'Energia assorbita', sym: 'KV', val: K, q: 'energyH' }, { l: 'Energia iniziale del pendolo', sym: 'E₀', val: E0, q: 'energyH' }],
          steps: ['h₁ = L·(1 − cos α) ;  h₂ = L·(1 − cos β)', 'K = m·g·(h₁ − h₂) = ' + fmt(v.m) + '·' + fmt(v.g) + '·' + fmt(v.L) + '·(cos ' + fmt(v.b) + '° − cos ' + fmt(v.a) + '°) = ' + fmt(K, 4) + ' J'],
        };
      },
    },

    /* ---------- DESIGNAZIONE ---------- */
    {
      id: 'des-acciai', topic: 'designazione', title: 'Designazione di acciai e ghise',
      formula: ['UNI EN 10027-1:2016 (acciai) ;  UNI EN 1560 (ghise)', 'Fattori: Cr Co Mn Ni Si W → 4 ;  Al Be Cu Mo Nb Pb Ta Ti V Zr → 10 ;  Ce N P S → 100 ;  B → 1000'],
      keywords: 'sigla nome acciaio ghisa composizione chimica',
      inputs: [{ k: 't', kind: 'text', label: 'Designazione', placeholder: 'es. 42CrMo4', hint: 'Esempi: S235JR, S355J2+N, E295, C40, 39NiCrMo3, X5CrNi18-10, HS6-5-2-5, EN-GJS-400-15' }],
      example: { t: '42CrMo4' },
      run(v) { return { res: designazione(v.t), steps: ['Designazione: ' + v.t] }; },
    },
    {
      id: 'des-bulloni', topic: 'designazione', title: 'Classi di resistenza di viti e dadi',
      formula: ['Classe a.b (UNI EN ISO 898-1): Rm = a·100 MPa ;  Re = a·b·10 MPa'],
      keywords: 'bulloni viti 8.8 10.9 classe resistenza',
      inputs: [{ k: 't', kind: 'text', label: 'Classe della vite', placeholder: 'es. 8.8', def: '8.8' }],
      example: { t: '10.9' },
      run(v) {
        const m = v.t.replace(',', '.').match(/^(\d+)\.(\d)$/);
        if (!m) throw new CalcError('Scrivi la classe come «8.8», «10.9», «4.6»…');
        const a = Number(m[1]), b = Number(m[2]);
        return {
          res: [{ l: 'Resistenza a trazione nominale', sym: 'Rm', val: a * 100, q: 'stress' }, { l: 'Snervamento nominale', sym: 'Re', val: a * b * 10, q: 'stress' }],
          steps: ['Rm = ' + a + ' · 100 = ' + (a * 100) + ' MPa', 'Re = ' + a + ' · ' + b + ' · 10 = ' + (a * b * 10) + ' MPa  (rapporto Re/Rm = 0,' + b + ')', 'Valori nominali: i minimi garantiti sono nella tabella della UNI EN ISO 898-1.'],
        };
      },
    },

    /* ---------- PROPRIETÀ ---------- */
    {
      id: 'mat-tabella', topic: 'proprieta', title: 'Tabella delle proprietà dei materiali',
      formula: ['Valori medi indicativi a 20 °C: per i calcoli usa quelli del Manuale o del fornitore'],
      keywords: 'densità modulo elastico dilatazione conducibilità peso specifico',
      inputs: [],
      run() {
        return {
          table: {
            head: ['Materiale', 'ρ (kg/m³)', 'E (MPa)', 'α (10⁻⁶/K)', 'λ (W/(m·K))'],
            rows: MATS.map(m => [m.n, fmt(m.rho), fmt(m.E), fmt(m.a), fmt(m.k)]),
          },
          steps: ['ρ = densità ; E = modulo di elasticità ; α = coefficiente di dilatazione lineare ; λ = conducibilità termica', 'Acciaio da costruzione: E = 210 000 MPa secondo NTC 2018 §11.3.4.1 ed EN 1993-1-1 (alcuni testi usano 206 000 MPa).'],
        };
      },
    },
    {
      id: 'mat-massa', topic: 'proprieta', title: 'Massa e peso di un pezzo',
      formula: ['m = ρ·V ;  P = m·g', 'Cilindro V = π·d²/4·l ;  Tubo V = π·(D² − d²)/4·l ;  Parallelepipedo V = a·b·c'],
      keywords: 'peso volume densità',
      inputs: [
        { k: 'forma', kind: 'select', label: 'Forma', options: { cil: 'Cilindro (tondo)', tubo: 'Tubo', par: 'Parallelepipedo (piatto, quadro)', vol: 'Volume noto' } },
        { k: 'd', label: 'Diametro d', q: 'length', u: 'mm', show: v => v.forma === 'cil' },
        { k: 'D', label: 'Diametro esterno D', q: 'length', u: 'mm', show: v => v.forma === 'tubo' },
        { k: 'di', label: 'Diametro interno d', q: 'length', u: 'mm', show: v => v.forma === 'tubo' },
        { k: 'a', label: 'Lato a', q: 'length', u: 'mm', show: v => v.forma === 'par' },
        { k: 'b', label: 'Lato b', q: 'length', u: 'mm', show: v => v.forma === 'par' },
        { k: 'l', label: 'Lunghezza l (o terzo lato c)', q: 'length', u: 'mm', show: v => v.forma !== 'vol' },
        { k: 'V', label: 'Volume V', q: 'volume', u: 'dm³ (litri)', show: v => v.forma === 'vol' },
        { k: 'mat', kind: 'select', label: 'Materiale', options: matOptions() },
        { k: 'rho', label: 'Densità ρ', q: 'density', u: 'kg/m³', show: v => v.mat === 'custom' },
      ],
      example: { forma: 'cil', d: '50', l: '1000', mat: 'acciaio' },
      run(v) {
        let V; const steps = [];
        const mm3 = 1e-9;
        if (v.forma === 'cil') { pos(v.d, 'd'); pos(v.l, 'l'); V = PI * v.d * v.d / 4 * v.l * mm3; steps.push('V = π·d²/4·l = ' + fmt(V * 1e9) + ' mm³'); }
        else if (v.forma === 'tubo') { pos(v.D, 'D'); pos(v.l, 'l'); if (!(v.di >= 0 && v.di < v.D)) throw new CalcError('d deve essere minore di D'); V = PI * (v.D * v.D - v.di * v.di) / 4 * v.l * mm3; steps.push('V = π·(D² − d²)/4·l = ' + fmt(V * 1e9) + ' mm³'); }
        else if (v.forma === 'par') { pos(v.a, 'a'); pos(v.b, 'b'); pos(v.l, 'l'); V = v.a * v.b * v.l * mm3; steps.push('V = a·b·c = ' + fmt(V * 1e9) + ' mm³'); }
        else { pos(v.V, 'V'); V = v.V; }
        const rho = v.mat === 'custom' ? v.rho : mat(v.mat).rho;
        pos(rho, 'ρ');
        const m = rho * V;
        steps.push('V = ' + fq(V, 'volume') + ' = ' + fmt(V * 1000) + ' dm³');
        steps.push('m = ρ·V = ' + fq(rho, 'density') + ' · ' + fq(V, 'volume') + ' = ' + fq(m, 'mass'));
        steps.push('P = m·g = ' + fmt(m) + ' · 9,81 = ' + fq(m * 9.81, 'force'));
        return { res: [{ l: 'Volume', sym: 'V', val: V, q: 'volume' }, { l: 'Massa', sym: 'm', val: m, q: 'mass' }, { l: 'Peso', sym: 'P', val: m * 9.81, q: 'force' }], steps: steps };
      },
    },
    {
      id: 'mat-dilatazione', topic: 'proprieta', title: 'Dilatazione termica',
      formula: ['Δl = α·l₀·ΔT', 'Dilatazione impedita: σ = E·α·ΔT'],
      keywords: 'temperatura allungamento termico tensione termica',
      inputs: [
        { k: 'mat', kind: 'select', label: 'Materiale', options: matOptions() },
        { k: 'a', label: 'Coefficiente di dilatazione α', q: 'alpha', u: '×10⁻⁶ 1/K', show: v => v.mat === 'custom' },
        { k: 'E', label: 'Modulo di elasticità E', q: 'stress', u: 'MPa', show: v => v.mat === 'custom', optional: true },
        { k: 'l', label: 'Lunghezza iniziale l₀', q: 'length', u: 'mm' },
        { k: 'dT', label: 'Variazione di temperatura ΔT', q: 'dtemp', u: 'K (= °C di differenza)' },
      ],
      example: { mat: 'acciaio', l: '1000', dT: '50' },
      run(v) {
        const M = v.mat === 'custom' ? null : mat(v.mat);
        const a = M ? M.a * 1e-6 : v.a, E = M ? M.E : v.E;
        pos(a, 'α');
        const dl = a * v.l * v.dT;
        const res = [{ l: 'Allungamento', sym: 'Δl', val: dl, q: 'length' }, { l: 'Lunghezza finale', sym: 'l', val: v.l + dl, q: 'length' }];
        const steps = ['Δl = α·l₀·ΔT = ' + fmt(a) + ' · ' + fmt(v.l) + ' · ' + fmt(v.dT) + ' = ' + fq(dl, 'length')];
        if (E > 0) { const s = E * a * v.dT; steps.push('Se la dilatazione è impedita: σ = E·α·ΔT = ' + fmt(E) + ' · ' + fmt(a) + ' · ' + fmt(v.dT) + ' = ' + fq(s, 'stress')); res.push({ l: 'Tensione se la dilatazione è impedita', sym: 'σ', val: s, q: 'stress' }); }
        if (M) steps.push('Valori del materiale (indicativi): α = ' + fmt(M.a) + '·10⁻⁶ 1/K, E = ' + fmt(M.E) + ' MPa');
        return { res: res, steps: steps };
      },
    },
  ]);
  C.designazione = designazione;
})(typeof module !== 'undefined' && module.exports ? require('../core.js') : window.Core);
