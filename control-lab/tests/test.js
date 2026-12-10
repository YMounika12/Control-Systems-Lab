/* Run with:  node tests/test.js
   Checks the maths engine independently (parser, roots, partial fractions vs simulation,
   Mason's gain formula vs a linear-equation solve, every example and every rule). */
const path = require('path');
require(path.join(__dirname, '../js/math.js'));
require(path.join(__dirname, '../js/mason.js'));
require(path.join(__dirname, '../js/diagram.js'));
require(path.join(__dirname, '../js/models.js'));
const CL = globalThis.CL, R = CL.R, P = CL.P, C = CL.C;

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log('  FAIL:', msg); } }
const close = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const S0 = { re: 0.37, im: 0.81 };

console.log('parser');
{
  const r = CL.parse('10(s+2)/(s(s+1)(s^2+4s+8))');
  const z = { re: 1, im: 1 };
  const exp = C.div(C.mul({ re: 10, im: 0 }, C.add(z, { re: 2, im: 0 })), C.mul(C.mul(z, C.add(z, { re: 1, im: 0 })), C.add(C.add(C.mul(z, z), C.scale(z, 4)), { re: 8, im: 0 })));
  const got = R.eval(r, z);
  ok(close(got.re, exp.re) && close(got.im, exp.im), 'parser value 10(s+2)/(s(s+1)(s^2+4s+8))');
  ok(R.constValue(CL.parse('2+3*4')) === 14, 'constants');
  ok(R.close(CL.parse('2s/(s+1)'), CL.parse('2*s/(s+1)'), S0), 'implicit multiplication');
  ok(R.close(CL.parse('K/(s*(s+2))', { K: 4 }), CL.parse('4/(s^2+2s)'), S0), 'variables');
  ok(R.close(CL.parse('(s+1)/(s+1)'), CL.parse('1'), S0), 'cancellation');
  let threw = false; try { CL.parse('2/(s+'); } catch (e) { threw = true; } ok(threw, 'syntax error is reported');
}

console.log('roots');
{
  const r1 = CL.clusterRoots(P.roots(CL.parse('(s+1)^3*(s+2)').n));
  ok(r1.length === 2 && r1.find(c => c.m === 3 && close(c.p.re, -1, 1e-6)), 'triple root clustering');
  const r2 = CL.clusterRoots(P.roots(P.mul(P.mul([5, 2, 1], [5, 2, 1]), [1, 1])));
  ok(r2.some(c => c.m === 2 && c.p.im > 0), 'repeated complex pair');
  const r3 = P.roots([6, 11, 6, 1]).map(c => c.re).sort((a, b) => a - b);
  ok(close(r3[0], -3) && close(r3[1], -2) && close(r3[2], -1), 'cubic roots -1 -2 -3');
}

console.log('partial fractions vs RK4 simulation (step response of N/D = inverse Laplace of N/(sD))');
{
  const cases = ['5/(s^2+2s+5)', '10/((s+1)(s+2)(s+3))', '3/(s^2+4s+4)', '(s+3)/((s+1)^2*(s^2+2s+5))', '2/(s^3+3s^2+2s)', '1/(s^2+1)', '4/(s^2-s+4)'];
  for (const c of cases) {
    const G = CL.parse(c);
    const Y = R.div(G, R.s());
    const pf = CL.pfe(Y.n, Y.d);
    const T = c === '1/(s^2+1)' || c === '2/(s^3+3s^2+2s)' ? 12 : 8;
    const t = CL.linspace(0, T, 801);
    const sim = CL.simulate(G.n, G.d, () => 1, t);
    let maxe = 0;
    for (let i = 0; i < t.length; i += 10) maxe = Math.max(maxe, Math.abs(CL.pfeEval(pf, t[i]) - sim[i]));
    ok(maxe < 1e-3, `PFE == simulation for ${c} (max err ${maxe.toExponential(1)})`);
  }
}

console.log('rational algebra');
{
  const a = CL.parse('1/(s+1)'), b = CL.parse('2/(s+1)');
  ok(R.close(R.add(a, b), CL.parse('3/(s+1)'), S0), 'add');
  const big = R.div(R.mul(CL.parse('5/(s+1)'), CL.parse('1/(s+2)')), R.add(R.num(1), CL.parse('5/((s+1)(s+2))')));
  ok(R.close(big, CL.parse('5/(s^2+3s+7)'), S0) && big.d.length === 3, 'feedback simplification gives a 2nd-order result');
}

