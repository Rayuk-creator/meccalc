// Test dei moduli: node test/test2.js
const C = require('../js/core.js');
['resistenza', 'materiali', 'meccanica', 'tecnologia', 'elettro'].forEach(m => require('../js/mod/' + m + '.js'));
let ok = 0, fail = 0;
function eq(name, got, exp, tol) { tol = tol === undefined ? 1e-4 : tol; if (Math.abs(got - exp) <= tol * Math.max(1, Math.abs(exp))) ok++; else { fail++; console.log('FALLITO', name, 'ottenuto', got, 'atteso', exp); } }
function has(name, str, sub) { if (String(str).indexOf(sub) >= 0) ok++; else { fail++; console.log('FALLITO', name, '«' + str + '» non contiene «' + sub + '»'); } }
const calc = id => { const c = C.CALCS.filter(x => x.id === id)[0]; if (!c) throw new Error('manca ' + id); return c; };
const r = (id, v) => calc(id).run(v);
const val = (res, sym) => { const x = res.res.filter(y => y.sym === sym)[0]; if (!x) throw new Error('manca ' + sym); return x.val !== undefined ? x.val : x.text; };
const RPM = 2 * Math.PI / 60;

// torsione
let o = r('tor-verifica', { Mt: 500e3, sec: C.section('cerchio', { d: 40 }), G: 80000, l: 1000 });
eq('τ torsione', val(o, 'τmax'), 500e3 / (Math.PI * 64000 / 16));
eq('Mt da P,n', r('tor-potenza', { trova: 'Mt', P: 7500, n: 1450 * RPM }).res[0].val, 7500 / (1450 * RPM));
eq('9549', r('tor-potenza', { trova: 'Mt', P: 1000, n: 1 * RPM }).res[0].val, 9549.2966);
o = r('tor-dim', { Mt: 500e3, amm: 60, forma: 'cerchio' }); eq('d torsione', val(o, 'd_min'), Math.cbrt(16 * 500e3 / (60 * Math.PI)));
// Eulero
o = r('pun-eulero', { l: 2000, beta: '1', E: 210000, sec: C.section('cerchio', { d: 40 }) });
eq('Ncr', val(o, 'Ncr'), Math.PI ** 2 * 210000 * (Math.PI * 40 ** 4 / 64) / 4e6); eq('λ', val(o, 'λ'), 200);
// Jmin rettangolo
eq('Jmin rett', C.section('rettangolo', { b: 20, h: 60 }).Jmin, 60 * 8000 / 12);
// curve EC3: valori di tabella per λ̄ = 1,0 (EN 1993-1-1 tab./fig. 6.4)
[['a0', 0.7253], ['a', 0.6656], ['b', 0.5970], ['c', 0.5399], ['d', 0.4671]].forEach(([cu, chi]) => {
  const sec = C.section('cerchio', { d: 40 }); const l = 2000; const Ncr = Math.PI ** 2 * 210000 * sec.Jmin / (l * l);
  const fy = Ncr / sec.A; // λ̄ = 1
  const res = r('pun-ntc', { N: 1, fy: fy, l: l, beta: '1', sec: sec, curva: cu, E: 210000, g: 1 });
  eq('χ curva ' + cu, val(res, 'χ'), chi, 2e-4);
});
// composte
o = r('com-fletor', { Mf: 400e3, Mt: 500e3, sec: C.section('cerchio', { d: 45 }), crit: 'vm' });
eq('Mid', val(o, 'Mid'), Math.sqrt(400e3 ** 2 + 0.75 * 500e3 ** 2));
o = r('rec-verifica', { tipo: 'cil', p: 1, D: 500, s: 4 }); eq('Mariotte', val(o, 'σt'), 62.5);
// prove
o = r('pro-brinell', { F: 29420, D: 10, d1: 4.25 }); eq('HB 10/3000 d=4,25', val(o, 'HBW'), 201.50, 2e-4);
o = r('pro-vickers', { F: 294.2, d1: 0.425 }); eq('HV30 d=0,425', Math.round(val(o, 'HV')), 308, 0);
o = r('pro-trazione', { d0: 10, Fe: 20000, Fm: 33000, L0: 50, Lu: 63, du: 6.5 }); eq('Rm', val(o, 'Rm'), 33000 / (Math.PI * 25)); eq('A%', val(o, 'A'), 26); eq('Z%', val(o, 'Z'), (1 - 0.4225) * 100);
eq('Charpy', val(r('pro-charpy', { m: 20, L: 0.8, a: 150, b: 60, g: 9.81 }), 'KV'), 20 * 9.81 * 0.8 * (0.5 + Math.sqrt(3) / 2));
// designazione
let d = C.designazione('42CrMo4').map(x => x.text).join(' | '); has('42CrMo4 C', d, '0,42 %'); has('42CrMo4 Cr', d, 'cromo (Cr) ≈ 1 %'); has('42CrMo4 Mo', d, 'molibdeno (Mo) presente');
d = C.designazione('39NiCrMo3').map(x => x.text).join(' | '); has('39NiCrMo3 Ni', d, 'nichel (Ni) ≈ 0,75 %');
d = C.designazione('X5CrNi18-10').map(x => x.text).join(' | '); has('X5 Cr', d, 'cromo (Cr) ≈ 18 %'); has('X5 Ni', d, 'nichel (Ni) ≈ 10 %'); has('X5 C', d, '0,05 %');
d = C.designazione('S355J2+N').map(x => x.text).join(' | '); has('S355', d, 'Re ≥ 355'); has('S355 J2', d, '27 J a −20 °C'); has('S355 N', d, 'normalizzato');
d = C.designazione('EN-GJS-400-15').map(x => x.text).join(' | '); has('GJS', d, 'sferoidale'); has('GJS A', d, 'A ≥ 15');
d = C.designazione('C40').map(x => x.text).join(' | '); has('C40', d, '0,4 %');
eq('8.8 Re', val(r('des-bulloni', { t: '8.8' }), 'Re'), 640); eq('10.9 Re', val(r('des-bulloni', { t: '10.9' }), 'Re'), 900);
// filettature: sezioni resistenti ISO 898-1
[['10', 58.0], ['12', 84.3], ['16', 157], ['20', 245], ['24', 353], ['6', 20.1], ['8', 36.6]].forEach(([M, As]) => eq('As M' + M, Math.round(val(r('vit-metrica', { M: M }), 'As') * 10) / 10, As, 0.003));
// ingranaggi, cinghie, cuscinetti, molle
o = r('ing-ruota', { m: 3, z: 24, a: 20 }); eq('d', val(o, 'd'), 72); eq('da', val(o, 'da'), 78); eq('df', val(o, 'df'), 64.5);
o = r('ing-coppia', { m: 3, z1: 20, z2: 60, n1: 1450 * RPM, P: 5500, eta: 0.98, a: 20 }); eq('a', val(o, 'a'), 120); eq('Ft', val(o, 'Ft'), 2 * (5500 / (1450 * RPM)) * 1000 / 60);
o = r('ing-rotismo', { zm: '20 18', zc: '60 54', n: 1450 * RPM }); eq('i rotismo', val(o, 'i'), 9);
o = r('tra-cinghia', { d1: 100, d2: 250, a: 500 }); eq('L cinghia', val(o, 'L'), 1000 + Math.PI * 175 + 22500 / 2000);
o = r('alb-cuscinetto', { C: 30700, Fr: 3000, Fa: 0, X: 1, Y: 0, tipo: '3', n: 1500 * RPM }); eq('L10', val(o, 'L₁₀'), Math.pow(30700 / 3000, 3));
o = r('mol-elica', { F: 500, D: 40, d: 5, n: 8, G: 81500, kc: 'wahl' }); eq('k Wahl', val(o, 'k'), 31 / 28 + 0.615 / 8); eq('f molla', val(o, 'f'), 8 * 500 * 64000 * 8 / (81500 * 625));
o = r('att-piano', { m: 100, al: 20, mu: 0.2, g: 9.81 }); eq('F salita', val(o, 'F↑'), 981 * (Math.sin(20 * Math.PI / 180) + 0.2 * Math.cos(20 * Math.PI / 180)));
// lavorazioni
o = r('tec-tornitura', { vc: 150 / 60, d: 0.06, f: 0.2, L: 0.12, ap: 0.002, ks: 2000, eta: 0.8 });
eq('n tornio', val(o, 'n') / RPM, 1000 * 150 / (Math.PI * 60)); eq('Fc', val(o, 'Fc'), 800); eq('Pc', val(o, 'Pc'), 800 * 2.5);
o = r('tec-fresatura', { vc: 2, D: 0.08, z: 6, fz: 0.12, L: 0.3, ap: 0.003, ae: 0.06, ks: 2000 });
eq('n fresa', val(o, 'n') / RPM, 120000 / (Math.PI * 80)); eq('Pc fresa', val(o, 'Pc'), 2000 * 3 * 60 * (0.12 * 6 * 120000 / (Math.PI * 80)) / 60 / 1000);
o = r('tec-foratura', { vc: 25 / 60, d: 0.012, f: 0.15, L: 0.035, ks: 2200 }); eq('Mt foratura', val(o, 'Mt'), 2200 * 0.15 * 144 / 8 / 1000);
eq('vc da n', r('tec-giri', { trova: 'vc', d: 0.1, n: 1000 * RPM }).res[0].val * 60, Math.PI * 100 * 1000 / 1000);
// fluidi
o = r('flu-cilindro', { D: 50, d: 20, p: 6e5, eta: 0.9, tipo: 'de' }); eq('F spinta', val(o, 'F_s'), 0.6 * Math.PI * 625 * 0.9);
eq('Stevino', val(r('flu-stevino', { rho: 1000, h: 10, p0: 101325, g: 9.81 }), 'p_rel'), 98100);
eq('portata v', r('flu-portata', { trova: 'v', Q: 40e-3 / 60, d: 0.016 }).res[0].val, (40e-3 / 60) / (Math.PI * 0.016 ** 2 / 4));
// termodinamica
eq('gas m', r('ter-gas', { trova: 'm', p: 7e5, V: 0.05, R: 287, T: 293.15 }).res[0].val, 7e5 * 0.05 / (287 * 293.15));
o = r('ter-trasf', { tipo: 'adia', p1: 1e5, V1: 1e-3, T1: 293.15, V2: 1e-4, k: 1.4 }); eq('p2 adiab', val(o, 'p₂'), 1e5 * Math.pow(10, 1.4)); eq('T2 adiab', val(o, 'T₂'), 293.15 * Math.pow(10, 0.4));
o = r('ter-trasf', { tipo: 'isot', p1: 1e5, V1: 1e-3, T1: 293.15, V2: 2e-3 }); eq('L isoterma', val(o, 'L'), 100 * Math.log(2));
eq('Otto', val(r('ter-cicli', { c: 'otto', r: 10, k: 1.4 }), 'η'), 1 - Math.pow(10, -0.4));
o = r('ter-motore', { D: 0.08, c: 0.09, z: 4, tempi: '2', n: 5500 * RPM, pme: 1e6 }); eq('P motore', val(o, 'P'), 1e6 * Math.PI * 0.0016 * 0.09 * 4 * 5500 / 120);
eq('miscela', val(r('ter-miscela', { m1: 1, c1: 4186, T1: 353.15, m2: 1, c2: 4186, T2: 293.15 }), 'Te'), 323.15);
// elettrotecnica
eq('Ohm', r('ele-ohm', { trova: 'I', V: 24, R: 120 }).res[0].val, 0.2);
o = r('ele-trifase', { V: 400, I: 16, cf: 0.85 }); eq('P trifase', val(o, 'P'), Math.sqrt(3) * 400 * 16 * 0.85);
o = r('ele-asincrono', { f: 50, p: 2, n: 1450 * RPM }); has('n0', val(o, 'n₀'), '1500'); has('s', val(o, 's'), '3,333');
has('colori', val(r('ele-colori', { nb: '4', b1: '4', b2: '7', m: '3', t: '5' }), 'R'), '47 kΩ');
has('colori 5', val(r('ele-colori', { nb: '5', b1: '1', b2: '0', b3: '0', m: '-1', t: '1' }), 'R'), '10 Ω');
has('serie', val(r('ele-resistenze', { l: '100 220 470', u: 'Ω' }), 'Rs'), '790 Ω');
eq('rame', r('ele-resistivita', { trova: 'R', rho: 0.0175, L: 50, S: 2.5 }).res[0].val, 0.35);
// digitale
o = r('dig-basi', { n: '202', b: '10' }); has('bin', o.res[1].text, '1100 1010'); has('hex', o.res[2].text, 'CA');
o = r('dig-basi', { n: '-5', b: '10' }); has('c2', o.res[1].text, '1111 1011');
o = r('dig-verita', { e: "A·B + A'·C + B·C" }); const mt = o.res[0].text.split(' + ').sort().join(' + ');
has('minimo consenso', mt, 'A·B'); has('minimo consenso 2', mt, 'A̅·C'); eq('due termini', mt.split(' + ').length, 2, 0);
o = r('dig-verita', { e: 'A xor B' }); has('xor', o.res[1].text, 'Σm(1, 2)');
o = r('dig-verita', { e: "A'B'C' + A'B'C + A'BC' + A'BC + AB'C' + AB'C" }); has('semplifica', o.res[0].text, ''); eq('A̅ + B̅', o.res[0].text.split(' + ').length, 2, 0);
// conversioni
o = r('conv-unita', { g: 'pressure', x_pressure: 6e5 }); has('bar→Pa', o.table.rows[0][1], '600'); 
o = r('conv-unita', { g: 'tempK', x_tempK: 373.15 }); has('°C', o.table.rows[0][1], '100');
o = r('conv-unita', { g: 'power', x_power: 735.49875 }); has('CV', o.table.rows[2][1], '1');
// tutti gli esempi dichiarati devono funzionare (con le unità predefinite)
let exOk = 0;
C.CALCS.forEach(c => {
  const ex = c.example || {}; const v = {};
  try {
    c.inputs.forEach(inp => {
      if (inp.kind === 'select') { v[inp.k] = ex[inp.k] !== undefined ? ex[inp.k] : Object.keys(inp.options)[0]; return; }
    });
    c.inputs.forEach(inp => {
      if (inp.kind === 'select') return;
      if (inp.show && !inp.show(v)) return;
      const raw = ex[inp.k] !== undefined ? ex[inp.k] : inp.def;
      if (inp.kind === 'text') { v[inp.k] = raw; return; }
      if (inp.kind === 'section') { if (!raw || raw.shape === 'none') return; const dd = {}; Object.keys(raw).forEach(k => { if (k !== 'shape') dd[k] = Number(raw[k]); }); v[inp.k] = C.section(raw.shape, dd); return; }
      if (raw === undefined || raw === '') return;
      v[inp.k] = C.toBase(inp.q, inp.u, C.evaluate(String(raw)));
    });
    const res = c.run(v); if (!res) throw new Error('nessun risultato'); exOk++;
  } catch (e) { fail++; console.log('ESEMPIO FALLITO', c.id, e.message); }
});
console.log('Esempi eseguiti: ' + exOk + '/' + C.CALCS.length + ' — argomenti: ' + C.TOPICS.length);
console.log('Risultati: ' + ok + ' superati, ' + fail + ' falliti');
process.exit(fail ? 1 : 0);
