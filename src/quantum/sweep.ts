/**
 * INV-4: the ceiling is a maximum over measurements, so check it as one. These
 * sweeps evaluate the exact success of thousands of axes (Born rule on the real
 * matrices) and report the largest; the Helstrom value must equal it, and no
 * axis may exceed it.
 */
import { discAxis } from './bloch';
import { bestOnAxis, successOf, type Pair } from './helstrom';
import type { Vec3 } from './matrix';

export interface DiscSweep {
  /** Axis angle in degrees from +z toward +x, rule fixed: outcome + means state 0. */
  readonly angles: number[];
  readonly success: number[];
  readonly max: number;
  readonly argmax: number;
  /** The best constant guess, max(p0, p1), which no axis needs to beat. */
  readonly constant: number;
}

/** Every axis on the disc, `steps` of them evenly spaced over 360°, with the rule "+ means state 0". */
export function sweepDisc(pair: Pair, steps = 3600): DiscSweep {
  const angles: number[] = [];
  const success: number[] = [];
  let max = -1;
  let argmax = 0;
  for (let i = 0; i < steps; i++) {
    const deg = (360 * i) / steps;
    const s = successOf(pair, { axis: discAxis(deg), onPlus: 0, onMinus: 1 });
    angles.push(deg);
    success.push(s);
    if (s > max) {
      max = s;
      argmax = deg;
    }
  }
  return { angles, success, max, argmax, constant: Math.max(pair.p0, 1 - pair.p0) };
}

/** `count` near-uniform axes on the whole Bloch sphere (a Fibonacci lattice), each with its best rule. */
export function sweepSphere(pair: Pair, count = 20000): { max: number; axis: Vec3 } {
  const golden = Math.PI * (3 - Math.sqrt(5));
  let best = { max: -1, axis: [0, 0, 1] as Vec3 };
  for (let i = 0; i < count; i++) {
    const z = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - z * z);
    const t = golden * i;
    const axis: Vec3 = [r * Math.cos(t), r * Math.sin(t), z];
    const s = bestOnAxis(pair, axis).success;
    if (s > best.max) best = { max: s, axis };
  }
  return best;
}
