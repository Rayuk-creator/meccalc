// Test numerici: node test/test.js
const C = require('../js/core.js');
let fail = 0, ok = 0;
function eq(name, got, exp, tol) {
  tol = tol === undefined ? 1e-9 : tol;
  const good = Math.abs(got - exp) <= tol * Math.max(1, Math.abs(exp));
  if (good) ok++; else { fail++; console.log('FALLITO', name, 'ottenuto', got, 'atteso', exp); }
}
function err(name, fn) { try { fn(); fail++; console.log('FALLITO (nessun errore)', name); } catch (e) { ok++; } }
const ev = (s, o) => C.evaluate(s, o);

// --- calcolatrice ---
eq('prec', ev('2+3*4'), 14); eq('neg pow', ev('-2^2'), -4); eq('pow dx', ev('2^3^2'), 512);
eq('sin30', ev('sin(30)'), 0.5); eq('sin 90', ev('sin 90'), 1); eq('sin180', ev('sin(180)'), 0);
eq('cos 45', ev('cos(45)'), Math.SQRT1_2); eq('tan 45', ev('tan(45)'), 1);
eq('rad', ev('sin(pi/2)', { angle: 'rad' }), 1); eq('asin', ev('asin(1)'), 90); eq('atan', ev('atan(1)'), 45);
eq('radice', ev('√(16)'), 4); eq('radice2', ev('√16+1'), 5); eq('2π', ev('2π'), 2 * Math.PI);
eq('impl', ev('3(4+1)'), 15); eq('virgola', ev('2,5*2'), 5); eq('exp', ev('1,5e3'), 1500); eq('expneg', ev('2E-3'), 0.002);
eq('fatt', ev('5!'), 120); eq('log', ev('log(1000)'), 3); eq('ln', ev('ln(e)'), 1); eq('par aperta', ev('(2+3'), 5);
eq('ans', ev('ans*2', { ans: 21 }), 42); eq('×÷', ev('6×2÷4'), 3); eq('quadrato', ev('3²'), 9); eq('cbrt', ev('cbrt(27)'), 3);
eq('unario', ev('2*-3'), -6); eq('e costante', ev('2e'), 2 * Math.E); eq('pi d^2/4', ev('π·20^2/4'), 314.1592653589793);
err('div0', () => ev('1/0')); err('vuota', () => ev('')); err('sqrt neg', () => ev('√(-4)')); err('tan90', () => ev('tan(90)'));
err('nome', () => ev('foo(2)')); err('parentesi', () => ev('2)')); err('asin2', () => ev('asin(2)'));

