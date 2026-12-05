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

console.log('Risultati: ' + ok + ' superati, ' + fail + ' falliti');
if (fail) process.exitCode = 1;
