/**
 * Known-answer tests. Every expected value below was derived OUTSIDE this code:
 * by hand from the closed forms in docs/brief.md (FACTS), and checked with an
 * independent numpy script (explicit kets and Pauli sums, numpy.linalg.eigvalsh)
 * whose output is recorded in docs/brief.md §ACCEPTANCE CHECKS. None was copied
 * from this implementation's output.
 */
import { describe, expect, it } from 'vitest';
import { blochDistance, discAxis, weightedBlochNorm, type Vec3 } from './bloch';
import { c, densityFromBloch, densityFromKet, hermitianEigenvalues, isDensity, traceNorm, weightedDifference } from './matrix';
import { bestOnAxis, droppedPriorsVerdict, helstrom, successOf, validPair, type Pair, type Strategy } from './helstrom';
import { sweepDisc, sweepSphere } from './sweep';
import { binomialTail, coinSuccess, coinTv, collectiveCeiling, crossingText, crossings, majorityExact, overlap, playCoins, playMajority, playRounds } from './games';
import { seeded } from '../testing/seeded';

const S = Math.SQRT1_2;
const ZERO: Vec3 = [0, 0, 1];
const PLUS: Vec3 = [1, 0, 0];
const PLUS_I: Vec3 = [0, 1, 0];
const pair = (r0: Vec3, r1: Vec3, p0 = 0.5): Pair => ({ r0, r1, p0 });

describe('density operators', () => {
  it('the Bloch form and the ket form give the same matrices for |+⟩ and |+i⟩ (complex entries)', () => {
    const plus = densityFromKet(c(S), c(S));
    const plusI = densityFromKet(c(S), c(0, S));
    const close = (a: ReturnType<typeof densityFromBloch>, b: ReturnType<typeof densityFromBloch>) => {
      for (const i of [0, 1] as const) for (const j of [0, 1] as const) {
        expect(a[i][j].re).toBeCloseTo(b[i][j].re, 15);
        expect(a[i][j].im).toBeCloseTo(b[i][j].im, 15);
      }
    };
    close(densityFromBloch(PLUS), plus);
    close(densityFromBloch(PLUS_I), plusI);
    // ρ(|+i⟩) = ½[[1, −i], [i, 1]]: the off-diagonal entry is −i/2.
    expect(plusI[0][1].re).toBeCloseTo(0, 15);
    expect(plusI[0][1].im).toBeCloseTo(-0.5, 15);
    expect(isDensity(plusI)).toBe(true);
    expect(isDensity(densityFromBloch([0, 0, 1.2]))).toBe(false);
  });
});

describe('INV-2: the trace norm two ways', () => {
  it('known answers: |0⟩ vs |+⟩ = √2, orthogonal = 2, identical = 0, the mixed pair = 1', () => {
    const cases: [Vec3, Vec3, number][] = [
      [ZERO, PLUS, Math.SQRT2],
      [ZERO, PLUS_I, Math.SQRT2],
      [ZERO, [0, 0, -1], 2],
      [[0.6, 0, 0.8], [0.6, 0, 0.8], 0],
      [[0, 0.6, 0], [0, 0, -0.8], 1],
    ];
    for (const [r0, r1, want] of cases) {
      const viaEigen = traceNorm(weightedDifference(1, densityFromBloch(r0), 1, densityFromBloch(r1)));
      expect(viaEigen).toBeCloseTo(want, 14);
      expect(blochDistance(r0, r1)).toBeCloseTo(want, 14);
    }
    // ρ0 − ρ1 for |0⟩, |1⟩ is σz: eigenvalues exactly ±1.
    expect(hermitianEigenvalues(weightedDifference(1, densityFromBloch(ZERO), 1, densityFromBloch([0, 0, -1])))).toEqual([1, -1]);
  });

  it('eigenvalue route and Euclidean route agree to 1e-12 on 2000 random pairs and priors, y components included', () => {
    const r = seeded(7);
    const ball = (): Vec3 => {
      for (;;) {
        const v: Vec3 = [2 * r() - 1, 2 * r() - 1, 2 * r() - 1];
        if (Math.hypot(...v) <= 1) return v;
      }
    };
    for (let i = 0; i < 2000; i++) {
      const r0 = ball();
      const r1 = ball();
      const p0 = r();
      const a = traceNorm(weightedDifference(p0, densityFromBloch(r0), 1 - p0, densityFromBloch(r1)));
      expect(Math.abs(a - weightedBlochNorm(r0, r1, p0))).toBeLessThan(1e-12);
    }
  });
});

