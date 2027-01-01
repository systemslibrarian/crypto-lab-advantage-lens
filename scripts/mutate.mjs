#!/usr/bin/env node
/*
 * Mutation runner (§4.1c). Every mutation is a CONCRETE PATCH — file, an anchor
 * that must occur exactly once, its replacement — never a sentence. A KILL is
 * defined by four rules, all enforced here:
 *   1. the owning test PASSED unmutated, in this same run;
 *   2. the patch actually CHANGED the file (anchor found exactly once);
 *   3. the run served the MUTATED code — the built bundle's hash moved;
 *   4. a patch that does not compile is DOES NOT BUILD, never a kill.
 * A red run whose output is a build error, a server that never started or a
 * refused connection is classified, not counted. Playwright runs with CI=1 so
 * `reuseExistingServer` is off and no stale server can answer.
 *
 * The records in mutations/observed.json are written by this script from what
 * it ran. Nothing in that file is typed by hand.
 *
 * Usage: node scripts/mutate.mjs            all mutations
 *        node scripts/mutate.mjs M03 M07    selected ids
 */
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

// Both runners treat the name as a REGULAR EXPRESSION. An unescaped "[00]" in a
// test name once matched nothing, ran zero tests and passed — the §4.1e hazard —
// so names are escaped here AND every owner run must report a nonzero count.
const re = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const UNIT = (name) => `npx vitest run -t ${JSON.stringify(re(name))}`;
// --retries=0: a retry that passes on a lucky draw would read as a survivor.
const CLAIM = (name) => `npx playwright test --project=claims --retries=0 -g ${JSON.stringify(re(name))}`;
const A11Y = `npx playwright test --project=a11y --retries=0 -g "dark theme$"`;

