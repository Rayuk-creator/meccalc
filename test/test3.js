// Test di equazioni, risolutore e studio di funzione: node test/test3.js
const C = require('../js/core.js');
const N = require('../js/num.js');
let fail = 0, ok = 0;
function eq(name, got, exp, tol) {
  tol = tol === undefined ? 1e-9 : tol;
  const good = typeof got === 'number' && Math.abs(got - exp) <= tol * Math.max(1, Math.abs(exp));
  if (good) ok++; else { fail++; console.log('FALLITO', name, 'ottenuto', got, 'atteso', exp); }
}
function is(name, got, exp) { if (got !== exp) { fail++; console.log('FALLITO', name, 'ottenuto', JSON.stringify(got), 'atteso', JSON.stringify(exp)); } else ok++; }
function err(name, fn) { try { fn(); fail++; console.log('FALLITO (nessun errore)', name); } catch (e) { if (e instanceof C.CalcError) ok++; else { fail++; console.log('FALLITO (errore inatteso)', name, e.message); } } }
const vals = r => r.res.filter(x => typeof x.val === 'number').map(x => x.val);
const texts = r => r.res.filter(x => x.text !== undefined).map(x => x.text);
const has = (name, r, s) => { if (r.steps.some(t => t.indexOf(s) >= 0)) ok++; else { fail++; console.log('FALLITO', name, 'manca il passaggio', s, r.steps); } };

// --- esponenti in apice e compile ---
eq('x⁴', C.evaluate('2⁴'), 16); eq('x⁻²', C.evaluate('2⁻²'), 0.25); eq('x¹⁰', C.evaluate('2¹⁰'), 1024); eq('x²', C.evaluate('3²'), 9);
const fc = C.compile('x² − 4');
eq('compile', fc(3), 5); eq('compile 2', fc(-2), 0); eq('compile rad', C.compile('sin(x)', { angle: 'rad' })(Math.PI / 2), 1);
eq('compile memorie', C.compile('A·x', { vars: { A: 3 } })(2), 6);

// --- 2° grado ---
let r = N.quadratic(1, -5, 6);
is('q2 sol', vals(r).join(), '2,3'); has('q2 Δ', r, '= 1'); has('q2 scomp', r, '(x − 2)·(x − 3)'); is('q2 vertice', texts(r)[0], 'V(2,5 ; −0,25)');
r = N.quadratic(-2, 0, 8); is('q2 a<0', vals(r).join(), '-2,2'); has('q2 a<0 scomp', r, '−2·(x + 2)·(x − 2)');
r = N.quadratic(1, -4, 4); is('q2 doppia', vals(r).join(), '2'); has('q2 Δ=0', r, 'coincidenti');
r = N.quadratic(1, 2, 5); is('q2 complesse', texts(r)[1], 'x = −1 ± 2 i'); has('q2 Δ<0', r, 'Δ < 0');
r = N.quadratic(0, 2, -3); is('q2 → 1° grado', vals(r).join(), '1.5');
r = N.quadratic(1, -1e8, 1); eq('q2 stabile piccola', vals(r)[0], 1e-8, 1e-12); eq('q2 stabile grande', vals(r)[1], 1e8);
r = N.quadratic(2, 3, -2); is('q2 frazione', vals(r).join(), '-2,0.5');
r = N.quadratic(1, 0, -2); eq('q2 √2', vals(r)[1], Math.SQRT2);
err('q2 a=b=0', () => N.quadratic(0, 0, 5)); err('q2 identità', () => N.quadratic(0, 0, 0)); err('q2 manca', () => N.quadratic(1, NaN, 2));

