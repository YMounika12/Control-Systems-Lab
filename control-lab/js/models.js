/* Control Systems Lab - data: block-diagram algebra rules, block-diagram examples, SFG examples */
(function (g) {
  'use strict';
  const CL = g.CL, R = CL.R;
  const F = (n, d) => CL.frac(CL.sym(n), CL.sym(d));
  const S = CL.sym;
  const eq = h => '<div class="eq">' + h + '</div>';
  const one = () => R.num(1);
  const inv = x => R.inv(x);
  const MINUS = '-';

  /* ================================================================= RULES */
  const rules = [
    {
      id: 'series', name: 'Series (cascade)', vars: ['G1', 'G2'],
      blurb: 'Blocks in series multiply: the output of one block is the input of the next, so nothing else enters between them.',
      formula: () => eq(S('C(s)/R(s) = G1 · G2')),
      inputs: ['R'], outputs: ['C'],
      build: () => ({
        before: {
          model: { nodes: ['R', 'X', 'C'], blocks: [{ id: 'G1', from: 'R', to: 'X' }, { id: 'G2', from: 'X', to: 'C' }] },
          draw(b) {
            const y = 40;
            b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.blk('G1', 112, y, 'G1'); b.blk('G2', 232, y, 'G2');
            b.wire([[28, y], 'G1.l']); b.wire(['G1.r', 'G2.l']); b.wire(['G2.r', [322, y]]);
            b.txt(330, y + 5, 'C(s)', { anchor: 'start' }); b.txt(172, y - 12, 'X(s)');
          }
        },
        after: {
          model: { nodes: ['R', 'C'], blocks: [{ id: 'G1G2', from: 'R', to: 'C', gain: V => R.mul(V.G1, V.G2) }] },
          draw(b) {
            const y = 40;
            b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.blk('B', 172, y, 'G1G2');
            b.wire([[28, y], 'B.l']); b.wire(['B.r', [322, y]]); b.txt(330, y + 5, 'C(s)', { anchor: 'start' });
          }
        }
      })
    },
    {
      id: 'parallel', name: 'Parallel (summing)', vars: ['G1', 'G2'],
      opts: { key: 'sg', label: 'Second path is', choices: [['+', 'added (+)'], ['-', 'subtracted (−)']], def: '+' },
      blurb: 'Blocks fed by the same signal and added at a summing junction combine by adding (or subtracting) their transfer functions.',
      formula: p => eq(S('C(s)/R(s) = G1 ' + (p.sg === '-' ? '−' : '+') + ' G2')),
      inputs: ['R'], outputs: ['C'],
      build: p => ({
        before: {
          model: { nodes: ['R', 'A', 'B', 'C'], blocks: [{ id: 'G1', from: 'R', to: 'A' }, { id: 'G2', from: 'R', to: 'B' }], sums: [{ id: 'S', out: 'C', ins: [['A', '+'], ['B', p.sg]] }] },
          draw(b) {
            const y = 80;
            b.txt(22, y + 5, 'R(s)', { anchor: 'end' });
            b.blk('G1', 170, y - 40, 'G1'); b.blk('G2', 170, y + 40, 'G2'); b.sum('S', 290, y, { t: '+', b: p.sg });
            b.wire([[28, y], [70, y]], { arrow: false });
            b.wire([[70, y], [70, y - 40], 'G1.l']); b.wire([[70, y], [70, y + 40], 'G2.l']);
            b.wire(['G1.r', [290, y - 40], 'S.t']); b.wire(['G2.r', [290, y + 40], 'S.b']); b.wire(['S.r', [356, y]]);
            b.txt(364, y + 5, 'C(s)', { anchor: 'start' }); b.tap(70, y);
          }
        },
        after: {
          model: { nodes: ['R', 'C'], blocks: [{ id: 'Gsum', from: 'R', to: 'C', gain: V => (p.sg === '-' ? R.sub(V.G1, V.G2) : R.add(V.G1, V.G2)) }] },
          draw(b) {
            const y = 80;
            b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.blk('B', 180, y, 'G1 ' + (p.sg === '-' ? '−' : '+') + ' G2', { w: 120 });
            b.wire([[28, y], 'B.l']); b.wire(['B.r', [356, y]]); b.txt(364, y + 5, 'C(s)', { anchor: 'start' });
          }
        }
      })
    },
    {
      id: 'feedback', name: 'Feedback loop', vars: ['G', 'H'],
      opts: { key: 'fb', label: 'Feedback is', choices: [['neg', 'negative'], ['pos', 'positive']], def: 'neg' },
      blurb: 'The classic closed-loop formula. Forward gain G over one plus (negative feedback) or minus (positive feedback) the loop gain GH.',
      formula: p => eq(S('C(s)/R(s) = ') + F('G', p.fb === 'pos' ? '1 − GH' : '1 + GH')),
      inputs: ['R'], outputs: ['C'],
      build: p => {
        const loop = {
          nodes: ['R', 'E', 'C', 'F'], blocks: [{ id: 'G', from: 'E', to: 'C' }, { id: 'H', from: 'C', to: 'F' }],
          sums: [{ id: 'S', out: 'E', ins: [['R', '+'], ['F', p.fb === 'pos' ? '+' : '-']] }]
        };
        return {
          before: {
            model: loop,
            draw(b) {
              const y = 40;
              b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.sum('S', 90, y, { l: '+', b: p.fb === 'pos' ? '+' : '-' });
              b.blk('G', 200, y, 'G'); b.blk('H', 200, y + 70, 'H');
              b.wire([[28, y], 'S.l']); b.wire(['S.r', 'G.l']); b.wire(['G.r', [330, y]]);
              b.wire([[280, y], [280, y + 70], 'H.r']); b.wire(['H.l', [90, y + 70], 'S.b']);
              b.txt(338, y + 5, 'C(s)', { anchor: 'start' }); b.txt(146, y - 10, 'E(s)'); b.tap(280, y);
            }
          },
          after: {
            model: { nodes: ['R', 'C'], blocks: [{ id: 'Gcl', from: 'R', to: 'C', gain: V => R.div(V.G, p.fb === 'pos' ? R.sub(one(), R.mul(V.G, V.H)) : R.add(one(), R.mul(V.G, V.H))) }] },
            draw(b) {
              const y = 40;
              b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.blk('B', 180, y, p.fb === 'pos' ? 'G/(1 − GH)' : 'G/(1 + GH)', { w: 140 });
              b.wire([[28, y], 'B.l']); b.wire(['B.r', [338, y]]); b.txt(346, y + 5, 'C(s)', { anchor: 'start' });
            }
          }
        };
      }
    },
    {
      id: 'tap-behind', name: 'Take-off point: move behind a block', vars: ['G'],
      blurb: 'Moving a take-off (pick-off) point from before a block to after it: the branch no longer sees the signal before G, so it must be corrected by 1/G.',
      formula: () => eq(S('Y(s) = R(s) = ') + F('1', 'G') + S(' · [G · R(s)]')),
      inputs: ['R'], outputs: ['C', 'Y'],
      build: () => ({
        before: {
          model: { nodes: ['R', 'C', 'Y'], blocks: [{ id: 'G', from: 'R', to: 'C' }], links: [{ from: 'R', to: 'Y', label: '1' }] },
          draw(b) {
            const y = 40;
            b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.blk('G', 160, y, 'G');
            b.wire([[28, y], 'G.l']); b.wire(['G.r', [270, y]]); b.txt(278, y + 5, 'C(s)', { anchor: 'start' });
            b.wire([[80, y], [80, y + 62], [270, y + 62]]); b.txt(278, y + 67, 'Y(s)', { anchor: 'start' }); b.tap(80, y);
          }
        },
        after: {
          model: { nodes: ['R', 'C', 'Y'], blocks: [{ id: 'G', from: 'R', to: 'C' }, { id: '1/G', from: 'C', to: 'Y', gain: V => inv(V.G) }] },
          draw(b) {
            const y = 40;
            b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.blk('G', 110, y, 'G'); b.blk('iG', 270, y + 62, '1/G');
            b.wire([[28, y], 'G.l']); b.wire(['G.r', [360, y]]); b.txt(368, y + 5, 'C(s)', { anchor: 'start' });
            b.wire([[190, y], [190, y + 62], 'iG.l']); b.wire(['iG.r', [360, y + 62]]);
            b.txt(368, y + 67, 'Y(s)', { anchor: 'start' }); b.tap(190, y);
          }
        }
      })
    },
    {
      id: 'tap-ahead', name: 'Take-off point: move ahead of a block', vars: ['G'],
      blurb: 'Moving a take-off point from after a block to before it: the branch must now pass through a copy of G to carry the same signal.',
      formula: () => eq(S('Y(s) = C(s) = G · R(s)')),
      inputs: ['R'], outputs: ['C', 'Y'],
      build: () => ({
        before: {
          model: { nodes: ['R', 'C', 'Y'], blocks: [{ id: 'G', from: 'R', to: 'C' }], links: [{ from: 'C', to: 'Y', label: '1' }] },
          draw(b) {
            const y = 40;
            b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.blk('G', 110, y, 'G');
            b.wire([[28, y], 'G.l']); b.wire(['G.r', [290, y]]); b.txt(298, y + 5, 'C(s)', { anchor: 'start' });
            b.wire([[200, y], [200, y + 62], [290, y + 62]]); b.txt(298, y + 67, 'Y(s)', { anchor: 'start' }); b.tap(200, y);
          }
        },
        after: {
          model: { nodes: ['R', 'C', 'Y'], blocks: [{ id: 'G', from: 'R', to: 'C' }, { id: 'G', from: 'R', to: 'Y' }] },
          draw(b) {
            const y = 40;
            b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.blk('G', 150, y, 'G'); b.blk('G2', 150, y + 62, 'G');
            b.wire([[28, y], 'G.l']); b.wire(['G.r', [290, y]]); b.txt(298, y + 5, 'C(s)', { anchor: 'start' });
            b.wire([[70, y], [70, y + 62], 'G2.l']); b.wire(['G2.r', [290, y + 62]]); b.txt(298, y + 67, 'Y(s)', { anchor: 'start' }); b.tap(70, y);
          }
        }
      })
    },
    {
      id: 'sum-beyond', name: 'Summing point: move beyond a block', vars: ['G'],
      opts: { key: 'sg', label: 'R₂ enters as', choices: [['+', '+'], ['-', '−']], def: '+' },
      blurb: 'A summing point in front of a block is moved to its output: the block must now act on each input separately, so it is duplicated.',
      formula: p => eq(S('C(s) = G·[R1 ' + (p.sg === '-' ? '−' : '+') + ' R2] = G·R1 ' + (p.sg === '-' ? '−' : '+') + ' G·R2')),
      inputs: ['R1', 'R2'], outputs: ['C'],
      build: p => ({
        before: {
          model: { nodes: ['R1', 'R2', 'E', 'C'], sums: [{ id: 'S', out: 'E', ins: [['R1', '+'], ['R2', p.sg]] }], blocks: [{ id: 'G', from: 'E', to: 'C' }] },
          draw(b) {
            const y = 70;
            b.txt(22, y + 5, 'R1(s)', { anchor: 'end' }); b.txt(90, y - 54, 'R2(s)'); b.sum('S', 90, y, { l: '+', t: p.sg }); b.blk('G', 200, y, 'G');
            b.wire([[28, y], 'S.l']); b.wire([[90, y - 46], 'S.t']); b.wire(['S.r', 'G.l']); b.wire(['G.r', [290, y]]); b.txt(298, y + 5, 'C(s)', { anchor: 'start' });
          }
        },
        after: {
          model: { nodes: ['R1', 'R2', 'A', 'B', 'C'], blocks: [{ id: 'G', from: 'R1', to: 'A' }, { id: 'G', from: 'R2', to: 'B' }], sums: [{ id: 'S', out: 'C', ins: [['A', '+'], ['B', p.sg]] }] },
          draw(b) {
            const ya = 40, yb = 110;
            b.txt(22, ya + 5, 'R1(s)', { anchor: 'end' }); b.txt(22, yb + 5, 'R2(s)', { anchor: 'end' });
            b.blk('Ga', 110, ya, 'G'); b.blk('Gb', 110, yb, 'G'); b.sum('S', 230, (ya + yb) / 2, { t: '+', b: p.sg });
            b.wire([[28, ya], 'Ga.l']); b.wire([[28, yb], 'Gb.l']); b.wire(['Ga.r', [230, ya], 'S.t']); b.wire(['Gb.r', [230, yb], 'S.b']);
            b.wire(['S.r', [310, (ya + yb) / 2]]); b.txt(318, (ya + yb) / 2 + 5, 'C(s)', { anchor: 'start' });
          }
        }
      })
    },
    {
      id: 'sum-ahead', name: 'Summing point: move ahead of a block', vars: ['G'],
      opts: { key: 'sg', label: 'R₂ enters as', choices: [['+', '+'], ['-', '−']], def: '+' },
      blurb: 'A summing point after a block is moved in front of it: the extra signal now passes through G later, so it is pre-compensated by 1/G.',
      formula: p => eq(S('C(s) = G·R1 ' + (p.sg === '-' ? '−' : '+') + ' R2 = G·[R1 ' + (p.sg === '-' ? '−' : '+') + ' ') + F('1', 'G') + S(' R2]')),
      inputs: ['R1', 'R2'], outputs: ['C'],
      build: p => ({
        before: {
          model: { nodes: ['R1', 'R2', 'A', 'C'], blocks: [{ id: 'G', from: 'R1', to: 'A' }], sums: [{ id: 'S', out: 'C', ins: [['A', '+'], ['R2', p.sg]] }] },
          draw(b) {
            const y = 70;
            b.txt(22, y + 5, 'R1(s)', { anchor: 'end' }); b.txt(200, y - 54, 'R2(s)'); b.blk('G', 100, y, 'G'); b.sum('S', 200, y, { l: '+', t: p.sg });
            b.wire([[28, y], 'G.l']); b.wire(['G.r', 'S.l']); b.wire([[200, y - 46], 'S.t']); b.wire(['S.r', [290, y]]); b.txt(298, y + 5, 'C(s)', { anchor: 'start' });
          }
        },
        after: {
          model: { nodes: ['R1', 'R2', 'B', 'E', 'C'], blocks: [{ id: '1/G', from: 'R2', to: 'B', gain: V => inv(V.G) }, { id: 'G', from: 'E', to: 'C' }], sums: [{ id: 'S', out: 'E', ins: [['R1', '+'], ['B', p.sg]] }] },
          draw(b) {
            const y = 80, y2 = 25;
            b.txt(22, y + 5, 'R1(s)', { anchor: 'end' }); b.txt(22, y2 + 5, 'R2(s)', { anchor: 'end' });
            b.blk('iG', 100, y2, '1/G'); b.sum('S', 190, y, { l: '+', t: p.sg }); b.blk('G', 290, y, 'G');
            b.wire([[28, y], 'S.l']); b.wire([[28, y2], 'iG.l']); b.wire(['iG.r', [190, y2], 'S.t']); b.wire(['S.r', 'G.l']); b.wire(['G.r', [380, y]]);
            b.txt(388, y + 5, 'C(s)', { anchor: 'start' });
          }
        }
      })
    },
    {
      id: 'swap-sums', name: 'Interchange summing points', vars: [],
      blurb: 'Addition is commutative and associative, so consecutive summing junctions can be re-ordered without changing the output.',
      formula: () => eq(S('C(s) = (R1 − R2) + R3 = (R1 + R3) − R2')),
      inputs: ['R1', 'R2', 'R3'], outputs: ['C'],
      build: () => ({
        before: {
          model: { nodes: ['R1', 'R2', 'R3', 'A', 'C'], sums: [{ id: 'S1', out: 'A', ins: [['R1', '+'], ['R2', '-']] }, { id: 'S2', out: 'C', ins: [['A', '+'], ['R3', '+']] }] },
          draw(b) {
            const y = 70;
            b.txt(22, y + 5, 'R1(s)', { anchor: 'end' }); b.txt(100, y - 54, 'R2(s)'); b.txt(210, y - 54, 'R3(s)');
            b.sum('S1', 100, y, { l: '+', t: '-' }); b.sum('S2', 210, y, { l: '+', t: '+' });
            b.wire([[28, y], 'S1.l']); b.wire([[100, y - 46], 'S1.t']); b.wire(['S1.r', 'S2.l']); b.wire([[210, y - 46], 'S2.t']); b.wire(['S2.r', [290, y]]);
            b.txt(298, y + 5, 'C(s)', { anchor: 'start' });
          }
        },
        after: {
          model: { nodes: ['R1', 'R2', 'R3', 'A', 'C'], sums: [{ id: 'S1', out: 'A', ins: [['R1', '+'], ['R3', '+']] }, { id: 'S2', out: 'C', ins: [['A', '+'], ['R2', '-']] }] },
          draw(b) {
            const y = 70;
            b.txt(22, y + 5, 'R1(s)', { anchor: 'end' }); b.txt(100, y - 54, 'R3(s)'); b.txt(210, y - 54, 'R2(s)');
            b.sum('S1', 100, y, { l: '+', t: '+' }); b.sum('S2', 210, y, { l: '+', t: '-' });
            b.wire([[28, y], 'S1.l']); b.wire([[100, y - 46], 'S1.t']); b.wire(['S1.r', 'S2.l']); b.wire([[210, y - 46], 'S2.t']); b.wire(['S2.r', [290, y]]);
            b.txt(298, y + 5, 'C(s)', { anchor: 'start' });
          }
        }
      })
    },
    {
      id: 'unity', name: 'Non-unity to unity feedback', vars: ['G', 'H'],
      blurb: 'Any loop with a feedback block H can be redrawn with unity feedback around G·H, followed by a block 1/H.',
      formula: () => eq(F('G', '1 + GH') + S(' = ') + F('1', 'H') + S(' · ') + F('GH', '1 + GH')),
      inputs: ['R'], outputs: ['C'],
      build: () => ({
        before: {
          model: {
            nodes: ['R', 'E', 'C', 'F'], blocks: [{ id: 'G', from: 'E', to: 'C' }, { id: 'H', from: 'C', to: 'F' }],
            sums: [{ id: 'S', out: 'E', ins: [['R', '+'], ['F', '-']] }]
          },
          draw(b) {
            const y = 40;
            b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.sum('S', 90, y, { l: '+', b: '-' }); b.blk('G', 200, y, 'G'); b.blk('H', 200, y + 70, 'H');
            b.wire([[28, y], 'S.l']); b.wire(['S.r', 'G.l']); b.wire(['G.r', [330, y]]); b.wire([[280, y], [280, y + 70], 'H.r']); b.wire(['H.l', [90, y + 70], 'S.b']);
            b.txt(338, y + 5, 'C(s)', { anchor: 'start' }); b.tap(280, y);
          }
        },
        after: {
          model: {
            nodes: ['R', 'E', 'X', 'C'], blocks: [{ id: 'GH', from: 'E', to: 'X', gain: V => R.mul(V.G, V.H) }, { id: '1/H', from: 'X', to: 'C', gain: V => inv(V.H) }],
            sums: [{ id: 'S', out: 'E', ins: [['R', '+'], ['X', '-']] }]
          },
          draw(b) {
            const y = 40;
            b.txt(22, y + 5, 'R(s)', { anchor: 'end' }); b.sum('S', 90, y, { l: '+', b: '-' }); b.blk('GH', 190, y, 'GH'); b.blk('iH', 320, y, '1/H');
            b.wire([[28, y], 'S.l']); b.wire(['S.r', 'GH.l']); b.wire(['GH.r', 'iH.l']); b.wire(['iH.r', [410, y]]);
            b.wire([[255, y], [255, y + 55], [90, y + 55], 'S.b']); b.txt(418, y + 5, 'C(s)', { anchor: 'start' }); b.tap(255, y);
          }
        }
      })
    }
  ];

  /* ============================================================ BD EXAMPLES */
  const bdExamples = [
    {
      id: 'ex1', title: 'Single loop, two blocks in the forward path',
      learn: 'Series blocks first, then the feedback formula.',
      model: {
        nodes: ['R', 'E', 'X', 'C', 'F'],
        sums: [{ id: 'S1', out: 'E', ins: [['R', '+'], ['F', '-']] }],
        blocks: [{ id: 'G1', from: 'E', to: 'X' }, { id: 'G2', from: 'X', to: 'C' }, { id: 'H', from: 'C', to: 'F' }]
      },
      inputs: [{ node: 'R', label: 'R(s)' }], output: { node: 'C', label: 'C(s)' },
      vals: { G1: '2/(s+1)', G2: '5/(s+2)', H: '1' },
      draw(b) {
        const y = 60;
        b.txt(24, y + 5, 'R(s)', { anchor: 'end' }); b.sum('S1', 110, y, { l: '+', b: '-' });
        b.blk('G1', 230, y, 'G1'); b.blk('G2', 350, y, 'G2'); b.blk('H', 290, y + 80, 'H');
        b.wire([[30, y], 'S1.l']); b.wire(['S1.r', 'G1.l']); b.wire(['G1.r', 'G2.l']); b.wire(['G2.r', [512, y]]);
        b.wire([[450, y], [450, y + 80], 'H.r']); b.wire(['H.l', [110, y + 80], 'S1.b']);
        b.txt(520, y + 5, 'C(s)', { anchor: 'start' }); b.txt(160, y - 10, 'E(s)'); b.txt(290, y - 10, 'X(s)'); b.txt(190, y + 72, 'B(s)'); b.tap(450, y);
      },
      hand: () => [
        'The two forward blocks are in <b>series</b>: ' + eq(S('Gf = G1·G2')),
        'Close the loop with the feedback block H (negative feedback): ' + eq(S('T = ') + F('Gf', '1 + Gf·H')),
        'Substitute Gf: ' + eq(S('C(s)/R(s) = ') + F('G1G2', '1 + G1G2H'))
      ]
    },
    {
      id: 'ex2', title: 'Nested loops (inner loop around G₂)',
      learn: 'Reduce the innermost loop first, then work outwards.',
      model: {
        nodes: ['R', 'E1', 'X1', 'E2', 'X2', 'C', 'F1', 'F2'],
        sums: [{ id: 'S1', out: 'E1', ins: [['R', '+'], ['F2', '-']] }, { id: 'S2', out: 'E2', ins: [['X1', '+'], ['F1', '-']] }],
        blocks: [{ id: 'G1', from: 'E1', to: 'X1' }, { id: 'G2', from: 'E2', to: 'X2' }, { id: 'G3', from: 'X2', to: 'C' }, { id: 'H1', from: 'X2', to: 'F1' }, { id: 'H2', from: 'C', to: 'F2' }]
      },
      inputs: [{ node: 'R', label: 'R(s)' }], output: { node: 'C', label: 'C(s)' },
      vals: { G1: '4', G2: '1/(s+1)', G3: '1/(s+3)', H1: '2', H2: '1' },
      draw(b) {
        const y = 60;
        b.txt(24, y + 5, 'R(s)', { anchor: 'end' }); b.sum('S1', 100, y, { l: '+', b: '-' }); b.blk('G1', 200, y, 'G1'); b.sum('S2', 300, y, { l: '+', b: '-' });
        b.blk('G2', 400, y, 'G2'); b.blk('G3', 590, y, 'G3'); b.blk('H1', 395, y + 70, 'H1'); b.blk('H2', 395, y + 140, 'H2');
        b.wire([[30, y], 'S1.l']); b.wire(['S1.r', 'G1.l']); b.wire(['G1.r', 'S2.l']); b.wire(['S2.r', 'G2.l']); b.wire(['G2.r', 'G3.l']); b.wire(['G3.r', [762, y]]);
        b.wire([[490, y], [490, y + 70], 'H1.r']); b.wire(['H1.l', [300, y + 70], 'S2.b']);
        b.wire([[690, y], [690, y + 140], 'H2.r']); b.wire(['H2.l', [100, y + 140], 'S1.b']);
        b.txt(770, y + 5, 'C(s)', { anchor: 'start' }); b.tap(490, y); b.tap(690, y);
      },
      hand: () => [
        'Inner loop: <b>G₂ with H₁</b> (negative feedback) ' + eq(S("G2′ = ") + F('G2', '1 + G2H1')),
        'Now G₁, G₂′ and G₃ are in series: ' + eq(S('Gf = G1·G2′·G3 = ') + F('G1G2G3', '1 + G2H1')),
        'Close the outer loop with H₂: ' + eq(S('T = ') + F('Gf', '1 + Gf·H2') + S(' = ') + F('G1G2G3', '1 + G2H1 + G1G2G3H2'))
      ]
    },
    {
      id: 'ex3', title: 'Parallel paths inside a feedback loop',
      learn: 'Parallel first (add), then series (multiply), then the loop.',
      model: {
        nodes: ['R', 'E', 'A', 'B', 'Y', 'C', 'F'],
        sums: [{ id: 'S1', out: 'E', ins: [['R', '+'], ['F', '-']] }, { id: 'S2', out: 'Y', ins: [['A', '+'], ['B', '+']] }],
        blocks: [{ id: 'G1', from: 'E', to: 'A' }, { id: 'G2', from: 'E', to: 'B' }, { id: 'G3', from: 'Y', to: 'C' }, { id: 'H', from: 'C', to: 'F' }]
      },
      inputs: [{ node: 'R', label: 'R(s)' }], output: { node: 'C', label: 'C(s)' },
      vals: { G1: '1/(s+1)', G2: '2/(s+2)', G3: '3/(s+3)', H: '1' },
      draw(b) {
        const y = 100;
        b.txt(24, y + 5, 'R(s)', { anchor: 'end' }); b.sum('S1', 100, y, { l: '+', b: '-' });
        b.blk('G1', 290, y - 45, 'G1'); b.blk('G2', 290, y + 45, 'G2'); b.sum('S2', 410, y, { t: '+', b: '+' }); b.blk('G3', 510, y, 'G3'); b.blk('H', 350, y + 115, 'H');
        b.wire([[30, y], 'S1.l']); b.wire(['S1.r', [170, y]], { arrow: false });
        b.wire([[170, y], [170, y - 45], 'G1.l']); b.wire([[170, y], [170, y + 45], 'G2.l']);
        b.wire(['G1.r', [410, y - 45], 'S2.t']); b.wire(['G2.r', [410, y + 45], 'S2.b']); b.wire(['S2.r', 'G3.l']); b.wire(['G3.r', [682, y]]);
        b.wire([[610, y], [610, y + 115], 'H.r']); b.wire(['H.l', [100, y + 115], 'S1.b']);
        b.txt(690, y + 5, 'C(s)', { anchor: 'start' }); b.tap(170, y); b.tap(610, y);
      },
      hand: () => [
        'G₁ and G₂ are <b>parallel</b> (their outputs are added): ' + eq(S('Gp = G1 + G2')),
        'Gp is in series with G₃: ' + eq(S('Gf = (G1 + G2)·G3')),
        'Close the loop with H: ' + eq(S('T = ') + F('Gf', '1 + Gf·H') + S(' = ') + F('(G1+G2)G3', '1 + (G1+G2)G3H'))
      ]
    },
    {
      id: 'ex4', title: 'Two inputs: reference R and disturbance D',
      learn: 'Use superposition: set one input to zero, reduce, then repeat.',
      model: {
        nodes: ['R', 'E', 'X', 'D', 'Y', 'C', 'F'],
        sums: [{ id: 'S1', out: 'E', ins: [['R', '+'], ['F', '-']] }, { id: 'S2', out: 'Y', ins: [['X', '+'], ['D', '+']] }],
        blocks: [{ id: 'G1', from: 'E', to: 'X' }, { id: 'G2', from: 'Y', to: 'C' }, { id: 'H', from: 'C', to: 'F' }]
      },
      inputs: [{ node: 'R', label: 'R(s)' }, { node: 'D', label: 'D(s)' }], output: { node: 'C', label: 'C(s)' },
      vals: { G1: '10', G2: '1/(s(s+2))', H: '1' },
      draw(b) {
        const y = 100;
        b.txt(24, y + 5, 'R(s)', { anchor: 'end' }); b.sum('S1', 100, y, { l: '+', b: '-' }); b.blk('G1', 220, y, 'G1'); b.sum('S2', 340, y, { l: '+', t: '+' }); b.blk('G2', 460, y, 'G2');
        b.txt(340, y - 62, 'D(s)'); b.blk('H', 320, y + 80, 'H');
        b.wire([[30, y], 'S1.l']); b.wire(['S1.r', 'G1.l']); b.wire(['G1.r', 'S2.l']); b.wire([[340, y - 54], 'S2.t']); b.wire(['S2.r', 'G2.l']); b.wire(['G2.r', [617, y]]);
        b.wire([[550, y], [550, y + 80], 'H.r']); b.wire(['H.l', [100, y + 80], 'S1.b']);
        b.txt(625, y + 5, 'C(s)', { anchor: 'start' }); b.tap(550, y);
      },
      hand: () => [
        '<b>Step 1 – R acts alone (D = 0).</b> G₁ and G₂ are in series inside a negative-feedback loop: ' + eq(S('C/R = ') + F('G1G2', '1 + G1G2H')),
        '<b>Step 2 – D acts alone (R = 0).</b> The forward path from D to C is only G₂; the loop gain is still G₁G₂H: ' + eq(S('C/D = ') + F('G2', '1 + G1G2H')),
        '<b>Step 3 – superposition:</b> ' + eq(S('C(s) = ') + F('G1G2', '1 + G1G2H') + S(' R(s) + ') + F('G2', '1 + G1G2H') + S(' D(s)')),
        'Note the same denominator: the <b>characteristic equation 1 + G₁G₂H = 0 does not depend on which input you choose</b>.'
      ]
    },
    {
      id: 'ex5', title: 'Interlocking loops (take-off point must be shifted)',
      learn: 'The loops share G₂, so they do not nest. Move a take-off point first.',
      model: {
        nodes: ['R', 'E1', 'X1', 'E2', 'X2', 'C', 'F1', 'F2'],
        sums: [{ id: 'S1', out: 'E1', ins: [['R', '+'], ['F2', '-']] }, { id: 'S2', out: 'E2', ins: [['X1', '+'], ['F1', '-']] }],
        blocks: [{ id: 'G1', from: 'E1', to: 'X1' }, { id: 'G2', from: 'E2', to: 'X2' }, { id: 'G3', from: 'X2', to: 'C' }, { id: 'H1', from: 'C', to: 'F1' }, { id: 'H2', from: 'X2', to: 'F2' }]
      },
      inputs: [{ node: 'R', label: 'R(s)' }], output: { node: 'C', label: 'C(s)' },
      vals: { G1: '2', G2: '1/(s+1)', G3: '1/(s+2)', H1: '1', H2: '1' },
      draw(b) {
        const y = 100;
        b.txt(24, y + 5, 'R(s)', { anchor: 'end' }); b.sum('S1', 100, y, { l: '+', t: '-' }); b.blk('G1', 210, y, 'G1'); b.sum('S2', 320, y, { l: '+', b: '-' });
        b.blk('G2', 430, y, 'G2'); b.blk('G3', 610, y, 'G3'); b.blk('H2', 310, y - 70, 'H2'); b.blk('H1', 510, y + 70, 'H1');
        b.wire([[30, y], 'S1.l']); b.wire(['S1.r', 'G1.l']); b.wire(['G1.r', 'S2.l']); b.wire(['S2.r', 'G2.l']); b.wire(['G2.r', 'G3.l']); b.wire(['G3.r', [762, y]]);
        b.wire([[520, y], [520, y - 70], 'H2.r']); b.wire(['H2.l', [100, y - 70], 'S1.t']);
        b.wire([[700, y], [700, y + 70], 'H1.r']); b.wire(['H1.l', [320, y + 70], 'S2.b']);
        b.txt(770, y + 5, 'C(s)', { anchor: 'start' }); b.tap(520, y); b.tap(700, y);
      },
      hand: () => [
        'The H₂ loop starts at the output of G₂ and the H₁ loop at the output of G₃: they overlap, so neither contains the other. <b>Move the take-off point of H₂ behind G₃</b> (it now taps C): H₂ must be corrected by 1/G₃ → ' + eq(S('H2′ = ') + F('H2', 'G3')),
        'Inner loop: G₂G₃ with H₁: ' + eq(S('M = ') + F('G2G3', '1 + G2G3H1')),
        'Outer loop: forward path G₁·M, feedback H₂′ = H₂/G₃: ' + eq(S('T = ') + F('G1·M', '1 + G1·M·H2/G3')),
        'Substitute M and clear the fractions (multiply top and bottom by 1 + G₂G₃H₁): ' + eq(S('T = ') + F('G1G2G3', '1 + G2G3H1 + G1G2H2'))
      ]
    },
    {
      id: 'ex6', title: 'Three loops, two of them non-touching',
      learn: 'Two inner loops reduce separately; the outer loop wraps both.',
      model: {
        nodes: ['R', 'E1', 'X1', 'E2', 'X2', 'E3', 'C', 'F1', 'F2', 'F3'],
        sums: [{ id: 'S1', out: 'E1', ins: [['R', '+'], ['F3', '-']] }, { id: 'S2', out: 'E2', ins: [['X1', '+'], ['F1', '-']] }, { id: 'S3', out: 'E3', ins: [['X2', '+'], ['F2', '-']] }],
        blocks: [{ id: 'G1', from: 'E1', to: 'X1' }, { id: 'G2', from: 'E2', to: 'X2' }, { id: 'G3', from: 'E3', to: 'C' }, { id: 'H1', from: 'X2', to: 'F1' }, { id: 'H2', from: 'C', to: 'F2' }, { id: 'H3', from: 'C', to: 'F3' }]
      },
      inputs: [{ node: 'R', label: 'R(s)' }], output: { node: 'C', label: 'C(s)' },
      vals: { G1: '5', G2: '1/(s+1)', G3: '1/(s+2)', H1: '1', H2: '1', H3: '1' },
      draw(b) {
        const y = 110;
        b.txt(24, y + 5, 'R(s)', { anchor: 'end' }); b.sum('S1', 90, y, { l: '+', b: '-' }); b.blk('G1', 190, y, 'G1'); b.sum('S2', 290, y, { l: '+', b: '-' }); b.blk('G2', 390, y, 'G2');
        b.sum('S3', 540, y, { l: '+', b: '-' }); b.blk('G3', 640, y, 'G3');
        b.blk('H1', 380, y + 60, 'H1'); b.blk('H2', 635, y + 105, 'H2'); b.blk('H3', 410, y + 150, 'H3');
        b.wire([[30, y], 'S1.l']); b.wire(['S1.r', 'G1.l']); b.wire(['G1.r', 'S2.l']); b.wire(['S2.r', 'G2.l']); b.wire(['G2.r', 'S3.l']); b.wire(['S3.r', 'G3.l']); b.wire(['G3.r', [792, y]]);
        b.wire([[470, y], [470, y + 60], 'H1.r']); b.wire(['H1.l', [290, y + 60], 'S2.b']);
        b.wire([[730, y], [730, y + 105], 'H2.r']); b.wire(['H2.l', [540, y + 105], 'S3.b']);
        b.wire([[730, y + 105], [730, y + 150], 'H3.r']); b.wire(['H3.l', [90, y + 150], 'S1.b']);
        b.txt(800, y + 5, 'C(s)', { anchor: 'start' }); b.tap(470, y); b.tap(730, y); b.tap(730, y + 105);
      },
      hand: () => [
        'Inner loop around G₂ (feedback H₁): ' + eq(S('G2′ = ') + F('G2', '1 + G2H1')),
        'Inner loop around G₃ (feedback H₂): ' + eq(S('G3′ = ') + F('G3', '1 + G3H2')),
        'G₁, G₂′, G₃′ are in series and H₃ closes the outer loop: ' + eq(S('T = ') + F('G1·G2′·G3′', '1 + G1·G2′·G3′·H3')),
        'Substitute and multiply top and bottom by (1 + G₂H₁)(1 + G₃H₂): ' + eq(S('T = ') + F('G1G2G3', '(1 + G2H1)(1 + G3H2) + G1G2G3H3')),
        'Expand: ' + eq(S('T = ') + F('G1G2G3', '1 + G2H1 + G3H2 + G2G3H1H2 + G1G2G3H3')) + 'The cross term <b>G₂G₃H₁H₂</b> is the product of the two <i>non-touching</i> loops – exactly what Mason\'s formula adds automatically.'
      ]
    }
  ];

  /* ================================================================ SFG EXAMPLES */
  const sfgExamples = [
    {
      id: 'single', title: 'Single feedback loop', src: 'R', snk: 'C',
      text: 'nodes: R, E, C\nR -> E : 1\nE -> C : G\nC -> E : -H',
      vals: { G: '10/(s+1)', H: '2' },
      learn: 'One forward path, one loop. Δ = 1 − L₁ with L₁ = −GH, so T = G/(1 + GH) – the feedback formula appears naturally.'
    },
    {
      id: 'twopaths', title: 'Two forward paths, three touching loops', src: 'R', snk: 'C',
      text: 'nodes: R, x1, x2, x3, C\nR -> x1 : 1\nx1 -> x2 : G1\nx2 -> x3 : G2\nx3 -> C : G3\nx1 -> x3 : G4\nx2 -> x1 : -H1\nx3 -> x2 : -H2',
      vals: { G1: '2', G2: '3', G3: '2', G4: '1', H1: '1', H2: '1' },
      learn: 'Count paths and loops systematically. Note the third loop x₁→x₃→x₂→x₁ that goes through the skip branch G₄ – easy to miss by eye. Every loop touches every path, so every Δ_k = 1.'
    },
    {
      id: 'nontouch', title: 'Two non-touching loops', src: 'R', snk: 'C',
      text: 'nodes: R, x1, x2, x3, x4, x5, C\nR -> x1 : 1\nx1 -> x2 : G1\nx2 -> x3 : G2\nx3 -> x4 : G3\nx4 -> x5 : G4\nx5 -> C : 1\nx3 -> x2 : -H1\nx5 -> x4 : -H2',
      vals: { G1: '2', G2: '1/(s+1)', G3: '3', G4: '1/(s+2)', H1: '1', H2: '2' },
      learn: 'L₁ (x₂,x₃) and L₂ (x₄,x₅) share no node, so Δ gets the extra term +L₁L₂. This is the single most-tested idea in GATE signal-flow-graph problems.'
    },
    {
      id: 'selfloop', title: 'Self-loop that touches only one path', src: 'x1', snk: 'x5',
      text: 'nodes: x1, x2, x3, x4, x5\nx1 -> x2 : a\nx2 -> x3 : b\nx3 -> x4 : c\nx4 -> x5 : d\nx2 -> x4 : e\nx3 -> x3 : g',
      vals: { a: '1', b: '2', c: '3', d: '1', e: '4', g: '0.5' },
      learn: 'The self-loop g sits on x₃. Path abcd passes x₃ so Δ₁ = 1, but path aed skips x₃ and does not touch the loop, so Δ₂ = 1 − g. This is where Δ_k really matters.'
    },
    {
      id: 'frombd', title: 'Block diagram → SFG (Example 6 of the block-diagram lab)', src: 'R', snk: 'C',
      text: 'nodes: R, E1, X1, E2, X2, E3, C\nR -> E1 : 1\nE1 -> X1 : G1\nX1 -> E2 : 1\nE2 -> X2 : G2\nX2 -> E3 : 1\nE3 -> C : G3\nX2 -> E2 : -H1\nC -> E3 : -H2\nC -> E1 : -H3',
      vals: { G1: '5', G2: '1/(s+1)', G3: '1/(s+2)', H1: '1', H2: '1', H3: '1' },
      learn: 'Every block becomes a branch, every summing junction becomes a node with ±1 branches, every take-off point is just a node. Mason gives in one pass what took four reduction steps.'
    },
    {
      id: 'big', title: 'Stress test: 3 paths, 5 loops', src: 'n1', snk: 'n6',
      text: 'nodes: n1, n2, n3, n4, n5, n6\nn1 -> n2 : a\nn2 -> n3 : b\nn3 -> n4 : c\nn4 -> n5 : d\nn5 -> n6 : e\nn2 -> n4 : f\nn3 -> n5 : g\nn3 -> n2 : -h\nn5 -> n4 : -i\nn6 -> n3 : -j',
      vals: { a: '1', b: '2', c: '1', d: '2', e: '1', f: '3', g: '1', h: '0.5', i: '0.25', j: '1' },
      learn: 'Try listing the loops yourself first. The lab finds all of them and every non-touching pair – compare with your list.'
    }
  ];

  /* demo graph for the vocabulary highlighter */
  const sfgDemo = {
    text: 'nodes: R, a, b, c, d, C\nR -> a : 1\na -> b : G1\nb -> c : G2\nc -> d : G3\nd -> C : 1\nc -> b : -H1\nd -> d : H2',
    src: 'R', snk: 'C'
  };

  CL.rules = rules;
  CL.bdExamples = bdExamples;
  CL.sfgExamples = sfgExamples;
  CL.sfgDemo = sfgDemo;
})(typeof globalThis !== 'undefined' ? globalThis : this);
