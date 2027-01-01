/**
 * The games the exhibits play: rounds of "which state did I prepare?" sampled
 * from the Born rule, the two-coin warm-up, and the many-copies run behind the
 * negative claim. Randomness comes in as an Rng: the page passes the
 * crypto.getRandomValues source, tests pass a seeded one.
 */
import { wilson, type Rng } from '../rng';
import { densityFromBloch, traceOfProduct, type Mat2 } from './matrix';
import { guessOf, helstrom, measureOnce, probPlus, successOf, type Pair, type Strategy } from './helstrom';

/**
 * z for a nominal two-sided 99.9% Wilson interval. It is applied POINTWISE, at
 * each checkpoint on its own: it is not a simultaneous band. The running charts
 * are looked at many times, and repeated looks increase the chance that some
 * checkpoint's band misses the true value (review A1, docs/review-2026-12-31.md).
 */
export const BAND_Z = 3.2905267314919255;
/** The nominal chance, at one look, that a band lies wholly ABOVE the true value: half of 1 − 99.9%. */
export const ONE_SIDED_MISS = 0.0005;
/** z for the usual two-sided 95% interval. */
export const Z95 = 1.959963984540054;

export interface Checkpoint {
  readonly n: number;
  readonly wins: number;
  readonly rate: number;
  readonly lo: number;
  readonly hi: number;
}

export interface RoundsResult {
  readonly rounds: number;
  readonly wins: number;
  readonly rate: number;
  readonly lo: number;
  readonly hi: number;
  /** counts[bit][guess]. */
  readonly counts: [[number, number], [number, number]];
  readonly checkpoints: Checkpoint[];
}

/** About `k` round numbers from 1 to n, evenly spaced on a log scale, always ending at n. */
export function checkpointsFor(n: number, k = 80): number[] {
  const out = new Set<number>();
  for (let i = 0; i < k; i++) out.add(Math.max(1, Math.round(n ** (i / (k - 1)))));
  out.add(n);
  return [...out].sort((a, b) => a - b);
}

function tally(rounds: number, play: () => boolean, z = BAND_Z): Omit<RoundsResult, 'counts'> {
  const marks = new Set(checkpointsFor(rounds));
  const checkpoints: Checkpoint[] = [];
  let wins = 0;
  for (let i = 1; i <= rounds; i++) {
    if (play()) wins++;
    if (marks.has(i)) {
      const { lo, hi } = wilson(wins, i, z);
      checkpoints.push({ n: i, wins, rate: wins / i, lo, hi });
    }
  }
  const { lo, hi } = wilson(wins, rounds, z);
  return { rounds, wins, rate: wins / rounds, lo, hi, checkpoints };
}

/** Where a run's running rate, and its whole band, sit above a ceiling. */
export interface Crossings {
  /** Checkpoints looked at. */
  readonly looks: number;
  /** Checkpoints whose running rate lies above the ceiling. */
  readonly rateAbove: number;
  /** Checkpoints whose whole band (its lower end too) lies above the ceiling. */
  readonly bandAbove: number;
  readonly finalRateAbove: boolean;
  readonly finalBandAbove: boolean;
  /**
   * Union (Bonferroni) bound over the looks: if the true success is at or below
   * the ceiling, the nominal chance that SOME band lies wholly above it is at
   * most looks × ONE_SIDED_MISS. It holds however the looks are correlated; it
   * is nominal because each Wilson interval's coverage is itself approximate.
   */
  readonly unionBound: number;
}

/** Count the crossings of every checkpoint, the final one included. */
export function crossings(checkpoints: readonly Checkpoint[], ceiling: number): Crossings {
  const last = checkpoints.at(-1);
  return {
    looks: checkpoints.length,
    rateAbove: checkpoints.filter((c) => c.rate > ceiling).length,
    bandAbove: checkpoints.filter((c) => c.lo > ceiling).length,
    finalRateAbove: last !== undefined && last.rate > ceiling,
    finalBandAbove: last !== undefined && last.lo > ceiling,
    unionBound: Math.min(1, checkpoints.length * ONE_SIDED_MISS),
  };
}

const pct = (x: number): string => `${(100 * x).toFixed(1)}%`;

