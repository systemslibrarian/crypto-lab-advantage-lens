/**
 * The Holevo–Helstrom theorem for one qubit (Watrous, TQI Theorem 3.4): with
 * priors p0, p1 = 1 − p0, every measurement guesses the hidden state with
 * probability at most
 *     ½ + ½‖p0ρ0 − p1ρ1‖₁,
 * and projecting onto the positive part of p0ρ0 − p1ρ1 reaches it.
 *
 * Everything here goes through the actual 2×2 matrices (route A). Bloch
 * vectors enter only as the way a state or an axis is written down.
 */
import {
  blochOf,
  densityFromBloch,
  densityFromKet,
  eigenvector,
  hermitianEigenvalues,
  traceNorm,
  traceOfProduct,
  weightedDifference,
  type Mat2,
  type Vec3,
} from './matrix';

export interface Pair {
  readonly r0: Vec3;
  readonly r1: Vec3;
  /** Prior of state 0; state 1 has 1 − p0. */
  readonly p0: number;
}

/**
 * A two-outcome strategy: measure along `axis` (a unit Bloch vector) and guess
 * `onPlus` or `onMinus`. With `axis` null nothing is measured and the guess is
 * always `onPlus` — the right move when the prior outweighs anything a
 * measurement could add.
 */
export interface Strategy {
  readonly axis: Vec3 | null;
  readonly onPlus: 0 | 1;
  readonly onMinus: 0 | 1;
}

export interface Helstrom {
  readonly rho0: Mat2;
  readonly rho1: Mat2;
  /** p0ρ0 − p1ρ1. */
  readonly difference: Mat2;
  readonly eigenvalues: readonly [number, number];
  readonly traceNorm: number;
  /** ½ + ½‖p0ρ0 − p1ρ1‖₁, the ceiling. */
  readonly success: number;
  /** 2·success − 1 = ‖p0ρ0 − p1ρ1‖₁; with equal priors this is the trace distance ½‖ρ0 − ρ1‖₁. */
  readonly bias: number;
  readonly optimal: Strategy;
}

export function validPair(pair: Pair): boolean {
  const ok = (r: Vec3) => r.every(Number.isFinite) && Math.hypot(...r) <= 1 + 1e-12;
  return ok(pair.r0) && ok(pair.r1) && Number.isFinite(pair.p0) && pair.p0 >= 0 && pair.p0 <= 1;
}

export function helstrom(pair: Pair): Helstrom {
  if (!validPair(pair)) throw new RangeError('A Bloch vector must have length at most 1 and the prior must lie in [0, 1].');
  const rho0 = densityFromBloch(pair.r0);
  const rho1 = densityFromBloch(pair.r1);
  const difference = weightedDifference(pair.p0, rho0, 1 - pair.p0, rho1);
  const eigenvalues = hermitianEigenvalues(difference);
  const tn = traceNorm(difference);
  let optimal: Strategy;
  if (eigenvalues[1] >= 0) optimal = { axis: null, onPlus: 0, onMinus: 0 }; // p0ρ0 − p1ρ1 ⪰ 0: always guess 0
  else if (eigenvalues[0] <= 0) optimal = { axis: null, onPlus: 1, onMinus: 1 }; // ⪯ 0: always guess 1
  else {
    // The projector onto the positive eigenspace, written as a Bloch axis: outcome + means "state 0".
    const [alpha, beta] = eigenvector(difference, eigenvalues[0]);
    optimal = { axis: blochOf(densityFromKet(alpha, beta)), onPlus: 0, onMinus: 1 };
  }
  const success = 0.5 + tn / 2;
  return { rho0, rho1, difference, eigenvalues, traceNorm: tn, success, bias: 2 * success - 1, optimal };
}

/** The projector onto outcome + of a measurement along unit axis n: Π₊ = (1 + n·σ)/2. */
export const projectorPlus = (n: Vec3): Mat2 => densityFromBloch(n);

/** Born rule: Pr[+ | ρ, n] = Tr(Π₊ρ), clamped against rounding into [0, 1]. */
export function probPlus(rho: Mat2, n: Vec3): number {
  return Math.min(1, Math.max(0, traceOfProduct(projectorPlus(n), rho)));
}

export const guessOf = (s: Strategy, outcome: 1 | -1): 0 | 1 => (s.axis === null || outcome === 1 ? s.onPlus : s.onMinus);

/** The exact success probability of a strategy: p0·Pr[guess 0 | ρ0] + p1·Pr[guess 1 | ρ1]. */
export function successOf(pair: Pair, s: Strategy): number {
  const rho0 = densityFromBloch(pair.r0);
  const rho1 = densityFromBloch(pair.r1);
  const plus0 = s.axis === null ? 1 : probPlus(rho0, s.axis);
  const plus1 = s.axis === null ? 1 : probPlus(rho1, s.axis);
  const right0 = (s.onPlus === 0 ? plus0 : 0) + (s.onMinus === 0 ? 1 - plus0 : 0);
  const right1 = (s.onPlus === 1 ? plus1 : 0) + (s.onMinus === 1 ? 1 - plus1 : 0);
  return pair.p0 * right0 + (1 - pair.p0) * right1;
}

/** The best of the four guess rules for one axis (two that read the outcome, two that ignore it). */
export function bestOnAxis(pair: Pair, axis: Vec3): { success: number; strategy: Strategy } {
  const rules: Strategy[] = [
    { axis, onPlus: 0, onMinus: 1 },
    { axis, onPlus: 1, onMinus: 0 },
    { axis: null, onPlus: 0, onMinus: 0 },
    { axis: null, onPlus: 1, onMinus: 1 },
  ];
  let best = { success: -1, strategy: rules[0] };
  for (const strategy of rules) {
    const success = successOf(pair, strategy);
    if (success > best.success) best = { success, strategy };
  }
  return best;
}

/** Sample one measurement outcome from the Born rule, given a uniform u in [0, 1). */
export function measureOnce(rho: Mat2, n: Vec3, u: number): 1 | -1 {
  return u < probPlus(rho, n) ? 1 : -1;
}

/**
 * How the equal-prior formula ½ + ¼‖ρ0 − ρ1‖₁ compares with the real ceiling
 * (review A4). It is the right formula only when p0 = ½. With other priors it
 * can still give the same number for a particular pair — orthogonal states
 * give 1 at every prior — but that is a coincidence of the pair, not a reason.
 */
export type DroppedPriors = 'equal-priors' | 'coincides' | 'wrong';
export function droppedPriorsVerdict(p0: number, dropped: number, ceiling: number): DroppedPriors {
  if (Math.abs(dropped - ceiling) > 1e-9) return 'wrong';
  return p0 === 0.5 ? 'equal-priors' : 'coincides';
}