describe('the Holevo–Helstrom ceiling', () => {
  it('known answers for equal priors: 1/2 + |r0 − r1|/4', () => {
    expect(helstrom(pair(ZERO, PLUS)).success).toBeCloseTo(0.853553390593274, 14);
    expect(helstrom(pair(ZERO, PLUS_I)).success).toBeCloseTo(0.853553390593274, 14);
    expect(helstrom(pair([0, 0.6, 0], [0, 0, -0.8])).success).toBeCloseTo(0.75, 14);
    expect(helstrom(pair(ZERO, [0, 0, -1])).success).toBe(1);
  });

  it('INV-5: with p0 = 0.9 the ceiling is ½ + ½‖0.9ρ0 − 0.1ρ1‖₁ = 0.952769…, not the equal-prior 0.853553…', () => {
    const h = helstrom(pair(ZERO, PLUS, 0.9));
    expect(h.success).toBeCloseTo(0.952769256906871, 14);
    expect(Math.abs(h.success - 0.8535533905932737)).toBeGreaterThan(0.09);
    expect(helstrom(pair(ZERO, PLUS, 0.75)).success).toBeCloseTo(0.895284707521047, 14);
    // The prior outweighs the measurement: the best strategy measures nothing and guesses 0.
    const wins = helstrom(pair([0, 0, 0.3], [0, 0, -0.3], 0.9));
    expect(wins.success).toBeCloseTo(0.9, 14);
    expect(wins.optimal).toEqual({ axis: null, onPlus: 0, onMinus: 0 });
    expect(helstrom(pair(ZERO, PLUS, 1)).success).toBeCloseTo(1, 14);
    expect(helstrom(pair(ZERO, PLUS, 0)).success).toBeCloseTo(1, 14);
  });

  it('the projector onto the positive part reaches the ceiling exactly, and lies along p0·r0 − p1·r1', () => {
    for (const p of [pair(ZERO, PLUS), pair(ZERO, PLUS_I), pair(ZERO, PLUS, 0.75), pair([0, 0.6, 0], [0, 0, -0.8]), pair([0.3, -0.2, 0.5], [-0.1, 0.7, 0.2], 0.4)]) {
      const h = helstrom(p);
      expect(successOf(p, h.optimal)).toBeCloseTo(h.success, 12);
      expect(h.optimal.axis).not.toBeNull();
    }
    const h = helstrom(pair(ZERO, PLUS));
    expect(h.optimal.axis![0]).toBeCloseTo(-S, 12);
    expect(h.optimal.axis![1]).toBeCloseTo(0, 12);
    expect(h.optimal.axis![2]).toBeCloseTo(S, 12);
  });

  it('per-axis success on the disc: z gives 0.75, the axis perpendicular to r0 − r1 gives exactly 1/2', () => {
    const p = pair(ZERO, PLUS);
    expect(successOf(p, { axis: discAxis(0), onPlus: 0, onMinus: 1 })).toBeCloseTo(0.75, 15);
    expect(successOf(p, { axis: discAxis(45), onPlus: 0, onMinus: 1 })).toBeCloseTo(0.5, 15);
    expect(successOf(p, { axis: discAxis(315), onPlus: 0, onMinus: 1 })).toBeCloseTo(0.853553390593274, 14);
  });

  it('edge cases: identical states give 1/2 on every axis (no division by |r0 − r1|); orthogonal never exceeds 1', () => {
    const same = pair([0.6, 0, 0.8], [0.6, 0, 0.8]);
    const h = helstrom(same);
    expect(h.success).toBe(0.5);
    for (const deg of [0, 37, 90, 211]) expect(bestOnAxis(same, discAxis(deg)).success).toBeCloseTo(0.5, 15);
    expect(sweepDisc(same, 360).success.every((s) => Math.abs(s - 0.5) < 1e-15)).toBe(true);
    const orth = helstrom(pair(ZERO, [0, 0, -1]));
    expect(orth.success).toBeLessThanOrEqual(1);
    expect(validPair(pair([0, 0, 1.01], ZERO))).toBe(false);
    expect(() => helstrom(pair([0, 0, 1.01], ZERO))).toThrow(RangeError);
  });
});

