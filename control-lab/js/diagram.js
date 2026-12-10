/* Control Systems Lab - diagram renderers (no DOM needed to build the SVG strings)
   BD  : block-diagram builder  (blocks, summing junctions, take-off points, wires)
   sfgSVG : signal-flow-graph layout (nodes on a line, forward arcs above, feedback arcs below) */
(function (g) {
  'use strict';
  const CL = g.CL;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const SR = 13;

  class BD {
    constructor() { this.els = []; this.map = {}; }
    blk(id, x, y, label, o = {}) {
      const w = o.w || Math.max(78, Math.round(CL.subU(label).length * 9 + 22));
      const e = { t: 'blk', id, x, y, w, h: o.h || 40, label: CL.subU(label) };
      this.els.push(e); this.map[id] = e; return this;
    }
    sum(id, x, y, signs = {}) { const e = { t: 'sum', id, x, y, signs }; this.els.push(e); this.map[id] = e; return this; }
    tap(x, y) { this.els.push({ t: 'tap', x, y }); return this; }
    wire(pts, o = {}) { this.els.push({ t: 'wire', pts, arrow: o.arrow !== false }); return this; }
    txt(x, y, s, o = {}) { this.els.push({ t: 'txt', x, y, s: CL.subU(s), anchor: o.anchor || 'middle', id: o.id, cls: o.cls }); return this; }
    pt(ref) {
      if (Array.isArray(ref)) return ref;
      const [id, port] = ref.split('.');
      const e = this.map[id];
      if (!e) throw new Error('unknown element ' + id);
      const hw = e.t === 'blk' ? e.w / 2 : SR, hh = e.t === 'blk' ? e.h / 2 : SR;
      return { l: [e.x - hw, e.y], r: [e.x + hw, e.y], t: [e.x, e.y - hh], b: [e.x, e.y + hh] }[port];
    }
    svg(o = {}) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const grow = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
      let body = '';
      for (const e of this.els) {
        if (e.t === 'blk') {
          grow(e.x - e.w / 2, e.y - e.h / 2); grow(e.x + e.w / 2, e.y + e.h / 2);
          body += `<g class="bd-el blk" data-id="${esc(e.id)}"><rect x="${e.x - e.w / 2}" y="${e.y - e.h / 2}" width="${e.w}" height="${e.h}" rx="5"/><text x="${e.x}" y="${e.y + 5}" text-anchor="middle">${esc(e.label)}</text></g>`;
        } else if (e.t === 'sum') {
          grow(e.x - SR - 16, e.y - SR - 16); grow(e.x + SR + 16, e.y + SR + 16);
          const k = SR * 0.7;
          let s = `<g class="bd-el sum" data-id="${esc(e.id)}"><circle cx="${e.x}" cy="${e.y}" r="${SR}"/><path d="M${e.x - k} ${e.y - k}L${e.x + k} ${e.y + k}M${e.x - k} ${e.y + k}L${e.x + k} ${e.y - k}" class="x"/>`;
          const sg = e.signs, pos = { l: [e.x - SR - 11, e.y - 6], t: [e.x + 10, e.y - SR - 4], b: [e.x + 10, e.y + SR + 13], r: [e.x + SR + 6, e.y - 6] };
          for (const p of ['l', 't', 'b', 'r']) if (sg[p]) s += `<text x="${pos[p][0]}" y="${pos[p][1]}" class="sg" text-anchor="middle">${sg[p] === '-' ? '−' : sg[p]}</text>`;
          body += s + '</g>';
        } else if (e.t === 'tap') {
          grow(e.x - 4, e.y - 4); grow(e.x + 4, e.y + 4);
          body += `<circle cx="${e.x}" cy="${e.y}" r="3.6" class="tap"/>`;
        } else if (e.t === 'wire') {
          const pts = e.pts.map(p => this.pt(p));
          pts.forEach(p => grow(p[0], p[1]));
          body += `<path class="wire" d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join('')}" ${e.arrow ? 'marker-end="url(#bdar)"' : ''}/>`;
        } else if (e.t === 'txt') {
          const w = e.s.length * 7.6;
          grow(e.anchor === 'end' ? e.x - w : e.anchor === 'start' ? e.x : e.x - w / 2, e.y - 12);
          grow(e.anchor === 'end' ? e.x : e.anchor === 'start' ? e.x + w : e.x + w / 2, e.y + 6);
          body += `<g class="bd-el sig${e.id ? ' click' : ''}" ${e.id ? `data-id="${esc(e.id)}"` : ''}><text x="${e.x}" y="${e.y}" text-anchor="${e.anchor}">${esc(e.s)}</text></g>`;
        }
      }
      const pad = 14;
      const vx = Math.floor(x0 - pad), vy = Math.floor(y0 - pad), vw = Math.ceil(x1 - x0 + 2 * pad), vh = Math.ceil(y1 - y0 + 2 * pad);
      return `<svg class="bd" viewBox="${vx} ${vy} ${vw} ${vh}" style="width:100%;max-width:${o.maxW || vw}px" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(o.label || 'block diagram')}"><defs><marker id="bdar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="arrowhead"/></marker></defs>${body}</svg>`;
    }
  }

  /* ------------------------------------------------------------- SFG */
  function sfgSVG(graph, o = {}) {
    const nodes = graph.nodes, edges = graph.edges, n = nodes.length;
    const dx = o.dx || Math.max(74, Math.min(112, 820 / Math.max(1, n - 1)));
    const idx = {};
    nodes.forEach((nm, i) => (idx[nm] = i));
    const X = i => 46 + i * dx;
    const counter = {};
    let up = 36, dn = 0;
    const geo = edges.map(e => {
      const i = idx[e.from], j = idx[e.to];
      const key = i + '>' + j, slot = (counter[key] = (counter[key] || 0) + 1) - 1;
      if (i === j) { const h = 44 + slot * 16; up = Math.max(up, h + 6); return { kind: 'self', i, h }; }
      const span = Math.abs(j - i);
      if (j > i) {
        if (span === 1 && slot === 0) return { kind: 'line', i, j };
        const h = 26 + 19 * (span - 1) + 22 * (slot - (span === 1 ? 1 : 0)) + (span === 1 ? 0 : 6);
        up = Math.max(up, h + 6); return { kind: 'up', i, j, h };
      }
      const h = 30 + 19 * (span - 1) + 22 * slot;
      dn = Math.max(dn, h + 6); return { kind: 'dn', i, j, h };
    });
    const Y0 = up + 26, Hh = Y0 + dn + 40, Ww = X(n - 1) + 46;
    const arrow = (ax, ay, dxv, dyv) => {
      const L = Math.hypot(dxv, dyv) || 1, ux = dxv / L, uy = dyv / L, px = -uy, py = ux;
      return `<polygon class="ah" points="${ax + ux * 6},${ay + uy * 6} ${ax - ux * 5 + px * 4},${ay - uy * 5 + py * 4} ${ax - ux * 5 - px * 4},${ay - uy * 5 - py * 4}"/>`;
    };
    let body = '';
    edges.forEach((e, k) => {
      const q = geo[k], lab = CL.subU((e.sign < 0 ? '−' : '') + e.name);
      let d, ax, ay, ux, uy, lx, ly;
      if (q.kind === 'line') {
        d = `M${X(q.i)} ${Y0} L${X(q.j)} ${Y0}`; ax = (X(q.i) + X(q.j)) / 2; ay = Y0; ux = 1; uy = 0; lx = ax; ly = Y0 - 10;
      } else if (q.kind === 'up' || q.kind === 'dn') {
        const sgn = q.kind === 'up' ? -1 : 1, xm = (X(q.i) + X(q.j)) / 2;
        d = `M${X(q.i)} ${Y0} Q${xm} ${Y0 + sgn * 2 * q.h} ${X(q.j)} ${Y0}`;
        ax = xm; ay = Y0 + sgn * q.h; ux = Math.sign(X(q.j) - X(q.i)); uy = 0; lx = xm; ly = q.kind === 'up' ? ay - 7 : ay + 16;
      } else {
        const x = X(q.i);
        d = `M${x - 5} ${Y0 - 5} C${x - 34} ${Y0 - q.h - 4} ${x + 34} ${Y0 - q.h - 4} ${x + 5} ${Y0 - 5}`;
        ax = x; ay = Y0 - 5 - 0.75 * (q.h - 1) + 0; ux = 1; uy = 0; lx = x; ly = Y0 - q.h - 8;
        ay = Y0 - (5 + 0.75 * (q.h - 1)) + 0;
      }
      body += `<g class="sfg-e" data-e="${k}"><path d="${d}" class="ep"/>${arrow(ax, ay, ux, uy)}<text x="${lx}" y="${ly}" text-anchor="middle" class="el">${esc(lab)}</text></g>`;
    });
    nodes.forEach((nm, i) => {
      const cls = nm === o.src ? 'src' : nm === o.snk ? 'snk' : '';
      body += `<g class="sfg-n ${cls}" data-n="${i}"><circle cx="${X(i)}" cy="${Y0}" r="6"/><text x="${X(i)}" y="${Y0 + 22}" text-anchor="middle" class="nl">${esc(CL.subU(nm))}</text></g>`;
    });
    return `<svg class="sfg" viewBox="0 0 ${Ww} ${Hh}" style="width:100%;min-width:${Math.min(Ww, 420)}px;max-width:${Ww}px" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="signal flow graph">${body}</svg>`;
  }

  /* highlight helpers (DOM) */
  function hlBD(root, ids, cls = 'hl') {
    root.querySelectorAll('.bd-el.hl,.bd-el.hl2').forEach(e => e.classList.remove('hl', 'hl2'));
    if (!ids) return;
    ids.forEach(id => root.querySelectorAll(`[data-id="${id}"]`).forEach(e => e.classList.add(cls)));
  }
  function hlSFG(root, spec) {
    root.querySelectorAll('.sfg-e,.sfg-n').forEach(e => e.classList.remove('hp', 'hl', 'dim'));
    const svg = root.querySelector('svg.sfg');
    if (svg) svg.classList.toggle('has-hl', !!spec);
    if (!spec) return;
    (spec.paths || []).forEach(s => s.edges.forEach(k => root.querySelector(`.sfg-e[data-e="${k}"]`)?.classList.add('hp')));
    (spec.loops || []).forEach(s => s.edges.forEach(k => root.querySelector(`.sfg-e[data-e="${k}"]`)?.classList.add('hl')));
    [].concat(spec.paths || [], spec.loops || []).forEach(s => s.set.forEach(i => root.querySelector(`.sfg-n[data-n="${i}"]`)?.classList.add(spec.paths && spec.paths.includes(s) ? 'hp' : 'hl')));
  }

  CL.BD = BD;
  CL.sfgSVG = sfgSVG;
  CL.hlBD = hlBD;
  CL.hlSFG = hlSFG;
})(typeof globalThis !== 'undefined' ? globalThis : this);