// --- 3° grado ---
r = N.cubic(1, -6, 11, -6); is('q3 1 2 3', vals(r).join(), '1,2,3'); has('q3 Ruffini', r, 'Ruffini');
r = N.cubic(2, -3, -11, 6); is('q3 −2 ½ 3', vals(r).join(), '-2,0.5,3');
r = N.cubic(1, 0, 0, -1); is('q3 x³=1', vals(r).join(), '1'); is('q3 complesse', texts(r)[0], 'x = −0,5 ± 0,8660254038 i');
r = N.cubic(1, -6, 12, -8); is('q3 tripla', vals(r).join(), '2,2,2');
r = N.cubic(1, 0, -2, -5); eq('q3 Cardano', vals(r)[0], 2.0945514815423265);
r = N.cubic(1, 0, -3, 0); is('q3 x³−3x', vals(r).map(v => v.toFixed(12)).join(), '-1.732050807569,0.000000000000,1.732050807569');
r = N.cubic(1, 1, 1, 1); is('q3 −1', vals(r).join(), '-1');
r = N.cubic(0, 1, -3, 2); is('q3 → 2° grado', vals(r).join(), '1,2');
r = N.cubic(1, -3, 3, -1); is('q3 (x−1)³', vals(r).join(), '1,1,1');
r = N.cubic(4, 0, -1, 0); is('q3 ±½', vals(r).join(), '-0.5,0,0.5');

// --- sistemi ---
r = N.system([[2, 3], [1, -1]], [8, -1]); is('s2', vals(r).join(), '1,2'); has('s2 D', r, '= −5'); has('s2 verifica', r, '✓');
r = N.system([[1, 2], [2, 4]], [3, 7]); is('s2 impossibile', texts(r)[0], 'Sistema impossibile: nessuna soluzione');
r = N.system([[1, 2], [2, 4]], [3, 6]); is('s2 indeterminato', texts(r)[0], 'Sistema indeterminato: infinite soluzioni');
r = N.system([[0.5, 0.25], [3, -1]], [1, 2]); eq('s2 decimali x', vals(r)[0], 1.2, 1e-12); eq('s2 decimali y', vals(r)[1], 1.6, 1e-12); // 1,25x = 1,5
r = N.system([[1, 1, 1], [2, -1, 3], [1, 2, -1]], [6, 9, 2]); is('s3', vals(r).join(), '1,2,3'); has('s3 Sarrus', r, 'Sarrus');
r = N.system([[2, 3, 0], [1, -1, 1], [0, 1, -1]], [8, -1, 1]); eq('s3 x', vals(r)[0], 0); eq('s3 y', vals(r)[1], 8 / 3); eq('s3 z', vals(r)[2], 5 / 3);
r = N.system([[1, 1, 1], [2, 2, 2], [1, -1, 0]], [3, 6, 0]); is('s3 indeterminato', texts(r)[0], 'Sistema indeterminato: infinite soluzioni');
r = N.system([[1, 1, 1], [2, 2, 2], [1, -1, 0]], [3, 7, 0]); is('s3 impossibile', texts(r)[0], 'Sistema impossibile: nessuna soluzione');
// reazioni vincolari: trave 6 m, carico 10 kN a 2 m → RA + RB = 10 ; 6·RB = 20
r = N.system([[1, 1], [0, 6]], [10, 20]); eq('s2 reazioni RA', vals(r)[0], 10 - 20 / 6); eq('s2 reazioni RB', vals(r)[1], 20 / 6);
err('sistema 4×4', () => N.system([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], [1, 1, 1, 1]));

// --- risolutore ---
r = N.solve('X²=2'); eq('solve vicino a 0 (sceglie la positiva)', r.roots[0], Math.SQRT2);
r = N.solve('X²=2', { guess: -3 }); eq('solve vicino a −3', r.roots[0], -Math.SQRT2);
r = N.solve('X³ − 2X = 5'); eq('solve Wallis', r.roots[0], 2.0945514815423265);
r = N.solve('cos(X) = X', { angle: 'rad' }); eq('solve Dottie', r.roots[0], 0.7390851332151607);
r = N.solve('sin(X) = 0,5', { from: 0, to: 720 }); is('solve tutte', r.roots.join(), '30,150,390,510');
r = N.solve('(X − 3)² = 0'); eq('solve tangente', r.roots[0], 3, 1e-6);
r = N.solve('X² = −1'); is('solve nessuna', r.roots.length, 0);
r = N.solve('1/(X − 2) = 0', { from: -10, to: 10 }); is('solve asintoto scartato', r.roots.length, 0);
r = N.solve('tan(X) = 0', { from: -100, to: 100 }); is('solve tan: asintoti ±90 scartati', r.roots.join(), '0');
r = N.solve('X^2 − 5X + 6', { from: -10, to: 10 }); is('solve senza =', r.roots.join(), '2,3');
r = N.solve('2·A = X', { vars: { A: 7 } }); eq('solve con memoria', r.roots[0], 14);
r = N.solve('x·e^x = 1'); eq('solve x minuscola', r.roots[0], 0.5671432904097838);
r = N.solve('1000 = 500·(1 + X)^10'); eq('solve interesse', r.roots[0], Math.pow(2, 0.1) - 1);
err('solve senza X', () => N.solve('2 = 3')); err('solve due =', () => N.solve('X = 2 = 3')); err('solve vuota', () => N.solve(''));
err('solve membro vuoto', () => N.solve('X² =')); err('solve intervallo', () => N.solve('X = 1', { from: 5, to: 1 })); err('solve scrittura', () => N.solve('X^^2 = 1'));