export const MUTATIONS = [
  {
    id: 'M01', what: 'route A: the eigenvalues lose the off-diagonal term |b|²',
    file: 'src/quantum/matrix.ts',
    anchor: '  const rad = Math.sqrt(half * half + abs2(A[0][1]));',
    replace: '  const rad = Math.sqrt(half * half + 0 * abs2(A[0][1]));',
    owner: UNIT('known answers: |0⟩ vs |+⟩ = √2'),
  },
  {
    id: 'M02', what: 'route B: the Bloch distance forgets the y component',
    file: 'src/quantum/bloch.ts',
    anchor: 'export const norm = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);',
    replace: 'export const norm = (a: Vec3): number => Math.hypot(a[0], 0 * a[1], a[2]);',
    owner: UNIT('eigenvalue route and Euclidean route agree to 1e-12'),
  },
  {
    id: 'M03', what: 'INV-5: the ceiling drops the priors (equal-prior form)',
    file: 'src/quantum/helstrom.ts',
    anchor: '  const difference = weightedDifference(pair.p0, rho0, 1 - pair.p0, rho1);',
    replace: '  const difference = weightedDifference(0.5, rho0, 0.5, rho1);',
    owner: CLAIM('push it: the priors stay inside the norm (INV-5)'),
  },
  {
    id: 'M04', what: 'Born rule: the projector for + points the wrong way',
    file: 'src/quantum/helstrom.ts',
    anchor: 'export const projectorPlus = (n: Vec3): Mat2 => densityFromBloch(n);',
    replace: 'export const projectorPlus = (n: Vec3): Mat2 => densityFromBloch([-n[0], -n[1], -n[2]]);',
    owner: CLAIM('the game: your axis’s exact success re-derived'),
  },
  {
    id: 'M05', what: 'INV-4: the sweep covers only half the circle',
    file: 'src/quantum/sweep.ts',
    anchor: '    const deg = (360 * i) / steps;',
    replace: '    const deg = (180 * i) / steps;',
    owner: CLAIM('the reveal: the trace norm two independent ways'),
  },
  {
    id: 'M06', what: 'the game measures state 0 whatever the hidden bit',
    file: 'src/quantum/games.ts',
    anchor: '\n    const outcome = strategy.axis === null ? 1 : measureOnce(rho[bit], strategy.axis, rng());',
    replace: '\n    const outcome = strategy.axis === null ? 1 : measureOnce(rho[bit * 0], strategy.axis, rng());',
    owner: CLAIM('the game: your axis’s exact success re-derived'),
  },
  {
    id: 'M07', what: 'the Wilson band is computed with half its radius',
    file: 'src/rng.ts',
    anchor: '  const r = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));',
    replace: '  const r = 0.5 * z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));',
    owner: CLAIM('two coins: the ceiling is ½ + ½|A − B|'),
  },
  {
    id: 'M08', what: 'INV-1: the rate line is drawn with an empty band',
    file: 'src/ui/chart.ts',
    anchor: "points: [...upper, ...lower].join(' '), 'data-band'",
    replace: "points: [...upper, ...lower].slice(0, 0).join(' '), 'data-band'",
    owner: CLAIM('two coins: the ceiling is ½ + ½|A − B|'),
  },
  {
    id: 'M09', what: 'the coins’ total variation distance is halved',
    file: 'src/quantum/games.ts',
    anchor: '  return (Math.abs(a - b) + Math.abs(1 - a - (1 - b))) / 2;',
    replace: '  return (Math.abs(a - b) + Math.abs(1 - a - (1 - b))) / 4;',
    owner: CLAIM('two coins: the ceiling is ½ + ½|A − B|'),
  },
  {
    id: 'M10', what: 'the n-copy ceiling uses one copy too many',
    file: 'src/quantum/games.ts',
    anchor: '  return 0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - F ** n));',
    replace: '  return 0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - F ** (n + 1)));',
    owner: CLAIM('the negative claim: every one-copy check passes'),
  },
  {
    id: 'M11', what: 'the majority vote is read backwards',
    file: 'src/quantum/games.ts',
    anchor: '    const guess: 0 | 1 = votes0 * 2 > copies ? 0 : 1;',
    replace: '    const guess: 0 | 1 = votes0 * 2 > copies ? 1 : 0;',
    owner: CLAIM('the negative claim: every one-copy check passes'),
  },
  {
    id: 'M12', what: 'negative-claim statement removed from the fixture (§4.1d bite, assertion 3)',
    file: 'src/ui/mattersPanel.ts',
    anchor: "h('p', { class: 'negative-claim-title' }, 'What the one-copy ceiling does NOT bound'), h('p', {}, NEGATIVE_CLAIM), h('p', { 'data-claim-scope': '' }, CLAIM_SCOPE))",
    replace: "h('p', { class: 'negative-claim-title' }, 'What the one-copy ceiling does NOT bound'), h('p', { 'data-claim-scope': '' }, CLAIM_SCOPE))",
    owner: CLAIM('the negative claim: every one-copy check passes'),
  },
  {
    id: 'M13', what: 'a check inside the fixture not enforced: the one-copy run (§4.1d bite, assertion 2)',
    file: 'src/ui/mattersPanel.ts',
    anchor: "{ key: 'one-copy-run', ok: one.lo <= hs.success + 1e-12 && hs.success <= one.hi + 1e-12, enforced: true,",
    replace: "{ key: 'one-copy-run', ok: one.lo <= hs.success + 1e-12 && hs.success <= one.hi + 1e-12, enforced: false,",
    owner: CLAIM('the negative claim: every one-copy check passes'),
  },
  {
    id: 'M15', what: 'the optimal axis is the eigenvector of the wrong eigenvalue',
    file: 'src/quantum/helstrom.ts',
    anchor: '    const [alpha, beta] = eigenvector(difference, eigenvalues[0]);',
    replace: '    const [alpha, beta] = eigenvector(difference, eigenvalues[1]);',
    owner: UNIT('the projector onto the positive part reaches the ceiling exactly'),
  },
  {
    id: 'M16', what: 'a strategy’s exact success ignores the priors',
    file: 'src/quantum/helstrom.ts',
    anchor: '  return pair.p0 * right0 + (1 - pair.p0) * right1;',
    replace: '  return 0.5 * right0 + 0.5 * right1;',
    owner: CLAIM('push it: the priors stay inside the norm (INV-5)'),
  },
  {
    id: 'M17', what: 'the game draws the hidden bit fairly whatever the prior',
    file: 'src/quantum/games.ts',
    anchor: '    const bit: 0 | 1 = rng() < pair.p0 ? 0 : 1;\n    const outcome',
    replace: '    const bit: 0 | 1 = rng() < 0.5 ? 0 : 1;\n    const outcome',
    owner: CLAIM('push it: the priors stay inside the norm (INV-5)'),
  },
  // ── Review of 2026-12-31 (docs/review-2026-12-31.md) ───────────────────
  {
    id: 'M18', what: 'A1: the final checkpoint is left out of the band-crossing count',
    file: 'src/quantum/games.ts',
    anchor: '    bandAbove: checkpoints.filter((c) => c.lo > ceiling).length,',
    replace: '    bandAbove: checkpoints.slice(0, -1).filter((c) => c.lo > ceiling).length,',
    owner: UNIT('A1 seed 4218: 1000 rounds at the optimal axis'),
  },
  {
    id: 'M19', what: 'A1: a band crossing is judged by the rate, not by the band’s lower end',
    file: 'src/quantum/games.ts',
    anchor: '    bandAbove: checkpoints.filter((c) => c.lo > ceiling).length,',
    replace: '    bandAbove: checkpoints.filter((c) => c.rate > ceiling).length,',
    owner: UNIT('A1 seed 4218: 1000 rounds at the optimal axis'),
  },
  {
    id: 'M20', what: 'A1: the pointwise caveat is dropped from the crossing text',
    file: 'src/quantum/games.ts',
    anchor: '  return `${where} ${why} ${band} ${bandNote}`;',
    replace: '  return `${where} ${why} ${band.slice(0, 0)}${bandNote}`;',
    owner: UNIT('A1 seed 4218: 1000 rounds at the optimal axis'),
  },
  {
    id: 'M21', what: 'A3: majority success from the averaged one-copy success (the reviewed formula)',
    file: 'src/quantum/games.ts',
    anchor: '  return { q0, q1, success: pair.p0 * binomialTail(q0, n) + (1 - pair.p0) * binomialTail(q1, n) };',
    replace: '  return { q0, q1, success: binomialTail(pair.p0 * q0 + (1 - pair.p0) * q1, n) };',
    owner: UNIT('A3 an asymmetric mixed pair'),
  },
  {
    id: 'M22', what: 'A4: "the priors are equal" whenever the two formulas coincide',
    file: 'src/quantum/helstrom.ts',
    anchor: "  return p0 === 0.5 ? 'equal-priors' : 'coincides';",
    replace: "  return p0 === p0 ? 'equal-priors' : 'coincides';",
    owner: CLAIM('push it, review A4'),
  },
  {
    id: 'M23', what: 'A5: the old negative-claim wording ("says nothing about") restored',
    file: 'src/ui/mattersPanel.ts',
    anchor: "  'The one-copy numerical ceiling does not bound the many-copy experiment: here",
    replace: "  'The Helstrom ceiling bounds an adversary who holds one copy of the state. It says nothing about an adversary who holds many copies of the same state: here",
    owner: CLAIM('the negative claim: every one-copy check passes'),
  },
  {
    id: 'M24', what: 'A5: the identical-states ceiling is computed for the fixture pair instead',
    file: 'src/ui/mattersPanel.ts',
    anchor: '    const identicalCeiling = collectiveCeiling(overlap(IDENTICAL), FIXTURE_COPIES);',
    replace: '    const identicalCeiling = collectiveCeiling(overlap(FIXTURE) + 0 * overlap(IDENTICAL), FIXTURE_COPIES);',
    owner: CLAIM('the negative claim: every one-copy check passes'),
  },
  {
    id: 'M14', what: 'gate bite: muted text token darkened below 4.5:1',
    file: 'src/style.css',
    anchor: '--text-dim: #b3bdc8;',
    replace: '--text-dim: #4a525c;',
    owner: A11Y,
  },
];

