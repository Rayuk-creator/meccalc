/* MeccaCalc — interfaccia */
(function () {
  'use strict';
  const C = window.Core;
  const $ = (s, r) => (r || document).querySelector(s);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };

  const store = {
    get(k, d) { try { const v = localStorage.getItem('meccalc:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('meccalc:' + k, JSON.stringify(v)); } catch (e) { /* memoria non disponibile */ } },
  };

  const state = {
    angle: store.get('angle', 'deg'),
    ans: store.get('ans', 0),
    history: store.get('history', []),
    topic: store.get('topic', 'flessione'),
    calcId: store.get('calc', null),
    mDown: store.get('mDown', true), // Mf positivo verso il basso (lato fibre tese)
  };

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.hidden = true; }, 1800);
  }

  /* ======================= SCHEDE ======================= */
  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
  function showView(v) {
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    document.querySelectorAll('.view').forEach(s => s.classList.toggle('active', s.id === 'view-' + v));
    store.set('view', v);
  }

  /* ======================= CALCOLATRICE ======================= */
  const expr = $('#expr');
  state.vars = store.get('vars', {});
  state.shift = false;
  state.view = null; // formato alternativo del risultato: 'frac' | 'mixed' | 'eng' | 'dms'
  // [etichetta, azione, etichetta con SHIFT, azione con SHIFT]
  const KEYS = [
    ['SHIFT', 'shift'], ['DEG', 'mode'], ['(', 'ins:('], [')', 'ins:)'], ['⌫', 'back'], ['AC', 'clear'],
    ['x', 'ins:x', 'y', 'ins:y'], ['＝', 'ins:='], ['CALC', 'calc'], ['SOLVE', 'solve'], ['A', 'ins:A', 'B', 'ins:B'], ['C', 'ins:C', 'D', 'ins:D'],
    ['sin', 'ins:sin(', 'sin⁻¹', 'ins:asin('], ['cos', 'ins:cos(', 'cos⁻¹', 'ins:acos('], ['tan', 'ins:tan(', 'tan⁻¹', 'ins:atan('], ['x²', 'ins:^2', 'x³', 'ins:^3'], ['xʸ', 'ins:^', 'ˣ√y', 'ins:ˣ√('], ['√', 'ins:√(', '∛', 'ins:cbrt('],
    ['log', 'ins:log(', '10ˣ', 'ins:10^('], ['ln', 'ins:ln(', 'eˣ', 'ins:exp('], ['x⁻¹', 'ins:^(−1)', 'n!', 'ins:!'], ['°′″', 'dms', '→°′″', 'fmt:dms'], ['S⇔D', 'fmt:frac', 'ENG', 'fmt:eng'], ['%', 'ins:%', '|x|', 'ins:abs('],
    ['7', 'ins:7'], ['8', 'ins:8'], ['9', 'ins:9'], ['÷', 'ins:÷'], ['π', 'ins:π', 'e', 'ins:e'], ['nCr', 'ins:nCr', 'nPr', 'ins:nPr'],
    ['4', 'ins:4'], ['5', 'ins:5'], ['6', 'ins:6'], ['×', 'ins:×'], ['ANS', 'ins:ans'], ['RCL', 'var:rcl', 'STO', 'var:sto'],
    ['1', 'ins:1'], ['2', 'ins:2'], ['3', 'ins:3'], ['−', 'ins:−'], ['M+', 'mem:1', 'M−', 'mem:-1'], ['Pol', 'ins:Pol(', 'Rec', 'ins:Rec('],
    ['0', 'ins:0'], [',', 'ins:,', ';', 'ins:;'], ['×10ⁿ', 'ins:E'], ['+', 'ins:+'], ['▭/▭', 'ins:⌟', 'a b/c', 'fmt:mixed'], ['=', 'eq'],
  ];
  const keys = $('#keys');
  KEYS.forEach(([lab, act, slab, sact]) => {
    const b = el('button', 'key');
    b.type = 'button';
    b.dataset.act = act;
    if (sact) { b.dataset.sact = sact; b.appendChild(el('small', 'sh', slab)); b.classList.add('has-sh'); }
    const kl = el('span', 'kl', lab);
    if (act === 'ins:⌟') { kl.textContent = ''; kl.classList.add('fkey'); kl.innerHTML = '<span class="nf"><span class="nn"><span class="ph"></span></span><span class="nd"><span class="ph"></span></span></span>'; b.setAttribute('aria-label', 'Frazione'); }
    b.appendChild(kl);
    if (/^ins:[0-9,]$/.test(act)) b.classList.add('num');
    if (act === 'ins:x') b.classList.add('xkey');
    else if (/^ins:[÷×−+]$/.test(act)) b.classList.add('op');
    else if (act === 'eq') b.classList.add('eq');
    else if (act === 'clear' || act === 'back') b.classList.add('del');
    else if (act === 'shift') { b.classList.add('shiftkey'); b.id = 'shiftKey'; }
    else b.classList.add('fn');
    if (act === 'mode') b.id = 'modeKey';
    keys.appendChild(b);
  });
  keys.addEventListener('click', e => {
    const b = e.target.closest('.key');
    if (!b) return;
    let act = b.dataset.act;
    if (act === 'shift') { setShift(!state.shift); return; }
    if (state.shift && b.dataset.sact) act = b.dataset.sact;
    setShift(false);
    if (act.startsWith('ins:')) insert(act.slice(4));
    else if (act === 'back') backspace();
    else if (act === 'clear') { expr.value = ''; expr.dataset.done = ''; closeVarBar(); afterEdit(); }
    else if (act === 'eq') commit();
    else if (act === 'mode') { const v0 = state.view; state.angle = state.angle === 'deg' ? 'rad' : 'deg'; store.set('angle', state.angle); updateMode(); afterEdit(); if (v0) showView2(v0); }
    else if (act === 'dms') insert(dmsMark());
    else if (act.startsWith('fmt:')) showView2(act.slice(4), true);
    else if (act.startsWith('var:')) openVarBar(act.slice(4));
    else if (act.startsWith('mem:')) memAdd(Number(act.slice(4)));
    else if (act === 'calc') openCalcBar();
    else if (act === 'solve') openSolveBar();
  });
  // evita che il tocco sui tasti tolga il cursore dal campo
  keys.addEventListener('mousedown', e => { if (e.target.closest('.key')) e.preventDefault(); });

  function setShift(on) {
    state.shift = on;
    keys.classList.toggle('shifted', on);
    $('#shiftBadge').hidden = !on;
  }
  // il tasto °′″ mette °, poi ′, poi ″ (come sulla calcolatrice)
  function dmsMark() {
    const s = typeof expr.selectionStart === 'number' && expr.dataset.done !== '1' ? expr.selectionStart : expr.value.length;
    const tail = expr.dataset.done === '1' ? '' : expr.value.slice(0, s).match(/[0-9.,°′″]*$/)[0];
    return tail.indexOf('′') >= 0 ? '″' : tail.indexOf('°') >= 0 ? '′' : '°';
  }

  function toExprString(v) {
    // risultato riscritto in forma riutilizzabile: virgola decimale, E per l'esponente
    return String(Number(v.toPrecision(12))).replace('e+', 'E').replace('e', 'E').replace('.', ',');
  }
  function insert(t) {
    let [s, en] = [expr.selectionStart, expr.selectionEnd];
    if (typeof s !== 'number') { s = en = expr.value.length; }
    // dopo un risultato, un operatore continua dal risultato (ANS)
    if (t === '⌟' && expr.dataset.done !== '1' && !/[0-9A-Za-zπ)!%°′″⁰¹²³⁴⁵⁶⁷⁸⁹]$/.test(expr.value.slice(0, s))) {
      toast('Frazione: scrivi il numeratore, premi ▭/▭, poi scrivi il denominatore');
      return;
    }
    if (expr.dataset.done === '1') {
      if (/^([÷×−+^!%°′″⌟]|nCr|nPr|ˣ√)/.test(t)) { expr.value = 'ans'; s = en = 3; }
      else { expr.value = ''; s = en = 0; }
      expr.dataset.done = '';
    }
    expr.value = expr.value.slice(0, s) + t + expr.value.slice(en);
    const p = s + t.length;
    expr.setSelectionRange(p, p);
    afterEdit();
  }
  function backspace() {
    let s = expr.selectionStart, en = expr.selectionEnd;
    if (typeof s !== 'number') s = en = expr.value.length;
    expr.dataset.done = '';
    if (s !== en) { expr.value = expr.value.slice(0, s) + expr.value.slice(en); expr.setSelectionRange(s, s); }
    else if (s > 0) {
      // cancella un nome di funzione intero (es. «sin(»)
      const before = expr.value.slice(0, s);
      const m = before.match(/(asin|acos|atan|sin|cos|tan|cbrt|ln|log|exp|abs|Pol|Rec)\($|ans$|nCr$|nPr$|ˣ√\($/);
      const n = m ? m[0].length : 1;
      expr.value = before.slice(0, -n) + expr.value.slice(s);
      expr.setSelectionRange(s - n, s - n);
    }
    afterEdit();
  }
  const evOpts = out => ({ angle: state.angle, ans: state.ans, vars: state.vars, out: out });
  const hasFrac = src => String(src).indexOf('⌟') >= 0;
  // frazione disegnata (una sopra l'altra); mixed: come numero misto (2 e 1/3)
  function fracHTML(v, mixed) {
    const f = C.fracParts(v);
    if (!f) return null;
    const sg = f.neg ? '−' : '';
    const fr = (n, d) => '<span class="nf"><span class="nn">' + n + '</span><span class="nd">' + d + '</span></span>';
    if (f.q === 1) return sg + f.p;
    if (mixed && f.w > 0) return sg + f.w + (f.r ? fr(f.r, f.q) : '');
    return sg + fr(f.p, f.q);
  }
  function setPreview(html) { const p = $('#preview'); p.innerHTML = html; p.classList.toggle('big', html.indexOf('class="nf"') >= 0); }
  function updateNatural() {
    const n = $('#natural');
    const on = hasFrac(expr.value) && expr.dataset.done !== '1';
    n.hidden = !on;
    n.innerHTML = on ? C.natural(expr.value) : '';
  }
  function afterEdit() {
    const p = $('#preview');
    p.classList.remove('err');
    state.view = null;
    updateNatural();
    if (expr.dataset.done === '1') return;
    if (!expr.value.trim()) { setPreview(''); return; }
    if (expr.value.indexOf('=') >= 0) { p.textContent = 'Equazione: premi SOLVE (o =) per trovare x'; p.classList.remove('big'); return; }
    try {
      const v = C.evaluate(expr.value, evOpts({}));
      const f = hasFrac(expr.value) ? fracHTML(v) : null;
      if (f) setPreview('= ' + f);
      else { p.textContent = '= ' + C.fmt(v, 12); p.classList.remove('big'); }
    } catch (e) { setPreview(''); }
  }
  // calcola l'espressione scritta; restituisce true se riuscito
  function commit() {
    const src = expr.value.trim();
    if (!src || expr.dataset.done === '1') return !!src;
    const p = $('#preview');
    if (src.indexOf('=') >= 0) { openSolveBar(); return false; } // un'equazione si risolve con SOLVE
    try {
      const out = {};
      const v = C.evaluate(src, evOpts(out));
      state.ans = v; store.set('ans', v);
      let info = '';
      if (out.set) {
        Object.assign(state.vars, out.set); store.set('vars', state.vars);
        const u = state.angle === 'deg' ? '°' : ' rad';
        info = out.kind === 'pol'
          ? 'r = ' + C.fmt(out.set.X, 10) + ' ;  θ = ' + C.fmt(out.set.Y, 10) + u + '   (in X e Y)'
          : 'x = ' + C.fmt(out.set.X, 10) + ' ;  y = ' + C.fmt(out.set.Y, 10) + '   (in X e Y)';
      }
      state.history.push({ e: src, v: v, i: info || undefined });
      if (state.history.length > 50) state.history.shift();
      store.set('history', state.history);
      renderHistory();
      expr.value = toExprString(v);
      expr.dataset.done = '1';
      state.view = null;
      p.textContent = info; p.classList.remove('err', 'big');
      updateNatural();
      // con le frazioni il risultato si vede come frazione (come sulla Casio); S⇔D passa ai decimali
      if (!info && hasFrac(src) && C.fracParts(v) && C.fracParts(v).q !== 1) { state.view = 'frac'; setPreview('= ' + fracHTML(v)); }
      updateMem();
      return true;
    } catch (e) {
      // x (o un'altra memoria) senza valore: si chiede il valore come con CALC
      if (/La memoria [A-Z] è vuota/.test(e.message)) { openCalcBar(); return false; }
      p.textContent = e.message; p.classList.add('err');
      return false;
    }
  }
  // S⇔D, ENG, →°′″: mostrano il risultato in un altro formato (il valore non cambia)
  function showView2(kind, toggle) {
    if (expr.value.trim() && expr.dataset.done !== '1' && !commit()) return;
    if (!expr.value.trim() && !state.history.length) return;
    const p = $('#preview');
    p.classList.remove('err');
    p.classList.remove('big');
    const v = state.ans;
    if (toggle && state.view === kind && kind === 'mixed' && fracHTML(v)) { state.view = 'frac'; setPreview('= ' + fracHTML(v)); return; }
    if (toggle && state.view === kind) {
      state.view = null;
      // dalla frazione ai decimali: il valore decimale si legge nella riga
      p.textContent = kind === 'frac' || kind === 'mixed' ? '= ' + C.fmt(v, 12) : '';
      return;
    }
    state.view = kind;
    if (kind === 'frac' || kind === 'mixed') {
      const f = fracHTML(v, kind === 'mixed');
      if (f === null) p.textContent = 'Non si può scrivere come frazione (denominatore oltre 100 000)';
      else setPreview('= ' + f);
    } else if (kind === 'eng') p.textContent = '= ' + C.fmtEng(v, 10);
    else if (kind === 'dms') {
      p.textContent = state.angle === 'rad' ? '= ' + C.fmtDMS(v * 180 / Math.PI) + '   (radianti convertiti in gradi)' : '= ' + C.fmtDMS(v);
    }
  }

  /* --- memorie: STO / RCL, M+ / M− --- */
  const varBar = $('#varbar');
  function openVarBar(mode) {
    if (mode === 'sto' && expr.value.trim() && expr.dataset.done !== '1' && !commit()) return;
    varBar.innerHTML = '';
    varBar.dataset.mode = mode;
    const head = el('div', 'vb-head');
    head.appendChild(el('span', '', mode === 'sto' ? 'STO – dove salvo ' + C.fmt(state.ans, 10) + '?' : 'RCL – tocca una memoria per inserirla'));
    const x = el('button', 'vb-close', '✕'); x.type = 'button'; x.addEventListener('click', closeVarBar);
    head.appendChild(x);
    varBar.appendChild(head);
    const row = el('div', 'vb-row');
    C.VARS.forEach(n => {
      const has = typeof state.vars[n] === 'number';
      const b = el('button', 'vb-var' + (has ? '' : ' empty'));
      b.type = 'button';
      b.appendChild(el('b', '', n));
      b.appendChild(el('small', '', has ? C.fmt(state.vars[n], 6) : (n === 'M' ? '0' : 'vuota')));
      b.addEventListener('click', () => {
        if (mode === 'sto') { state.vars[n] = state.ans; store.set('vars', state.vars); toast(C.fmt(state.ans, 10) + ' salvato in ' + n); updateMem(); }
        else insert(n);
        closeVarBar();
      });
      row.appendChild(b);
    });
    varBar.appendChild(row);
    if (mode === 'sto') {
      const clr = el('button', 'vb-clear', 'Svuota tutte le memorie'); clr.type = 'button';
      clr.addEventListener('click', () => { state.vars = {}; store.set('vars', state.vars); updateMem(); closeVarBar(); toast('Memorie svuotate'); });
      varBar.appendChild(clr);
    }
    varBar.hidden = false;
  }
  function closeVarBar() { varBar.hidden = true; }

  /* --- CALC e SOLVE (come sulla Casio): x come incognita --- */
  const VNAME = n => n === 'X' ? 'x' : n === 'Y' ? 'y' : n;
  // espressione su cui lavorare: quella scritta, o l'ultima usata con CALC/SOLVE se c'è un risultato
  function workSrc() {
    if (expr.dataset.done === '1') return state.lastXSrc || '';
    return expr.value.trim();
  }
  function usedVars(src) {
    try { const tk = C.tokenize(src.replace(/=/g, '+')); return C.VARS.filter(n => tk.some(t => t.t === 'var' && t.v === n)); }
    catch (e) { return []; }
  }
  function barHead(title) {
    varBar.innerHTML = '';
    const head = el('div', 'vb-head');
    head.appendChild(el('span', '', title));
    const x = el('button', 'vb-close', '✕'); x.type = 'button'; x.addEventListener('click', closeVarBar);
    head.appendChild(x); varBar.appendChild(head);
  }
  function barField(label, value) {
    const d = el('label', 'vb-field');
    d.appendChild(el('span', 'vb-lab', label));
    const i = el('input', 'vb-in'); i.type = 'text'; i.autocomplete = 'off'; i.spellcheck = false; i.value = value;
    d.appendChild(i); varBar.appendChild(d);
    return i;
  }
  const memText = n => typeof state.vars[n] === 'number' ? toExprString(state.vars[n]) : '';
  function showXResult(src, v, info, isX) {
    state.ans = v; store.set('ans', v);
    state.lastXSrc = src;
    state.history.push({ e: src, v: v, i: info, s: isX ? 'x' : undefined });
    if (state.history.length > 50) state.history.shift();
    store.set('history', state.history);
    renderHistory();
    expr.value = toExprString(v); expr.dataset.done = '1'; state.view = null;
    const p = $('#preview'); p.classList.remove('err', 'big'); p.textContent = info;
    updateNatural(); updateMem();
  }
  function openCalcBar() {
    const src = workSrc();
    if (src.indexOf('=') >= 0) { openSolveBar(); return; }
    const vars = usedVars(src);
    if (!src || !vars.length) { toast('CALC: scrivi un’espressione con x (es. 2x² − 3x + 1), poi premi CALC'); return; }
    barHead('CALC – ' + src.replace(/X/g, 'x').replace(/Y/g, 'y') + '  con:');
    const ins = vars.map(n => [n, barField(VNAME(n) + ' =', memText(n))]);
    const res = el('div', 'vb-res'); varBar.appendChild(res);
    const go = el('button', 'btn go vb-go', 'Calcola'); go.type = 'button'; varBar.appendChild(go);
    const run = () => {
      res.classList.remove('err');
      try {
        ins.forEach(([n, i]) => {
          if (!i.value.trim()) throw new C.CalcError('Scrivi il valore di ' + VNAME(n));
          state.vars[n] = C.evaluate(i.value, evOpts({}));
        });
        store.set('vars', state.vars);
        const v = C.evaluate(src, evOpts({}));
        const info = ins.map(([n]) => VNAME(n) + ' = ' + C.fmt(state.vars[n], 10)).join(' ;  ');
        showXResult(src, v, info);
        res.textContent = '= ' + C.fmt(v, 12) + '   (cambia il valore e ricalcola)';
        ins.forEach(([n, i]) => { i.value = memText(n); });
        ins[0][1].select();
      } catch (e) { res.textContent = e.message; res.classList.add('err'); }
    };
    go.addEventListener('click', run);
    ins.forEach(([, i]) => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } }));
    varBar.hidden = false;
    ins[0][1].focus(); ins[0][1].select();
  }
  function openSolveBar() {
    const src = workSrc();
    if (!src || usedVars(src).indexOf('X') < 0) { toast('SOLVE: scrivi un’equazione con x (es. x² − 2 ＝ 7, oppure x³ − 5 che vale 0), poi premi SOLVE'); return; }
    barHead('SOLVE – trova x in  ' + src.replace(/X/g, 'x').replace(/Y/g, 'y') + (src.indexOf('=') < 0 ? ' = 0' : ''));
    const g = barField('Valore di partenza x =', memText('X') || '0');
    varBar.appendChild(el('p', 'vb-hint', 'Trova la soluzione più vicina al valore di partenza (come sulla Casio). Per le altre soluzioni cambia il valore di partenza, oppure usa Equazioni.'));
    const res = el('div', 'vb-res'); varBar.appendChild(res);
    const go = el('button', 'btn go vb-go', 'Risolvi'); go.type = 'button'; varBar.appendChild(go);
    const run = () => {
      res.classList.remove('err');
      try {
        const guess = C.evaluate(g.value || '0', evOpts({}));
        const o = { angle: state.angle, ans: state.ans, vars: state.vars, guess: guess };
        const r = N.solve(src, o);
        if (!r.roots.length) throw new C.CalcError('Nessuna soluzione trovata vicino a x = ' + C.fmt(guess, 8) + ': prova un altro valore di partenza');
        const x = r.roots[0];
        state.vars.X = x; store.set('vars', state.vars);
        const [L, R] = src.indexOf('=') >= 0 ? src.split('=') : [src, '0'];
        let chk = '';
        try { const d = C.evaluate(L, evOpts({})) - C.evaluate(R, evOpts({})); chk = '   (primo − secondo membro = ' + C.fmt(Math.abs(d) < 1e-12 ? 0 : d, 4) + ')'; } catch (e) { /* niente verifica */ }
        showXResult(src, x, 'SOLVE: soluzione x, salvata in X' + chk.replace('   (', ' ;  ').replace(/\)$/, ''), true);
        res.textContent = 'x = ' + C.fmt(x, 12) + chk;
        g.value = memText('X');
      } catch (e) { res.textContent = e.message; res.classList.add('err'); }
    };
    go.addEventListener('click', run);
    g.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    varBar.hidden = false;
    g.focus(); g.select();
  }
  function memAdd(sign) {
    if (expr.value.trim() && expr.dataset.done !== '1' && !commit()) return;
    const m = (state.vars.M || 0) + sign * state.ans;
    state.vars.M = Math.abs(m) < 1e-12 * Math.max(1, Math.abs(state.ans)) ? 0 : m;
    store.set('vars', state.vars);
    updateMem();
    toast('M = ' + C.fmt(state.vars.M, 10));
  }
  function updateMem() { $('#memBadge').hidden = !state.vars.M; }

  expr.addEventListener('input', () => { expr.dataset.done = ''; afterEdit(); });
  expr.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });

  function renderHistory() {
    const h = $('#history');
    h.innerHTML = '';
    state.history.slice(-30).forEach(item => {
      const li = el('li');
      const a = el('button', 'h-expr', item.e); a.type = 'button';
      if (hasFrac(item.e)) a.innerHTML = C.natural(item.e);
      const fv = hasFrac(item.e) ? C.fmtFrac(item.v) : null;
      const b = el('button', 'h-val', (item.s ? item.s + ' = ' : '= ') + (fv ? fv.split('   ')[0] : C.fmt(item.v, 12))); b.type = 'button';
      if (item.i) b.title = item.i;
      a.addEventListener('click', () => { expr.value = item.e; expr.dataset.done = ''; afterEdit(); });
      b.addEventListener('click', () => { insert('ans'); state.ans = item.v; store.set('ans', item.v); afterEdit(); toast('Valore messo in ANS'); });
      li.append(a, b);
      h.appendChild(li);
    });
    h.scrollTop = h.scrollHeight;
  }
  function updateMode() {
    const t = state.angle === 'deg' ? 'DEG' : 'RAD';
    $('#angleBadge').textContent = t;
    $('#modeKey').querySelector('.kl').textContent = t === 'DEG' ? 'DEG → RAD' : 'RAD → DEG';
  }
  updateMem();

  /* --- guida --- */
  const help = $('#help');
  $('#helpBtn').addEventListener('click', () => { if (help.showModal) help.showModal(); else help.setAttribute('open', ''); });
  $('#helpClose').addEventListener('click', () => { if (help.close) help.close(); else help.removeAttribute('open'); });
  help.addEventListener('click', e => { if (e.target === help && help.close) help.close(); });

  /* ======================= CALCOLI DI MECCANICA ======================= */
  const topicsBox = $('#topics'), listBox = $('#calcList'), panel = $('#calcPanel');

  function renderTopics() {
    topicsBox.innerHTML = '';
    const search = el('input', 'search'); search.type = 'search'; search.placeholder = 'Cerca un calcolo…'; search.value = state.q || '';
    search.addEventListener('input', () => { state.q = search.value; renderList(); });
    topicsBox.appendChild(search);
    const areas = [];
    C.TOPICS.forEach(t => { if (areas.indexOf(t.area) < 0) areas.push(t.area); });
    const asel = el('select', 'sel areasel');
    areas.forEach(a => { const o = el('option', '', a); o.value = a; asel.appendChild(o); });
    const cur = (C.TOPICS.filter(t => t.id === state.topic)[0] || C.TOPICS[0]).area;
    asel.value = cur;
    asel.addEventListener('change', () => { const t = C.TOPICS.filter(x => x.area === asel.value)[0]; selectTopic(t.id); });
    topicsBox.appendChild(asel);
    const chips = el('div', 'chips');
    C.TOPICS.filter(t => t.area === cur).forEach(t => {
      const b = el('button', 'chip' + (t.id === state.topic ? ' active' : ''), t.label);
      b.type = 'button';
      b.addEventListener('click', () => selectTopic(t.id));
      chips.appendChild(b);
    });
    topicsBox.appendChild(chips);
  }
  function selectTopic(id) {
    state.topic = id; store.set('topic', id);
    const first = C.CALCS.filter(c => c.topic === id)[0];
    state.calcId = first.id; store.set('calc', first.id);
    state.q = '';
    renderTopics(); renderList(); renderCalc();
  }
  function norm(t) { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function renderList() {
    listBox.innerHTML = '';
    const q = norm((state.q || '').trim());
    let list;
    if (q) {
      const words = q.split(/\s+/);
      list = C.CALCS.filter(c => {
        const t = C.TOPICS.filter(x => x.id === c.topic)[0];
        const hay = norm(c.title + ' ' + t.label + ' ' + t.area + ' ' + c.formula.join(' ') + ' ' + (c.keywords || ''));
        return words.every(w => hay.indexOf(w) >= 0);
      });
      if (!list.length) listBox.appendChild(el('p', 'wait', 'Nessun calcolo trovato'));
    } else list = C.CALCS.filter(c => c.topic === state.topic);
    list.forEach(c => {
      const b = el('button', 'item' + (c.id === state.calcId ? ' active' : ''), c.title);
      b.type = 'button';
      if (q) { const t = C.TOPICS.filter(x => x.id === c.topic)[0]; b.appendChild(el('small', '', t.label)); }
      b.addEventListener('click', () => {
        state.calcId = c.id; store.set('calc', c.id);
        if (c.topic !== state.topic) { state.topic = c.topic; store.set('topic', c.topic); }
        if (q) { state.q = ''; renderTopics(); }
        renderList(); renderCalc();
        if (window.matchMedia('(max-width: 760px)').matches) panel.scrollIntoView({ behavior: 'smooth' });
      });
      listBox.appendChild(b);
    });
  }

  function unitSelect(q, cur) {
    const s = el('select', 'unit');
    C.UNITS[q].list.forEach(([u]) => { const o = el('option', '', u); o.value = u; if (u === cur) o.selected = true; s.appendChild(o); });
    if (C.UNITS[q].list.length === 1) s.hidden = true;
    return s;
  }

  function parseField(str) {
    const t = String(str || '').trim();
    if (!t) return null;
    return C.evaluate(t, { angle: state.angle, ans: state.ans, vars: state.vars });
  }

  function renderCalc() {
    const calc = C.CALCS.filter(c => c.id === state.calcId)[0] || C.CALCS.filter(c => c.topic === state.topic)[0];
    state.calcId = calc.id;
    panel.innerHTML = '';
    const saved = store.get('form:' + calc.id, {});

    const head = el('div', 'phead');
    head.appendChild(el('h2', '', calc.title));
    const tools = el('div', 'ptools');
    const bEx = el('button', 'btn ghost', 'Esempio'); bEx.type = 'button';
    const bCl = el('button', 'btn ghost', 'Pulisci'); bCl.type = 'button';
    tools.append(bEx, bCl);
    head.appendChild(tools);
    panel.appendChild(head);

    const fbox = el('div', 'formula');
    calc.formula.forEach(f => fbox.appendChild(el('div', '', f)));
    panel.appendChild(fbox);
    if (calc.note) panel.appendChild(el('p', 'note', calc.note));

    const form = el('div', 'form');
    panel.appendChild(form);
    const out = el('div', 'out');
    panel.appendChild(out);

    // ---- campi ----
    const fields = {}; // k -> {row, get(), set(), ...}
    calc.inputs.forEach(inp => {
      const row = el('div', 'row');
      const lab = el('label', 'lab', inp.label + (inp.optional && !/facoltativ/.test(inp.label) ? ' (facoltativo)' : ''));
      row.appendChild(lab);
      const sv = saved[inp.k] || {};
      if (inp.kind === 'select') {
        const s = el('select', 'sel');
        Object.keys(inp.options).forEach(k => { const o = el('option', '', inp.options[k]); o.value = k; s.appendChild(o); });
        if (sv.v && inp.options[sv.v]) s.value = sv.v;
        row.appendChild(s);
        fields[inp.k] = { row: row, inp: inp, raw: () => ({ v: s.value }), set: o => { if (o && inp.options[o]) s.value = o; else s.selectedIndex = 0; }, value: () => s.value, filled: () => true };
      } else if (inp.kind === 'text') {
        const i = el('input', 'num txtin'); i.type = 'text'; i.autocomplete = 'off'; i.spellcheck = false;
        if (inp.placeholder) i.placeholder = inp.placeholder;
        i.value = sv.v !== undefined ? sv.v : (inp.def || '');
        row.appendChild(i);
        if (inp.hint) row.appendChild(el('div', 'hint', inp.hint));
        fields[inp.k] = {
          row: row, inp: inp, raw: () => ({ v: i.value }), set: o => { i.value = o !== undefined ? o : (inp.def || ''); },
          filled: () => i.value.trim() !== '', empty: () => i.value.trim() === '', value: () => i.value.trim(),
        };
      } else if (inp.kind === 'section') {
        const box = el('div', 'secbox');
        const s = el('select', 'sel');
        const shapes = Object.keys(C.SHAPES).filter(k => !(inp.noArea && k === 'area') && (!inp.shapes || inp.shapes.indexOf(k) >= 0));
        if (inp.optional) { const o = el('option', '', '— nessuna —'); o.value = 'none'; s.appendChild(o); }
        shapes.forEach(k => { const o = el('option', '', C.SHAPES[k].label); o.value = k; s.appendChild(o); });
        if (sv.shape && (sv.shape === 'none' || shapes.indexOf(sv.shape) >= 0)) s.value = sv.shape;
        const dimsBox = el('div', 'dims');
        const uLen = unitSelect('length', sv.u || 'mm');
        const uArea = unitSelect('area', sv.ua || 'mm²');
        box.append(s, dimsBox);
        row.appendChild(box);
        let dimInputs = {};
        const draw = (vals) => {
          dimsBox.innerHTML = '';
          dimInputs = {};
          if (s.value === 'none') return;
          C.SHAPES[s.value].dims.forEach(([k, l]) => {
            const r = el('div', 'dim');
            r.appendChild(el('span', 'dlab', l));
            const i = el('input', 'num'); i.type = 'text'; i.inputMode = 'decimal'; i.autocomplete = 'off';
            i.value = (vals && vals[k]) || '';
            r.appendChild(i);
            dimInputs[k] = i;
            dimsBox.appendChild(r);
          });
          const ur = el('div', 'dim');
          ur.appendChild(el('span', 'dlab', 'unità'));
          ur.appendChild(s.value === 'area' ? uArea : uLen);
          dimsBox.appendChild(ur);
        };
        draw(sv);
        s.addEventListener('change', () => { draw({}); update(); });
        fields[inp.k] = {
          row: row, inp: inp,
          raw: () => { const o = { shape: s.value, u: uLen.value, ua: uArea.value }; Object.keys(dimInputs).forEach(k => { o[k] = dimInputs[k].value; }); return o; },
          set: o => { s.value = (o && o.shape) || (inp.optional ? 'none' : shapes[0]); draw(o || {}); },
          filled: () => s.value === 'none' || Object.keys(dimInputs).every(k => dimInputs[k].value.trim() !== ''),
          empty: () => s.value === 'none',
          value: () => {
            if (s.value === 'none') return null;
            const d = {};
            const f = s.value === 'area' ? C.unitFactor('area', uArea.value) : C.unitFactor('length', uLen.value);
            Object.keys(dimInputs).forEach(k => {
              const x = parseField(dimInputs[k].value);
              if (x === null) throw new C.CalcError('Manca la dimensione ' + k);
              d[k] = x * f;
            });
            return C.section(s.value, d);
          },
        };
      } else {
        const wrap = el('div', 'inwrap');
        const i = el('input', 'num'); i.type = 'text'; i.inputMode = 'decimal'; i.autocomplete = 'off';
        i.value = sv.v !== undefined ? sv.v : (inp.def || '');
        const u = unitSelect(inp.q, sv.u || inp.u);
        wrap.append(i, u);
        row.appendChild(wrap);
        if (inp.presets) {
          const pr = el('div', 'presets');
          row.appendChild(pr);
          inp.presets.forEach(pv => {
            const pb = el('button', 'preset', C.fmt(Number(pv)) + ' ' + inp.u); pb.type = 'button';
            pb.addEventListener('click', () => { i.value = pv; u.value = inp.u; update(); });
            pr.appendChild(pb);
          });
        }
        if (inp.hint) row.appendChild(el('div', 'hint', inp.hint));
        fields[inp.k] = {
          row: row, inp: inp,
          raw: () => ({ v: i.value, u: u.value }),
          set: o => { i.value = o !== undefined ? o : (inp.def || ''); },
          filled: () => i.value.trim() !== '',
          empty: () => i.value.trim() === '',
          value: () => { const x = parseField(i.value); return x === null ? undefined : C.toBase(inp.q, u.value, x); },
        };
      }
      form.appendChild(row);
    });

    function currentSelects() {
      const v = {};
      calc.inputs.forEach(inp => { if (inp.kind === 'select') v[inp.k] = fields[inp.k].value(); });
      return v;
    }

    function update() {
      // visibilità condizionata
      const sel = currentSelects();
      calc.inputs.forEach(inp => { fields[inp.k].row.hidden = inp.show ? !inp.show(sel) : false; });
      // salvataggio
      const sv = {};
      Object.keys(fields).forEach(k => { sv[k] = fields[k].raw(); });
      store.set('form:' + calc.id, sv);
      // calcolo
      out.innerHTML = '';
      const active = calc.inputs.filter(inp => !fields[inp.k].row.hidden);
      const missing = active.filter(inp => !inp.optional && !fields[inp.k].filled());
      if (missing.length) {
        out.appendChild(el('p', 'wait', 'Inserisci: ' + missing.map(m => m.label.replace(/ \(.*\)$/, '')).join(', ')));
        return;
      }
      try {
        const v = Object.assign({}, sel);
        active.forEach(inp => {
          if (inp.kind === 'select') return;
          const f = fields[inp.k];
          if (inp.optional && f.empty && f.empty()) { v[inp.k] = undefined; return; }
          if (inp.kind === 'section' && !f.filled()) throw new C.CalcError('Completa le dimensioni della sezione');
          v[inp.k] = f.value();
        });
        renderResult(out, calc.run(v), calc);
      } catch (e) {
        out.appendChild(el('p', 'error', e instanceof C.CalcError ? e.message : 'Errore: ' + e.message));
        if (!(e instanceof C.CalcError)) console.error(e);
      }
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    bEx.addEventListener('click', () => {
      const ex = calc.example || {};
      calc.inputs.forEach(inp => {
        const f = fields[inp.k];
        if (inp.kind === 'select') f.set(ex[inp.k]);
        else if (inp.kind === 'section') f.set(ex[inp.k]);
        else f.set(ex[inp.k]);
      });
      // l'esempio usa le unità predefinite
      form.querySelectorAll('.inwrap select.unit').forEach((s, idx) => { const inp = calc.inputs.filter(x => !x.kind)[idx]; if (inp) s.value = inp.u; });
      form.querySelectorAll('.secbox select.unit').forEach(s => { s.value = s.options[0].value; });
      update();
    });
    bCl.addEventListener('click', () => {
      calc.inputs.forEach(inp => fields[inp.k].set(inp.kind === 'section' ? null : (inp.kind === 'select' ? null : undefined)));
      update();
    });
    update();
  }

  function renderResult(out, r, calc) {
    if (r.check) {
      const c = el('div', 'check ' + (r.check.ok ? 'ok' : 'ko'));
      r.check.text.split('\n').forEach(t => c.appendChild(el('div', '', t)));
      out.appendChild(c);
    }
    const res = el('div', 'results');
    (r.res || []).forEach(x => {
      if (x.text !== undefined) {
        const t = el('div', 'res txt');
        t.appendChild(el('span', 'rl', x.l));
        t.appendChild(el('span', 'rv', x.text));
        res.appendChild(t);
        return;
      }
      if (typeof x.val !== 'number' || isNaN(x.val)) return;
      const b = el('button', 'res'); b.type = 'button';
      b.appendChild(el('span', 'rl', x.l));
      const main = el('span', 'rv');
      main.appendChild(el('b', '', x.sym + ' = '));
      main.appendChild(document.createTextNode(C.fq(x.val, x.q, x.sig)));
      b.appendChild(main);
      const alts = (C.ALT[x.q] || []).map(([u, f, off]) => C.fmt((x.val - (off || 0)) / f) + ' ' + u);
      if (alts.length) b.appendChild(el('span', 'ra', '= ' + alts.join(' = ')));
      b.title = 'Tocca per usare il valore nella calcolatrice (ANS)';
      b.addEventListener('click', () => { state.ans = x.val; store.set('ans', x.val); toast(x.sym + ' messo in ANS (' + C.fq(x.val, x.q, x.sig) + ')'); });
      res.appendChild(b);
    });
    out.appendChild(res);
    if (r.table) {
      const wrap = el('div', 'tablewrap');
      const tb = el('table', 'tbl');
      const thead = el('thead'); const trh = el('tr');
      r.table.head.forEach(h => trh.appendChild(el('th', '', h)));
      thead.appendChild(trh); tb.appendChild(thead);
      const tbody = el('tbody');
      r.table.rows.forEach(row => {
        const tr = el('tr');
        if (row.hl) tr.className = 'hl';
        (row.cells || row).forEach(c => tr.appendChild(el('td', '', String(c))));
        tbody.appendChild(tr);
      });
      tb.appendChild(tbody); wrap.appendChild(tb); out.appendChild(wrap);
    }
    if (r.beam) {
      const opt = el('div', 'row');
      opt.appendChild(el('label', 'lab', 'Diagramma del momento: valori positivi disegnati'));
      const sel = el('select', 'sel');
      [['down', 'verso il basso (lato delle fibre tese)'], ['up', 'verso l’alto']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; sel.appendChild(o); });
      sel.value = state.mDown ? 'down' : 'up';
      opt.appendChild(sel);
      out.appendChild(opt);
      let fig = beamSVG(r.beam);
      out.appendChild(fig);
      sel.addEventListener('change', e => {
        e.stopPropagation();
        state.mDown = sel.value === 'down'; store.set('mDown', state.mDown);
        const nf = beamSVG(r.beam); fig.replaceWith(nf); fig = nf;
      });
    }
    const det = el('details', 'steps'); det.open = true;
    const area = calc ? (C.TOPICS.filter(t => t.id === calc.topic)[0] || {}).area : '';
    det.appendChild(el('summary', '', calc && calc.stepsTitle ? calc.stepsTitle : area === 'Resistenza dei materiali' || area === 'Organi di macchine' ? 'Passaggi (unità: N, mm, MPa = N/mm²)' : 'Passaggi (unità del Sistema Internazionale salvo indicazione)'));
    const ol = el('ol');
    r.steps.forEach(s => { if (s) ol.appendChild(el('li', '', s)); });
    det.appendChild(ol);
    out.appendChild(det);
  }

  /* ---------- diagrammi della trave ---------- */
  function beamSVG(b) {
    const NS = 'http://www.w3.org/2000/svg';
    const W = 640, X0 = 50, X1 = 590, L = b.l;
    const sx = x => X0 + (X1 - X0) * x / L;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' 480');
    svg.setAttribute('class', 'beam');
    const add = (tag, at, txt) => { const e = document.createElementNS(NS, tag); Object.keys(at).forEach(k => e.setAttribute(k, at[k])); if (txt !== undefined) e.textContent = txt; svg.appendChild(e); return e; };

    // --- schema ---
    const yb = 80;
    const cant = b.kind.indexOf('mens') === 0;
    const distributed = b.kind === 'app_q' || b.kind === 'mens_q';
    add('text', { x: 10, y: 20, class: 'ttl' }, 'Schema');
    if (distributed) {
      add('rect', { x: X0, y: yb - 38, width: X1 - X0, height: 12, class: 'qload' });
      for (let i = 0; i <= 10; i++) { const x = X0 + (X1 - X0) * i / 10; add('line', { x1: x, y1: yb - 26, x2: x, y2: yb - 6, class: 'arrow', 'marker-end': 'url(#ah)' }); }
    } else {
      const xa = b.jumps ? b.jumps[0] : L;
      add('line', { x1: sx(xa), y1: yb - 48, x2: sx(xa), y2: yb - 6, class: 'arrow big', 'marker-end': 'url(#ah)' });
      add('text', { x: sx(xa) + 6, y: yb - 36, class: 'lbl' }, 'F');
    }
    const defs = add('defs', {});
    defs.innerHTML = '<marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ahead"/></marker>';
    add('line', { x1: X0, y1: yb, x2: X1, y2: yb, class: 'beamline' });
    if (cant) {
      add('rect', { x: X0 - 14, y: yb - 30, width: 14, height: 60, class: 'wall' });
      for (let i = 0; i < 6; i++) add('line', { x1: X0 - 14, y1: yb - 24 + i * 10, x2: X0 - 4, y2: yb - 30 + i * 10, class: 'hatch' });
    } else {
      [X0, X1].forEach((x, i) => {
        add('path', { d: 'M' + x + ',' + yb + ' l-10,18 h20 z', class: 'support' });
        add('text', { x: x - 4, y: yb + 34, class: 'lbl' }, i ? 'B' : 'A');
      });
    }
    add('text', { x: (X0 + X1) / 2, y: yb + 34, class: 'lbl mid' }, 'l = ' + C.fq(L, 'length'));

    // --- diagrammi ---
    const N = 240;
    const xs = [];
    for (let i = 0; i <= N; i++) xs.push(L * i / N);
    (b.jumps || []).forEach(a => { xs.push(a - 1e-9 * L, a + 1e-9 * L); });
    xs.sort((p, q) => p - q);

    function diagram(fn, top, bottom, title, q, down) {
      const vals = xs.map(fn);
      const mx = Math.max.apply(null, vals.map(Math.abs)) || 1;
      // il diagramma occupa tutto il riquadro, qualunque sia il segno dei valori
      const pos = Math.max(0, Math.max.apply(null, vals)), neg = Math.max(0, -Math.min.apply(null, vals));
      const upExt = down ? neg : pos, downExt = down ? pos : neg;
      const k = (bottom - top) / ((upExt + downExt) || 1);
      const y0 = top + upExt * k;
      const sy = v => y0 + (down ? 1 : -1) * v * k;
      add('text', { x: 10, y: top - 22, class: 'ttl' }, title);
      let d = 'M' + sx(0) + ',' + y0;
      xs.forEach((x, i) => { d += ' L' + sx(x).toFixed(2) + ',' + sy(vals[i]).toFixed(2); });
      d += ' L' + sx(L) + ',' + y0 + ' Z';
      add('path', { d: d, class: fn === b.Mx ? 'dM' : 'dT' });
      add('line', { x1: X0, y1: y0, x2: X1, y2: y0, class: 'axis' });
      // etichette valori estremi
      let iMax = 0, iMin = 0;
      vals.forEach((v, i) => { if (v > vals[iMax]) iMax = i; if (v < vals[iMin]) iMin = i; });
      const lab = (i) => {
        const v = vals[i]; if (Math.abs(v) < mx * 1e-9) return;
        const x = Math.min(Math.max(sx(xs[i]), X0 + 100), X1 - 100);
        const y = sy(v) + ((down ? v > 0 : v < 0) ? 16 : -6);
        add('text', { x: x, y: y, class: 'val' }, C.fq(v, q, 4) + (q === 'moment' ? '  (' + C.fmt(v / 1e3, 4) + ' N·m)' : ''));
      };
      lab(iMax); if (iMin !== iMax && Math.abs(vals[iMin] - vals[iMax]) > mx * 1e-6) lab(iMin);
    }
    diagram(b.T, 170, 255, 'Taglio T', 'force', false);
    diagram(b.Mx, 330, 450, state.mDown ? 'Momento flettente Mf (positivo verso il basso, lato delle fibre tese)' : 'Momento flettente Mf (positivo verso l’alto)', 'moment', state.mDown);
    return svg;
  }

  /* ======================= EQUAZIONI · FUNZIONI E GRAFICI ======================= */
  const N = window.Num;
  const angleUpd = [];
  function showMode(m) {
    document.querySelectorAll('.mode').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
    ['calc', 'eq', 'fn'].forEach(k => { $('#mode-' + k).hidden = k !== m; });
    store.set('cmode', m);
    angleUpd.forEach(u => u());
    if (m === 'fn') fnPanel.show();
  }
  document.querySelectorAll('.mode').forEach(b => b.addEventListener('click', () => showMode(b.dataset.mode)));
  const evo = () => ({ angle: state.angle, vars: state.vars, ans: state.ans });
  // pulsante DEG/RAD, lo stesso stato della calcolatrice
  function angleChip(onChange) {
    const b = el('button', 'btn anglechip'); b.type = 'button';
    const upd = () => { b.textContent = 'Angoli in ' + (state.angle === 'deg' ? 'gradi (DEG)' : 'radianti (RAD)'); };
    upd(); angleUpd.push(upd);
    b.addEventListener('click', () => { state.angle = state.angle === 'deg' ? 'rad' : 'deg'; store.set('angle', state.angle); updateMode(); afterEdit(); upd(); if (onChange) onChange(); });
    return b;
  }
  function textIn(ph, val, cls) {
    const i = el('input', 'num' + (cls ? ' ' + cls : ''));
    i.type = 'text'; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('autocapitalize', 'off');
    i.placeholder = ph; i.value = val || '';
    return i;
  }
  // valore di un campo: accetta espressioni (2/3, √2 = sqrt(2), pi, memorie A, B…)
  function valOf(input, name, optional) {
    const t = input.value.trim();
    if (!t) { if (optional) return undefined; throw new C.CalcError('Manca ' + name); }
    try { return C.evaluate(t, evo()); } catch (e) { throw new C.CalcError(name + ': ' + e.message); }
  }
  const short = v => String(Number(v.toPrecision(6))).replace('e+', 'E').replace('e', 'E').replace('.', ',').replace('-', '−');
  function showError(out, e) {
    out.appendChild(el('p', 'error', e instanceof C.CalcError ? e.message : 'Errore: ' + e.message));
    if (!(e instanceof C.CalcError)) console.error(e);
  }

  /* ---------- Equazioni ---------- */
  (function eqPanel() {
    const box = $('#mode-eq');
    const TYPES = {
      q2: { label: 'Equazione di 2° grado', formula: 'a·x² + b·x + c = 0', coefs: ['a', 'b', 'c'], ex: ['1', '−5', '6'] },
      q3: { label: 'Equazione di 3° grado', formula: 'a·x³ + b·x² + c·x + d = 0', coefs: ['a', 'b', 'c', 'd'], ex: ['2', '−3', '−11', '6'] },
      s2: { label: 'Sistema di 2 equazioni (x, y)', formula: 'a₁·x + b₁·y = c₁\na₂·x + b₂·y = c₂', n: 2, ex: [['2', '3', '8'], ['1', '−1', '−1']] },
      s3: { label: 'Sistema di 3 equazioni (x, y, z)', formula: 'a₁·x + b₁·y + c₁·z = d₁\na₂·x + b₂·y + c₂·z = d₂\na₃·x + b₃·y + c₃·z = d₃', n: 3, ex: [['1', '1', '1', '6'], ['2', '−1', '3', '9'], ['1', '2', '−1', '2']] },
      fr: { label: 'Equazione fratta (x al denominatore)', formula: 'Condizioni di esistenza → m.c.m. dei denominatori → equazione intera → soluzioni accettabili', ex: { eq: 'x/(x − 1) + 1/(x + 1) = 2/(x² − 1)' } },
      any: { label: 'Equazione qualsiasi (risolvi X)', formula: 'primo membro = secondo membro, con l’incognita X', ex: { eq: 'X³ − 2X = 5', g: '1', from: '', to: '' } },
    };
    let type = store.get('eqType', 'q2');
    const sel = el('select', 'sel');
    Object.keys(TYPES).forEach(k => { const o = el('option', '', TYPES[k].label); o.value = k; sel.appendChild(o); });
    const head = el('div', 'phead');
    head.appendChild(el('h2', '', 'Equazioni e sistemi'));
    const tools = el('div', 'ptools');
    const bEx = el('button', 'btn ghost', 'Esempio'); bEx.type = 'button';
    const bCl = el('button', 'btn ghost', 'Pulisci'); bCl.type = 'button';
    tools.append(bEx, bCl); head.appendChild(tools);
    const fbox = el('div', 'formula');
    const form = el('div', 'form');
    const bGo = el('button', 'btn go', 'Risolvi'); bGo.type = 'button';
    const out = el('div', 'out');
    box.append(head, sel, fbox, form, bGo, out);
    let fields = [];

    function build() {
      sel.value = type; store.set('eqType', type);
      const T = TYPES[type];
      fbox.innerHTML = ''; T.formula.split('\n').forEach(l => fbox.appendChild(el('div', '', l)));
      form.innerHTML = ''; out.innerHTML = ''; fields = [];
      const saved = store.get('eq:' + type, null);
      if (T.coefs) {
        const g = el('div', 'coefs');
        T.coefs.forEach((c, i) => {
          const d = el('label', 'dim');
          d.appendChild(el('span', 'dlab', 'Coefficiente ' + c));
          const inp = textIn(c, saved ? saved[i] : '');
          d.appendChild(inp); g.appendChild(d); fields.push(inp);
        });
        form.appendChild(g);
        form.appendChild(el('p', 'hint', 'Scrivi 0 per i termini che mancano. Nei campi puoi scrivere anche frazioni ed espressioni (2/3, sqrt(2), pi, le memorie A, B…).'));
      } else if (T.n) {
        const names = T.n === 2 ? ['x', 'y'] : ['x', 'y', 'z'];
        const g = el('div', 'sysgrid'); g.style.gridTemplateColumns = 'repeat(' + (T.n + 1) + ', minmax(0, 1fr))';
        names.forEach(nm => g.appendChild(el('div', 'syshead', 'coeff. di ' + nm)));
        g.appendChild(el('div', 'syshead', '= termine noto'));
        const letters = T.n === 2 ? ['a', 'b', 'c'] : ['a', 'b', 'c', 'd'];
        for (let r = 0; r < T.n; r++) {
          for (let c = 0; c <= T.n; c++) {
            const inp = textIn(letters[c] + '₁₂₃'[r], saved ? saved[r * (T.n + 1) + c] : '');
            g.appendChild(inp); fields.push(inp);
          }
        }
        form.appendChild(g);
        form.appendChild(el('p', 'hint', 'Una riga per equazione. Se un’incognita manca in un’equazione, scrivi 0.'));
      } else if (type === 'fr') {
        const s = saved || {};
        const d = el('label', 'row'); d.appendChild(el('span', 'lab', 'Equazione fratta (incognita x)'));
        const eq = textIn('es. x/(x − 1) = 3/(x + 1)', s.eq, 'txtin'); d.appendChild(eq); form.appendChild(d);
        form.appendChild(el('p', 'hint', 'Scrivi le frazioni con / e metti tra parentesi numeratori e denominatori lunghi: (x + 1)/(x − 2). Potenze con ^ o ² (x^2, x²). Si risolvono equazioni di qualsiasi grado: fino al 3° con le formule, oltre con la ricerca degli zeri.'));
        fields = { eq: eq, fr: true };
      } else {
        const s = saved || {};
        const d = el('label', 'row'); d.appendChild(el('span', 'lab', 'Equazione (incognita X)'));
        const eq = textIn('es. X³ − 2X = 5', s.eq, 'txtin'); d.appendChild(eq); form.appendChild(d);
        form.appendChild(el('p', 'hint', 'Scrivi X per l’incognita (va bene anche x minuscola). Potenze con ^ (X^3), radice con sqrt( ), π con pi, seno con sin( ). Senza «=» si cerca dove l’espressione vale 0.'));
        const mode = el('div', 'radios');
        const mk = (val, txt) => { const l = el('label', 'radio'); const r = el('input'); r.type = 'radio'; r.name = 'solvemode'; r.value = val; l.append(r, document.createTextNode(' ' + txt)); mode.appendChild(l); return r; };
        const rNear = mk('near', 'Una soluzione, vicino a un valore'), rAll = mk('all', 'Tutte le soluzioni in un intervallo');
        form.appendChild(mode);
        const near = el('div', 'dims');
        const dg = el('label', 'dim'); dg.appendChild(el('span', 'dlab', 'Valore di partenza')); const gIn = textIn('0', s.g); dg.appendChild(gIn); near.appendChild(dg);
        const range = el('div', 'dims');
        const d1 = el('label', 'dim'); d1.appendChild(el('span', 'dlab', 'Da X =')); const fromIn = textIn('es. −10', s.from); d1.appendChild(fromIn);
        const d2 = el('label', 'dim'); d2.appendChild(el('span', 'dlab', 'a X =')); const toIn = textIn('es. 10', s.to); d2.appendChild(toIn);
        range.append(d1, d2);
        form.append(near, range);
        const upd = () => { near.hidden = rAll.checked; range.hidden = !rAll.checked; };
        (s.mode === 'all' ? rAll : rNear).checked = true; upd();
        rNear.addEventListener('change', upd); rAll.addEventListener('change', upd);
        form.appendChild(angleChip());
        fields = { eq: eq, g: gIn, from: fromIn, to: toIn, rAll: rAll };
      }
    }
    function save() {
      if (Array.isArray(fields)) store.set('eq:' + type, fields.map(i => i.value));
      else if (fields.fr) store.set('eq:' + type, { eq: fields.eq.value });
      else store.set('eq:' + type, { eq: fields.eq.value, g: fields.g.value, from: fields.from.value, to: fields.to.value, mode: fields.rAll.checked ? 'all' : 'near' });
    }
    function solve() {
      save();
      out.innerHTML = '';
      try {
        const T = TYPES[type];
        let r;
        if (T.coefs) {
          const v = fields.map((i, k) => valOf(i, 'il coefficiente ' + T.coefs[k]));
          r = type === 'q2' ? N.quadratic(v[0], v[1], v[2]) : N.cubic(v[0], v[1], v[2], v[3]);
        } else if (T.n) {
          const n = T.n, A = [], B = [];
          for (let i = 0; i < n; i++) {
            A.push([]);
            for (let c = 0; c <= n; c++) {
              const v = valOf(fields[i * (n + 1) + c], 'il valore di riga ' + (i + 1) + ', colonna ' + (c + 1));
              if (c < n) A[i].push(v); else B.push(v);
            }
          }
          r = N.system(A, B);
        } else if (fields.fr) {
          r = N.fractional(fields.eq.value, evo());
          if (r.roots.length === 1) { state.vars.X = r.roots[0]; store.set('vars', state.vars); r.steps.push('La soluzione è salvata nella memoria X'); }
        } else {
          const o = evo();
          if (fields.rAll.checked) { o.from = valOf(fields.from, '«da X»'); o.to = valOf(fields.to, '«a X»'); }
          else o.guess = valOf(fields.g, 'il valore di partenza', true);
          r = N.solve(fields.eq.value, o);
          if (r.roots.length === 1) { state.vars.X = r.roots[0]; store.set('vars', state.vars); r.steps.push('La soluzione è salvata nella memoria X'); }
        }
        renderResult(out, r, { stepsTitle: 'Passaggi' });
      } catch (e) { showError(out, e); }
    }
    sel.addEventListener('change', () => { save(); type = sel.value; build(); });
    bGo.addEventListener('click', solve);
    form.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); solve(); } });
    bEx.addEventListener('click', () => {
      const ex = TYPES[type].ex;
      if (Array.isArray(fields)) { const flat = [].concat.apply([], ex); fields.forEach((i, k) => { i.value = flat[k]; }); }
      else if (fields.fr) fields.eq.value = ex.eq;
      else { fields.eq.value = ex.eq; fields.g.value = ex.g; fields.from.value = '−10'; fields.to.value = '10'; }
      solve();
    });
    bCl.addEventListener('click', () => {
      if (Array.isArray(fields)) fields.forEach(i => { i.value = ''; }); else if (fields.fr) fields.eq.value = ''; else ['eq', 'g', 'from', 'to'].forEach(k => { fields[k].value = ''; });
      save(); out.innerHTML = '';
    });
    build();
  })();

  /* ---------- Funzioni e grafici ---------- */
  const fnPanel = (function () {
    const box = $('#mode-fn');
    const s0 = store.get('fn', { f: 'x³ − 3x', g: 'x + 1', a: '−3', b: '3' });
    const head = el('div', 'phead');
    head.appendChild(el('h2', '', 'Funzioni e grafici'));
    const tools = el('div', 'ptools');
    const bEx = el('button', 'btn ghost', 'Esempio'); bEx.type = 'button';
    tools.append(bEx); head.appendChild(tools);
    const form = el('div', 'form');
    const rowF = el('label', 'row'); rowF.appendChild(el('span', 'lab fcol', 'f(x) ='));
    const fIn = textIn('es. x³ − 3x', s0.f, 'txtin'); rowF.appendChild(fIn);
    const rowG = el('label', 'row'); rowG.appendChild(el('span', 'lab gcol', 'g(x) =   (facoltativa: seconda funzione da confrontare)'));
    const gIn = textIn('es. x + 1', s0.g, 'txtin'); rowG.appendChild(gIn);
    const rng = el('div', 'dims');
    const d1 = el('label', 'dim'); d1.appendChild(el('span', 'dlab', 'x da')); const aIn = textIn('−5', s0.a); d1.appendChild(aIn);
    const d2 = el('label', 'dim'); d2.appendChild(el('span', 'dlab', 'x a')); const bIn = textIn('5', s0.b); d2.appendChild(bIn);
    rng.append(d1, d2);
    const hint = el('p', 'hint', 'Scrivi x per la variabile. Potenze con ^ o ² ³ (x^4), radice con sqrt( ), π con pi, e con e, seno con sin( ), logaritmi con ln( ) e log( ), valore assoluto con abs( ).');
    const bGo = el('button', 'btn go', 'Disegna e analizza'); bGo.type = 'button';
    form.append(rowF, rowG, rng, hint, angleChip(() => draw(true)), bGo);
    const gwrap = el('div', 'graph');
    const canvas = el('canvas'); gwrap.appendChild(canvas);
    const gbar = el('div', 'gbar');
    const mkb = (t, title) => { const b = el('button', 'btn', t); b.type = 'button'; b.title = title; gbar.appendChild(b); return b; };
    const bOut = mkb('−', 'Allontana'), bIn2 = mkb('+', 'Avvicina'), bFit = mkb('Adatta', 'Adatta l’altezza alla funzione');
    const readout = el('div', 'readout', 'Tocca il grafico per leggere i valori; trascina per spostarlo.');
    gbar.appendChild(readout);
    const msg = el('div', 'out');
    const ana = el('div', 'analysis');
    // tabella
    const tbox = el('details', 'steps tablebox');
    tbox.appendChild(el('summary', '', 'Tabella dei valori'));
    const trow = el('div', 'dims');
    const mkd = (lab) => { const d = el('label', 'dim'); d.appendChild(el('span', 'dlab', lab)); const i = textIn(''); d.appendChild(i); trow.appendChild(d); return i; };
    const tA = mkd('x iniziale'), tB = mkd('x finale'), tS = mkd('passo');
    const bTab = el('button', 'btn go', 'Crea la tabella'); bTab.type = 'button';
    const tout = el('div', 'out');
    tbox.append(trow, bTab, tout);
    box.append(head, form, gwrap, gbar, msg, ana, tbox);

    let F = null, G = null, view = null, marks = [], asy = [], traceX = null, W = 0, H = 0, inited = false;
    const ctx = canvas.getContext('2d');
    const safe = fn => x => { try { const y = fn(x); return isFinite(y) ? y : NaN; } catch (e) { return NaN; } };

    function niceStep(range) {
      const raw = range / 8, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
      return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
    }
    const PX = x => (x - view.x0) / (view.x1 - view.x0) * W;
    const PY = y => H - (y - view.y0) / (view.y1 - view.y0) * H;
    const UX = px => view.x0 + px / W * (view.x1 - view.x0);
    const UY = py => view.y0 + (H - py) / H * (view.y1 - view.y0);

    function resize() {
      const w = gwrap.clientWidth;
      if (!w) return;
      const h = Math.round(Math.min(Math.max(w * 0.7, 260), 560));
      const dpr = window.devicePixelRatio || 1;
      canvas.style.height = h + 'px';
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      W = w; H = h;
      paint();
    }
    function curve(fn, color) {
      const s = safe(fn), n = Math.max(400, Math.round(W * 2));
      ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.beginPath();
      let pen = false, prev = 0;
      for (let i = 0; i <= n; i++) {
        const x = view.x0 + (view.x1 - view.x0) * i / n, y = s(x);
        if (isNaN(y)) { pen = false; continue; }
        const py = Math.max(-5 * H, Math.min(6 * H, PY(y))), px = PX(x);
        if (pen && Math.abs(py - prev) < 2 * H) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        pen = true; prev = py;
      }
      ctx.stroke();
    }
    function paint() {
      if (!view || !W) return;
      ctx.fillStyle = '#121820'; ctx.fillRect(0, 0, W, H);
      ctx.font = '11px system-ui, sans-serif';
      const sx = niceStep(view.x1 - view.x0), sy = niceStep(view.y1 - view.y0);
      const lab = (v, st) => C.fmt(Math.abs(v) < st * 1e-9 ? 0 : v, 6);
      ctx.lineWidth = 1; ctx.strokeStyle = '#1f2a36';
      ctx.beginPath();
      for (let x = Math.ceil(view.x0 / sx) * sx; x <= view.x1; x += sx) { const p = Math.round(PX(x)) + .5; ctx.moveTo(p, 0); ctx.lineTo(p, H); }
      for (let y = Math.ceil(view.y0 / sy) * sy; y <= view.y1; y += sy) { const p = Math.round(PY(y)) + .5; ctx.moveTo(0, p); ctx.lineTo(W, p); }
      ctx.stroke();
      // assi
      const ax = Math.min(Math.max(PY(0), 0), H), ay = Math.min(Math.max(PX(0), 0), W);
      ctx.strokeStyle = '#6b7d90'; ctx.lineWidth = 1.3; ctx.beginPath();
      if (view.y0 <= 0 && view.y1 >= 0) { ctx.moveTo(0, Math.round(ax) + .5); ctx.lineTo(W, Math.round(ax) + .5); }
      if (view.x0 <= 0 && view.x1 >= 0) { ctx.moveTo(Math.round(ay) + .5, 0); ctx.lineTo(Math.round(ay) + .5, H); }
      ctx.stroke();
      // numeri sugli assi (restano visibili anche se l'asse è fuori dal riquadro)
      ctx.fillStyle = '#8b9aab';
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const ty = Math.min(Math.max(ax + 3, 2), H - 14);
      for (let x = Math.ceil(view.x0 / sx) * sx; x <= view.x1; x += sx) {
        if (Math.abs(x) < sx * 1e-9) continue;
        const p = PX(x); if (p < 12 || p > W - 12) continue;
        ctx.fillText(lab(x, sx), p, ty);
      }
      ctx.textBaseline = 'middle';
      const rightSide = ay > W - 50;
      ctx.textAlign = rightSide ? 'right' : 'left';
      const tx = rightSide ? Math.min(ay - 4, W - 2) : Math.max(ay + 4, 2);
      for (let y = Math.ceil(view.y0 / sy) * sy; y <= view.y1; y += sy) {
        if (Math.abs(y) < sy * 1e-9) continue;
        const p = PY(y); if (p < 8 || p > H - 8) continue;
        ctx.fillText(lab(y, sy), tx, p);
      }
      // asintoti: linee tratteggiate
      ctx.setLineDash([6, 5]); ctx.lineWidth = 1.2;
      asy.forEach(L => {
        ctx.strokeStyle = L.color; ctx.globalAlpha = .65; ctx.beginPath();
        if (L.v) { const px = Math.round(PX(L.x)) + .5; ctx.moveTo(px, 0); ctx.lineTo(px, H); }
        else {
          const xa = L.from !== undefined ? Math.max(view.x0, L.from) : view.x0, xb = L.to !== undefined ? Math.min(view.x1, L.to) : view.x1;
          if (xb > xa) { ctx.moveTo(PX(xa), PY(L.m * xa + L.q)); ctx.lineTo(PX(xb), PY(L.m * xb + L.q)); }
        }
        ctx.stroke(); ctx.globalAlpha = 1;
      });
      ctx.setLineDash([]);
      if (F) curve(F, '#f2a23a');
      if (G) curve(G, '#4fa3d9');
      // punti notevoli
      marks.forEach(m => {
        const px = PX(m.x), py = PY(m.y);
        if (px < -5 || px > W + 5 || py < -5 || py > H + 5) return;
        ctx.beginPath(); ctx.arc(px, py, 4.5, 0, 2 * Math.PI);
        ctx.fillStyle = m.fill; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#0f141a'; ctx.stroke();
      });
      // lettura dei valori
      if (traceX !== null && traceX >= view.x0 && traceX <= view.x1) {
        const px = PX(traceX);
        ctx.strokeStyle = 'rgba(230,237,243,.45)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke(); ctx.setLineDash([]);
        [[F, '#f2a23a'], [G, '#4fa3d9']].forEach(([fn, col]) => {
          if (!fn) return;
          const y = safe(fn)(traceX); if (isNaN(y)) return;
          ctx.beginPath(); ctx.arc(px, PY(y), 5.5, 0, 2 * Math.PI); ctx.fillStyle = col; ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
        });
      }
    }
    function setTrace(x) {
      traceX = x;
      const parts = ['x = ' + C.fmt(x, 7)];
      const v = fn => { const y = safe(fn)(x); return isNaN(y) ? 'non definita' : C.fmt(y, 7); };
      if (F) parts.push('f(x) = ' + v(F));
      if (G) parts.push('g(x) = ' + v(G));
      readout.textContent = parts.join('    ');
      paint();
    }
    function syncInputs() { aIn.value = short(view.x0); bIn.value = short(view.x1); saveFn(); }
    function saveFn() { store.set('fn', { f: fIn.value, g: gIn.value, a: aIn.value, b: bIn.value }); }

    let anaTimer = null;
    function scheduleAnalysis() { clearTimeout(anaTimer); anaTimer = setTimeout(analyze, 250); }
    function analyze() {
      ana.innerHTML = ''; marks = []; asy = [];
      if (!F) return;
      let r;
      try { r = N.analyze(fIn.value, gIn.value.trim() || null, view.x0, view.x1, evo()); } catch (e) { showError(ana, e); return; }
      const fx = (x, kind) => C.fmt(x, kind === 'tangente' ? 7 : 9);
      const fy = y => C.fmt(y, 9);
      const block = (title, cls, items, empty) => {
        const b = el('div', 'anrow');
        b.appendChild(el('span', 'antitle ' + cls, title));
        const chips = el('div', 'chips');
        if (!items.length) chips.appendChild(el('span', 'anempty', empty || 'nessuno'));
        items.forEach(it => {
          const c = el('button', 'chip anchip', it.text); c.type = 'button';
          c.addEventListener('click', () => { setTrace(it.x); state.ans = it.ans; store.set('ans', it.ans); toast(it.text + ' — valore messo in ANS'); });
          chips.appendChild(c);
        });
        b.appendChild(chips); ana.appendChild(b);
      };
      // campo di esistenza, con le condizioni nei dettagli
      const domRow = (name, cls, D) => {
        if (!D) return null;
        const b = el('div', 'anrow');
        b.appendChild(el('span', 'antitle ' + cls, 'Campo di esistenza di ' + name + ' (dove ' + name + '(x) si può calcolare)'));
        const pre = D.exact ? '' : 'Nel tratto del grafico (x da ' + C.fmt(view.x0, 6) + ' a ' + C.fmt(view.x1, 6) + '): ';
        b.appendChild(el('div', 'domtxt', pre + D.text));
        if (D.iv !== D.text) b.appendChild(el('div', 'domiv', 'D = ' + D.iv));
        const det = el('details', 'domdet');
        det.appendChild(el('summary', '', 'Condizioni'));
        const ol = el('ol', 'steps');
        D.conds.forEach(t => ol.appendChild(el('li', '', t)));
        det.appendChild(ol); b.appendChild(det);
        ana.appendChild(b);
        return D;
      };
      const detail = (b, title, lines) => {
        const det = el('details', 'domdet');
        det.appendChild(el('summary', '', title));
        const ol = el('ol', 'steps');
        lines.forEach(t => ol.appendChild(el('li', '', t)));
        det.appendChild(ol); b.appendChild(det);
      };
      // segno di f
      const signRow = (name, cls, ST) => {
        const b = el('div', 'anrow'), S = ST.sign;
        b.appendChild(el('span', 'antitle ' + cls, 'Segno di ' + name + (S.exact ? '' : ' (nel tratto del grafico)')));
        const ln = (rel, t, never) => b.appendChild(el('div', 'domtxt', t === 'nessun valore di x' || t === 'mai' ? name + never : name + ' ' + rel + ' per  ' + t));
        ln('> 0', S.pos, ' non è mai positiva'); ln('< 0', S.neg, ' non è mai negativa'); ln('= 0', S.zero, ' non vale mai 0');
        ana.appendChild(b);
      };
      // asintoti (testo e linee tratteggiate sul grafico)
      const asyRow = (name, cls, ST, color) => {
        const A = ST.asym, b = el('div', 'anrow');
        b.appendChild(el('span', 'antitle ' + cls, 'Asintoti di ' + name));
        const lines = [];
        A.vert.forEach(v => { lines.push('Verticale ' + v.text + '   (' + v.lim + ')'); asy.push({ v: true, x: v.x, color: color }); });
        A.periodic.forEach(t => lines.push('Verticali ' + t + '   (k intero)'));
        ST.domain.periodic.forEach(q => {
          for (let k = Math.ceil((q.a * view.x0 + q.b - q.hv) / q.pv) - 1; k <= Math.floor((q.a * view.x1 + q.b - q.hv) / q.pv) + 1; k++) {
            const x = (q.hv + k * q.pv - q.b) / q.a;
            if (x >= view.x0 && x <= view.x1) asy.push({ v: true, x: x, color: color });
          }
        });
        const P = A.plus, M = A.minus;
        const cap = k => k[0].toUpperCase() + k.slice(1);
        if (P && M && P.txt === M.txt) { lines.push(cap(P.kind) + ' ' + P.txt + '   per x → ±∞'); asy.push({ m: P.m, q: P.q, color: color }); }
        else {
          if (P) { lines.push(cap(P.kind) + ' ' + P.txt + '   per x → +∞'); asy.push({ m: P.m, q: P.q, from: 0, color: color }); }
          if (M) { lines.push(cap(M.kind) + ' ' + M.txt + '   per x → −∞'); asy.push({ m: M.m, q: M.q, to: 0, color: color }); }
        }
        if (!lines.length) lines.push('nessuno');
        lines.forEach(t => b.appendChild(el('div', 'domtxt', t)));
        detail(b, 'Come si trovano', A.steps);
        ana.appendChild(b);
      };
      const one = (name, cls, zeros, ext, y0, color, src) => {
        let ST = null;
        try { ST = N.study(src, Object.assign(evo(), { from: view.x0, to: view.x1 })); } catch (e) { ST = null; }
        const D = domRow(name, cls, ST && ST.domain);
        // zeri sugli estremi compresi del campo di esistenza (lì f non cambia segno: la ricerca normale non li vede)
        if (D) {
          const fn = C.compile(src, evo());
          D.set.forEach(I => [[I.a, I.ca], [I.b, I.cb]].forEach(([x, closed]) => {
            if (!closed || !isFinite(x) || x <= view.x0 || x >= view.x1 || zeros.some(z => Math.abs(z.x - x) <= 1e-9 * Math.max(1, Math.abs(x)))) return;
            try { if (Math.abs(fn(x)) <= 1e-12) zeros.push({ x: x, kind: 'semplice' }); } catch (e) { /* non definita */ }
          }));
          zeros.sort((u, v) => u.x - v.x);
        }
        block('Intersezioni di ' + name + ' con l’asse x (zeri, ' + name + ' = 0)', cls, zeros.map(z => ({ x: z.x, ans: z.x, text: 'x = ' + fx(z.x, z.kind) + (z.kind === 'tangente' ? ' (tangente)' : '') })));
        block('Intersezione di ' + name + ' con l’asse y', cls, isFinite(y0) && view.x0 <= 0 && view.x1 >= 0 ? [{ x: 0, ans: y0, text: '(0 ; ' + fy(y0) + ')   ' + name + '(0) = ' + fy(y0) }] : [], isFinite(y0) ? 'x = 0 è fuori dall’intervallo' : 'nessuna: ' + name + '(0) non è definita' + (D && !D.has(0) ? ' (x = 0 non è nel campo di esistenza)' : ''));
        if (ST) { signRow(name, cls, ST); asyRow(name, cls, ST, color); }
        block('Massimi relativi di ' + name, cls, ext.filter(e => e.kind === 'max').map(e => ({ x: e.x, ans: e.y, text: '(' + fx(e.x) + ' ; ' + fy(e.y) + ')' })));
        block('Minimi relativi di ' + name, cls, ext.filter(e => e.kind === 'min').map(e => ({ x: e.x, ans: e.y, text: '(' + fx(e.x) + ' ; ' + fy(e.y) + ')' })));
        zeros.forEach(z => marks.push({ x: z.x, y: 0, fill: color }));
        ext.forEach(e => marks.push({ x: e.x, y: e.y, fill: color }));
      };
      one('f', 'fcol', r.zerosF, r.extF, r.y0F, '#f2a23a', fIn.value);
      if (G) {
        one('g', 'gcol', r.zerosG, r.extG, r.y0G, '#4fa3d9', gIn.value);
        block('Intersezioni tra f e g (f = g)', 'icol', r.inter.map(p => ({ x: p.x, ans: p.x, text: '(' + fx(p.x, p.kind) + ' ; ' + fy(p.y) + ')' })));
        r.inter.forEach(p => marks.push({ x: p.x, y: p.y, fill: '#e6edf3' }));
      }
      ana.appendChild(el('p', 'hint', 'Punti cercati per x da ' + C.fmt(view.x0, 6) + ' a ' + C.fmt(view.x1, 6) + ' (la parte visibile del grafico): sposta o allarga il grafico per cercarne altri. Tocca un punto per vederlo sul grafico e metterlo in ANS. I punti proprio sul bordo dell’intervallo non sono considerati.'));
      paint();
    }

    function draw(keepView) {
      msg.innerHTML = '';
      saveFn();
      try {
        if (!fIn.value.trim()) throw new C.CalcError('Scrivi la funzione f(x)');
        F = C.compile(fIn.value, evo());
        G = gIn.value.trim() ? C.compile(gIn.value, evo()) : null;
        // controllo di scrittura su qualche punto
        [F, G].forEach((fn, k) => {
          if (!fn) return;
          let okPts = 0, lastErr = null;
          [0.37, -1.3, 2.9, 7.1, -5.3].forEach(x => { try { if (isFinite(fn(x))) okPts++; } catch (e) { lastErr = e; } });
          if (!okPts && lastErr && !/memoria|Radice|ln|log|Divisione|non definita|argomento/.test(lastErr.message)) throw new C.CalcError((k ? 'g(x)' : 'f(x)') + ': ' + lastErr.message);
        });
        const a = valOf(aIn, '«x da»'), b = valOf(bIn, '«x a»');
        if (!(b > a)) throw new C.CalcError('«x a» deve essere maggiore di «x da»');
        if (!keepView || !view || view.x0 !== a || view.x1 !== b) {
          const yr = N.autoRange([F, G].filter(Boolean), a, b);
          view = { x0: a, x1: b, y0: yr[0], y1: yr[1] };
        }
        if (!tA.value) { tA.value = short(a); tB.value = short(b); tS.value = short((b - a) / 10); }
        traceX = null;
        readout.textContent = 'Tocca il grafico per leggere i valori; trascina per spostarlo.';
        resize();
        analyze();
      } catch (e) { F = G = null; marks = []; asy = []; ana.innerHTML = ''; showError(msg, e); paint(); }
    }
    function zoom(factor, cx, cy) {
      if (!view) return;
      cx = cx === undefined ? (view.x0 + view.x1) / 2 : cx; cy = cy === undefined ? (view.y0 + view.y1) / 2 : cy;
      view = { x0: cx - (cx - view.x0) * factor, x1: cx + (view.x1 - cx) * factor, y0: cy - (cy - view.y0) * factor, y1: cy + (view.y1 - cy) * factor };
      syncInputs(); paint(); scheduleAnalysis();
    }
    bOut.addEventListener('click', () => zoom(1.5));
    bIn2.addEventListener('click', () => zoom(1 / 1.5));
    bFit.addEventListener('click', () => { if (!view || !F) return; const yr = N.autoRange([F, G].filter(Boolean), view.x0, view.x1); view.y0 = yr[0]; view.y1 = yr[1]; paint(); });
    bGo.addEventListener('click', () => draw(false));
    form.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); draw(false); } });
    bEx.addEventListener('click', () => {
      fIn.value = 'x³ − 3x'; gIn.value = 'x + 1'; aIn.value = '−3'; bIn.value = '3';
      tA.value = ''; draw(false);
    });

    // trascinamento (sposta), due dita (zoom), tocco (legge i valori), rotella (zoom)
    const ptrs = new Map();
    let drag = null, pinch = null;
    const pos = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    canvas.addEventListener('pointerdown', e => {
      if (!view) return;
      canvas.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, pos(e));
      if (ptrs.size === 1) drag = { start: pos(e), view: Object.assign({}, view), moved: false };
      else if (ptrs.size === 2) { const [p, q] = [...ptrs.values()]; pinch = Math.hypot(p.x - q.x, p.y - q.y); drag = null; }
    });
    canvas.addEventListener('pointermove', e => {
      if (!view) return;
      const p = pos(e);
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
      if (ptrs.size === 2 && pinch) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > 10) { zoom(pinch / d, UX((a.x + b.x) / 2), UY((a.y + b.y) / 2)); pinch = d; }
        return;
      }
      if (drag) {
        const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
        if (!drag.moved && Math.hypot(dx, dy) < 6) return;
        drag.moved = true;
        const kx = (drag.view.x1 - drag.view.x0) / W, ky = (drag.view.y1 - drag.view.y0) / H;
        view = { x0: drag.view.x0 - dx * kx, x1: drag.view.x1 - dx * kx, y0: drag.view.y0 + dy * ky, y1: drag.view.y1 + dy * ky };
        paint();
      } else if (e.pointerType === 'mouse') setTrace(UX(p.x));
    });
    const up = e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (drag && !drag.moved && ptrs.size === 0) setTrace(UX(pos(e).x));
      else if (drag && drag.moved) { syncInputs(); scheduleAnalysis(); }
      else if (!drag) { syncInputs(); scheduleAnalysis(); }
      drag = null;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { if (!view) return; e.preventDefault(); const p = pos(e); zoom(e.deltaY > 0 ? 1.2 : 1 / 1.2, UX(p.x), UY(p.y)); }, { passive: false });
    window.addEventListener('resize', () => { if (!box.hidden) resize(); });

    bTab.addEventListener('click', () => {
      tout.innerHTML = '';
      try {
        if (!fIn.value.trim()) throw new C.CalcError('Scrivi la funzione f(x)');
        const t = N.table(fIn.value, gIn.value.trim() || null, valOf(tA, 'x iniziale'), valOf(tB, 'x finale'), valOf(tS, 'il passo'), evo());
        const wrap = el('div', 'tablewrap'), tb = el('table', 'tbl');
        const trh = el('tr'); t.head.forEach(h => trh.appendChild(el('th', '', h)));
        const th = el('thead'); th.appendChild(trh); tb.appendChild(th);
        const body = el('tbody');
        t.rows.forEach(r => { const tr = el('tr'); r.forEach(c => tr.appendChild(el('td', '', c))); body.appendChild(tr); });
        tb.appendChild(body); wrap.appendChild(tb); tout.appendChild(wrap);
        tout.appendChild(el('p', 'hint', t.rows.length + ' righe'));
      } catch (e) { showError(tout, e); }
    });

    return { show() { if (!inited) { inited = true; draw(false); } else resize(); } };
  })();
  showMode(store.get('cmode', 'calc'));

  /* ======================= INSTALLAZIONE (PWA) ======================= */
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; });
  $('#installBtn').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch (e) { /* ignorato */ }
    deferred = null; $('#installBtn').hidden = true;
  });
  window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  /* ======================= AVVIO ======================= */
  updateMode();
  renderHistory();
  afterEdit();
  if (!C.CALCS.some(c => c.id === state.calcId && c.topic === state.topic)) state.calcId = C.CALCS.filter(c => c.topic === state.topic)[0].id;
  renderTopics(); renderList(); renderCalc();
  showView(store.get('view', 'calc'));
})();
