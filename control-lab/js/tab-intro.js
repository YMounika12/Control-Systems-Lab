/* Tab 1 - Introduction & definitions */
(function (g) {
  'use strict';
  const CL = g.CL, { $, $$, esc, debounce } = CL.ui, fmt = CL.fmt;

  /* ----------------------------------------------------------- anatomy */
  const PARTS = {
    ref: ['Reference input r(t)', 'The value we want the output to reach and hold: the set-point or command. It is chosen by the user, not by the system.'],
    err: ['Error detector (summing junction)', 'Subtracts the measured output b(t) from the reference: e(t) = r(t) − b(t). The error is the actuating signal. Feedback exists because of this comparison.'],
    ctrl: ['Controller', 'Looks at the error and decides how hard to act: u(t). Simple on/off logic, P, PI, PID, lead or lag compensators are all controllers.'],
    act: ['Actuator', 'Turns the controller’s low-power command into the physical effort applied to the plant: valve, motor drive, heating element, power amplifier.'],
    dist: ['Disturbance d(t)', 'An unwanted input that pushes the output away from the reference (load change, wind, noise). Reducing its effect is one of the main reasons for using feedback.'],
    plant: ['Plant / process', 'The physical system being controlled. It carries the dynamics and is described by a differential equation or a transfer function G(s).'],
    out: ['Output c(t)  (controlled variable)', 'The quantity we actually care about and want to hold at the reference value.'],
    sens: ['Sensor / feedback element', 'Measures the output and converts it into a signal that can be compared with the reference: b(t) = H·c(t). The accuracy of the loop can never be better than the accuracy of the sensor.']
  };
  const EXAMPLES = {
    heater: { name: 'Room heating', ref: 'the desired room temperature, e.g. 22 °C', err: 'set-point minus measured temperature', ctrl: 'the thermostat logic (on/off or PID)', act: 'the heater element and its relay', dist: 'an open window, cold weather outside, people entering', plant: 'the room: its thermal mass and heat losses', out: 'the actual room temperature', sens: 'a thermistor or thermometer' },
    cruise: { name: 'Car cruise control', ref: 'the speed set on the steering wheel, e.g. 90 km/h', err: 'set speed minus measured speed', ctrl: 'the engine ECU running a PI law', act: 'the electronic throttle', dist: 'a hill, head-wind, extra passengers', plant: 'the vehicle’s mass, drag and engine response', out: 'the vehicle speed', sens: 'the wheel-speed sensor / speedometer' },
    motor: { name: 'DC motor speed drive', ref: 'the commanded speed in rpm', err: 'commanded rpm minus tachometer rpm', ctrl: 'a microcontroller running a PID law', act: 'the PWM power amplifier', dist: 'a change in the mechanical load torque', plant: 'the motor: armature electrics plus rotor inertia', out: 'the shaft speed', sens: 'a tachometer or encoder' },
    tank: { name: 'Water-level control', ref: 'the desired water level', err: 'desired level minus measured level', ctrl: 'a level controller (e.g. PI)', act: 'the motorised control valve on the inlet pipe', dist: 'a sudden change in the outflow demand', plant: 'the tank: its area, which integrates the net flow', out: 'the actual water level', sens: 'a level transmitter' }
  };
  function anatomySVG() {
    const b = new CL.BD(), y = 100;
    b.txt(24, y + 5, 'r(t)', { anchor: 'end', id: 'ref' });
    b.sum('err', 100, y, { l: '+', b: '-' });
    b.blk('ctrl', 220, y, 'Controller', { w: 104 });
    b.blk('act', 350, y, 'Actuator', { w: 92 });
    b.sum('dist', 460, y, { l: '+', t: '+' });
    b.blk('plant', 585, y, 'Plant / process', { w: 124 });
    b.blk('sens', 400, y + 92, 'Sensor', { w: 92 });
    b.txt(460, y - 64, 'd(t)', { id: 'dist' });
    b.wire([[30, y], 'err.l']); b.wire(['err.r', 'ctrl.l']); b.wire(['ctrl.r', 'act.l']); b.wire(['act.r', 'dist.l']); b.wire([[460, y - 54], 'dist.t']);
    b.wire(['dist.r', 'plant.l']); b.wire(['plant.r', [738, y]]);
    b.wire([[690, y], [690, y + 92], 'sens.r']); b.wire(['sens.l', [100, y + 92], 'err.b']);
    b.txt(752, y + 5, 'c(t)', { anchor: 'start', id: 'out' });
    b.txt(150, y - 10, 'e(t)'); b.txt(285, y - 10, 'u(t)'); b.txt(220, y + 84, 'b(t)'); b.tap(690, y);
    return b.svg({ label: 'feedback control system anatomy' });
  }
  const GLOSSARY = [
    ['System', 'A combination of components acting together to perform a function. It maps an input signal to an output signal.'],
    ['Control system', 'A system that manages the behaviour of another system (the plant) so that its output follows a desired value despite disturbances.'],
    ['Plant / process', 'The physical object or process being controlled: a motor, a heater, a tank, an aircraft.'],
    ['Input and output', 'Input: the cause applied to the system (r(t) or u(t)). Output: the effect we observe and want to control (c(t) or y(t)).'],
    ['Open-loop system', 'The control action does not depend on the output: no measurement, no comparison. Simple and cheap, but it cannot correct errors or disturbances.'],
    ['Closed-loop (feedback) system', 'The output is measured and fed back to be compared with the reference, so the control action depends on the error.'],
    ['Negative / positive feedback', 'Negative: the fed-back signal is subtracted from the reference (stabilising, reduces gain). Positive: it is added (regenerative, can cause instability or latching).'],
    ['Servomechanism vs regulator', 'Servo: the output must track a changing reference (antenna pointing). Regulator: the reference is constant and the job is to reject disturbances (room temperature).'],
    ['Transfer function G(s)', 'Ratio of the Laplace transform of the output to that of the input, with all initial conditions zero. Defined only for linear time-invariant systems.'],
    ['Characteristic equation', 'The denominator of the closed-loop transfer function set to zero (1 + G(s)H(s) = 0). Its roots are the closed-loop poles and decide stability and speed.'],
    ['Poles and zeros', 'Poles: roots of the denominator of G(s), which govern the natural modes of the response. Zeros: roots of the numerator, which shape how the modes are combined.'],
    ['Order of a system', 'The highest power of s in the denominator of the transfer function (equivalently, the order of the differential equation).'],
    ['Type of a system', 'The number of poles of the open-loop transfer function at s = 0. It decides the steady-state error to step, ramp and parabolic inputs.'],
    ['Linear system', 'Obeys superposition: additivity and homogeneity, T(αu₁ + βu₂) = αT(u₁) + βT(u₂). Note that y = 2u + 1 is NOT linear.'],
    ['Time-invariant system', 'A time shift of the input only shifts the output by the same amount: if u(t) → y(t) then u(t − t₀) → y(t − t₀). Coefficients do not change with time.'],
    ['Causal system', 'The output at time t depends only on inputs up to time t (past and present), never on the future. Every physical real-time system is causal.'],
    ['Static vs dynamic system', 'Static (memoryless): the output now depends only on the input now. Dynamic: it also depends on past inputs, so it is described by differential equations.'],
    ['SISO / MIMO', 'Single-input single-output versus multiple-input multiple-output systems.'],
    ['Lumped vs distributed', 'Lumped systems are described by ordinary differential equations. Distributed ones (transmission lines, heat conduction) need partial differential equations.'],
    ['Continuous-time vs discrete-time', 'Signals defined for every instant t versus only at sampling instants kT. Analysed with the Laplace transform and the Z-transform respectively.'],
    ['Stability (BIBO)', 'A bounded input gives a bounded output. For LTI systems: all poles of the transfer function lie in the open left half of the s-plane.'],
    ['Transient and steady-state response', 'Transient: the part that dies out (natural modes). Steady state: what remains after the transient; it reflects the input and the system gain.'],
    ['Sensitivity', 'How much the overall gain changes when a plant parameter changes. For unity feedback S = 1/(1 + G): feedback divides the sensitivity by 1 + G.'],
    ['Disturbance rejection', 'The ability of the loop to keep the output at the reference when an unwanted input acts on the plant.']
  ];

  /* ------------------------------------------------------ classification lab */
  const T0 = -5, T1 = 15, DT = 0.01, N = Math.round((T1 - T0) / DT) + 1;
  const tg = new Float64Array(N);
  for (let i = 0; i < N; i++) tg[i] = Math.round((T0 + i * DT) * 1e6) / 1e6;
  const ge = (t, a) => t >= a - 1e-7, lt = (t, a) => t < a - 1e-7;
  const samp = (f, tf) => { const y = new Float64Array(N); for (let i = 0; i < N; i++) y[i] = f(tf(tg[i])); return y; };
  const pw = h => f => { const y = new Float64Array(N); for (let i = 0; i < N; i++) y[i] = h(f(tg[i]), tg[i]); return y; };
  function ode(f, o) {
    const y = new Float64Array(N); let yy = 0;
    for (let i = 0; i < N - 1; i++) {
      const tm = tg[i] + DT / 2; let u = f(tm); if (o.nl) u = u * u;
      const a = o.tv ? tm : o.a, e = Math.exp(-a * DT), k = Math.abs(a) < 1e-9 ? DT : (1 - e) / a;
      yy = yy * e + k * u; y[i + 1] = yy;
    }
    return y;
  }
  const SYSTEMS = [
    { id: 'gain', name: 'y(t) = 3·u(t)', note: 'A static amplifier: the simplest LTI system.', apply: pw(u => 3 * u) },
    { id: 'square', name: 'y(t) = u(t)²', note: 'Squaring is non-linear.', apply: pw(u => u * u) },
    { id: 'affine', name: 'y(t) = 2·u(t) + 1', note: 'Looks linear, but the constant offset breaks superposition. A classic exam trap.', apply: pw(u => 2 * u + 1) },
    { id: 'abs', name: 'y(t) = |u(t)|', note: 'The absolute value is non-linear.', apply: pw(u => Math.abs(u)) },
    { id: 'tmul', name: 'y(t) = t·u(t)', note: 'Linear, but the gain t changes with time, so it is time-varying.', apply: pw((u, t) => t * u) },
    { id: 'delay', name: 'y(t) = u(t − 1)', note: 'A pure delay: LTI and causal, with memory (it must remember 1 s of the input).', apply: f => samp(f, t => t - 1) },
    { id: 'adv', name: 'y(t) = u(t + 1)', note: 'Needs the input one second into the future: non-causal, so it cannot be built.', apply: f => samp(f, t => t + 1) },
    { id: 'scale', name: 'y(t) = u(2t)', note: 'Time scaling: linear but time-varying, and it also looks into the future for t > 0.', apply: f => samp(f, t => 2 * t) },
    { id: 'int', name: 'y(t) = ∫ u(τ) dτ', note: 'The integrator: LTI, causal, dynamic. Its transfer function is 1/s.', apply: f => { const y = new Float64Array(N); let a = f(tg[0]); for (let i = 0; i < N - 1; i++) { const b = f(tg[i + 1]); y[i + 1] = y[i] + (DT * (a + b)) / 2; a = b; } return y; } },
    { id: 'lag', name: "y′(t) + 2y(t) = u(t)", note: 'A first-order lag: LTI, causal, dynamic. G(s) = 1/(s + 2).', apply: f => ode(f, { a: 2 }) },
    { id: 'tvlag', name: "y′(t) + t·y(t) = u(t)", note: 'A differential equation whose coefficient depends on t: linear but time-varying, so no transfer function.', apply: f => ode(f, { tv: true }) },
    { id: 'nllag', name: "y′(t) + y(t) = u(t)²", note: 'Dynamic but non-linear because of u².', apply: f => ode(f, { a: 1, nl: true }) }
  ];
  const INPUTS = [
    { id: 'sin', label: 'sin(2t)·u(t)', f: t => (ge(t, 0) ? Math.sin(2 * t) : 0) },
    { id: 'pulse', label: 'pulse, 2 ≤ t < 4', f: t => (ge(t, 2) && lt(t, 4) ? 1 : 0) },
    { id: 'step', label: 'unit step at t = 1', f: t => (ge(t, 1) ? 1 : 0) },
    { id: 'ramp', label: '0.5·t·u(t)', f: t => (ge(t, 0) ? 0.5 * t : 0) },
    { id: 'exp', label: 'e^(−0.4t)·u(t)', f: t => (ge(t, 0) ? Math.exp(-0.4 * t) : 0) },
    { id: 'cos', label: 'cos(3t)·u(t)', f: t => (ge(t, 0) ? Math.cos(3 * t) : 0) }
  ];
  const maxd = (a, b, i0 = 0, i1 = N) => { let m = 0; for (let i = i0; i < i1; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
  const idxOf = t => Math.max(0, Math.min(N, Math.round((t - T0) / DT)));

  function runTests(sys, f1, f2, al, be, t0) {
    const tau = 5;
    const y1 = sys.apply(f1), y2 = sys.apply(f2);
    const hom = { lhs: sys.apply(t => al * f1(t)), rhs: y1.map(v => al * v) };
    const add = { lhs: sys.apply(t => f1(t) + f2(t)), rhs: y1.map((v, i) => v + y2[i]) };
    const comb = { lhs: sys.apply(t => al * f1(t) + be * f2(t)), rhs: y1.map((v, i) => al * v + be * y2[i]) };
    const k = Math.round(t0 / DT), expd = new Float64Array(N);
    for (let i = 0; i < N; i++) expd[i] = i - k >= 0 ? y1[i - k] : 0;
    const shift = { lhs: sys.apply(t => f1(t - t0)), rhs: expd };
    const caus = { lhs: y1, rhs: sys.apply(t => f1(t) + (ge(t, tau + 0.005) ? 1 : 0)) };
    const mem = { lhs: y1, rhs: sys.apply(t => f1(t) + (ge(t, tau) && lt(t, tau + 0.3) ? 1 : 0)) };
    const scale = 1 + Math.max.apply(null, Array.from(y1).map(Math.abs));
    const tol = 1e-6 * scale;
    const res = {
      hom: Object.assign(hom, { err: maxd(hom.lhs, hom.rhs) }), add: Object.assign(add, { err: maxd(add.lhs, add.rhs) }),
      comb: Object.assign(comb, { err: maxd(comb.lhs, comb.rhs) }), shift: Object.assign(shift, { err: maxd(shift.lhs, shift.rhs) }),
      caus: Object.assign(caus, { err: maxd(caus.lhs, caus.rhs, 0, idxOf(tau - 0.05)) }),
      mem: Object.assign(mem, { err: Math.max(maxd(mem.lhs, mem.rhs, 0, idxOf(tau - 0.02)), maxd(mem.lhs, mem.rhs, idxOf(tau + 0.32), N)) })
    };
    for (const kx in res) res[kx].pass = res[kx].err <= tol;
    res.tol = tol; res.tau = tau; res.t0 = t0;
    res.linear = res.hom.pass && res.add.pass && res.comb.pass;
    res.ti = res.shift.pass; res.causal = res.caus.pass; res.dynamic = !res.mem.pass;
    return res;
  }

  function init(root) {
    root.innerHTML = `
    <div class="section">
      <h2>1 · Anatomy of a feedback control system</h2>
      <p class="lead">Every closed-loop system is built from the same few parts. Pick a real system, then click any part of the diagram to see what it is and what it is in your chosen example.</p>
      <div class="controls"><div class="field"><label>Example system</label><select class="ex-sel">${Object.keys(EXAMPLES).map(k => `<option value="${k}">${EXAMPLES[k].name}</option>`).join('')}</select></div></div>
      <div class="lab">
        <div class="card"><div class="bd-wrap anat">${anatomySVG()}</div><p class="hint" style="margin:8px 0 0">Click any block, the summing junction or a signal label.</p></div>
        <div class="card solution anat-info"></div>
      </div>
    </div>

    <div class="section">
      <h2>2 · Classify a system with four numerical tests</h2>
      <p class="lead">Linear? Time-invariant? Causal? Static or dynamic? Pick a system and two test inputs: the lab actually applies the tests (superposition, time shift, future-input and memory tests) and shows where they pass or fail. Only <b>linear time-invariant (LTI)</b> systems have a transfer function.</p>
      <div class="controls">
        <div class="field grow"><label>System</label><select class="sys-sel">${SYSTEMS.map((s, i) => `<option value="${i}">${s.name}</option>`).join('')}</select></div>
        <div class="field"><label>Test input u₁(t)</label><select class="u1-sel">${INPUTS.map((s, i) => `<option value="${i}">${s.label}</option>`).join('')}</select></div>
        <div class="field"><label>Test input u₂(t)</label><select class="u2-sel">${INPUTS.map((s, i) => `<option value="${i}" ${i === 1 ? 'selected' : ''}>${s.label}</option>`).join('')}</select></div>
      </div>
      <div class="controls">
        <div class="field" style="min-width:200px"><label>α (scales u₁) = <span class="val al-v">2</span></label><input type="range" class="al" min="-3" max="3" step="0.5" value="2"></div>
        <div class="field" style="min-width:200px"><label>β (scales u₂) = <span class="val be-v">−1.5</span></label><input type="range" class="be" min="-3" max="3" step="0.5" value="-1.5"></div>
        <div class="field" style="min-width:200px"><label>time shift t₀ = <span class="val t0-v">2</span> s</label><input type="range" class="t0" min="0.5" max="4" step="0.5" value="2"></div>
      </div>
      <div class="lab">
        <div>
          <div class="card"><div class="seg view-seg"></div><div class="plot-title view-title" style="margin-top:12px"></div><div class="cls-plot"></div><p class="small muted view-note" style="margin:8px 0 0"></p></div>
        </div>
        <div class="card solution cls-sol"></div>
      </div>
    </div>

    <div class="section">
      <h2>3 · Glossary of the terms you must know</h2>
      <p class="lead">Short, exam-ready definitions. Type to filter.</p>
      <div class="controls"><div class="field grow"><label>Search terms</label><input type="text" class="gl-q" placeholder="e.g. causal, feedback, poles"></div></div>
      <div class="defs gl"></div>
    </div>`;

    /* ----- anatomy ----- */
    const info = $('.anat-info', root), exSel = $('.ex-sel', root), anat = $('.anat', root);
    let cur = 'err';
    function showPart() {
      const [name, def] = PARTS[cur], ex = EXAMPLES[exSel.value];
      const key = cur === 'ref' ? 'ref' : cur;
      $$('.bd-el', anat).forEach(e => e.classList.toggle('sel', e.dataset.id === cur));
      info.innerHTML = `<h3 class="verdict" style="color:var(--accent2)">${name}</h3><p>${def}</p><div class="example-card"><b>In the ${ex.name.toLowerCase()} example:</b> ${ex[key]}.</div>
        <div class="step"><h4>Signal flow around the loop</h4><div class="eq" style="line-height:1.9">r(t) → [ − ] → e(t) → Controller → u(t) → Actuator → (+ d(t)) → Plant → c(t)<br>b(t) = Sensor(c(t)) is fed back to the [ − ] junction</div>
        <p class="small muted">Take away the sensor and the comparison and the same chain is an <b>open-loop</b> system.</p></div>`;
    }
    anat.addEventListener('click', ev => { const el = ev.target.closest('[data-id]'); if (el && PARTS[el.dataset.id]) { cur = el.dataset.id; showPart(); } });
    exSel.addEventListener('change', showPart);
    showPart();

    /* ----- classification ----- */
    let view = 'hom';
    const VIEWS = [['hom', 'Homogeneity'], ['add', 'Additivity'], ['shift', 'Time shift'], ['caus', 'Causality'], ['mem', 'Memory']];
    $('.view-seg', root).innerHTML = VIEWS.map(v => `<button data-v="${v[0]}">${v[1]}</button>`).join('');
    const sysSel = $('.sys-sel', root), u1s = $('.u1-sel', root), u2s = $('.u2-sel', root), al = $('.al', root), be = $('.be', root), t0 = $('.t0', root);
    function update() {
      $('.al-v', root).textContent = al.value; $('.be-v', root).textContent = fmt(+be.value); $('.t0-v', root).textContent = t0.value;
      const sys = SYSTEMS[+sysSel.value], f1 = INPUTS[+u1s.value].f, f2 = INPUTS[+u2s.value].f, a = +al.value, b = +be.value, s = +t0.value;
      const r = runTests(sys, f1, f2, a, b, s);
      $$('.view-seg button', root).forEach(x => x.classList.toggle('on', x.dataset.v === view));
      const info = {
        hom: ['Homogeneity: is T(α·u₁) equal to α·T(u₁)?', 'Blue: the response to the scaled input. Orange (dashed): the scaled response. For a linear system the curves lie on top of each other.', a],
        add: ['Additivity: is T(u₁ + u₂) equal to T(u₁) + T(u₂)?', 'Blue: response to the summed input. Orange (dashed): sum of the two separate responses.', 1],
        shift: ['Time shift: does delaying the input by t₀ just delay the output by t₀?', 'Blue: response to u₁(t − t₀). Orange (dashed): the original response y₁(t) moved right by t₀. For a time-invariant system they coincide.', 1],
        caus: ['Causality: does a change in the FUTURE input (after t = 5 s) alter the output BEFORE t = 5 s?', 'The input is increased by 1 for t > 5 s (dotted line). A causal system cannot react earlier; the two curves must agree for t < 5.', 1],
        mem: ['Memory: does a short input pulse at t = 5 s affect the output outside the pulse?', 'A 0.3 s pulse is added at t = 5 s. A static (memoryless) system changes only while the pulse is on; a dynamic system keeps responding afterwards (or earlier, if non-causal).', 1]
      }[view];
      $('.view-title', root).textContent = info[0];
      $('.view-note', root).textContent = info[1];
      const R = r[view];
      const keep = i => (i % 2 === 0);
      const tt = Array.from(tg).filter((_, i) => keep(i)), pick = arr => Array.from(arr).filter((_, i) => keep(i));
      const series = [
        { x: tt, y: pick(INPUTS[+u1s.value].f ? Array.from(tg, t => f1(t)) : []), color: '#5b6b85', label: 'input u₁(t)', w: 1.2 },
        { x: tt, y: pick(R.lhs), color: CL.COLORS.blue, label: view === 'caus' || view === 'mem' ? 'y₁ (original input)' : 'tested response', w: 2.8 },
        { x: tt, y: pick(R.rhs), color: CL.COLORS.orange, label: view === 'caus' || view === 'mem' ? 'y with modified input' : 'expected if the property holds', dash: '6 4', w: 2.4 }
      ];
      const vl = view === 'caus' ? [{ x: 5, label: 'τ = 5', color: '#ff5d73' }] : view === 'mem' ? [{ x: 5, color: '#ff5d73' }, { x: 5.3, color: '#ff5d73' }] : [];
      CL.linePlot($('.cls-plot', root), { series, xlim: [-1, 12], vlines: vl, xlabel: 'time t (s)', height: 280, robust: false });
      const mark = ok => (ok ? '✓' : '✗');
      const row = (lab, o, why) => `<p>${mark(o.pass)} <b>${lab}</b> – max error <span class="mono">${o.err < 1e-9 ? '≈ 0' : fmt(o.err, 3)}</span><br><span class="muted small">${why}</span></p>`;
      const chips = [
        r.linear ? '<span class="badge ok">linear</span>' : '<span class="badge bad">non-linear</span>',
        r.ti ? '<span class="badge ok">time-invariant</span>' : '<span class="badge bad">time-varying</span>',
        r.causal ? '<span class="badge ok">causal</span>' : '<span class="badge bad">non-causal</span>',
        r.dynamic ? '<span class="badge info">dynamic (has memory)</span>' : '<span class="badge info">static (memoryless)</span>'
      ].join('');
      const lti = r.linear && r.ti;
      $('.cls-sol', root).innerHTML = `
        <h3 class="verdict ${lti && r.causal ? 'ok' : 'warn'}">${lti ? (r.causal ? 'LTI and causal ✔' : 'LTI but not causal') : 'Not LTI'}</h3>
        <p class="hint">${sys.note}</p>
        <div class="verdict-row">${chips}</div>
        <div class="step"><h4>Test 1 · Linearity (superposition)</h4>
          ${row('Homogeneity  T(αu₁) = αT(u₁)', r.hom, 'α = ' + a)}
          ${row('Additivity  T(u₁+u₂) = T(u₁)+T(u₂)', r.add, 'u₁ + u₂')}
          ${row('Combined  T(αu₁+βu₂) = αT(u₁)+βT(u₂)', r.comb, 'α = ' + a + ', β = ' + b)}
          <p class="small muted">A pass is evidence, not proof (try other α, β and inputs); a fail is a proof of non-linearity.</p></div>
        <div class="step"><h4>Test 2 · Time invariance</h4>${row('T[u(t − t₀)] = y(t − t₀)', r.shift, 't₀ = ' + s + ' s')}</div>
        <div class="step"><h4>Test 3 · Causality</h4>${row('output before τ unaffected by input after τ', r.caus, 'τ = 5 s')}</div>
        <div class="step"><h4>Test 4 · Memory</h4>${row('output outside a short pulse unaffected', r.mem, r.dynamic ? 'the output changed outside the pulse ⇒ dynamic' : 'no change outside the pulse ⇒ static')}</div>
        <div class="step"><h4>So what?</h4><p>${lti ? 'Because the system is <b>linear and time-invariant</b>, it can be described by a constant-coefficient differential equation and by a <b>transfer function G(s)</b> – the tool used in the rest of this lab.' : 'Without <b>both</b> linearity and time invariance there is no transfer function. Such systems must be analysed in the time domain (or linearised around an operating point).'}</p></div>`;
    }
    const deb = debounce(update, 60);
    [sysSel, u1s, u2s].forEach(e => e.addEventListener('change', update));
    [al, be, t0].forEach(e => e.addEventListener('input', deb));
    $('.view-seg', root).addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { view = b.dataset.v; update(); } });
    update();

    /* ----- glossary ----- */
    const gl = $('.gl', root);
    gl.innerHTML = GLOSSARY.map(([t, d]) => `<div class="def" data-s="${esc((t + ' ' + d).toLowerCase())}"><h4>${t}</h4><p>${d}</p></div>`).join('');
    $('.gl-q', root).addEventListener('input', ev => {
      const q = ev.target.value.trim().toLowerCase();
      $$('.def', gl).forEach(d => d.classList.toggle('hidden', q && !d.dataset.s.includes(q)));
    });
  }

  CL.tabs.push({ id: 'intro', label: 'Introduction', init });
  CL.__intro = { SYSTEMS, INPUTS, runTests };
})(typeof globalThis !== 'undefined' ? globalThis : this);
