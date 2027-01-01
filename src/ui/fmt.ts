/** Number formatting for the exhibits. */

/** A probability for display: clamped into [0, 1] first, so rounding can never print 1.0000001. */
export const prob = (x: number, digits = 4): string => Math.min(1, Math.max(0, x)).toFixed(digits);

/** A probability as a percentage, clamped the same way. */
export const pctOf = (x: number, digits = 2): string => `${(100 * Math.min(1, Math.max(0, x))).toFixed(digits)}%`;

/** A signed real for matrix entries and eigenvalues, with −0 shown as 0. */
export const num = (x: number, digits = 4): string => {
  const s = x.toFixed(digits);
  return /^-0\.?0*$/.test(s) ? s.slice(1) : s.replace('-', '−');
};

/** A complex matrix entry a + bi. */
export const cnum = (re: number, im: number, digits = 4): string => {
  if (Math.abs(im) < 10 ** -(digits + 1)) return num(re, digits);
  const sign = im < 0 ? '−' : '+';
  return `${num(re, digits)} ${sign} ${Math.abs(im).toFixed(digits)}i`;
};

/** An angle in degrees, normalised into [0, 360). */
export const normDeg = (deg: number): number => ((deg % 360) + 360) % 360;