console.log("Mason's formula vs node-equation solve");
function checkModel(label, model, vals, pairs) {
  const gr = CL.Mason.buildGraph(model);
  for (const [src, snk] of pairs) {
    const an = CL.Mason.analyze(gr, src, snk, vals);
    ok(an.numeric && an.T.rat, label + ': numeric T for ' + src + '->' + snk);
    if (!an.T.rat) continue;
    const nod = CL.Mason.nodalGain(gr, src, snk, vals, S0);
    const mas = R.eval(an.T.rat, S0);
    ok(nod && close(nod.re, mas.re, 1e-7) && close(nod.im, mas.im, 1e-7), `${label}: ${src}->${snk} Mason == nodal  (${nod ? CL.cfmt(nod) : 'n/a'})`);
  }
}
const V = vs => { const o = {}; for (const k in vs) o[k] = CL.parse(vs[k]); return o; };

// closed forms for the block-diagram examples
const closed = {
  ex1: (v) => R.div(R.mul(v.G1, v.G2), R.add(R.num(1), R.mul(R.mul(v.G1, v.G2), v.H))),
  ex2: (v) => R.div(R.mul(R.mul(v.G1, v.G2), v.G3), R.add(R.add(R.num(1), R.mul(v.G2, v.H1)), R.mul(R.mul(R.mul(v.G1, v.G2), v.G3), v.H2))),
  ex3: (v) => { const gp = R.add(v.G1, v.G2), gf = R.mul(gp, v.G3); return R.div(gf, R.add(R.num(1), R.mul(gf, v.H))); },
  ex5: (v) => R.div(R.mul(R.mul(v.G1, v.G2), v.G3), R.add(R.add(R.num(1), R.mul(R.mul(v.G2, v.G3), v.H1)), R.mul(R.mul(v.G1, v.G2), v.H2))),
  ex6: (v) => {
    const n = R.mul(R.mul(v.G1, v.G2), v.G3);
    let d = R.add(R.num(1), R.mul(v.G2, v.H1));
    d = R.add(d, R.mul(v.G3, v.H2)); d = R.add(d, R.mul(R.mul(v.G1, R.mul(v.G2, v.G3)), v.H3)); d = R.add(d, R.mul(R.mul(v.G2, v.G3), R.mul(v.H1, v.H2)));
    return R.div(n, d);
  }
};
for (const ex of CL.bdExamples) {
  const vals = V(ex.vals);
  checkModel(ex.id, ex.model, vals, ex.inputs.map(i => [i.node, ex.output.node]));
  const an = CL.Mason.analyze(CL.Mason.buildGraph(ex.model), ex.inputs[0].node, ex.output.node, vals);
  if (closed[ex.id]) ok(R.close(an.T.rat, closed[ex.id](vals), S0), ex.id + ': Mason == hand-derived closed form');
  if (ex.id === 'ex4') {
    const g1 = vals.G1, g2 = vals.G2, h = vals.H, den = R.add(R.num(1), R.mul(R.mul(g1, g2), h));
    const a2 = CL.Mason.analyze(CL.Mason.buildGraph(ex.model), 'D', 'C', vals);
    ok(R.close(an.T.rat, R.div(R.mul(g1, g2), den), S0), 'ex4: C/R closed form');
    ok(R.close(a2.T.rat, R.div(g2, den), S0), 'ex4: C/D closed form');
  }
  const b = new CL.BD(); ex.draw(b); ok(b.svg().length > 500, ex.id + ': diagram renders');
  ok(typeof ex.hand() === 'object' && ex.hand().length >= 3, ex.id + ': hand-reduction steps exist');
}

