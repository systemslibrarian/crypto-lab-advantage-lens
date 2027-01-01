/**
 * The Challenge: which state did the challenger prepare?
 *
 * Each game draws a hidden bit b with Pr[b = 0] = p0 and prepares one qubit in
 * state ρ_b. Your program may read the public description of the experiment
 * (oracle.setup(): both Bloch vectors and the prior — Kerckhoffs: the states
 * are public, the bit is not), may measure its ONE copy ONCE along an axis of
 * its choosing (oracle.measure([x, y, z]) → +1 or −1, sampled from the Born
 * rule Tr(Π₊ρ_b) on the real 2×2 density matrix), and returns its guess 0 or 1.
 *
 * Exact best success (the Holevo–Helstrom value, ½ + ½‖p0ρ0 − p1ρ1‖₁, derived
 * independently in docs/brief.md): pure-pair 0.853553, mixed-pair 0.75,
 * tilted-prior 0.895285, prior-wins 0.9, identical 0.5.
 */
import type { StudentGame, StudentQuery, WireValue } from 'crypto-lab-hidden-bit/experiments';
import { densityFromBloch, type Vec3 } from '../quantum/matrix';
import { probPlus } from '../quantum/helstrom';

export const EXERCISES = {
  'pure-pair': { r0: [0, 0, 1], r1: [0, 1, 0], p0: 0.5, label: 'Two pure states, equal priors' },
  'mixed-pair': { r0: [0, 0.6, 0], r1: [0, 0, -0.8], p0: 0.5, label: 'Two mixed states, equal priors' },
  'tilted-prior': { r0: [0, 0, 1], r1: [1, 0, 0], p0: 0.75, label: 'Two pure states, prior 3 to 1' },
  'prior-wins': { r0: [0, 0, 0.3], r1: [0, 0, -0.3], p0: 0.9, label: 'Two faint states, prior 9 to 1' },
  identical: { r0: [0.6, 0, 0.8], r1: [0.6, 0, 0.8], p0: 0.5, label: 'One state, prepared for both bits' },
} as const satisfies Record<string, { r0: Vec3; r1: Vec3; p0: number; label: string }>;
export type ExerciseId = keyof typeof EXERCISES;

/** Two 32-bit uniforms per game: one draws the bit, one draws the measurement outcome. */
export const GAME_BYTES = 8;
export const SETUP_LIMIT = 4;

export interface GamePlatform {
  randomBytes(length: number): Uint8Array;
}
const webPlatform: GamePlatform = { randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)) };

export const SETUP_MESSAGE = 'setup takes no arguments.';
export const SETUP_LIMIT_MESSAGE = `setup may be called at most ${SETUP_LIMIT} times in one game.`;
export const MEASURE_MESSAGE = 'measure takes one axis [x, y, z]: three finite numbers, not all zero.';
export const ONCE_MESSAGE = 'Your copy has been measured already: one copy, one measurement.';
export const RETURN_MESSAGE = 'Return your guess: 0 or 1.';
export const CLOSED_MESSAGE = 'This game is already closed.';

/** The uniform in [0, 1) read from four big-endian bytes. */
export const uniformAt = (bytes: Uint8Array, offset: number): number =>
  (((bytes[offset] << 24) >>> 0) + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3]) / 2 ** 32;

/** The hidden bit a tape draws: 0 exactly when its first uniform is below p0. */
export const bitOf = (id: ExerciseId, bytes: Uint8Array): 0 | 1 => (uniformAt(bytes, 0) < EXERCISES[id].p0 ? 0 : 1);

/** Pr[outcome +1] when the challenger's state is ρ_bit and the axis is n (unit). */
export function outcomeProbability(id: ExerciseId, bit: 0 | 1, n: Vec3): number {
  const ex = EXERCISES[id];
  return probPlus(densityFromBloch(bit === 0 ? ex.r0 : ex.r1), n);
}

/**
 * A unit axis from what the program sent, or null when it is not three finite
 * numbers, not all zero.
 *
 * The vector is first divided by its largest absolute component (review A2).
 * Without that step Math.hypot overflows for large finite coordinates —
 * [MAX_VALUE, MAX_VALUE, MAX_VALUE] has length Infinity — and the "normalised"
 * axis came out [0, 0, 0], which is no measurement axis at all. After scaling,
 * one component is ±1 and the rest lie in [−1, 1], so the length lies in
 * [1, √3]: it can neither overflow nor underflow, and every nonzero finite
 * vector — subnormal ones too — gets a unit axis. The Python kit's parse_axis
 * does the same.
 */
