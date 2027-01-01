import { expect, test, type Page } from '@playwright/test';
import { boot } from './gate';

/**
 * The claims suite (§4.1b): what the page SAYS, re-derived here by separate code.
 * Every exhibit publishes its evidence as JSON. This file rebuilds every density
 * matrix from its Bloch vector itself, finds eigenvalues with a Jacobi rotation
 * solver on the real 4×4 embedding of a complex 2×2 matrix (the page solves the
 * characteristic polynomial), takes Born probabilities by explicit complex
 * matrix products, recomputes every Wilson interval, and checks the n-copy
 * ceilings against explicit 2ⁿ×2ⁿ tensor products.
 */
type V = [number, number, number];
type Cx = [number, number];
const Z999 = 3.2905267314919255;

const wilson = (k: number, n: number, z = Z999): [number, number] => {
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n);
  const r = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - r) / d), Math.min(1, (c + r) / d)];
};

/** Eigenvalues of a real symmetric matrix by cyclic Jacobi rotations. */
function jacobi(input: number[][]): number[] {
  const a = input.map((row) => [...row]);
  const n = a.length;
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] ** 2;
    if (off < 1e-30) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(a[p][q]) < 1e-300) continue;
      const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      for (let k = 0; k < n; k++) {
        const akp = a[k][p];
        const akq = a[k][q];
        a[k][p] = c * akp - s * akq;
        a[k][q] = s * akp + c * akq;
      }
      for (let k = 0; k < n; k++) {
        const apk = a[p][k];
        const aqk = a[q][k];
        a[p][k] = c * apk - s * aqk;
        a[q][k] = s * apk + c * aqk;
      }
    }
  }
  return a.map((row, i) => row[i]);
}

/** ‖M‖₁ for a Hermitian 2×2 given as rows of [re, im, re, im]: the real embedding [[A, −B], [B, A]] has each eigenvalue twice. */
function traceNormOf(m: number[][]): number {
  const A = [[m[0][0], m[0][2]], [m[1][0], m[1][2]]];
  const B = [[m[0][1], m[0][3]], [m[1][1], m[1][3]]];
  const big = [
    [A[0][0], A[0][1], -B[0][0], -B[0][1]],
    [A[1][0], A[1][1], -B[1][0], -B[1][1]],
    [B[0][0], B[0][1], A[0][0], A[0][1]],
    [B[1][0], B[1][1], A[1][0], A[1][1]],
  ];
  return jacobi(big).reduce((s, l) => s + Math.abs(l), 0) / 2;
}

/** ρ from a Bloch vector, built here: ½[[1 + z, x − iy], [x + iy, 1 − z]] as complex pairs. */
const rho = (r: V): Cx[][] => [[[(1 + r[2]) / 2, 0], [r[0] / 2, -r[1] / 2]], [[r[0] / 2, r[1] / 2], [(1 - r[2]) / 2, 0]]];
const cm = (a: Cx, b: Cx): Cx => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
/** Tr(Π₊ρ) by explicit product, Π₊ = ρ(n) for unit n. */
const born = (r: V, n: V): number => {
  const P = rho(n);
  const R = rho(r);
  let t = 0;
  for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) t += cm(P[i][k], R[k][i])[0];
  return t;
};
const flat = (m: Cx[][]): number[][] => m.map((row) => row.flatMap((z) => z));
const diffOf = (p0: number, r0: V, r1: V): number[][] => {
  const a = rho(r0);
  const b = rho(r1);
  return flat(a.map((row, i) => row.map((z, j): Cx => [p0 * z[0] - (1 - p0) * b[i][j][0], p0 * z[1] - (1 - p0) * b[i][j][1]])));
};
const disc = (deg: number, len = 1): V => [len * Math.sin((deg * Math.PI) / 180), 0, len * Math.cos((deg * Math.PI) / 180)];

async function raw<T>(page: Page, id: string): Promise<T> {
  return JSON.parse((await page.locator(`#${id} pre`).textContent()) ?? 'null') as T;
}
async function openTab(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('tab', { name }).click();
  await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
}
type Cp = { n: number; wins: number; rate: number; lo: number; hi: number };

