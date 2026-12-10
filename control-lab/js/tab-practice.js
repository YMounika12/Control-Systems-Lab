/* Tab 8 - GATE practice: static MCQs, random generators, cheat sheet and roadmap */
(function (g) {
  'use strict';
  const CL = g.CL, { $, $$, esc } = CL.ui;

  /* [question, [options], correctIndex, explanation] */
  const MCQ = [
    ['Which of the following systems is <b>non-linear</b>?', ['y(t) = 3x(t) + 2 dx/dt', 'y(t) = x(t − 2)', 'y(t) = x²(t)', 'y(t) = ∫x dτ'], 2, 'Squaring breaks homogeneity: scaling x by a scales y by a², not a.'],
    ['L{t·e<sup>−2t</sup>} equals', ['1/(s+2)', '1/(s+2)²', '1/s²', '2/(s+2)²'], 1, 'Multiplying by t differentiates F(s) = 1/(s+2) and flips the sign: −d/ds[1/(s+2)] = 1/(s+2)².'],
    ['For X(s) = 5(s+2)/(s(s+4)), the final value x(∞) is', ['0', '2.5', '5', '∞'], 1, 'Poles are 0 and −4, so the FVT applies: lim s→0 of sX(s) = 5·2/4 = 2.5.'],
    ['For X(s) = 5(s+2)/(s(s+4)), the initial value x(0⁺) is', ['0', '2.5', '5', '10'], 2, 'IVT: lim s→∞ of sX(s) = lim 5(s+2)/(s+4) = 5.'],
    ['The closed-loop transfer function with negative feedback is', ['G/(1 − GH)', 'G/(1 + GH)', 'GH/(1 + GH)', '1/(1 + GH)'], 1, 'C/R = G/(1 + GH). The other forms: 1/(1+GH) is the error ratio E/R for H = 1.'],
    ['In Mason’s formula Δ = 1 − ΣL + Σ(non-touching pairs) − …. Loops L₁ = −2 and L₂ = −3 do not touch. Δ is', ['6', '12', '−4', '1'], 1, 'Δ = 1 − (−2 − 3) + (−2)(−3) = 1 + 5 + 6 = 12.'],
    ['Moving a take-off point from <b>behind</b> a block G to <b>ahead</b> of it requires adding', ['a block G in the branch', 'a block 1/G in the branch', 'nothing', 'a sign change'], 0, 'The tapped signal must still equal G·x, so the moved branch needs a block G.'],
    ['A major advantage of closed-loop over open-loop control is', ['lower cost', 'simpler design', 'reduced sensitivity to plant variations', 'guaranteed stability'], 2, 'Feedback reduces sensitivity to parameter drift and disturbances; it can, however, cause instability.'],
    ['The sensitivity of closed-loop gain T to plant G for negative feedback is', ['1 + GH', '1/(1 + GH)', 'GH', 'G/(1 + GH)'], 1, 'S = (dT/T)/(dG/G) = 1/(1 + GH).'],
    ['A second-order system with poles at −1 and −3 has a step response that is', ['underdamped', 'critically damped', 'overdamped', 'unstable'], 2, 'Two distinct real negative poles mean ζ > 1: overdamped, no oscillation.'],
    ['The transfer function of an LTI system is defined as the ratio of output to input Laplace transforms when', ['initial conditions are zero', 'the input is a step', 'the system is stable only', 'the input is an impulse only'], 0, 'Transfer function assumes zero initial conditions (zero-state response).'],
    ['In a signal flow graph, a node that has only outgoing branches is called', ['sink', 'source', 'mixed node', 'chain node'], 1, 'A source (input) node has only outgoing branches.'],
    ['L{dy/dt} with y(0) = 3 is', ['sY(s)', 'sY(s) − 3', 'sY(s) + 3', 's²Y(s) − 3'], 1, 'L{y′} = sY(s) − y(0).'],
    ['A feedback loop with G = 10 and H = 0.1 (negative feedback) has closed-loop gain', ['10', '5', '1', '0.5'], 1, '10/(1 + 10·0.1) = 10/2 = 5.']
  ];

  function renderMCQ(root) {
    let score = 0, done = 0;
    root.innerHTML = MCQ.map((q, i) => `<div class="quiz-q" data-i="${i}"><h4>${i + 1}. ${q[0]}</h4><div class="opts">${q[1].map((o, j) => `<button class="opt" data-j="${j}">${o}</button>`).join('')}</div><div class="why" hidden></div></div>`).join('') + '<p class="score"></p>';
    const sc = $('.score', root);
    const upd = () => (sc.innerHTML = `Score: <b>${score}</b> / ${MCQ.length} &nbsp;(${done} answered)`);
    upd();
    root.addEventListener('click', ev => {
      const b = ev.target.closest('.opt'); if (!b) return;
      const box = b.closest('.quiz-q'), q = MCQ[+box.dataset.i];
      if (box.dataset.done) return;
      box.dataset.done = 1; done++;
      const j = +b.dataset.j;
      if (j === q[2]) score++;
      $$('.opt', box).forEach((o, k) => { o.disabled = true; if (k === q[2]) o.classList.add('right'); else if (k === j) o.classList.add('wrong'); });
      const w = $('.why', box); w.hidden = false; w.innerHTML = (j === q[2] ? '✔ ' : '✘ ') + q[3];
      upd();
    });
  }

  /* ---------- random generators ---------- */
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = a => a[rnd(0, a.length - 1)];
  const GEN = {
    feedback() {
      const b = rnd(2, 9), a = rnd(1, 5), h = pick([1, 2, 0.5]);
      const ans = [b, a + b * h];
      return { q: `G(s) = ${b}/(s + ${a}) with negative feedback H = ${h}. The closed-loop transfer function is ${b}/(s + p). Find p.`, ans: ans[1], tol: 1e-6, sol: `T = G/(1 + GH) = ${b}/(s + ${a} + ${b}·${h}) = ${b}/(s + ${ans[1]}).` };
    },
    mason() {
      const g1 = rnd(1, 4), g2 = rnd(1, 4), h = rnd(1, 3), c = rnd(1, 3);
      const text = `nodes: R, a, b, C\nR -> a : 1\na -> b : ${g1}\nb -> a : -${h}\nb -> C : 1\nb -> b : -${c}`;
      /* loops: a->b->a (gain -g1*h) and self-loop b (gain -c): they touch (share b) */
      const text2 = `nodes: R, a, b, d, C\nR -> a : 1\na -> b : ${g1}\nb -> a : -${h}\nb -> d : ${g2}\nd -> d : -${c}\nd -> C : 1`;
      const an = CL.Mason.analyze(CL.Mason.buildGraph(CL.Mason.parseText(text2)), 'R', 'C', {});
      void text;
      const dv = an.delta.rat.n[0] / an.delta.rat.d[0];
      return { q: `A signal-flow graph has a loop a → b → a with gains ${g1} and −${h}, and a self-loop at node d with gain −${c} (path R → a → b → d → C). The two loops do not touch. Find Δ.`, ans: dv, tol: 1e-6, sol: `L₁ = ${-g1 * h}, L₂ = ${-c}. Δ = 1 − (L₁ + L₂) + L₁L₂ = 1 − (${-g1 * h - c}) + ${g1 * h * c} = ${dv}.` };
    },
    ivt() {
      const k = rnd(2, 9), a = rnd(1, 6), b = rnd(1, 6);
      const fin = k * a / b;
      const which = Math.random() < .5;
      return which
        ? { q: `X(s) = ${k}(s + ${a}) / (s(s + ${b})). Find the final value x(∞).`, ans: fin, tol: 0.01, sol: `FVT: lim s→0 of sX(s) = ${k}·${a}/${b} = ${+fin.toFixed(3)}.` }
        : { q: `X(s) = ${k}(s + ${a}) / (s(s + ${b})). Find the initial value x(0⁺).`, ans: k, tol: 0.01, sol: `IVT: lim s→∞ of sX(s) = ${k}.` };
    }
  };

  function renderGen(root) {
    root.innerHTML = `<div class="seg gen-seg"><button class="on" data-k="feedback">Feedback TF</button><button data-k="mason">Mason Δ</button><button data-k="ivt">IVT / FVT</button></div>
      <div class="quiz-q" style="margin-top:14px"><h4 class="gq"></h4><div class="seg"><input class="ga" type="number" step="any" placeholder="your answer" style="width:160px"><button class="gc">Check</button><button class="gn">New question</button></div><div class="why" hidden></div></div>`;
    let kind = 'feedback', cur;
    const next = () => { cur = GEN[kind](); $('.gq', root).textContent = cur.q; $('.ga', root).value = ''; $('.why', root).hidden = true; };
    $('.gen-seg', root).addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; kind = b.dataset.k; $$('.gen-seg button', root).forEach(x => x.classList.toggle('on', x === b)); next(); });
    $('.gn', root).addEventListener('click', next);
    $('.gc', root).addEventListener('click', () => {
      const v = parseFloat($('.ga', root).value), w = $('.why', root);
      w.hidden = false;
      w.textContent = (isFinite(v) && Math.abs(v - cur.ans) <= cur.tol * Math.max(1, Math.abs(cur.ans)) ? '✔ Correct. ' : '✘ Not quite. ') + cur.sol;
    });
    next();
  }

  function init(root) {
    root.innerHTML = `
    <div class="section"><h2>GATE-style questions</h2><p class="lead">Fourteen multiple-choice questions across all seven topics. Pick an answer to see the explanation.</p><div class="mcq"></div></div>
    <div class="section"><h2>Unlimited numerical practice</h2><p class="lead">Random numbers every time; the Mason questions are solved by the lab’s own engine.</p><div class="gen"></div></div>
    <div class="section"><h2>Formula cheat-sheet</h2>
      <div class="defs">
        <div class="def"><h4>Feedback</h4><p>Negative: G/(1+GH). Positive: G/(1−GH). Series: G₁G₂. Parallel: G₁±G₂.</p></div>
        <div class="def"><h4>Laplace</h4><p>L{y′} = sY − y(0); L{y″} = s²Y − s·y(0) − y′(0); L{tⁿf} = (−1)ⁿ dⁿF/dsⁿ; L{e<sup>−at</sup>f} = F(s+a).</p></div>
        <div class="def"><h4>IVT / FVT</h4><p>x(0⁺) = lim s→∞ sX(s); x(∞) = lim s→0 sX(s), valid only if all poles of sX(s) are in the open left half-plane.</p></div>
        <div class="def"><h4>Mason</h4><p>T = ΣP<sub>k</sub>Δ<sub>k</sub> / Δ, with Δ = 1 − ΣL + ΣLL(non-touching) − …</p></div>
        <div class="def"><h4>Sensitivity</h4><p>S<sub>G</sub><sup>T</sup> = 1/(1+GH); S<sub>H</sub><sup>T</sup> = −GH/(1+GH).</p></div>
        <div class="def"><h4>Second order</h4><p>ζ&gt;1 overdamped, ζ=1 critical, 0&lt;ζ&lt;1 underdamped, ζ=0 undamped.</p></div>
      </div></div>
    <div class="section"><h2>Study roadmap</h2>
      <ol class="road"><li><b>Introduction:</b> classify systems (linear, time-invariant, causal, memoryless).</li><li><b>Laplace:</b> solve ODEs, partial fractions, IVT/FVT.</li><li><b>Open vs closed loop:</b> sensitivity, disturbance rejection.</li><li><b>Block diagrams:</b> the nine reduction rules.</li><li><b>Block-diagram examples:</b> reduce by hand, check with Mason.</li><li><b>Signal-flow graphs:</b> paths, loops, non-touching loops.</li><li><b>SFG examples:</b> predict first, then check.</li></ol>
      <p class="lead">To add an example, append an entry to <code>CL.sfgExamples</code> or <code>CL.bdExamples</code> in <code>js/models.js</code>. To deploy, push the folder to GitHub and enable Pages on the main branch.</p></div>`;
    renderMCQ($('.mcq', root));
    renderGen($('.gen', root));
  }
  CL.tabs.push({ id: 'practice', label: 'GATE practice', init });
})(typeof globalThis !== 'undefined' ? globalThis : this);