/**
 * What a crossing means, in words, or '' when the rate never sat above the
 * ceiling. The ceiling bounds a probability, not the proportion one run
 * measures, so nothing here says the rate must come back under it.
 */
export function crossingText(c: Crossings): string {
  if (c.rateAbove === 0) return '';
  const where = `At ${c.rateAbove} of ${c.looks} checkpoints${c.finalRateAbove ? ', the last one included,' : ''} the running rate sits above the ceiling.`;
  const why = 'The ceiling bounds the probability of success, not the proportion one run measures, so a rate can sit above it — and a run can end above it — by chance.';
  const band = 'Each band is a nominal 99.9% pointwise Wilson interval: it is built for one look at one checkpoint, and repeated looks increase the chance of a crossing.';
  const bandNote =
    c.bandAbove === 0
      ? 'Here every band still reaches down to the ceiling.'
      : `At ${c.bandAbove} of them${c.finalBandAbove ? ', the last one included,' : ''} even the band lies wholly above it. Over ${c.looks} looks, a union bound puts the nominal chance of that in a correct game at no more than ${c.looks} × 0.05% = ${pct(c.unionBound)}: rare, not impossible. The theorem is proved, so play again; a crossing that keeps coming back would point to a bug, not a beaten bound.`;
  return `${where} ${why} ${band} ${bandNote}`;
}

/** N rounds of the qubit game: a hidden bit by the prior, its state measured once with `strategy`, one guess. */
export function playRounds(pair: Pair, strategy: Strategy, rounds: number, rng: Rng): RoundsResult {
  const rho: [Mat2, Mat2] = [densityFromBloch(pair.r0), densityFromBloch(pair.r1)];
  const counts: RoundsResult['counts'] = [[0, 0], [0, 0]];
  const play = (): boolean => {
    const bit: 0 | 1 = rng() < pair.p0 ? 0 : 1;
    const outcome = strategy.axis === null ? 1 : measureOnce(rho[bit], strategy.axis, rng());
    const guess = guessOf(strategy, outcome);
    counts[bit][guess]++;
    return guess === bit;
  };
  return { ...tally(rounds, play), counts };
}

// ── The classical warm-up: two biased coins ────────────────────────────────

export type CoinRule = 'heads-a' | 'heads-b' | 'always-a' | 'always-b';

/** The guess (0 = coin A, 1 = coin B) a rule makes after seeing heads or tails. */
export function coinGuess(rule: CoinRule, heads: boolean): 0 | 1 {
  if (rule === 'always-a') return 0;
  if (rule === 'always-b') return 1;
  if (rule === 'heads-a') return heads ? 0 : 1;
  return heads ? 1 : 0;
}

/** Exact success of a rule with a fair choice of coin: ½·Pr[right | A] + ½·Pr[right | B]. */
export function coinSuccess(a: number, b: number, rule: CoinRule): number {
  const rightA = (coinGuess(rule, true) === 0 ? a : 0) + (coinGuess(rule, false) === 0 ? 1 - a : 0);
  const rightB = (coinGuess(rule, true) === 1 ? b : 0) + (coinGuess(rule, false) === 1 ? 1 - b : 0);
  return (rightA + rightB) / 2;
}

/** Total variation distance between Bernoulli(a) and Bernoulli(b): ½(|a − b| + |(1 − a) − (1 − b)|). */
export function coinTv(a: number, b: number): number {
  return (Math.abs(a - b) + Math.abs(1 - a - (1 - b))) / 2;
}

export function playCoins(a: number, b: number, rule: CoinRule, rounds: number, rng: Rng): RoundsResult {
  const counts: RoundsResult['counts'] = [[0, 0], [0, 0]];
  const play = (): boolean => {
    const coin: 0 | 1 = rng() < 0.5 ? 0 : 1;
    const heads = rng() < (coin === 0 ? a : b);
    const guess = coinGuess(rule, heads);
    counts[coin][guess]++;
    return guess === coin;
  };
  return { ...tally(rounds, play), counts };
}

// ── Many copies: the negative claim ────────────────────────────────────────