// --- zeri ed estremi ---
let a = N.analyze('x³ − 3x', 'x + 1', -3, 3);
is('zeri f', a.zerosF.map(z => z.x.toFixed(12)).join(), '-1.732050807569,0.000000000000,1.732050807569');
is('max f', a.extF.filter(e => e.kind === 'max').map(e => C.fmt(e.x, 10) + ';' + C.fmt(e.y, 10)).join(), '−1;2');
is('min f', a.extF.filter(e => e.kind === 'min').map(e => C.fmt(e.x, 10) + ';' + C.fmt(e.y, 10)).join(), '1;−2');
is('intersezioni', a.inter.map(p => p.x.toFixed(9)).join(), '-1.860805853,-0.254101688,2.114907541');
eq('f(0)', a.y0F, 0); eq('g(0)', a.y0G, 1); is('zeri g', a.zerosG.map(z => z.x).join(), '-1');
a = N.analyze('x⁴ − 2x²', '', -5, 5);
is('x⁴ estremi', a.extF.map(e => e.kind + C.fmt(e.x, 10) + ';' + C.fmt(e.y, 10)).join(' '), 'min−1;−1 max0;0 min1;−1');
a = N.analyze('x·ln(x)', '', 0.01, 5); is('x ln x minimo', C.fmt(a.extF[0].x, 9), C.fmt(1 / Math.E, 9)); is('x ln x zero', a.zerosF.map(z => z.x).join(), '1');
a = N.analyze('sin(x)', '', -360, 360);
is('sin estremi', a.extF.map(e => e.kind + C.fmt(e.x, 10)).join(' '), 'max−270 min−90 max90 min270');
a = N.analyze('1/x', '', -5, 5); is('1/x niente zeri', a.zerosF.length, 0); is('1/x niente estremi', a.extF.length, 0); is('1/x f(0)', isNaN(a.y0F), true);
a = N.analyze('1/x²', '', -5, 5); is('1/x² niente estremi', a.extF.length, 0);
a = N.analyze('tan(x)', '', -180, 180); is('tan zeri', a.zerosF.map(z => z.x).join(), '-180,0,180'); is('tan niente estremi', a.extF.length, 0);
a = N.analyze('(x − 0,3)²·(x + 2)', '', -5, 5); is('zero doppio', a.zerosF.map(z => z.kind + C.fmt(z.x, 7)).join(' '), 'semplice−2 tangente0,3');
a = N.analyze('x² + 0,000001', '', -5, 5); is('quasi tangente: nessuno zero', a.zerosF.length, 0);
a = N.analyze('abs(x − 1)', '', -5, 5); is('|x−1| minimo', a.extF.map(e => e.kind + e.x).join(), 'min1');
a = N.analyze('sqrt(x)', '', -5, 5); is('√x zero', a.zerosF.map(z => z.x).join(), '0');
a = N.analyze('e^(−x²)', '', -5, 5); is('gaussiana', a.extF.map(e => e.kind + e.x + ';' + e.y).join(), 'max0;1');
err('analisi intervallo', () => N.analyze('x', '', 3, 1));

