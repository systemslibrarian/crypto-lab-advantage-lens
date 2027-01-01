/**
 * The worked program and the control, written once in TypeScript so the unit
 * tests and the shared fixtures run exactly what python/solutions/*.py do.
 * The worked program uses Bloch-vector algebra only — it never touches the
 * matrices the challenger samples from.
 */
type Setup = { r0: number[]; r1: number[]; p0: number };
type Oracle = { setup(): unknown; measure(axis: number[]): unknown };

/** Project onto the positive part of p0ρ0 − p1ρ1 (the Holevo–Helstrom measurement). */
export async function worked(oracle: Oracle): Promise<0 | 1> {
  const s = (await oracle.setup()) as Setup;
  const p1 = 1 - s.p0;
  const v = s.r0.map((a, i) => s.p0 * a - p1 * s.r1[i]);
  const length = Math.hypot(...v);
  const c = s.p0 - p1;
  // Eigenvalues (c ± |v|)/2: both ≥ 0 means guess 0 without measuring, both ≤ 0 means guess 1.
  if (length <= Math.abs(c)) return c >= 0 ? 0 : 1;
  const outcome = await oracle.measure(v.map((x) => x / length));
  return outcome === 1 ? 0 : 1;
}

/** Control: always measure along z and read +1 as state 0. */
export async function control(oracle: Oracle): Promise<0 | 1> {
  return (await oracle.measure([0, 0, 1])) === 1 ? 0 : 1;
}