// --- calcolatrice: funzioni da calcolatrice scientifica (dicembre 2026) ---
eq('x³', ev('2^3'), 8); eq('ˣ√', ev('3ˣ√8'), 2); eq('ˣ√ neg dispari', ev('3ˣ√(−27)'), -3); eq('ˣ√ esatta', ev('4ˣ√(16)'), 2);
eq('ˣ√ 5', ev('5ˣ√(32)'), 2); eq('ˣ√ non intera', ev('2ˣ√(2)'), Math.SQRT2); eq('10ˣ', ev('10^(−3)'), 0.001);
eq('log base', ev('log(2;8)'), 3); eq('log base 10', ev('log(10;1000)'), 3); eq('log base 3', ev('log(3;81)'), 4); eq('log1', ev('log(1000)'), 3);
eq('nCr', ev('10nCr3'), 120); eq('nPr', ev('10nPr3'), 720); eq('nCr 0', ev('5nCr0'), 1); eq('nCr impl', ev('2·5nCr2'), 20); eq('nCr grande', ev('50nCr25'), 126410606437752);
eq('%', ev('200×15%'), 30); eq('% solo', ev('50%'), 0.5); eq('|x|', ev('abs(−7)'), 7); eq('x⁻¹', ev('4^(−1)'), 0.25); eq('x⁻¹ unicode', ev('4⁻¹'), 0.25);
eq('dms', ev('12°30′'), 12.5); eq('dms2', ev('12°30′15″'), 12 + 30 / 60 + 15 / 3600); eq('primi', ev('30′'), 0.5); eq('secondi', ev('36″'), 0.01);
eq('dms apici', ev("12°30'"), 12.5); eq('dms neg', ev('−12°30′'), -12.5); eq('dms virgola', ev('10,5°'), 10.5);
eq('sin(30°) deg', ev('sin(30°)'), 0.5); eq('sin(30°) rad', ev('sin(30°)', { angle: 'rad' }), 0.5, 1e-12); eq('° in rad', ev('180°', { angle: 'rad' }), Math.PI);
eq('sen', ev('sen(30)'), 0.5); eq('tg', ev('tg(45)'), 1); eq('arcsen', ev('arcsen(1)'), 90);
const V = { A: 150, B: 2, X: 4 };
eq('var', ev('2A', { vars: V }), 300); eq('var AB', ev('AB', { vars: V }), 300); eq('var AB(', ev('AB(2)', { vars: V }), 600); eq('var A(', ev('A(1+1)', { vars: V }), 300);
eq('M vuota = 0', ev('M+1'), 1); eq('var X', ev('X²', { vars: V }), 16);
err('var vuota', () => ev('C+1', { vars: V })); err('2x3 senza X', () => ev('2x3')); err('max', () => ev('max(2)'));
let o = {};
eq('Pol r', ev('Pol(300;400)', { out: o }), 500); eq('Pol θ', o.set.Y, 53.13010235415598); eq('Pol X', o.set.X, 500);
o = {}; eq('Pol rad', ev('Pol(0;1)', { angle: 'rad', out: o }), 1); eq('Pol θ rad', o.set.Y, Math.PI / 2);
o = {}; eq('Pol 3° quadrante', ev('Pol(−1;−1)', { out: o }), Math.SQRT2); eq('Pol θ −135', o.set.Y, -135);
o = {}; eq('Rec x', ev('Rec(500;30)', { out: o }), 433.0127018922193); eq('Rec y', o.set.Y, 250);
o = {}; eq('Rec 90', ev('Rec(10;90)', { out: o }), 0); eq('Rec 90 y', o.set.Y, 10);
err('Pol 1 arg', () => ev('Pol(3)')); err('sin 2 arg', () => ev('sin(3;4)')); err('; fuori', () => ev('3;4'));
err('nCr r>n', () => ev('5nCr7')); err('nCr non intero', () => ev('5,5nCr2')); err('ˣ√ pari neg', () => ev('2ˣ√(−4)')); err('ˣ√ 0', () => ev('0ˣ√8'));
err('log base 1', () => ev('log(1;5)')); err('nCr senza n', () => ev('nCr3'));
function seq(name, got, exp) { if (got !== exp) { fail++; console.log('FALLITO', name, 'ottenuto', got, 'atteso', exp); } else ok++; }
seq('eng k', C.fmtEng(12500), '12,5 × 10³   → k (kilo)'); seq('eng m', C.fmtEng(0.0047), '4,7 × 10⁻³   → m (milli)');
seq('eng n', C.fmtEng(-3.3e-7), '−330 × 10⁻⁹   → n (nano)'); seq('eng 1', C.fmtEng(1), '1'); seq('eng arrot', C.fmtEng(999999.99999999), '1 × 10⁶   → M (mega)');
seq('eng 210000', C.fmtEng(210000), '210 × 10³   → k (kilo)');
seq('frac 3/4', C.fmtFrac(0.75), '3/4'); seq('frac mista', C.fmtFrac(1.75), '7/4   (= 1 e 3/4)'); seq('frac 0,1+0,2', C.fmtFrac(0.1 + 0.2), '3/10');
seq('frac 1/3', C.fmtFrac(1 / 3), '1/3'); seq('frac neg', C.fmtFrac(-2.5), '−5/2   (= −2 e 1/2)'); seq('frac intero', C.fmtFrac(4), '4');
seq('frac √2', C.fmtFrac(Math.SQRT2), null); seq('frac π', C.fmtFrac(Math.PI), null);
seq('dms 12,5', C.fmtDMS(12.5), '12°30′0″'); seq('dms 12°30′15″', C.fmtDMS(ev('12°30′15″')), '12°30′15″'); seq('dms neg', C.fmtDMS(-0.5), '−0°30′0″');
seq('dms riporto', C.fmtDMS(29.99999999), '30°0′0″'); seq('dms dec', C.fmtDMS(36.8698976458), '36°52′11,63″');

