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
  state.view = null; // formato alternativo del risultato: 'frac' | 'eng' | 'dms'
  // [etichetta, azione, etichetta con SHIFT, azione con SHIFT]
  const KEYS = [
    ['SHIFT', 'shift'], ['DEG', 'mode'], ['(', 'ins:('], [')', 'ins:)'], ['⌫', 'back'], ['AC', 'clear'],
    ['sin', 'ins:sin(', 'sin⁻¹', 'ins:asin('], ['cos', 'ins:cos(', 'cos⁻¹', 'ins:acos('], ['tan', 'ins:tan(', 'tan⁻¹', 'ins:atan('], ['x²', 'ins:^2', 'x³', 'ins:^3'], ['xʸ', 'ins:^', 'ˣ√y', 'ins:ˣ√('], ['√', 'ins:√(', '∛', 'ins:cbrt('],
    ['log', 'ins:log(', '10ˣ', 'ins:10^('], ['ln', 'ins:ln(', 'eˣ', 'ins:exp('], ['x⁻¹', 'ins:^(−1)', 'n!', 'ins:!'], ['°′″', 'dms', '→°′″', 'fmt:dms'], ['S⇔D', 'fmt:frac', 'ENG', 'fmt:eng'], ['%', 'ins:%', '|x|', 'ins:abs('],
    ['7', 'ins:7'], ['8', 'ins:8'], ['9', 'ins:9'], ['÷', 'ins:÷'], ['π', 'ins:π', 'e', 'ins:e'], ['nCr', 'ins:nCr', 'nPr', 'ins:nPr'],
    ['4', 'ins:4'], ['5', 'ins:5'], ['6', 'ins:6'], ['×', 'ins:×'], ['ANS', 'ins:ans'], ['RCL', 'var:rcl', 'STO', 'var:sto'],
    ['1', 'ins:1'], ['2', 'ins:2'], ['3', 'ins:3'], ['−', 'ins:−'], ['M+', 'mem:1', 'M−', 'mem:-1'], ['Pol', 'ins:Pol(', 'Rec', 'ins:Rec('],
    ['0', 'ins:0'], [',', 'ins:,', ';', 'ins:;'], ['×10ⁿ', 'ins:E'], ['+', 'ins:+'], ['=', 'eq'],
  ];
  const keys = $('#keys');
  KEYS.forEach(([lab, act, slab, sact]) => {
    const b = el('button', 'key');
    b.type = 'button';
    b.dataset.act = act;
    if (sact) { b.dataset.sact = sact; b.appendChild(el('small', 'sh', slab)); b.classList.add('has-sh'); }
    b.appendChild(el('span', 'kl', lab));
    if (/^ins:[0-9,]$/.test(act)) b.classList.add('num');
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
    if (expr.dataset.done === '1') {
      if (/^([÷×−+^!%°′″]|nCr|nPr|ˣ√)/.test(t)) { expr.value = 'ans'; s = en = 3; }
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
  function afterEdit() {
    const p = $('#preview');
    p.classList.remove('err');
    state.view = null;
    if (expr.dataset.done === '1') return;
    if (!expr.value.trim()) { p.textContent = ''; return; }
    try { p.textContent = '= ' + C.fmt(C.evaluate(expr.value, evOpts({})), 12); }
    catch (e) { p.textContent = ''; }
  }
  // calcola l'espressione scritta; restituisce true se riuscito
  function commit() {
    const src = expr.value.trim();
    if (!src || expr.dataset.done === '1') return !!src;
    const p = $('#preview');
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
      p.textContent = info; p.classList.remove('err');
      updateMem();
      return true;
    } catch (e) {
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
    if (toggle && state.view === kind) { state.view = null; p.textContent = ''; return; }
    state.view = kind;
    const v = state.ans;
    if (kind === 'frac') {
      const f = C.fmtFrac(v);
      p.textContent = f === null ? 'Non si può scrivere come frazione (denominatore oltre 100 000)' : '= ' + f;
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
      const b = el('button', 'h-val', '= ' + C.fmt(item.v, 12)); b.type = 'button';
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
      main.appendChild(document.createTextNode(C.fq(x.val, x.q)));
      b.appendChild(main);
      const alts = (C.ALT[x.q] || []).map(([u, f, off]) => C.fmt((x.val - (off || 0)) / f) + ' ' + u);
      if (alts.length) b.appendChild(el('span', 'ra', '= ' + alts.join(' = ')));
      b.title = 'Tocca per usare il valore nella calcolatrice (ANS)';
      b.addEventListener('click', () => { state.ans = x.val; store.set('ans', x.val); toast(x.sym + ' messo in ANS (' + C.fq(x.val, x.q) + ')'); });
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
    det.appendChild(el('summary', '', area === 'Resistenza dei materiali' || area === 'Organi di macchine' ? 'Passaggi (unità: N, mm, MPa = N/mm²)' : 'Passaggi (unità del Sistema Internazionale salvo indicazione)'));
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
