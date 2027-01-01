import { describe, expect, it } from 'vitest';
import {
  CLOSED_MESSAGE,
  EXERCISES,
  GAME_BYTES,
  MEASURE_MESSAGE,
  ONCE_MESSAGE,
  RETURN_MESSAGE,
  SETUP_LIMIT_MESSAGE,
  SETUP_MESSAGE,
  createDistinguishGame,
  parseAxis,
  uniformAt,
  type ExerciseId,
} from './distinguish-game';
import { control, worked } from './strategies';

/**
 * Expected success probabilities, derived before implementation from the
 * closed forms (½ + ½·max(|p0 − p1|, |p0·r0 − p1·r1|) for the worked program;
 * p0·(1 + z0)/2 + p1·(1 − z1)/2 for the z-axis control) and checked with an
 * independent numpy script — docs/brief.md §ACCEPTANCE CHECKS.
 */
const WORKED: Record<ExerciseId, number> = { 'pure-pair': 0.853553390593274, 'mixed-pair': 0.75, 'tilted-prior': 0.895284707521047, 'prior-wins': 0.9, identical: 0.5 };
const CONTROL: Record<ExerciseId, number> = { 'pure-pair': 0.75, 'mixed-pair': 0.7, 'tilted-prior': 0.875, 'prior-wins': 0.65, identical: 0.5 };
const IDS = Object.keys(EXERCISES) as ExerciseId[];

/** A tape whose two uniforms are u1 (the bit) and u2 (the outcome). */
const tape = (u1: number, u2: number): Uint8Array => {
  const out = new Uint8Array(GAME_BYTES);
  const view = new DataView(out.buffer);
  view.setUint32(0, Math.floor(u1 * 2 ** 32));
  view.setUint32(4, Math.floor(u2 * 2 ** 32));
  return out;
};
const fixed = (bytes: Uint8Array) => ({ randomBytes: () => bytes });

/**
 * The exact success of a program, up to the grid: every (u1, u2) on an M × M
 * midpoint grid is one game. Each coordinate's fraction is within 1/(2M) of its
 * probability, so the success is within 1/M of exact.
 */
async function gridSuccess(id: ExerciseId, program: typeof worked, M = 200): Promise<number> {
  let wins = 0;
  for (let i = 0; i < M; i++) {
    for (let j = 0; j < M; j++) {
      const game = await createDistinguishGame(id, fixed(tape((i + 0.5) / M, (j + 0.5) / M)));
      if ((await game.finish(await program(game.oracles as never))).won) wins++;
    }
  }
  return wins / (M * M);
}

