import { discAxis, weightedBlochNorm } from '../quantum/bloch';
import { playRounds } from '../quantum/games';
import { droppedPriorsVerdict, helstrom, successOf, type DroppedPriors, type Pair, type Strategy } from '../quantum/helstrom';
import { hermitianEigenvalues, traceNorm, weightedDifference } from '../quantum/matrix';
import { PUSH_CASES, type PushCaseId } from '../quantum/scenarios';
import { DEFAULT_RNG } from '../rng';
import { runningChart } from './chart';
import { checkList, type CheckRow } from './checks';
import { control, evidenceRetired, h, note, numberInput, onValueChange, panelIntro, rawData, readNumber, select, selectWrap, threatModel, verdict } from './dom';
import { num, prob } from './fmt';
import { matrixTable } from './revealPanel';

const ROUNDS = 10000;

const DROPPED_TEXT: Record<DroppedPriors, string> = {
  wrong: 'wrong for these priors',
  'equal-priors': 'the same here, because the priors are equal',
  coincides: 'coincides for this pair; not generally valid (the priors are not equal)',
};

const describe = (s: Strategy): string =>
  s.axis === null
    ? `measure nothing; always say ${s.onPlus}`
    : `measure along [${s.axis.map((x) => num(x, 4)).join(', ')}]; + means state ${s.onPlus}, − means state ${s.onMinus}`;

