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
import { bestOnAxis, helstrom, successOf, validPair, type Pair } from './helstrom';
import { sweepDisc, sweepSphere } from './sweep';
import { coinSuccess, coinTv, collectiveCeiling, majorityExact, overlap, playCoins, playMajority, playRounds } from './games';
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
    expect(majorityExact(0.5975451610080642, 25)).toBeCloseTo(0.8400971018346536, 13);
    expect(majorityExact(0.75, 1)).toBeCloseTo(0.75, 15);
    expect(() => majorityExact(0.6, 4)).toThrow(RangeError);
  });

  it('a seeded 25-copy majority run lands near 0.840 and far above the one-copy ceiling', () => {
    const r = playMajority(fixture, 25, 4000, seeded(9));
    expect(r.lo <= 0.8400971018346536 && 0.8400971018346536 <= r.hi).toBe(true);
    expect(r.lo).toBeGreaterThan(0.5975451610080642);
    expect(r.perCopy).toBeCloseTo(0.5975451610080642, 12);
  });
});