describe('INV-4: the ceiling is the maximum over axes, found by sweeping', () => {
  it('a 3600-axis disc sweep peaks at the Helstrom value and never exceeds it', () => {
    for (const p of [pair(ZERO, PLUS), pair(discAxis(30), discAxis(200)), pair([0.4, 0, 0.1], [-0.5, 0, 0.6])]) {
      const h = helstrom(p);
      const s = sweepDisc(p);
      expect(s.max).toBeLessThanOrEqual(h.success + 1e-12);
      expect(h.success - s.max).toBeLessThan(1e-6);
    }
  });

  it('a 20000-axis sphere sweep (every rule) finds the ceiling for states off the disc, and never beats it', () => {
    for (const p of [pair(ZERO, PLUS_I), pair([0.3, -0.2, 0.5], [-0.1, 0.7, 0.2], 0.4), pair(ZERO, PLUS, 0.9)]) {
      const h = helstrom(p);
      const s = sweepSphere(p);
      expect(s.max).toBeLessThanOrEqual(h.success + 1e-12);
      expect(h.success - s.max).toBeLessThan(2e-4);
    }
  });
});

describe('INV-3: sampled rounds agree with theory', () => {
  it('10000 seeded rounds on the z axis land inside the 99.9% band around 0.75', () => {
    const p = pair(ZERO, PLUS);
    const r = playRounds(p, { axis: discAxis(0), onPlus: 0, onMinus: 1 }, 10000, seeded(11));
    expect(r.rounds).toBe(10000);
    expect(r.counts.flat().reduce((a, b) => a + b, 0)).toBe(10000);
    expect(r.lo).toBeLessThanOrEqual(0.75);
    expect(r.hi).toBeGreaterThanOrEqual(0.75);
    expect(r.checkpoints.at(-1)!.n).toBe(10000);
    for (const cp of r.checkpoints) expect(cp.lo <= cp.rate + 1e-12 && cp.rate <= cp.hi + 1e-12).toBe(true);
  });

  it('unequal priors: the hidden bit follows p0 (about 90% zeros at p0 = 0.9)', () => {
    const r = playRounds(pair(ZERO, PLUS, 0.9), { axis: null, onPlus: 0, onMinus: 0 }, 10000, seeded(5));
    const zeros = r.counts[0][0] + r.counts[0][1];
    expect(Math.abs(zeros / 10000 - 0.9)).toBeLessThan(0.02);
    expect(r.rate).toBe(zeros / 10000);
  });
});

describe('the classical warm-up', () => {
  it('coins with heads 0.7 and 0.4: TV distance 0.3, best success 0.65, rules ignoring the flip 0.5', () => {
    expect(coinTv(0.7, 0.4)).toBeCloseTo(0.3, 15);
    expect(coinSuccess(0.7, 0.4, 'heads-a')).toBeCloseTo(0.65, 15);
    expect(coinSuccess(0.7, 0.4, 'heads-b')).toBeCloseTo(0.35, 15);
    expect(coinSuccess(0.7, 0.4, 'always-a')).toBe(0.5);
    const r = playCoins(0.7, 0.4, 'heads-a', 10000, seeded(3));
    expect(r.lo <= 0.65 && 0.65 <= r.hi).toBe(true);
  });
});