// --- formattazione ---
const f = C.fmt;
if (f(12345.678) !== '12 346') { fail++; console.log('fmt1', f(12345.678)); } else ok++;
if (f(0.1 + 0.2, 12) !== '0,3') { fail++; console.log('fmt2', f(0.1 + 0.2, 12)); } else ok++;
if (f(2.5e-7) !== '2,5 × 10⁻⁷') { fail++; console.log('fmt3', f(2.5e-7)); } else ok++;
if (f(-1234.5) !== '−1234,5') { fail++; console.log('fmt4', f(-1234.5)); } else ok++;

// --- sezioni ---
let s = C.section('cerchio', { d: 20 });
eq('A cerchio', s.A, 314.1592653589793); eq('J cerchio', s.J, 7853.981633974483); eq('W cerchio', s.W, 785.3981633974483);
s = C.section('rettangolo', { b: 30, h: 60 });
eq('A rett', s.A, 1800); eq('J rett', s.J, 540000); eq('W rett', s.W, 18000); eq('k rett', s.k, 1.5);
s = C.section('tubo', { D: 40, d: 30 });
eq('A tubo', s.A, Math.PI * (1600 - 900) / 4); eq('J tubo', s.J, Math.PI * (2560000 - 810000) / 64); eq('W tubo', s.W, Math.PI * (2560000 - 810000) / (32 * 40));
eq('k tubo → 4/3', C.section('tubo', { D: 40, d: 1e-6 }).k, 4 / 3, 1e-6);
eq('k tubo sottile → 2', C.section('tubo', { D: 40, d: 39.999 }).k, 2, 1e-4);
eq('k rettcavo → 3/2', C.section('rettcavo', { B: 30, H: 60, b: 1e-6, h: 1e-6 }).k, 1.5, 1e-6);
s = C.section('rettcavo', { B: 40, H: 60, b: 30, h: 50 });
eq('J rettcavo', s.J, (40 * 216000 - 30 * 125000) / 12); eq('W rettcavo', s.W, s.J / 30);
// Jourawski per il rettangolo cavo, calcolo indipendente: S = (B/2)·H²/4... via integrazione numerica
(function () {
  const B = 40, H = 60, b = 30, h = 50; let S = 0; const n = 240000;
  for (let i = 0; i < n; i++) { const y = (i + 0.5) * (H / 2) / n; const w = y < h / 2 ? B - b : B; S += w * y * (H / 2) / n; }
  eq('S rettcavo (integrazione)', (B * H * H - b * h * h) / 8, S, 1e-6);
})();
err('tubo d>D', () => C.section('tubo', { D: 30, d: 40 }));
err('dim zero', () => C.section('cerchio', { d: 0 }));

// --- calcolatori ---
const calc = id => C.CALCS.filter(c => c.id === id)[0];
let r = calc('trz-verifica').run({ N: 25000, sec: C.section('cerchio', { d: 20 }), amm: 160 });
eq('σ trazione', r.res[1].val, 79.57747154594767); if (!r.check.ok) { fail++; console.log('verdetto trazione'); } else ok++;
r = calc('trz-dim').run({ N: 25000, amm: 160, forma: 'cerchio' });
eq('A min', r.res[0].val, 156.25); eq('d min', r.res[1].val, Math.sqrt(4 * 156.25 / Math.PI));
r = calc('trz-allung').run({ N: 25000, l: 2000, E: 210000, sec: C.section('cerchio', { d: 20 }) });
eq('Δl', r.res[2].val, 25000 * 2000 / (210000 * 314.1592653589793)); eq('ε', r.res[1].val, 79.57747154594767 / 210000);
r = calc('tag-verifica').run({ T: 10000, sec: C.section('rettangolo', { b: 20, h: 40 }), amm: 90 });
eq('τ media', r.res[1].val, 12.5); eq('τ max', r.res[2].val, 18.75);
r = calc('tag-perni').run({ T: 20000, d: 12, n: 2, m: '2', amm: 90, s: 10, rif: 200 });
eq('τ perni', r.res[1].val, 20000 / (4 * Math.PI * 36)); eq('σ rif', r.res[2].val, 20000 / (2 * 12 * 10));
r = calc('tag-dimperni').run({ T: 20000, n: 2, m: '2', amm: 90 });
eq('d perni', r.res[1].val, Math.sqrt(4 * (20000 / 360) / Math.PI));
r = calc('fle-verifica').run({ M: 2.5e6, sec: C.section('rettangolo', { b: 30, h: 60 }), amm: 160 });
eq('σ fless', r.res[2].val, 2.5e6 / 18000);
r = calc('fle-dim').run({ M: 2.5e6, amm: 160, forma: 'rett_k', kr: 2 });
const b = r.res[1].val, h = r.res[2].val; eq('W da b,h', b * h * h / 6, 15625, 1e-9);
r = calc('fle-dim').run({ M: 2.5e6, amm: 160, forma: 'cerchio' }); eq('W da d', Math.PI * Math.pow(r.res[1].val, 3) / 32, 15625);
r = calc('fle-dim').run({ M: 2.5e6, amm: 160, forma: 'tubo_k', kt: 0.8 });
eq('W tubo da D', C.section('tubo', { D: r.res[1].val, d: r.res[2].val }).W, 15625);
r = calc('fle-dim').run({ M: 2.5e6, amm: 160, forma: 'rett_b', b: 25 }); eq('W da h', 25 * r.res[1].val ** 2 / 6, 15625);
r = calc('mat-amm').run({ mat: 'S235', rif: 'Re', nu: 1.5 }); eq('σamm', r.res[0].val, 235 / 1.5); eq('τamm', r.res[1].val, 235 / 1.5 / Math.sqrt(3));