/** F = Tr(ρ0ρ1), equal to |⟨ψ0|ψ1⟩|² when both states are pure. */
export function overlap(pair: Pair): number {
  return traceOfProduct(densityFromBloch(pair.r0), densityFromBloch(pair.r1));
}

/**
 * The Helstrom ceiling for n copies of two PURE states with equal priors. The
 * n-copy states are again pure, with overlap |⟨ψ0|ψ1⟩|ⁿ, so the one-copy
 * pure-state formula ½ + ½√(1 − F) applies with Fⁿ in place of F.
 */
export function collectiveCeiling(F: number, n: number): number {
  return 0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - F ** n));
}

/** Pr[Binomial(n, q) > n/2], n odd: more than half of n independent votes, each right with probability q, are right. */
export function binomialTail(q: number, n: number): number {
  if (!Number.isInteger(n) || n < 1 || n % 2 !== 1) throw new RangeError('majority voting needs an odd number of copies');
  let total = 0;
  let coef = 1; // C(n, k), built up from k = 0
  for (let k = 0; k <= n; k++) {
    if (k > 0) coef = (coef * (n - k + 1)) / k;
    if (k > n / 2) total += coef * q ** k * (1 - q) ** (n - k);
  }
  return total;
}

export interface MajorityExact {
  /** Pr[one copy votes 0 | state 0]. */
  readonly q0: number;
  /** Pr[one copy votes 1 | state 1]. */
  readonly q1: number;
  /** p0·Tail(n, q0) + p1·Tail(n, q1). */
  readonly success: number;
}

/**
 * The exact success of majority voting over n copies, each measured on its own
 * with `strategy` (review A3). Every copy comes from the SAME hidden bit, so
 * the votes are independent only given the bit: each right with probability
 * q0 when the bit is 0 and q1 when it is 1. The success is therefore
 *     p0·Tail(n, q0) + p1·Tail(n, q1),
 * not Tail(n, p0·q0 + p1·q1). The two agree when q0 = q1 — as for the
 * equal-prior pure-state fixture — and differ otherwise.
 */
export function majorityExact(pair: Pair, strategy: Strategy, n: number): MajorityExact {
  const right = (rho: Mat2, bit: 0 | 1): number => {
    const plus = strategy.axis === null ? 1 : probPlus(rho, strategy.axis);
    return (strategy.onPlus === bit ? plus : 0) + (strategy.onMinus === bit ? 1 - plus : 0);
  };
  const q0 = right(densityFromBloch(pair.r0), 0);
  const q1 = right(densityFromBloch(pair.r1), 1);
  return { q0, q1, success: pair.p0 * binomialTail(q0, n) + (1 - pair.p0) * binomialTail(q1, n) };
}

export interface MajorityResult {
  readonly copies: number;
  readonly games: number;
  readonly wins: number;
  readonly rate: number;
  readonly lo: number;
  readonly hi: number;
  /** The one-copy success of the strategy each copy is measured with. */
  readonly perCopy: number;
  /** Its exact majority success, from the conditional rates q0 and q1. */
  readonly exact: MajorityExact;
}

/** `games` games: a hidden bit by the prior, `copies` copies of its state, each measured with `strategy` (by default the one-copy Helstrom strategy), majority vote. */
export function playMajority(pair: Pair, copies: number, games: number, rng: Rng, z = BAND_Z, strategy: Strategy = helstrom(pair).optimal): MajorityResult {
  const rho: [Mat2, Mat2] = [densityFromBloch(pair.r0), densityFromBloch(pair.r1)];
  let wins = 0;
  for (let g = 0; g < games; g++) {
    const bit: 0 | 1 = rng() < pair.p0 ? 0 : 1;
    let votes0 = 0;
    for (let c = 0; c < copies; c++) {
      const outcome = strategy.axis === null ? 1 : measureOnce(rho[bit], strategy.axis, rng());
      if (guessOf(strategy, outcome) === 0) votes0++;
    }
    const guess: 0 | 1 = votes0 * 2 > copies ? 0 : 1;
    if (guess === bit) wins++;
  }
  const { lo, hi } = wilson(wins, games, z);
  return { copies, games, wins, rate: wins / games, lo, hi, perCopy: successOf(pair, strategy), exact: majorityExact(pair, strategy, copies) };
}