export function parseAxis(v: unknown): Vec3 | null {
  if (!Array.isArray(v) || v.length !== 3 || !v.every((x) => typeof x === 'number' && Number.isFinite(x))) return null;
  const m = Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]));
  if (!(m > 0)) return null;
  const u: Vec3 = [v[0] / m, v[1] / m, v[2] / m];
  const len = Math.hypot(u[0], u[1], u[2]);
  return [u[0] / len, u[1] / len, u[2] / len];
}

const fmt = (x: number): string => (Number.isInteger(x) ? String(x) : x.toFixed(4));

export async function createDistinguishGame(id: ExerciseId, platform: GamePlatform = webPlatform): Promise<StudentGame<0 | 1>> {
  const ex = EXERCISES[id];
  if (!ex) throw new TypeError('Unknown construction.');
  const bytes = platform.randomBytes(GAME_BYTES);
  if (!(bytes instanceof Uint8Array) || bytes.length !== GAME_BYTES) throw new Error('Random source returned an invalid byte string.');
  const bit = bitOf(id, bytes);
  const transcript: StudentQuery[] = [];
  let setups = 0;
  let measured: { axis: Vec3; outcome: 1 | -1 } | null = null;
  let closed = false;
  let failure: Error | undefined;
  const fail = (cause: unknown): never => {
    failure ??= cause instanceof Error ? cause : new Error('The oracle failed.');
    throw failure;
  };
  const checkOpen = (): void => {
    if (failure) throw failure;
    if (closed) throw new Error(CLOSED_MESSAGE);
  };
  const parseResult = (raw: unknown): 0 | 1 => {
    checkOpen();
    if (raw !== 0 && raw !== 1) return fail(new TypeError(RETURN_MESSAGE));
    return raw as 0 | 1;
  };
  return {
    oracles: Object.freeze({
      // Zero arguments arrive as [] from Python and as undefined from JavaScript.
      setup: async (argument: unknown) => {
        checkOpen();
        try {
          if (!(argument === undefined || (Array.isArray(argument) && argument.length === 0))) throw new TypeError(SETUP_MESSAGE);
          if (setups >= SETUP_LIMIT) throw new RangeError(SETUP_LIMIT_MESSAGE);
          setups++;
        } catch (error) {
          return fail(error);
        }
        transcript.push({ method: 'setup', input: '()', output: `r0 = [${ex.r0.map(fmt).join(', ')}], r1 = [${ex.r1.map(fmt).join(', ')}], p0 = ${ex.p0}` });
        return { r0: [...ex.r0], r1: [...ex.r1], p0: ex.p0 } as unknown as WireValue;
      },
      measure: async (argument: unknown) => {
        checkOpen();
        let axis: Vec3;
        try {
          if (measured) throw new RangeError(ONCE_MESSAGE);
          const parsed = parseAxis(argument);
          if (!parsed) throw new TypeError(MEASURE_MESSAGE);
          axis = parsed;
        } catch (error) {
          return fail(error);
        }
        const outcome: 1 | -1 = uniformAt(bytes, 4) < outcomeProbability(id, bit, axis) ? 1 : -1;
        measured = { axis, outcome };
        transcript.push({ method: 'measure', input: `axis [${axis.map((x) => x.toFixed(4)).join(', ')}]`, output: outcome === 1 ? '+1' : '−1' });
        return outcome as WireValue;
      },
    }),
    parseResult,
    finish: (answer: 0 | 1) => {
      const guess = parseResult(answer);
      closed = true;
      const won = guess === bit;
      return {
        won,
        title: won ? 'Right: you named the prepared state' : 'Wrong state',
        detail: `The challenger prepared state ${bit}${measured ? `; your measurement gave ${measured.outcome === 1 ? '+1' : '−1'}` : '; you did not measure'}; you guessed ${guess}.`,
        queries: transcript.map((q) => ({ ...q })),
        distinguishing: { bit, guess },
        record: {
          construction: id,
          measured: measured !== null,
          axis: measured ? measured.axis.map((x) => x.toFixed(6)).join(' ') : '',
          outcome: measured ? measured.outcome : 0,
        },
      };
    },
    dispose: () => {
      closed = true;
    },
  };
}