describe('many copies (the negative claim)', () => {
  const fixture = pair(ZERO, discAxis(22.5));
  it('overlap and the n-copy ceilings match the closed forms and the independent 2ⁿ×2ⁿ eigenvalue check', () => {
    expect(overlap(fixture)).toBeCloseTo(0.9619397662556434, 14);
    const want = [0.5975451610080642, 0.6366307854182562, 0.6657483713354732, 0.6895836765249956, 0.7099739723060607];
    want.forEach((v, i) => expect(collectiveCeiling(overlap(fixture), i + 1)).toBeCloseTo(v, 13));
    expect(collectiveCeiling(overlap(fixture), 25)).toBeCloseTo(0.8940017744455127, 13);
    expect(helstrom(fixture).success).toBeCloseTo(0.5975451610080642, 14);
    expect(binomialTail(0.5975451610080642, 25)).toBeCloseTo(0.8400971018346536, 13);
    expect(binomialTail(0.75, 1)).toBeCloseTo(0.75, 15);
    expect(() => binomialTail(0.6, 4)).toThrow(RangeError);
    // The fixture is symmetric: both conditional successes equal the one-copy ceiling, so the two forms agree.
    const m = majorityExact(fixture, helstrom(fixture).optimal, 25);
    expect(m.q0).toBeCloseTo(0.5975451610080642, 14);
    expect(m.q1).toBeCloseTo(0.5975451610080642, 14);
    expect(m.success).toBeCloseTo(0.8400971018346536, 13);
  });

  it('a seeded 25-copy majority run lands near 0.840 and far above the one-copy ceiling', () => {
    const r = playMajority(fixture, 25, 4000, seeded(9));
    expect(r.lo <= 0.8400971018346536 && 0.8400971018346536 <= r.hi).toBe(true);
    expect(r.lo).toBeGreaterThan(0.5975451610080642);
    expect(r.perCopy).toBeCloseTo(0.5975451610080642, 12);
  });
});

/**
 * Review of 2026-12-31 (docs/review-2026-12-31.md). Expected values come from
 * docs/evidence/review-2026-12-31/ (mpmath and numpy scripts, not this code),
 * by hand where the text says so, or from enumeration written in this file.
 */
