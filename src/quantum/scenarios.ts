/** The pairs of states the exhibits start from. Angles are degrees on the disc, from |0⟩ toward |+⟩. */
import { discPoint } from './bloch';
import type { Pair } from './helstrom';
import type { Vec3 } from './matrix';

export interface Preset {
  readonly label: string;
  readonly t0: number;
  readonly l0: number;
  readonly t1: number;
  readonly l1: number;
}

export const GAME_PRESETS = {
  'zero-plus': { label: '|0⟩ and |+⟩ (pure, 90° apart on the disc)', t0: 0, l0: 1, t1: 90, l1: 1 },
  sixty: { label: '|0⟩ and a pure state 60° away', t0: 0, l0: 1, t1: 60, l1: 1 },
  mixed: { label: 'Two mixed states (inside the disc)', t0: 20, l0: 0.7, t1: 160, l1: 0.5 },
} as const satisfies Record<string, Preset>;
export type GamePresetId = keyof typeof GAME_PRESETS;

export const pairOf = (p: Pick<Preset, 't0' | 'l0' | 't1' | 'l1'>, p0 = 0.5): Pair => ({ r0: discPoint(p.t0, p.l0), r1: discPoint(p.t1, p.l1), p0 });

/** The cases of exhibit 04. `axis` null means: play the Helstrom measurement. */
export interface PushCase {
  readonly label: string;
  readonly r0: Vec3;
  readonly r1: Vec3;
  readonly p0: number;
  readonly axisDeg: number | null;
  readonly lesson: string;
}

export const PUSH_CASES = {
  orthogonal: {
    label: 'Orthogonal states: |0⟩ and |1⟩',
    r0: [0, 0, 1], r1: [0, 0, -1], p0: 0.5, axisDeg: null,
    lesson: 'Opposite ends of the disc. ρ0 − ρ1 has eigenvalues +1 and −1, its trace norm is 2, and the ceiling is exactly 1: measuring along z names the state every time. The display is clamped so rounding can never print a probability above 1.',
  },
  identical: {
    label: 'Identical states',
    r0: [0.6, 0, 0.8], r1: [0.6, 0, 0.8], p0: 0.5, axisDeg: null,
    lesson: 'Both bits prepare the same state, so ρ0 − ρ1 = 0. Every axis gives exactly ½ and every axis is optimal; nothing on the page divides by |r0 − r1|, so this case needs no special handling.',
  },
  perpendicular: {
    label: '|0⟩ and |+⟩, axis perpendicular to r0 − r1',
    r0: [0, 0, 1], r1: [1, 0, 0], p0: 0.5, axisDeg: 45,
    lesson: 'The 45° axis is perpendicular to r0 − r1. Both states then give +1 with the same probability, so the outcome carries no information and the success is exactly ½.',
  },
  priors: {
    label: '|0⟩ and |+⟩ with unequal priors',
    r0: [0, 0, 1], r1: [1, 0, 0], p0: 0.9, axisDeg: null,
    lesson: 'The priors go inside the norm: ½ + ½‖p0ρ0 − p1ρ1‖₁. The best axis tilts toward the likelier state, and the equal-prior formula gives the wrong number.',
  },
  'prior-one': {
    label: 'A prior of 1: state 0 is certain',
    r0: [0, 0, 1], r1: [1, 0, 0], p0: 1, axisDeg: null,
    lesson: 'With p0 = 1, p0ρ0 − p1ρ1 = ρ0 has no negative eigenvalue: the best strategy measures nothing and always says 0, and it is always right.',
  },
} as const satisfies Record<string, PushCase>;
export type PushCaseId = keyof typeof PUSH_CASES;

/** The negative-claim fixture: |0⟩ and the pure state 22.5° away on the disc. */
export const FIXTURE: Pair = { r0: discPoint(0), r1: discPoint(22.5), p0: 0.5 };
export const FIXTURE_COPIES = 25;
export const FIXTURE_ROUNDS = 4000;
export const FIXTURE_GAMES = 4000;
