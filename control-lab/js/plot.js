/* Control Systems Lab - tiny SVG plotting (line plots with hover read-out, s-plane) */
(function (g) {
  'use strict';
  const CL = g.CL;
  const COLORS = { blue: '#5aa9ff', green: '#3ddc97', orange: '#ffb454', red: '#ff5d73', purple: '#b392f0', gray: '#8fa0b8', teal: '#4dd0e1', white: '#e6edf6' };
  let uid = 0;

  function niceTicks(lo, hi, n) {
    const span = hi - lo || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), norm = raw / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const out = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9 * step; v += step) out.push(parseFloat(v.toPrecision(12)));
    return out;
  }
  const tickLabel = v => (Math.abs(v) < 1e-12 ? '0' : Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-2) ? v.toExponential(0).replace('e+', 'e') : String(parseFloat(v.toPrecision(4))));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  function autoY(S, x0, x1, extra, robust) {
    const vals = [];
    S.forEach(s => { for (let i = 0; i < s.x.length; i++) { const x = s.x[i], y = s.y[i]; if (x >= x0 && x <= x1 && isFinite(y)) vals.push(y); } });
    (extra || []).forEach(v => vals.push(v));
    if (!vals.length) return [-1, 1];
    let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (robust && vals.length > 20) {
      const sorted = vals.slice().sort((a, b) => a - b);
      const p05 = sorted[Math.floor(0.05 * (sorted.length - 1))], p95 = sorted[Math.ceil(0.95 * (sorted.length - 1))];
      const spread = p95 - p05;
      if (spread > 0 && hi - lo > 40 * spread) { lo = Math.max(lo, p05 - 1.5 * spread); hi = Math.min(hi, p95 + 1.5 * spread); }
    }
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    const pad = 0.07 * (hi - lo);
    return [lo - pad, hi + pad];
  }

  /* cfg: series[{x,y,color,dash,w,label}], xlim, ylim, xlabel, ylabel, height, hlines[{y,color,dash,label}], vlines[{x,color,dash,label}], robust, legend */
  function linePlot(el, cfg) {
    const W = 680, H = cfg.height || 290, m = { l: 58, r: 16, t: 14, b: 44 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b, id = 'c' + ++uid;
    const S = (cfg.series || []).filter(s => s && s.x && s.x.length);
    let x0 = Infinity, x1 = -Infinity;
    S.forEach(s => { for (let i = 0; i < s.x.length; i++) { const v = s.x[i]; if (isFinite(v)) { if (v < x0) x0 = v; if (v > x1) x1 = v; } } });
    if (cfg.xlim) { x0 = cfg.xlim[0]; x1 = cfg.xlim[1]; }
    if (!(x1 > x0)) { x0 = 0; x1 = 1; }
    let y0, y1;
    if (cfg.ylim) { y0 = cfg.ylim[0]; y1 = cfg.ylim[1]; }
    else { const r = autoY(S, x0, x1, (cfg.hlines || []).map(h => h.y), cfg.robust !== false); y0 = r[0]; y1 = r[1]; }
    const X = v => m.l + ((v - x0) / (x1 - x0)) * pw;
    const Y = v => Math.max(-1e5, Math.min(1e5, m.t + (1 - (v - y0) / (y1 - y0)) * ph));
    const xt = niceTicks(x0, x1, 7), yt = niceTicks(y0, y1, 6);
    let svg = `<svg viewBox="0 0 ${W} ${H}" class="plot-svg" role="img"><defs><clipPath id="${id}"><rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}"/></clipPath></defs>`;
    svg += `<rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" class="plot-bg"/>`;
    xt.forEach(v => { svg += `<line x1="${X(v)}" y1="${m.t}" x2="${X(v)}" y2="${m.t + ph}" class="grid"/><text x="${X(v)}" y="${m.t + ph + 16}" class="tick" text-anchor="middle">${tickLabel(v)}</text>`; });
    yt.forEach(v => { svg += `<line x1="${m.l}" y1="${Y(v)}" x2="${m.l + pw}" y2="${Y(v)}" class="grid"/><text x="${m.l - 7}" y="${Y(v) + 4}" class="tick" text-anchor="end">${tickLabel(v)}</text>`; });
    if (y0 < 0 && y1 > 0) svg += `<line x1="${m.l}" y1="${Y(0)}" x2="${m.l + pw}" y2="${Y(0)}" class="axis0"/>`;
    if (x0 < 0 && x1 > 0) svg += `<line x1="${X(0)}" y1="${m.t}" x2="${X(0)}" y2="${m.t + ph}" class="axis0"/>`;
    svg += `<g clip-path="url(#${id})">`;
    (cfg.hlines || []).forEach(h => { svg += `<line x1="${m.l}" y1="${Y(h.y)}" x2="${m.l + pw}" y2="${Y(h.y)}" stroke="${h.color || COLORS.gray}" stroke-width="1.2" stroke-dasharray="${h.dash || '2 4'}"/>`; });
    (cfg.vlines || []).forEach(v => { svg += `<line x1="${X(v.x)}" y1="${m.t}" x2="${X(v.x)}" y2="${m.t + ph}" stroke="${v.color || COLORS.gray}" stroke-width="1.2" stroke-dasharray="${v.dash || '5 4'}"/>`; });
    S.forEach(s => {
      let d = '', pen = false;
      for (let i = 0; i < s.x.length; i++) {
        if (!isFinite(s.y[i]) || !isFinite(s.x[i])) { pen = false; continue; }
        d += (pen ? 'L' : 'M') + X(s.x[i]).toFixed(1) + ' ' + Y(s.y[i]).toFixed(1);
        pen = true;
      }
      svg += `<path d="${d}" fill="none" stroke="${s.color || COLORS.blue}" stroke-width="${s.w || 2.2}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
    });
    svg += '</g>';
    (cfg.vlines || []).forEach(v => { if (v.label) svg += `<text x="${X(v.x) + 4}" y="${m.t + 12}" class="tick" fill="${v.color || COLORS.gray}">${esc(v.label)}</text>`; });
    svg += `<rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" fill="none" class="frame"/>`;
    if (cfg.xlabel) svg += `<text x="${m.l + pw / 2}" y="${H - 6}" class="axlabel" text-anchor="middle">${esc(cfg.xlabel)}</text>`;
    if (cfg.ylabel) svg += `<text transform="translate(14 ${m.t + ph / 2}) rotate(-90)" class="axlabel" text-anchor="middle">${esc(cfg.ylabel)}</text>`;
    svg += `<g class="cursor" style="display:none"><line y1="${m.t}" y2="${m.t + ph}" class="cursor-line"/></g>`;
    svg += '</svg>';
    let legend = '';
    if (cfg.legend !== false) {
      const items = S.filter(s => s.label).map(s => `<span class="lg"><i style="background:${s.color || COLORS.blue};${s.dash ? 'opacity:.75' : ''}"></i>${esc(s.label)}</span>`);
      if (items.length) legend = `<div class="legend">${items.join('')}</div>`;
    }
    el.classList.add('plot');
    el.innerHTML = legend + svg + '<div class="tip" hidden></div>';
    const sv = el.querySelector('svg'), tip = el.querySelector('.tip'), cur = sv.querySelector('.cursor'), cl = cur.querySelector('line');
    sv.addEventListener('pointermove', ev => {
      const r = sv.getBoundingClientRect(), px = ((ev.clientX - r.left) / r.width) * W;
      if (px < m.l || px > m.l + pw) { cur.style.display = 'none'; tip.hidden = true; return; }
      const xv = x0 + ((px - m.l) / pw) * (x1 - x0);
      let html = `<b>${cfg.xname || 't'} = ${CL.fmt(xv, 3)}</b>`;
      cl.setAttribute('x1', px); cl.setAttribute('x2', px);
      cur.querySelectorAll('circle').forEach(c => c.remove());
      S.forEach(s => {
        let lo = 0, hi = s.x.length - 1;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (s.x[mid] < xv) lo = mid; else hi = mid; }
        const i = Math.abs(s.x[lo] - xv) < Math.abs(s.x[hi] - xv) ? lo : hi, yv = s.y[i];
        if (!s.label || !isFinite(yv)) return;
        html += `<div><i style="background:${s.color || COLORS.blue}"></i>${esc(s.label)}: ${CL.fmt(yv, 4)}</div>`;
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', X(s.x[i])); c.setAttribute('cy', Y(yv)); c.setAttribute('r', 3.5); c.setAttribute('fill', s.color || COLORS.blue);
        cur.appendChild(c);
      });
      cur.style.display = '';
      tip.innerHTML = html; tip.hidden = false;
      const left = (px / W) * r.width;
      tip.style.left = (left > r.width * 0.6 ? left - tip.offsetWidth - 14 : left + 14) + 'px';
      tip.style.top = '28px';
    });
    sv.addEventListener('pointerleave', () => { cur.style.display = 'none'; tip.hidden = true; });
  }

  /* s-plane: poles (x) and zeros (o). cfg: poles[{p:{re,im}}], zeros, xlim, ylim, onPick(sigma,omega), marks[{re,im,color}], height */
  function splane(el, cfg) {
    const W = 440, H = cfg.height || 300, m = { l: 40, r: 12, t: 12, b: 32 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const pts = [].concat(cfg.poles || [], cfg.zeros || []).map(c => c.p || c);
    let L = 1;
    pts.forEach(p => { L = Math.max(L, Math.abs(p.re) * 1.25 + 0.5, Math.abs(p.im) * 1.25 + 0.5); });
    const xl = cfg.xlim || [-L * 1.15, L * 0.75], yl = cfg.ylim || [-L, L];
    const X = v => m.l + ((v - xl[0]) / (xl[1] - xl[0])) * pw, Y = v => m.t + (1 - (v - yl[0]) / (yl[1] - yl[0])) * ph;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="plot-svg splane" role="img">`;
    s += `<rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" class="plot-bg"/>`;
    s += `<rect x="${m.l}" y="${m.t}" width="${Math.max(0, X(0) - m.l)}" height="${ph}" fill="rgba(61,220,151,.07)"/>`;
    s += `<rect x="${X(0)}" y="${m.t}" width="${Math.max(0, m.l + pw - X(0))}" height="${ph}" fill="rgba(255,93,115,.08)"/>`;
    niceTicks(xl[0], xl[1], 6).forEach(v => { s += `<line x1="${X(v)}" y1="${m.t}" x2="${X(v)}" y2="${m.t + ph}" class="grid"/><text x="${X(v)}" y="${m.t + ph + 15}" class="tick" text-anchor="middle">${tickLabel(v)}</text>`; });
    niceTicks(yl[0], yl[1], 6).forEach(v => { s += `<line x1="${m.l}" y1="${Y(v)}" x2="${m.l + pw}" y2="${Y(v)}" class="grid"/><text x="${m.l - 6}" y="${Y(v) + 4}" class="tick" text-anchor="end">${tickLabel(v)}</text>`; });
    s += `<line x1="${X(0)}" y1="${m.t}" x2="${X(0)}" y2="${m.t + ph}" class="axis0" stroke-width="1.8"/><line x1="${m.l}" y1="${Y(0)}" x2="${m.l + pw}" y2="${Y(0)}" class="axis0"/>`;
    s += `<text x="${m.l + pw - 4}" y="${Y(0) - 6}" class="tick" text-anchor="end">Re(s)</text><text x="${X(0) + 6}" y="${m.t + 12}" class="tick">jω</text>`;
    s += `<text x="${m.l + 8}" y="${m.t + ph - 8}" class="tick" fill="#3ddc97">stable (LHP)</text><text x="${m.l + pw - 8}" y="${m.t + ph - 8}" class="tick" text-anchor="end" fill="#ff5d73">unstable (RHP)</text>`;
    (cfg.zeros || []).forEach(z => { const p = z.p || z; s += `<circle cx="${X(p.re)}" cy="${Y(p.im)}" r="6" fill="none" stroke="${COLORS.green}" stroke-width="2"/>`; if (Math.abs(p.im) > 1e-9 && !(cfg.zeros || []).some(o => (o.p || o) !== p && Math.abs((o.p || o).im + p.im) < 1e-9)) s += `<circle cx="${X(p.re)}" cy="${Y(-p.im)}" r="6" fill="none" stroke="${COLORS.green}" stroke-width="2"/>`; });
    (cfg.poles || []).forEach(c => {
      const p = c.p || c, col = p.re > 1e-7 ? COLORS.red : p.re > -1e-7 ? COLORS.orange : COLORS.blue;
      const draw = (yy) => `<path d="M${X(p.re) - 6} ${Y(yy) - 6}L${X(p.re) + 6} ${Y(yy) + 6}M${X(p.re) - 6} ${Y(yy) + 6}L${X(p.re) + 6} ${Y(yy) - 6}" stroke="${col}" stroke-width="2.6" stroke-linecap="round"/>`;
      s += draw(p.im);
      if (c.p && p.im > 1e-9 && !(cfg.poles || []).some(o => o.p && o.p.im < -1e-9)) s += draw(-p.im);
      if (c.m > 1) s += `<text x="${X(p.re) + 9}" y="${Y(p.im) - 8}" class="tick" fill="${col}">×${c.m}</text>`;
    });
    s += `<rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" fill="none" class="frame"/></svg>`;
    el.classList.add('plot');
    el.innerHTML = s;
    if (cfg.onPick) {
      const sv = el.querySelector('svg');
      sv.style.cursor = 'crosshair';
      const pick = ev => {
        const r = sv.getBoundingClientRect();
        const px = ((ev.clientX - r.left) / r.width) * W, py = ((ev.clientY - r.top) / r.height) * H;
        const re = xl[0] + ((px - m.l) / pw) * (xl[1] - xl[0]), im = yl[0] + (1 - (py - m.t) / ph) * (yl[1] - yl[0]);
        cfg.onPick(Math.max(xl[0], Math.min(xl[1], re)), Math.max(yl[0], Math.min(yl[1], im)));
      };
      let down = false;
      sv.addEventListener('pointerdown', ev => { down = true; sv.setPointerCapture(ev.pointerId); pick(ev); });
      sv.addEventListener('pointermove', ev => { if (down) pick(ev); });
      sv.addEventListener('pointerup', () => { down = false; });
    }
  }

  CL.COLORS = COLORS;
  CL.linePlot = linePlot;
  CL.splane = splane;
})(typeof globalThis !== 'undefined' ? globalThis : this);