describe('review A1: the bands are pointwise, and a correct game can cross', () => {
  // The test's own Wilson lower end, z for a two-sided 99.9% interval.
  const lower = (k: number, n: number): number => {
    const z = 3.2905267314919255;
    const p = k / n;
    return (p + (z * z) / (2 * n) - z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
  };

  it('A1 seed 4218: 1000 rounds at the optimal axis end with the whole band above the ceiling — the last checkpoint included — and the text says pointwise, not "falls back"', () => {
    const p = pair(ZERO, PLUS);
    const h = helstrom(p);
    const ceiling = 0.5 + Math.SQRT2 / 4; // by hand: ½ + ¼|r0 − r1|
    // The strategy played IS the optimum: its exact success equals the ceiling, so every crossing is chance.
    expect(successOf(p, h.optimal)).toBeCloseTo(ceiling, 14);
    const r = playRounds(p, h.optimal, 1000, seeded(4218));
    const last = r.checkpoints.at(-1)!;
    expect(last.n).toBe(1000);
    expect(last.rate).toBeGreaterThan(ceiling);
    expect(lower(last.wins, 1000)).toBeGreaterThan(ceiling);
    const c = crossings(r.checkpoints, ceiling);
    expect(c.looks).toBe(r.checkpoints.length);
    expect(c.rateAbove).toBe(r.checkpoints.filter((x) => x.wins / x.n > ceiling).length);
    expect(c.bandAbove).toBe(r.checkpoints.filter((x) => lower(x.wins, x.n) > ceiling).length);
    expect(c.bandAbove).toBeGreaterThan(0);
    expect(c.finalRateAbove).toBe(true);
    expect(c.finalBandAbove).toBe(true);
    expect(c.unionBound).toBeCloseTo(r.checkpoints.length * 0.0005, 15);
    const text = crossingText(c);
    expect(text).toContain('nominal 99.9% pointwise Wilson interval');
    expect(text).toContain('repeated looks increase the chance of a crossing');
    expect(text).toContain('the last one included');
    expect(text).toContain(`${r.checkpoints.length} × 0.05%`);
    expect(text).not.toMatch(/falls? back|must return|once in a thousand looks/);
  });

  it('A1 a crossing of the rate alone is reported with the band still reaching the ceiling; no crossing, no text', () => {
    const p = pair(ZERO, PLUS);
    const ceiling = 0.5 + Math.SQRT2 / 4;
    const cp = (n: number, wins: number) => ({ n, wins, rate: wins / n, lo: lower(wins, n), hi: 1 });
    const rateOnly = crossings([cp(10, 9), cp(100, 86), cp(1000, 860)], ceiling);
    expect([rateOnly.rateAbove, rateOnly.bandAbove, rateOnly.finalRateAbove, rateOnly.finalBandAbove]).toEqual([3, 0, true, false]);
    expect(crossingText(rateOnly)).toContain('every band still reaches down to the ceiling');
    expect(crossingText(crossings([cp(10, 5), cp(100, 80)], ceiling))).toBe('');
    expect(helstrom(p).success).toBeCloseTo(ceiling, 14);
  });
});

describe('review A3: majority voting when the copies share one hidden bit', () => {
  /** Pr[+] along unit n, by hand from F3: ½(1 + n·r). */
  const plus = (r: Vec3, n: Vec3): number => (1 + n[0] * r[0] + n[1] * r[1] + n[2] * r[2]) / 2;
  /** Every string of n outcomes, for each bit: its probability, the majority guess, and whether it is right. */
  const enumerate = (p: Pair, s: Strategy, n: number): number => {
    let total = 0;
    for (const bit of [0, 1] as const) {
      const r = bit === 0 ? p.r0 : p.r1;
      const pp = s.axis === null ? 1 : plus(r, s.axis);
      for (let mask = 0; mask < 2 ** n; mask++) {
        let prob = bit === 0 ? p.p0 : 1 - p.p0;
        let votes0 = 0;
        for (let i = 0; i < n; i++) {
          const isPlus = ((mask >> i) & 1) === 1;
          prob *= isPlus ? pp : 1 - pp;
          if ((isPlus ? s.onPlus : s.onMinus) === 0) votes0++;
        }
        if ((2 * votes0 > n ? 0 : 1) === bit) total += prob;
      }
    }
    return total;
  };
  const asym = pair([0, 0, 0.9], [0, 0, -0.3]);

  it('A3 an asymmetric mixed pair: q0 = 0.95, q1 = 0.65; n = 1 gives 0.8, n = 3 gives 0.8555 (enumerated), not the averaged 0.896', () => {
    const s = helstrom(asym).optimal;
    expect(s.axis![2]).toBeCloseTo(1, 12); // the positive part of ¼(r0 − r1)·σ = 0.3σz is |0⟩
    const one = majorityExact(asym, s, 1);
    expect(one.q0).toBeCloseTo(0.95, 14);
    expect(one.q1).toBeCloseTo(0.65, 14);
    expect(one.success).toBeCloseTo(0.8, 14);
    expect(one.success).toBeCloseTo(enumerate(asym, s, 1), 14);
    const three = majorityExact(asym, s, 3);
    // By hand: ½(0.95³ + 3·0.95²·0.05) + ½(0.65³ + 3·0.65²·0.35) = ½(0.99275) + ½(0.71825).
    expect(three.success).toBeCloseTo(0.8555, 14);
    expect(three.success).toBeCloseTo(enumerate(asym, s, 3), 14);
    expect(binomialTail(0.8, 3)).toBeCloseTo(0.896, 14); // the old formula's value, which is wrong here
    expect(majorityExact(asym, s, 5).success).toBeCloseTo(0.88183625, 14);
    expect(majorityExact(asym, s, 5).success).toBeCloseTo(enumerate(asym, s, 5), 14);
    expect(majorityExact(asym, s, 25).success).toBeCloseTo(0.969777543198534, 13);
  });

  it('A3 unequal priors and a y component: [0.3, −0.2, 0.5] vs [−0.1, 0.7, 0.2], p0 = 0.4 — n = 3 is 0.856194 by enumeration and by formula', () => {
    const p = pair([0.3, -0.2, 0.5], [-0.1, 0.7, 0.2], 0.4);
    const s = helstrom(p).optimal;
    const m = majorityExact(p, s, 3);
    expect(m.q0).toBeCloseTo(0.680498309934461, 12);
    expect(m.q1).toBeCloseTo(0.827502088128506, 12);
    expect(m.success).toBeCloseTo(0.856193896797173, 12);
    expect(m.success).toBeCloseTo(enumerate(p, s, 3), 14);
    expect(majorityExact(p, s, 1).success).toBeCloseTo(helstrom(p).success, 14);
    // Rules that ignore the measurement vote the same way every time.
    expect(majorityExact(p, { axis: null, onPlus: 1, onMinus: 1 }, 3).success).toBeCloseTo(0.6, 15);
  });

  it('A3 a seeded 20000-game run on the asymmetric pair at n = 3 lands on 0.8555, far from the averaged 0.896', () => {
    const r = playMajority(asym, 3, 20000, seeded(31));
    const sd = Math.sqrt((0.8555 * 0.1445) / 20000);
    expect(Math.abs(r.rate - 0.8555)).toBeLessThan(4.5 * sd);
    expect(Math.abs(r.rate - 0.896)).toBeGreaterThan(10 * sd);
    expect(r.exact.success).toBeCloseTo(0.8555, 14);
  });

  it('A5 identical states stay at ½ with any number of copies: the n-copy ceiling and majority voting both', () => {
    const same = pair([0.6, 0, 0.8], [0.6, 0, 0.8]);
    for (const n of [1, 3, 25]) {
      expect(collectiveCeiling(overlap(pair(ZERO, ZERO)), n)).toBe(0.5);
      expect(majorityExact(same, { axis: discAxis(37), onPlus: 0, onMinus: 1 }, n).success).toBeCloseTo(0.5, 14);
    }
  });
});

describe('review A4: when the equal-prior formula gives the right number for the wrong reason', () => {
  it('A4 orthogonal states with p0 = 0.9: both forms give 1, which coincides for this pair — not because the priors are equal', () => {
    const orth = pair(ZERO, [0, 0, -1], 0.9);
    const h = helstrom(orth);
    // By hand (F2): max(|0.9 − 0.1|, |0.9·(0,0,1) − 0.1·(0,0,−1)|) = max(0.8, 1) = 1, so the ceiling is 1; ½ + ¼·2 = 1 too.
    expect(h.success).toBeCloseTo(1, 14);
    const dropped = 0.5 + traceNorm(weightedDifference(1, h.rho0, 1, h.rho1)) / 4;
    expect(dropped).toBeCloseTo(1, 14);
    expect(droppedPriorsVerdict(0.9, dropped, h.success)).toBe('coincides');
    expect(droppedPriorsVerdict(0.5, dropped, helstrom(pair(ZERO, [0, 0, -1])).success)).toBe('equal-priors');
    // The existing nonorthogonal case stays "wrong": 0.853553… against 0.952769….
    expect(droppedPriorsVerdict(0.9, 0.8535533905932737, helstrom(pair(ZERO, PLUS, 0.9)).success)).toBe('wrong');
    expect(droppedPriorsVerdict(0.5, 0.8535533905932737, helstrom(pair(ZERO, PLUS)).success)).toBe('equal-priors');
  });
});
