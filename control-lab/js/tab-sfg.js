/* Tab 6 - Introduction to signal flow graphs */
(function (g) {
  'use strict';
  const CL = g.CL, { $, $$, esc } = CL.ui, sym = CL.sym;

  const TERMS = [
    ['Node', 'A node represents a variable or signal of the system. Its value is the sum of the signals arriving along all incoming branches.', { nodes: ['a'] }],
    ['Branch and transmittance', 'A branch is a directed line from one node to another. Its transmittance (gain) says how the source signal is multiplied on the way: x_j = gain · x_i.', { edges: [['b', 'c']] }],
    ['Input (source) node', 'A node with only outgoing branches. It represents an independent input such as R(s).', { nodes: ['R'] }],
    ['Output (sink) node', 'A node with only incoming branches. It represents the output we want, such as C(s).', { nodes: ['C'] }],
    ['Mixed (chain) node', 'A node with both incoming and outgoing branches: every intermediate signal.', { nodes: ['b'] }],
    ['Path', 'A continuous route that follows the branch arrows without visiting any node twice.', { edges: [['a', 'b'], ['b', 'c'], ['c', 'd']], nodes: ['a', 'b', 'c', 'd'] }],
    ['Forward path', 'A path from the input node to the output node. Its gain P_k is the product of the branch gains along it.', { edges: [['R', 'a'], ['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'C']], nodes: ['R', 'a', 'b', 'c', 'd', 'C'], kind: 'p' }],
    ['Loop', 'A closed path that starts and ends at the same node and visits no other node twice. Its gain L_i is the product of the gains around it. Here b → c → b has L = G₂·(−H₁).', { edges: [['b', 'c'], ['c', 'b']], nodes: ['b', 'c'], kind: 'l' }],
    ['Self-loop', 'A loop consisting of a single branch that starts and ends at the same node.', { edges: [['d', 'd']], nodes: ['d'], kind: 'l' }],
    ['Non-touching loops', 'Loops that have no node in common. Here the loop b → c → b and the self-loop at d share no node, so they are non-touching and Mason’s formula includes their product.', { edges: [['b', 'c'], ['c', 'b'], ['d', 'd']], nodes: ['b', 'c', 'd'], kind: 'l' }]
  ];

  function init(root) {
    root.innerHTML = `
    <div class="section">
      <h2>1 · The vocabulary, on a real graph</h2>
      <p class="lead">A <b>signal-flow graph (SFG)</b> is a compact, purely algebraic picture of a system: nodes are signals, directed branches are gains. Click a term to see it on the graph.</p>
      <div class="lab">
        <div><div class="card"><div class="bd-wrap demo"></div></div><div class="card"><div class="seg term-seg">${TERMS.map((t, i) => `<button data-i="${i}">${t[0]}</button>`).join('')}</div><div class="term-def example-card" style="margin-top:14px;min-height:3.5em"></div></div></div>
        <div class="card solution"><h3 class="verdict" style="font-size:18px;color:var(--accent2)">Block diagram ↔ signal-flow graph</h3>
          <table class="t" style="margin-top:8px"><thead><tr><th>block-diagram element</th><th>in the SFG</th></tr></thead><tbody>
            <tr><td>a <b>block</b> G between two signals</td><td>a branch with gain G</td></tr>
            <tr><td>a <b>summing junction</b> with inputs +A and −B</td><td>a node with an incoming branch of gain +1 from A and −1 from B</td></tr>
            <tr><td>a <b>take-off point</b></td><td>nothing extra: the node itself can feed several branches</td></tr>
            <tr><td>a <b>feedback block</b> H (negative)</td><td>a branch back to the junction with gain −H (the minus sign belongs to the junction)</td></tr>
          </tbody></table>
          <div class="step"><h4>Mason's gain formula</h4><div class="eq">T = ${CL.frac('Σ<sub>k</sub> P<sub>k</sub>·Δ<sub>k</sub>', 'Δ')}</div>
            <ul style="margin:6px 0;padding-left:20px;line-height:1.75">
              <li><b>P<sub>k</sub></b> = gain of the k-th forward path</li>
              <li><b>Δ</b> = 1 − (sum of all loop gains) + (sum of products of all pairs of non-touching loops) − (sum of products of all triples of non-touching loops) + …</li>
              <li><b>Δ<sub>k</sub></b> = Δ computed with the loops that touch the k-th forward path removed</li></ul></div>
          <div class="step"><h4>Recipe</h4><ol style="margin:6px 0;padding-left:20px;line-height:1.75"><li>List all forward paths and their gains.</li><li>List all loops and their gains (do not forget self-loops).</li><li>Find the sets of non-touching loops.</li><li>Build Δ, then each Δ<sub>k</sub>.</li><li>Assemble T = ΣP<sub>k</sub>Δ<sub>k</sub> / Δ.</li></ol></div>
        </div>
      </div>
    </div>
    <div class="section">
      <h2>2 · From block diagram to signal-flow graph</h2>
      <p class="lead">The same negative-feedback loop in both notations – its Mason solution gives exactly G/(1 + GH).</p>
      <div class="ba"><div class="card"><h3>Block diagram</h3><div class="bd-wrap conv-bd"></div></div><div class="card"><h3>Signal-flow graph</h3><div class="bd-wrap conv-sfg"></div></div></div>
    </div>
    <div class="section">
      <h2>3 · Build your own graph and let Mason solve it</h2>
      <p class="lead">Type branches as <code>from -&gt; to : gain</code>. The lab finds every forward path, loop and non-touching combination, builds Δ and each Δ<sub>k</sub>, and cross-checks the result by solving the node equations.</p>
      <div class="sfglab"></div>
    </div>`;

    /* vocabulary */
    const demoModel = CL.Mason.parseText(CL.sfgDemo.text), gr = CL.Mason.buildGraph(demoModel);
    const demo = $('.demo', root);
    demo.innerHTML = CL.sfgSVG(gr, { src: 'R', snk: 'C' });
    const eIdx = (a, b) => gr.edges.findIndex(e => e.from === a && e.to === b);
    const nIdx = n => gr.nodes.indexOf(n);
    function show(i) {
      const t = TERMS[i], sp = t[2];
      $$('.term-seg button', root).forEach((b, k) => b.classList.toggle('on', k === i));
      $('.term-def', root).innerHTML = `<b>${t[0]}.</b> ${esc(t[1])}`;
      const edges = (sp.edges || []).map(([a, b]) => eIdx(a, b)), set = new Set((sp.nodes || []).map(nIdx));
      const d = { edges, set };
      CL.hlSFG(demo, sp.kind === 'l' ? { loops: [d] } : { paths: [d] });
    }
    $('.term-seg', root).addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) show(+b.dataset.i); });
    show(0);

    /* conversion */
    const b = new CL.BD(), y = 40;
    b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.sum('S', 90, y, { l: '+', b: '-' }); b.blk('G', 200, y, 'G'); b.blk('H', 200, y + 70, 'H');
    b.wire([[28, y], 'S.l']); b.wire(['S.r', 'G.l']); b.wire(['G.r', [330, y]]); b.wire([[280, y], [280, y + 70], 'H.r']); b.wire(['H.l', [90, y + 70], 'S.b']);
    b.txt(338, y + 5, 'C(s)', { anchor: 'start' }); b.txt(140, y - 12, 'E(s)'); b.tap(280, y);
    $('.conv-bd', root).innerHTML = b.svg();
    const cg = CL.Mason.buildGraph(CL.Mason.parseText('nodes: R, E, C\nR -> E : 1\nE -> C : G\nC -> E : -H'));
    $('.conv-sfg', root).innerHTML = CL.sfgSVG(cg, { src: 'R', snk: 'C', dx: 120 });

    CL.ui.SFGLab($('.sfglab', root), { examples: CL.sfgExamples, initial: 'twopaths', editorOpen: true, editorTitle: 'Edit the graph or change the gains' });
  }
  CL.tabs.push({ id: 'sfg', label: 'Signal flow graphs', init });
})(typeof globalThis !== 'undefined' ? globalThis : this);