/** INV-1 and the band: every checkpoint's interval recomputed, and the chart draws a band point for every line point. */
async function checkRun(page: Page, chartId: string, cps: Cp[], rounds: number, wins: number): Promise<void> {
  expect(cps.at(-1)!.n).toBe(rounds);
  expect(cps.at(-1)!.wins).toBe(wins);
  for (const c of cps) {
    const [lo, hi] = wilson(c.wins, c.n);
    expect(c.lo).toBeCloseTo(lo, 12);
    expect(c.hi).toBeCloseTo(hi, 12);
    expect(c.rate).toBe(c.wins / c.n);
  }
  const g = page.locator(`#${chartId} svg g.banded`);
  await expect(g).toHaveCount(1);
  await expect(page.locator(`#${chartId} svg polyline.rate`)).toHaveCount(1);
  const bandPts = (await g.locator('polygon.band').getAttribute('points'))!.trim().split(/\s+/).length;
  const linePts = (await g.locator('polyline.rate').getAttribute('points'))!.trim().split(/\s+/).length;
  expect(linePts).toBe(cps.length);
  expect(bandPts).toBe(2 * cps.length);
}

/** A1: the crossing counts recomputed here; the callout appears exactly when the rate crosses, and says pointwise. */
async function checkCrossings(page: Page, cps: Cp[], ceiling: number): Promise<void> {
  const above = cps.filter((c) => c.wins / c.n > ceiling).length;
  const bandAbove = cps.filter((c) => wilson(c.wins, c.n)[0] > ceiling).length;
  const callout = page.locator('#gm-above');
  if (above === 0) {
    await expect(callout).toHaveCount(0);
    return;
  }
  await expect(callout).toHaveAttribute('data-above', String(above));
  await expect(callout).toHaveAttribute('data-band-above', String(bandAbove));
  await expect(callout).toHaveAttribute('data-looks', String(cps.length));
  const last = cps.at(-1)!;
  await expect(callout).toHaveAttribute('data-final-above', String(last.wins / last.n > ceiling));
  await expect(callout).toHaveAttribute('data-final-band-above', String(wilson(last.wins, last.n)[0] > ceiling));
  await expect(callout).toContainText('nominal 99.9% pointwise Wilson interval');
  await expect(callout).toContainText('repeated looks increase the chance of a crossing');
  await expect(callout).toContainText('not the proportion one run measures');
  if (bandAbove > 0) await expect(callout).toContainText(`${cps.length} × 0.05% = ${(100 * Math.min(1, cps.length * 0.0005)).toFixed(1)}%`);
  else await expect(callout).toContainText('every band still reaches down to the ceiling');
}