// --- tabella ---
let t = N.table('x²', '2x', 0, 1, 0.25);
is('tab righe', t.rows.length, 5); is('tab intestazione', t.head.join(), 'x,f(x),g(x)'); is('tab riga', t.rows[1].join(), '0,25,0,0625,0,5');
t = N.table('1/x', null, -1, 1, 0.5); is('tab non definita', t.rows[2].join(), '0,non definita');
t = N.table('x', null, 0, 1, 0.1); is('tab passo 0,1 senza errori', t.rows.map(r => r[0]).join(' '), '0 0,1 0,2 0,3 0,4 0,5 0,6 0,7 0,8 0,9 1');
t = N.table('x', null, 5, 1, -1); is('tab passo negativo', t.rows.map(r => r[0]).join(), '5,4,3,2,1');
err('tab passo 0', () => N.table('x', null, 0, 1, 0)); err('tab segno', () => N.table('x', null, 0, 1, -1)); err('tab troppe', () => N.table('x', null, 0, 1, 0.0001));

// --- intervallo automatico delle y ---
let yr = N.autoRange([C.compile('x³ − 3x')], -3, 3); is('y senza asintoti: curva intera', yr[0] < -18 && yr[1] > 18, true);
yr = N.autoRange([C.compile('1/(x − 1)')], -4, 4); is('y con asintoto: limitata', yr[1] < 50, true);
yr = N.autoRange([C.compile('3')], -5, 5); is('y costante', yr[0] < 3 && yr[1] > 3, true);

// --- frazioni (tasto ▭/▭, segno ⌟) ---
eq('fr 2/3', C.evaluate('2⌟3'), 2 / 3); eq('fr somma', C.evaluate('2⌟3+1⌟6'), 5 / 6); eq('fr mista', C.evaluate('1⌟1⌟2'), 1.5);
eq('fr mista neg', C.evaluate('−1⌟1⌟2'), -1.5); eq('fr potenza prima', C.evaluate('2⌟3²'), 2 / 9); eq('fr parentesi', C.evaluate('(1+2)⌟(4+5)'), 1 / 3);
eq('fr den neg', C.evaluate('2⌟−3'), -2 / 3); eq('fr per', C.evaluate('3·2⌟3'), 2); eq('fr implicita', C.evaluate('2⌟3π'), 2 * Math.PI / 3);
eq('fr esponente', C.evaluate('2^2⌟3'), 4 / 3); eq('fr esp tra parentesi', C.evaluate('8^(1⌟3)'), 2); eq('fr radice', C.evaluate('√(4)⌟3'), 2 / 3);
eq('fr ans', C.evaluate('ans⌟4', { ans: 3 }), 0.75); eq('fr memoria', C.evaluate('A⌟2', { vars: { A: 5 } }), 2.5);
eq('fr compile', C.compile('1⌟x')(4), 0.25);
err('fr den 0', () => C.evaluate('2⌟0')); err('fr incompleta', () => C.evaluate('2⌟')); err('fr senza num', () => C.evaluate('⌟3'));
err('fr 4 parti', () => C.evaluate('1⌟2⌟3⌟4')); err('fr mista den 0', () => C.evaluate('1⌟2⌟0'));
is('fr parti', JSON.stringify(C.fracParts(7 / 3)), '{"neg":false,"p":7,"q":3,"w":2,"r":1}');
is('fr parti neg', JSON.stringify(C.fracParts(-0.75)), '{"neg":true,"p":3,"q":4,"w":0,"r":3}'); is('fr parti π', C.fracParts(Math.PI), null);
const NF = (n, d) => '<span class="nf"><span class="nn">' + n + '</span><span class="nd">' + d + '</span></span>';
is('nat 2/3', C.natural('2⌟3'), NF('2', '3')); is('nat mista', C.natural('1⌟1⌟2'), '1' + NF('1', '2'));
is('nat parentesi', C.natural('(1+2)⌟(4+5)'), NF('1+2', '4+5')); is('nat potenza', C.natural('2^2⌟3'), NF('2<sup>2</sup>', '3'));
is('nat quadrato', C.natural('2⌟3²'), NF('2', '3²')); is('nat somma', C.natural('2⌟3+1⌟6'), NF('2', '3') + '+' + NF('1', '6'));
is('nat vuoto', C.natural('2⌟'), NF('2', '<span class="ph"></span>')); is('nat senza frazioni', C.natural('2+3'), '2+3');
is('nat escape', C.natural('<b>'), '&lt;b&gt;');