// --- travi: valori e coerenza T = dM/dx, M agli estremi ---
const J = C.section('cerchio', { d: 50 }).J;
let bm = C.beam('app_F_mezzo', { F: 5000, l: 2000, E: 210000, J: J });
eq('R mezzo', bm.RA, 2500); eq('M mezzo', bm.Mmax, 2.5e6); eq('f mezzo', bm.f, 5000 * 8e9 / (48 * 210000 * J));
bm = C.beam('app_F_a', { F: 6000, l: 3000, a: 1000, E: 210000, J: J });
eq('RA a', bm.RA, 4000); eq('RB a', bm.RB, 2000); eq('M a', bm.Mmax, 6000 * 1000 * 2000 / 3000);
// freccia sotto il carico, confronto con integrazione numerica di M/EJ (doppia integrazione)
(function () {
  const n = 60000, l = 3000, dx = l / n; let th = 0, y = 0; const ys = [0];
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * dx; th += bm.Mx(x) / (210000 * J) * dx; y += th * dx; ys.push(y); }
  // correzione lineare per y(l)=0: y_vera(x) = y(x) - y(l)·x/l ; freccia = -y_vera
  const ya = ys[n / 3] - ys[n] * (1000 / l);
  eq('f a (numerica)', bm.f, -ya, 1e-4);
})();
bm = C.beam('app_q', { q: 2, l: 4000, E: 210000, J: J });
eq('M q', bm.Mmax, 2 * 16e6 / 8); eq('f q', bm.f, 5 * 2 * Math.pow(4000, 4) / (384 * 210000 * J));
bm = C.beam('mens_F', { F: 1000, l: 1500, E: 210000, J: J }); eq('M mens F', bm.Mi, 1.5e6); eq('f mens F', bm.f, 1000 * Math.pow(1500, 3) / (3 * 210000 * J));
bm = C.beam('mens_q', { q: 1, l: 1500, E: 210000, J: J }); eq('M mens q', bm.Mi, 1125000); eq('f mens q', bm.f, Math.pow(1500, 4) / (8 * 210000 * J));
['app_F_mezzo', 'app_F_a', 'app_q', 'mens_F', 'mens_q'].forEach(k => {
  const B = C.beam(k, { F: 1000, q: 1, l: 1000, a: 300 });
  for (let x = 10; x < 1000; x += 37) {
    if (B.jumps && Math.abs(x - B.jumps[0]) < 2) continue;
    const dM = (B.Mx(x + 1e-3) - B.Mx(x - 1e-3)) / 2e-3;
    eq(k + ' dM/dx=T @' + x, dM, B.T(x), 1e-5);
  }
  if (k.startsWith('app')) { eq(k + ' M(0)', B.Mx(0), 0); eq(k + ' M(l)', B.Mx(1000), 0, 1e-9); }
  else { eq(k + ' M(l)', B.Mx(1000), 0); eq(k + ' M(0)', B.Mx(0), B.Mmax); }
});
err('a fuori', () => C.beam('app_F_a', { F: 1, l: 100, a: 150 }));

// esempi dichiarati nei calcolatori: tutti devono girare
console.log('\nRisultati: ' + ok + ' superati, ' + fail + ' falliti');
process.exit(fail ? 1 : 0);
