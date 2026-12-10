/* Tab 5 - Block-diagram examples: hand reduction vs Mason's formula, with live numbers */
(function (g) {
  'use strict';
  const CL = g.CL, { $, $$, esc, debounce, badge } = CL.ui, { fmt, sym, R } = CL;

  function init(root) {
    const st = { idx: 0, vals: {}, input: 0 };
    CL.bdExamples.forEach(e => (st.vals[e.id] = Object.assign({}, e.vals)));
    root.innerHTML = `
    <div class="section">
      <h2>Worked block-diagram examples</h2>
      <p class="lead">Six GATE-style diagrams, each solved two ways: <b>by hand</b> with the reduction rules and <b>automatically with Mason's gain formula</b>. Change the numbers, watch the transfer function and step response follow, and <b>hover a path or loop</b> on the right to see it light up on the diagram.</p>
      <div class="card"><div class="seg ex-seg">${CL.bdExamples.map((e, i) => `<button data-i="${i}">${i + 1}. ${esc(e.title)}</button>`).join('')}</div><div class="example-card learn" style="margin-top:12px"></div></div>
      <div class="lab" style="margin-top:16px">
        <div>
          <div class="card"><h3>Block diagram</h3><div class="bd-wrap diag"></div>
            <label class="chk" style="margin-top:10px"><input type="checkbox" class="show-sfg"> also show the equivalent signal-flow graph</label><div class="bd-wrap sfgv" style="margin-top:8px" hidden></div></div>
          <div class="card"><h3>Block transfer functions</h3><div class="controls vals" style="margin-bottom:6px"></div><div class="field inpbox" hidden><span class="lbl">Transfer function from input</span><div class="seg in-seg"></div></div><div class="err"></div></div>
          <div class="card"><h3>Overall result</h3><div class="tfres"></div></div>
        </div>
        <div>
          <div class="card solution"><h3 class="verdict" style="font-size:18px">Method 1 · reduce the diagram by hand</h3><div class="hand"></div></div>
          <div class="card solution"><h3 class="verdict" style="font-size:18px">Method 2 · Mason's gain formula</h3><div class="mason"></div></div>
        </div>
      </div>
    </div>`;
    const el = k => $(k, root), diag = el('.diag'), sfgv = el('.sfgv');
    let graph = null;
    function hl(spec) {
      $$('.bd-el.hl,.bd-el.hl2', diag).forEach(e => e.classList.remove('hl', 'hl2'));
      if (graph) CL.hlSFG(sfgv, spec);
      if (!spec) return;
      const tags = (arr, cls) => (arr || []).forEach(s => s.edges.forEach(k => { const t = graph.edges[k].tag; if (t) $$(`[data-id="${t}"]`, diag).forEach(e => e.classList.add(cls)); }));
      tags(spec.paths, 'hl'); tags(spec.loops, 'hl2');
    }
    function pick(i) {
      st.idx = i; st.input = 0;
      const ex = CL.bdExamples[i];
      $$('.ex-seg button', root).forEach((b, k) => b.classList.toggle('on', k === i));
      el('.learn').innerHTML = `<b>${esc(ex.title)}.</b> ${esc(ex.learn)}`;
      const b = new CL.BD(); ex.draw(b); diag.innerHTML = b.svg({ label: ex.title });
      const names = Object.keys(ex.vals);
      el('.vals').innerHTML = names.map(n => `<div class="field"><label>${sym(n)}(s)</label><input type="text" data-n="${n}" value="${esc(st.vals[ex.id][n])}" style="width:140px" spellcheck="false"></div>`).join('');
      $$('.vals input', root).forEach(inp => inp.addEventListener('input', () => { st.vals[ex.id][inp.dataset.n] = inp.value; deb(); }));
      const ib = el('.inpbox');
      ib.hidden = ex.inputs.length < 2;
      el('.in-seg').innerHTML = ex.inputs.map((x, k) => `<button data-k="${k}" class="${k === 0 ? 'on' : ''}">${x.label}</button>`).join('');
      el('.hand').innerHTML = ex.hand().map((s, k) => `<div class="step"><h4>Step ${k + 1}</h4>${s}</div>`).join('');
      update();
    }
    function update() {
      const ex = CL.bdExamples[st.idx], errEl = el('.err'); errEl.textContent = '';
      const V = {}; const bad = [];
      Object.keys(ex.vals).forEach(n => { try { V[n] = CL.parse(st.vals[ex.id][n]); } catch (e) { bad.push(n + ' (' + e.message + ')'); } });
      if (bad.length) errEl.textContent = 'Cannot read: ' + bad.join('; ');
      graph = CL.Mason.buildGraph(ex.model);
      const inp = ex.inputs[st.input], an = CL.Mason.analyze(graph, inp.node, ex.output.node, bad.length ? null : V);
      CL.ui.masonPanel(el('.mason'), an, hl);
      sfgv.innerHTML = CL.sfgSVG(graph, { src: inp.node, snk: ex.output.node });
      sfgv.hidden = !el('.show-sfg').checked;
      const tf = el('.tfres');
      if (an.T.rat) {
        CL.ui.tfResult(tf, an.T.rat, { name: sym(ex.output.label.replace('(s)', '')) + '(s)/' + sym(inp.label.replace('(s)', '')) + '(s)' });
        const s0 = { re: 0.37, im: 0.81 }, nod = CL.Mason.nodalGain(graph, inp.node, ex.output.node, V, s0), mas = R.eval(an.T.rat, s0);
        const ok = nod && Math.hypot(nod.re - mas.re, nod.im - mas.im) < 1e-7 * (1 + Math.hypot(mas.re, mas.im));
        tf.insertAdjacentHTML('beforeend', `<p class="small" style="margin-top:10px">${ok ? '✓' : '✗'} Independent check: the node equations solved at s = 0.37 + 0.81j give ${nod ? CL.cfmt(nod, 5) : 'n/a'} – the same value.</p>`);
      } else tf.innerHTML = `<p class="muted">${an.T.error ? esc(an.T.error) : 'Enter a transfer function for every block to see the numeric result.'}</p>`;
    }
    const deb = debounce(update, 150);
    el('.ex-seg').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) pick(+b.dataset.i); });
    el('.in-seg').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; st.input = +b.dataset.k; $$('.in-seg button', root).forEach(x => x.classList.toggle('on', x === b)); update(); });
    el('.show-sfg').addEventListener('change', () => { sfgv.hidden = !el('.show-sfg').checked; });
    pick(0);
  }
  CL.tabs.push({ id: 'bd-examples', label: 'Block diagram examples', init });
})(typeof globalThis !== 'undefined' ? globalThis : this);
