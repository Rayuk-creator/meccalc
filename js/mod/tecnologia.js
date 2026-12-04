/* Tecnologia meccanica (lavorazioni), Fluidi e pneumatica, Termodinamica e macchine. Unità SI salvo indicazione. */
(function (C) {
  'use strict';
  const { fmt, fq, CalcError, formulaCalc } = C;
  const TE = 'Tecnologia meccanica', FL = 'Fluidi, oleodinamica e pneumatica', TD = 'Termodinamica e macchine';
  const PI = Math.PI, RPM = 2 * PI / 60, PATM = 101325;
  const pos = (x, n) => { if (!(x > 0)) throw new CalcError(n + ' deve essere maggiore di zero'); };
  const G_IN = { k: 'g', label: 'g', q: 'accel', u: 'm/s²', def: '9.81', presets: ['9.81', '9.80665'] };
  const tmin = s => fmt(s / 60) + ' min (' + fmt(s) + ' s)';

  C.addTopics([
    { id: 'tornitura', label: 'Tornitura', area: TE },
    { id: 'fresatura', label: 'Fresatura', area: TE },
    { id: 'foratura', label: 'Foratura', area: TE },
    { id: 'idrostatica', label: 'Idrostatica', area: FL },
    { id: 'idrodinamica', label: 'Portata e Bernoulli', area: FL },
    { id: 'attuatori', label: 'Cilindri e pompe', area: FL },
    { id: 'gas', label: 'Gas perfetti', area: TD },
    { id: 'calore', label: 'Calore', area: TD },
    { id: 'cicli', label: 'Cicli e motori', area: TD },
  ]);

  const VC = { k: 'vc', label: 'Velocità di taglio vc', q: 'speed', u: 'm/min' };

  C.addCalcs([
    /* ================= LAVORAZIONI ================= */
    formulaCalc({
      id: 'tec-giri', topic: 'tornitura', title: 'Velocità di taglio e numero di giri',
      formula: ['vc = π·d·n / 1000  (vc in m/min, d in mm, n in giri/min)', 'n = 1000·vc / (π·d)'],
      keywords: 'velocità di taglio giri mandrino tornio fresa trapano',
      vars: [{ k: 'vc', sym: 'vc', label: 'Velocità di taglio', q: 'speed', u: 'm/min' }, { k: 'd', sym: 'd', label: 'Diametro (pezzo, fresa o punta)', q: 'lenSI', u: 'mm' }, { k: 'n', sym: 'n', label: 'Numero di giri', q: 'omega', u: 'giri/min' }],
      solve: { vc: v => v.n * v.d / 2, n: v => 2 * v.vc / v.d, d: v => 2 * v.vc / v.n },
      expr: { vc: 'vc = π·d·n/1000', n: 'n = 1000·vc/(π·d)', d: 'd = 1000·vc/(π·n)' },
      example: { trova: 'n', vc: '150', d: '60' },
    }),
    {
      id: 'tec-tornitura', topic: 'tornitura', title: 'Tornitura: giri, tempo e potenza',
      formula: ['n = 1000·vc/(π·d)', 'vf = f·n (mm/min) ;  t = L / vf', 'A = ap·f ;  Fc = ks·A', 'Pc = Fc·vc ;  Pm = Pc / η'],
      keywords: 'tornio cilindratura avanzamento profondità di passata pressione specifica di taglio',
      note: 'ks = pressione specifica di taglio del materiale (dal Manuale, dipende dallo spessore del truciolo). Per acciai da costruzione è tipicamente 1800–2500 N/mm².',
      inputs: [
        VC,
        { k: 'd', label: 'Diametro del pezzo d', q: 'lenSI', u: 'mm' },
        { k: 'f', label: 'Avanzamento f', q: 'feed', u: 'mm/giro' },
        { k: 'L', label: 'Lunghezza di lavorazione L (con extracorsa)', q: 'lenSI', u: 'mm' },
        { k: 'ap', label: 'Profondità di passata ap', q: 'lenSI', u: 'mm', optional: true },
        { k: 'ks', label: 'Pressione specifica di taglio ks', q: 'stress', u: 'N/mm²', optional: true },
        { k: 'eta', label: 'Rendimento della macchina η', q: 'none', u: '', def: '0.8', optional: true },
      ],
      example: { vc: '150', d: '60', f: '0.2', L: '120', ap: '2', ks: '2000', eta: '0.8' },
      run(v) {
        pos(v.d, 'd'); pos(v.f, 'f'); pos(v.vc, 'vc'); pos(v.L, 'L');
        const w = 2 * v.vc / v.d, n = w / RPM;
        const vf = v.f * n; // mm/min
        const t = v.L * 1000 / vf * 60; // s
        const res = [{ l: 'Numero di giri', sym: 'n', val: w, q: 'omega' }, { l: 'Velocità di avanzamento', sym: 'vf', text: fmt(vf) + ' mm/min' }, { l: 'Tempo di lavorazione', sym: 't', text: tmin(t) }];
        const steps = ['n = 1000·vc/(π·d) = 1000·' + fmt(v.vc * 60) + '/(π·' + fmt(v.d * 1000) + ') = ' + fmt(n) + ' giri/min', 'vf = f·n = ' + fmt(v.f) + '·' + fmt(n) + ' = ' + fmt(vf) + ' mm/min', 't = L/vf = ' + fmt(v.L * 1000) + '/' + fmt(vf) + ' = ' + tmin(t)];
        if (v.ap > 0 && v.ks > 0) {
          const A = v.ap * 1000 * v.f, Fc = v.ks * A, Pc = Fc * v.vc;
          res.push({ l: 'Sezione del truciolo', sym: 'A', val: A, q: 'area' }, { l: 'Forza di taglio', sym: 'Fc', val: Fc, q: 'force' }, { l: 'Potenza di taglio', sym: 'Pc', val: Pc, q: 'power' });
          steps.push('A = ap·f = ' + fmt(v.ap * 1000) + '·' + fmt(v.f) + ' = ' + fq(A, 'area'), 'Fc = ks·A = ' + fq(Fc, 'force'), 'Pc = Fc·vc = ' + fmt(Fc) + ' N · ' + fmt(v.vc) + ' m/s = ' + fq(Pc, 'power'));
          if (v.eta > 0) { res.push({ l: 'Potenza del motore', sym: 'Pm', val: Pc / v.eta, q: 'power' }); steps.push('Pm = Pc/η = ' + fq(Pc / v.eta, 'power')); }
          res.push({ l: 'Volume di truciolo asportato', sym: 'Q', val: A * vf / 1000, q: 'mrr' });
        }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'tec-fresatura', topic: 'fresatura', title: 'Fresatura: giri, avanzamento, tempo e potenza',
      formula: ['n = 1000·vc/(π·D)', 'vf = fz·z·n (mm/min) ;  t = L / vf', 'Q = ap·ae·vf (truciolo asportato)', 'Pc ≈ ks·Q'],
      keywords: 'fresa avanzamento per dente velocità di avanzamento',
      note: 'L = lunghezza del pezzo + extracorsa di entrata e uscita (per la spianatura frontale circa + D).',
      inputs: [
        VC,
        { k: 'D', label: 'Diametro della fresa D', q: 'lenSI', u: 'mm' },
        { k: 'z', label: 'Numero di denti z', q: 'none', u: '' },
        { k: 'fz', label: 'Avanzamento per dente fz', q: 'feedz', u: 'mm/dente' },
        { k: 'L', label: 'Corsa di lavoro L', q: 'lenSI', u: 'mm' },
        { k: 'ap', label: 'Profondità di passata ap', q: 'lenSI', u: 'mm', optional: true },
        { k: 'ae', label: 'Larghezza di passata ae', q: 'lenSI', u: 'mm', optional: true },
        { k: 'ks', label: 'Pressione specifica di taglio ks', q: 'stress', u: 'N/mm²', optional: true },
        { k: 'eta', label: 'Rendimento η', q: 'none', u: '', def: '0.8', optional: true },
      ],
      example: { vc: '120', D: '80', z: '6', fz: '0.12', L: '300', ap: '3', ae: '60', ks: '2000', eta: '0.8' },
      run(v) {
        pos(v.D, 'D'); pos(v.z, 'z'); pos(v.fz, 'fz'); pos(v.vc, 'vc'); pos(v.L, 'L');
        const w = 2 * v.vc / v.D, n = w / RPM, vf = v.fz * v.z * n, t = v.L * 1000 / vf * 60;
        const res = [{ l: 'Numero di giri', sym: 'n', val: w, q: 'omega' }, { l: 'Velocità di avanzamento', sym: 'vf', text: fmt(vf) + ' mm/min' }, { l: 'Tempo di lavorazione', sym: 't', text: tmin(t) }];
        const steps = ['n = 1000·vc/(π·D) = ' + fmt(n) + ' giri/min', 'vf = fz·z·n = ' + fmt(v.fz) + '·' + fmt(v.z) + '·' + fmt(n) + ' = ' + fmt(vf) + ' mm/min', 't = L/vf = ' + tmin(t)];
        if (v.ap > 0 && v.ae > 0) {
          const Q = v.ap * 1000 * v.ae * 1000 * vf / 1000; // cm³/min
          res.push({ l: 'Truciolo asportato', sym: 'Q', val: Q, q: 'mrr' });
          steps.push('Q = ap·ae·vf = ' + fmt(v.ap * 1000) + '·' + fmt(v.ae * 1000) + '·' + fmt(vf) + ' mm³/min = ' + fmt(Q) + ' cm³/min');
          if (v.ks > 0) {
            const Pc = v.ks * Q * 1000 / 60 / 1000; // N/mm² · mm³/s = N·mm/s → W
            res.push({ l: 'Potenza di taglio', sym: 'Pc', val: Pc, q: 'power' });
            steps.push('Pc = ks·Q = ' + fmt(v.ks) + ' N/mm² · ' + fmt(Q * 1000 / 60) + ' mm³/s = ' + fq(Pc, 'power'));
            if (v.eta > 0) { res.push({ l: 'Potenza del motore', sym: 'Pm', val: Pc / v.eta, q: 'power' }); steps.push('Pm = Pc/η = ' + fq(Pc / v.eta, 'power')); }
          }
        }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'tec-foratura', topic: 'foratura', title: 'Foratura con punta elicoidale',
      formula: ['n = 1000·vc/(π·d)', 'vf = f·n ;  t = L / vf', 'Mt = ks·f·d²/8 ;  Pc = Mt·ω', 'Corsa L ≈ profondità + 0,3·d (punta a 118°) + extracorsa'],
      keywords: 'trapano punta momento di foratura',
      inputs: [
        VC,
        { k: 'd', label: 'Diametro della punta d', q: 'lenSI', u: 'mm' },
        { k: 'f', label: 'Avanzamento f', q: 'feed', u: 'mm/giro' },
        { k: 'L', label: 'Corsa di foratura L', q: 'lenSI', u: 'mm' },
        { k: 'ks', label: 'Pressione specifica di taglio ks', q: 'stress', u: 'N/mm²', optional: true },
        { k: 'eta', label: 'Rendimento η', q: 'none', u: '', def: '0.8', optional: true },
      ],
      example: { vc: '25', d: '12', f: '0.15', L: '35', ks: '2200', eta: '0.8' },
      run(v) {
        pos(v.d, 'd'); pos(v.f, 'f'); pos(v.vc, 'vc'); pos(v.L, 'L');
        const w = 2 * v.vc / v.d, n = w / RPM, vf = v.f * n, t = v.L * 1000 / vf * 60;
        const res = [{ l: 'Numero di giri', sym: 'n', val: w, q: 'omega' }, { l: 'Velocità di avanzamento', sym: 'vf', text: fmt(vf) + ' mm/min' }, { l: 'Tempo di foratura', sym: 't', text: tmin(t) }];
        const steps = ['n = 1000·vc/(π·d) = ' + fmt(n) + ' giri/min', 'vf = f·n = ' + fmt(vf) + ' mm/min', 't = L/vf = ' + tmin(t)];
        if (v.ks > 0) {
          const dmm = v.d * 1000, Mt = v.ks * v.f * dmm * dmm / 8 / 1000; // N·m
          const Pc = Mt * w;
          res.push({ l: 'Momento di foratura', sym: 'Mt', val: Mt, q: 'torque' }, { l: 'Potenza di taglio', sym: 'Pc', val: Pc, q: 'power' });
          steps.push('Mt = ks·f·d²/8 = ' + fmt(v.ks) + '·' + fmt(v.f) + '·' + fmt(dmm) + '²/8 = ' + fmt(Mt * 1000) + ' N·mm', 'Pc = Mt·ω = ' + fq(Pc, 'power'));
          if (v.eta > 0) { res.push({ l: 'Potenza del motore', sym: 'Pm', val: Pc / v.eta, q: 'power' }); steps.push('Pm = Pc/η = ' + fq(Pc / v.eta, 'power')); }
        }
        return { res: res, steps: steps };
      },
    },

    /* ================= FLUIDI ================= */
    {
      id: 'flu-stevino', topic: 'idrostatica', title: 'Pressione idrostatica (Stevino)',
      formula: ['p = p₀ + ρ·g·h', 'p relativa = ρ·g·h'], keywords: 'stevino pressione profondità liquido serbatoio',
      inputs: [{ k: 'rho', label: 'Densità ρ', q: 'density', u: 'kg/m³', def: '1000', presets: ['1000', '1025', '870'], hint: 'Acqua 1000, acqua di mare ≈ 1025, olio idraulico ≈ 870 kg/m³' }, { k: 'h', label: 'Profondità h', q: 'lenSI', u: 'm' }, { k: 'p0', label: 'Pressione sulla superficie p₀ (assoluta)', q: 'pressure', u: 'Pa', def: '101325' }, G_IN],
      example: { rho: '1000', h: '10', p0: '101325', g: '9.81' },
      run(v) {
        const pr = v.rho * v.g * v.h;
        return { res: [{ l: 'Pressione relativa', sym: 'p_rel', val: pr, q: 'pressure' }, { l: 'Pressione assoluta', sym: 'p', val: v.p0 + pr, q: 'pressure' }], steps: ['ρ·g·h = ' + fmt(v.rho) + '·' + fmt(v.g) + '·' + fmt(v.h) + ' = ' + fq(pr, 'pressure'), 'p = p₀ + ρ·g·h = ' + fq(v.p0 + pr, 'pressure')] };
      },
    },
    {
      id: 'flu-pascal', topic: 'idrostatica', title: 'Torchio idraulico (Pascal)',
      formula: ['F₁/A₁ = F₂/A₂ → F₂ = F₁·(d₂/d₁)²', 'Corse: s₂ = s₁·(d₁/d₂)²'], keywords: 'pascal pressa idraulica sollevatore',
      inputs: [{ k: 'F1', label: 'Forza sul pistone piccolo F₁', q: 'force', u: 'N' }, { k: 'd1', label: 'Diametro pistone piccolo d₁', q: 'length', u: 'mm' }, { k: 'd2', label: 'Diametro pistone grande d₂', q: 'length', u: 'mm' }, { k: 's1', label: 'Corsa del pistone piccolo s₁', q: 'length', u: 'mm', optional: true }],
      example: { F1: '200', d1: '20', d2: '200', s1: '100' },
      run(v) {
        pos(v.d1, 'd₁'); pos(v.d2, 'd₂');
        const r = Math.pow(v.d2 / v.d1, 2), p = v.F1 / (PI * v.d1 * v.d1 / 4);
        const res = [{ l: 'Pressione nel fluido', sym: 'p', val: p, q: 'stress' }, { l: 'Forza sul pistone grande', sym: 'F₂', val: v.F1 * r, q: 'force' }];
        const steps = ['p = F₁/A₁ = ' + fq(p, 'stress') + ' = ' + fmt(p * 10) + ' bar', 'F₂ = F₁·(d₂/d₁)² = ' + fmt(v.F1) + '·' + fmt(r) + ' = ' + fq(v.F1 * r, 'force')];
        if (v.s1 > 0) { res.push({ l: 'Corsa del pistone grande', sym: 's₂', val: v.s1 / r, q: 'length' }); steps.push('s₂ = s₁/(d₂/d₁)² = ' + fq(v.s1 / r, 'length')); }
        return { res: res, steps: steps };
      },
    },
    formulaCalc({
      id: 'flu-portata', topic: 'idrodinamica', title: 'Portata in un condotto circolare',
      formula: ['Q = A·v = π·d²/4 · v'], keywords: 'portata velocità tubo condotto diametro',
      vars: [{ k: 'Q', sym: 'Q', label: 'Portata', q: 'flow', u: 'L/min' }, { k: 'v', sym: 'v', label: 'Velocità media', q: 'speed', u: 'm/s' }, { k: 'd', sym: 'd', label: 'Diametro interno', q: 'lenSI', u: 'mm' }],
      solve: { Q: v => PI * v.d * v.d / 4 * v.v, v: v => 4 * v.Q / (PI * v.d * v.d), d: v => Math.sqrt(4 * v.Q / (PI * v.v)) },
      expr: { Q: 'Q = π·d²/4·v', v: 'v = 4·Q/(π·d²)', d: 'd = √(4·Q/(π·v))' },
      example: { trova: 'v', Q: '40', d: '16' },
    }),
    {
      id: 'flu-continuita', topic: 'idrodinamica', title: 'Equazione di continuità',
      formula: ['A₁·v₁ = A₂·v₂ → v₂ = v₁·(d₁/d₂)²'], keywords: 'continuità restringimento',
      inputs: [{ k: 'v1', label: 'Velocità nella sezione 1 v₁', q: 'speed', u: 'm/s' }, { k: 'd1', label: 'Diametro sezione 1 d₁', q: 'lenSI', u: 'mm' }, { k: 'd2', label: 'Diametro sezione 2 d₂', q: 'lenSI', u: 'mm' }],
      example: { v1: '2', d1: '50', d2: '25' },
      run(v) { pos(v.d1, 'd₁'); pos(v.d2, 'd₂'); const v2 = v.v1 * Math.pow(v.d1 / v.d2, 2); return { res: [{ l: 'Velocità nella sezione 2', sym: 'v₂', val: v2, q: 'speed' }, { l: 'Portata', sym: 'Q', val: PI * v.d1 * v.d1 / 4 * v.v1, q: 'flow' }], steps: ['v₂ = v₁·(d₁/d₂)² = ' + fq(v2, 'speed')] }; },
    },
    {
      id: 'flu-bernoulli', topic: 'idrodinamica', title: 'Teorema di Bernoulli',
      formula: ['p₁ + ½·ρ·v₁² + ρ·g·z₁ = p₂ + ½·ρ·v₂² + ρ·g·z₂ (+ perdite)'], keywords: 'bernoulli energia fluido quota',
      inputs: [
        { k: 'rho', label: 'Densità ρ', q: 'density', u: 'kg/m³', def: '1000' },
        { k: 'p1', label: 'Pressione nel punto 1 p₁', q: 'pressure', u: 'bar' },
        { k: 'v1', label: 'Velocità nel punto 1 v₁', q: 'speed', u: 'm/s' },
        { k: 'z1', label: 'Quota del punto 1 z₁', q: 'lenSI', u: 'm', def: '0' },
        { k: 'v2', label: 'Velocità nel punto 2 v₂', q: 'speed', u: 'm/s' },
        { k: 'z2', label: 'Quota del punto 2 z₂', q: 'lenSI', u: 'm', def: '0' },
        { k: 'dp', label: 'Perdite di carico Δp', q: 'pressure', u: 'bar', optional: true },
        G_IN,
      ],
      example: { rho: '1000', p1: '3', v1: '2', z1: '0', v2: '8', z2: '1', g: '9.81' },
      run(v) {
        const loss = v.dp > 0 ? v.dp : 0;
        const p2 = v.p1 + 0.5 * v.rho * (v.v1 * v.v1 - v.v2 * v.v2) + v.rho * v.g * (v.z1 - v.z2) - loss;
        return { res: [{ l: 'Pressione nel punto 2', sym: 'p₂', val: p2, q: 'pressure' }], steps: ['p₂ = p₁ + ½ρ(v₁² − v₂²) + ρg(z₁ − z₂) − Δp = ' + fq(p2, 'pressure')] };
      },
    },
    {
      id: 'flu-reynolds', topic: 'idrodinamica', title: 'Numero di Reynolds',
      formula: ['Re = v·d / ν', 'Re < 2000 laminare ;  2000–4000 transizione ;  > 4000 turbolento'], keywords: 'reynolds regime laminare turbolento viscosità',
      inputs: [{ k: 'v', label: 'Velocità v', q: 'speed', u: 'm/s' }, { k: 'd', label: 'Diametro d', q: 'lenSI', u: 'mm' }, { k: 'nu', label: 'Viscosità cinematica ν', q: 'kvisc', u: 'mm²/s (cSt)', presets: ['1', '46'], hint: 'Acqua a 20 °C ≈ 1 mm²/s ; olio ISO VG 46 a 40 °C = 46 mm²/s' }],
      example: { v: '3', d: '16', nu: '46' },
      run(v) {
        pos(v.nu, 'ν');
        const Re = v.v * v.d / v.nu, reg = Re < 2000 ? 'laminare' : Re <= 4000 ? 'di transizione' : 'turbolento';
        return { res: [{ l: 'Numero di Reynolds', sym: 'Re', val: Re, q: 'none' }, { l: 'Regime', sym: '', text: reg }], steps: ['Re = v·d/ν = ' + fmt(v.v) + '·' + fmt(v.d) + '/' + fmt(v.nu) + ' = ' + fmt(Re)] };
      },
    },
    {
      id: 'flu-cilindro', topic: 'attuatori', title: 'Cilindro pneumatico o oleodinamico',
      formula: ['Spinta: F = p·π·D²/4·η', 'Ritorno (doppio effetto): F = p·π·(D² − d²)/4·η', 'Aria libera per ciclo: V = Vcil·(p + patm)/patm'],
      keywords: 'cilindro pistone stelo forza consumo aria attuatore pneumatica oleodinamica',
      inputs: [
        { k: 'D', label: 'Alesaggio D', q: 'length', u: 'mm' },
        { k: 'd', label: 'Diametro dello stelo d', q: 'length', u: 'mm' },
        { k: 'p', label: 'Pressione di lavoro p (relativa)', q: 'pressure', u: 'bar' },
        { k: 'eta', label: 'Rendimento η', q: 'none', u: '', def: '0.9' },
        { k: 'tipo', kind: 'select', label: 'Tipo', options: { de: 'Doppio effetto', se: 'Semplice effetto' } },
        { k: 'c', label: 'Corsa (per il consumo d’aria)', q: 'length', u: 'mm', optional: true },
        { k: 'nc', label: 'Cicli al minuto', q: 'none', u: '', optional: true },
      ],
      example: { D: '50', d: '20', p: '6', eta: '0.9', tipo: 'de', c: '200', nc: '10' },
      run(v) {
        pos(v.D, 'D'); if (!(v.d >= 0 && v.d < v.D)) throw new CalcError('d deve essere minore di D');
        const A1 = PI * v.D * v.D / 4, A2 = PI * (v.D * v.D - v.d * v.d) / 4; // mm²
        const pM = v.p / 1e6; // N/mm²
        const Fs = pM * A1 * v.eta, Fr = pM * A2 * v.eta;
        const res = [{ l: 'Forza di spinta', sym: 'F_s', val: Fs, q: 'force' }];
        const steps = ['A = π·D²/4 = ' + fq(A1, 'area'), 'F_s = p·A·η = ' + fmt(pM) + ' N/mm² · ' + fmt(A1) + ' · ' + fmt(v.eta) + ' = ' + fq(Fs, 'force')];
        if (v.tipo === 'de') { res.push({ l: 'Forza di ritorno', sym: 'F_r', val: Fr, q: 'force' }); steps.push('A_anulare = π·(D² − d²)/4 = ' + fq(A2, 'area') + ' ;  F_r = ' + fq(Fr, 'force')); }
        if (v.c > 0) {
          const Vc = (A1 + (v.tipo === 'de' ? A2 : 0)) * v.c * 1e-9; // m³
          const Vl = Vc * (v.p + PATM) / PATM;
          res.push({ l: 'Aria libera per ciclo', sym: 'V', val: Vl, q: 'volume' });
          steps.push('Volume geometrico per ciclo = ' + fmt(Vc * 1000) + ' L ;  aria libera = V·(p + patm)/patm = ' + fmt(Vl * 1000) + ' L');
          if (v.nc > 0) { res.push({ l: 'Consumo d’aria', sym: 'Q', val: Vl * v.nc / 60, q: 'flow' }); steps.push('Q = ' + fmt(Vl * 1000 * v.nc) + ' L/min (aria libera)'); }
        }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'flu-velcil', topic: 'attuatori', title: 'Velocità di un cilindro oleodinamico',
      formula: ['Uscita: v = Q / A ;  A = π·D²/4', 'Rientro: v = Q / (π·(D² − d²)/4)'], keywords: 'velocità stelo portata pompa',
      inputs: [{ k: 'Q', label: 'Portata Q', q: 'flow', u: 'L/min' }, { k: 'D', label: 'Alesaggio D', q: 'lenSI', u: 'mm' }, { k: 'd', label: 'Diametro stelo d', q: 'lenSI', u: 'mm' }],
      example: { Q: '20', D: '63', d: '36' },
      run(v) {
        pos(v.D, 'D'); if (!(v.d >= 0 && v.d < v.D)) throw new CalcError('d deve essere minore di D');
        const A1 = PI * v.D * v.D / 4, A2 = PI * (v.D * v.D - v.d * v.d) / 4;
        return { res: [{ l: 'Velocità in uscita', sym: 'v_u', val: v.Q / A1, q: 'speed' }, { l: 'Velocità in rientro', sym: 'v_r', val: v.Q / A2, q: 'speed' }], steps: ['v_u = Q/A = ' + fq(v.Q / A1, 'speed'), 'v_r = Q/A_anulare = ' + fq(v.Q / A2, 'speed')] };
      },
    },
    {
      id: 'flu-pompa', topic: 'attuatori', title: 'Potenza di una pompa',
      formula: ['P_idr = Q·Δp', 'P_ass = Q·Δp / η', 'Pompa per liquidi: Δp = ρ·g·H (prevalenza H)'], keywords: 'pompa potenza idraulica prevalenza',
      inputs: [{ k: 'Q', label: 'Portata Q', q: 'flow', u: 'L/min' }, { k: 'dp', label: 'Differenza di pressione Δp', q: 'pressure', u: 'bar' }, { k: 'eta', label: 'Rendimento globale η', q: 'none', u: '', def: '0.85' }],
      example: { Q: '40', dp: '150', eta: '0.85' },
      run(v) {
        pos(v.eta, 'η');
        const Pi = v.Q * v.dp;
        return { res: [{ l: 'Potenza idraulica', sym: 'P_idr', val: Pi, q: 'power' }, { l: 'Potenza assorbita', sym: 'P_ass', val: Pi / v.eta, q: 'power' }], steps: ['P_idr = Q·Δp = ' + fmt(v.Q) + ' m³/s · ' + fmt(v.dp) + ' Pa = ' + fq(Pi, 'power'), 'P_ass = P_idr/η = ' + fq(Pi / v.eta, 'power')] };
      },
    },

    /* ================= TERMODINAMICA ================= */
    formulaCalc({
      id: 'ter-gas', topic: 'gas', title: 'Equazione di stato dei gas perfetti',
      formula: ['p·V = m·R·T  (p assoluta, T in kelvin)', 'Aria: R = 287 J/(kg·K)'], keywords: 'gas perfetti equazione di stato aria',
      vars: [
        { k: 'p', sym: 'p', label: 'Pressione assoluta', q: 'pressure', u: 'bar' }, { k: 'V', sym: 'V', label: 'Volume', q: 'volume', u: 'dm³ (litri)' },
        { k: 'm', sym: 'm', label: 'Massa', q: 'mass', u: 'kg' }, { k: 'R', sym: 'R', label: 'Costante del gas', q: 'rgas', u: 'J/(kg·K)', def: '287', presets: ['287', '297', '260', '189'] },
        { k: 'T', sym: 'T', label: 'Temperatura', q: 'tempK', u: '°C' },
      ],
      solve: { p: v => v.m * v.R * v.T / v.V, V: v => v.m * v.R * v.T / v.p, m: v => v.p * v.V / (v.R * v.T), T: v => v.p * v.V / (v.m * v.R) },
      expr: { p: 'p = m·R·T/V', V: 'V = m·R·T/p', m: 'm = p·V/(R·T)', T: 'T = p·V/(m·R)' },
      example: { trova: 'm', p: '7', V: '50', R: '287', T: '20' },
      note: 'R: aria 287, azoto 297, ossigeno 260, CO₂ 189 J/(kg·K).',
    }),
    {
      id: 'ter-trasf', topic: 'gas', title: 'Trasformazioni dei gas',
      formula: ['Isoterma: p·V = cost ;  L = p₁V₁·ln(V₂/V₁)', 'Isobara: V/T = cost ;  L = p·(V₂ − V₁)', 'Isocora: p/T = cost ;  L = 0', 'Adiabatica: p·V^k = cost ;  T·V^(k−1) = cost ;  L = (p₁V₁ − p₂V₂)/(k − 1)', 'Politropica: come l’adiabatica con n al posto di k'],
      keywords: 'isoterma isobara isocora adiabatica politropica compressione espansione lavoro',
      inputs: [
        { k: 'tipo', kind: 'select', label: 'Trasformazione', options: { isot: 'Isoterma', isob: 'Isobara', isoc: 'Isocora', adia: 'Adiabatica', poli: 'Politropica' } },
        { k: 'p1', label: 'Pressione iniziale p₁ (assoluta)', q: 'pressure', u: 'bar' },
        { k: 'V1', label: 'Volume iniziale V₁', q: 'volume', u: 'dm³ (litri)' },
        { k: 'T1', label: 'Temperatura iniziale T₁', q: 'tempK', u: '°C' },
        { k: 'V2', label: 'Volume finale V₂', q: 'volume', u: 'dm³ (litri)', show: v => v.tipo !== 'isoc' },
        { k: 'T2', label: 'Temperatura finale T₂', q: 'tempK', u: '°C', show: v => v.tipo === 'isoc' },
        { k: 'k', label: 'Esponente k (aria 1,4)', q: 'none', u: '', def: '1.4', show: v => v.tipo === 'adia' },
        { k: 'n', label: 'Esponente della politropica n', q: 'none', u: '', show: v => v.tipo === 'poli' },
      ],
      example: { tipo: 'adia', p1: '1', V1: '1', T1: '20', V2: '0.1', k: '1.4' },
      run(v) {
        pos(v.p1, 'p₁'); pos(v.V1, 'V₁'); pos(v.T1, 'T₁ (in K)');
        let p2, V2, T2, L; const steps = [];
        switch (v.tipo) {
          case 'isot': pos(v.V2, 'V₂'); V2 = v.V2; p2 = v.p1 * v.V1 / V2; T2 = v.T1; L = v.p1 * v.V1 * Math.log(V2 / v.V1); steps.push('p₂ = p₁·V₁/V₂', 'L = p₁·V₁·ln(V₂/V₁)'); break;
          case 'isob': pos(v.V2, 'V₂'); V2 = v.V2; p2 = v.p1; T2 = v.T1 * V2 / v.V1; L = v.p1 * (V2 - v.V1); steps.push('T₂ = T₁·V₂/V₁', 'L = p·(V₂ − V₁)'); break;
          case 'isoc': pos(v.T2, 'T₂ (in K)'); V2 = v.V1; T2 = v.T2; p2 = v.p1 * T2 / v.T1; L = 0; steps.push('p₂ = p₁·T₂/T₁', 'L = 0'); break;
          default: {
            const k = v.tipo === 'adia' ? v.k : v.n; pos(v.V2, 'V₂'); if (!(k > 0) || k === 1) throw new CalcError('Esponente non valido');
            V2 = v.V2; p2 = v.p1 * Math.pow(v.V1 / V2, k); T2 = v.T1 * Math.pow(v.V1 / V2, k - 1); L = (v.p1 * v.V1 - p2 * V2) / (k - 1);
            steps.push('p₂ = p₁·(V₁/V₂)^' + fmt(k), 'T₂ = T₁·(V₁/V₂)^' + fmt(k - 1), 'L = (p₁V₁ − p₂V₂)/(' + fmt(k) + ' − 1)');
          }
        }
        steps.push('p₂ = ' + fq(p2, 'pressure') + ' ;  V₂ = ' + fq(V2, 'volume') + ' ;  T₂ = ' + fmt(T2) + ' K = ' + fmt(T2 - 273.15) + ' °C', 'L = ' + fq(L, 'energy') + (L < 0 ? ' (lavoro speso: compressione)' : L > 0 ? ' (lavoro fatto dal gas: espansione)' : ''));
        return { res: [{ l: 'Pressione finale', sym: 'p₂', val: p2, q: 'pressure' }, { l: 'Volume finale', sym: 'V₂', val: V2, q: 'volume' }, { l: 'Temperatura finale', sym: 'T₂', val: T2, q: 'tempK' }, { l: 'Lavoro', sym: 'L', val: L, q: 'energy' }], steps: steps };
      },
    },
    {
      id: 'ter-calore', topic: 'calore', title: 'Calore sensibile',
      formula: ['Q = m·c·ΔT', 'Potenza termica: Φ = Q / t'], keywords: 'calore specifico riscaldamento energia termica',
      inputs: [
        { k: 'm', label: 'Massa m', q: 'mass', u: 'kg' },
        { k: 'c', label: 'Calore specifico c', q: 'cspec', u: 'J/(kg·K)', presets: ['4186', '460', '900', '385'], hint: 'Acqua 4186 ; acciaio ≈ 460 ; alluminio ≈ 900 ; rame ≈ 385 J/(kg·K)' },
        { k: 'dT', label: 'Variazione di temperatura ΔT', q: 'dtemp', u: 'K (= °C di differenza)' },
        { k: 't', label: 'Tempo t (per la potenza)', q: 'time', u: 'min', optional: true },
      ],
      example: { m: '10', c: '4186', dT: '40', t: '30' },
      run(v) {
        const Q = v.m * v.c * v.dT;
        const res = [{ l: 'Calore', sym: 'Q', val: Q, q: 'energy' }], steps = ['Q = m·c·ΔT = ' + fmt(v.m) + '·' + fmt(v.c) + '·' + fmt(v.dT) + ' = ' + fq(Q, 'energy')];
        if (v.t > 0) { res.push({ l: 'Potenza termica', sym: 'Φ', val: Q / v.t, q: 'power' }); steps.push('Φ = Q/t = ' + fq(Q / v.t, 'power')); }
        return { res: res, steps: steps };
      },
    },
    {
      id: 'ter-miscela', topic: 'calore', title: 'Temperatura di equilibrio (mescolamento)',
      formula: ['Te = (m₁c₁T₁ + m₂c₂T₂) / (m₁c₁ + m₂c₂)'], keywords: 'equilibrio termico calorimetro tempra',
      inputs: [
        { k: 'm1', label: 'Massa 1 m₁', q: 'mass', u: 'kg' }, { k: 'c1', label: 'Calore specifico 1 c₁', q: 'cspec', u: 'J/(kg·K)', presets: ['4186', '460'] }, { k: 'T1', label: 'Temperatura 1 T₁', q: 'tempK', u: '°C' },
        { k: 'm2', label: 'Massa 2 m₂', q: 'mass', u: 'kg' }, { k: 'c2', label: 'Calore specifico 2 c₂', q: 'cspec', u: 'J/(kg·K)', presets: ['4186', '460'] }, { k: 'T2', label: 'Temperatura 2 T₂', q: 'tempK', u: '°C' },
      ],
      example: { m1: '2', c1: '460', T1: '850', m2: '50', c2: '4186', T2: '20' },
      run(v) {
        const a = v.m1 * v.c1, b = v.m2 * v.c2; pos(a + b, 'm·c');
        const Te = (a * v.T1 + b * v.T2) / (a + b);
        return { res: [{ l: 'Temperatura di equilibrio', sym: 'Te', val: Te, q: 'tempK' }], steps: ['Te = (m₁c₁T₁ + m₂c₂T₂)/(m₁c₁ + m₂c₂) = ' + fmt(Te) + ' K = ' + fmt(Te - 273.15) + ' °C (senza cambiamenti di stato e dispersioni)'] };
      },
    },
    {
      id: 'ter-cicli', topic: 'cicli', title: 'Rendimenti ideali: Carnot, Otto, Diesel',
      formula: ['Carnot: η = 1 − Tf/Tc', 'Otto: η = 1 − 1/ρ^(k−1)', 'Diesel: η = 1 − (1/ρ^(k−1))·(τ^k − 1)/(k·(τ − 1))', 'ρ = rapporto di compressione ;  τ = rapporto di combustione (V₃/V₂)'],
      keywords: 'rendimento ciclo motore benzina diesel carnot',
      inputs: [
        { k: 'c', kind: 'select', label: 'Ciclo', options: { carnot: 'Carnot', otto: 'Otto (benzina)', diesel: 'Diesel' } },
        { k: 'Tc', label: 'Temperatura sorgente calda Tc', q: 'tempK', u: '°C', show: v => v.c === 'carnot' },
        { k: 'Tf', label: 'Temperatura sorgente fredda Tf', q: 'tempK', u: '°C', show: v => v.c === 'carnot' },
        { k: 'r', label: 'Rapporto di compressione ρ', q: 'none', u: '', show: v => v.c !== 'carnot' },
        { k: 'tau', label: 'Rapporto di combustione τ', q: 'none', u: '', show: v => v.c === 'diesel' },
        { k: 'k', label: 'Esponente adiabatico k', q: 'none', u: '', def: '1.4', show: v => v.c !== 'carnot' },
      ],
      example: { c: 'otto', r: '10', k: '1.4' },
      run(v) {
        let eta, s;
        if (v.c === 'carnot') { pos(v.Tc, 'Tc'); eta = 1 - v.Tf / v.Tc; s = 'η = 1 − Tf/Tc = 1 − ' + fmt(v.Tf) + '/' + fmt(v.Tc) + ' (in K)'; }
        else if (v.c === 'otto') { pos(v.r, 'ρ'); eta = 1 - 1 / Math.pow(v.r, v.k - 1); s = 'η = 1 − 1/' + fmt(v.r) + '^' + fmt(v.k - 1); }
        else { pos(v.r, 'ρ'); if (!(v.tau > 1)) throw new CalcError('τ deve essere maggiore di 1'); eta = 1 - (1 / Math.pow(v.r, v.k - 1)) * (Math.pow(v.tau, v.k) - 1) / (v.k * (v.tau - 1)); s = 'η = 1 − (1/ρ^(k−1))·(τ^k − 1)/(k(τ − 1))'; }
        return { res: [{ l: 'Rendimento ideale', sym: 'η', val: eta, q: 'none' }, { l: 'In percentuale', sym: 'η', val: eta * 100, q: 'percent' }], steps: [s + ' = ' + fmt(eta, 4)] };
      },
    },
    {
      id: 'ter-motore', topic: 'cicli', title: 'Motore alternativo: cilindrata, potenza, coppia',
      formula: ['V = π·D²/4 · c · z', 'P = pme · V · n / (60·k)  (k = 2 per 4 tempi, 1 per 2 tempi)', 'M = P / ω'],
      keywords: 'cilindrata alesaggio corsa pressione media effettiva motore endotermico',
      inputs: [
        { k: 'D', label: 'Alesaggio D', q: 'lenSI', u: 'mm' }, { k: 'c', label: 'Corsa c', q: 'lenSI', u: 'mm' }, { k: 'z', label: 'Numero di cilindri z', q: 'none', u: '' },
        { k: 'tempi', kind: 'select', label: 'Ciclo', options: { '2': '4 tempi', '1': '2 tempi' } },
        { k: 'n', label: 'Velocità n', q: 'omega', u: 'giri/min', optional: true },
        { k: 'pme', label: 'Pressione media effettiva pme', q: 'pressure', u: 'bar', optional: true },
      ],
      example: { D: '80', c: '90', z: '4', tempi: '2', n: '5500', pme: '10' },
      run(v) {
        pos(v.D, 'D'); pos(v.c, 'c'); pos(v.z, 'z');
        const V = PI * v.D * v.D / 4 * v.c * v.z;
        const res = [{ l: 'Cilindrata totale', sym: 'V', val: V, q: 'volume' }, { l: 'In cm³', sym: 'V', text: fmt(V * 1e6) + ' cm³' }];
        const steps = ['V = π·D²/4·c·z = ' + fmt(V * 1e6) + ' cm³'];
        if (v.n > 0) {
          const cm = 2 * v.c * (v.n / RPM) / 60;
          res.push({ l: 'Velocità media del pistone', sym: 'vm', val: cm, q: 'speed' }); steps.push('vm = 2·c·n/60 = ' + fq(cm, 'speed'));
          if (v.pme > 0) {
            const k = Number(v.tempi), P = v.pme * V * (v.n / RPM) / (60 * k), M = P / v.n;
            res.push({ l: 'Potenza', sym: 'P', val: P, q: 'power' }, { l: 'Coppia', sym: 'M', val: M, q: 'torque' });
            steps.push('P = pme·V·n/(60·' + k + ') = ' + fq(P, 'power'), 'M = P/ω = ' + fq(M, 'torque'));
          }
        }
        return { res: res, steps: steps };
      },
    },
  ]);
})(typeof module !== 'undefined' && module.exports ? require('../core.js') : window.Core);