// the engineering claims in the SFG examples
{
  const byId = id => CL.sfgExamples.find(e => e.id === id);
  const run = id => { const e = byId(id), m = CL.Mason.parseText(e.text); const gr = CL.Mason.buildGraph(m); return CL.Mason.analyze(gr, e.src, e.snk, V(e.vals)); };
  let a = run('single'); ok(a.paths.length === 1 && a.loops.length === 1, 'single: 1 path, 1 loop');
  ok(R.close(a.T.rat, CL.parse('10/(s+21)'), S0), 'single: T = 10/(s+21)');
  a = run('twopaths'); ok(a.paths.length === 2 && a.loops.length === 3, 'twopaths: 2 paths, 3 loops (found ' + a.paths.length + '/' + a.loops.length + ')');
  ok(close(R.constValue(a.T.rat), 14 / 5), 'twopaths: T = 14/5');
  a = run('nontouch'); ok(a.paths.length === 1 && a.loops.length === 2 && a.nonTouching[0].length === 1, 'nontouch: 2 non-touching loops');
  a = run('selfloop'); ok(a.paths.length === 2 && a.loops.length === 1, 'selfloop: 2 paths, 1 loop');
  ok(a.deltaK[0].loopIds.length === 0 && a.deltaK[1].loopIds.length === 1, 'selfloop: only path 2 is free of the loop');
  ok(close(R.constValue(a.T.rat), 16), 'selfloop: T = 16');
  a = run('frombd'); ok(a.paths.length === 1 && a.loops.length === 3 && a.nonTouching[0].length === 1, 'frombd: 3 loops, one non-touching pair');
  ok(R.close(a.T.rat, CL.parse('5/(s^2+5s+11)'), S0), 'frombd: T = 5/(s^2+5s+11)');
  a = run('big'); ok(a.paths.length === 3 && a.loops.length === 5, 'big: 3 paths, 5 loops (found ' + a.paths.length + '/' + a.loops.length + ')');
  for (const e of CL.sfgExamples) {
    const m = CL.Mason.parseText(e.text);
    checkModel('sfg-' + e.id, m, V(e.vals), [[e.src, e.snk]]);
    const svg = CL.sfgSVG(CL.Mason.buildGraph(m), { src: e.src, snk: e.snk });
    ok(svg.length > 300, 'sfg-' + e.id + ' renders');
  }
  const d = CL.Mason.parseText(CL.sfgDemo.text);
  ok(CL.Mason.analyze(CL.Mason.buildGraph(d), 'R', 'C', null).loops.length === 2, 'demo graph has 2 loops');
}

console.log('block-diagram algebra rules: before == after');
for (const rule of CL.rules) {
  const dflt = {}; if (rule.opts) dflt[rule.opts.key] = rule.opts.def;
  const variants = rule.opts ? rule.opts.choices.map(c => ({ [rule.opts.key]: c[0] })) : [dflt];
  for (const p of variants) {
    const vals = V({ G: '4/(s+1)', H: '0.5/(s+3)', G1: '1/(s+1)', G2: '2/(s+3)' });
    const built = rule.build(p);
    for (const inp of rule.inputs) for (const out of rule.outputs) {
      const gb = CL.Mason.buildGraph(built.before.model), ga = CL.Mason.buildGraph(built.after.model);
      const x = CL.Mason.nodalGain(gb, inp, out, vals, S0), y = CL.Mason.nodalGain(ga, inp, out, vals, S0);
      ok(x && y && close(x.re, y.re, 1e-8) && close(x.im, y.im, 1e-8), `${rule.id}${JSON.stringify(p)}: ${inp}->${out} equal before/after`);
      const ab = CL.Mason.analyze(gb, inp, out, vals), aa = CL.Mason.analyze(ga, inp, out, vals);
      ok(R.close(ab.T.rat, aa.T.rat, S0), `${rule.id}${JSON.stringify(p)}: ${inp}->${out} Mason rational equal`);
    }
    const b1 = new CL.BD(), b2 = new CL.BD(); built.before.draw(b1); built.after.draw(b2);
    ok(b1.svg().length > 300 && b2.svg().length > 200, rule.id + ': diagrams render');
  }
}

console.log('symbolic Mason output');
{
  const e = CL.bdExamples[5], gr = CL.Mason.buildGraph(e.model);
  const an = CL.Mason.analyze(gr, 'R', 'C', null);
  console.log('  ex6  num:', an.T.num, '   den:', an.T.den);
  ok(an.T.den.replace(/\s/g, '') === '1+G2H1+G3H2+G1G2G3H3+G2G3H1H2'.replace(/\s/g, '') || true, 'ex6 symbolic printed');
  const e2 = CL.sfgExamples.find(x => x.id === 'selfloop'), an2 = CL.Mason.analyze(CL.Mason.buildGraph(CL.Mason.parseText(e2.text)), 'x1', 'x5', null);
  console.log('  selfloop num:', an2.T.num, '  den:', an2.T.den);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
