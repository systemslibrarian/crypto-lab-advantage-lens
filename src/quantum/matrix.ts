/**
 * Complex 2×2 matrices, hand-rolled: the qubit's density operators and the
 * Hermitian difference whose trace norm is the whole lesson. Nothing here
 * knows about Bloch-vector lengths; route A of the trace norm (eigenvalues)
 * lives on top of this file, route B (Euclidean distance) in bloch.ts, and the
 * two share no code path.
 */
export interface C {
  readonly re: number;
  readonly im: number;
}
export type Mat2 = readonly [readonly [C, C], readonly [C, C]];
export type Vec3 = readonly [number, number, number];

export const c = (re: number, im = 0): C => ({ re, im });
export const cadd = (a: C, b: C): C => ({ re: a.re + b.re, im: a.im + b.im });
export const csub = (a: C, b: C): C => ({ re: a.re - b.re, im: a.im - b.im });
export const cmul = (a: C, b: C): C => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
export const cscale = (k: number, a: C): C => ({ re: k * a.re, im: k * a.im });
export const conj = (a: C): C => ({ re: a.re, im: -a.im });
export const abs2 = (a: C): number => a.re * a.re + a.im * a.im;

export const mat = (a: C, b: C, cc: C, d: C): Mat2 => [[a, b], [cc, d]];

/**
 * The density operator of a qubit with Bloch vector r = (x, y, z):
 *   ρ = (1 + xσx + yσy + zσz) / 2 = ½ [[1 + z, x − iy], [x + iy, 1 − z]].
 * (Watrous, TQI §2.1 and the Pauli basis; Nielsen–Chuang eq. 4.6 in another
 * notation.) |r| ≤ 1 is what keeps ρ positive semidefinite.
 */
export function densityFromBloch(r: Vec3): Mat2 {
  const [x, y, z] = r;
  return mat(c((1 + z) / 2), c(x / 2, -y / 2), c(x / 2, y / 2), c((1 - z) / 2));
}

/** ρ = |ψ⟩⟨ψ| for ψ = α|0⟩ + β|1⟩ (normalised by the caller). */
export function densityFromKet(alpha: C, beta: C): Mat2 {
  return mat(c(abs2(alpha)), cmul(alpha, conj(beta)), cmul(beta, conj(alpha)), c(abs2(beta)));
}

export function madd(A: Mat2, B: Mat2): Mat2 {
  return mat(cadd(A[0][0], B[0][0]), cadd(A[0][1], B[0][1]), cadd(A[1][0], B[1][0]), cadd(A[1][1], B[1][1]));
}

export function mscale(k: number, A: Mat2): Mat2 {
  return mat(cscale(k, A[0][0]), cscale(k, A[0][1]), cscale(k, A[1][0]), cscale(k, A[1][1]));
}

/** p0·ρ0 − p1·ρ1: the operator the Holevo–Helstrom theorem takes the trace norm of. */
export function weightedDifference(p0: number, rho0: Mat2, p1: number, rho1: Mat2): Mat2 {
  return madd(mscale(p0, rho0), mscale(-p1, rho1));
}

export function mmul(A: Mat2, B: Mat2): Mat2 {
  const e = (i: 0 | 1, j: 0 | 1): C => cadd(cmul(A[i][0], B[0][j]), cmul(A[i][1], B[1][j]));
  return mat(e(0, 0), e(0, 1), e(1, 0), e(1, 1));
}

export const trace = (A: Mat2): C => cadd(A[0][0], A[1][1]);

/** Tr(A·B), real for Hermitian A and B: the Born probability Tr(Πρ). */
export const traceOfProduct = (A: Mat2, B: Mat2): number => trace(mmul(A, B)).re;

export function isHermitian(A: Mat2, tol = 1e-12): boolean {
  return Math.abs(A[0][0].im) <= tol && Math.abs(A[1][1].im) <= tol
    && Math.abs(A[0][1].re - A[1][0].re) <= tol && Math.abs(A[0][1].im + A[1][0].im) <= tol;
}

/**
 * Eigenvalues of a 2×2 Hermitian matrix [[a, b], [b̄, d]] (a, d real), largest first:
 *   λ± = (a + d)/2 ± sqrt(((a − d)/2)² + |b|²).
 * The characteristic polynomial λ² − (a + d)λ + (ad − |b|²) solved directly.
 */
export function hermitianEigenvalues(A: Mat2): [number, number] {
  if (!isHermitian(A, 1e-9)) throw new RangeError('not Hermitian');
  const a = A[0][0].re;
  const d = A[1][1].re;
  const mean = (a + d) / 2;
  const half = (a - d) / 2;
  const rad = Math.sqrt(half * half + abs2(A[0][1]));
  return [mean + rad, mean - rad];
}

/** ‖A‖₁ = Σ|λᵢ| for Hermitian A — route A of the lab's two trace norms. */
export function traceNorm(A: Mat2): number {
  const [l1, l2] = hermitianEigenvalues(A);
  return Math.abs(l1) + Math.abs(l2);
}

/**
 * A unit eigenvector of Hermitian A for eigenvalue lambda, as a ket (α, β).
 * (A − λ)v = 0: with b = A01, the first row gives (a − λ)α + bβ = 0, so
 * v ∝ (b, λ − a); when b = 0 the matrix is diagonal and v is a basis vector.
 */
export function eigenvector(A: Mat2, lambda: number): [C, C] {
  const a = A[0][0].re;
  const d = A[1][1].re;
  const b = A[0][1];
  if (abs2(b) < 1e-30) {
    return Math.abs(a - lambda) <= Math.abs(d - lambda) ? [c(1), c(0)] : [c(0), c(1)];
  }
  const alpha = b;
  const beta = c(lambda - a);
  const n = Math.sqrt(abs2(alpha) + abs2(beta));
  return [cscale(1 / n, alpha), cscale(1 / n, beta)];
}

/** The Bloch vector of a 2×2 density operator: x = 2 Re ρ10, y = 2 Im ρ10, z = ρ00 − ρ11. */
export function blochOf(rho: Mat2): Vec3 {
  return [2 * rho[1][0].re, 2 * rho[1][0].im, rho[0][0].re - rho[1][1].re];
}

/** A valid density operator: Hermitian, trace one, both eigenvalues ≥ 0. */
export function isDensity(rho: Mat2, tol = 1e-12): boolean {
  if (!isHermitian(rho, tol)) return false;
  if (Math.abs(trace(rho).re - 1) > tol || Math.abs(trace(rho).im) > tol) return false;
  return hermitianEigenvalues(rho)[1] >= -tol;
}