describe('The advantage-lens Challenge', () => {
  it('the worked program wins exactly as predicted: the Helstrom value on every exercise', { timeout: 60_000 }, async () => {
    for (const id of IDS) expect(Math.abs((await gridSuccess(id, worked)) - WORKED[id]), id).toBeLessThan(1 / 200);
  });

  it('the z-axis control wins exactly as predicted, below the ceiling wherever the states differ', { timeout: 60_000 }, async () => {
    for (const id of IDS) expect(Math.abs((await gridSuccess(id, control)) - CONTROL[id]), id).toBeLessThan(1 / 200);
  });

  it('the oracle: setup is the public description, the same in every game; measure answers ±1 by the Born rule', async () => {
    for (const id of IDS) {
      const ex = EXERCISES[id];
      for (const u of [0.01, 0.99]) {
        const g = await createDistinguishGame(id, fixed(tape(u, 0.5)));
        expect(await g.oracles.setup([])).toEqual({ r0: [...ex.r0], r1: [...ex.r1], p0: ex.p0 });
      }
    }
    // pure-pair: |0⟩ (bit 0) measured along z always gives +1; |+i⟩ (bit 1) gives +1 with probability 1/2.
    const zero = await createDistinguishGame('pure-pair', fixed(tape(0.1, 0.999)));
    expect(await zero.oracles.measure([0, 0, 5])).toBe(1);
    const plusLow = await createDistinguishGame('pure-pair', fixed(tape(0.9, 0.49)));
    expect(await plusLow.oracles.measure([0, 0, 1])).toBe(1);
    const plusHigh = await createDistinguishGame('pure-pair', fixed(tape(0.9, 0.51)));
    expect(await plusHigh.oracles.measure([0, 0, 1])).toBe(-1);
    // Along y, |+i⟩ gives +1 always; an unnormalised axis is normalised first.
    const alongY = await createDistinguishGame('pure-pair', fixed(tape(0.9, 0.999)));
    expect(await alongY.oracles.measure([0, 3, 0])).toBe(1);
    // The axis is normalised: mixed-pair's state 0, [0, 0.6, 0], along [0, 5, 0] gives +1 with probability 0.8.
    const scaled = await createDistinguishGame('mixed-pair', fixed(tape(0.1, 0.9)));
    expect(await scaled.oracles.measure([0, 5, 0])).toBe(-1);
    const scaledLow = await createDistinguishGame('mixed-pair', fixed(tape(0.1, 0.79)));
    expect(await scaledLow.oracles.measure([0, 5, 0])).toBe(1);
    // The bit follows the prior: tilted-prior is 0 below 0.75, 1 above.
    for (const [u, bit] of [[0.749, 0], [0.751, 1]] as const) {
      const g = await createDistinguishGame('tilted-prior', fixed(tape(u, 0.5)));
      const out = await g.finish(bit);
      expect(out.won).toBe(true);
      expect(out.distinguishing).toEqual({ bit, guess: bit });
    }
  });

  it('fails closed: a second measurement, a bad axis, setup with arguments, too many setups, a bad answer, sticky failure', async () => {
    const twice = await createDistinguishGame('pure-pair', fixed(tape(0.2, 0.2)));
    await twice.oracles.measure([0, 0, 1]);
    await expect(twice.oracles.measure([0, 0, 1])).rejects.toThrow(ONCE_MESSAGE);
    await expect(twice.oracles.setup([])).rejects.toThrow(ONCE_MESSAGE);
    for (const bad of [[0, 0, 0], [0, 0], [0, 0, 1, 0], [Number.NaN, 0, 1], [Infinity, 0, 0], ['0', 0, 1], 1, null, undefined, { x: 1 }]) {
      const g = await createDistinguishGame('mixed-pair', fixed(tape(0.2, 0.2)));
      await expect(g.oracles.measure(bad)).rejects.toThrow(MEASURE_MESSAGE);
      await expect(g.oracles.measure([0, 0, 1])).rejects.toThrow(MEASURE_MESSAGE);
      await expect(async () => g.finish(0)).rejects.toThrow(MEASURE_MESSAGE);
    }
    for (const bad of [1, [1], 'x', { a: 1 }]) {
      const g = await createDistinguishGame('identical', fixed(tape(0.2, 0.2)));
      await expect(g.oracles.setup(bad)).rejects.toThrow(SETUP_MESSAGE);
    }
    const js = await createDistinguishGame('identical', fixed(tape(0.2, 0.2)));
    expect(await js.oracles.setup(undefined)).toMatchObject({ p0: 0.5 });
    const many = await createDistinguishGame('identical', fixed(tape(0.2, 0.2)));
    for (let i = 0; i < 4; i++) await many.oracles.setup([]);
    await expect(many.oracles.setup([])).rejects.toThrow(SETUP_LIMIT_MESSAGE);
    for (const bad of [2, -1, 0.5, '0', true, null, [0]]) {
      const g = await createDistinguishGame('identical', fixed(tape(0.2, 0.2)));
      await expect(async () => g.finish(bad as never)).rejects.toThrow(RETURN_MESSAGE);
    }
    const done = await createDistinguishGame('identical', fixed(tape(0.2, 0.2)));
    await done.finish(0);
    await expect(done.oracles.measure([0, 0, 1])).rejects.toThrow(CLOSED_MESSAGE);
    await expect(async () => done.finish(0)).rejects.toThrow(CLOSED_MESSAGE);
  });

  it('draws exactly 8 random bytes per game, two uniforms, and refuses a bad random source', async () => {
    let calls = 0;
    await createDistinguishGame('pure-pair', { randomBytes: (n) => { calls++; expect(n).toBe(GAME_BYTES); return new Uint8Array(n); } });
    expect(calls).toBe(1);
    expect(GAME_BYTES).toBe(8);
    expect(uniformAt(Uint8Array.from([128, 0, 0, 0, 0, 0, 0, 1]), 0)).toBe(0.5);
    expect(uniformAt(Uint8Array.from([128, 0, 0, 0, 0, 0, 0, 1]), 4)).toBe(1 / 2 ** 32);
    await expect(createDistinguishGame('pure-pair', { randomBytes: () => new Uint8Array(3) })).rejects.toThrow('invalid byte string');
  });

  /** Review A2 (docs/review-2026-12-31.md). Expected directions by hand: v/|v| in exact arithmetic. */
  it('A2 extreme finite axes are scaled by their largest component first: unit norm and the right direction, where [MAX_VALUE ×3] once became [0, 0, 0]', async () => {
    const M = Number.MAX_VALUE;
    const r3 = 1 / Math.sqrt(3);
    const r2 = Math.SQRT1_2;
    const cases: [number[], number[]][] = [
      [[M, M, M], [r3, r3, r3]],
      [[M, -M, 0], [r2, -r2, 0]],
      [[-M, 0, 0], [-1, 0, 0]],
      [[M, M / 2, 0], [2 / Math.sqrt(5), 1 / Math.sqrt(5), 0]],
      [[5e-324, 0, 0], [1, 0, 0]],
      [[0, -5e-324, 5e-324], [0, -r2, r2]],
      [[1e-200, 1e-200, 1e-200], [r3, r3, r3]],
      [[1e-13, 0, 0], [1, 0, 0]],
      [[0, 0, 5], [0, 0, 1]],
      [[3, 4, 0], [0.6, 0.8, 0]],
      [[-2, 0, 0], [-1, 0, 0]],
      [[1, 2, 2], [1 / 3, 2 / 3, 2 / 3]],
    ];
    for (const [input, want] of cases) {
      const axis = parseAxis(input);
      expect(axis, String(input)).not.toBeNull();
      expect(Math.abs(Math.hypot(...axis!) - 1), String(input)).toBeLessThan(1e-12);
      axis!.forEach((x, i) => expect(x, `${input}[${i}]`).toBeCloseTo(want[i], 14));
    }
    // Through the game: mixed-pair's state 0, [0, 0.6, 0], along [MAX ×3] gives +1 with probability ½(1 + 0.6/√3) = 0.67320…
    // The overflowing [0, 0, 0] gave ½ instead, so u = 0.6 told the two apart.
    for (const [u, outcome] of [[0.6, 1], [0.673, 1], [0.674, -1]] as const) {
      const g = await createDistinguishGame('mixed-pair', fixed(tape(0.2, u)));
      expect(await g.oracles.measure([M, M, M]), String(u)).toBe(outcome);
    }
  });

  it('A2 fails closed: an all-zero axis (−0 too), NaN and ±Infinity are refused, end the game and stay refused', async () => {
    for (const bad of [[0, 0, 0], [-0, 0, -0], [Number.NaN, 0, 0], [0, Number.NaN, 1], [Infinity, 0, 0], [-Infinity, 1, 1], [Number.MAX_VALUE, Infinity, 0]]) {
      expect(parseAxis(bad), String(bad)).toBeNull();
      const g = await createDistinguishGame('pure-pair', fixed(tape(0.2, 0.2)));
      await expect(g.oracles.measure(bad), String(bad)).rejects.toThrow(MEASURE_MESSAGE);
      await expect(g.oracles.measure([0, 0, 1])).rejects.toThrow(MEASURE_MESSAGE);
      await expect(async () => g.finish(0)).rejects.toThrow(MEASURE_MESSAGE);
    }
  });
});
