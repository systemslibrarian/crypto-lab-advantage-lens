/**
 * The games the exhibits play: rounds of "which state did I prepare?" sampled
 * from the Born rule, the two-coin warm-up, and the many-copies run behind the
 * negative claim. Randomness comes in as an Rng: the page passes the
 * crypto.getRandomValues source, tests pass a seeded one.
 */
import { wilson, type Rng } from '../rng';
import { densityFromBloch, traceOfProduct, type Mat2 } from './matrix';
import { guessOf, helstrom, measureOnce, successOf, type Pair, type Strategy } from './helstrom';

/** z for a two-sided 99.9% interval. The running charts are looked at many times, so each point gets a wide band. */
export const BAND_Z = 3.2905267314919255;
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

/** Pr[Binomial(n, p) > n/2], n odd: a majority of n independent one-copy guesses is right. */
export function majorityExact(p: number, n: number): number {
  if (n % 2 !== 1) throw new RangeError('majority voting needs an odd number of copies');
  let total = 0;
  let coef = 1; // C(n, k), built up from k = 0
  for (let k = 0; k <= n; k++) {
    if (k > 0) coef = (coef * (n - k + 1)) / k;
    if (k > n / 2) total += coef * p ** k * (1 - p) ** (n - k);
  }
  return total;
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
}

/** `games` games: a fair hidden bit, `copies` copies of its state, each measured with the one-copy Helstrom strategy, majority vote. */
export function playMajority(pair: Pair, copies: number, games: number, rng: Rng, z = BAND_Z): MajorityResult {
  const h = helstrom(pair);
  const strategy = h.optimal;
  const rho: [Mat2, Mat2] = [h.rho0, h.rho1];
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
  return { copies, games, wins, rate: wins / games, lo, hi, perCopy: successOf(pair, strategy) };
}
