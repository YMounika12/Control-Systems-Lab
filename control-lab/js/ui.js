/* Control Systems Lab - shared UI pieces: helpers, transfer-function result panel,
   Mason's-formula panel and the reusable signal-flow-graph lab. */
(function (g) {
  'use strict';
  const CL = g.CL, R = CL.R, P = CL.P, fmt = CL.fmt, sym = CL.sym, frac = CL.frac;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const debounce = (fn, ms = 120) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const badge = (cls, txt) => `<span class="badge ${cls}">${txt}</span>`;
  const uid = (() => { let n = 0; return p => (p || 'id') + ++n; })();

  const polesText = cl => {
    const a = cl.filter(c => c.p.im >= -1e-9);
    if (!a.length) return '—';
    return a.map(c => (c.p.im > 1e-9 ? fmt(c.p.re) + ' ± ' + fmt(c.p.im) + 'j' : fmt(c.p.re)) + (c.m > 1 ? ' (×' + c.m + ')' : '')).join(',  ');
  };

  /* ------------------------------------------------ transfer-function result */
  function tfResult(el, T, opt = {}) {
    if (!T) { el.innerHTML = '<p class="muted">Enter a numeric value for every symbol to see the transfer function and its step response.</p>'; return; }
    const poles = CL.polesOf(T), zeros = CL.zerosOf(T), st = CL.stability(poles), dc = R.dc(T);
    const constant = R.isConst(T), proper = T.n.length <= T.d.length;
    const cls = st === 'stable' ? 'ok' : st === 'marginal' ? 'warn' : 'bad';
    const name = opt.name || 'T(s)';
    let html = `<div class="eq">${name} = ${CL.tfHTML(T)}</div>`;
    if (constant) { el.innerHTML = html + '<p class="muted">The result does not depend on s – it is a pure gain.</p>'; return; }
    html += `<dl class="kv"><dt>Poles</dt><dd>${polesText(poles)}</dd><dt>Zeros</dt><dd>${zeros.length ? polesText(zeros) : 'none'}</dd>` +
      `<dt>DC gain T(0)</dt><dd>${isFinite(dc) ? fmt(dc) : (isNaN(dc) ? 'undefined' : '∞ (integrator)')}</dd><dt>Stability</dt><dd>${badge(cls, st === 'stable' ? 'stable' : st === 'marginal' ? 'marginally stable' : 'unstable')}</dd></dl>`;
    if (!proper) { el.innerHTML = html + '<p class="muted">Improper transfer function (more zeros than poles): no step-response plot.</p>'; return; }
    html += `<div class="pzbox"></div><div class="plot-title">Unit-step response of ${name}</div><div class="stepbox"></div><div class="stepinfo"></div>`;
    el.innerHTML = html;
    if (opt.pz !== false) CL.splane($('.pzbox', el), { poles, zeros, height: 250 }); else $('.pzbox', el).remove();
    const tEnd = CL.timeSpan([poles], { floor: 1 });
    const t = CL.linspace(0, tEnd, 500);
    const y = CL.simulate(T.n, T.d, () => 1, t);
    const series = [{ x: t, y, color: CL.COLORS.blue, label: 'step response' }];
    const hl = [];
    if (st === 'stable' && isFinite(dc)) hl.push({ y: dc, color: CL.COLORS.green, dash: '5 4' });
    CL.linePlot($('.stepbox', el), { series, hlines: hl, xlabel: 'time (s)', height: 230, legend: false });
    if (st === 'stable' && isFinite(dc) && Math.abs(dc) > 1e-9) {
      const si = CL.stepInfo(t, y, dc);
      $('.stepinfo', el).innerHTML = `<dl class="kv"><dt>Final value</dt><dd>${fmt(dc)}</dd><dt>Overshoot</dt><dd>${fmt(si.os, 3)} %</dd><dt>Peak time</dt><dd>${fmt(si.tp, 3)} s</dd><dt>Settling time (2 %)</dt><dd>${fmt(si.ts, 3)} s</dd>${si.tr !== null ? `<dt>Rise time (10–90 %)</dt><dd>${fmt(si.tr, 3)} s</dd>` : ''}</dl>`;
    } else if (st === 'unstable') $('.stepinfo', el).innerHTML = '<p class="muted small">Unstable: the response grows without bound (plot is clipped).</p>';
  }

  /* ------------------------------------------------------- Mason's formula panel */
  function gainOfIds(an, ids) {
    const names = []; let sign = 1;
    ids.forEach(id => { const l = an.loops.find(x => x.id === id); sign *= l.mono.sign; names.push(...l.mono.names); });
    return CL.Mason.termsStr([{ coef: sign, names }]);
  }
  function masonPanel(el, an, onHL) {
    const chain = ns => ns.map(n => CL.subU(n)).join(' → ');
    let s = '';
    s += `<div class="step"><h4>Step 1 · Forward paths <span class="muted small">(${esc(CL.subU(an.src))} → ${esc(CL.subU(an.snk))})</span></h4>`;
    if (!an.paths.length) s += '<p class="muted">No forward path exists, so the transfer function is 0.</p>';
    else s += `<table class="t"><tbody>${an.paths.map((p, i) => `<tr><td><span class="pill" data-k="p" data-ids="${p.id}">${p.id}</span></td><td class="m small">${esc(chain(p.nodes))}</td><td class="gain">${sym(p.str)}</td></tr>`).join('')}</tbody></table>`;
    s += '</div>';
    s += `<div class="step"><h4>Step 2 · Individual loops</h4>`;
    if (!an.loops.length) s += '<p class="muted">No loops – the graph has no feedback, so Δ = 1.</p>';
    else s += `<table class="t"><tbody>${an.loops.map(l => `<tr><td><span class="pill loop" data-k="l" data-ids="${l.id}">${l.id}</span></td><td class="m small">${esc(chain(l.nodes))}</td><td class="gain">${sym(l.str)}</td></tr>`).join('')}</tbody></table>`;
    s += '</div>';
    s += `<div class="step"><h4>Step 3 · Non-touching loops</h4>`;
    const nt = an.nonTouching.filter(x => x.length);
    if (an.loops.length < 2) s += '<p class="muted">Fewer than two loops – nothing to combine.</p>';
    else if (!nt.length) s += '<p class="muted">Every pair of loops shares at least one node, so there are no non-touching combinations.</p>';
    else {
      const names = ['pairs', 'triples', 'quadruples', 'groups of 5', 'groups of 6'];
      nt.forEach((grp, gi) => {
        s += `<p>Non-touching ${names[gi] || 'groups'}: ` + grp.map(c => `<span class="pill loop" data-k="l" data-ids="${c.join(',')}" title="gain ${esc(gainOfIds(an, c))}">${c.join('·')}</span>`).join('') + '</p>';
      });
    }
    s += '</div>';
    s += `<div class="step"><h4>Step 4 · Determinant Δ</h4>`;
    const parts = ['1'];
    an.delta.groups.forEach((grp, gi) => { if (grp.length) parts.push((gi % 2 === 0 ? '−' : '+') + ' (' + grp.map(c => c.map(i => an.loops[i].id).join('')).join(' + ') + ')'); });
    s += `<pre>Δ = ${parts.join(' ')}</pre><div class="eq">Δ = ${sym(an.delta.str)}</div></div>`;
    s += `<div class="step"><h4>Step 5 · Δ<sub>k</sub> for each path <span class="muted small">(Δ with every loop that touches P<sub>k</sub> removed)</span></h4>`;
    an.paths.forEach((p, k) => {
      const d = an.deltaK[k];
      s += `<p><span class="pill" data-k="p" data-ids="${p.id}" data-free="${d.loopIds.join(',')}">${p.id}</span> Δ<sub>${k + 1}</sub> = ${sym(d.str)}  <span class="muted small">${d.loopIds.length ? '(loops not touching: ' + d.loopIds.join(', ') + ')' : '(all loops touch this path)'}</span></p>`;
    });
    s += '</div>';
    s += `<div class="step"><h4>Step 6 · Mason's gain formula</h4><pre>T = (Σ P<sub>k</sub>·Δ<sub>k</sub>) / Δ</pre>`;
    if (an.paths.length) s += `<div class="eq">T = ${frac(sym(an.T.num), sym(an.T.den))}</div>`;
    else s += '<div class="eq">T = 0</div>';
    s += '</div>';
    el.innerHTML = s;
    const spec = (kind, ids, free) => {
      const L = (ids.split(',')).map(i => (kind === 'l' ? an.loops : an.paths).find(x => x.id === i)).filter(Boolean);
      if (kind === 'p') return { paths: L, loops: free ? free.split(',').filter(Boolean).map(i => an.loops.find(x => x.id === i)) : [] };
      return { loops: L };
    };
    $$('.pill', el).forEach(p => {
      const on = () => { p.classList.add('on'); onHL && onHL(spec(p.dataset.k, p.dataset.ids, p.dataset.free)); };
      const off = () => { p.classList.remove('on'); onHL && onHL(null); };
      p.addEventListener('mouseenter', on); p.addEventListener('mouseleave', off); p.addEventListener('focus', on); p.addEventListener('blur', off);
      p.tabIndex = 0;
    });
  }

  /* ----------------------------------------------------------- SFG lab widget */
  const DEF_VALS = ['2', '3', '0.5', '4', '1.5', '0.25', '5', '0.8', '1.2', '0.4'];
  function SFGLab(root, opts = {}) {
    const examples = opts.examples || [];
    const state = { text: '', src: '', snk: '', vals: {}, names: [], exId: null };
    root.innerHTML = `
      <div class="lab ${opts.quiz ? 'quizmode' : ''}">
        <div class="left">
          <div class="card">
            ${examples.length ? '<div class="field"><span class="lbl">Choose an example</span><div class="seg ex-seg"></div></div><div class="example-card ex-learn" style="margin-top:12px"></div>' : ''}
            ${opts.quiz ? '<div class="card quizbox" style="margin:14px 0 0;background:#0e1623"><h3>Predict before you look</h3><p class="small muted" style="margin:0 0 10px">Count by eye, then press Check. The full Mason solution on the right stays blurred until you do (or press Reveal).</p><div class="controls" style="margin:0"><div class="field"><label>forward paths</label><input type="number" min="0" class="q-paths"></div><div class="field"><label>loops</label><input type="number" min="0" class="q-loops"></div><div class="field"><label>non-touching pairs</label><input type="number" min="0" class="q-pairs"></div><button class="btn q-check">Check</button></div><div class="q-res small" style="margin-top:8px"></div></div>' : ''}
          </div>
          <div class="card"><h3>Signal flow graph</h3><div class="sfg-view bd-wrap"></div><p class="small muted" style="margin:6px 0 0">Source node = green ring, sink node = red ring. Hover a path or loop on the right to see it here.</p></div>
          <details class="card" ${opts.editorOpen ? 'open' : ''}><summary>${opts.editorTitle || 'Edit the graph / change the gains'}</summary>
            <div class="field"><label>Branches – one per line:  <code>from -&gt; to : gain</code> &nbsp;(first line <code>nodes: a, b, c</code> sets the left-to-right order; a minus sign makes a gain negative)</label><textarea class="sfg-text" spellcheck="false"></textarea></div>
            <div class="controls" style="margin-top:12px"><div class="field"><label>Input (source) node</label><select class="sfg-src"></select></div><div class="field"><label>Output (sink) node</label><select class="sfg-snk"></select></div></div>
            <div class="err"></div>
            <div class="field"><span class="lbl">Gain values <span class="small">(numbers or functions of s, e.g. 1/(s+2))</span></span><div class="vals-box controls" style="margin:6px 0 0"></div></div>
          </details>
          <div class="card"><h3>Numeric transfer function</h3><div class="num-out"></div></div>
        </div>
        <div class="card solution ${opts.quiz ? 'hidden-sol' : ''}"><div class="solution-body mason-out"></div>${opts.quiz ? '<div class="reveal-bar"><button class="btn ghost reveal">Reveal solution</button></div>' : ''}</div>
      </div>`;
    const ta = $('.sfg-text', root), selS = $('.sfg-src', root), selT = $('.sfg-snk', root), errEl = $('.err', root), view = $('.sfg-view', root);
    const valsBox = $('.vals-box', root), masonEl = $('.mason-out', root), numEl = $('.num-out', root);
    let an = null;

    function setExample(ex) {
      state.exId = ex.id; ta.value = ex.text; state.src = ex.src; state.snk = ex.snk; state.vals = Object.assign({}, ex.vals); state.names = [];
      $('.ex-learn', root) && ($('.ex-learn', root).innerHTML = `<b>${esc(ex.title)}.</b> ${esc(ex.learn)}`);
      $$('.ex-seg button', root).forEach(b => b.classList.toggle('on', b.dataset.id === ex.id));
      if (opts.quiz) { $('.solution', root).classList.add('hidden-sol'); $('.q-res', root).innerHTML = ''; $$('.quizbox input', root).forEach(i => (i.value = '')); }
      run();
    }
    function fillSelect(sel, nodes, want, fallback) {
      sel.innerHTML = nodes.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
      sel.value = nodes.includes(want) ? want : fallback;
    }
    function run() {
      errEl.textContent = '';
      let gr;
      try { gr = CL.Mason.buildGraph(CL.Mason.parseText(ta.value)); } catch (e) { errEl.textContent = e.message; return; }
      const nodes = gr.nodes;
      if (selS.options.length !== nodes.length || nodes.some((n, i) => selS.options[i].value !== n)) {
        fillSelect(selS, nodes, state.src, nodes[0]); fillSelect(selT, nodes, state.snk, nodes[nodes.length - 1]);
      }
      state.src = selS.value; state.snk = selT.value;
      const names = [];
      gr.edges.forEach(e => { if (e.name !== '1' && CL.Mason.isIdent(e.name) && !names.includes(e.name)) names.push(e.name); });
      if (names.join('|') !== state.names.join('|')) {
        names.forEach((n, i) => { if (!(n in state.vals)) state.vals[n] = DEF_VALS[i % DEF_VALS.length]; });
        state.names = names;
        valsBox.innerHTML = names.length ? names.map(n => `<div class="field"><label>${sym(esc(n))} =</label><input type="text" data-n="${esc(n)}" value="${esc(state.vals[n])}" style="width:130px"></div>`).join('') : '<span class="muted small">No symbolic gains in this graph.</span>';
        $$('input', valsBox).forEach(inp => inp.addEventListener('input', () => { state.vals[inp.dataset.n] = inp.value; debRun(); }));
      }
      const vals = {}, bad = [];
      names.forEach(n => { try { vals[n] = CL.parse(state.vals[n]); } catch (e) { bad.push(n); } });
      try { an = CL.Mason.analyze(gr, state.src, state.snk, bad.length ? null : vals); } catch (e) { errEl.textContent = e.message; return; }
      if (bad.length) errEl.textContent = 'Cannot read the value of ' + bad.join(', ') + '.';
      view.innerHTML = CL.sfgSVG(gr, { src: state.src, snk: state.snk });
      masonPanel(masonEl, an, spec => CL.hlSFG(view, spec));
      if (an.T.rat) {
        tfResult(numEl, an.T.rat, { name: 'T(s)' });
        const s0 = { re: 0.37, im: 0.81 }, nod = CL.Mason.nodalGain(gr, state.src, state.snk, vals, s0), mas = R.eval(an.T.rat, s0);
        const okk = nod && Math.hypot(nod.re - mas.re, nod.im - mas.im) < 1e-7 * (1 + Math.hypot(mas.re, mas.im));
        numEl.insertAdjacentHTML('beforeend', `<p class="small ${okk ? '' : 'err'}" style="margin-top:10px">${okk ? '✓' : '✗'} Independent check: solving the node equations at s = 0.37 + 0.81j gives ${nod ? CL.cfmt(nod, 5) : 'n/a'}; Mason gives ${CL.cfmt(mas, 5)}.</p>`);
      } else numEl.innerHTML = `<p class="muted">${an.T.error ? esc(an.T.error) : 'Enter a numeric value for every symbol to see the numeric result.'}</p>`;
    }
    const debRun = debounce(run, 150);
    ta.addEventListener('input', debRun); selS.addEventListener('change', run); selT.addEventListener('change', run);

    if (examples.length) {
      const seg = $('.ex-seg', root);
      seg.innerHTML = examples.map(e => `<button data-id="${e.id}">${esc(e.title)}</button>`).join('');
      seg.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) setExample(examples.find(e => e.id === b.dataset.id)); });
    }
    if (opts.quiz) {
      const sol = $('.solution', root);
      $('.reveal', root).addEventListener('click', () => sol.classList.remove('hidden-sol'));
      $('.q-check', root).addEventListener('click', () => {
        if (!an) return;
        const got = [+$('.q-paths', root).value, +$('.q-loops', root).value, +$('.q-pairs', root).value];
        const want = [an.paths.length, an.loops.length, (an.nonTouching[0] || []).length];
        const lab = ['forward paths', 'loops', 'non-touching pairs'];
        $('.q-res', root).innerHTML = got.map((v, i) => `${v === want[i] ? '✓' : '✗'} ${lab[i]}: ${v === want[i] ? 'correct (' + want[i] + ')' : 'you said ' + (isNaN(v) ? '–' : v) + ', answer ' + want[i]}`).join('<br>');
        sol.classList.remove('hidden-sol');
      });
    }
    if (opts.initial) {
      const ini = typeof opts.initial === 'string' ? examples.find(e => e.id === opts.initial) : opts.initial;
      if (examples.length && examples.includes(ini)) setExample(ini);
      else { state.exId = null; ta.value = ini.text; state.src = ini.src; state.snk = ini.snk; state.vals = Object.assign({}, ini.vals || {}); run(); }
    }
    return { run, setExample };
  }

  CL.ui = { $, $$, esc, debounce, h, badge, uid, tfResult, masonPanel, SFGLab, polesText };
  CL.sym = CL.sym;
})(typeof globalThis !== 'undefined' ? globalThis : this);
