/* Control Systems Lab - math core
   complex numbers, polynomials, rational functions, expression parser,
   root finding, partial fractions, time simulation. No dependencies. */
(function (g) {
  'use strict';
  const CL = (g.CL = g.CL || {});

  /* ---------------------------------------------------------- complex */
  const C = {
    add: (a, b) => ({ re: a.re + b.re, im: a.im + b.im }),
    sub: (a, b) => ({ re: a.re - b.re, im: a.im - b.im }),
    mul: (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }),
    div: (a, b) => {
      const d = b.re * b.re + b.im * b.im;
      return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
    },
    abs: a => Math.hypot(a.re, a.im),
    arg: a => Math.atan2(a.im, a.re),
    conj: a => ({ re: a.re, im: -a.im }),
    scale: (a, k) => ({ re: a.re * k, im: a.im * k }),
    of: (re, im = 0) => ({ re, im })
  };

  /* ------------------------------------------------------- formatting */
  const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  function fmt(x, d = 4) {
    if (x === null || x === undefined || Number.isNaN(x)) return 'NaN';
    if (!isFinite(x)) return x > 0 ? '∞' : '-∞';
    if (Math.abs(x) < 1e-10) return '0';
    const a = Math.abs(x);
    if (a >= 1e6 || a < 1e-3) {
      const parts = x.toExponential(d - 1).split('e');
      const m = parts[1] === undefined ? parts[0] : parts[0];
      const mm = m.includes('.') ? m.replace(/0+$/, '').replace(/\.$/, '') : m;
      return mm + '×10' + String(parseInt(parts[1], 10)).replace(/./g, c => SUP[c]);
    }
    return String(parseFloat(x.toPrecision(d)));
  }
  function cfmt(z, d = 4) {
    if (Math.abs(z.im) < 1e-9 * (1 + Math.abs(z.re))) return fmt(z.re, d);
    const re = Math.abs(z.re) < 1e-9 ? '' : fmt(z.re, d);
    const imv = Math.abs(Math.abs(z.im) - 1) < 1e-9 ? '' : fmt(Math.abs(z.im), d);
    const im = imv + 'j';
    if (!re) return (z.im < 0 ? '-' : '') + im;
    return re + (z.im < 0 ? ' - ' : ' + ') + im;
  }

  /* ------------------------------------------------------ polynomials
     arrays of real coefficients, ASCENDING powers: [c0, c1, c2 ...]    */
  const maxAbs = p => p.reduce((m, c) => Math.max(m, Math.abs(c)), 0);
  const P = {
    trim(p) {
      const m = maxAbs(p);
      if (m === 0) return [0];
      let n = p.length;
      while (n > 1 && Math.abs(p[n - 1]) <= 1e-13 * m) n--;
      return p.slice(0, n);
    },
    isZero: p => p.length === 1 && p[0] === 0,
    add(a, b) {
      const n = Math.max(a.length, b.length), r = [];
      for (let i = 0; i < n; i++) r.push((a[i] || 0) + (b[i] || 0));
      const sc = Math.max(maxAbs(a), maxAbs(b));
      return P.trim(r.map(c => (Math.abs(c) <= 1e-12 * sc ? 0 : c)));
    },
    sub: (a, b) => P.add(a, b.map(c => -c)),
    mul(a, b) {
      const r = new Array(a.length + b.length - 1).fill(0);
      for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) r[i + j] += a[i] * b[j];
      return P.trim(r);
    },
    scale: (a, k) => P.trim(a.map(c => c * k)),
    deg: p => P.trim(p).length - 1,
    pow(p, n) { let r = [1]; for (let i = 0; i < n; i++) r = P.mul(r, p); return r; },
    evalR(p, x) { let r = 0; for (let i = p.length - 1; i >= 0; i--) r = r * x + p[i]; return r; },
    evalC(p, z) {
      let r = { re: 0, im: 0 };
      for (let i = p.length - 1; i >= 0; i--) r = C.add(C.mul(r, z), { re: p[i], im: 0 });
      return r;
    },
    divmod(a, b) {
      a = P.trim(a); b = P.trim(b);
      const nb = b.length - 1;
      if (a.length - 1 < nb) return { q: [0], r: a };
      const r = a.slice(), q = new Array(a.length - nb).fill(0), lb = b[nb];
      for (let i = r.length - 1; i >= nb; i--) {
        const c = r[i] / lb;
        q[i - nb] = c;
        for (let j = 0; j <= nb; j++) r[i - nb + j] -= c * b[j];
        r[i] = 0;
      }
      return { q: P.trim(q), r: P.trim(r.slice(0, Math.max(nb, 1))) };
    },
    /* monic greatest common divisor, tolerant to round-off */
    gcd(a, b) {
      a = P.trim(a); b = P.trim(b);
      if (P.isZero(b)) return a.map(c => c / a[a.length - 1]);
      if (a.length < b.length) { const t = a; a = b; b = t; }
      const sa = maxAbs(a), sb = maxAbs(b);
      a = a.map(c => c / sa); b = b.map(c => c / sb);
      for (let it = 0; it < 80; it++) {
        const r = P.divmod(a, b).r;
        const rm = maxAbs(r);
        if (rm < 1e-9) return b.map(c => c / b[b.length - 1]);
        a = b; b = r.map(c => c / rm);
        b = P.trim(b);
        if (b.length === 1) return [1];
      }
      return [1];
    },
    roots(p0) {
      let p = P.trim(p0.slice());
      const res = [];
      const m = maxAbs(p);
      let k = 0;
      while (k < p.length - 1 && Math.abs(p[k]) <= 1e-13 * m) k++;
      for (let i = 0; i < k; i++) res.push({ re: 0, im: 0 });
      p = p.slice(k);
      const n = p.length - 1;
      if (n < 1) return res;
      if (n === 1) { res.push({ re: -p[0] / p[1], im: 0 }); return res; }
      if (n === 2) {
        const a = p[2], b = p[1], c = p[0];
        const disc = b * b - 4 * a * c;
        if (Math.abs(disc) <= 1e-12 * (b * b + Math.abs(4 * a * c))) {
          res.push({ re: -b / (2 * a), im: 0 }, { re: -b / (2 * a), im: 0 });
        } else if (disc > 0) {
          const sq = Math.sqrt(disc), q = -0.5 * (b + (b >= 0 ? 1 : -1) * sq);
          res.push({ re: q / a, im: 0 }, { re: c / q, im: 0 });
        } else {
          const im = Math.sqrt(-disc) / (2 * Math.abs(a));
          res.push({ re: -b / (2 * a), im }, { re: -b / (2 * a), im: -im });
        }
        return res;
      }
      // Durand-Kerner for n >= 3
      const a = p.map(c => c / p[n]);
      const R0 = Math.max(0.5, Math.pow(Math.abs(a[0]), 1 / n), 0.25 * maxAbs(a.slice(0, n)));
      const z = [];
      for (let i = 0; i < n; i++) {
        const ang = (2 * Math.PI * i) / n + 0.4;
        z.push({ re: R0 * Math.cos(ang), im: R0 * Math.sin(ang) });
      }
      for (let it = 0; it < 600; it++) {
        let delta = 0;
        for (let i = 0; i < n; i++) {
          const num = P.evalC(a, z[i]);
          let den = { re: 1, im: 0 };
          for (let j = 0; j < n; j++) if (j !== i) den = C.mul(den, C.sub(z[i], z[j]));
          const d = C.div(num, den);
          if (!isFinite(d.re) || !isFinite(d.im)) continue;
          z[i] = C.sub(z[i], d);
          delta = Math.max(delta, C.abs(d));
        }
        if (delta < 1e-15 * (1 + R0)) break;
      }
      z.forEach(r => { if (Math.abs(r.im) < 1e-8 * (1 + Math.abs(r.re))) r.im = 0; });
      return res.concat(z);
    }
  };

  function clusterRoots(rts, tol = 2e-4) {
    const used = new Array(rts.length).fill(false);
    const order = rts.map((r, i) => i).sort((i, j) => rts[i].re - rts[j].re || rts[i].im - rts[j].im);
    const out = [];
    for (const i of order) {
      if (used[i]) continue;
      used[i] = true;
      const grp = [rts[i]];
      for (const j of order) {
        if (used[j]) continue;
        if (C.abs(C.sub(rts[i], rts[j])) <= tol * (1 + C.abs(rts[i]))) { used[j] = true; grp.push(rts[j]); }
      }
      let re = 0, im = 0;
      grp.forEach(z => { re += z.re; im += z.im; });
      re /= grp.length; im /= grp.length;
      if (Math.abs(im) < 1e-7 * (1 + Math.abs(re))) im = 0;
      if (Math.abs(re) < 1e-9) re = 0;
      out.push({ p: { re, im }, m: grp.length });
    }
    for (const c of out) {
      if (c.p.im > 0) {
        let best = null, bd = Infinity;
        for (const d of out) {
          if (d.p.im < 0) { const dd = C.abs(C.sub(d.p, C.conj(c.p))); if (dd < bd) { bd = dd; best = d; } }
        }
        if (best && bd < 1e-3 * (1 + C.abs(c.p))) best.p = C.conj(c.p);
      }
    }
    // slowest (closest to jw axis) first, then by imaginary part
    out.sort((a, b) => b.p.re - a.p.re || b.p.im - a.p.im);
    return out;
  }

  /* ------------------------------------------------ rational functions */
  const R = {
    simp(r) {
      let n = P.trim(r.n), d = P.trim(r.d);
      if (P.isZero(d)) throw new Error('Division by zero');
      if (P.isZero(n)) return { n: [0], d: [1] };
      if (n.length > 1 && d.length > 1) {
        const gg = P.gcd(n, d);
        if (gg.length > 1) { n = P.divmod(n, gg).q; d = P.divmod(d, gg).q; }
      }
      const lead = d[d.length - 1];
      n = n.map(c => c / lead); d = d.map(c => c / lead);
      d[d.length - 1] = 1;
      return { n: P.trim(n), d };
    },
    make: (n, d = [1]) => R.simp({ n, d }),
    num: x => ({ n: [x], d: [1] }),
    zero: () => ({ n: [0], d: [1] }),
    s: () => ({ n: [0, 1], d: [1] }),
    isZero: a => P.isZero(a.n),
    add(a, b) {
      const gg = P.gcd(a.d, b.d);
      const bd = P.divmod(b.d, gg).q, ad = P.divmod(a.d, gg).q;
      return R.simp({ n: P.add(P.mul(a.n, bd), P.mul(b.n, ad)), d: P.mul(a.d, bd) });
    },
    neg: a => ({ n: a.n.map(c => -c), d: a.d }),
    sub: (a, b) => R.add(a, R.neg(b)),
    mul: (a, b) => R.simp({ n: P.mul(a.n, b.n), d: P.mul(a.d, b.d) }),
    inv(a) {
      if (P.isZero(a.n)) throw new Error('Division by zero');
      return R.simp({ n: a.d, d: a.n });
    },
    div: (a, b) => R.mul(a, R.inv(b)),
    pow(a, k) {
      if (k < 0) return R.pow(R.inv(a), -k);
      let r = R.num(1);
      for (let i = 0; i < k; i++) r = R.mul(r, a);
      return r;
    },
    isConst: a => a.n.length === 1 && a.d.length === 1,
    constValue: a => (R.isConst(a) ? a.n[0] / a.d[0] : null),
    eval: (a, z) => C.div(P.evalC(a.n, z), P.evalC(a.d, z)),
    dc(a) {
      if (Math.abs(a.d[0]) < 1e-12 * maxAbs(a.d)) return Math.abs(a.n[0]) < 1e-12 * maxAbs(a.n) ? NaN : (a.n[0] * a.d[0] >= 0 ? Infinity : -Infinity);
      return a.n[0] / a.d[0];
    },
    close(a, b, z) {
      const x = R.eval(a, z), y = R.eval(b, z);
      return C.abs(C.sub(x, y)) <= 1e-7 * (1 + C.abs(x) + C.abs(y));
    }
  };

  const polesOf = r => clusterRoots(P.roots(r.d));
  const zerosOf = r => (P.isZero(r.n) ? [] : clusterRoots(P.roots(r.n)));
  function stability(poles) {
    let unstable = false, marginal = false;
    poles.forEach(c => {
      if (c.p.re > 1e-7) unstable = true;
      else if (c.p.re > -1e-7) { marginal = true; if (c.m > 1) unstable = true; }
    });
    return unstable ? 'unstable' : marginal ? 'marginal' : 'stable';
  }

  /* ------------------------------------------------------------ parser */
  function tokenize(str) {
    str = String(str).replace(/\*\*/g, '^').replace(/[−–]/g, '-').replace(/[×·]/g, '*');
    const out = []; let i = 0;
    while (i < str.length) {
      const ch = str[i];
      if (/\s/.test(ch)) { i++; continue; }
      const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(str.slice(i));
      if (m) { out.push({ t: 'n', v: parseFloat(m[0]) }); i += m[0].length; continue; }
      if (/[A-Za-z]/.test(ch)) { out.push({ t: 'i', v: ch }); i++; continue; }
      if ('+-*/^()'.includes(ch)) { out.push({ t: 'o', v: ch }); i++; continue; }
      throw new Error("Unexpected character '" + ch + "'");
    }
    return out;
  }
  /* parse an expression in s (single-letter symbols looked up in vars) into a rational function */
  function parse(str, vars = {}) {
    const tk = tokenize(str);
    if (!tk.length) throw new Error('Empty expression');
    let i = 0;
    const peek = () => tk[i];
    const isOp = (t, v) => t && t.t === 'o' && t.v === v;
    const isAtomStart = t => t && (t.t === 'n' || t.t === 'i' || isOp(t, '('));
    function expect(v) { if (!isOp(peek(), v)) throw new Error("Missing '" + v + "'"); i++; }
    function expr() {
      let v = term();
      while (isOp(peek(), '+') || isOp(peek(), '-')) {
        const op = tk[i++].v; const r = term();
        v = op === '+' ? R.add(v, r) : R.sub(v, r);
      }
      return v;
    }
    function term() {
      let v = unary();
      for (;;) {
        const t = peek();
        if (!t) break;
        if (isOp(t, '*')) { i++; v = R.mul(v, unary()); }
        else if (isOp(t, '/')) { i++; v = R.div(v, unary()); }
        else if (isAtomStart(t)) v = R.mul(v, power());
        else break;
      }
      return v;
    }
    function unary() {
      const t = peek();
      if (isOp(t, '-') || isOp(t, '+')) { i++; const v = unary(); return t.v === '-' ? R.neg(v) : v; }
      return power();
    }
    function power() {
      const b = atom();
      if (isOp(peek(), '^')) {
        i++;
        let sgn = 1;
        if (isOp(peek(), '-')) { sgn = -1; i++; } else if (isOp(peek(), '+')) i++;
        let e;
        if (isOp(peek(), '(')) {
          i++; const ev = expr(); expect(')');
          e = R.constValue(ev);
          if (e === null) throw new Error('Exponent must be a number');
        } else if (peek() && peek().t === 'n') e = tk[i++].v;
        else throw new Error("Missing exponent after '^'");
        e *= sgn;
        if (Math.abs(e - Math.round(e)) > 1e-9) throw new Error('Exponents must be whole numbers');
        return R.pow(b, Math.round(e));
      }
      return b;
    }
    function atom() {
      const t = tk[i++];
      if (!t) throw new Error('Unexpected end of expression');
      if (t.t === 'n') return R.num(t.v);
      if (t.t === 'i') {
        if (t.v === 's') return R.s();
        if (t.v in vars) { const v = vars[t.v]; return typeof v === 'number' ? R.num(v) : v; }
        throw new Error("Unknown symbol '" + t.v + "'");
      }
      if (isOp(t, '(')) { const v = expr(); expect(')'); return v; }
      throw new Error("Unexpected '" + t.v + "'");
    }
    const v = expr();
    if (i < tk.length) throw new Error("Unexpected '" + tk[i].v + "'");
    return v;
  }

  /* ------------------------------------------------------ partial fractions */
  const fact = k => { let r = 1; for (let i = 2; i <= k; i++) r *= i; return r; };
  const binom = (n, k) => fact(n) / (fact(k) * fact(n - k));
  function taylorShift(a, p) {          // coefficients of a(x + p), complex
    const n = a.length, pp = [{ re: 1, im: 0 }];
    for (let i = 1; i < n; i++) pp.push(C.mul(pp[i - 1], p));
    const out = [];
    for (let k = 0; k < n; k++) {
      let s = { re: 0, im: 0 };
      for (let j = k; j < n; j++) s = C.add(s, C.scale(pp[j - k], a[j] * binom(j, k)));
      out.push(s);
    }
    return out;
  }
  /* N/D = polynomial + sum c_k/(s-p)^k */
  function pfe(N, D) {
    N = P.trim(N.slice()); D = P.trim(D.slice());
    if (P.isZero(N)) return { poly: [0], terms: [] };
    let poly = [0];
    if (N.length >= D.length) { const dm = P.divmod(N, D); poly = dm.q; N = dm.r; }
    const terms = [];
    if (!P.isZero(N)) {
      for (const { p, m } of clusterRoots(P.roots(D))) {
        const dS = taylorShift(D, p), nS = taylorShift(N, p);
        const q = dS.slice(m), h = [];
        for (let j = 0; j < m; j++) {
          let acc = j < nS.length ? nS[j] : { re: 0, im: 0 };
          for (let i = 1; i <= j; i++) if (i < q.length) acc = C.sub(acc, C.mul(q[i], h[j - i]));
          h.push(C.div(acc, q[0]));
        }
        const coefs = [];
        for (let k = 1; k <= m; k++) coefs.push(h[m - k]);
        terms.push({ p, m, coefs });
      }
    }
    return { poly, terms };
  }
  function pfeEval(res, t) {
    let y = 0;
    for (const { p, m, coefs } of res.terms) {
      if (p.im < -1e-9) continue;
      const pair = p.im > 1e-9, e = Math.exp(p.re * t);
      for (let k = 1; k <= m; k++) {
        const c = coefs[k - 1], tk = Math.pow(t, k - 1) / fact(k - 1);
        if (pair) { const ang = p.im * t; y += 2 * tk * e * (c.re * Math.cos(ang) - c.im * Math.sin(ang)); }
        else y += c.re * tk * e;
      }
    }
    return y;
  }

  /* ------------------------------------------------------------ simulate */
  const linspace = (a, b, n) => { const t = new Float64Array(n); for (let i = 0; i < n; i++) t[i] = a + ((b - a) * i) / (n - 1); return t; };
  /* y = L^-1{ num/den * U }, zero initial state, RK4 on controllable canonical form */
  function simulate(num, den, uf, t) {
    num = P.trim(num); den = P.trim(den);
    const n = den.length - 1, lead = den[n];
    const b = num.map(c => c / lead), a = den.map(c => c / lead);
    if (b.length - 1 > n) throw new Error('Improper transfer function');
    if (n === 0) return Float64Array.from(t, tt => b[0] * uf(tt));
    while (b.length < n + 1) b.push(0);
    const bn = b[n], cv = [];
    for (let i = 0; i < n; i++) cv.push(b[i] - bn * a[i]);
    const dt = t[1] - t[0];
    let lam = 0;
    for (const r of P.roots(den)) lam = Math.max(lam, C.abs(r));
    const sub = Math.min(3000, Math.max(1, Math.ceil((dt * lam) / 1.0)));
    const h = dt / sub;
    const x = new Float64Array(n), y = new Float64Array(t.length);
    const k1 = new Float64Array(n), k2 = new Float64Array(n), k3 = new Float64Array(n), k4 = new Float64Array(n), xt = new Float64Array(n);
    const f = (xx, u, out) => {
      for (let i = 0; i < n - 1; i++) out[i] = xx[i + 1];
      let s = u;
      for (let i = 0; i < n; i++) s -= a[i] * xx[i];
      out[n - 1] = s;
    };
    for (let k = 0; k < t.length; k++) {
      let yy = bn * uf(t[k]);
      for (let i = 0; i < n; i++) yy += cv[i] * x[i];
      y[k] = isFinite(yy) ? Math.max(-1e12, Math.min(1e12, yy)) : (yy > 0 ? 1e12 : -1e12);
      if (k === t.length - 1) break;
      for (let s = 0; s < sub; s++) {
        const tt = t[k] + s * h, ua = uf(tt + 1e-12), um = uf(tt + h / 2), ub = uf(tt + h - 1e-12);
        f(x, ua, k1);
        for (let i = 0; i < n; i++) xt[i] = x[i] + 0.5 * h * k1[i];
        f(xt, um, k2);
        for (let i = 0; i < n; i++) xt[i] = x[i] + 0.5 * h * k2[i];
        f(xt, um, k3);
        for (let i = 0; i < n; i++) xt[i] = x[i] + h * k3[i];
        f(xt, ub, k4);
        for (let i = 0; i < n; i++) x[i] += (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
      }
    }
    return y;
  }
  /* simulation window from the pole locations */
  function timeSpan(polesList, opts = {}) {
    let slow = Infinity, fastGrow = 0, imagP = Infinity;
    polesList.forEach(cl => cl.forEach(c => {
      const a = Math.abs(c.p.re);
      if (c.p.re < -1e-6) slow = Math.min(slow, a);
      if (c.p.re > 1e-6) fastGrow = Math.max(fastGrow, c.p.re);
      if (Math.abs(c.p.im) > 1e-6) imagP = Math.min(imagP, Math.abs(c.p.im));
    }));
    let T = isFinite(slow) ? 5 / slow : 10;
    if (fastGrow > 0) T = Math.min(T, 7 / fastGrow);
    if (isFinite(imagP)) T = Math.max(T, (3 * 2 * Math.PI) / imagP);
    if (opts.minT) T = Math.max(T, opts.minT);
    return Math.min(opts.maxT || 120, Math.max(opts.floor || 2, T));
  }
  function stepInfo(t, y, yss) {
    const n = y.length;
    let peak = -Infinity, tp = 0;
    for (let i = 0; i < n; i++) if (y[i] > peak) { peak = y[i]; tp = t[i]; }
    const ref = Math.abs(yss) > 1e-9 ? yss : 1;
    const os = Math.max(0, (peak - yss) / Math.abs(ref)) * 100;
    const band = 0.02 * Math.abs(ref);
    let ts = 0;
    for (let i = n - 1; i >= 0; i--) if (Math.abs(y[i] - yss) > band) { ts = t[Math.min(i + 1, n - 1)]; break; }
    let t10 = null, t90 = null;
    for (let i = 0; i < n; i++) {
      if (t10 === null && y[i] >= 0.1 * yss) t10 = t[i];
      if (t90 === null && y[i] >= 0.9 * yss) { t90 = t[i]; break; }
    }
    return { os, ts, tp, tr: t10 !== null && t90 !== null ? t90 - t10 : null, peak };
  }

  /* ----------------------------------------- pretty printers (strings) */
  function polyStr(p, v = 's', html = false, d = 4) {
    p = P.trim(p);
    let out = '', first = true;
    for (let k = p.length - 1; k >= 0; k--) {
      const c = p[k];
      if (Math.abs(c) < 1e-12 * Math.max(1, maxAbs(p)) && p.length > 1) continue;
      const a = Math.abs(c);
      let cs = fmt(a, d);
      let body;
      if (k === 0) body = cs;
      else {
        const pw = k === 1 ? v : html ? v + '<sup>' + k + '</sup>' : v + '^' + k;
        body = Math.abs(a - 1) < 1e-10 ? pw : cs + pw;
      }
      out += first ? (c < 0 ? '-' : '') + body : (c < 0 ? ' - ' : ' + ') + body;
      first = false;
    }
    return out || '0';
  }
  const polyHTML = (p, v = 's', d = 4) => polyStr(p, v, true, d);
  const frac = (n, d) => '<span class="frac"><span class="n">' + n + '</span><span class="d">' + d + '</span></span>';
  const tfHTML = (r, d = 4) => (r.d.length === 1 && Math.abs(r.d[0] - 1) < 1e-12 ? polyHTML(r.n, 's', d) : frac(polyHTML(r.n, 's', d), polyHTML(r.d, 's', d)));
  const sym = s => String(s).replace(/([A-Za-z])(\d+)/g, '$1<sub>$2</sub>');
  const SUBU = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
  const subU = s => String(s).replace(/([A-Za-z])(\d+)/g, (m, a, b) => a + b.replace(/\d/g, c => SUBU[c]));

  /* time-domain & s-domain text of a partial-fraction result */
  function pfeStrings(res) {
    const sT = [], tT = [];
    const poleTxt = (re, k) => (re === 0 ? 's' : '(s ' + (re < 0 ? '+ ' : '- ') + fmt(Math.abs(re)) + ')') + (k > 1 ? '<sup>' + k + '</sup>' : '');
    for (const { p, m, coefs } of res.terms) {
      if (p.im < -1e-9) continue;
      const pair = p.im > 1e-9;
      for (let k = m; k >= 1; k--) {
        const c = coefs[k - 1];
        if (!pair) {
          const a = c.re;
          if (Math.abs(a) < 1e-10) continue;
          sT.push({ sign: a < 0 ? -1 : 1, html: frac(fmt(Math.abs(a)), poleTxt(p.re, k)) });
          const co = Math.abs(a) / fact(k - 1);
          let body = '';
          const cs = fmt(co);
          const tpart = k === 1 ? '' : k === 2 ? 't' : 't<sup>' + (k - 1) + '</sup>';
          const epart = p.re === 0 ? '' : 'e<sup>' + fmt(p.re) + 't</sup>';
          body = (cs === '1' && (tpart || epart) ? '' : cs) + tpart + epart;
          tT.push({ sign: a < 0 ? -1 : 1, html: body || '1' });
        } else {
          const A = c.re, B = c.im, s0 = p.re, w = p.im;
          if (m === 1) {
            const a1 = 2 * A, a0 = -2 * (A * s0 + B * w);
            const den = '(s ' + (s0 <= 0 ? '+ ' : '- ') + fmt(Math.abs(s0)) + ')<sup>2</sup> + ' + fmt(w * w);
            const denS = s0 === 0 ? 's<sup>2</sup> + ' + fmt(w * w) : den;
            sT.push({ sign: 1, html: frac(polyHTML([a0, a1]), denS) });
          } else {
            sT.push({ sign: 1, html: '(' + cfmt(c) + ')/' + poleTxt(p.re, k) + ' + c.c.' });
          }
          const amp = (2 * C.abs(c)) / fact(k - 1), ph = (C.arg(c) * 180) / Math.PI;
          const tpart = k === 1 ? '' : k === 2 ? 't' : 't<sup>' + (k - 1) + '</sup>';
          const epart = s0 === 0 ? '' : 'e<sup>' + fmt(s0) + 't</sup>';
          tT.push({ sign: 1, html: fmt(amp) + tpart + epart + ' cos(' + fmt(w) + 't ' + (ph < 0 ? '- ' : '+ ') + fmt(Math.abs(ph), 3) + '°)' });
        }
      }
    }
    return { sT, tT };
  }
  function joinTerms(arr) {
    if (!arr.length) return '0';
    return arr.map((t, i) => (i === 0 ? (t.sign < 0 ? '−' : '') : t.sign < 0 ? ' − ' : ' + ') + t.html).join('');
  }

  Object.assign(CL, {
    C, P, R, fmt, cfmt, polyStr, polyHTML, tfHTML, frac, sym, subU, parse, clusterRoots, polesOf, zerosOf, stability,
    pfe, pfeEval, pfeStrings, joinTerms, simulate, stepInfo, linspace, timeSpan, fact
  });
  CL.tabs = CL.tabs || [];
})(typeof globalThis !== 'undefined' ? globalThis : this);