test.describe('displayed claims', () => {
  test('two coins: the ceiling is ½ + ½|A − B|, every band is a Wilson interval, and no rate line is drawn without its band', async ({ page }) => {
    await boot(page, 'dark');
    type Data = { a: number; b: number; rule: string; tv: number; ceiling: number; theory: number; rounds: number; wins: number; counts: number[][]; checkpoints: Cp[] };
    const d = await raw<Data>(page, 'cn-raw');
    expect([d.a, d.b, d.rule, d.rounds]).toEqual([0.7, 0.4, 'heads-a', 1000]);
    expect(d.tv).toBeCloseTo(0.3, 14);
    expect(d.ceiling).toBeCloseTo(0.65, 14);
    expect(d.theory).toBeCloseTo(0.65, 14);
    expect(d.counts.flat().reduce((x, y) => x + y, 0)).toBe(1000);
    expect(d.counts[0][0] + d.counts[1][1]).toBe(d.wins);
    await checkRun(page, 'cn-chart', d.checkpoints, d.rounds, d.wins);
    await expect(page.locator('#cn-readout [data-field="ceiling"]')).toHaveText('0.6500');
    // A different rule: heads means B, exact success ½(0.3) + ½(0.4) = 0.35.
    await page.locator('#cn-rule').selectOption('heads-b');
    await expect(page.locator('#cn-out .evidence-retired')).toContainText('retired');
    await page.locator('#cn-n').selectOption('10000');
    await page.locator('#cn-run').click();
    await expect.poll(async () => (await raw<Data>(page, 'cn-raw')).rule).toBe('heads-b');
    const e = await raw<Data>(page, 'cn-raw');
    expect(e.theory).toBeCloseTo(0.35, 14);
    expect(Math.abs(e.wins / e.rounds - 0.35)).toBeLessThan(4.5 * Math.sqrt((0.35 * 0.65) / e.rounds));
    // No-op guard: the same value again retires nothing.
    await page.locator('#cn-rule').dispatchEvent('change');
    await page.locator('#cn-a').dispatchEvent('input');
    await expect(page.locator('#cn-out .verdict[data-verdict]')).toHaveCount(1);
    // Failure path names its cause.
    await page.locator('#cn-b').fill('140');
    await page.locator('#cn-run').click();
    await expect(page.locator('#cn-out .verdict[data-verdict="refused-input"]')).toContainText('from 0 to 100');
  });

  test('the game: your axis’s exact success re-derived by the Born rule here; INV-1 band on every point; INV-3 at 10000 rounds', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /The game/);
    type Data = { r0: V; r1: V; p0: number; axisDeg: number; axis: V; theory: number; ceiling: number; rounds: number; wins: number; counts: number[][]; checkpoints: Cp[] };
    const d = await raw<Data>(page, 'gm-raw');
    expect(d.r0[2]).toBeCloseTo(1, 14);
    expect(d.r1[0]).toBeCloseTo(1, 14);
    expect(d.axisDeg).toBe(0);
    expect(d.theory).toBeCloseTo(0.5 * born(d.r0, d.axis) + 0.5 * (1 - born(d.r1, d.axis)), 12);
    expect(d.theory).toBeCloseTo(0.75, 12);
    expect(d.ceiling).toBeCloseTo(0.5 + traceNormOf(diffOf(0.5, d.r0, d.r1)) / 2, 12);
    await checkRun(page, 'gm-chart', d.checkpoints, d.rounds, d.wins);
    await checkCrossings(page, d.checkpoints, d.ceiling);
    // 10000 rounds at the optimal axis, 315°: the exact success equals the ceiling, and the sample agrees.
    await page.locator('#gm-axis').evaluate((el) => {
      (el as HTMLInputElement).value = '315';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.locator('#gm-out .evidence-retired')).toContainText('retired');
    await page.locator('#gm-n').selectOption('10000');
    await page.locator('#gm-run').click();
    await expect.poll(async () => (await raw<Data>(page, 'gm-raw')).axisDeg).toBe(315);
    const e = await raw<Data>(page, 'gm-raw');
    const exact = 0.5 * born(e.r0, e.axis) + 0.5 * (1 - born(e.r1, e.axis));
    expect(exact).toBeCloseTo(0.853553390593274, 12);
    expect(e.theory).toBeCloseTo(exact, 12);
    expect(Math.abs(e.wins / e.rounds - exact)).toBeLessThan(4.5 * Math.sqrt((exact * (1 - exact)) / e.rounds));
    await checkRun(page, 'gm-chart', e.checkpoints, e.rounds, e.wins);
    await checkCrossings(page, e.checkpoints, e.ceiling);
    // A1: the bands are called pointwise, and nothing says the rate must come back under the ceiling.
    await expect(page.locator('#panel-game')).toContainText('nominal 99.9% pointwise Wilson interval');
    const body = (await page.locator('body').textContent()) ?? '';
    expect(body).not.toMatch(/falls? back|once in a thousand looks/);
    // No-op guard: an input event that leaves the slider at 315 keeps the fresh result.
    await page.locator('#gm-axis').dispatchEvent('input');
    await expect(page.locator('#gm-out .verdict[data-verdict]')).toHaveCount(1);
  });

  test('the reveal: the trace norm two independent ways (INV-2), and the ceiling is the maximum of a sweep done here (INV-4)', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /The reveal/);
    type Data = { r0: V; r1: V; difference: number[][]; eigenvalues: number[]; traceNormEigen: number; traceNormBloch: number; ceiling: number; sweep: { max: number; argmax: number } };
    for (const [t0, l0, t1, l1] of [[0, 1, 90, 1], [30, 0.8, 200, 0.45], [10, 1, 10, 1], [0, 1, 180, 1]]) {
      await page.locator('#rv-t0').fill(String(t0));
      await page.locator('#rv-l0').fill(String(l0));
      await page.locator('#rv-t1').fill(String(t1));
      await page.locator('#rv-l1').fill(String(l1));
      await page.locator('#rv-run').click();
      await expect(page.locator('#rv-out .verdict[data-verdict="ceiling-confirmed"]')).toBeVisible();
      const d = await raw<Data>(page, 'rv-raw');
      const r0 = disc(t0, l0);
      const r1 = disc(t1, l1);
      r0.forEach((x, i) => expect(d.r0[i]).toBeCloseTo(x, 12));
      const viaJacobi = traceNormOf(diffOf(0.5, r0, r1)) * 2; // diffOf weights by ½
      const viaDistance = Math.hypot(r0[0] - r1[0], r0[1] - r1[1], r0[2] - r1[2]);
      expect(Math.abs(d.traceNormEigen - d.traceNormBloch)).toBeLessThan(1e-12);
      expect(d.traceNormEigen).toBeCloseTo(viaJacobi, 12);
      expect(d.traceNormBloch).toBeCloseTo(viaDistance, 12);
      expect(traceNormOf(d.difference)).toBeCloseTo(viaJacobi, 12);
      expect(d.ceiling).toBeCloseTo(0.5 + viaDistance / 4, 12);
      // An independent 7200-axis sweep by explicit Born products.
      let best = -1;
      for (let i = 0; i < 7200; i++) {
        const n = disc(i / 20);
        best = Math.max(best, 0.5 * born(r0, n) + 0.5 * (1 - born(r1, n)));
      }
      expect(best).toBeLessThanOrEqual(d.ceiling + 1e-12);
      expect(d.ceiling - best).toBeLessThan(1e-6);
      expect(Math.abs(d.sweep.max - best)).toBeLessThan(1e-6);
      const checks = await page.locator('#rv-checks [data-check]').evaluateAll((n) => n.map((e) => (e as HTMLElement).dataset.ok));
      expect(checks).toEqual(['true', 'true', 'true']);
    }
    await page.locator('#rv-l0').fill('1.2');
    await expect(page.locator('#rv-out .evidence-retired')).toContainText('retired');
    await page.locator('#rv-run').click();
    await expect(page.locator('#rv-out .verdict[data-verdict="refused-input"]')).toContainText('from 0 (completely mixed) to 1 (pure)');
  });

  test('push it: the priors stay inside the norm (INV-5) — p0 = 0.9 gives 0.952769…, not 0.853553…; orthogonal 1, identical and perpendicular ½, prior 1 gives 1', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /Push it/);
    type Data = { case: string; r0: V; r1: V; p0: number; traceNormEigen: number; traceNormBloch: number; ceiling: number; droppedPriors: number; theory: number; rounds: number; wins: number; lo: number; hi: number };
    const expected: Record<string, { ceiling: number; theory: number }> = {
      orthogonal: { ceiling: 1, theory: 1 },
      identical: { ceiling: 0.5, theory: 0.5 },
      perpendicular: { ceiling: 0.853553390593274, theory: 0.5 },
      priors: { ceiling: 0.952769256906871, theory: 0.952769256906871 },
      'prior-one': { ceiling: 1, theory: 1 },
    };
    for (const [id, want] of Object.entries(expected)) {
      await page.locator('#pu-case').selectOption(id);
      await page.locator('#pu-run').click();
      await expect.poll(async () => (await raw<Data>(page, 'pu-raw')).case).toBe(id);
      const d = await raw<Data>(page, 'pu-raw');
      const viaJacobi = traceNormOf(diffOf(d.p0, d.r0, d.r1));
      expect(d.traceNormEigen).toBeCloseTo(viaJacobi, 12);
      expect(Math.abs(d.traceNormEigen - d.traceNormBloch)).toBeLessThan(1e-12);
      expect(d.ceiling).toBeCloseTo(0.5 + viaJacobi / 2, 12);
      expect(d.ceiling, id).toBeCloseTo(want.ceiling, 12);
      expect(d.theory, id).toBeCloseTo(want.theory, 12);
      expect(d.ceiling).toBeLessThanOrEqual(1);
      if (id === 'priors') {
        expect(d.p0).toBe(0.9);
        expect(d.droppedPriors).toBeCloseTo(0.8535533905932737, 12);
        expect(Math.abs(d.ceiling - d.droppedPriors)).toBeGreaterThan(0.09);
        await expect(page.locator('#pu-readout [data-field="dropped"]')).toContainText('wrong for these priors');
      }
      const [lo, hi] = wilson(d.wins, d.rounds);
      expect(d.lo).toBeCloseTo(lo, 12);
      expect(d.hi).toBeCloseTo(hi, 12);
      if (want.theory === 1) expect(d.wins).toBe(d.rounds);
      else expect(Math.abs(d.wins / d.rounds - want.theory)).toBeLessThan(4.5 * Math.sqrt((want.theory * (1 - want.theory)) / d.rounds));
      await expect(page.locator('#pu-readout [data-field="dropped"]')).toHaveAttribute('data-dropped', id === 'priors' || id === 'prior-one' ? 'wrong' : 'equal-priors');
      // Guard against a probability printed above 1.
      for (const t of await page.locator('#pu-readout dd').allTextContents()) for (const m of t.matchAll(/\b1\.0*[1-9]\d*/g)) throw new Error(`printed ${m[0]}`);
    }
  });

  test('push it, review A4: orthogonal states with p0 = 0.9 — the equal-prior formula coincides for this pair, and the page does not say the priors are equal', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /Push it/);
    type Data = { case: string; r0: V; r1: V; p0: number; ceiling: number; droppedPriors: number; droppedKind: string };
    const dropped = page.locator('#pu-readout [data-field="dropped"]');
    for (const [id, p0, kind] of [['orthogonal', '0.9', 'coincides'], ['orthogonal', '0.5', 'equal-priors'], ['priors', '0.9', 'wrong'], ['orthogonal', '0.2', 'coincides']] as const) {
      await page.locator('#pu-case').selectOption(id);
      await page.locator('#pu-p0').fill(p0);
      await page.locator('#pu-run').click();
      await expect.poll(async () => { const d = await raw<Data>(page, 'pu-raw'); return `${d.case}:${d.p0}`; }).toBe(`${id}:${Number(p0)}`);
      const d = await raw<Data>(page, 'pu-raw');
      // Both numbers recomputed here: the weighted norm by Jacobi, the dropped form from ‖ρ0 − ρ1‖₁ (diffOf weights by ½, so ×2).
      const ceiling = 0.5 + traceNormOf(diffOf(d.p0, d.r0, d.r1)) / 2;
      const droppedHere = 0.5 + (traceNormOf(diffOf(0.5, d.r0, d.r1)) * 2) / 4;
      expect(d.ceiling).toBeCloseTo(ceiling, 12);
      expect(d.droppedPriors).toBeCloseTo(droppedHere, 12);
      if (id === 'orthogonal') {
        expect(ceiling).toBeCloseTo(1, 12);
        expect(droppedHere).toBeCloseTo(1, 12);
      }
      await expect(dropped).toHaveAttribute('data-dropped', kind);
      expect(d.droppedKind).toBe(kind);
      if (kind === 'coincides') {
        await expect(dropped).toContainText('coincides for this pair; not generally valid');
        await expect(dropped).not.toContainText('because the priors are equal');
      } else if (kind === 'equal-priors') await expect(dropped).toContainText('because the priors are equal');
      else await expect(dropped).toContainText('wrong for these priors');
    }
  });

  test('the negative claim: every one-copy check passes and 25 copies beat the one-copy ceiling anyway', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /Why it matters/);
    await page.locator('#wm-run').click();
    const out = page.locator('#wm-out');
    // 1. Reached.
    await expect(out.locator('.verdict[data-verdict="one-copy-checks-pass-copies-beat-ceiling"]')).toBeVisible({ timeout: 30_000 });
    // 2. Every check is enforced and green.
    const keys = await out.locator('#wm-checks [data-check]').evaluateAll((n) => n.map((e) => `${(e as HTMLElement).dataset.check}:${(e as HTMLElement).dataset.ok}`));
    expect(keys).toEqual(['two-routes:true', 'sweep-max:true', 'one-copy-run:true', 'copies-under-own-ceiling:true']);
    await expect(out.locator('[data-enforced="false"]')).toHaveCount(0);
    type Data = {
      r0: V; r1: V; overlap: number;
      oneCopy: { ceiling: number; traceNormEigen: number; traceNormBloch: number; axis: V; rounds: number; wins: number; lo: number; hi: number };
      copies: { n: number; games: number; wins: number; lo: number; hi: number; q0: number; q1: number; majorityExact: number; ceiling: number; ceilingKind: string };
      identical: { overlap: number; ceiling: number };
      table: { n: number; collective: number; majority: number }[];
    };
    const d = await raw<Data>(page, 'wm-raw');
    // The pair: |0⟩ and cos(π/16)|0⟩ + sin(π/16)|1⟩. Overlap and ceilings from kets, independently.
    const k0 = [1, 0];
    const k1 = [Math.cos(Math.PI / 16), Math.sin(Math.PI / 16)];
    const F = (k0[0] * k1[0] + k0[1] * k1[1]) ** 2;
    expect(d.overlap).toBeCloseTo(F, 12);
    expect(d.oneCopy.ceiling).toBeCloseTo(0.5 + 0.5 * Math.sqrt(1 - F), 12);
    expect(d.oneCopy.ceiling).toBeCloseTo(0.5975451610080642, 12);
    expect(d.oneCopy.traceNormEigen).toBeCloseTo(traceNormOf(diffOf(0.5, d.r0, d.r1)) * 2, 12);
    // n-copy ceilings for n = 1, 3, 5 from explicit 2ⁿ-dimensional tensor products and Jacobi.
    const kron = (k: number[], n: number): number[] => (n === 0 ? [1] : kron(k, n - 1).flatMap((x) => k.map((y) => x * y)));
    for (const row of d.table.filter((r) => r.n <= 5)) {
      const a = kron(k0, row.n);
      const b = kron(k1, row.n);
      const M = a.map((ai, i) => a.map((aj, j) => 0.5 * ai * aj - 0.5 * b[i] * b[j]));
      expect(row.collective).toBeCloseTo(0.5 + 0.5 * jacobi(M).reduce((s, l) => s + Math.abs(l), 0), 10);
    }
    // Majority of n independent one-copy guesses, by binomial sum.
    const maj = (p: number, n: number): number => {
      let s = 0;
      for (let k = (n + 1) / 2; k <= n; k++) {
        let c = 1;
        for (let j = 0; j < k; j++) c = (c * (n - j)) / (j + 1);
        s += c * p ** k * (1 - p) ** (n - k);
      }
      return s;
    };
    // A3: each copy's conditional success from the published axis, by the Born rule here; then p0·Tail(q0) + p1·Tail(q1).
    const q0 = born(d.r0, d.oneCopy.axis);
    const q1 = 1 - born(d.r1, d.oneCopy.axis);
    expect(d.copies.q0).toBeCloseTo(q0, 12);
    expect(d.copies.q1).toBeCloseTo(q1, 12);
    expect(d.copies.majorityExact).toBeCloseTo(0.5 * maj(q0, 25) + 0.5 * maj(q1, 25), 12);
    expect(d.copies.majorityExact).toBeCloseTo(maj(d.oneCopy.ceiling, 25), 12);
    d.table.forEach((row) => expect(row.majority, `n = ${row.n}`).toBeCloseTo(0.5 * maj(q0, row.n) + 0.5 * maj(q1, row.n), 12));
    expect(d.copies.majorityExact).toBeCloseTo(0.8400971018346536, 12);
    expect(d.copies.ceiling).toBeCloseTo(0.8940017744455127, 12);
    const [lo, hi] = wilson(d.copies.wins, d.copies.games);
    expect(d.copies.lo).toBeCloseTo(lo, 12);
    expect(d.copies.hi).toBeCloseTo(hi, 12);
    // The property the one-copy bound does not give: 25 copies clear it.
    expect(d.copies.lo).toBeGreaterThan(d.oneCopy.ceiling);
    expect(Math.abs(d.copies.wins / d.copies.games - d.copies.majorityExact)).toBeLessThan(4.5 * Math.sqrt(0.16 / d.copies.games));
    // 3. The limitation is stated, visibly.
    const claim = out.locator('.negative-claim[data-claim="negative"]');
    await expect(claim).toBeVisible();
    await expect(claim).toContainText('The one-copy numerical ceiling does not bound the many-copy experiment');
    await expect(claim).toContainText('twenty-five copies, each measured on its own and majority-voted, still beat it');
    // A5: the theorem still applies — to the tensor-product state — and identical states never become distinguishable.
    await expect(claim).toContainText('The Holevo–Helstrom theorem still applies');
    await expect(claim).toContainText('tensor product ρ_b⊗25');
    await expect(claim).toContainText('identical states stay indistinguishable at ½ however many copies there are');
    await expect(claim).not.toContainText('says nothing about');
    expect(d.identical.overlap).toBe(1);
    expect(d.identical.ceiling).toBe(0.5);
    await expect(out.locator('[data-field="identical-ceiling"]')).toContainText('0.5000');
    // The joint optimum is labelled analytic, not implemented.
    expect(d.copies.ceilingKind).toBe('analytic, not implemented');
    await expect(out.locator('[data-field="many-ceiling"]')).toContainText('analytic');
    await expect(out.locator('[data-field="many-ceiling"]')).toContainText('does not implement');
    await expect(out.locator('#wm-table thead')).toContainText('analytic, not implemented');
    await expect(out.locator('#wm-chart .legend')).toContainText('analytic, not implemented');
  });
});
