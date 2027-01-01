/**
 * Route B of the trace norm: geometry of Bloch vectors, no matrices.
 *
 * For qubits, ρ0 − ρ1 = ((r0 − r1)·σ)/2 has eigenvalues ±|r0 − r1|/2, so
 *   ‖ρ0 − ρ1‖₁ = |r0 − r1|          (Euclidean distance).
 * With priors, p0ρ0 − p1ρ1 = ((p0 − p1)·1 + v·σ)/2 with v = p0·r0 − p1·r1, whose
 * eigenvalues are ((p0 − p1) ± |v|)/2, so
 *   ‖p0ρ0 − p1ρ1‖₁ = max(|p0 − p1|, |v|).
 * This file imports nothing from matrix.ts: the claims suite compares the two
 * routes, and a shared helper would make that comparison agree with itself.
 */
export type Vec3 = readonly [number, number, number];

export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (k: number, a: Vec3): Vec3 => [k * a[0], k * a[1], k * a[2]];

/** |r0 − r1|: the trace norm of ρ0 − ρ1, read straight off the Bloch ball. */
export function blochDistance(r0: Vec3, r1: Vec3): number {
  return norm(sub(r0, r1));
}

/** max(|p0 − p1|, |p0·r0 − p1·r1|): the trace norm of p0ρ0 − p1ρ1, from geometry alone. */
export function weightedBlochNorm(r0: Vec3, r1: Vec3, p0: number): number {
  const p1 = 1 - p0;
  return Math.max(Math.abs(p0 - p1), norm(sub(scale(p0, r0), scale(p1, r1))));
}

/** A unit axis on the disc (the x–z great circle) at `deg` degrees from +z toward +x. */
export function discAxis(deg: number): Vec3 {
  const t = (deg * Math.PI) / 180;
  return [Math.sin(t), 0, Math.cos(t)];
}

/** The point on the disc at angle `deg` from +z toward +x, at distance `len` from the centre. */
export function discPoint(deg: number, len = 1): Vec3 {
  const [x, y, z] = discAxis(deg);
  return [len * x, len * y, len * z];
}
