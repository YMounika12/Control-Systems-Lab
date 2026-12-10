/* Tab 2 - Differential equations & Laplace transform */
(function (g) {
  'use strict';
  const CL = g.CL, { $, $$, esc, debounce, badge } = CL.ui, { fmt, cfmt, frac, sym, R, P } = CL;
  const PRIME = ['', '′', '″', '‴'];
  const SUBS = ['₀', '₁', '₂', '₃'];

  const PRESETS = {
    rc: { name: 'RC circuit (1st order):  0.5 y′ + y = u', order: 1, a: [1, 0.5, 0, 0], b0: 1, input: 'step', amp: 1, w: 2, ic: [0, 0, 0] },
    msd: { name: 'Mass-spring-damper (underdamped):  y″ + 2y′ + 5y = 5u', order: 2, a: [5, 2, 1, 0], b0: 5, input: 'step', amp: 1, w: 2, ic: [0, 0, 0] },
    over: { name: 'Overdamped 2nd order:  y″ + 5y′ + 4y = 4u', order: 2, a: [4, 5, 1, 0], b0: 4, input: 'step', amp: 1, w: 2, ic: [0, 0, 0] },
    crit: { name: 'Critically damped:  y″ + 4y′ + 4y = 4u', order: 2, a: [4, 4, 1, 0], b0: 4, input: 'step', amp: 1, w: 2, ic: [0, 0, 0] },
    und: { name: 'Undamped oscillator:  y″ + 4y = 4u', order: 2, a: [4, 0, 1, 0], b0: 4, input: 'step', amp: 1, w: 2, ic: [0, 0, 0] },
    free: { name: 'Free response from initial conditions:  y″ + 3y′ + 2y = 0', order: 2, a: [2, 3, 1, 0], b0: 1, input: 'none', amp: 1, w: 2, ic: [1, 0, 0] },
    res: { name: 'Resonance:  y″ + 4y = sin 2t', order: 2, a: [4, 0, 1, 0], b0: 1, input: 'sine', amp: 1, w: 2, ic: [0, 0, 0] },
    third: { name: '3rd order:  y‴ + 6y″ + 11y′ + 6y = 6u', order: 3, a: [6, 11, 6, 1], b0: 6, input: 'step', amp: 1, w: 2, ic: [0, 0, 0] },
    unst: { name: 'Unstable:  y′ − 2y = u', order: 1, a: [-2, 1, 0, 0], b0: 1, input: 'step', amp: 1, w: 2, ic: [0, 0, 0] }
  };

  function inputTF(st) {
    const A = st.amp, w = st.w;
    switch (st.input) {
      case 'impulse': return { U: R.num(A), name: fmt(A) + '·δ(t)', Us: fmt(A), u: null };
      case 'step': return { U: R.make([A], [0, 1]), name: fmt(A) + '·u(t)', Us: frac(fmt(A), 's'), u: t => A };
      case 'ramp': return { U: R.make([A], [0, 0, 1]), name: fmt(A) + '·t', Us: frac(fmt(A), 's<sup>2</sup>'), u: t => A * t };
      case 'sine': return { U: R.make([A * w], [w * w, 0, 1]), name: fmt(A) + ' sin(' + fmt(w) + 't)', Us: frac(fmt(A * w), 's<sup>2</sup> + ' + fmt(w * w)), u: t => A * Math.sin(w * t) };
      case 'exp': return { U: R.make([A], [w, 1]), name: fmt(A) + ' e<sup>−' + fmt(w) + 't</sup>', Us: frac(fmt(A), 's + ' + fmt(w)), u: t => A * Math.exp(-w * t) };
      default: return { U: R.zero(), name: '0', Us: '0', u: null };
    }
  }
  function odeText(st) {
    const parts = [];
    for (let k = st.order; k >= 0; k--) {
      const c = st.a[k];
      if (Math.abs(c) < 1e-12) continue;
      const y = k === 0 ? 'y' : 'y' + PRIME[k];
      parts.push({ s: c < 0 ? -1 : 1, t: (Math.abs(Math.abs(c) - 1) < 1e-12 ? '' : fmt(Math.abs(c)) + '·') + y });
    }
    const lhs = parts.length ? parts.map((p, i) => (i === 0 ? (p.s < 0 ? '−' : '') : p.s < 0 ? ' − ' : ' + ') + p.t).join('') : '0';
    return lhs + ' = ' + (Math.abs(st.b0 - 1) < 1e-12 ? '' : fmt(st.b0) + '·') + 'u(t)';
  }
  function character(A, n, poles) {
    const st = CL.stability(poles);
    if (n === 2 && A[0] / A[2] > 0) {
      const wn = Math.sqrt(A[0] / A[2]), z = A[1] / (2 * Math.sqrt(A[0] * A[2])), wd = wn * Math.sqrt(Math.max(0, 1 - z * z));
      let title, cls;
      if (Math.abs(z) < 1e-9) { title = 'Undamped: sustained oscillation'; cls = 'warn'; }
      else if (z < 0) { title = 'Negative damping: oscillation that grows'; cls = 'bad'; }
      else if (z < 1 - 1e-6) { title = 'Underdamped: oscillatory decay'; cls = 'ok'; }
      else if (z < 1 + 1e-6) { title = 'Critically damped: fastest non-oscillatory'; cls = 'ok'; }
      else { title = 'Overdamped: two real decaying modes'; cls = 'ok'; }
      let extra = `ζ = ${fmt(z)}, ωₙ = ${fmt(wn)} rad/s`;
      if (z > 0 && z < 1 - 1e-6) extra += `, ω<sub>d</sub> = ${fmt(wd)} rad/s · step overshoot ${fmt(100 * Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z)), 3)} % · t<sub>s</sub>(2 %) ≈ 4/(ζωₙ) = ${fmt(4 / (z * wn), 3)} s`;
      return { title, cls, extra };
    }
    if (n === 1 && Math.abs(A[0]) > 1e-12 && Math.abs(A[1]) > 1e-12) {
      const tau = A[1] / A[0];
      return tau > 0 ? { title: 'First-order: exponential approach', cls: 'ok', extra: `time constant τ = a₁/a₀ = ${fmt(tau)} s · 98 % settled after 4τ = ${fmt(4 * tau)} s` }
        : { title: 'First-order, unstable: exponential growth', cls: 'bad', extra: `pole at s = ${fmt(-A[0] / A[1])} lies in the right half-plane` };
    }
    return st === 'stable' ? { title: 'Stable system', cls: 'ok', extra: 'all poles in the left half-plane' }
      : st === 'marginal' ? { title: 'Marginally stable (poles on the jω-axis or at the origin)', cls: 'warn', extra: 'the natural response never decays' }
        : { title: 'Unstable system', cls: 'bad', extra: 'at least one pole in the right half-plane' };
  }

  function solve(st) {
    const n = st.order, a = st.a.slice(0, n + 1), A = P.trim(a.slice());
    if (A.length - 1 !== n) throw new Error('The coefficient of the highest derivative (a' + SUBS[n] + ') must not be zero.');
    let I = [0];
    for (let k = 1; k <= n; k++) for (let i = 0; i < k; i++) {
      const mono = new Array(k - 1 - i).fill(0).concat([a[k] * st.ic[i]]);
      I = P.add(I, mono);
    }
    const inp = inputTF(st);
    const G = R.make([st.b0], A);
    const Yzs = R.simp({ n: P.mul([st.b0], inp.U.n), d: P.mul(A, inp.U.d) });
    const Yzi = P.isZero(I) ? R.zero() : R.simp({ n: I, d: A });
    const Y = R.add(Yzs, Yzi);
    return { n, A, I, inp, G, Yzs, Yzi, Y, polesA: CL.polesOf({ n: [1], d: A }) };
  }

  function laplaceSection(root) {
    const st = JSON.parse(JSON.stringify(PRESETS.msd));
    root.innerHTML = `
      <div class="controls">
        <div class="field grow"><label>Start from a classic problem</label><select class="preset">${Object.keys(PRESETS).map(k => `<option value="${k}" ${k === 'msd' ? 'selected' : ''}>${PRESETS[k].name}</option>`).join('')}</select></div>
        <div class="field"><label>Order n</label><select class="order"><option>1</option><option selected>2</option><option>3</option></select></div>
      </div>
      <div class="controls">
        <div class="field"><label>a₃</label><input type="number" step="any" class="c3"></div>
        <div class="field"><label>a₂</label><input type="number" step="any" class="c2"></div>
        <div class="field"><label>a₁</label><input type="number" step="any" class="c1"></div>
        <div class="field"><label>a₀</label><input type="number" step="any" class="c0"></div>
        <div class="field"><label>b₀ (input gain)</label><input type="number" step="any" class="b0"></div>
        <div class="field"><label>Input u(t)</label><select class="inp"><option value="step">step</option><option value="impulse">impulse δ(t)</option><option value="ramp">ramp</option><option value="sine">sine</option><option value="exp">e^(−a t)</option><option value="none">none (free response)</option></select></div>
        <div class="field"><label>amplitude</label><input type="number" step="any" class="amp"></div>
        <div class="field"><label class="wlab">ω or a</label><input type="number" step="any" class="w"></div>
      </div>
      <div class="controls">
        <div class="field"><label>y(0)</label><input type="number" step="any" class="i0"></div>
        <div class="field"><label>y′(0)</label><input type="number" step="any" class="i1"></div>
        <div class="field"><label>y″(0)</label><input type="number" step="any" class="i2"></div>
        <div class="field"><span class="lbl">Show</span><span style="display:flex;gap:14px;flex-wrap:wrap;padding-top:6px"><label class="chk"><input type="checkbox" class="s-tot" checked> total y(t)</label><label class="chk"><input type="checkbox" class="s-zs"> zero-state</label><label class="chk"><input type="checkbox" class="s-zi"> zero-input</label><label class="chk"><input type="checkbox" class="s-u" checked> input u(t)</label></span></div>
      </div>
      <div class="err ode-err"></div>
      <div class="lab">
        <div><div class="card"><div class="plot-title">Time response y(t) – hover for values</div><div class="resp"></div></div>
          <div class="card"><div class="plot-title">Poles of the system (roots of a₀ + a₁s + … = 0)</div><div class="pz"></div></div></div>
        <div class="card solution sol"></div>
      </div>`;
    const el = k => $(k, root);
    const els = { order: el('.order'), preset: el('.preset'), c: [el('.c0'), el('.c1'), el('.c2'), el('.c3')], b0: el('.b0'), inp: el('.inp'), amp: el('.amp'), w: el('.w'), i: [el('.i0'), el('.i1'), el('.i2')] };
    function load(p) {
      Object.assign(st, JSON.parse(JSON.stringify(p)));
      els.order.value = st.order; st.a.forEach((v, k) => (els.c[k].value = v)); els.b0.value = st.b0; els.inp.value = st.input; els.amp.value = st.amp; els.w.value = st.w; st.ic.forEach((v, k) => (els.i[k].value = v));
      sync();
    }
    function sync() {
      els.c.forEach((c, k) => { c.disabled = k > +els.order.value; c.parentNode.style.opacity = k > +els.order.value ? 0.35 : 1; });
      els.i.forEach((c, k) => { c.disabled = k >= +els.order.value; c.parentNode.style.opacity = k >= +els.order.value ? 0.35 : 1; });
      el('.wlab').textContent = els.inp.value === 'exp' ? 'a  (e^(−a t))' : 'ω  (sine frequency)';
      els.w.disabled = !['sine', 'exp'].includes(els.inp.value); els.w.parentNode.style.opacity = els.w.disabled ? 0.35 : 1;
      els.amp.disabled = els.inp.value === 'none'; els.amp.parentNode.style.opacity = els.amp.disabled ? 0.35 : 1;
    }
    function read() {
      st.order = +els.order.value; st.a = els.c.map(c => parseFloat(c.value) || 0); st.b0 = parseFloat(els.b0.value) || 0; st.input = els.inp.value;
      st.amp = parseFloat(els.amp.value) || 0; st.w = Math.max(1e-3, parseFloat(els.w.value) || 1); st.ic = els.i.map(c => parseFloat(c.value) || 0);
    }
    function update() {
      read(); sync();
      const errEl = el('.ode-err'); errEl.textContent = '';
      let S;
      try { S = solve(st); } catch (e) { errEl.textContent = e.message; return; }
      const n = S.n, inp = S.inp;
      const pfT = CL.pfe(S.Y.n, S.Y.d), pfZS = CL.pfe(S.Yzs.n, S.Yzs.d), pfZI = CL.pfe(S.Yzi.n, S.Yzi.d);
      const inPoles = CL.polesOf(inp.U);
      const tEnd = CL.timeSpan([S.polesA, inPoles], { floor: 2, maxT: 80 });
      const t = Array.from(CL.linspace(0, tEnd, 900));
      const yT = t.map(x => CL.pfeEval(pfT, x)), yZS = t.map(x => CL.pfeEval(pfZS, x)), yZI = t.map(x => CL.pfeEval(pfZI, x));
      const series = [];
      if (inp.u && el('.s-u').checked) series.push({ x: t, y: t.map(inp.u), color: '#6b7a93', label: 'input u(t)', w: 1.4 });
      if (el('.s-tot').checked) series.push({ x: t, y: yT, color: CL.COLORS.blue, label: 'y(t) total', w: 2.8 });
      if (el('.s-zs').checked) series.push({ x: t, y: yZS, color: CL.COLORS.green, label: 'zero-state (forced by u)', dash: '6 4' });
      if (el('.s-zi').checked) series.push({ x: t, y: yZI, color: CL.COLORS.orange, label: 'zero-input (from initial conditions)', dash: '6 4' });
      CL.linePlot(el('.resp'), { series, xlabel: 'time t (s)', height: 300 });
      CL.splane(el('.pz'), { poles: S.polesA, height: 230 });

      /* cross-check with an independent numerical simulation of the zero-state part */
      let check = '';
      if (inp.u && st.input !== 'none') {
        const tt = CL.linspace(0, tEnd, 900), sim = CL.simulate([st.b0], S.A, inp.u, tt);
        let m = 0, sc = 1;
        for (let i = 0; i < tt.length; i++) { m = Math.max(m, Math.abs(sim[i] - yZS[i])); sc = Math.max(sc, Math.abs(yZS[i])); }
        check = `<p class="small">${m < 1e-3 * sc ? '✓' : '✗'} Cross-check: an independent numerical (Runge–Kutta) simulation of the zero-state response differs from the formula by at most ${fmt(m, 2)}.</p>`;
      }

      /* ---------- build the step-by-step solution ---------- */
      const ch = character(S.A, n, S.polesA);
      let h = `<h3 class="verdict ${ch.cls}">${ch.title}</h3><p class="hint">${ch.extra}</p>`;
      h += `<div class="step"><h4>Step 1 · The differential equation</h4><pre>${odeText(st)}</pre><p class="small muted">input u(t) = ${inp.name} for t ≥ 0${S.I.length > 1 || S.I[0] !== 0 ? '; initial conditions y(0) = ' + fmt(st.ic[0]) + (n > 1 ? ', y′(0) = ' + fmt(st.ic[1]) : '') + (n > 2 ? ', y″(0) = ' + fmt(st.ic[2]) : '') : '; all initial conditions zero'}</p></div>`;
      // Laplace of each derivative term
      let lines = [];
      for (let k = n; k >= 0; k--) {
        const c = st.a[k]; if (Math.abs(c) < 1e-12) continue;
        let inner = k === 0 ? 'Y(s)' : (k === 1 ? 's' : 's<sup>' + k + '</sup>') + 'Y(s)';
        for (let i = 0; i < k; i++) {
          const pw = k - 1 - i, v = st.ic[i];
          if (Math.abs(v) < 1e-12) continue;
          inner += (v < 0 ? ' + ' : ' − ') + fmt(Math.abs(v)) + (pw === 0 ? '' : pw === 1 ? '·s' : '·s<sup>' + pw + '</sup>');
        }
        lines.push((Math.abs(c - 1) < 1e-12 ? '' : fmt(c) + '·') + (k > 0 ? '[' + inner + ']' : inner));
      }
      h += `<div class="step"><h4>Step 2 · Laplace-transform both sides</h4><p class="small muted">L{y⁽ᵏ⁾} = sᵏY(s) − sᵏ⁻¹y(0) − … − y⁽ᵏ⁻¹⁾(0)</p><pre>${lines.join('  +  ')}  =  ${fmt(st.b0)}·U(s)</pre></div>`;
      const zi = !(S.I.length === 1 && S.I[0] === 0);
      h += `<div class="step"><h4>Step 3 · Solve for Y(s)</h4><div class="eq">Y(s) = ${frac(fmt(st.b0) + '·U(s)', CL.polyHTML(S.A))}${zi ? ' + ' + frac(CL.polyHTML(S.I), CL.polyHTML(S.A)) : ''}</div>
        <p class="small muted">${zi ? 'First term: zero-state response (caused by the input). Second term: zero-input response (caused by initial conditions).' : 'All initial conditions are zero, so only the zero-state response exists.'}</p>
        <p>Transfer function (initial conditions = 0): <span class="eq" style="display:inline">G(s) = ${frac(fmt(st.b0), CL.polyHTML(S.A))}</span></p>
        <p class="small">Characteristic equation <span class="mono">${CL.polyStr(S.A)} = 0</span> → poles: <span class="mono">${CL.ui.polesText(S.polesA)}</span></p></div>`;
      h += `<div class="step"><h4>Step 4 · Transform of the input</h4><div class="eq">U(s) = L{${inp.name}} = ${inp.Us}</div></div>`;
      h += `<div class="step"><h4>Step 5 · Combine and expand in partial fractions</h4><div class="eq">Y(s) = ${CL.tfHTML(S.Y)}</div>`;
      const ps = CL.pfeStrings(pfT);
      h += `<div class="eq">Y(s) = ${CL.joinTerms(ps.sT)}</div>`;
      if (pfT.poly.some(c => Math.abs(c) > 1e-9)) h += '<p class="small muted">The polynomial part corresponds to impulses at t = 0 and is not drawn.</p>';
      h += '</div>';
      h += `<div class="step"><h4>Step 6 · Inverse Laplace transform</h4><p class="small muted">Use L⁻¹{1/(s+a)} = e<sup>−at</sup> and, for complex pairs, c·e<sup>pt</sup> + c̄·e<sup>p̄t</sup> = 2|c|e<sup>σt</sup>cos(ωt + ∠c).</p><div class="eq">y(t) = ${CL.joinTerms(ps.tT)}   <span class="muted small">(t ≥ 0)</span></div>${check}</div>`;
      // IVT / FVT
      const sY = R.mul(R.s(), S.Y);
      let ivt;
      if (sY.n.length < sY.d.length) ivt = 0; else if (sY.n.length === sY.d.length) ivt = sY.n[sY.n.length - 1] / sY.d[sY.d.length - 1]; else ivt = Infinity;
      const yPoles = CL.polesOf(sY), fv = yPoles.every(c => c.p.re < -1e-9);
      const fvv = fv ? R.dc(sY) : null;
      h += `<div class="step"><h4>Step 7 · Check with the initial- and final-value theorems</h4>
        <pre>y(0⁺) = lim s→∞ sY(s) = ${isFinite(ivt) ? fmt(ivt) : '∞ (impulse in y)'}      time formula at t = 0: ${fmt(yT[0])}
y(∞)  = lim s→0 sY(s) ${fv ? '= ' + fmt(fvv) + '      last plotted value: ' + fmt(yT[yT.length - 1]) : '  → not applicable'}</pre>
        <p class="small muted">${fv ? 'The final-value theorem applies because every pole of sY(s) is in the open left half-plane.' : 'The final-value theorem is <b>not applicable</b>: sY(s) has poles on the jω-axis or in the right half-plane (the response does not settle).'}</p></div>`;
      el('.sol').innerHTML = h;
    }
    const deb = debounce(update, 90);
    root.addEventListener('input', ev => { if (ev.target.classList.contains('preset')) return; deb(); });
    root.addEventListener('change', ev => { if (ev.target.classList.contains('preset')) { load(PRESETS[ev.target.value]); update(); } else update(); });
    load(PRESETS.msd); update();
  }

  /* ------------------------------------------------------- s-plane explorer */
  function splaneSection(root) {
    const s = { sig: -0.5, om: 3 };
    root.innerHTML = `
      <div class="controls">
        <div class="field" style="min-width:220px"><label>real part σ = <span class="val sg-v"></span></label><input type="range" class="sg" min="-4" max="1.5" step="0.1"></div>
        <div class="field" style="min-width:220px"><label>imaginary part ω = <span class="val om-v"></span></label><input type="range" class="om" min="0" max="6" step="0.1"></div>
        <div class="field"><span class="lbl">Quick picks</span><div class="seg quick"><button data-s="-1,0">real, stable</button><button data-s="-0.4,3">lightly damped</button><button data-s="0,2">on the jω-axis</button><button data-s="0.4,3">growing</button><button data-s="-3,0">fast decay</button></div></div>
      </div>
      <div class="lab even">
        <div class="card"><div class="plot-title">s-plane – click or drag to place a pole (its mirror image appears automatically)</div><div class="sp"></div></div>
        <div class="card"><div class="plot-title">Corresponding natural mode</div><div class="tm"></div><div class="info" style="margin-top:10px"></div></div>
      </div>`;
    const sg = $('.sg', root), om = $('.om', root);
    function draw() {
      sg.value = s.sig; om.value = s.om;
      $('.sg-v', root).textContent = fmt(s.sig, 3); $('.om-v', root).textContent = fmt(s.om, 3);
      const poles = [{ p: { re: s.sig, im: s.om }, m: 1 }];
      if (s.om > 1e-9) poles.push({ p: { re: s.sig, im: -s.om }, m: 1 });
      CL.splane($('.sp', root), { poles, xlim: [-4.4, 1.9], ylim: [-6.4, 6.4], height: 320, onPick: (re, im) => { s.sig = Math.round(re * 10) / 10; s.om = Math.round(Math.abs(im) * 10) / 10; draw(); } });
      let T;
      if (s.sig < -1e-9) T = Math.min(30, 5 / Math.abs(s.sig)); else if (s.sig > 1e-9) T = Math.min(30, 6 / s.sig); else T = 10;
      if (s.om > 0.05) T = Math.max(T, 3 * 2 * Math.PI / s.om);
      T = Math.min(T, 40);
      const t = Array.from(CL.linspace(0, T, 900)), f = t.map(x => Math.exp(s.sig * x) * (s.om > 1e-9 ? Math.cos(s.om * x) : 1));
      const env = t.map(x => Math.exp(s.sig * x));
      CL.linePlot($('.tm', root), { series: [{ x: t, y: env, color: '#6b7a93', dash: '5 4', w: 1.4, label: 'envelope ± e^(σt)' }, { x: t, y: env.map(v => -v), color: '#6b7a93', dash: '5 4', w: 1.4 }, { x: t, y: f, color: CL.COLORS.blue, label: s.om > 1e-9 ? 'e^(σt)·cos(ωt)' : 'e^(σt)' }], xlabel: 'time t (s)', height: 250, robust: false });
      const stable = s.sig < -1e-9, marg = Math.abs(s.sig) <= 1e-9;
      const wn = Math.hypot(s.sig, s.om), zeta = wn > 0 ? -s.sig / wn : 0;
      $('.info', root).innerHTML = `<p>${badge(stable ? 'ok' : marg ? 'warn' : 'bad', stable ? 'decays – stable mode' : marg ? 'neither grows nor decays' : 'grows – unstable mode')}</p>
        <div class="eq">${s.om > 1e-9 ? 'F(s) = ' + frac('s ' + (s.sig <= 0 ? '+ ' : '− ') + fmt(Math.abs(s.sig)), '(s ' + (s.sig <= 0 ? '+ ' : '− ') + fmt(Math.abs(s.sig)) + ')<sup>2</sup> + ' + fmt(s.om * s.om)) : 'F(s) = ' + frac('1', 's ' + (s.sig <= 0 ? '+ ' : '− ') + fmt(Math.abs(s.sig)))}</div>
        <dl class="kv">${Math.abs(s.sig) > 1e-9 ? `<dt>time constant τ = 1/|σ|</dt><dd>${fmt(1 / Math.abs(s.sig), 3)} s</dd>` : ''}${s.om > 1e-9 ? `<dt>damped frequency ω</dt><dd>${fmt(s.om)} rad/s (period ${fmt((2 * Math.PI) / s.om, 3)} s)</dd><dt>natural frequency ωₙ = |s|</dt><dd>${fmt(wn)} rad/s</dd><dt>damping ratio ζ = −σ/ωₙ</dt><dd>${fmt(zeta, 3)}</dd>` : ''}</dl>
        <p class="small muted">Rule of thumb: <b>further left</b> = faster decay · <b>higher up</b> = faster oscillation · <b>right half-plane</b> = unstable.</p>`;
    }
    sg.addEventListener('input', () => { s.sig = +sg.value; draw(); }); om.addEventListener('input', () => { s.om = +om.value; draw(); });
    $('.quick', root).addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { [s.sig, s.om] = b.dataset.s.split(',').map(Number); draw(); } });
    draw();
  }

  /* ------------------------------------------------------ Laplace table */
  const PAIRS = [
    { ft: 'δ(t)  unit impulse', Fs: '1', imp: true },
    { ft: 'u(t)  unit step', Fs: '1/s', f: () => 1, F: s => 1 / s, sig: () => 0 },
    { ft: 't  unit ramp', Fs: '1/s²', f: t => t, F: s => 1 / (s * s), sig: () => 0 },
    { ft: 't²/2', Fs: '1/s³', f: t => (t * t) / 2, F: s => 1 / (s * s * s), sig: () => 0 },
    { ft: 'e^(−at)', Fs: '1/(s + a)', f: (t, p) => Math.exp(-p.a * t), F: (s, p) => 1 / (s + p.a), sig: p => -p.a },
    { ft: 't·e^(−at)', Fs: '1/(s + a)²', f: (t, p) => t * Math.exp(-p.a * t), F: (s, p) => 1 / ((s + p.a) * (s + p.a)), sig: p => -p.a },
    { ft: 'sin ωt', Fs: 'ω/(s² + ω²)', f: (t, p) => Math.sin(p.w * t), F: (s, p) => p.w / (s * s + p.w * p.w), sig: () => 0 },
    { ft: 'cos ωt', Fs: 's/(s² + ω²)', f: (t, p) => Math.cos(p.w * t), F: (s, p) => s / (s * s + p.w * p.w), sig: () => 0 },
    { ft: 'e^(−at)·sin ωt', Fs: 'ω/((s + a)² + ω²)', f: (t, p) => Math.exp(-p.a * t) * Math.sin(p.w * t), F: (s, p) => p.w / ((s + p.a) * (s + p.a) + p.w * p.w), sig: p => -p.a },
    { ft: 'e^(−at)·cos ωt', Fs: '(s + a)/((s + a)² + ω²)', f: (t, p) => Math.exp(-p.a * t) * Math.cos(p.w * t), F: (s, p) => (s + p.a) / ((s + p.a) * (s + p.a) + p.w * p.w), sig: p => -p.a }
  ];
  const PROPS = [
    ['Linearity', 'L{a·f + b·g} = a·F(s) + b·G(s)'],
    ['Differentiation', 'L{f′} = sF(s) − f(0⁻) · L{f″} = s²F(s) − s·f(0⁻) − f′(0⁻)'],
    ['Integration', 'L{∫₀ᵗ f dτ} = F(s)/s'],
    ['Time shift', 'L{f(t − T)·u(t − T)} = e^(−sT)·F(s)'],
    ['Frequency shift', 'L{e^(−at)·f(t)} = F(s + a)'],
    ['Time scaling', 'L{f(at)} = (1/a)·F(s/a)'],
    ['Convolution', 'L{f ∗ g} = F(s)·G(s): output = G(s)·input'],
    ['Initial value theorem', 'f(0⁺) = lim s→∞ sF(s)'],
    ['Final value theorem', 'f(∞) = lim s→0 sF(s), only if all poles of sF(s) are in the open LHP']
  ];
  function simpson(f, s0, T) {
    let N = Math.min(80000, Math.max(2000, Math.ceil(T / 0.004))); if (N % 2) N++;
    const h = T / N; let sum = f(0) + f(T) * Math.exp(-s0 * T);
    for (let i = 1; i < N; i++) { const t = i * h; sum += (i % 2 ? 4 : 2) * f(t) * Math.exp(-s0 * t); }
    return (sum * h) / 3;
  }
  function tableSection(root) {
    const sel = { i: 4, a: 1, w: 2, s0: 2 };
    root.innerHTML = `
      <div class="lab">
        <div class="card"><table class="t click"><thead><tr><th>f(t),  t ≥ 0</th><th>F(s)</th></tr></thead><tbody>${PAIRS.map((p, i) => `<tr data-i="${i}"><td class="m">${esc(p.ft)}</td><td class="m">${esc(p.Fs)}</td></tr>`).join('')}</tbody></table>
          <p class="small muted" style="margin:10px 0 0">Click a row to plot f(t) and to <b>verify the entry numerically</b>.</p></div>
        <div class="card">
          <div class="controls"><div class="field" style="min-width:170px"><label>a = <span class="val a-v"></span></label><input type="range" class="ta" min="0.2" max="3" step="0.1"></div><div class="field" style="min-width:170px"><label>ω = <span class="val w-v"></span></label><input type="range" class="tw" min="0.5" max="6" step="0.1"></div><div class="field" style="min-width:170px"><label>test point s₀ = <span class="val s-v"></span></label><input type="range" class="ts" min="0.2" max="6" step="0.1"></div></div>
          <div class="plot-title tt-title"></div><div class="tplot"></div><div class="tver" style="margin-top:8px"></div>
        </div>
      </div>
      <div class="defs" style="margin-top:18px">${PROPS.map(p => `<div class="def"><h4>${p[0]}</h4><p class="mono" style="font-size:13px">${esc(p[1])}</p></div>`).join('')}</div>`;
    const ta = $('.ta', root), tw = $('.tw', root), ts = $('.ts', root);
    function draw() {
      const p = PAIRS[sel.i], par = { a: sel.a, w: sel.w };
      $$('tbody tr', root).forEach(r => r.classList.toggle('sel', +r.dataset.i === sel.i));
      ta.value = sel.a; tw.value = sel.w; ts.value = sel.s0;
      $('.a-v', root).textContent = fmt(sel.a); $('.w-v', root).textContent = fmt(sel.w); $('.s-v', root).textContent = fmt(sel.s0);
      $('.tt-title', root).textContent = 'f(t) = ' + p.ft;
      if (p.imp) {
        $('.tplot', root).innerHTML = '<p class="muted" style="padding:30px 0;text-align:center">The unit impulse is an infinitely tall, infinitely narrow spike of area 1 at t = 0 – it cannot be drawn as a normal curve.<br>Its transform is exactly 1: it excites <i>all</i> frequencies equally, which is why G(s) is also the transform of the impulse response.</p>';
        $('.tver', root).innerHTML = ''; return;
      }
      const T = 12, t = Array.from(CL.linspace(0, T, 600));
      CL.linePlot($('.tplot', root), { series: [{ x: t, y: t.map(x => p.f(x, par)), color: CL.COLORS.blue }], xlabel: 'time t (s)', height: 220, legend: false });
      const sig = p.sig(par);
      if (sel.s0 <= sig + 1e-9) { $('.tver', root).innerHTML = `<p>${badge('warn', 'outside the region of convergence')} the integral ∫f(t)e<sup>−st</sup>dt diverges for s₀ ≤ ${fmt(sig)}. Move s₀ to the right.</p>`; return; }
      const Tmax = Math.min(400, 42 / (sel.s0 - sig)), num = simpson(tt => p.f(tt, par), sel.s0, Tmax), form = p.F(sel.s0, par);
      $('.tver', root).innerHTML = `<p><b>Numerical check at s₀ = ${fmt(sel.s0)}:</b></p><dl class="kv"><dt>∫₀^∞ f(t)·e<sup>−s₀t</sup> dt</dt><dd>${fmt(num, 6)}</dd><dt>table: F(s₀) = ${esc(p.Fs)}</dt><dd>${fmt(form, 6)}</dd></dl><p>${Math.abs(num - form) < 1e-4 * (1 + Math.abs(form)) ? badge('ok', 'they agree ✓') : badge('bad', 'mismatch')}</p>`;
    }
    $('tbody', root).addEventListener('click', ev => { const r = ev.target.closest('tr'); if (r) { sel.i = +r.dataset.i; draw(); } });
    ta.addEventListener('input', () => { sel.a = +ta.value; draw(); }); tw.addEventListener('input', () => { sel.w = +tw.value; draw(); }); ts.addEventListener('input', () => { sel.s0 = +ts.value; draw(); });
    draw();
  }

  function init(root) {
    root.innerHTML = `
      <div class="section"><h2>1 · Solve a differential equation with the Laplace transform</h2>
        <p class="lead">Choose a classic problem (or type your own coefficients). The lab turns the differential equation into algebra, expands in partial fractions and inverts – every step shown – then draws the response and checks it with an independent numerical simulation.</p><div class="s1"></div></div>
      <div class="section"><h2>2 · Where is the pole? Location in the s-plane decides the response</h2>
        <p class="lead">Each pole of Y(s) contributes one natural mode to y(t). Move the pole and watch the mode change.</p><div class="s2"></div></div>
      <div class="section"><h2>3 · Laplace-transform table and properties</h2>
        <p class="lead">The entries you need for almost every problem – with a built-in numerical verification, so you can see why they are true.</p><div class="s3"></div></div>`;
    laplaceSection($('.s1', root)); splaneSection($('.s2', root)); tableSection($('.s3', root));
  }
  CL.tabs.push({ id: 'laplace', label: 'Differential eq. & Laplace', init });
  CL.__laplace = { solve, PRESETS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
