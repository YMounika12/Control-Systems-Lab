/* Tab 4 - Introduction to block diagrams: the algebra workbench */
(function (g) {
  'use strict';
  const CL = g.CL, { $, $$, esc, debounce, badge } = CL.ui, { fmt, frac, sym, R } = CL;
  const DEFAULTS = { G: '4/(s+1)', H: '0.5/(s+3)', G1: '1/(s+1)', G2: '2/(s+3)' };
  const S0 = [{ re: 0.37, im: 0.81 }, { re: 1.3, im: -0.4 }, { re: 0.05, im: 2.2 }];

  function init(root) {
    const st = { idx: 0, vals: Object.assign({}, DEFAULTS), opt: { sg: '+', fb: 'neg' } };
    root.innerHTML = `
    <div class="section">
      <h2>Block-diagram algebra workbench</h2>
      <p class="lead">A <b>block diagram</b> shows how signals flow through components: a <b>block</b> multiplies a signal by its transfer function, a <b>summing junction</b> adds or subtracts signals, and a <b>take-off (pick-off) point</b> copies a signal onto another branch without changing it. To find the overall transfer function we repeatedly apply the rules below. Pick a rule, set the transfer functions and see the diagrams before and after – <b>the lab proves the two are equivalent</b> by solving both.</p>
      <div class="card" style="margin-bottom:16px"><div class="field"><span class="lbl">Block-diagram rule</span><div class="seg rule-seg">${CL.rules.map((r, i) => `<button data-i="${i}">${r.name}</button>`).join('')}</div></div></div>
      <div class="controls"><div class="vars controls" style="margin:0"></div><div class="optbox"></div></div>
      <div class="err rule-err"></div>
      <div class="card"><h3 class="rule-name"></h3><p class="rule-blurb" style="margin:0 0 4px"></p><div class="rule-formula"></div></div>
      <div class="ba" style="margin-top:16px">
        <div class="card"><h3>Before <span class="tag">original diagram</span></h3><div class="bd-wrap before"></div></div>
        <div class="card"><h3>After <span class="tag">equivalent diagram</span></h3><div class="bd-wrap after"></div></div>
      </div>
      <div class="lab even" style="margin-top:16px">
        <div class="card solution"><h3>Equivalence check</h3><div class="check"></div></div>
        <div class="card"><h3>Overall transfer function and step response</h3><div class="tfres"></div></div>
      </div>
    </div>
    <div class="section">
      <h2>The five facts to remember</h2>
      <div class="defs">
        <div class="def"><h4>Series</h4><p>Multiply: G₁·G₂</p></div>
        <div class="def"><h4>Parallel</h4><p>Add (or subtract): G₁ ± G₂</p></div>
        <div class="def"><h4>Negative feedback</h4><p>G / (1 + GH). Positive feedback: G / (1 − GH).</p></div>
        <div class="def"><h4>Moving a take-off point</h4><p>Moving it <b>across a block G</b> in the direction of the signal puts <b>1/G</b> in the branch; against the direction puts <b>G</b> in the branch.</p></div>
        <div class="def"><h4>Moving a summing point</h4><p>Moving it across a block G: the added signal must pass through <b>G</b> (moving beyond) or <b>1/G</b> (moving back ahead of the block).</p></div>
      </div>
    </div>`;
    const el = k => $(k, root);
    function build() {
      const rule = CL.rules[st.idx];
      $$('.rule-seg button', root).forEach((b, i) => b.classList.toggle('on', i === st.idx));
      el('.vars').innerHTML = rule.vars.map(v => `<div class="field"><label>${sym(v)}(s)</label><input type="text" data-v="${v}" value="${esc(st.vals[v])}" style="width:150px" spellcheck="false"></div>`).join('');
      $$('.vars input', root).forEach(i => i.addEventListener('input', () => { st.vals[i.dataset.v] = i.value; deb(); }));
      el('.optbox').innerHTML = rule.opts ? `<div class="field"><span class="lbl">${rule.opts.label}</span><div class="seg opt-seg">${rule.opts.choices.map(c => `<button data-o="${c[0]}" class="${st.opt[rule.opts.key] === c[0] ? 'on' : ''}">${c[1]}</button>`).join('')}</div></div>` : '';
      const ob = el('.opt-seg');
      if (ob) ob.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; st.opt[rule.opts.key] = b.dataset.o; $$('button', ob).forEach(x => x.classList.toggle('on', x === b)); update(); });
      update();
    }
    function update() {
      const rule = CL.rules[st.idx], errEl = el('.rule-err'); errEl.textContent = '';
      const V = {};
      for (const v of rule.vars) { try { V[v] = CL.parse(st.vals[v]); if (R.isZero(V[v])) throw new Error('must not be zero'); } catch (e) { errEl.textContent = 'Cannot use ' + v + ': ' + e.message; return; } }
      const p = Object.assign({}, st.opt), built = rule.build(p);
      const bb = new CL.BD(), ba = new CL.BD();
      built.before.draw(bb); built.after.draw(ba);
      el('.before').innerHTML = bb.svg({ label: 'diagram before' }); el('.after').innerHTML = ba.svg({ label: 'diagram after' });
      el('.rule-name').textContent = rule.name; el('.rule-blurb').textContent = rule.blurb; el('.rule-formula').innerHTML = rule.formula(p);
      const gb = CL.Mason.buildGraph(built.before.model), ga = CL.Mason.buildGraph(built.after.model);
      let rows = '', allOk = true, primary = null;
      for (const inp of rule.inputs) for (const out of rule.outputs) {
        let TB, TA;
        try { TB = CL.Mason.analyze(gb, inp, out, V).T.rat; TA = CL.Mason.analyze(ga, inp, out, V).T.rat; } catch (e) { errEl.textContent = e.message; return; }
        const same = !!TB && !!TA && S0.every(z => R.close(TB, TA, z));
        if (!same) allOk = false;
        if (!primary) primary = TB;
        const show = T => (T ? (R.isConst(T) ? fmt(T.n[0] / T.d[0]) : CL.tfHTML(T, 3)) : '—');
        rows += `<tr><td class="m">${sym(out)}/${sym(inp)}</td><td>${show(TB)}</td><td>${show(TA)}</td><td>${same ? badge('ok', '✓ equal') : badge('bad', '✗ differ')}</td></tr>`;
      }
      el('.check').innerHTML = `<p class="small muted" style="margin-top:0">Both diagrams are converted to signal-flow graphs and solved with Mason's formula; the results are compared as functions of s (also at three random test frequencies).</p>
        <table class="t"><thead><tr><th>transfer</th><th>before</th><th>after</th><th></th></tr></thead><tbody>${rows}</tbody></table>
        <p style="margin:12px 0 0">${allOk ? badge('ok', 'The two diagrams are equivalent ✓') : badge('bad', 'Not equivalent')}</p>`;
      const tf = el('.tfres');
      if (primary && !R.isConst(primary)) CL.ui.tfResult(tf, primary, { name: sym(rule.outputs[0]) + '/' + sym(rule.inputs[0]), pz: false });
      else tf.innerHTML = '<p class="muted">This rule involves only constant gains (±1), so the overall result is a simple sum of the inputs – nothing dynamic to plot.</p>';
    }
    const deb = debounce(update, 120);
    el('.rule-seg').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { st.idx = +b.dataset.i; build(); } });
    build();
  }
  CL.tabs.push({ id: 'blocks', label: 'Block diagrams', init });
})(typeof globalThis !== 'undefined' ? globalThis : this);