// --- equazioni fratte ---
const frR = (src, o) => N.fractional(src, o || {});
const txt = (r, l) => (r.res.find(x => x.l === l) || {}).text;
r = frR('x/(x−1) + 1/(x+1) = 2/(x²−1)');
is('fr1 sol', r.roots.join(), '-3'); is('fr1 CE', txt(r, 'Condizioni di esistenza'), 'x ≠ −1 ;  x ≠ 1'); has('fr1 scomp', r, 'x² − 1 = (x + 1)·(x − 1)');
has('fr1 mcm', r, 'm.c.m. = (x + 1)·(x − 1)'); has('fr1 intera', r, 'equazione intera x² + 2x − 3 = 0'); has('fr1 scartata', r, 'x = 1  → NON accettabile');
r = frR('x/(x−2) − 2/(x+2) = 8/(x²−4)'); is('fr2 impossibile', r.roots.length, 0); is('fr2 testo', txt(r, 'Risultato'), 'Equazione impossibile (le soluzioni trovate non rispettano le C.E.)');
r = frR('(x+1)/(x−2) = 3'); is('fr3 7/2', r.roots.join(), '3.5'); is('fr3 frazione', r.res[1].text, '7/2 = 3,5');
r = frR('1/(2x) + 1/(3x−3) = 1'); is('fr4 sol', r.roots.map(x => x.toFixed(12)).join(), '0.333333333333,1.500000000000'); has('fr4 mcm', r, 'm.c.m. = 6·x·(x − 1)'); has('fr4 intera', r, '6x² − 11x + 3 = 0');
r = frR('x/(x−1) = 1/(x−1)'); is('fr5', r.roots.length, 0); has('fr5 scartata', r, 'NON accettabile');
r = frR('1/(x−2) + 1/(x−2) = 2/(x−2)'); is('fr6 indeterminata', txt(r, 'Risultato'), 'Indeterminata: ogni x con x ≠ 2');
r = frR('x/(x−3) = (2x−3)/(x²−6x+9)'); has('fr7 quadrato', r, '= (x − 3)²'); has('fr7 mcm', r, 'm.c.m. = (x − 3)²'); eq('fr7 x1', r.roots[0], (5 - Math.sqrt(13)) / 2); eq('fr7 x2', r.roots[1], (5 + Math.sqrt(13)) / 2);
r = frR('1/(1+1/x) = 2'); is('fr8 annidata', r.roots.join(), '-2'); is('fr8 CE', txt(r, 'Condizioni di esistenza'), 'x ≠ −1 ;  x ≠ 0');
r = frR('1/(x²+1) = 1/2'); is('fr9 nessuna CE', txt(r, 'Condizioni di esistenza'), 'nessuna'); is('fr9 sol', r.roots.join(), '-1,1');
r = frR('1/(x^4-5x^2+4) = 1/4'); is('fr10 grado 4', r.roots.length, 3); eq('fr10 √5', r.roots[2], Math.sqrt(5)); is('fr10 CE', txt(r, 'Condizioni di esistenza'), 'x ≠ −2 ;  x ≠ −1 ;  x ≠ 1 ;  x ≠ 2');
r = frR('x^(−1) = 4'); is('fr11 esponente negativo', r.roots.join(), '0.25');
r = frR('2⌟x = 1'); is('fr12 tasto frazione', r.roots.join(), '2');
r = frR('A/x = 2', { vars: { A: 6 } }); is('fr13 memoria', r.roots.join(), '3');
r = frR('(2x−1)/(4x²−1) = 1/3'); is('fr14 CE frazioni', txt(r, 'Condizioni di esistenza'), 'x ≠ −1/2 ;  x ≠ 1/2'); is('fr14 sol', r.roots.join(), '1');
r = frR('2x + 1 = 5'); is('fr15 intera', r.roots.join(), '2'); has('fr15 nessun den', r, 'l’equazione è intera');
err('fr sin(x)', () => frR('sin(x)/x = 1')); err('fr x^x', () => frR('x^x = 2')); err('fr senza x', () => frR('5 = 3')); err('fr div 0', () => frR('1/0 = x'));
err('fr esponente non intero', () => frR('x^0.5 = 2')); err('fr vuota', () => frR(''));

