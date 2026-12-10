/* Tab 3 - Open-loop vs closed-loop systems */
(function (g) {
  'use strict';
  const CL = g.CL, { $, $$, esc, debounce, badge } = CL.ui, { fmt, frac, sym, R, P } = CL;

  const PLANTS = [
    ['heater', 'Heater / room (1st order)  2/(5s+1)', '2/(5s+1)'],
    ['motor', 'Motor speed (2nd order)  4/(s²+3s+2)', '4/(s^2+3s+2)'],
    ['third', '3rd order  6/((s+1)(s+2)(s+3))', '6/((s+1)(s+2)(s+3))'],
    ['unst', 'Unstable plant  1/(s−1)', '1/(s-1)'],
    ['custom', 'Custom plant…', '']
  ];
  const QUIZ = [
    ['A bread toaster that heats for a fixed time set by a dial', 'open', 'The timer does not measure how brown the bread is. The same time gives different results for thick, thin or already-warm bread.'],
    ['A room air-conditioner with a thermostat', 'closed', 'The thermostat measures the room temperature and switches the compressor to reduce the error.'],
    ['A traffic light that runs on a fixed timer', 'open', 'It does not measure the traffic. Output (queue length) has no influence on the control action.'],
    ['Cruise control in a car', 'closed', 'The measured speed is compared with the set speed and the throttle is corrected continuously.'],
    ['A washing machine running a fixed program of wash, rinse and spin', 'open', 'Cleanliness is never measured, the program just runs for a fixed time.'],
    ['Human body-temperature regulation (sweating and shivering)', 'closed', 'Temperature sensors feed back to the brain, which acts to reduce the temperature error.'],
    ['A water tank filled through a float-operated shut-off valve', 'closed', 'The float measures the level and closes the valve when the level reaches the set height.'],
    ['An electric hand-dryer that blows for 30 s after a button press', 'open', 'Fixed duration regardless of whether your hands are already dry.']
  ];

  function logK(v) { return Math.pow(10, -1 + (3 * v) / 100); }
  function init(root) {
    root.innerHTML = `
    <div class="section">
      <h2>1 · Why feedback? Open loop vs closed loop, side by side</h2>
      <p class="lead">The <b>open-loop</b> controller is perfectly calibrated for the nominal plant (it multiplies the reference by 1/G(0)). The <b>closed-loop</b> controller measures the output and corrects the error. Now let the real plant drift away from the model and hit it with a disturbance – which one copes?</p>
      <div class="controls">
        <div class="field grow"><label>Plant G(s)</label><select class="pl-sel">${PLANTS.map(p => `<option value="${p[0]}">${p[1]}</option>`).join('')}</select></div>
        <div class="field grow"><label>G(s) – editable</label><input type="text" class="pl-txt" spellcheck="false"></div>
        <div class="field"><span class="lbl">Closed-loop controller</span><div class="seg ctl-seg"><button data-c="P" class="on">P: K</button><button data-c="PI">PI: K(1 + 1/Tᵢs)</button></div></div>
      </div>
      <div class="controls">
        <div class="field" style="min-width:230px"><label>controller gain K = <span class="val k-v"></span></label><input type="range" class="k" min="0" max="100" step="0.5" value="56.6"></div>
        <div class="field ti-f" style="min-width:200px"><label>integral time Tᵢ = <span class="val ti-v"></span> s</label><input type="range" class="ti" min="0.2" max="20" step="0.1" value="3"></div>
        <div class="field" style="min-width:230px"><label>plant-gain drift δ = <span class="val dr-v"></span> %</label><input type="range" class="dr" min="-60" max="100" step="5" value="30"></div>
        <div class="field" style="min-width:230px"><label>disturbance d = <span class="val d-v"></span> (step on the plant input)</label><input type="range" class="d" min="-1" max="1" step="0.05" value="0.3"></div>
      </div>
      <div class="err pl-err"></div>
      <div class="lab">
        <div>
          <div class="card"><div class="plot-title">Reference tracking: unit step at t = 0. Dashed = nominal plant, solid = plant with the gain drift</div><div class="plot-a"></div></div>
          <div class="card"><div class="plot-title">Reference step at t = 0, then a disturbance step hits the plant input (dotted line)</div><div class="plot-b"></div></div>
        </div>
        <div class="card solution sol"></div>
      </div>
    </div>
    <div class="section">
      <h2>2 · Open loop or closed loop? Test yourself</h2>
      <p class="lead">Rule: if the output is measured and fed back to influence the control action, it is closed-loop; otherwise it is open-loop.</p>
      <div class="qz"></div><p class="score qz-score"></p>
    </div>`;

    const st = { ctl: 'P' };
    const plSel = $('.pl-sel', root), plTxt = $('.pl-txt', root), K = $('.k', root), Ti = $('.ti', root), DR = $('.dr', root), D = $('.d', root);
    plTxt.value = PLANTS[0][2];

    function update() {
      const errEl = $('.pl-err', root); errEl.textContent = '';
      const k = logK(+K.value), ti = +Ti.value, drift = +DR.value / 100, dist = +D.value;
      $('.k-v', root).textContent = fmt(k, 3); $('.ti-v', root).textContent = fmt(ti, 3); $('.dr-v', root).textContent = (drift >= 0 ? '+' : '') + fmt(drift * 100, 3); $('.d-v', root).textContent = fmt(dist, 2);
      $('.ti-f', root).style.display = st.ctl === 'PI' ? '' : 'none';
      let G0;
      try { G0 = CL.parse(plTxt.value); if (G0.n.length > G0.d.length) throw new Error('G(s) must be proper (not more zeros than poles).'); if (R.isZero(G0)) throw new Error('G(s) is zero.'); } catch (e) { errEl.textContent = 'Plant: ' + e.message; return; }
      const Cc = st.ctl === 'P' ? R.num(k) : R.make([k, k * ti], [0, ti]);
      const g0 = R.dc(G0), calibrated = isFinite(g0) && Math.abs(g0) > 1e-9, Kcal = calibrated ? 1 / g0 : 1;
      const Gd = R.mul(G0, R.num(1 + drift)), one = R.num(1);
      let M;
      try {
        const Lnom = R.mul(Cc, G0), Ld = R.mul(Cc, Gd);
        M = {
          olN: R.mul(R.num(Kcal), G0), olD: R.mul(R.num(Kcal), Gd),
          clN: R.div(Lnom, R.add(one, Lnom)), clD: R.div(Ld, R.add(one, Ld)),
          tdOL: G0, tdCL: R.div(G0, R.add(one, Lnom)), L: Lnom, S: R.inv(R.add(one, Lnom))
        };
      } catch (e) { errEl.textContent = 'Loop is degenerate for these values (1 + CG = 0).'; return; }
      const pOL = CL.polesOf(M.olN), pCL = CL.polesOf(M.clN), pCLd = CL.polesOf(M.clD);
      const stOL = CL.stability(pOL), stCL = CL.stability(pCL), stCLd = CL.stability(pCLd);
      const tEnd = CL.timeSpan([pOL, pCL, pCLd], { floor: 3, maxT: 100 });
      const t = CL.linspace(0, tEnd, 600), step = () => 1, td = tEnd / 2;
      const sim = (T, uf) => Array.from(CL.simulate(T.n, T.d, uf, t));
      const ta = Array.from(t);
      const yOLn = sim(M.olN, step), yOLd = sim(M.olD, step), yCLn = sim(M.clN, step), yCLd = sim(M.clD, step);
      const C = CL.COLORS;
      CL.linePlot($('.plot-a', root), {
        series: [
          { x: ta, y: yOLn, color: C.orange, dash: '6 4', label: 'open loop, nominal' }, { x: ta, y: yOLd, color: C.orange, label: 'open loop, drifted plant' },
          { x: ta, y: yCLn, color: C.green, dash: '6 4', label: 'closed loop, nominal' }, { x: ta, y: yCLd, color: C.green, label: 'closed loop, drifted plant' }
        ], hlines: [{ y: 1, color: '#7e92b3', dash: '2 4' }], xlabel: 'time t (s)', height: 280
      });
      const dstep = tt => (tt >= td ? dist : 0);
      const dOL = sim(M.tdOL, dstep), dCL = sim(M.tdCL, dstep);
      const yB_CL = yCLn.map((v, i) => v + dCL[i]);
      CL.linePlot($('.plot-b', root), {
        series: [{ x: ta, y: yOLn.map((v, i) => v + dOL[i]), color: C.orange, label: 'open loop' }, { x: ta, y: yB_CL, color: C.green, label: 'closed loop' }],
        hlines: [{ y: 1, color: '#7e92b3', dash: '2 4' }], vlines: [{ x: td, color: '#ff5d73', label: 'disturbance' }], xlabel: 'time t (s)', height: 280
      });

      /* critical gain scan */
      const stableAt = kk => {
        const C2 = st.ctl === 'P' ? R.num(kk) : R.make([kk, kk * ti], [0, ti]), L = R.mul(C2, G0);
        return CL.stability(CL.clusterRoots(P.roots(P.add(L.n, L.d)))) === 'stable';
      };
      let kc = null, kcTxt = '';
      try {
        const ks = []; for (let i = 0; i <= 120; i++) ks.push(Math.pow(10, -2 + (5 * i) / 120));
        const s0 = stableAt(ks[0]);
        let flip = -1; for (let i = 1; i < ks.length; i++) if (stableAt(ks[i]) !== s0) { flip = i; break; }
        if (flip > 0) {
          let lo = ks[flip - 1], hi = ks[flip];
          for (let it = 0; it < 40; it++) { const mid = Math.sqrt(lo * hi); if (stableAt(mid) === s0) lo = mid; else hi = mid; }
          kc = Math.sqrt(lo * hi);
          kcTxt = s0 ? `The closed loop is stable only for <b>K &lt; ${fmt(kc, 3)}</b>: too much gain destabilises it.` : `The closed loop is stable only for <b>K &gt; ${fmt(kc, 3)}</b>: feedback with enough gain <i>stabilises</i> this plant.`;
        } else kcTxt = s0 ? 'The closed loop is stable for every K from 0.01 to 1000.' : 'The closed loop is unstable for every K from 0.01 to 1000.';
      } catch (e) { kcTxt = ''; }

      /* numbers */
      const ssOK = T => CL.stability(CL.polesOf(T)) === 'stable';
      const dcv = T => R.dc(T);
      const pct = x => (isFinite(x) ? fmt(x * 100, 3) + ' %' : '—');
      const olNs = ssOK(M.olN) ? dcv(M.olN) : NaN, olDs = ssOK(M.olD) ? dcv(M.olD) : NaN, clNs = ssOK(M.clN) ? dcv(M.clN) : NaN, clDs = ssOK(M.clD) ? dcv(M.clD) : NaN;
      const chOL = isFinite(olNs) && isFinite(olDs) ? (olDs - olNs) / olNs : NaN, chCL = isFinite(clNs) && isFinite(clDs) && Math.abs(clNs) > 1e-9 ? (clDs - clNs) / clNs : NaN;
      const dOLs = ssOK(M.tdOL) ? dcv(M.tdOL) * dist : NaN, dCLs = ssOK(M.tdCL) && stCL === 'stable' ? dcv(M.tdCL) * dist : NaN;
      let v;
      if (stCL !== 'stable') v = { cls: 'bad', t: 'Closed loop is unstable at this gain' };
      else if (stOL !== 'stable') v = { cls: 'ok', t: 'Feedback has stabilised an unstable plant' };
      else if (Math.abs(drift) < 1e-9) v = { cls: 'ok', t: 'Drag the plant-gain drift to stress both schemes' };
      else v = { cls: 'ok', t: `Feedback cut the effect of a ${drift > 0 ? '+' : ''}${fmt(drift * 100, 3)} % plant change from ${pct(Math.abs(chOL))} to ${pct(Math.abs(chCL))}` };
      const row = (n, T, ss) => `<tr><td>${n}</td><td class="m">${isFinite(ss) ? fmt(ss, 4) : '—'}</td><td class="m">${isFinite(ss) ? pct(ss - 1) : (CL.stability(CL.polesOf(T)) === 'stable' ? '—' : 'diverges')}</td></tr>`;
      const PI = st.ctl === 'PI';
      let h = `<h3 class="verdict ${v.cls}">${v.t}</h3><p class="hint">${kcTxt}</p>
      <div class="step"><h4>Step 1 · Open loop</h4>
        <div class="eq">C(s)/R(s) = K<sub>cal</sub>·G(s)${calibrated ? ', &nbsp;K<sub>cal</sub> = 1/G(0) = ' + fmt(Kcal) : ''}</div>
        <p class="small muted">${calibrated ? 'The controller knows the plant only through this one number. If the real gain differs, the output is simply off by the same percentage – nothing corrects it.' : 'G(0) is not finite or is zero, so no calibration gain is possible (K<sub>cal</sub> = 1). Open loop cannot hold a set-point for this plant.'}</p></div>
      <div class="step"><h4>Step 2 · Closed loop (unity feedback)</h4>
        <div class="eq">C(s)/R(s) = ${frac('C(s)G(s)', '1 + C(s)G(s)')}  with  C(s) = ${PI ? 'K(1 + 1/T<sub>i</sub>s)' : 'K'}</div>
        <div class="eq">= ${CL.tfHTML(M.clN)}</div>
        <p class="small">poles: <span class="mono">${CL.ui.polesText(pCL)}</span> &nbsp;${badge(stCL === 'stable' ? 'ok' : stCL === 'marginal' ? 'warn' : 'bad', stCL)}</p></div>
      <div class="step"><h4>Step 3 · Sensitivity to the plant</h4>
        <div class="eq">S(s) = ${frac('1', '1 + C(s)G(s)')}  ⇒  ΔT/T ≈ S·ΔG/G</div>
        <p class="small">At low frequency S(0) = <b>${fmt(isFinite(R.dc(M.S)) ? R.dc(M.S) : 0, 3)}</b>: ${PI ? 'integral action makes S(0) = 0 – a gain error in the plant has no effect on the steady-state output at all.' : 'a drift is cut by a factor 1 + K·G(0) = ' + fmt(1 / (R.dc(M.S) || 1), 3) + '. Raise K and S shrinks.'}</p></div>
      <div class="step"><h4>Step 4 · Steady-state result for the reference step</h4>
        <table class="t"><thead><tr><th>case</th><th>final value</th><th>error vs 1</th></tr></thead><tbody>${row('Open loop, nominal', M.olN, olNs)}${row('Open loop, drifted', M.olD, olDs)}${row('Closed loop, nominal', M.clN, clNs)}${row('Closed loop, drifted', M.clD, clDs)}</tbody></table>
        ${PI ? '' : '<p class="small muted">With proportional control and a type-0 plant a small steady-state error always remains. Choose <b>PI</b> to remove it.</p>'}</div>
      <div class="step"><h4>Step 5 · Disturbance on the plant input</h4>
        <div class="eq">open loop: ${frac('C', 'D')} = G(s) &nbsp;&nbsp; closed loop: ${frac('C', 'D')} = ${frac('G(s)', '1 + C(s)G(s)')}</div>
        <p class="small">Steady-state shift of the output: open loop <b>${isFinite(dOLs) ? fmt(dOLs, 3) : '—'}</b>, closed loop <b>${isFinite(dCLs) ? fmt(dCLs, 3) : '—'}</b>${isFinite(dOLs) && isFinite(dCLs) && Math.abs(dCLs) > 1e-9 ? ' → ' + fmt(Math.abs(dOLs / dCLs), 3) + '× smaller' : isFinite(dCLs) && Math.abs(dCLs) <= 1e-9 ? ' → completely rejected' : ''}.</p></div>
      <div class="step"><h4>Step 6 · Speed</h4><p class="small">Slowest stable open-loop pole: <span class="mono">${(() => { const a = pOL.filter(c => c.p.re < 0).map(c => -c.p.re); return a.length ? fmt(Math.min.apply(null, a), 3) : '—'; })()}</span> · closed-loop: <span class="mono">${(() => { const a = pCL.filter(c => c.p.re < 0).map(c => -c.p.re); return a.length ? fmt(Math.min.apply(null, a), 3) : '—'; })()}</span> (larger = faster). Raising K usually speeds the loop up, until it starts to oscillate or goes unstable.</p></div>`;
      $('.sol', root).innerHTML = h;
    }
    const deb = debounce(update, 70);
    [K, Ti, DR, D].forEach(e => e.addEventListener('input', deb));
    plTxt.addEventListener('input', () => { const m = PLANTS.find(p => p[2] === plTxt.value); plSel.value = m ? m[0] : 'custom'; deb(); });
    plSel.addEventListener('change', () => { const p = PLANTS.find(x => x[0] === plSel.value); if (p[2]) plTxt.value = p[2]; else plTxt.focus(); update(); });
    $('.ctl-seg', root).addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; st.ctl = b.dataset.c; $$('.ctl-seg button', root).forEach(x => x.classList.toggle('on', x === b)); update(); });
    update();

    /* ----- quiz ----- */
    let right = 0, done = 0;
    const qz = $('.qz', root);
    qz.innerHTML = QUIZ.map((q, i) => `<div class="quiz-q" data-i="${i}"><h4>${i + 1}. ${q[0]}</h4><div class="seg"><button class="opt-b" data-a="open">Open loop</button><button class="opt-b" data-a="closed">Closed loop</button></div><div class="why" hidden></div></div>`).join('');
    qz.addEventListener('click', ev => {
      const b = ev.target.closest('.opt-b'); if (!b) return;
      const box = b.closest('.quiz-q'), q = QUIZ[+box.dataset.i];
      if (box.dataset.done) return; box.dataset.done = 1; done++;
      const ok = b.dataset.a === q[1]; if (ok) right++;
      b.classList.add('on'); b.style.background = ok ? 'var(--good)' : 'var(--bad)'; b.style.borderColor = 'transparent'; b.style.color = '#04140c';
      const why = $('.why', box); why.hidden = false; why.innerHTML = (ok ? '✓ Correct. ' : '✗ It is <b>' + q[1] + '-loop</b>. ') + q[2];
      $('.qz-score', root).innerHTML = `Score: <b>${right}</b> / ${done} answered (${QUIZ.length} questions)`;
    });
  }
  CL.tabs.push({ id: 'loops', label: 'Open vs closed loop', init });
})(typeof globalThis !== 'undefined' ? globalThis : this);
