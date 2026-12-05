/* Calcolatrice di Meccanica — nucleo di calcolo (nessuna dipendenza dall'interfaccia).
   Unità interne: N, mm, MPa (= N/mm²), N·mm. */
(function (root) {
  'use strict';

  /* ======================= FORMATTAZIONE ======================= */
  const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

  function groupInt(s) {
    // separatore delle migliaia: spazio fine (non si confonde con la virgola decimale)
    if (s.length <= 4) return s;
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function fmt(x, sig) {
    sig = sig || 5;
    if (typeof x !== 'number' || isNaN(x)) return '—';
    if (!isFinite(x)) return x > 0 ? '∞' : '−∞';
    if (x === 0) return '0';
    const ax = Math.abs(x);
    const upper = sig >= 10 ? 1e12 : 1e9;
    if (ax >= 1e-4 && ax < upper) {
      const n = Number(x.toPrecision(sig));
      let str = Math.abs(n).toString();
      if (str.indexOf('e') >= 0) str = Math.abs(n).toFixed(12).replace(/0+$/, '').replace(/\.$/, '');
      const parts = str.split('.');
      let out = groupInt(parts[0]);
      if (parts[1]) out += ',' + parts[1];
      return (n < 0 ? '−' : '') + out;
    }
    let e = x.toExponential(sig - 1); // es. "1.2340e-7"
    let [m, ex] = e.split('e');
    if (m.indexOf('.') >= 0) m = m.replace(/0+$/, '').replace(/\.$/, '');
    m = m.replace('.', ',').replace('-', '−');
    const exs = String(parseInt(ex, 10)).split('').map(c => SUP[c]).join('');
    return m + ' × 10' + exs;
  }

  /* ======================= CALCOLATRICE (parser) ======================= */
  const FUNCS = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sqrt', 'cbrt', 'ln', 'log', 'exp', 'abs', 'pol', 'rec'];
  const TWO_ARGS = { log: 'log(base ; numero)', pol: 'Pol(x ; y)', rec: 'Rec(r ; θ)' };
  const ONLY_TWO = { pol: true, rec: true };
  // nomi italiani usati a scuola (sen, tg, arcsen…)
  const ALIAS = { sen: 'sin', tg: 'tan', arcsen: 'asin', arcsin: 'asin', arccos: 'acos', arctan: 'atan', arctg: 'atan', radq: 'sqrt' };
  const CONSTS = { pi: Math.PI, e: Math.E };
  const VARS = ['A', 'B', 'C', 'D', 'X', 'Y', 'M'];
  const INFIX = { ncr: true, npr: true };

  class CalcError extends Error {}

  const NUM_RE = '(\\d+(?:[.,]\\d+)?)';
  // 12°30′15″  ·  30′  ·  15″  →  valore in gradi decimali, seguito dal segno «°»
  const DMS_RE = new RegExp(NUM_RE + '°(?:\\s*' + NUM_RE + '′)?(?:\\s*' + NUM_RE + '″)?|' + NUM_RE + '′(?:\\s*' + NUM_RE + '″)?|' + NUM_RE + '″', 'g');
  function dmsToDeg(src) {
    const n = x => x === undefined ? 0 : parseFloat(x.replace(',', '.'));
    return src.replace(DMS_RE, (all, d, m, s, m2, s2, s3) => {
      const v = d !== undefined ? n(d) + n(m) / 60 + n(s) / 3600 : (m2 !== undefined ? n(m2) / 60 + n(s2) / 3600 : n(s3) / 3600);
      return ' (' + String(v) + ')° ';
    });
  }

  function tokenize(src) {
    let s = String(src).replace(/[’']/g, '′').replace(/[”"]/g, '″');
    s = dmsToDeg(s);
    s = s.replace(/×|·/g, '*').replace(/÷|:/g, '/').replace(/−/g, '-')
      .replace(/π/g, ' pi ')
      // esponenti in apice: x⁴ → x^4, x⁻¹ → x^(-1)
      .replace(/(⁻?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (all, neg, d) => {
        const n = d.split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('');
        return neg ? '^(-' + n + ')' : '^' + n;
      });
    const t = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9]/.test(c) || ((c === '.' || c === ',') && /[0-9]/.test(s[i + 1] || ''))) {
        let j = i;
        while (j < s.length && /[0-9]/.test(s[j])) j++;
        if (s[j] === '.' || s[j] === ',') { j++; while (j < s.length && /[0-9]/.test(s[j])) j++; }
        // esponente: 2e3, 2,5E-4 (solo se segue una cifra)
        if ((s[j] === 'e' || s[j] === 'E') && (/[0-9]/.test(s[j + 1] || '') || (/[+-]/.test(s[j + 1] || '') && /[0-9]/.test(s[j + 2] || '')))) {
          j += 2;
          while (j < s.length && /[0-9]/.test(s[j])) j++;
        }
        const num = parseFloat(s.slice(i, j).replace(',', '.'));
        t.push({ t: 'num', v: num });
        i = j; continue;
      }
      if (c === 'ˣ' && s[i + 1] === '√') { t.push({ t: 'xroot' }); i += 2; continue; }
      if (/[a-zA-Z]/.test(c)) {
        let j = i;
        while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
        const raw = s.slice(i, j);
        let id = raw.toLowerCase();
        if (ALIAS[id]) id = ALIAS[id];
        const known = id === 'ans' || FUNCS.indexOf(id) >= 0 || CONSTS[id] !== undefined || INFIX[id];
        if (known) t.push({ t: 'id', v: id });
        else if ((raw.length === 1 || raw === raw.toUpperCase() || !/^\s*\(/.test(s.slice(j))) && raw.split('').every(ch => VARS.indexOf(ch.toUpperCase()) >= 0 || ch === 'e')) {
          // lettere scritte di seguito: AB = A·B (come sulla calcolatrice)
          raw.split('').forEach(ch => t.push(ch === 'e' ? { t: 'id', v: 'e' } : { t: 'var', v: ch.toUpperCase() }));
        } else t.push({ t: 'id', v: id });
        i = j; continue;
      }
      if (c === '√') { t.push({ t: 'root' }); i++; continue; }
      if (c === '⌟') { t.push({ t: 'frac' }); i++; continue; } // frazione (tasto ■/□): 2⌟3 = 2/3 ; 1⌟1⌟2 = 1 e 1/2
      if ('+-*/^()!%°;'.indexOf(c) >= 0) { t.push({ t: c }); i++; continue; }
      throw new CalcError('Carattere non valido: «' + c + '»');
    }
    return t;
  }

  // radice n-esima: radice dispari di un negativo ammessa (ˣ√ come sulla calcolatrice)
  function nthRoot(n, x) {
    if (n === 0) throw new CalcError('Radice di indice 0 non definita');
    let r;
    if (x < 0) {
      if (!(Number.isInteger(n) && Math.abs(n) % 2 === 1)) throw new CalcError('Radice di indice pari di un numero negativo');
      r = -Math.pow(-x, 1 / n);
    } else r = n === 3 ? Math.cbrt(x) : Math.pow(x, 1 / n);
    if (Number.isInteger(n) && n > 0) { // radici esatte (∜16 = 2, non 1,9999…)
      const k = Math.round(r);
      if (k !== 0 && Math.pow(k, n) === x) return k;
    }
    return r;
  }
  function checkInt(x, name) {
    if (!Number.isInteger(x) || x < 0) throw new CalcError(name + ': servono numeri interi ≥ 0');
  }
  function nCr(n, k) {
    checkInt(n, 'nCr'); checkInt(k, 'nCr');
    if (k > n) throw new CalcError('nCr: deve essere r ≤ n');
    k = Math.min(k, n - k);
    let r = 1;
    for (let i = 1; i <= k; i++) { r = r * (n - k + i) / i; if (!isFinite(r)) throw new CalcError('Risultato troppo grande'); }
    return r < 9e15 ? Math.round(r) : r;
  }
  function nPr(n, k) {
    checkInt(n, 'nPr'); checkInt(k, 'nPr');
    if (k > n) throw new CalcError('nPr: deve essere r ≤ n');
    let r = 1;
    for (let i = 0; i < k; i++) { r *= n - i; if (!isFinite(r)) throw new CalcError('Risultato troppo grande'); }
    return r;
  }

  /* opts: angle 'deg'|'rad' · ans · vars {A: …} · out (oggetto che riceve Pol/Rec: out.set = {X, Y}) */
  function evaluate(src, opts) {
    opts = opts || {};
    const deg = opts.angle !== 'rad';
    const ans = typeof opts.ans === 'number' ? opts.ans : 0;
    const vars = opts.vars || {};
    const out = opts.out || {};
    const tk = opts.tokens || tokenize(src);
    if (!tk.length) throw new CalcError('Espressione vuota');
    let p = 0;
    const peek = () => tk[p];
    const next = () => tk[p++];

    const toRad = x => deg ? x * Math.PI / 180 : x;
    const fromRad = x => deg ? x * 180 / Math.PI : x;

    function trig(name, x) {
      if (deg) {
        const r = ((x % 360) + 360) % 360; // valori esatti per gli angoli notevoli
        if (name === 'sin') { if (r === 0 || r === 180) return 0; if (r === 90) return 1; if (r === 270) return -1; if (r === 30 || r === 150) return 0.5; if (r === 210 || r === 330) return -0.5; }
        if (name === 'cos') { if (r === 90 || r === 270) return 0; if (r === 0) return 1; if (r === 180) return -1; if (r === 60 || r === 300) return 0.5; if (r === 120 || r === 240) return -0.5; }
        if (name === 'tan') { if (r === 90 || r === 270) throw new CalcError('Tangente non definita (90°)'); if (r === 0 || r === 180) return 0; if (r === 45 || r === 225) return 1; if (r === 135 || r === 315) return -1; }
      }
      return Math[name](toRad(x));
    }

    function logBase(b, x) {
      if (b <= 0 || b === 1) throw new CalcError('log: la base deve essere > 0 e ≠ 1');
      if (x <= 0) throw new CalcError('log: argomento ≤ 0');
      if (b === 10) return Math.log10(x);
      if (b === 2) return Math.log2(x);
      const r = Math.log(x) / Math.log(b);
      const k = Math.round(r);
      return Math.abs(r - k) < 1e-12 && Math.pow(b, k) === x ? k : r;
    }

    function applyFunc(name, a) {
      const x = a[0];
      if (a.length > 1 && !TWO_ARGS[name]) throw new CalcError(name + ': vuole un solo valore');
      if (ONLY_TWO[name] && a.length !== 2) throw new CalcError('Scrivi ' + TWO_ARGS[name] + ' (separati da «;»)');
      switch (name) {
        case 'sin': case 'cos': case 'tan': return trig(name, x);
        case 'asin': case 'acos':
          if (x < -1 || x > 1) throw new CalcError(name + ': argomento fuori da [−1; 1]');
          return fromRad(Math[name](x));
        case 'atan': return fromRad(Math.atan(x));
        case 'sqrt': if (x < 0) throw new CalcError('Radice di un numero negativo'); return Math.sqrt(x);
        case 'cbrt': return Math.cbrt(x);
        case 'ln': if (x <= 0) throw new CalcError('ln: argomento ≤ 0'); return Math.log(x);
        case 'log': return a.length === 2 ? logBase(a[0], a[1]) : logBase(10, x);
        case 'exp': return Math.exp(x);
        case 'abs': return Math.abs(x);
        case 'pol': {
          // da coordinate cartesiane a polari: r e θ (θ tra −180° e 180°)
          const r = Math.hypot(a[0], a[1]);
          const th = r === 0 ? 0 : fromRad(Math.atan2(a[1], a[0]));
          out.set = { X: r, Y: th }; out.kind = 'pol';
          return r;
        }
        case 'rec': {
          const r = a[0], th = a[1];
          const xx = r * trig('cos', th), yy = r * trig('sin', th);
          out.set = { X: xx, Y: yy }; out.kind = 'rec';
          return xx;
        }
      }
      throw new CalcError('Funzione sconosciuta: ' + name);
    }

    function startsPrimary(tok) {
      return tok && (tok.t === 'num' || tok.t === 'id' || tok.t === 'var' || tok.t === '(' || tok.t === 'root') && !(tok.t === 'id' && INFIX[tok.v]);
    }

    function parseExpr() {
      let v = parseTerm();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = next().t;
        const r = parseTerm();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }
    function parseTerm() {
      let v = parseUnary();
      for (;;) {
        const tok = peek();
        if (tok && (tok.t === '*' || tok.t === '/')) {
          next();
          const r = parseUnary();
          if (tok.t === '/') { if (r === 0) throw new CalcError('Divisione per zero'); v = v / r; } else v = v * r;
        } else if (startsPrimary(tok)) {
          v = v * parseFrac(); // moltiplicazione implicita: 2π, 3(4+1), 2A
        } else break;
      }
      return v;
    }
    function parseUnary() {
      const tok = peek();
      if (tok && tok.t === '-') { next(); return -parseUnary(); }
      if (tok && tok.t === '+') { next(); return parseUnary(); }
      return parseFrac();
    }
    // frazione: viene dopo potenze e radici, prima del segno meno (come sulla Casio): 2⌟3² = 2/9
    // operando con segno, senza frazioni (esponente, radicando di ˣ√, parti di una frazione)
    function fracPart() {
      const tok = peek();
      if (tok && tok.t === '-') { next(); return -fracPart(); }
      if (tok && tok.t === '+') { next(); return fracPart(); }
      return parsePower();
    }
    function fracDen() {
      if (!peek() || peek().t === 'frac') throw new CalcError('Frazione incompleta: scrivi numeratore, tasto frazione, denominatore');
      return fracPart();
    }
    function parseFrac() {
      const a = parsePower();
      if (!peek() || peek().t !== 'frac') return a;
      next();
      const b = fracDen();
      if (peek() && peek().t === 'frac') { // frazione mista: intero, numeratore, denominatore
        next();
        const c = fracDen();
        if (c === 0) throw new CalcError('Divisione per zero');
        if (peek() && peek().t === 'frac') throw new CalcError('Una frazione mista ha tre parti: intero ⌟ numeratore ⌟ denominatore');
        return a < 0 ? a - b / c : a + b / c;
      }
      if (b === 0) throw new CalcError('Divisione per zero');
      return a / b;
    }
    function parsePower() {
      let base = parsePostfix();
      for (;;) {
        const tok = peek();
        if (tok && tok.t === '^') {
          next();
          const ex = fracPart(); // associativa a destra: 2^3^2 = 2^9 ; la frazione non entra nell'esponente: 2^2⌟3 = 4/3
          const r = Math.pow(base, ex);
          if (isNaN(r)) throw new CalcError('Potenza non definita');
          return r;
        }
        if (tok && tok.t === 'xroot') { next(); return nthRoot(base, fracPart()); }
        if (tok && tok.t === 'id' && INFIX[tok.v]) {
          next();
          const k = parsePostfix();
          base = tok.v === 'ncr' ? nCr(base, k) : nPr(base, k);
          continue;
        }
        return base;
      }
    }
    function parsePostfix() {
      let v = parsePrimary();
      for (;;) {
        const tok = peek();
        if (tok && tok.t === '!') {
          next();
          if (v < 0 || Math.floor(v) !== v) throw new CalcError('Fattoriale solo di interi ≥ 0');
          if (v > 170) throw new CalcError('Fattoriale troppo grande');
          let f = 1; for (let k = 2; k <= v; k++) f *= k; v = f;
        } else if (tok && tok.t === '%') { next(); v = v / 100; }
        else if (tok && tok.t === '°') { next(); v = deg ? v : v * Math.PI / 180; } // angolo in gradi
        else return v;
      }
    }
    function closeParen() {
      // la parentesi di chiusura finale può mancare (come sulle calcolatrici)
      if (peek() && peek().t === ')') next();
      else if (peek()) throw new CalcError(peek().t === ';' ? '«;» si usa solo dentro log( ), Pol( ) e Rec( )' : 'Manca una parentesi «)»');
    }
    function parseParen() { const v = parseExpr(); closeParen(); return v; }
    function parseArgs() {
      const a = [parseExpr()];
      while (peek() && peek().t === ';') { next(); a.push(parseExpr()); }
      closeParen();
      return a;
    }
    function parsePrimary() {
      const tok = next();
      if (!tok) throw new CalcError('Espressione incompleta');
      if (tok.t === 'num') return tok.v;
      if (tok.t === '(') return parseParen();
      if (tok.t === 'root') {
        const x = parsePower();
        if (x < 0) throw new CalcError('Radice di un numero negativo');
        return Math.sqrt(x);
      }
      if (tok.t === 'var') {
        if (typeof vars[tok.v] !== 'number') {
          if (tok.v === 'M') return 0;
          throw new CalcError('La memoria ' + tok.v + ' è vuota (si riempie con STO)' + (tok.v === 'X' ? '. Per moltiplicare usa ×' : ''));
        }
        return vars[tok.v];
      }
      if (tok.t === 'id') {
        if (tok.v === 'ans') return ans;
        if (Object.prototype.hasOwnProperty.call(CONSTS, tok.v)) return CONSTS[tok.v];
        if (FUNCS.indexOf(tok.v) >= 0) {
          let a;
          if (peek() && peek().t === '(') { next(); a = parseArgs(); }
          else a = [parsePostfix()]; // sin 30
          return applyFunc(tok.v, a);
        }
        if (INFIX[tok.v]) throw new CalcError((tok.v === 'ncr' ? 'nCr' : 'nPr') + ': scrivi prima n, poi nCr, poi r (es. 5nCr2)');
        throw new CalcError('Nome sconosciuto: «' + tok.v + '»');
      }
      if (tok.t === 'frac') throw new CalcError('Scrivi prima il numeratore, poi il tasto frazione, poi il denominatore');
      throw new CalcError('Simbolo inatteso: «' + (tok.t === 'xroot' ? 'ˣ√' : tok.t) + '»');
    }

    const v = parseExpr();
    if (p < tk.length && tk[p].t === ';') throw new CalcError('«;» si usa solo dentro log( ), Pol( ) e Rec( )');
    if (p < tk.length) throw new CalcError('Simbolo inatteso: «' + (tk[p].t === 'num' ? tk[p].v : tk[p].t === 'var' || tk[p].t === 'id' ? tk[p].v : tk[p].t === 'frac' ? '⌟' : tk[p].t) + '»');
    if (!isFinite(v)) throw new CalcError('Risultato troppo grande');
    return v;
  }

  // espressione tradotta una volta sola, da calcolare molte volte (grafici, tabelle)
  function compile(src, opts) {
    const tokens = tokenize(src);
    if (!tokens.length) throw new CalcError('Espressione vuota');
    return x => {
      const o = Object.assign({}, opts || {}, { tokens: tokens });
      o.vars = Object.assign({}, (opts && opts.vars) || {}, { X: x });
      return evaluate(null, o);
    };
  }

  /* ======================= FORMATI DEL RISULTATO ======================= */
  const supNum = n => String(n).split('').map(c => SUP[c]).join('');
  const PREFIX = { '-12': 'p (pico)', '-9': 'n (nano)', '-6': 'µ (micro)', '-3': 'm (milli)', '3': 'k (kilo)', '6': 'M (mega)', '9': 'G (giga)', '12': 'T (tera)' };
  // notazione ingegneristica: esponente multiplo di 3 (corrisponde ai prefissi k, M, m, µ…)
  function fmtEng(x, sig) {
    sig = sig || 10;
    if (typeof x !== 'number' || !isFinite(x)) return fmt(x);
    if (x === 0) return '0';
    let e = Math.floor(Math.log10(Math.abs(x)) / 3) * 3;
    let m = Number((x / Math.pow(10, e)).toPrecision(sig));
    if (Math.abs(m) >= 1000) { e += 3; m = Number((x / Math.pow(10, e)).toPrecision(sig)); }
    if (Math.abs(m) < 1) { e -= 3; m = Number((x / Math.pow(10, e)).toPrecision(sig)); }
    let ms = Math.abs(m).toString();
    if (ms.indexOf('e') >= 0) ms = Math.abs(m).toFixed(9).replace(/0+$/, '').replace(/\.$/, '');
    ms = (m < 0 ? '−' : '') + ms.replace('.', ',');
    if (e === 0) return ms;
    return ms + ' × 10' + supNum(e) + (PREFIX[String(e)] ? '   → ' + PREFIX[String(e)] : '');
  }
  // frazione p/q con denominatore fino a 100 000 (frazioni continue); null se non esiste
  function toFraction(x, maxDen) {
    maxDen = maxDen || 100000;
    if (typeof x !== 'number' || !isFinite(x) || Math.abs(x) >= 1e10) return null;
    const sgn = x < 0 ? -1 : 1, ax = Math.abs(x);
    let h0 = 0, h1 = 1, k0 = 1, k1 = 0, b = ax;
    for (let i = 0; i < 40; i++) {
      const a = Math.floor(b);
      const h2 = a * h1 + h0, k2 = a * k1 + k0;
      if (k2 > maxDen) return null;
      h0 = h1; h1 = h2; k0 = k1; k1 = k2;
      if (Math.abs(ax - h1 / k1) <= 1e-12 * Math.max(1, ax)) return [sgn * h1, k1];
      const f = b - a;
      if (f < 1e-15) return null;
      b = 1 / f;
    }
    return null;
  }
  function fmtFrac(x) {
    const f = toFraction(x);
    if (!f) return null;
    const [p, q] = f;
    if (q === 1) return (p < 0 ? '−' : '') + Math.abs(p);
    const s = (p < 0 ? '−' : '') + Math.abs(p) + '/' + q;
    if (Math.abs(p) > q) {
      const w = Math.floor(Math.abs(p) / q), r = Math.abs(p) % q;
      return s + '   (= ' + (p < 0 ? '−' : '') + w + ' e ' + r + '/' + q + ')';
    }
    return s;
  }
  // parti di una frazione per il disegno: { neg, p, q, w (intero della mista), r (resto) } ; null se non esiste
  function fracParts(x) {
    const f = toFraction(x);
    if (!f) return null;
    const p = Math.abs(f[0]), q = f[1];
    return { neg: f[0] < 0, p: p, q: q, w: Math.floor(p / q), r: p % q };
  }
  // «display naturale»: l'espressione in HTML con le frazioni ⌟ disegnate una sopra l'altra
  // (stesse precedenze del calcolo: potenze e radici prima della frazione)
  function natural(src) {
    const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const toks = String(src).match(/\d+(?:[.,]\d*)?(?:E[+\-−]?\d*)?|[A-Za-z]+\(|ˣ√\(|√\(|ans|pi|nCr|nPr|[()⌟^]|[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+|[\s\S]/g) || [];
    let i = 0;
    function list(inGroup) {
      const items = [];
      while (i < toks.length) {
        const t = toks[i++];
        if (t === ')') { if (inGroup) return { items: items, closed: true }; items.push({ k: 't', v: t }); continue; }
        if (t.length > 1 && t[t.length - 1] === '(' || t === '(') { const g = list(true); items.push({ k: 'g', open: t, kids: g.items, closed: g.closed }); }
        else items.push({ k: t === '⌟' ? 'f' : t === '^' ? 'p' : 't', v: t });
      }
      return { items: items, closed: false };
    }
    const POST = /^([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+|[!%°′″])$/, SIGN = /^[−+-]$/, PH = { k: 'ph' };
    const isOp = n => n && (n.k === 'g' || n.k === 'seq' || n.k === 'pow' || n.k === 'fr' || (n.k === 't' && !SIGN.test(n.v) && !/^[×÷*/:;,\s]$/.test(n.v) && !POST.test(n.v)));
    function build(items) {
      items = items.map(n => n.k === 'g' ? Object.assign({}, n, { kids: build(n.kids) }) : n);
      // radice senza parentesi e segni postfissi (², !, %, °) attaccati all'operando
      let a = [];
      for (let k = 0; k < items.length; k++) {
        const n = items[k];
        if (n.k === 't' && POST.test(n.v) && isOp(a[a.length - 1])) a[a.length - 1] = { k: 'seq', kids: [a[a.length - 1], n] };
        else a.push(n);
      }
      // potenze: base ^ (segno) operando
      let b = [];
      for (let k = 0; k < a.length; k++) {
        if (a[k].k === 'p' && isOp(b[b.length - 1])) {
          let e = PH, sg = null;
          if (a[k + 1] && a[k + 1].k === 't' && SIGN.test(a[k + 1].v)) { sg = a[k + 1]; k++; }
          if (isOp(a[k + 1]) && a[k + 1].k !== 'fr') { e = a[k + 1]; k++; }
          b[b.length - 1] = { k: 'pow', b: b[b.length - 1], e: sg ? { k: 'seq', kids: [sg, e] } : e };
        } else b.push(a[k]);
      }
      // √ senza parentesi prende l'operando che segue
      let c = [];
      for (let k = b.length - 1; k >= 0; k--) {
        if (b[k].k === 't' && b[k].v === '√' && isOp(c[0])) c[0] = { k: 'seq', kids: [b[k], c[0]] };
        else c.unshift(b[k]);
      }
      // frazioni: numeratore = operando prima del ⌟, denominatore = operando dopo (anche con segno)
      const out = [];
      const take = k => {
        let sg = null;
        if (c[k] && c[k].k === 't' && SIGN.test(c[k].v)) { sg = c[k]; k++; }
        let n = PH;
        if (isOp(c[k]) && c[k].k !== 'f') { n = c[k]; k++; }
        return [sg ? { k: 'seq', kids: [sg, n] } : n, k];
      };
      for (let k = 0; k < c.length; k++) {
        if (c[k].k !== 'f') { out.push(c[k]); continue; }
        const num = isOp(out[out.length - 1]) && out[out.length - 1].k !== 'fr' ? out.pop() : PH;
        let [den, k2] = take(k + 1);
        if (c[k2] && c[k2].k === 'f') {
          const [d2, k3] = take(k2 + 1);
          out.push({ k: 'fr', w: num, n: den, d: d2 }); k = k3 - 1;
        } else { out.push({ k: 'fr', n: num, d: den }); k = k2 - 1; }
      }
      return out;
    }
    const inner = n => n.k === 'g' && n.open === '(' ? n.kids.map(r).join('') : r(n);
    function r(n) {
      if (n.k === 'ph') return '<span class="ph"></span>';
      if (n.k === 't' || n.k === 'f' || n.k === 'p') return esc(n.k === 'f' ? '⌟' : n.v);
      if (n.k === 'seq') return n.kids.map(r).join('');
      if (n.k === 'g') return esc(n.open) + n.kids.map(r).join('') + (n.closed ? ')' : '');
      if (n.k === 'pow') return r(n.b) + '<sup>' + inner(n.e) + '</sup>';
      return (n.w ? r(n.w) : '') + '<span class="nf"><span class="nn">' + inner(n.n) + '</span><span class="nd">' + inner(n.d) + '</span></span>';
    }
    return build(list(false).items).map(r).join('');
  }
  // gradi decimali → gradi, primi, secondi (secondi arrotondati al centesimo)
  function fmtDMS(x) {
    if (typeof x !== 'number' || !isFinite(x)) return fmt(x);
    const cs = Math.round(Math.abs(x) * 360000); // centesimi di secondo
    const d = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), s = (cs % 6000) / 100;
    return (x < 0 ? '−' : '') + d + '°' + m + '′' + String(s).replace('.', ',') + '″';
  }

  /* ======================= UNITÀ DI MISURA ======================= */
  // fattore = quante unità interne vale 1 unità indicata
  const PI = Math.PI;
  const UNITS = {
    force:   { base: 'N',    list: [['N', 1], ['daN', 10], ['kN', 1e3]] },
    length:  { base: 'mm',   list: [['mm', 1], ['cm', 10], ['m', 1e3]] },
    area:    { base: 'mm²',  list: [['mm²', 1], ['cm²', 100], ['m²', 1e6]] },
    stress:  { base: 'MPa',  list: [['MPa', 1], ['N/mm²', 1], ['GPa', 1e3], ['bar', 0.1], ['kPa', 1e-3], ['Pa', 1e-6]] },
    moment:  { base: 'N·mm', list: [['N·mm', 1], ['N·m', 1e3], ['daN·m', 1e4], ['kN·m', 1e6]] },
    dist:    { base: 'N/mm', list: [['N/mm', 1], ['N/m', 1e-3], ['daN/m', 1e-2], ['kN/m', 1]] },
    inertia: { base: 'mm⁴',  list: [['mm⁴', 1], ['cm⁴', 1e4]] },
    modulus: { base: 'mm³',  list: [['mm³', 1], ['cm³', 1e3]] },
    none:    { base: '',     list: [['', 1]] },
    percent: { base: '%',    list: [['%', 1]] },
    // grandezze nel Sistema Internazionale (moduli diversi dalla resistenza dei materiali)
    lenSI:   { base: 'm',    list: [['m', 1], ['mm', 1e-3], ['cm', 1e-2], ['km', 1e3]] },
    areaSI:  { base: 'm²',   list: [['m²', 1], ['cm²', 1e-4], ['mm²', 1e-6]] },
    volume:  { base: 'm³',   list: [['m³', 1], ['dm³ (litri)', 1e-3], ['cm³', 1e-6], ['mm³', 1e-9]] },
    time:    { base: 's',    list: [['s', 1], ['min', 60], ['h', 3600]] },
    speed:   { base: 'm/s',  list: [['m/s', 1], ['m/min', 1 / 60], ['km/h', 1 / 3.6]] },
    accel:   { base: 'm/s²', list: [['m/s²', 1]] },
    omega:   { base: 'rad/s', list: [['rad/s', 1], ['giri/min', 2 * PI / 60], ['giri/s', 2 * PI]] },
    mass:    { base: 'kg',   list: [['kg', 1], ['g', 1e-3], ['t', 1e3]] },
    torque:  { base: 'N·m',  list: [['N·m', 1], ['N·mm', 1e-3], ['daN·m', 10], ['kN·m', 1e3]] },
    power:   { base: 'W',    list: [['W', 1], ['kW', 1e3], ['CV', 735.49875]] },
    energy:  { base: 'J',    list: [['J', 1], ['kJ', 1e3], ['Wh', 3600], ['kWh', 3.6e6]] },
    pressure:{ base: 'Pa',   list: [['Pa', 1], ['kPa', 1e3], ['bar', 1e5], ['MPa', 1e6], ['N/mm²', 1e6], ['atm', 101325]] },
    flow:    { base: 'm³/s', list: [['m³/s', 1], ['L/s', 1e-3], ['L/min', 1e-3 / 60], ['m³/h', 1 / 3600]] },
    tempK:   { base: 'K',    list: [['°C', 1, 273.15], ['K', 1, 0]] },
    dtemp:   { base: 'K',    list: [['K (= °C di differenza)', 1]] },
    density: { base: 'kg/m³', list: [['kg/m³', 1], ['kg/dm³', 1e3], ['g/cm³', 1e3]] },
    cspec:   { base: 'J/(kg·K)', list: [['J/(kg·K)', 1], ['kJ/(kg·K)', 1e3]] },
    rgas:    { base: 'J/(kg·K)', list: [['J/(kg·K)', 1]] },
    alpha:   { base: '1/K',  list: [['1/K', 1], ['×10⁻⁶ 1/K', 1e-6]] },
    kvisc:   { base: 'm²/s', list: [['m²/s', 1], ['mm²/s (cSt)', 1e-6]] },
    massInertia: { base: 'kg·m²', list: [['kg·m²', 1]] },
    freq:    { base: 'Hz',   list: [['Hz', 1], ['kHz', 1e3]] },
    volt:    { base: 'V',    list: [['V', 1], ['mV', 1e-3], ['kV', 1e3]] },
    amp:     { base: 'A',    list: [['A', 1], ['mA', 1e-3]] },
    ohm:     { base: 'Ω',    list: [['Ω', 1], ['kΩ', 1e3], ['MΩ', 1e6]] },
    farad:   { base: 'F',    list: [['F', 1], ['mF', 1e-3], ['µF', 1e-6], ['nF', 1e-9], ['pF', 1e-12]] },
    henry:   { base: 'H',    list: [['H', 1], ['mH', 1e-3], ['µH', 1e-6]] },
    resist:  { base: 'Ω·mm²/m', list: [['Ω·mm²/m', 1], ['Ω·m', 1e6]] },
    va:      { base: 'VA',   list: [['VA', 1], ['kVA', 1e3]] },
    var:     { base: 'var',  list: [['var', 1], ['kvar', 1e3]] },
    angle:   { base: '°',    list: [['°', 1], ['rad', 180 / PI]] },
    energyH: { base: 'J',    list: [['J', 1]] },
    hardness:{ base: '',     list: [['', 1]] },
    feed:    { base: 'mm/giro', list: [['mm/giro', 1]] },
    feedz:   { base: 'mm/dente', list: [['mm/dente', 1]] },
    mrr:     { base: 'cm³/min', list: [['cm³/min', 1]] },
  };
  // unità aggiuntive mostrate nei risultati
  const ALT = {
    force: [['kN', 1e3]],
    moment: [['N·m', 1e3], ['kN·m', 1e6]],
    area: [['cm²', 100]],
    inertia: [['cm⁴', 1e4]],
    modulus: [['cm³', 1e3]],
    stress: [],
    speed: [['m/min', 1 / 60], ['km/h', 1 / 3.6]],
    omega: [['giri/min', 2 * PI / 60]],
    power: [['kW', 1e3], ['CV', 735.49875]],
    energy: [['kJ', 1e3], ['kWh', 3.6e6]],
    pressure: [['bar', 1e5], ['MPa', 1e6]],
    flow: [['L/min', 1e-3 / 60], ['m³/h', 1 / 3600]],
    tempK: [['°C', 1, 273.15]],
    torque: [['N·mm', 1e-3]],
    volume: [['dm³ (litri)', 1e-3]],
    time: [['min', 60]],
  };
  function unitEntry(q, u) {
    const L = UNITS[q].list;
    for (let i = 0; i < L.length; i++) if (L[i][0] === u) return L[i];
    throw new Error('Unità sconosciuta ' + u);
  }
  function unitFactor(q, u) { return unitEntry(q, u)[1]; }
  function toBase(q, u, x) { const e = unitEntry(q, u); return x * e[1] + (e[2] || 0); }
  function fromBase(q, u, x) { const e = unitEntry(q, u); return (x - (e[2] || 0)) / e[1]; }
  function fq(x, q, sig) { // valore + unità interna
    const u = UNITS[q] ? UNITS[q].base : '';
    return fmt(x, sig) + (u ? ' ' + u : '');
  }

  /* ======================= SEZIONI ======================= */
  const SHAPES = {
    cerchio:   { label: 'Cerchio pieno', dims: [['d', 'diametro d']] },
    quadrato:  { label: 'Quadrato', dims: [['a', 'lato a']] },
    rettangolo:{ label: 'Rettangolo', dims: [['b', 'base b'], ['h', 'altezza h (nel piano del carico)']] },
    tubo:      { label: 'Tubo (corona circolare)', dims: [['D', 'diametro esterno D'], ['d', 'diametro interno d']] },
    rettcavo:  { label: 'Rettangolo cavo', dims: [['B', 'base esterna B'], ['H', 'altezza esterna H'], ['b', 'base interna b'], ['h', 'altezza interna h']] },
    area:      { label: 'Area nota (solo A)', dims: [['A', 'area A']] },
  };

  function section(shape, d) {
    const P = Math.PI;
    const pos = (k) => { if (!(d[k] > 0)) throw new CalcError('La dimensione ' + k + ' deve essere maggiore di zero'); };
    const s = { shape: shape, label: SHAPES[shape].label, steps: [] };
    switch (shape) {
      case 'cerchio':
        pos('d');
        s.A = P * d.d * d.d / 4; s.J = P * Math.pow(d.d, 4) / 64; s.W = P * Math.pow(d.d, 3) / 32; s.ymax = d.d / 2; s.k = 4 / 3;
        s.Jmin = s.J; s.Jp = 2 * s.J; s.Wt = P * Math.pow(d.d, 3) / 16;
        s.steps.Jp = 'Jp = π·d⁴/32 = ' + fq(s.Jp, 'inertia'); s.steps.Wt = 'Wt = π·d³/16 = π·' + fmt(d.d) + '³/16 = ' + fq(s.Wt, 'modulus');
        s.steps.push('A = π·d²/4 = π·' + fmt(d.d) + '²/4 = ' + fq(s.A, 'area'));
        s.fJ = 'J = π·d⁴/64'; s.fW = 'W = π·d³/32'; s.fk = 'τmax = 4/3 · τmedia';
        s.steps.J = 'J = π·d⁴/64 = π·' + fmt(d.d) + '⁴/64 = ' + fq(s.J, 'inertia');
        s.steps.W = 'W = π·d³/32 = π·' + fmt(d.d) + '³/32 = ' + fq(s.W, 'modulus');
        break;
      case 'quadrato':
        pos('a');
        s.A = d.a * d.a; s.J = Math.pow(d.a, 4) / 12; s.W = Math.pow(d.a, 3) / 6; s.ymax = d.a / 2; s.k = 1.5; s.Jmin = s.J;
        s.steps.push('A = a² = ' + fmt(d.a) + '² = ' + fq(s.A, 'area'));
        s.steps.J = 'J = a⁴/12 = ' + fmt(d.a) + '⁴/12 = ' + fq(s.J, 'inertia');
        s.steps.W = 'W = a³/6 = ' + fmt(d.a) + '³/6 = ' + fq(s.W, 'modulus');
        s.fk = 'τmax = 3/2 · τmedia';
        break;
      case 'rettangolo':
        pos('b'); pos('h');
        s.A = d.b * d.h; s.J = d.b * Math.pow(d.h, 3) / 12; s.W = d.b * d.h * d.h / 6; s.ymax = d.h / 2; s.k = 1.5;
        s.Jmin = Math.min(s.J, d.h * Math.pow(d.b, 3) / 12);
        s.steps.push('A = b·h = ' + fmt(d.b) + '·' + fmt(d.h) + ' = ' + fq(s.A, 'area'));
        s.steps.J = 'J = b·h³/12 = ' + fmt(d.b) + '·' + fmt(d.h) + '³/12 = ' + fq(s.J, 'inertia');
        s.steps.W = 'W = b·h²/6 = ' + fmt(d.b) + '·' + fmt(d.h) + '²/6 = ' + fq(s.W, 'modulus');
        s.fk = 'τmax = 3/2 · τmedia';
        break;
      case 'tubo': {
        pos('D'); pos('d');
        if (d.d >= d.D) throw new CalcError('Il diametro interno d deve essere minore di D');
        const D = d.D, di = d.d;
        s.A = P * (D * D - di * di) / 4; s.J = P * (Math.pow(D, 4) - Math.pow(di, 4)) / 64; s.W = s.J / (D / 2); s.ymax = D / 2;
        s.k = 4 / 3 * (D * D + D * di + di * di) / (D * D + di * di);
        s.Jmin = s.J; s.Jp = 2 * s.J; s.Wt = s.Jp / (D / 2);
        s.steps.Jp = 'Jp = π·(D⁴ − d⁴)/32 = ' + fq(s.Jp, 'inertia'); s.steps.Wt = 'Wt = π·(D⁴ − d⁴)/(16·D) = ' + fq(s.Wt, 'modulus');
        s.steps.push('A = π·(D² − d²)/4 = π·(' + fmt(D) + '² − ' + fmt(di) + '²)/4 = ' + fq(s.A, 'area'));
        s.steps.J = 'J = π·(D⁴ − d⁴)/64 = π·(' + fmt(D) + '⁴ − ' + fmt(di) + '⁴)/64 = ' + fq(s.J, 'inertia');
        s.steps.W = 'W = J/(D/2) = π·(D⁴ − d⁴)/(32·D) = ' + fq(s.W, 'modulus');
        s.fk = 'τmax = 4/3 · (D² + D·d + d²)/(D² + d²) · τmedia';
        break;
      }
      case 'rettcavo': {
        ['B', 'H', 'b', 'h'].forEach(pos);
        if (d.b >= d.B || d.h >= d.H) throw new CalcError('Le dimensioni interne devono essere minori di quelle esterne');
        const B = d.B, H = d.H, b = d.b, h = d.h;
        s.A = B * H - b * h; s.J = (B * Math.pow(H, 3) - b * Math.pow(h, 3)) / 12; s.W = s.J / (H / 2); s.ymax = H / 2;
        const S = (B * H * H - b * h * h) / 8; // momento statico di metà sezione rispetto all'asse neutro
        s.k = S * s.A / (s.J * (B - b));
        s.Jmin = Math.min(s.J, (H * Math.pow(B, 3) - h * Math.pow(b, 3)) / 12);
        s.steps.push('A = B·H − b·h = ' + fmt(B) + '·' + fmt(H) + ' − ' + fmt(b) + '·' + fmt(h) + ' = ' + fq(s.A, 'area'));
        s.steps.J = 'J = (B·H³ − b·h³)/12 = ' + fq(s.J, 'inertia');
        s.steps.W = 'W = J/(H/2) = (B·H³ − b·h³)/(6·H) = ' + fq(s.W, 'modulus');
        s.fk = 'τmax = T·S/(J·(B − b)) (Jourawski), S = (B·H² − b·h²)/8';
        break;
      }
      case 'area':
        pos('A');
        s.A = d.A; s.J = NaN; s.W = NaN; s.k = NaN; s.Jmin = NaN;
        s.steps.push('A = ' + fq(s.A, 'area'));
        break;
      default: throw new CalcError('Sezione sconosciuta');
    }
    return s;
  }

  /* ======================= MATERIALI ======================= */
  // EN 10025-2, spessori 3–16 mm, valori minimi. Verificare sempre col proprio testo.
  const MATERIALS = [
    { id: 'S235', label: 'S235 (ex Fe360)', Re: 235, Rm: 360, E: 210000 },
    { id: 'S275', label: 'S275 (ex Fe430)', Re: 275, Rm: 410, E: 210000 },
    { id: 'S355', label: 'S355 (ex Fe510)', Re: 355, Rm: 470, E: 210000 },
  ];

  /* ======================= SCHEMI DI TRAVE ======================= */
  // x da 0 a l (mm). Convenzioni: carichi verso il basso positivi; M > 0 tende le fibre inferiori;
  // T = dM/dx.
  const BEAMS = {
    app_F_mezzo: { label: 'Trave appoggiata – carico concentrato in mezzeria', load: 'F' },
    app_F_a:     { label: 'Trave appoggiata – carico concentrato a distanza a', load: 'F', needA: true },
    app_q:       { label: 'Trave appoggiata – carico uniformemente distribuito', load: 'q' },
    mens_F:      { label: 'Mensola – carico concentrato all’estremità libera', load: 'F' },
    mens_q:      { label: 'Mensola – carico uniformemente distribuito', load: 'q' },
  };

  function beam(kind, p) {
    // p: {F (N), q (N/mm), l (mm), a (mm), E (MPa), J (mm⁴)}
    const l = p.l;
    if (!(l > 0)) throw new CalcError('La luce l deve essere maggiore di zero');
    const r = { kind: kind, l: l, steps: [], res: [] };
    const EJ = (p.E > 0 && p.J > 0) ? p.E * p.J : null;
    switch (kind) {
      case 'app_F_mezzo': case 'app_F_a': {
        const F = p.F;
        const a = kind === 'app_F_mezzo' ? l / 2 : p.a;
        if (!(a > 0 && a < l)) throw new CalcError('La distanza a deve essere compresa tra 0 e l');
        const b = l - a;
        const RA = F * b / l, RB = F * a / l;
        const M = F * a * b / l;
        r.RA = RA; r.RB = RB; r.Mmax = M; r.xM = a; r.Tmax = Math.max(Math.abs(RA), Math.abs(RB));
        r.T = x => (x < a ? RA : RA - F);
        r.Mx = x => (x <= a ? RA * x : RB * (l - x));
        r.jumps = [a];
        if (kind === 'app_F_mezzo') {
          r.steps.push('R_A = R_B = F/2 = ' + fq(F, 'force') + '/2 = ' + fq(RA, 'force'));
          r.steps.push('Mf,max = F·l/4 = ' + fq(F, 'force') + ' · ' + fq(l, 'length') + '/4 = ' + fq(M, 'moment') + '  (in x = l/2)');
          if (EJ) { r.f = F * Math.pow(l, 3) / (48 * EJ); r.steps.push('f = F·l³/(48·E·J) = ' + fq(r.f, 'length') + '  (in mezzeria)'); }
        } else {
          r.steps.push('b = l − a = ' + fq(b, 'length'));
          r.steps.push('R_A = F·b/l = ' + fq(RA, 'force') + ' ;  R_B = F·a/l = ' + fq(RB, 'force'));
          r.steps.push('Mf,max = F·a·b/l = ' + fq(M, 'moment') + '  (sotto il carico, x = a)');
          if (EJ) { r.f = F * a * a * b * b / (3 * EJ * l); r.steps.push('f (sotto il carico) = F·a²·b²/(3·E·J·l) = ' + fq(r.f, 'length')); }
        }
        break;
      }
      case 'app_q': {
        const q = p.q;
        const R = q * l / 2, M = q * l * l / 8;
        r.RA = R; r.RB = R; r.Mmax = M; r.xM = l / 2; r.Tmax = Math.abs(R);
        r.T = x => R - q * x;
        r.Mx = x => R * x - q * x * x / 2;
        r.steps.push('Q = q·l = ' + fq(q * l, 'force') + ' (carico totale)');
        r.steps.push('R_A = R_B = q·l/2 = ' + fq(R, 'force'));
        r.steps.push('Mf,max = q·l²/8 = ' + fq(M, 'moment') + '  (in x = l/2)');
        if (EJ) { r.f = 5 * q * Math.pow(l, 4) / (384 * EJ); r.steps.push('f = 5·q·l⁴/(384·E·J) = ' + fq(r.f, 'length') + '  (in mezzeria)'); }
        break;
      }
      case 'mens_F': {
        const F = p.F;
        r.R = F; r.Mi = F * l; r.Mmax = -F * l; r.xM = 0; r.Tmax = Math.abs(F);
        r.T = () => F;
        r.Mx = x => -F * (l - x);
        r.steps.push('Incastro in x = 0, estremità libera in x = l');
        r.steps.push('R = F = ' + fq(F, 'force'));
        r.steps.push('M_incastro = F·l = ' + fq(F * l, 'moment') + '  (tende le fibre superiori)');
        if (EJ) { r.f = F * Math.pow(l, 3) / (3 * EJ); r.steps.push('f (estremità libera) = F·l³/(3·E·J) = ' + fq(r.f, 'length')); }
        break;
      }
      case 'mens_q': {
        const q = p.q;
        r.R = q * l; r.Mi = q * l * l / 2; r.Mmax = -q * l * l / 2; r.xM = 0; r.Tmax = Math.abs(q * l);
        r.T = x => q * (l - x);
        r.Mx = x => -q * (l - x) * (l - x) / 2;
        r.steps.push('Incastro in x = 0, estremità libera in x = l');
        r.steps.push('R = q·l = ' + fq(q * l, 'force'));
        r.steps.push('M_incastro = q·l²/2 = ' + fq(q * l * l / 2, 'moment') + '  (tende le fibre superiori)');
        if (EJ) { r.f = q * Math.pow(l, 4) / (8 * EJ); r.steps.push('f (estremità libera) = q·l⁴/(8·E·J) = ' + fq(r.f, 'length')); }
        break;
      }
      default: throw new CalcError('Schema sconosciuto');
    }
    return r;
  }

  /* ======================= CALCOLATORI ======================= */
  const SQ3 = Math.sqrt(3);
  function verdict(val, amm, sym, ammSym) {
    if (!(amm > 0)) return null;
    ammSym = ammSym || (sym.charAt(0) + 'amm');
    const ok = Math.abs(val) <= amm;
    return {
      ok: ok,
      text: (ok ? 'VERIFICATA: ' : 'NON VERIFICATA: ') + sym + ' = ' + fq(Math.abs(val), 'stress') + (ok ? ' ≤ ' : ' > ') + ammSym + ' = ' + fq(amm, 'stress') +
        '  (sfruttamento ' + fmt(Math.abs(val) / amm * 100, 3) + ' %)',
    };
  }

  const RM = 'Resistenza dei materiali';
  const TOPICS = [
    { id: 'trazione', label: 'Trazione e compressione', area: RM },
    { id: 'taglio', label: 'Taglio', area: RM },
    { id: 'flessione', label: 'Flessione', area: RM },
    { id: 'sezioni', label: 'Sezioni', area: RM },
    { id: 'materiali', label: 'Tensioni ammissibili', area: RM },
  ];

  const DIMSHAPES = {
    cerchio: 'Cerchio pieno (diametro d)',
    quadrato: 'Quadrato (lato a)',
    rett_b: 'Rettangolo con base b nota',
    rett_k: 'Rettangolo con rapporto h/b noto',
    tubo_k: 'Tubo con rapporto d/D noto',
  };

  const CALCS = [
    /* ---------- TRAZIONE ---------- */
    {
      id: 'trz-verifica', topic: 'trazione', title: 'Verifica a trazione / compressione',
      formula: ['σ = N / A', 'Verifica: σ ≤ σamm'],
      note: 'Per aste compresse snelle serve anche la verifica a carico di punta (in arrivo).',
      inputs: [
        { k: 'N', label: 'Sforzo normale N', q: 'force', u: 'N' },
        { k: 'sec', kind: 'section', label: 'Sezione' },
        { k: 'amm', label: 'Tensione ammissibile σamm', q: 'stress', u: 'MPa', optional: true },
      ],
      example: { N: '25000', sec: { shape: 'cerchio', d: '20' }, amm: '160' },
      run(v) {
        const s = v.sec;
        const sig = v.N / s.A;
        const steps = s.steps.slice();
        steps.push('σ = N / A = ' + fq(v.N, 'force') + ' / ' + fq(s.A, 'area') + ' = ' + fq(sig, 'stress'));
        return {
          res: [{ l: 'Area', sym: 'A', val: s.A, q: 'area' }, { l: 'Tensione normale', sym: 'σ', val: sig, q: 'stress' }],
          steps: steps, check: verdict(sig, v.amm, 'σ'),
        };
      },
    },
    {
      id: 'trz-dim', topic: 'trazione', title: 'Dimensionamento a trazione',
      formula: ['A_min = N / σamm', 'Cerchio: d = √(4·A/π)'],
      inputs: [
        { k: 'N', label: 'Sforzo normale N', q: 'force', u: 'N' },
        { k: 'amm', label: 'Tensione ammissibile σamm', q: 'stress', u: 'MPa' },
        { k: 'forma', kind: 'select', label: 'Forma della sezione', options: DIMSHAPES },
        { k: 'b', label: 'Base b', q: 'length', u: 'mm', show: v => v.forma === 'rett_b' },
        { k: 'kr', label: 'Rapporto h/b', q: 'none', u: '', show: v => v.forma === 'rett_k' },
        { k: 'kt', label: 'Rapporto d/D (minore di 1)', q: 'none', u: '', show: v => v.forma === 'tubo_k' },
      ],
      example: { N: '25000', amm: '160', forma: 'cerchio' },
      run(v) {
        if (!(v.amm > 0)) throw new CalcError('σamm deve essere maggiore di zero');
        const A = Math.abs(v.N) / v.amm;
        const steps = ['A_min = N / σamm = ' + fq(Math.abs(v.N), 'force') + ' / ' + fq(v.amm, 'stress') + ' = ' + fq(A, 'area')];
        const res = [{ l: 'Area minima', sym: 'A_min', val: A, q: 'area' }];
        dimFromArea(v, A, steps, res);
        return { res: res, steps: steps };
      },
    },
    {
      id: 'trz-allung', topic: 'trazione', title: 'Allungamento (legge di Hooke)',
      formula: ['σ = N / A', 'ε = σ / E', 'Δl = N·l / (E·A)'],
      inputs: [
        { k: 'N', label: 'Sforzo normale N', q: 'force', u: 'N' },
        { k: 'l', label: 'Lunghezza iniziale l', q: 'length', u: 'mm' },
        { k: 'E', label: 'Modulo di elasticità E', q: 'stress', u: 'MPa', def: '210000', presets: ['206000', '210000'], hint: 'Acciaio: 206 000 o 210 000 MPa, secondo il professore' },
        { k: 'sec', kind: 'section', label: 'Sezione' },
      ],
      example: { N: '25000', l: '2000', E: '210000', sec: { shape: 'cerchio', d: '20' } },
      run(v) {
        if (!(v.E > 0)) throw new CalcError('E deve essere maggiore di zero');
        if (!(v.l > 0)) throw new CalcError('l deve essere maggiore di zero');
        const s = v.sec;
        const sig = v.N / s.A, eps = sig / v.E, dl = v.N * v.l / (v.E * s.A);
        const steps = s.steps.slice();
        steps.push('σ = N / A = ' + fq(sig, 'stress'));
        steps.push('ε = σ / E = ' + fmt(sig) + ' / ' + fmt(v.E) + ' = ' + fmt(eps) + '  (= ' + fmt(eps * 100) + ' %)');
        steps.push('Δl = N·l / (E·A) = ' + fq(v.N, 'force') + ' · ' + fq(v.l, 'length') + ' / (' + fq(v.E, 'stress') + ' · ' + fq(s.A, 'area') + ') = ' + fq(dl, 'length'));
        return {
          res: [
            { l: 'Tensione', sym: 'σ', val: sig, q: 'stress' },
            { l: 'Deformazione', sym: 'ε', val: eps, q: 'none' },
            { l: 'Allungamento', sym: 'Δl', val: dl, q: 'length' },
            { l: 'Lunghezza finale', sym: 'l + Δl', val: v.l + dl, q: 'length' },
          ],
          steps: steps,
        };
      },
    },

    /* ---------- TAGLIO ---------- */
    {
      id: 'tag-verifica', topic: 'taglio', title: 'Verifica a taglio',
      formula: ['τmedia = T / A', 'τmax = k · T / A  (cerchio k = 4/3, rettangolo k = 3/2)', 'Verifica: τ ≤ τamm'],
      inputs: [
        { k: 'T', label: 'Forza di taglio T', q: 'force', u: 'N' },
        { k: 'sec', kind: 'section', label: 'Sezione' },
        { k: 'amm', label: 'Tensione tangenziale ammissibile τamm', q: 'stress', u: 'MPa', optional: true, hint: 'Se hai solo σamm: τamm = σamm/√3 (vedi «Tensioni ammissibili»)' },
      ],
      example: { T: '10000', sec: { shape: 'rettangolo', b: '20', h: '40' }, amm: '90' },
      run(v) {
        const s = v.sec;
        const tm = v.T / s.A;
        const steps = s.steps.slice();
        steps.push('τmedia = T / A = ' + fq(v.T, 'force') + ' / ' + fq(s.A, 'area') + ' = ' + fq(tm, 'stress'));
        const res = [{ l: 'Area', sym: 'A', val: s.A, q: 'area' }, { l: 'Tensione media', sym: 'τmedia', val: tm, q: 'stress' }];
        let check;
        if (s.k > 0) {
          const tmax = s.k * tm;
          steps.push(s.fk + ' → k = ' + fmt(s.k, 4));
          steps.push('τmax = k · τmedia = ' + fmt(s.k, 4) + ' · ' + fq(tm, 'stress') + ' = ' + fq(tmax, 'stress') + '  (sull’asse neutro)');
          res.push({ l: 'Tensione massima', sym: 'τmax', val: tmax, q: 'stress' });
          check = verdict(tmax, v.amm, 'τmax');
        } else {
          check = verdict(tm, v.amm, 'τmedia');
        }
        return { res: res, steps: steps, check: check };
      },
    },
    {
      id: 'tag-perni', topic: 'taglio', title: 'Perni, chiodi e bulloni a taglio',
      formula: ['τ = T / (n · m · π·d²/4)', 'n = numero di perni, m = sezioni resistenti per perno', 'Rifollamento: σrif = T / (n · d · s)'],
      inputs: [
        { k: 'T', label: 'Forza totale T', q: 'force', u: 'N' },
        { k: 'd', label: 'Diametro del perno d', q: 'length', u: 'mm' },
        { k: 'n', label: 'Numero di perni n', q: 'none', u: '', def: '1' },
        { k: 'm', kind: 'select', label: 'Sezioni resistenti per perno m', options: { '1': '1 – taglio semplice', '2': '2 – taglio doppio' } },
        { k: 'amm', label: 'τamm', q: 'stress', u: 'MPa', optional: true },
        { k: 's', label: 'Spessore s per il rifollamento', q: 'length', u: 'mm', optional: true, hint: 'Spessore della lamiera più sollecitata a contatto col perno' },
        { k: 'rif', label: 'σamm a rifollamento', q: 'stress', u: 'MPa', optional: true },
      ],
      example: { T: '20000', d: '12', n: '2', m: '2', amm: '90' },
      run(v) {
        const n = v.n, m = Number(v.m);
        if (!(n >= 1) || Math.floor(n) !== n) throw new CalcError('Il numero di perni deve essere un intero ≥ 1');
        if (!(v.d > 0)) throw new CalcError('d deve essere maggiore di zero');
        const A1 = Math.PI * v.d * v.d / 4;
        const Atot = n * m * A1;
        const tau = v.T / Atot;
        const steps = [
          'A (una sezione) = π·d²/4 = π·' + fmt(v.d) + '²/4 = ' + fq(A1, 'area'),
          'A resistente = n · m · A = ' + fmt(n) + ' · ' + m + ' · ' + fmt(A1) + ' = ' + fq(Atot, 'area'),
          'τ = T / A resistente = ' + fq(v.T, 'force') + ' / ' + fq(Atot, 'area') + ' = ' + fq(tau, 'stress'),
        ];
        const res = [{ l: 'Area resistente', sym: 'A', val: Atot, q: 'area' }, { l: 'Tensione tangenziale', sym: 'τ', val: tau, q: 'stress' }];
        let check = verdict(tau, v.amm, 'τ');
        if (v.s > 0) {
          const srif = v.T / (n * v.d * v.s);
          steps.push('σrif = T / (n · d · s) = ' + fq(v.T, 'force') + ' / (' + fmt(n) + ' · ' + fmt(v.d) + ' · ' + fmt(v.s) + ') = ' + fq(srif, 'stress'));
          res.push({ l: 'Pressione di rifollamento', sym: 'σrif', val: srif, q: 'stress' });
          const c2 = verdict(srif, v.rif, 'σrif', 'σrif,amm');
          if (c2) check = check ? { ok: check.ok && c2.ok, text: check.text + '\n' + c2.text } : c2;
        }
        return { res: res, steps: steps, check: check };
      },
    },
    {
      id: 'tag-dimperni', topic: 'taglio', title: 'Dimensionamento dei perni a taglio',
      formula: ['A_min = T / (n · m · τamm)', 'd_min = √(4·A_min/π)'],
      inputs: [
        { k: 'T', label: 'Forza totale T', q: 'force', u: 'N' },
        { k: 'n', label: 'Numero di perni n', q: 'none', u: '', def: '1' },
        { k: 'm', kind: 'select', label: 'Sezioni resistenti per perno m', options: { '1': '1 – taglio semplice', '2': '2 – taglio doppio' } },
        { k: 'amm', label: 'τamm', q: 'stress', u: 'MPa' },
      ],
      example: { T: '20000', n: '2', m: '2', amm: '90' },
      run(v) {
        const n = v.n, m = Number(v.m);
        if (!(n >= 1) || Math.floor(n) !== n) throw new CalcError('Il numero di perni deve essere un intero ≥ 1');
        if (!(v.amm > 0)) throw new CalcError('τamm deve essere maggiore di zero');
        const A = Math.abs(v.T) / (n * m * v.amm);
        const d = Math.sqrt(4 * A / Math.PI);
        return {
          res: [{ l: 'Area minima di una sezione', sym: 'A_min', val: A, q: 'area' }, { l: 'Diametro minimo', sym: 'd_min', val: d, q: 'length' }],
          steps: [
            'A_min = T / (n · m · τamm) = ' + fq(Math.abs(v.T), 'force') + ' / (' + fmt(n) + ' · ' + m + ' · ' + fq(v.amm, 'stress') + ') = ' + fq(A, 'area'),
            'd_min = √(4·A_min/π) = ' + fq(d, 'length') + '  → scegli il diametro unificato superiore',
          ],
        };
      },
    },

    /* ---------- FLESSIONE ---------- */
    {
      id: 'fle-travi', topic: 'flessione', title: 'Travi: reazioni, momento flettente e freccia',
      formula: ['Appoggiata, F in mezzeria: Mf = F·l/4', 'Appoggiata, F in a: Mf = F·a·b/l', 'Appoggiata, q: Mf = q·l²/8', 'Mensola, F: Mf = F·l', 'Mensola, q: Mf = q·l²/2'],
      inputs: [
        { k: 'schema', kind: 'select', label: 'Schema', options: mapLabels(BEAMS) },
        { k: 'F', label: 'Carico concentrato F', q: 'force', u: 'N', show: v => BEAMS[v.schema].load === 'F' },
        { k: 'q', label: 'Carico distribuito q', q: 'dist', u: 'N/m', show: v => BEAMS[v.schema].load === 'q' },
        { k: 'l', label: 'Luce l', q: 'length', u: 'm' },
        { k: 'a', label: 'Distanza a dal primo appoggio', q: 'length', u: 'm', show: v => !!BEAMS[v.schema].needA },
        { k: 'sec', kind: 'section', label: 'Sezione (facoltativa, per la freccia)', optional: true },
        { k: 'E', label: 'Modulo di elasticità E (per la freccia)', q: 'stress', u: 'MPa', def: '210000', presets: ['206000', '210000'], optional: true },
      ],
      example: { schema: 'app_F_mezzo', F: '5000', l: '2', E: '210000', sec: { shape: 'none' } },
      run(v) {
        const B = BEAMS[v.schema];
        const p = { l: v.l, a: v.a, E: v.E };
        if (B.load === 'F') p.F = v.F; else p.q = v.q;
        const steps = [];
        if (v.sec) {
          if (!(v.sec.J > 0)) throw new CalcError('Per la freccia serve una sezione con J noto (non «Area nota»)');
          p.J = v.sec.J;
          steps.push(v.sec.steps.J);
        }
        const r = beam(v.schema, p);
        const res = [];
        if (r.RA !== undefined) {
          res.push({ l: 'Reazione appoggio A', sym: 'R_A', val: r.RA, q: 'force' });
          res.push({ l: 'Reazione appoggio B', sym: 'R_B', val: r.RB, q: 'force' });
        } else {
          res.push({ l: 'Reazione all’incastro', sym: 'R', val: r.R, q: 'force' });
        }
        res.push({ l: 'Taglio massimo', sym: 'T_max', val: r.Tmax, q: 'force' });
        res.push({ l: 'Momento flettente massimo', sym: 'Mf,max', val: Math.abs(r.Mmax), q: 'moment' });
        if (r.f !== undefined) res.push({ l: 'Freccia massima', sym: 'f', val: r.f, q: 'length' });
        return { res: res, steps: steps.concat(r.steps), beam: r };
      },
    },
    {
      id: 'fle-verifica', topic: 'flessione', title: 'Verifica a flessione',
      formula: ['σmax = Mf / W', 'W = J / ymax', 'Verifica: σmax ≤ σamm'],
      inputs: [
        { k: 'M', label: 'Momento flettente Mf', q: 'moment', u: 'N·m' },
        { k: 'sec', kind: 'section', label: 'Sezione', noArea: true },
        { k: 'amm', label: 'Tensione ammissibile σamm', q: 'stress', u: 'MPa', optional: true },
      ],
      example: { M: '2500', sec: { shape: 'rettangolo', b: '30', h: '60' }, amm: '160' },
      run(v) {
        const s = v.sec;
        if (!(s.W > 0)) throw new CalcError('Serve una sezione con W noto');
        const sig = Math.abs(v.M) / s.W;
        const steps = [s.steps.J, s.steps.W, 'σmax = Mf / W = ' + fq(Math.abs(v.M), 'moment') + ' / ' + fq(s.W, 'modulus') + ' = ' + fq(sig, 'stress')];
        return {
          res: [
            { l: 'Momento d’inerzia', sym: 'J', val: s.J, q: 'inertia' },
            { l: 'Modulo di resistenza', sym: 'W', val: s.W, q: 'modulus' },
            { l: 'Tensione massima', sym: 'σmax', val: sig, q: 'stress' },
          ],
          steps: steps, check: verdict(sig, v.amm, 'σmax'),
        };
      },
    },
    {
      id: 'fle-dim', topic: 'flessione', title: 'Dimensionamento a flessione',
      formula: ['W_min = Mf / σamm', 'Cerchio: d = ∛(32·W/π)', 'Rettangolo: h = √(6·W/b)'],
      inputs: [
        { k: 'M', label: 'Momento flettente Mf', q: 'moment', u: 'N·m' },
        { k: 'amm', label: 'Tensione ammissibile σamm', q: 'stress', u: 'MPa' },
        { k: 'forma', kind: 'select', label: 'Forma della sezione', options: DIMSHAPES },
        { k: 'b', label: 'Base b', q: 'length', u: 'mm', show: v => v.forma === 'rett_b' },
        { k: 'kr', label: 'Rapporto h/b', q: 'none', u: '', show: v => v.forma === 'rett_k' },
        { k: 'kt', label: 'Rapporto d/D (minore di 1)', q: 'none', u: '', show: v => v.forma === 'tubo_k' },
      ],
      example: { M: '2500', amm: '160', forma: 'rett_k', kr: '2' },
      run(v) {
        if (!(v.amm > 0)) throw new CalcError('σamm deve essere maggiore di zero');
        const W = Math.abs(v.M) / v.amm;
        const steps = ['W_min = Mf / σamm = ' + fq(Math.abs(v.M), 'moment') + ' / ' + fq(v.amm, 'stress') + ' = ' + fq(W, 'modulus')];
        const res = [{ l: 'Modulo di resistenza minimo', sym: 'W_min', val: W, q: 'modulus' }];
        const f = v.forma;
        if (f === 'cerchio') {
          const d = Math.cbrt(32 * W / Math.PI);
          steps.push('d_min = ∛(32·W/π) = ' + fq(d, 'length'));
          res.push({ l: 'Diametro minimo', sym: 'd_min', val: d, q: 'length' });
        } else if (f === 'quadrato') {
          const a = Math.cbrt(6 * W);
          steps.push('a_min = ∛(6·W) = ' + fq(a, 'length'));
          res.push({ l: 'Lato minimo', sym: 'a_min', val: a, q: 'length' });
        } else if (f === 'rett_b') {
          if (!(v.b > 0)) throw new CalcError('b deve essere maggiore di zero');
          const h = Math.sqrt(6 * W / v.b);
          steps.push('h_min = √(6·W/b) = √(6·' + fmt(W) + '/' + fmt(v.b) + ') = ' + fq(h, 'length'));
          res.push({ l: 'Altezza minima', sym: 'h_min', val: h, q: 'length' });
        } else if (f === 'rett_k') {
          if (!(v.kr > 0)) throw new CalcError('Il rapporto h/b deve essere maggiore di zero');
          const b = Math.cbrt(6 * W / (v.kr * v.kr)), h = v.kr * b;
          steps.push('W = b·h²/6 con h = k·b → W = k²·b³/6 → b = ∛(6·W/k²) = ' + fq(b, 'length'));
          steps.push('h = k·b = ' + fmt(v.kr) + ' · ' + fmt(b) + ' = ' + fq(h, 'length'));
          res.push({ l: 'Base minima', sym: 'b_min', val: b, q: 'length' }, { l: 'Altezza minima', sym: 'h_min', val: h, q: 'length' });
        } else if (f === 'tubo_k') {
          if (!(v.kt > 0 && v.kt < 1)) throw new CalcError('Il rapporto d/D deve essere compreso tra 0 e 1');
          const D = Math.cbrt(32 * W / (Math.PI * (1 - Math.pow(v.kt, 4)))), d = v.kt * D;
          steps.push('W = π·D³·(1 − k⁴)/32 → D = ∛(32·W / (π·(1 − k⁴))) = ' + fq(D, 'length'));
          steps.push('d = k·D = ' + fq(d, 'length'));
          res.push({ l: 'Diametro esterno minimo', sym: 'D_min', val: D, q: 'length' }, { l: 'Diametro interno', sym: 'd', val: d, q: 'length' });
        }
        steps.push('Arrotonda le dimensioni per eccesso alle misure unificate.');
        return { res: res, steps: steps };
      },
    },

    /* ---------- SEZIONI ---------- */
    {
      id: 'sez-caratt', topic: 'sezioni', title: 'Caratteristiche delle sezioni',
      formula: ['A, J (asse orizzontale baricentrico), W = J / ymax', 'ρ = √(J/A) raggio d’inerzia'],
      inputs: [{ k: 'sec', kind: 'section', label: 'Sezione', noArea: true }],
      example: { sec: { shape: 'tubo', D: '40', d: '30' } },
      run(v) {
        const s = v.sec;
        const rho = Math.sqrt(s.J / s.A);
        const steps = s.steps.slice();
        steps.push(s.steps.J, s.steps.W, 'ρ = √(J/A) = ' + fq(rho, 'length'));
        if (s.fk) steps.push('Taglio: ' + s.fk + ' → k = ' + fmt(s.k, 4));
        return {
          res: [
            { l: 'Area', sym: 'A', val: s.A, q: 'area' },
            { l: 'Momento d’inerzia', sym: 'J', val: s.J, q: 'inertia' },
            { l: 'Modulo di resistenza', sym: 'W', val: s.W, q: 'modulus' },
            { l: 'Distanza fibra più lontana', sym: 'ymax', val: s.ymax, q: 'length' },
            { l: 'Raggio d’inerzia', sym: 'ρ', val: rho, q: 'length' },
            { l: 'Fattore di taglio', sym: 'k = τmax/τmedia', val: s.k, q: 'none' },
          ],
          steps: steps,
        };
      },
    },

    /* ---------- MATERIALI ---------- */
    {
      id: 'mat-amm', topic: 'materiali', title: 'Tensione ammissibile',
      formula: ['σamm = σlim / ν   (σlim = Re oppure Rm, ν = coefficiente di sicurezza)', 'τamm = σamm / √3'],
      note: 'Valori EN 10025-2 minimi per spessori 3–16 mm. Se il tuo testo usa valori o coefficienti diversi, usa quelli del testo.',
      inputs: [
        { k: 'mat', kind: 'select', label: 'Materiale', options: Object.assign({ custom: 'Inserisco io il valore' }, (() => { const o = {}; MATERIALS.forEach(m => { o[m.id] = m.label + ' – Re ' + m.Re + ', Rm ' + m.Rm + ' MPa'; }); return o; })()) },
        { k: 'rif', kind: 'select', label: 'Riferita a', options: { Re: 'Snervamento Re', Rm: 'Rottura Rm' } },
        { k: 'lim', label: 'Tensione limite σlim', q: 'stress', u: 'MPa', show: v => v.mat === 'custom' },
        { k: 'nu', label: 'Coefficiente di sicurezza ν', q: 'none', u: '', def: '2' },
      ],
      example: { mat: 'S235', rif: 'Re', nu: '1.5' },
      run(v) {
        let lim, name;
        if (v.mat === 'custom') { lim = v.lim; name = 'σlim'; }
        else { const m = MATERIALS.filter(x => x.id === v.mat)[0]; lim = m[v.rif]; name = v.rif + ' (' + m.id + ')'; }
        if (!(lim > 0)) throw new CalcError('La tensione limite deve essere maggiore di zero');
        if (!(v.nu > 0)) throw new CalcError('ν deve essere maggiore di zero');
        const s = lim / v.nu, t = s / SQ3;
        return {
          res: [{ l: 'Tensione normale ammissibile', sym: 'σamm', val: s, q: 'stress' }, { l: 'Tensione tangenziale ammissibile', sym: 'τamm', val: t, q: 'stress' }],
          steps: [
            'σamm = ' + name + ' / ν = ' + fq(lim, 'stress') + ' / ' + fmt(v.nu) + ' = ' + fq(s, 'stress'),
            'τamm = σamm / √3 = ' + fq(s, 'stress') + ' / 1,7321 = ' + fq(t, 'stress') + '  (criterio di von Mises)',
          ],
        };
      },
    },
  ];

  function mapLabels(o) { const r = {}; Object.keys(o).forEach(k => { r[k] = o[k].label; }); return r; }

  function dimFromArea(v, A, steps, res) {
    const f = v.forma;
    if (f === 'cerchio') {
      const d = Math.sqrt(4 * A / Math.PI);
      steps.push('d_min = √(4·A/π) = ' + fq(d, 'length'));
      res.push({ l: 'Diametro minimo', sym: 'd_min', val: d, q: 'length' });
    } else if (f === 'quadrato') {
      const a = Math.sqrt(A);
      steps.push('a_min = √A = ' + fq(a, 'length'));
      res.push({ l: 'Lato minimo', sym: 'a_min', val: a, q: 'length' });
    } else if (f === 'rett_b') {
      if (!(v.b > 0)) throw new CalcError('b deve essere maggiore di zero');
      const h = A / v.b;
      steps.push('h_min = A / b = ' + fq(h, 'length'));
      res.push({ l: 'Altezza minima', sym: 'h_min', val: h, q: 'length' });
    } else if (f === 'rett_k') {
      if (!(v.kr > 0)) throw new CalcError('Il rapporto h/b deve essere maggiore di zero');
      const b = Math.sqrt(A / v.kr), h = v.kr * b;
      steps.push('A = b·h = k·b² → b = √(A/k) = ' + fq(b, 'length') + ' ;  h = k·b = ' + fq(h, 'length'));
      res.push({ l: 'Base minima', sym: 'b_min', val: b, q: 'length' }, { l: 'Altezza minima', sym: 'h_min', val: h, q: 'length' });
    } else if (f === 'tubo_k') {
      if (!(v.kt > 0 && v.kt < 1)) throw new CalcError('Il rapporto d/D deve essere compreso tra 0 e 1');
      const D = Math.sqrt(4 * A / (Math.PI * (1 - v.kt * v.kt))), d = v.kt * D;
      steps.push('A = π·D²·(1 − k²)/4 → D = √(4·A / (π·(1 − k²))) = ' + fq(D, 'length') + ' ;  d = k·D = ' + fq(d, 'length'));
      res.push({ l: 'Diametro esterno minimo', sym: 'D_min', val: D, q: 'length' }, { l: 'Diametro interno', sym: 'd', val: d, q: 'length' });
    }
    steps.push('Arrotonda le dimensioni per eccesso alle misure unificate.');
  }

  /* ======================= CALCOLATORI A FORMULA ======================= */
  // Una relazione tra più grandezze: l'utente sceglie quale calcolare.
  function formulaCalc(o) {
    const opts = {};
    o.vars.forEach(x => { if (o.solve[x.k]) opts[x.k] = x.sym + ' – ' + x.label; });
    const inputs = [{ k: 'trova', kind: 'select', label: 'Cosa vuoi calcolare?', options: opts }].concat(
      o.vars.map(x => Object.assign({}, x, { label: x.label + ' ' + x.sym, show: v => v.trova !== x.k && (!x.show || x.show(v)) })));
    return {
      id: o.id, topic: o.topic, title: o.title, formula: o.formula, note: o.note, example: o.example, inputs: inputs,
      run(v) {
        const k = v.trova, X = o.vars.filter(x => x.k === k)[0];
        o.vars.forEach(x => { if (x.k !== k && !x.optional && !(x.show && !x.show(v)) && v[x.k] === undefined) throw new CalcError('Manca ' + x.sym); });
        const val = o.solve[k](v);
        if (typeof val !== 'number' || !isFinite(val)) throw new CalcError('Con questi dati ' + X.sym + ' non si può calcolare (controlla i valori)');
        const dati = o.vars.filter(x => x.k !== k && v[x.k] !== undefined && !(x.show && !x.show(v))).map(x => x.sym + ' = ' + fq(v[x.k], x.q)).join(' ;  ');
        const steps = ['Dati: ' + dati, o.expr[k] + ' = ' + fq(val, X.q)];
        if (o.extraSteps) o.extraSteps(v, val, steps);
        return { res: [{ l: X.label, sym: X.sym, val: val, q: X.q }], steps: steps };
      },
    };
  }

  function addTopics(list) { list.forEach(t => TOPICS.push(t)); }
  function addCalcs(list) { list.forEach(c => CALCS.push(c)); }

  const Core = { fmt, fq, evaluate, compile, tokenize, CalcError, fmtEng, toFraction, fmtFrac, fracParts, natural, fmtDMS, VARS, UNITS, ALT, unitFactor, toBase, fromBase, formulaCalc, addTopics, addCalcs, verdict, SHAPES, section, BEAMS, beam, MATERIALS, TOPICS, CALCS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(typeof window !== 'undefined' ? window : this);