// --- campo di esistenza ---
const DM = (src, o) => N.domain(src, Object.assign({ from: -10, to: 10 }, o || {}));
is('dom polinomio', DM('x²−3x').text, 'ogni x reale'); is('dom polinomio iv', DM('x²−3x').iv, 'ℝ');
is('dom 1/(x−1)', DM('1/(x−1)').text, 'x ≠ 1'); is('dom 1/(x−1) iv', DM('1/(x−1)').iv, ']−∞ ; 1[ ∪ ]1 ; +∞[');
is('dom (x+1)/(x²−4)', DM('(x+1)/(x²−4)').text, 'x ≠ −2 ;  x ≠ 2');
is('dom √(x+2)', DM('sqrt(x+2)').text, 'x ≥ −2'); is('dom √(x²−4)', DM('√(x²−4)').text, 'x ≤ −2  ∨  x ≥ 2');
is('dom √ fratto', DM('sqrt((x−1)/(x+2))').text, 'x < −2  ∨  x ≥ 1');
is('dom ln', DM('ln(x)').text, 'x > 0'); is('dom ln(x²−1)', DM('ln(x²−1)').text, 'x < −1  ∨  x > 1'); is('dom log', DM('log(x−3)').text, 'x > 3');
is('dom log base x', DM('log(x;8)').text, '0 < x < 1  ∨  x > 1');
is('dom tan deg', DM('tan(x)').text, 'x ≠ 90° + k·180°'); is('dom tan rad', DM('tan(x)', { angle: 'rad' }).text, 'x ≠ π/2 + k·π');
is('dom tan(2x)', DM('tan(2x)').text, 'x ≠ (90° + k·180°) / 2');
is('dom arcsin', DM('asin(x/2)').text, '−2 ≤ x ≤ 2'); is('dom arcsin iv', DM('asin(x/2)').iv, '[−2 ; 2]');
is('dom x^(1/2)', DM('x^(1/2)').text, 'x ≥ 0'); is('dom x^x', DM('x^x').text, 'x > 0'); is('dom x⁻¹', DM('x⁻¹').text, 'x ≠ 0'); is('dom x^(−2)', DM('x^(−2)').text, 'x ≠ 0');
is('dom radice dispari', DM('3ˣ√(x)').text, 'ogni x reale'); is('dom radice pari', DM('4ˣ√(x−1)').text, 'x ≥ 1');
is('dom 1/(x²+1)', DM('1/(x²+1)').text, 'ogni x reale'); is('dom somma', DM('1/x + sqrt(4−x²)').text, '−2 ≤ x < 0  ∨  0 < x ≤ 2');
is('dom ln/(x−1)', DM('ln(x)/(x−1)').text, '0 < x < 1  ∨  x > 1'); is('dom tasto frazione', DM('2⌟(x−3)').text, 'x ≠ 3');
is('dom un punto', DM('sqrt(−x²)').text, 'x = 0'); is('dom irrazionale', DM('1/(x²−2)').text, 'x ≠ −√2 ;  x ≠ √2');
is('dom frazione', DM('1/(2x−1)').text, 'x ≠ 1/2'); is('dom annidata', DM('1/(1+1/x)').text, 'x ≠ −1 ;  x ≠ 0');
r = DM('sqrt(x)/ln(x)'); is('dom numerico', r.exact, false); is('dom numerico testo', r.text, '0 < x < 1  ∨  1 < x ≤ 10');
r = DM('1/sin(x)'); is('dom 1/sin', r.text, '−10 ≤ x < 0  ∨  0 < x ≤ 10');
has('dom condizioni', { steps: DM('(x+1)/(x²−4)').conds }, 'Denominatore: x² − 4 ≠ 0  →  x ≠ −2 ;  x ≠ 2');
is('dom has', [DM('ln(x)').has(0), DM('ln(x)').has(1), DM('tan(x)').has(90), DM('tan(x)').has(45)].join(), 'false,true,false,true');

