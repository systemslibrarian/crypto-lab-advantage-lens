import { blochDistance } from '../quantum/bloch';
import { collectiveCeiling, majorityExact, overlap, playMajority, playRounds } from '../quantum/games';
import type { Pair } from '../quantum/helstrom';
import { helstrom } from '../quantum/helstrom';
import { traceNorm, weightedDifference } from '../quantum/matrix';
import { FIXTURE, FIXTURE_COPIES, FIXTURE_GAMES, FIXTURE_ROUNDS } from '../quantum/scenarios';
import { sweepDisc } from '../quantum/sweep';
import { DEFAULT_RNG } from '../rng';
import { copiesChart } from './chart';
import { checkList, type CheckRow } from './checks';
import { h, panelIntro, rawData, threatModel, verdict } from './dom';
import { num, prob } from './fmt';

export const NEGATIVE_CLAIM =
  'The one-copy numerical ceiling does not bound the many-copy experiment: here every check of the one-copy bound passes, and twenty-five copies, each measured on its own and majority-voted, still beat it.';

/** What the negative claim does NOT say (review A5): the theorem still holds, for the right state. */
export const CLAIM_SCOPE = `The Holevo–Helstrom theorem still applies: given ${FIXTURE_COPIES} copies, the state is the tensor product ρ_b⊗${FIXTURE_COPIES}, and the theorem bounds it by ½ + ½‖½ρ0⊗${FIXTURE_COPIES} − ½ρ1⊗${FIXTURE_COPIES}‖₁ — a higher ceiling, not no ceiling. More copies help only when the two states differ: identical states stay indistinguishable at ½ however many copies there are.`;

/** The same pure state prepared for both bits: its n-copy ceiling, from the same formula, at every n. */
const IDENTICAL: Pair = { r0: [0, 0, 1], r1: [0, 0, 1], p0: 0.5 };

const MAPPING: [string, string][] = [
  ['The challenger flips a hidden bit b.', 'The challenger flips a hidden bit b.'],
  ['The adversary receives an encryption of one of two messages it chose, m_b.', 'The adversary receives one copy of the state ρ_b.'],
  ['The adversary runs any efficient algorithm and outputs a guess.', 'The adversary measures and outputs a guess.'],
  ['Advantage: |Pr[guess 1 | b = 1] − Pr[guess 1 | b = 0]|.', 'The same advantage. Its maximum over every measurement is the trace distance ½‖ρ0 − ρ1‖₁.'],
  ['Secure: every efficient adversary’s advantage is negligible.', 'The Helstrom bound holds for every measurement, with no limit on computing power.'],
];

