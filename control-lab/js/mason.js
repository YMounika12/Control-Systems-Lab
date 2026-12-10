/* Control Systems Lab - signal-flow-graph engine (Mason's gain formula)
   One data model is shared by block diagrams and signal flow graphs:
   model = { nodes:[names], blocks:[{id,from,to,gain?}], sums:[{id,out,ins:[[sig,'+'|'-']]}], links:[{from,to,label}] } */
(function (g) {
  'use strict';
  const CL = g.CL, R = CL.R, P = CL.P, C = CL.C;

  function parseLabel(l) {
    l = String(l).trim();
    let sign = 1;
    while (l[0] === '-' || l[0] === '+') { if (l[0] === '-') sign = -sign; l = l.slice(1).trim(); }
    return { sign, name: l || '1' };
  }
  const isIdent = n => /^[A-Za-z_][A-Za-z0-9_]*$/.test(n);
  const isNumber = n => /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(n);

  /* text format:  "nodes: a, b, c"  (optional)   then lines  "a -> b : label"  */
  function parseText(text) {
    const lines = String(text).split(/[\n;]+/).map(l => l.replace(/#.*$/, '').trim()).filter(Boolean);
    let order = null;
    const links = [], seen = [];
    const see = n => { if (!seen.includes(n)) seen.push(n); };
    for (const line of lines) {
      let m = /^nodes\s*:\s*(.+)$/i.exec(line);
      if (m) { order = m[1].split(/[\s,]+/).filter(Boolean); continue; }
      m = /^([^\s>:]+?)\s*-?>\s*([^\s:]+)\s*(?::\s*(.*))?$/.exec(line);
      if (!m) throw new Error('Cannot read line: "' + line + '"  (use  from -> to : gain)');
      links.push({ from: m[1], to: m[2], label: (m[3] || '1').trim() || '1' });
      see(m[1]); see(m[2]);
    }
    let nodes = order ? order.slice() : seen;
    seen.forEach(n => { if (!nodes.includes(n)) nodes.push(n); });
    if (!links.length) throw new Error('Add at least one branch, e.g.  R -> C : G');
    return { nodes, links };
  }

  function buildGraph(model) {
    const nodes = model.nodes.slice(), edges = [];
    const add = (from, to, label, tag, gainFn) => {
      const lb = parseLabel(label);
      edges.push({ from, to, sign: lb.sign, name: lb.name, label: (lb.sign < 0 ? '-' : '') + lb.name, tag, gainFn });
    };
    (model.blocks || []).forEach(b => add(b.from, b.to, b.id, b.id, b.gain));
    (model.sums || []).forEach(s => s.ins.forEach(([sig, sg]) => add(sig, s.out, (sg === '-' ? '-' : '') + '1', s.id)));
    (model.links || []).forEach(l => add(l.from, l.to, l.label || '1', l.tag || null));
    edges.forEach(e => {
      if (!nodes.includes(e.from)) throw new Error("Unknown node '" + e.from + "'");
      if (!nodes.includes(e.to)) throw new Error("Unknown node '" + e.to + "'");
    });
    return { nodes, edges };
  }

  /* numeric rational gain of an edge (null when a symbol has no value) */
  function edgeValue(e, vals) {
    let v;
    if (e.gainFn) v = e.gainFn(vals);
    else if (e.name === '1') v = R.num(1);
    else if (vals && vals[e.name]) v = vals[e.name];
    else if (isNumber(e.name)) v = R.num(parseFloat(e.name));
    else if (!isIdent(e.name)) { try { v = CL.parse(e.name); } catch (err) { return null; } }
    else return null;
    return e.sign < 0 ? R.neg(v) : v;
  }

  function joinNames(names) {
    if (!names.length) return '';
    const simple = names.every(n => /^[A-Za-z][0-9]?$/.test(n));
    const wrap = n => (isIdent(n) || isNumber(n) ? n : '(' + n + ')');
    return names.map(wrap).join(simple ? '' : '·');
  }
  function combine(terms) {
    const map = new Map();
    terms.forEach(t => {
      const key = t.names.slice().sort().join('|');
      if (map.has(key)) map.get(key).coef += t.coef;
      else map.set(key, { coef: t.coef, names: t.names.slice() });
    });
    const nat = (a, b) => a.localeCompare(b, undefined, { numeric: true });
    const out = Array.from(map.values()).filter(t => t.coef !== 0);
    out.forEach(t => t.names.sort(nat));
    out.sort((a, b) => a.names.length - b.names.length || nat(a.names.join(''), b.names.join('')));
    return out;
  }
  function termsStr(terms) {
    let out = '', first = true;
    terms.forEach(t => {
      const ac = Math.abs(t.coef), neg = t.coef < 0;
      const body = t.names.length ? (ac !== 1 ? ac : '') + joinNames(t.names) : String(ac);
      out += first ? (neg ? '-' : '') + body : (neg ? ' - ' : ' + ') + body;
      first = false;
    });
    return out || '0';
  }
  function mulTerms(a, b) {
    const r = [];
    a.forEach(x => b.forEach(y => r.push({ coef: x.coef * y.coef, names: x.names.concat(y.names) })));
    return r;
  }

  function analyze(graph, srcName, snkName, vals) {
    const { nodes, edges } = graph, n = nodes.length;
    const idx = {};
    nodes.forEach((nm, i) => (idx[nm] = i));
    if (!(srcName in idx) || !(snkName in idx)) throw new Error('Pick a valid input (source) and output (sink) node.');
    if (srcName === snkName) throw new Error('Input and output nodes must differ.');
    const si = idx[srcName], ti = idx[snkName];
    edges.forEach(e => { e.fi = idx[e.from]; e.ti = idx[e.to]; });
    const out = nodes.map(() => []);
    edges.forEach((e, k) => out[e.fi].push(k));
    const num = vals ? edges.map(e => edgeValue(e, vals)) : null;
    const numeric = !!num && num.every(x => x);

    /* forward paths */
    const pathsE = [], vis = new Array(n).fill(false);
    (function dfs(v, pe) {
      vis[v] = true;
      for (const k of out[v]) {
        const w = edges[k].ti;
        if (w === ti) pathsE.push(pe.concat(k));
        else if (!vis[w]) dfs(w, pe.concat(k));
      }
      vis[v] = false;
    })(si, []);

    /* loops: every elementary cycle once (from its lowest-index node) */
    const loopsE = [];
    for (let s = 0; s < n; s++) {
      const v2 = new Array(n).fill(false);
      (function dfs(v, pe) {
        for (const k of out[v]) {
          const w = edges[k].ti;
          if (w === s) loopsE.push(pe.concat(k));
          else if (w > s && !v2[w]) { v2[w] = true; dfs(w, pe.concat(k)); v2[w] = false; }
        }
        if (loopsE.length > 300) throw new Error('This graph has too many loops to list (more than 300).');
      })(s, []);
    }

    const monoOf = ids => {
      let sign = 1; const names = [];
      ids.forEach(k => { sign *= edges[k].sign; if (edges[k].name !== '1') names.push(edges[k].name); });
      return { sign, names };
    };
    const ratOf = ids => ids.reduce((a, k) => R.mul(a, num[k]), R.num(1));
    const nodeSet = ids => { const s = new Set(); ids.forEach(k => { s.add(edges[k].fi); s.add(edges[k].ti); }); return s; };
    const descr = (ids, prefix, i) => {
      const mono = monoOf(ids);
      const nodesSeq = ids.map(k => edges[k].from);
      return {
        id: prefix + (i + 1), edges: ids, set: nodeSet(ids), mono,
        nodes: prefix === 'P' ? nodesSeq.concat(edges[ids[ids.length - 1]].to) : nodesSeq.concat(nodesSeq[0]),
        str: (mono.sign < 0 ? '-' : '') + (joinNames(mono.names) || '1'),
        rat: numeric ? ratOf(ids) : null
      };
    };
    const paths = pathsE.map((ids, i) => descr(ids, 'P', i));
    const loops = loopsE.map((ids, i) => descr(ids, 'L', i));
    const touch = loops.map(a => loops.map(b => { for (const x of a.set) if (b.set.has(x)) return true; return false; }));

    function combos(cand) {
      const res = [];
      (function rec(start, cur) {
        for (let i = start; i < cand.length; i++) {
          const li = cand[i];
          if (cur.every(c => !touch[c][li])) {
            const nx = cur.concat(li);
            if (nx.length >= 2) res.push(nx);
            if (res.length > 5000) throw new Error('Too many non-touching loop combinations.');
            rec(i + 1, nx);
          }
        }
      })(0, []);
      return res;
    }
    function deltaFor(list) {
      const groups = [list.map(i => [i])];
      combos(list).forEach(c => { (groups[c.length - 1] = groups[c.length - 1] || []).push(c); });
      let terms = [{ coef: 1, names: [] }];
      let rat = numeric ? R.num(1) : null;
      groups.forEach((grp, gi) => {
        const k = gi + 1;
        (grp || []).forEach(c => {
          let sg = k % 2 ? -1 : 1, names = [];
          c.forEach(i => { sg *= loops[i].mono.sign; names = names.concat(loops[i].mono.names); });
          terms.push({ coef: sg, names });
          if (numeric) {
            let v = R.num(1);
            c.forEach(i => (v = R.mul(v, loops[i].rat)));
            rat = k % 2 ? R.sub(rat, v) : R.add(rat, v);
          }
        });
      });
      terms = combine(terms);
      return { terms, str: termsStr(terms), groups: groups.map(x => x || []), rat };
    }

    const all = loops.map((_, i) => i);
    const delta = deltaFor(all);
    const nonTouching = (delta.groups.slice(1)).map(grp => grp.map(c => c.map(i => loops[i].id)));
    const deltaK = paths.map(pth => {
      const free = all.filter(i => { for (const x of pth.set) if (loops[i].set.has(x)) return false; return true; });
      const d = deltaFor(free);
      d.loopIds = free.map(i => loops[i].id);
      return d;
    });

    /* T = sum Pk Dk / D */
    let numTerms = [];
    paths.forEach((pth, k) => {
      numTerms = numTerms.concat(mulTerms([{ coef: pth.mono.sign, names: pth.mono.names }], deltaK[k].terms));
    });
    numTerms = combine(numTerms);
    const T = { numTerms, num: termsStr(numTerms), den: delta.str, rat: null, error: null };
    if (numeric) {
      try {
        let nr = R.zero();
        paths.forEach((pth, k) => { nr = R.add(nr, R.mul(pth.rat, deltaK[k].rat)); });
        T.numRat = nr;
        T.rat = R.div(nr, delta.rat);
      } catch (err) { T.error = 'Δ = 0 at this parameter choice, so the transfer function is undefined.'; }
    }
    return { graph, src: srcName, snk: snkName, paths, loops, touch, delta, deltaK, nonTouching, T, numeric };
  }

  /* independent check: solve the node equations x = A^T x + u at a complex frequency */
  function nodalGain(graph, srcName, snkName, vals, s0) {
    const { nodes, edges } = graph, n = nodes.length;
    const idx = {};
    nodes.forEach((nm, i) => (idx[nm] = i));
    const M = [];
    for (let i = 0; i < n; i++) { M.push([]); for (let j = 0; j <= n; j++) M[i].push({ re: i === j && j < n ? 1 : 0, im: 0 }); }
    for (const e of edges) {
      const v = edgeValue(e, vals);
      if (!v) return null;
      const gz = R.eval(v, s0);
      M[idx[e.to]][idx[e.from]] = C.sub(M[idx[e.to]][idx[e.from]], gz);
    }
    M[idx[srcName]][n] = { re: 1, im: 0 };
    for (let c = 0; c < n; c++) {
      let piv = c;
      for (let r = c + 1; r < n; r++) if (C.abs(M[r][c]) > C.abs(M[piv][c])) piv = r;
      if (C.abs(M[piv][c]) < 1e-12) return null;
      [M[c], M[piv]] = [M[piv], M[c]];
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = C.div(M[r][c], M[c][c]);
        for (let k = c; k <= n; k++) M[r][k] = C.sub(M[r][k], C.mul(f, M[c][k]));
      }
    }
    const ti = idx[snkName];
    return C.div(M[ti][n], M[ti][ti]);
  }

  CL.Mason = { parseText, parseLabel, buildGraph, analyze, nodalGain, edgeValue, termsStr, isIdent, isNumber, joinNames };
})(typeof globalThis !== 'undefined' ? globalThis : this);