// --- segno e asintoti ---
const ST = (src, o) => N.study(src, Object.assign({ from: -10, to: 10 }, o || {}));
const AS = r => [r.asym.vert.map(v => v.text).join(',') + r.asym.periodic.join(','), r.asym.plus ? r.asym.plus.kind + ' ' + r.asym.plus.txt : '-', r.asym.minus ? r.asym.minus.kind + ' ' + r.asym.minus.txt : '-'].join(' | ');
r = ST('1/(x−1)'); is('as 1/(x−1)', AS(r), 'x = 1 | orizzontale y = 0 | orizzontale y = 0'); is('as limiti', r.asym.vert[0].lim, 'x → 1⁻: f → −∞ ;  x → 1⁺: f → +∞');
is('se 1/(x−1)', [r.sign.pos, r.sign.neg, r.sign.zero].join(' / '), 'x > 1 / x < 1 / mai');
r = ST('(x+1)/(x²−4)'); is('as (x+1)/(x²−4)', AS(r), 'x = −2,x = 2 | orizzontale y = 0 | orizzontale y = 0');
is('se (x+1)/(x²−4)', [r.sign.pos, r.sign.neg, r.sign.zero].join(' / '), '−2 < x < −1  ∨  x > 2 / x < −2  ∨  −1 < x < 2 / x = −1');
r = ST('(2x²+1)/(x²−1)'); is('as stesso grado', AS(r), 'x = −1,x = 1 | orizzontale y = 2 | orizzontale y = 2');
r = ST('(x²+1)/(x−1)'); is('as obliquo', AS(r), 'x = 1 | obliquo y = x + 1 | obliquo y = x + 1');
r = ST('(3x−1)/(x+2)'); is('as y = 3', AS(r), 'x = −2 | orizzontale y = 3 | orizzontale y = 3'); is('se zero frazione', r.sign.zero, 'x = 1/3');
r = ST('x³/(x+1)'); is('as grado alto', AS(r), 'x = −1 | - | -');
r = ST('(x²−1)/(x−1)'); is('as eliminabile', AS(r), ' | obliquo y = x + 1 | obliquo y = x + 1'); has('as eliminabile testo', { steps: r.asym.steps }, 'discontinuità eliminabile');
r = ST('1/x²'); is('as 1/x² limiti', r.asym.vert[0].lim, 'x → 0⁻: f → +∞ ;  x → 0⁺: f → +∞'); is('se 1/x²', r.sign.pos, 'x ≠ 0');
r = ST('x²−3x'); is('as polinomio', AS(r), ' | - | -'); is('se polinomio', r.sign.neg, '0 < x < 3');
r = ST('ln(x)'); is('as ln', AS(r), 'x = 0 | - | -'); is('as ln limite', r.asym.vert[0].lim, 'x → 0⁺: f → −∞'); is('se ln', r.sign.neg, '0 < x < 1');
r = ST('ln(x)/(x−1)'); is('as ln/(x−1)', AS(r), 'x = 0 | orizzontale y = 0 | -');
r = ST('e^x'); is('as e^x', AS(r), ' | - | orizzontale y = 0');
r = ST('e^(1/x)'); is('as e^(1/x)', AS(r), 'x = 0 | orizzontale y = 1 | orizzontale y = 1'); is('se e^(1/x)', r.sign.pos, '−10 ≤ x < 0  ∨  0 < x ≤ 10');
r = ST('sqrt(x²+1)'); is('as √(x²+1)', AS(r), ' | obliquo y = x | obliquo y = −x');
r = ST('sqrt(x²+2x)'); is('as √(x²+2x)', AS(r), ' | obliquo y = x + 1 | obliquo y = −x − 1');
r = ST('x+1/sqrt(x)'); is('as x+1/√x', AS(r), 'x = 0 | obliquo y = x | -');
r = ST('sin(x)/x'); is('as sin(x)/x', AS(r), ' | orizzontale y = 0 | orizzontale y = 0');
r = ST('tan(x)'); is('as tan', AS(r), 'x = 90° + k·180° | - | -'); is('se tan', r.sign.zero, 'x = 0');
r = ST('atan(x)', { angle: 'rad' }); is('as arctan', AS(r), ' | orizzontale y = π/2 | orizzontale y = −π/2');
r = ST('sqrt(4−x²)'); is('se zeri bordo', r.sign.zero, 'x = −2 ;  x = 2'); is('as √(4−x²)', AS(r), ' | - | -');

console.log('Risultati: ' + ok + ' superati, ' + fail + ' falliti');
if (fail) process.exitCode = 1;