// Vitest colours its summary even through a pipe, and the colour codes sit between
// "Tests" and the count. Strip them here, before anything parses the output.
const sh = (cmd) => {
  try {
    return { ok: true, out: stripVTControlCharacters(execSync(cmd, { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, CI: '1' }, maxBuffer: 64 << 20 })) };
  } catch (e) {
    return { ok: false, out: stripVTControlCharacters(`${e.stdout ?? ''}${e.stderr ?? ''}`) };
  }
};
const bundleHash = () => {
  const dir = join('dist', 'assets');
  const h = createHash('md5');
  for (const f of readdirSync(dir).sort()) h.update(f).update(readFileSync(join(dir, f)));
  return h.digest('hex');
};
/** Tests actually executed, from the runner's own summary line; 0 means the run proved nothing. */
const testsRan = (out) => {
  const v = /Tests\s+(?:\d+ failed \| )?(\d+) passed/.exec(out) ?? /Tests\s+(\d+) failed/.exec(out);
  const p = /(\d+) passed \(/.exec(out) ?? /(\d+) failed/.exec(out);
  return Number((v ?? p)?.[1] ?? 0);
};
const INFRA = /webServer|ECONNREFUSED|was not able to start|Error: Cannot find module|error TS\d+/;

const wanted = process.argv.slice(2);
const list = wanted.length ? MUTATIONS.filter((m) => wanted.includes(m.id)) : MUTATIONS;

const build0 = sh('npm run build');
if (!build0.ok) throw new Error('baseline build fails; refusing to mutate');
const baseHash = bundleHash();
const ownerBaseline = new Map();
for (const owner of new Set(list.map((m) => m.owner))) {
  const r = sh(owner);
  const n = testsRan(r.out);
  ownerBaseline.set(owner, r.ok && n > 0);
  console.log(`baseline ${r.ok ? 'PASS' : 'FAIL'} (${n} test${n === 1 ? '' : 's'})  ${owner}`);
}

const records = [];
for (const m of list) {
  const src = readFileSync(m.file, 'utf8');
  const count = src.split(m.anchor).length - 1;
  const rec = { id: m.id, what: m.what, file: m.file, owner: m.owner, ownerPassedUnmutated: ownerBaseline.get(m.owner) };
  if (count !== 1) {
    records.push({ ...rec, result: `ANCHOR FOUND ${count} TIMES` });
    console.log(`${m.id} ANCHOR FOUND ${count} TIMES`);
    continue;
  }
  let mutated = src.replace(m.anchor, m.replace);
  if (m.prelude) mutated = mutated.replace(m.prelude.anchor, m.prelude.replace);
  writeFileSync(m.file, mutated);
  try {
    const b = sh('npm run build');
    if (!b.ok) {
      records.push({ ...rec, result: 'DOES NOT BUILD' });
      console.log(`${m.id} DOES NOT BUILD`);
      continue;
    }
    const h = bundleHash();
    const t = sh(m.owner);
    const infra = !t.ok && INFRA.test(t.out);
    const killed = rec.ownerPassedUnmutated && h !== baseHash && !t.ok && !infra;
    const result = killed ? 'KILLED' : infra ? 'INCONCLUSIVE (infrastructure failure)' : h === baseHash ? 'INCONCLUSIVE (bundle unchanged)' : 'SURVIVED';
    const failLine = t.out.split('\n').find((l) => /✘|FAIL|AssertionError|Expected|expect\(/.test(l)) ?? '';
    records.push({ ...rec, bundleHashChanged: h !== baseHash, ownerFailedMutated: !t.ok, result, evidence: failLine.trim().slice(0, 240) });
    console.log(`${m.id} ${result}  ${m.what}`);
  } finally {
    writeFileSync(m.file, src);
  }
}
const restored = sh('npm run build');
const restoredHash = restored.ok ? bundleHash() : 'BUILD FAILED';
const summary = {
  ranAt: new Date().toISOString(),
  baselineBundle: baseHash,
  restoredBundleMatches: restoredHash === baseHash,
  killed: records.filter((r) => r.result === 'KILLED').length,
  total: records.length,
  records,
};
mkdirSync('mutations', { recursive: true });
if (!wanted.length) writeFileSync('mutations/observed.json', JSON.stringify(summary, null, 2) + '\n');
console.log(`\n${summary.killed}/${summary.total} killed; restored bundle matches baseline: ${summary.restoredBundleMatches}`);
if (summary.killed !== summary.total || !summary.restoredBundleMatches) process.exit(1);