export function renderPushPanel(root: HTMLElement): void {
  const which = select('pu-case', Object.entries(PUSH_CASES).map(([k, v]) => [k, v.label]), 'orthogonal');
  const prior = numberInput('pu-p0', String(PUSH_CASES.orthogonal.p0), 6);
  const run = h('button', { type: 'button', class: 'btn btn-primary', id: 'pu-run' }, 'Run 10,000 rounds');
  const out = h('div', { id: 'pu-out', class: 'output', 'aria-live': 'polite' });

  function push(): void {
    const c = PUSH_CASES[which.value as PushCaseId];
    const p0 = readNumber(prior, 0, 1);
    if (p0 === null) {
      out.replaceChildren(verdict('fail', 'REFUSED — the prior of state 0 must be a number from 0 to 1.'));
      out.querySelector('.verdict')?.setAttribute('data-verdict', 'refused-input');
      return;
    }
    const pair: Pair = { r0: c.r0, r1: c.r1, p0 };
    const hs = helstrom(pair);
    const strategy: Strategy = c.axisDeg === null ? hs.optimal : { axis: discAxis(c.axisDeg), onPlus: 0, onMinus: 1 };
    const theory = successOf(pair, strategy);
    const viaEigen = hs.traceNorm;
    const viaBloch = weightedBlochNorm(pair.r0, pair.r1, p0);
    const dropped = 0.5 + traceNorm(weightedDifference(1, hs.rho0, 1, hs.rho1)) / 4;
    const droppedKind = droppedPriorsVerdict(p0, dropped, hs.success);
    const res = playRounds(pair, strategy, ROUNDS, DEFAULT_RNG);
    const rows: CheckRow[] = [
      { key: 'two-routes', ok: Math.abs(viaEigen - viaBloch) <= 1e-12, enforced: true, text: `‖p0ρ0 − p1ρ1‖₁ two ways agree to 1e-12: eigenvalues ${num(viaEigen, 12)}, max(|p0 − p1|, |p0·r0 − p1·r1|) ${num(viaBloch, 12)}` },
      { key: 'in-band', ok: res.lo <= theory + 1e-12 && theory <= res.hi + 1e-12, enforced: true, text: `The played strategy’s exact success, ${prob(theory)}, lies in the measured 99.9% interval ${prob(res.lo)} to ${prob(res.hi)}` },
      { key: 'under-ceiling', ok: theory <= hs.success + 1e-12, enforced: true, text: `It does not exceed the ceiling ${prob(hs.success)}` },
    ];
    const ok = rows.every((r) => r.ok);
    const [lp, lm] = hermitianEigenvalues(hs.difference);
    out.replaceChildren(
      h('p', { class: 'callout callout-info', id: 'pu-lesson' }, c.lesson),
      h('div', { class: 'matrix-row' }, matrixTable('pu-diff', 'p0ρ0 − p1ρ1', hs.difference)),
      h('dl', { class: 'readout', id: 'pu-readout' },
        h('dt', {}, 'Priors'), h('dd', { 'data-field': 'priors' }, `p0 = ${num(p0, 4)}, p1 = ${num(1 - p0, 4)}`),
        h('dt', {}, 'Eigenvalues of p0ρ0 − p1ρ1'), h('dd', { 'data-field': 'eigenvalues' }, `${num(lp, 6)} and ${num(lm, 6)}`),
        h('dt', {}, '‖p0ρ0 − p1ρ1‖₁'), h('dd', { 'data-field': 'tn' }, num(viaEigen, 12)),
        h('dt', {}, 'The ceiling ½ + ½‖p0ρ0 − p1ρ1‖₁'), h('dd', { 'data-field': 'ceiling' }, prob(hs.success, 6)),
        h('dt', {}, 'If you dropped the priors: ½ + ¼‖ρ0 − ρ1‖₁'), h('dd', { 'data-field': 'dropped', 'data-dropped': droppedKind }, `${prob(dropped, 6)} — ${DROPPED_TEXT[droppedKind]}`),
        h('dt', {}, 'Strategy played'), h('dd', { 'data-field': 'strategy' }, describe(strategy)),
        h('dt', {}, 'Its exact success'), h('dd', { 'data-field': 'theory' }, prob(theory, 6)),
        h('dt', {}, `Measured over ${ROUNDS.toLocaleString('en-US')} rounds`), h('dd', { 'data-field': 'rate' }, `${res.wins} right, ${prob(res.rate)}`),
      ),
      runningChart(res.checkpoints, { id: 'pu-chart', ceiling: hs.success, theory, ceilingLabel: 'the ceiling', what: c.label, bandLabel: '99.9% Wilson band' }),
      checkList('pu-checks', rows, 'This case’s checks'),
      ok ? verdict('pass', `AGREES — ${ROUNDS.toLocaleString('en-US')} rounds land where the formula says, at or under the ceiling.`) : verdict('alarm', 'A CHECK FAILED — see the list above. A nominal 99.9% interval misses about once in a thousand runs at a single look, and more often over repeated runs; run again.'),
      rawData('pu-raw', 'This case as data', {
        case: which.value, r0: pair.r0, r1: pair.r1, p0, difference: hs.difference.map((row) => row.flatMap((z) => [z.re, z.im])),
        eigenvalues: [lp, lm], traceNormEigen: viaEigen, traceNormBloch: viaBloch, ceiling: hs.success, droppedPriors: dropped, droppedKind,
        strategy, theory, rounds: ROUNDS, wins: res.wins, counts: res.counts, bandZ: 3.2905267314919255, lo: res.lo, hi: res.hi,
      }),
    );
    out.querySelector('.verdict')?.setAttribute('data-verdict', ok ? 'agrees' : 'check-failed');
  }

  const retire = (): void => {
    if (out.querySelector('.verdict')) out.replaceChildren(evidenceRetired('The case or the prior changed. The result above was retired; press Run.'));
  };
  onValueChange(which, () => {
    prior.value = String(PUSH_CASES[which.value as PushCaseId].p0);
    retire();
  });
  onValueChange(prior, retire);
  run.addEventListener('click', push);

  root.replaceChildren(
    panelIntro(
      'Push it',
      'Now break the edges. States that are as different as possible; states that are the same; an axis that learns nothing; and a challenger who does not choose fairly.',
      'When one state is likelier, the formula keeps the priors inside the norm: the best success is ½ + ½‖p0ρ0 − p1ρ1‖₁. Pick a case, set the prior if you like, and run 10,000 rounds of the best strategy for it.',
    ),
    h('div', { class: 'controls' },
      control('pu-case', 'Case', selectWrap(which)),
      control('pu-p0', 'Prior of state 0, p0 (0 to 1)', prior, 'Choosing a case sets its prior; you can change it. 0 and 1 are allowed: then the best strategy ignores the measurement.'),
      h('div', { class: 'action-row' }, run),
    ),
    out,
    note('caveat', 'Not built here: three or more states. With two states the answer is a closed formula and a picture; with three or more there is in general no closed form, and the best measurement is found numerically, as a semidefinite program, with no geometry to draw. This lab stops at two on purpose.'),
    threatModel({
      attacker: 'A distinguisher who knows both states and both priors.',
      access: 'One copy; one measurement — or none, if the prior says enough.',
      trusted: 'The priors the challenger announces are the ones it uses.',
      success: 'Reaching ½ + ½‖p0ρ0 − p1ρ1‖₁, and never more.',
      notShown: 'Three or more states, unknown priors, or many copies.',
    }),
  );
  push();
}