export function renderMattersPanel(root: HTMLElement): void {
  const run = h('button', { type: 'button', class: 'btn btn-primary', id: 'wm-run' }, 'Run one copy, then twenty-five');
  const out = h('div', { id: 'wm-out', class: 'output', 'aria-live': 'polite' });

  function fixture(): void {
    const hs = helstrom(FIXTURE);
    const viaEigen = traceNorm(weightedDifference(1, hs.rho0, 1, hs.rho1));
    const viaBloch = blochDistance(FIXTURE.r0, FIXTURE.r1);
    const sweep = sweepDisc(FIXTURE);
    const one = playRounds(FIXTURE, hs.optimal, FIXTURE_ROUNDS, DEFAULT_RNG);
    const many = playMajority(FIXTURE, FIXTURE_COPIES, FIXTURE_GAMES, DEFAULT_RNG);
    const F = overlap(FIXTURE);
    const table = Array.from({ length: (FIXTURE_COPIES + 1) / 2 }, (_, i) => 2 * i + 1).map((n) => ({ n, collective: collectiveCeiling(F, n), majority: majorityExact(FIXTURE, hs.optimal, n).success }));
    const manyCeiling = collectiveCeiling(F, FIXTURE_COPIES);
    const exact = majorityExact(FIXTURE, hs.optimal, FIXTURE_COPIES);
    const identicalCeiling = collectiveCeiling(overlap(IDENTICAL), FIXTURE_COPIES);
    const rows: CheckRow[] = [
      { key: 'two-routes', ok: Math.abs(viaEigen - viaBloch) <= 1e-12, enforced: true, text: `‖ρ0 − ρ1‖₁ two ways agree to 1e-12: eigenvalues ${num(viaEigen, 12)}, Bloch distance ${num(viaBloch, 12)}` },
      { key: 'sweep-max', ok: Math.abs(sweep.max - hs.success) <= 1e-6 && sweep.success.every((x) => x <= hs.success + 1e-12), enforced: true, text: `The one-copy ceiling ${prob(hs.success, 6)} is the best of 3,600 axes, and none exceeds it` },
      { key: 'one-copy-run', ok: one.lo <= hs.success + 1e-12 && hs.success <= one.hi + 1e-12, enforced: true, text: `${FIXTURE_ROUNDS.toLocaleString('en-US')} one-copy rounds with the optimal axis: measured ${prob(one.rate)}, 99.9% interval ${prob(one.lo)} to ${prob(one.hi)}, consistent with the ceiling` },
      { key: 'copies-under-own-ceiling', ok: many.lo <= manyCeiling, enforced: true, text: `The ${FIXTURE_COPIES}-copy run stays under the ${FIXTURE_COPIES}-copy ceiling ${prob(manyCeiling)} — the theorem applied to the ${FIXTURE_COPIES}-copy state (analytic; that joint measurement is not implemented here)` },
    ];
    const allGreen = rows.every((r) => r.ok && r.enforced);
    const beaten = many.lo > hs.success;
    out.replaceChildren(
      checkList('wm-checks', rows, 'The one-copy bound’s checks'),
      h('dl', { class: 'readout', id: 'wm-readout' },
        h('dt', {}, 'The pair'), h('dd', {}, '|0⟩ and the pure state 22.5° away on the disc, equal priors'),
        h('dt', {}, 'Overlap F = |⟨ψ0|ψ1⟩|²'), h('dd', { 'data-field': 'overlap' }, num(F, 6)),
        h('dt', {}, 'One copy: the ceiling'), h('dd', { 'data-field': 'one-ceiling' }, prob(hs.success)),
        h('dt', {}, `${FIXTURE_COPIES} copies, each measured, majority vote: measured`), h('dd', { 'data-field': 'many-rate' }, `${many.wins} of ${many.games}, ${prob(many.rate)}; 99.9% interval ${prob(many.lo)} to ${prob(many.hi)}`),
        h('dt', {}, '… exactly, p0·Tail(q0) + p1·Tail(q1)'), h('dd', { 'data-field': 'many-exact' }, `${prob(exact.success)} — each copy right with probability q0 = ${prob(exact.q0)} under state 0 and q1 = ${prob(exact.q1)} under state 1`),
        h('dt', {}, `${FIXTURE_COPIES} copies, the best joint measurement`), h('dd', { 'data-field': 'many-ceiling' }, `${prob(manyCeiling)} — analytic, ½ + ½√(1 − F^${FIXTURE_COPIES}); the page does not implement that measurement`),
        h('dt', {}, `Identical states, ${FIXTURE_COPIES} copies`), h('dd', { 'data-field': 'identical-ceiling' }, `${prob(identicalCeiling)} — F = 1, so copies add nothing`),
      ),
      copiesChart(table, hs.success, { n: FIXTURE_COPIES, rate: many.rate, lo: many.lo, hi: many.hi }, 'wm-chart'),
      allGreen && beaten
        ? verdict('alarm', `EVERY ONE-COPY CHECK PASSED — AND ${FIXTURE_COPIES} COPIES BEAT THE ONE-COPY CEILING: ${prob(many.lo)} or more, against ${prob(hs.success)}.`)
        : verdict('fail', allGreen ? 'The copies did not clear the one-copy ceiling in this run.' : 'A CHECK FAILED — see the list above.'),
      allGreen && beaten
        ? h('div', { class: 'negative-claim', 'data-claim': 'negative' }, h('p', { class: 'negative-claim-title' }, 'What the one-copy ceiling does NOT bound'), h('p', {}, NEGATIVE_CLAIM), h('p', { 'data-claim-scope': '' }, CLAIM_SCOPE))
        : '',
      h('div', { class: 'table-wrap', role: 'region', 'aria-label': 'Best success against the number of copies', tabindex: '0' },
        h('table', { class: 'kat-table compact', id: 'wm-table' },
          h('caption', { class: 'sr-caption' }, 'For each odd number of copies: the analytic best success of a joint measurement, and the exact success of majority voting'),
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Copies'), h('th', { scope: 'col' }, 'Best joint measurement, ½ + ½√(1 − Fⁿ) (analytic, not implemented)'), h('th', { scope: 'col' }, 'Measure each on one axis, majority vote (exact)'))),
          h('tbody', {}, ...table.map((r) => h('tr', { 'data-n': String(r.n) }, h('td', { class: 'num' }, String(r.n)), h('td', { class: 'num', 'data-field': 'collective' }, prob(r.collective)), h('td', { class: 'num', 'data-field': 'majority' }, prob(r.majority))))),
        ),
      ),
      rawData('wm-raw', 'The fixture as data', {
        r0: FIXTURE.r0, r1: FIXTURE.r1, p0: FIXTURE.p0, overlap: F,
        oneCopy: { ceiling: hs.success, traceNormEigen: viaEigen, traceNormBloch: viaBloch, sweepMax: sweep.max, axis: hs.optimal.axis, rounds: one.rounds, wins: one.wins, lo: one.lo, hi: one.hi },
        copies: { n: FIXTURE_COPIES, games: many.games, wins: many.wins, lo: many.lo, hi: many.hi, q0: exact.q0, q1: exact.q1, majorityExact: exact.success, ceiling: manyCeiling, ceilingKind: 'analytic, not implemented' },
        identical: { r0: IDENTICAL.r0, r1: IDENTICAL.r1, overlap: overlap(IDENTICAL), ceiling: identicalCeiling },
        bandZ: 3.2905267314919255,
        table,
      }),
    );
    out.querySelector('.verdict')?.setAttribute('data-verdict', allGreen && beaten ? 'one-copy-checks-pass-copies-beat-ceiling' : 'not-reached');
  }
  run.addEventListener('click', fixture);

  root.replaceChildren(
    panelIntro(
      'Why it matters',
      'Cryptography defines security with games like this one. In the chosen-plaintext game a challenger encrypts one of two messages and the adversary guesses which; a scheme is secure when no efficient adversary’s advantage is more than negligible. Replace “an encryption” with “a quantum state” and you have this lab.',
    ),
    h('div', { class: 'table-wrap', role: 'region', 'aria-label': 'The chosen-plaintext game beside this lab’s game', tabindex: '0' },
      h('table', { class: 'kat-table compare-table', id: 'wm-mapping' },
        h('caption', {}, 'The chosen-plaintext game and this lab’s game, step by step'),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Chosen-plaintext game (IND-CPA)'), h('th', { scope: 'col' }, 'This lab'))),
        h('tbody', {}, ...MAPPING.map(([a, b]) => h('tr', {}, h('td', {}, a), h('td', {}, b)))),
      ),
    ),
    h('p', {}, 'So the advantage is not a feeling about how hard something is. For one copy of a quantum state it is a number with a proof: the trace distance. That makes it easy to misread, too — and that is the last thing to see.'),
    h('section', { class: 'fixture-card', 'aria-labelledby': 'wm-fixture-title' },
      h('h3', { id: 'wm-fixture-title' }, 'One copy, then twenty-five'),
      h('p', {}, `Two pure states only 22.5° apart: with one copy, nobody names the state more than about 60% of the time, and the page checks that bound every way it can. Then the same challenger hands over ${FIXTURE_COPIES} copies of the same state. The adversary measures each one on its own with the one-copy optimal axis and takes a majority vote. That is one simple strategy, not the best one: a joint measurement of all ${FIXTURE_COPIES} does better, and a fixed-axis majority vote is not necessarily the best strategy that measures the copies one at a time, either.`),
      run,
      out,
    ),
    threatModel({
      attacker: 'A distinguisher who receives several copies of the same state.',
      access: `${FIXTURE_COPIES} copies; each measured separately on one fixed axis here. A joint measurement of all of them does better still (its value is computed analytically, not implemented).`,
      trusted: 'Every copy is prepared from the same hidden bit.',
      success: `Beating the one-copy ceiling — a number this experiment is not bounded by. The theorem, applied to the ${FIXTURE_COPIES}-copy state, gives its own higher ceiling.`,
      notShown: 'A security proof for any cryptosystem. A small advantage against one copy, or one measurement, is not one; the number of copies (or queries) an adversary gets is part of the definition.',
    }),
  );
}
