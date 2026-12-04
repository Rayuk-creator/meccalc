/* Resistenza dei materiali: torsione, carico di punta, sollecitazioni composte, recipienti in pressione.
   Unità interne: N, mm, MPa, N·mm. */
(function (C) {
  'use strict';
  const { fmt, fq, CalcError, verdict, formulaCalc } = C;
  const RM = 'Resistenza dei materiali';
  const PI = Math.PI;

  C.addTopics([
    { id: 'torsione', label: 'Torsione', area: RM },
    { id: 'punta', label: 'Carico di punta', area: RM },
    { id: 'composte', label: 'Sollecitazioni composte', area: RM },
    { id: 'recipienti', label: 'Recipienti in pressione', area: RM },
  ]);

  const G_HINT = 'Acciaio: G = E/(2·(1+ν)) ≈ 80 000–81 000 MPa (ν = 0,3)';
  const E_PRESETS = ['206000', '210000'];
  const VINCOLI = {
    '2': 'Incastro – estremo libero (β = 2)',
    '1': 'Cerniera – cerniera (β = 1)',
    '0.7': 'Incastro – cerniera (β = 0,7)',
    '0.5': 'Incastro – incastro (β = 0,5)',
  };
  const pos = (x, name) => { if (!(x > 0)) throw new CalcError(name + ' deve essere maggiore di zero'); };

  C.addCalcs([
    /* ---------------- TORSIONE ---------------- */
    {
      id: 'tor-verifica', topic: 'torsione', title: 'Verifica a torsione (sezioni circolari)',
      formula: ['τmax = Mt / Wt', 'Wt = π·d³/16 (cerchio) ;  Wt = π·(D⁴ − d⁴)/(16·D) (tubo)', 'θ = Mt·l / (G·Jp)  angolo di torsione'],
      keywords: 'albero momento torcente angolo rotazione',
      inputs: [
        { k: 'Mt', label: 'Momento torcente Mt', q: 'moment', u: 'N·m' },
        { k: 'sec', kind: 'section', label: 'Sezione', shapes: ['cerchio', 'tubo'] },
        { k: 'amm', label: 'τamm', q: 'stress', u: 'MPa', optional: true },
        { k: 'l', label: 'Lunghezza l (per l’angolo di torsione)', q: 'length', u: 'mm', optional: true },
        { k: 'G', label: 'Modulo di elasticità tangenziale G', q: 'stress', u: 'MPa', def: '80000', presets: ['80000', '81000'], optional: true, hint: G_HINT },
      ],
      example: { Mt: '500', sec: { shape: 'cerchio', d: '40' }, amm: '60', l: '1000', G: '80000' },
      run(v) {
        const s = v.sec, Mt = Math.abs(v.Mt);
        const tau = Mt / s.Wt;
        const steps = [s.steps.Wt, 'τmax = Mt / Wt = ' + fq(Mt, 'moment') + ' / ' + fq(s.Wt, 'modulus') + ' = ' + fq(tau, 'stress')];
        const res = [
          { l: 'Modulo di resistenza a torsione', sym: 'Wt', val: s.Wt, q: 'modulus' },
          { l: 'Momento d’inerzia polare', sym: 'Jp', val: s.Jp, q: 'inertia' },
          { l: 'Tensione tangenziale massima', sym: 'τmax', val: tau, q: 'stress' },
        ];
        if (v.G > 0) {
          steps.push(s.steps.Jp);
          const thm = Mt / (v.G * s.Jp) * 1000; // rad al metro
          steps.push('θ′ = Mt / (G·Jp) = ' + fmt(thm) + ' rad/m = ' + fmt(thm * 180 / PI) + ' °/m');
          res.push({ l: 'Angolo di torsione unitario', sym: 'θ′', text: fmt(thm * 180 / PI) + ' °/m  (' + fmt(thm) + ' rad/m)' });
          if (v.l > 0) {
            const th = Mt * v.l / (v.G * s.Jp);
            steps.push('θ = Mt·l / (G·Jp) = ' + fq(Mt, 'moment') + ' · ' + fq(v.l, 'length') + ' / (' + fq(v.G, 'stress') + ' · ' + fq(s.Jp, 'inertia') + ') = ' + fmt(th) + ' rad = ' + fmt(th * 180 / PI) + '°');
            res.push({ l: 'Angolo di torsione', sym: 'θ', text: fmt(th * 180 / PI) + ' °  (' + fmt(th) + ' rad)' });
          }
        }
        return { res: res, steps: steps, check: verdict(tau, v.amm, 'τmax', 'τamm') };
      },
    },
    {
      id: 'tor-dim', topic: 'torsione', title: 'Dimensionamento a torsione (resistenza)',
      formula: ['Wt,min = Mt / τamm', 'Cerchio: d = ∛(16·Mt / (π·τamm))', 'Tubo: D = ∛(16·Mt / (π·τamm·(1 − k⁴))), k = d/D'],
      keywords: 'albero diametro',
      inputs: [
        { k: 'Mt', label: 'Momento torcente Mt', q: 'moment', u: 'N·m' },
        { k: 'amm', label: 'τamm', q: 'stress', u: 'MPa' },
        { k: 'forma', kind: 'select', label: 'Forma', options: { cerchio: 'Albero pieno', tubo_k: 'Albero cavo con rapporto d/D noto' } },
        { k: 'kt', label: 'Rapporto d/D (minore di 1)', q: 'none', u: '', show: v => v.forma === 'tubo_k' },
      ],
      example: { Mt: '500', amm: '60', forma: 'cerchio' },
      run(v) {
        pos(v.amm, 'τamm');
        const Mt = Math.abs(v.Mt), W = Mt / v.amm;
        const steps = ['Wt,min = Mt / τamm = ' + fq(Mt, 'moment') + ' / ' + fq(v.amm, 'stress') + ' = ' + fq(W, 'modulus')];
        const res = [{ l: 'Modulo di resistenza minimo', sym: 'Wt,min', val: W, q: 'modulus' }];
        if (v.forma === 'cerchio') {
          const d = Math.cbrt(16 * W / PI);
          steps.push('d_min = ∛(16·Wt/π) = ' + fq(d, 'length'));
          res.push({ l: 'Diametro minimo', sym: 'd_min', val: d, q: 'length' });
        } else {
          if (!(v.kt > 0 && v.kt < 1)) throw new CalcError('Il rapporto d/D deve essere compreso tra 0 e 1');
          const D = Math.cbrt(16 * W / (PI * (1 - Math.pow(v.kt, 4))));
          steps.push('D_min = ∛(16·Wt / (π·(1 − k⁴))) = ' + fq(D, 'length') + ' ;  d = k·D = ' + fq(v.kt * D, 'length'));
          res.push({ l: 'Diametro esterno minimo', sym: 'D_min', val: D, q: 'length' }, { l: 'Diametro interno', sym: 'd', val: v.kt * D, q: 'length' });
        }
        steps.push('Arrotonda per eccesso al diametro unificato.');
        return { res: res, steps: steps };
      },
    },
    {
      id: 'tor-rigid', topic: 'torsione', title: 'Dimensionamento a rigidezza torsionale',
      formula: ['θ′ = Mt / (G·Jp) ≤ θ′amm', 'd = ⁴√(32·Mt / (π·G·θ′amm))  (θ′ in rad/mm)'],
      keywords: 'albero angolo torsione deformazione',
      inputs: [
        { k: 'Mt', label: 'Momento torcente Mt', q: 'moment', u: 'N·m' },
        { k: 'G', label: 'G', q: 'stress', u: 'MPa', def: '80000', presets: ['80000', '81000'], hint: G_HINT },
        { k: 'th', label: 'Angolo ammissibile θ′amm in gradi al metro (°/m)', q: 'none', u: '', def: '0.25', hint: 'Valore usuale per alberi di trasmissione: 0,25 °/m' },
      ],
      example: { Mt: '500', G: '80000', th: '0.25' },
      run(v) {
        pos(v.G, 'G'); pos(v.th, 'θ′amm');
        const Mt = Math.abs(v.Mt);
        const thr = v.th * PI / 180 / 1000; // rad/mm
        const d = Math.pow(32 * Mt / (PI * v.G * thr), 0.25);
        return {
          res: [{ l: 'Diametro minimo', sym: 'd_min', val: d, q: 'length' }],
          steps: [
            'θ′amm = ' + fmt(v.th) + ' °/m = ' + fmt(v.th) + '·π/180/1000 = ' + fmt(thr) + ' rad/mm',
            'd_min = ⁴√(32·Mt / (π·G·θ′amm)) = ⁴√(32 · ' + fmt(Mt) + ' / (π · ' + fmt(v.G) + ' · ' + fmt(thr) + ')) = ' + fq(d, 'length'),
            'Confronta con il diametro a resistenza e scegli il maggiore.',
          ],
        };
      },
    },
    formulaCalc({
      id: 'tor-potenza', topic: 'torsione', title: 'Momento torcente da potenza e giri',
      formula: ['P = Mt · ω', 'ω = 2·π·n / 60', 'Mt [N·m] = 9549,3 · P [kW] / n [giri/min]'],
      keywords: 'potenza coppia giri motore',
      vars: [
        { k: 'P', sym: 'P', label: 'Potenza', q: 'power', u: 'kW' },
        { k: 'Mt', sym: 'Mt', label: 'Momento torcente', q: 'torque', u: 'N·m' },
        { k: 'n', sym: 'n', label: 'Velocità di rotazione', q: 'omega', u: 'giri/min' },
      ],
      solve: { P: v => v.Mt * v.n, Mt: v => v.P / v.n, n: v => v.P / v.Mt },
      expr: { P: 'P = Mt · ω', Mt: 'Mt = P / ω', n: 'ω = P / Mt' },
      example: { trova: 'Mt', P: '7.5', n: '1450' },
    }),

    /* ---------------- CARICO DI PUNTA ---------------- */
    {
      id: 'pun-eulero', topic: 'punta', title: 'Carico di punta – formula di Eulero',
      formula: ['l₀ = β·l ;  ρmin = √(Jmin/A) ;  λ = l₀/ρmin', 'Ncr = π²·E·Jmin / l₀²', 'σcr = Ncr / A = π²·E / λ²', 'Eulero vale se λ ≥ λlim = π·√(E/σp)'],
      keywords: 'snellezza instabilità asta compressa eulero',
      note: 'Per aste tozze (λ < λlim) la formula di Eulero non vale: usa il metodo con le curve di instabilità (NTC 2018 / EC3).',
      inputs: [
        { k: 'l', label: 'Lunghezza dell’asta l', q: 'length', u: 'mm' },
        { k: 'beta', kind: 'select', label: 'Vincoli', options: VINCOLI },
        { k: 'E', label: 'Modulo di elasticità E', q: 'stress', u: 'MPa', def: '210000', presets: E_PRESETS },
        { k: 'sec', kind: 'section', label: 'Sezione', noArea: true },
        { k: 'N', label: 'Carico di compressione N', q: 'force', u: 'N', optional: true },
        { k: 'nu', label: 'Coefficiente di sicurezza ν', q: 'none', u: '', optional: true },
        { k: 'sp', label: 'Limite di proporzionalità σp', q: 'stress', u: 'MPa', optional: true, hint: 'Serve per controllare se vale Eulero (λ ≥ λlim)' },
      ],
      example: { l: '2000', beta: '1', E: '210000', sec: { shape: 'cerchio', d: '40' }, N: '20000', nu: '3', sp: '200' },
      run(v) {
        pos(v.l, 'l'); pos(v.E, 'E');
        const s = v.sec, b = Number(v.beta);
        const l0 = b * v.l, rho = Math.sqrt(s.Jmin / s.A), lam = l0 / rho;
        const Ncr = PI * PI * v.E * s.Jmin / (l0 * l0), scr = Ncr / s.A;
        const steps = [
          s.steps[0], 'Jmin = ' + fq(s.Jmin, 'inertia'),
          'l₀ = β·l = ' + fmt(b) + ' · ' + fq(v.l, 'length') + ' = ' + fq(l0, 'length'),
          'ρmin = √(Jmin/A) = ' + fq(rho, 'length'),
          'λ = l₀/ρmin = ' + fmt(l0) + ' / ' + fmt(rho) + ' = ' + fmt(lam, 4),
          'Ncr = π²·E·Jmin / l₀² = π² · ' + fmt(v.E) + ' · ' + fmt(s.Jmin) + ' / ' + fmt(l0) + '² = ' + fq(Ncr, 'force'),
          'σcr = Ncr / A = ' + fq(scr, 'stress'),
        ];
        const res = [
          { l: 'Lunghezza libera di inflessione', sym: 'l₀', val: l0, q: 'length' },
          { l: 'Raggio d’inerzia minimo', sym: 'ρmin', val: rho, q: 'length' },
          { l: 'Snellezza', sym: 'λ', val: lam, q: 'none' },
          { l: 'Carico critico euleriano', sym: 'Ncr', val: Ncr, q: 'force' },
          { l: 'Tensione critica', sym: 'σcr', val: scr, q: 'stress' },
        ];
        let check = null;
        const notes = [];
        if (v.sp > 0) {
          const ll = PI * Math.sqrt(v.E / v.sp);
          steps.push('λlim = π·√(E/σp) = π·√(' + fmt(v.E) + '/' + fmt(v.sp) + ') = ' + fmt(ll, 4));
          res.push({ l: 'Snellezza limite', sym: 'λlim', val: ll, q: 'none' });
          notes.push(lam >= ll ? 'λ ≥ λlim: la formula di Eulero è applicabile.' : 'ATTENZIONE: λ < λlim, la formula di Eulero NON è applicabile (asta tozza).');
        }
        if (v.N > 0 && v.nu > 0) {
          const Nam = Ncr / v.nu;
          steps.push('N_amm = Ncr / ν = ' + fq(Ncr, 'force') + ' / ' + fmt(v.nu) + ' = ' + fq(Nam, 'force'));
          res.push({ l: 'Carico ammissibile', sym: 'N_amm', val: Nam, q: 'force' });
          const ok = v.N <= Nam;
          check = { ok: ok, text: (ok ? 'VERIFICATA: ' : 'NON VERIFICATA: ') + 'N = ' + fq(v.N, 'force') + (ok ? ' ≤ ' : ' > ') + 'N_amm = ' + fq(Nam, 'force') + '  (sfruttamento ' + fmt(v.N / Nam * 100, 3) + ' %)' };
        }
        if (notes.length) {
          const t = notes.join('\n');
          check = check ? { ok: check.ok && lam >= PI * Math.sqrt(v.E / v.sp), text: check.text + '\n' + t } : { ok: notes[0].indexOf('ATTENZIONE') < 0, text: t };
        }
        return { res: res, steps: steps, check: check };
      },
    },
    {
      id: 'pun-ntc', topic: 'punta', title: 'Carico di punta – NTC 2018 / Eurocodice 3 (curve di instabilità)',
      formula: ['λ̄ = √(A·fyk / Ncr)', 'Φ = 0,5·[1 + α·(λ̄ − 0,2) + λ̄²]', 'χ = 1 / (Φ + √(Φ² − λ̄²)) ≤ 1', 'Nb,Rd = χ·A·fyk / γM1 ;  verifica NEd ≤ Nb,Rd'],
      keywords: 'instabilità chi eurocodice ntc snellezza adimensionale omega',
      note: 'Metodo delle NTC 2018 (§4.2.4.1.3.1) e dell’EN 1993-1-1 (§6.3.1). γM1 = 1,05 in Italia (1,00 nell’EC3 senza appendice nazionale). La curva dipende dal tipo di sezione: tubi laminati a caldo curva a, tubi formati a freddo curva c, profili IPE/HE secondo la tabella 4.2.VIII.',
      inputs: [
        { k: 'N', label: 'Carico di compressione di progetto NEd', q: 'force', u: 'N' },
        { k: 'fy', label: 'Tensione di snervamento fyk', q: 'stress', u: 'MPa', presets: ['235', '275', '355'] },
        { k: 'l', label: 'Lunghezza dell’asta l', q: 'length', u: 'mm' },
        { k: 'beta', kind: 'select', label: 'Vincoli', options: VINCOLI },
        { k: 'sec', kind: 'section', label: 'Sezione', noArea: true },
        { k: 'curva', kind: 'select', label: 'Curva di instabilità', options: { a0: 'a0 (α = 0,13)', a: 'a (α = 0,21)', b: 'b (α = 0,34)', c: 'c (α = 0,49)', d: 'd (α = 0,76)' } },
        { k: 'E', label: 'E', q: 'stress', u: 'MPa', def: '210000', presets: E_PRESETS },
        { k: 'g', label: 'γM1', q: 'none', u: '', def: '1.05' },
      ],
      example: { N: '60000', fy: '235', l: '2000', beta: '1', sec: { shape: 'tubo', D: '60', d: '50' }, curva: 'a', E: '210000', g: '1.05' },
      run(v) {
        pos(v.fy, 'fyk'); pos(v.l, 'l'); pos(v.E, 'E'); pos(v.g, 'γM1');
        const AL = { a0: 0.13, a: 0.21, b: 0.34, c: 0.49, d: 0.76 };
        const s = v.sec, b = Number(v.beta), alpha = AL[v.curva];
        const l0 = b * v.l;
        const Ncr = PI * PI * v.E * s.Jmin / (l0 * l0);
        const lb = Math.sqrt(s.A * v.fy / Ncr);
        const Phi = 0.5 * (1 + alpha * (lb - 0.2) + lb * lb);
        const chi = Math.min(1, 1 / (Phi + Math.sqrt(Phi * Phi - lb * lb)));
        const Nb = chi * s.A * v.fy / v.g;
        const steps = [
          s.steps[0], 'Jmin = ' + fq(s.Jmin, 'inertia'),
          'l₀ = β·l = ' + fq(l0, 'length') + ' ;  λ = l₀/ρmin = ' + fmt(l0 / Math.sqrt(s.Jmin / s.A), 4),
          'Ncr = π²·E·Jmin / l₀² = ' + fq(Ncr, 'force'),
          'λ̄ = √(A·fyk/Ncr) = √(' + fmt(s.A) + ' · ' + fmt(v.fy) + ' / ' + fmt(Ncr) + ') = ' + fmt(lb, 4),
          'Φ = 0,5·[1 + ' + fmt(alpha) + '·(' + fmt(lb, 4) + ' − 0,2) + ' + fmt(lb, 4) + '²] = ' + fmt(Phi, 4),
          'χ = 1 / (Φ + √(Φ² − λ̄²)) = ' + fmt(chi, 4) + (chi === 1 ? ' (limitato a 1)' : ''),
          'Nb,Rd = χ·A·fyk / γM1 = ' + fmt(chi, 4) + ' · ' + fmt(s.A) + ' · ' + fmt(v.fy) + ' / ' + fmt(v.g) + ' = ' + fq(Nb, 'force'),
        ];
        if (lb <= 0.2) steps.push('λ̄ ≤ 0,2: gli effetti dell’instabilità si possono trascurare.');
        const ok = Math.abs(v.N) <= Nb;
        return {
          res: [
            { l: 'Carico critico', sym: 'Ncr', val: Ncr, q: 'force' },
            { l: 'Snellezza adimensionale', sym: 'λ̄', val: lb, q: 'none' },
            { l: 'Coefficiente di riduzione', sym: 'χ', val: chi, q: 'none' },
            { l: 'Resistenza all’instabilità', sym: 'Nb,Rd', val: Nb, q: 'force' },
          ],
          steps: steps,
          check: { ok: ok, text: (ok ? 'VERIFICATA: ' : 'NON VERIFICATA: ') + 'NEd = ' + fq(Math.abs(v.N), 'force') + (ok ? ' ≤ ' : ' > ') + 'Nb,Rd = ' + fq(Nb, 'force') + '  (sfruttamento ' + fmt(Math.abs(v.N) / Nb * 100, 3) + ' %)' },
        };
      },
    },

    /* ---------------- SOLLECITAZIONI COMPOSTE ---------------- */
    {
      id: 'com-fletor', topic: 'composte', title: 'Flessione e torsione (alberi) – verifica',
      formula: ['Mid = √(Mf² + 0,75·Mt²)  (von Mises)', 'Mid = √(Mf² + Mt²)  (Guest–Tresca)', 'σid = Mid / Wf ≤ σamm'],
      keywords: 'albero momento ideale tensione ideale',
      inputs: [
        { k: 'Mf', label: 'Momento flettente Mf', q: 'moment', u: 'N·m' },
        { k: 'Mt', label: 'Momento torcente Mt', q: 'moment', u: 'N·m' },
        { k: 'sec', kind: 'section', label: 'Sezione', shapes: ['cerchio', 'tubo'] },
        { k: 'crit', kind: 'select', label: 'Criterio di resistenza', options: { vm: 'von Mises (Huber–Hencky)', gt: 'Guest–Tresca (tensione tangenziale massima)' } },
        { k: 'amm', label: 'σamm', q: 'stress', u: 'MPa', optional: true },
      ],
      example: { Mf: '400', Mt: '500', sec: { shape: 'cerchio', d: '45' }, crit: 'vm', amm: '120' },
      run(v) {
        const s = v.sec, Mf = Math.abs(v.Mf), Mt = Math.abs(v.Mt);
        const c = v.crit === 'vm' ? 0.75 : 1;
        const Mid = Math.sqrt(Mf * Mf + c * Mt * Mt);
        const sid = Mid / s.W;
        return {
          res: [
            { l: 'Momento ideale', sym: 'Mid', val: Mid, q: 'moment' },
            { l: 'Tensione di flessione', sym: 'σ', val: Mf / s.W, q: 'stress' },
            { l: 'Tensione di torsione', sym: 'τ', val: Mt / s.Wt, q: 'stress' },
            { l: 'Tensione ideale', sym: 'σid', val: sid, q: 'stress' },
          ],
          steps: [
            s.steps.W,
            'Mid = √(Mf² + ' + (c === 1 ? '' : '0,75·') + 'Mt²) = √(' + fmt(Mf) + '² + ' + (c === 1 ? '' : '0,75·') + fmt(Mt) + '²) = ' + fq(Mid, 'moment'),
            'σid = Mid / Wf = ' + fq(Mid, 'moment') + ' / ' + fq(s.W, 'modulus') + ' = ' + fq(sid, 'stress'),
          ],
          check: verdict(sid, v.amm, 'σid', 'σamm'),
        };
      },
    },
    {
      id: 'com-fletor-dim', topic: 'composte', title: 'Flessione e torsione (alberi) – dimensionamento',
      formula: ['Mid = √(Mf² + 0,75·Mt²)', 'd = ∛(32·Mid / (π·σamm))'],
      keywords: 'albero diametro momento ideale',
      inputs: [
        { k: 'Mf', label: 'Momento flettente Mf', q: 'moment', u: 'N·m' },
        { k: 'Mt', label: 'Momento torcente Mt', q: 'moment', u: 'N·m' },
        { k: 'crit', kind: 'select', label: 'Criterio di resistenza', options: { vm: 'von Mises (Huber–Hencky)', gt: 'Guest–Tresca' } },
        { k: 'amm', label: 'σamm', q: 'stress', u: 'MPa' },
      ],
      example: { Mf: '400', Mt: '500', crit: 'vm', amm: '120' },
      run(v) {
        pos(v.amm, 'σamm');
        const Mf = Math.abs(v.Mf), Mt = Math.abs(v.Mt), c = v.crit === 'vm' ? 0.75 : 1;
        const Mid = Math.sqrt(Mf * Mf + c * Mt * Mt);
        const d = Math.cbrt(32 * Mid / (PI * v.amm));
        return {
          res: [{ l: 'Momento ideale', sym: 'Mid', val: Mid, q: 'moment' }, { l: 'Diametro minimo', sym: 'd_min', val: d, q: 'length' }],
          steps: [
            'Mid = √(Mf² + ' + (c === 1 ? '' : '0,75·') + 'Mt²) = ' + fq(Mid, 'moment'),
            'd_min = ∛(32·Mid / (π·σamm)) = ∛(32 · ' + fmt(Mid) + ' / (π · ' + fmt(v.amm) + ')) = ' + fq(d, 'length'),
            'Arrotonda per eccesso al diametro unificato.',
          ],
        };
      },
    },
    {
      id: 'com-pressoflex', topic: 'composte', title: 'Sforzo normale e flessione',
      formula: ['σ = N/A ± Mf/W', 'σmax = N/A + Mf/W ;  σmin = N/A − Mf/W'],
      keywords: 'tensoflessione pressoflessione',
      note: 'N positivo = trazione, negativo = compressione.',
      inputs: [
        { k: 'N', label: 'Sforzo normale N (+ trazione, − compressione)', q: 'force', u: 'N' },
        { k: 'Mf', label: 'Momento flettente Mf', q: 'moment', u: 'N·m' },
        { k: 'sec', kind: 'section', label: 'Sezione', noArea: true },
        { k: 'amm', label: 'σamm', q: 'stress', u: 'MPa', optional: true },
      ],
      example: { N: '20000', Mf: '1500', sec: { shape: 'rettangolo', b: '30', h: '60' }, amm: '160' },
      run(v) {
        const s = v.sec, sN = v.N / s.A, sf = Math.abs(v.Mf) / s.W;
        const smax = sN + sf, smin = sN - sf, worst = Math.max(Math.abs(smax), Math.abs(smin));
        return {
          res: [
            { l: 'Tensione da sforzo normale', sym: 'σN', val: sN, q: 'stress' },
            { l: 'Tensione di flessione', sym: 'σf', val: sf, q: 'stress' },
            { l: 'Tensione massima', sym: 'σmax', val: smax, q: 'stress' },
            { l: 'Tensione minima', sym: 'σmin', val: smin, q: 'stress' },
          ],
          steps: [s.steps[0], s.steps.W, 'σN = N/A = ' + fq(sN, 'stress'), 'σf = Mf/W = ' + fq(sf, 'stress'), 'σmax = σN + σf = ' + fq(smax, 'stress') + ' ;  σmin = σN − σf = ' + fq(smin, 'stress')],
          check: verdict(worst, v.amm, '|σ|max', 'σamm'),
        };
      },
    },
    {
      id: 'com-sigid', topic: 'composte', title: 'Tensione ideale da σ e τ',
      formula: ['von Mises: σid = √(σ² + 3·τ²)', 'Guest–Tresca: σid = √(σ² + 4·τ²)'],
      keywords: 'criterio resistenza',
      inputs: [
        { k: 's', label: 'Tensione normale σ', q: 'stress', u: 'MPa' },
        { k: 't', label: 'Tensione tangenziale τ', q: 'stress', u: 'MPa' },
        { k: 'amm', label: 'σamm', q: 'stress', u: 'MPa', optional: true },
      ],
      example: { s: '100', t: '40', amm: '160' },
      run(v) {
        const vm = Math.sqrt(v.s * v.s + 3 * v.t * v.t), tr = Math.sqrt(v.s * v.s + 4 * v.t * v.t);
        return {
          res: [{ l: 'von Mises', sym: 'σid', val: vm, q: 'stress' }, { l: 'Guest–Tresca', sym: 'σid,T', val: tr, q: 'stress' }],
          steps: ['σid = √(σ² + 3τ²) = √(' + fmt(v.s) + '² + 3·' + fmt(v.t) + '²) = ' + fq(vm, 'stress'), 'σid,T = √(σ² + 4τ²) = ' + fq(tr, 'stress')],
          check: verdict(vm, v.amm, 'σid', 'σamm'),
        };
      },
    },

    /* ---------------- RECIPIENTI ---------------- */
    {
      id: 'rec-verifica', topic: 'recipienti', title: 'Recipienti a parete sottile – verifica',
      formula: ['Cilindro: σt = p·D / (2·s) (circonferenziale) ;  σl = p·D / (4·s) (longitudinale)', 'Sfera: σ = p·D / (4·s)'],
      keywords: 'mariotte serbatoio tubo pressione spessore caldaia',
      note: 'Formule di Mariotte per parete sottile (s ≤ D/20 circa), D = diametro interno.',
      inputs: [
        { k: 'tipo', kind: 'select', label: 'Forma', options: { cil: 'Cilindro (tubo, serbatoio)', sfera: 'Sfera' } },
        { k: 'p', label: 'Pressione interna p', q: 'stress', u: 'bar' },
        { k: 'D', label: 'Diametro interno D', q: 'length', u: 'mm' },
        { k: 's', label: 'Spessore s', q: 'length', u: 'mm' },
        { k: 'amm', label: 'σamm', q: 'stress', u: 'MPa', optional: true },
      ],
      example: { tipo: 'cil', p: '10', D: '500', s: '4', amm: '120' },
      run(v) {
        pos(v.D, 'D'); pos(v.s, 's');
        const steps = [], res = [];
        let smax;
        if (v.tipo === 'cil') {
          const st = v.p * v.D / (2 * v.s), sl = v.p * v.D / (4 * v.s);
          steps.push('σt = p·D/(2·s) = ' + fq(v.p, 'stress') + ' · ' + fmt(v.D) + ' / (2·' + fmt(v.s) + ') = ' + fq(st, 'stress'));
          steps.push('σl = p·D/(4·s) = ' + fq(sl, 'stress'));
          res.push({ l: 'Tensione circonferenziale', sym: 'σt', val: st, q: 'stress' }, { l: 'Tensione longitudinale', sym: 'σl', val: sl, q: 'stress' });
          smax = st;
        } else {
          smax = v.p * v.D / (4 * v.s);
          steps.push('σ = p·D/(4·s) = ' + fq(smax, 'stress'));
          res.push({ l: 'Tensione di membrana', sym: 'σ', val: smax, q: 'stress' });
        }
        if (v.s > v.D / 20) steps.push('Attenzione: s > D/20, la parete non è più «sottile».');
        return { res: res, steps: steps, check: verdict(smax, v.amm, v.tipo === 'cil' ? 'σt' : 'σ', 'σamm') };
      },
    },
    {
      id: 'rec-dim', topic: 'recipienti', title: 'Recipienti a parete sottile – spessore',
      formula: ['Cilindro: s = p·D / (2·σamm) + c', 'Sfera: s = p·D / (4·σamm) + c', 'c = sovraspessore di corrosione'],
      keywords: 'mariotte spessore serbatoio tubo',
      inputs: [
        { k: 'tipo', kind: 'select', label: 'Forma', options: { cil: 'Cilindro', sfera: 'Sfera' } },
        { k: 'p', label: 'Pressione interna p', q: 'stress', u: 'bar' },
        { k: 'D', label: 'Diametro interno D', q: 'length', u: 'mm' },
        { k: 'amm', label: 'σamm', q: 'stress', u: 'MPa' },
        { k: 'c', label: 'Sovraspessore c', q: 'length', u: 'mm', optional: true },
      ],
      example: { tipo: 'cil', p: '10', D: '500', amm: '120', c: '1' },
      run(v) {
        pos(v.amm, 'σamm'); pos(v.D, 'D');
        const k = v.tipo === 'cil' ? 2 : 4;
        const s0 = v.p * v.D / (k * v.amm), c = v.c > 0 ? v.c : 0;
        return {
          res: [{ l: 'Spessore di calcolo', sym: 's₀', val: s0, q: 'length' }, { l: 'Spessore minimo', sym: 's', val: s0 + c, q: 'length' }],
          steps: ['s₀ = p·D / (' + k + '·σamm) = ' + fq(v.p, 'stress') + ' · ' + fmt(v.D) + ' / (' + k + ' · ' + fmt(v.amm) + ') = ' + fq(s0, 'length'), 's = s₀ + c = ' + fq(s0 + c, 'length') + ' → arrotonda allo spessore commerciale superiore'],
        };
      },
    },
  ]);
})(typeof module !== 'undefined' && module.exports ? require('../core.js') : window.Core);
