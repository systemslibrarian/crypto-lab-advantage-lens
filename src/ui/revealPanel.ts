import { blochDistance, discPoint } from '../quantum/bloch';
import { helstrom, type Pair } from '../quantum/helstrom';
import { hermitianEigenvalues, traceNorm, weightedDifference, type Mat2, type Vec3 } from '../quantum/matrix';
import { sweepDisc } from '../quantum/sweep';
import { sweepChart } from './chart';
import { checkList, type CheckRow } from './checks';
import { blochDisc } from './disc';
import { control, evidenceRetired, h, numberInput, onValueChange, panelIntro, rawData, readNumber, threatModel, verdict } from './dom';
import { cnum, normDeg, num, prob } from './fmt';
import { lastGameAxis } from './gamePanel';

const SWEEP_STEPS = 3600;

export const matrixTable = (id: string, caption: string, m: Mat2): HTMLElement =>
  h('table', { class: 'matrix', id },
    h('caption', {}, caption),
    h('tbody', {}, ...[0, 1].map((i) => h('tr', {}, ...[0, 1].map((j) => h('td', { class: 'num' }, cnum(m[i as 0 | 1][j as 0 | 1].re, m[i as 0 | 1][j as 0 | 1].im)))))),
  );

const entries = (m: Mat2): number[][] => m.map((row) => row.flatMap((z) => [z.re, z.im]));

/** The angle of a disc axis (y component zero), degrees from +z toward +x. */
const degOf = (v: Vec3): number => normDeg((Math.atan2(v[0], v[2]) * 180) / Math.PI);

export function renderRevealPanel(root: HTMLElement): void {
  const t0 = numberInput('rv-t0', '0', 6);
  const l0 = numberInput('rv-l0', '1', 6);
  const t1 = numberInput('rv-t1', '90', 6);
  const l1 = numberInput('rv-l1', '1', 6);
  const run = h('button', { type: 'button', class: 'btn btn-primary', id: 'rv-run' }, 'Sweep every axis');
  const out = h('div', { id: 'rv-out', class: 'output', 'aria-live': 'polite' });
  const disc = blochDisc('The Bloch disc: the two states, the optimal axis drawn thick and, if you played exhibit 02, your axis drawn thin.');

  function reveal(): void {
    const a0 = readNumber(t0, -360, 360);
    const a1 = readNumber(t1, -360, 360);
    const q0 = readNumber(l0, 0, 1);
    const q1 = readNumber(l1, 0, 1);
    if (a0 === null || a1 === null || q0 === null || q1 === null) {
      out.replaceChildren(verdict('fail', 'REFUSED — angles must be numbers from −360 to 360, and lengths numbers from 0 (completely mixed) to 1 (pure).'));
      out.querySelector('.verdict')?.setAttribute('data-verdict', 'refused-input');
      return;
    }
    const p: Pair = { r0: discPoint(a0, q0), r1: discPoint(a1, q1), p0: 0.5 };
    const hs = helstrom(p);
    const diff = weightedDifference(1, hs.rho0, 1, hs.rho1);
    const [lp, lm] = hermitianEigenvalues(diff);
    const viaEigen = traceNorm(diff);
    const viaBloch = blochDistance(p.r0, p.r1);
    const sweep = sweepDisc(p, SWEEP_STEPS);
    const ceiling = hs.success;
    const optimalDeg = hs.optimal.axis ? degOf(hs.optimal.axis) : null;
    const rows: CheckRow[] = [
      { key: 'two-routes', ok: Math.abs(viaEigen - viaBloch) <= 1e-12, enforced: true, text: `The two routes to ‖ρ0 − ρ1‖₁ agree to 1e-12: eigenvalues ${num(viaEigen, 12)}, Bloch distance ${num(viaBloch, 12)}` },
      { key: 'sweep-max', ok: Math.abs(sweep.max - ceiling) <= 1e-6, enforced: true, text: `The best of ${SWEEP_STEPS} axes, ${prob(sweep.max, 8)}, equals ½ + ¼‖ρ0 − ρ1‖₁ = ${prob(ceiling, 8)} (to 1e-6, the sweep’s spacing)` },
      { key: 'no-axis-above', ok: sweep.success.every((x) => x <= ceiling + 1e-12), enforced: true, text: `No axis in the sweep exceeds the ceiling` },
    ];
    const ok = rows.every((r) => r.ok);
    disc.draw({ r0: p.r0, r1: p.r1, optimalDeg, axisDeg: lastGameAxis });
    out.replaceChildren(
      h('div', { class: 'matrix-row' },
        matrixTable('rv-rho0', 'ρ0', hs.rho0),
        matrixTable('rv-rho1', 'ρ1', hs.rho1),
        matrixTable('rv-diff', 'ρ0 − ρ1', diff),
      ),
      h('dl', { class: 'readout', id: 'rv-readout' },
        h('dt', {}, 'Eigenvalues of ρ0 − ρ1'), h('dd', { 'data-field': 'eigenvalues' }, `${num(lp, 6)} and ${num(lm, 6)}`),
        h('dt', {}, 'Route A: ‖ρ0 − ρ1‖₁ = |λ₊| + |λ₋|'), h('dd', { 'data-field': 'tn-eigen' }, num(viaEigen, 12)),
        h('dt', {}, 'Route B: |r0 − r1|, the distance on the disc'), h('dd', { 'data-field': 'tn-bloch' }, num(viaBloch, 12)),
        h('dt', {}, 'Trace distance ½‖ρ0 − ρ1‖₁ — the best advantage'), h('dd', { 'data-field': 'trace-distance' }, prob(viaEigen / 2, 6)),
        h('dt', {}, 'The Helstrom ceiling ½ + ¼‖ρ0 − ρ1‖₁'), h('dd', { 'data-field': 'ceiling' }, prob(ceiling, 6)),
        h('dt', {}, 'The optimal axis (along r0 − r1)'), h('dd', { 'data-field': 'optimal' }, optimalDeg === null ? 'none: every axis gives ½' : `${optimalDeg.toFixed(2)}°, + means state 0`),
      ),
      sweepChart(sweep.angles, sweep.success, { id: 'rv-chart', ceiling, argmax: sweep.argmax, mark: lastGameAxis }),
      checkList('rv-checks', rows, 'The reveal’s checks'),
      ok
        ? verdict('pass', `CEILING CONFIRMED — every axis loses to ${prob(ceiling)}, and the best one, at ${sweep.argmax.toFixed(1)}°, meets it.`)
        : verdict('fail', 'A CHECK FAILED — see the list above.'),
      rawData('rv-raw', 'The matrices and the sweep as data', {
        r0: p.r0, r1: p.r1, rho0: entries(hs.rho0), rho1: entries(hs.rho1), difference: entries(diff),
        eigenvalues: [lp, lm], traceNormEigen: viaEigen, traceNormBloch: viaBloch, ceiling,
        optimalAxis: hs.optimal.axis,
        sweep: { steps: SWEEP_STEPS, rule: '+ means state 0', max: sweep.max, argmax: sweep.argmax },
      }),
    );
    out.querySelector('.verdict')?.setAttribute('data-verdict', ok ? 'ceiling-confirmed' : 'check-failed');
  }

  const retire = (): void => {
    if (out.querySelector('.verdict')) out.replaceChildren(evidenceRetired('The states changed. The result above was retired; press “Sweep every axis”.'));
  };
  for (const el of [t0, l0, t1, l1]) onValueChange(el, retire);
  run.addEventListener('click', reveal);

  root.replaceChildren(
    panelIntro(
      'The reveal',
      'Every axis you tried lost to the same number. Here it is, computed two ways and found a third: by sweeping 3,600 axes around the disc and keeping the best.',
      'The number is the Holevo–Helstrom bound. Write each state as a 2×2 matrix ρ (a density matrix). The best possible chance of naming the state is ½ + ¼ times the trace norm of ρ0 − ρ1 — the sum of the sizes of its two eigenvalues. For a qubit that is the same as the straight-line distance between the two points on the disc. The best axis runs parallel to the line from ρ1 to ρ0.',
    ),
    h('div', { class: 'game-grid' },
      h('div', { class: 'disc-box' }, disc.svg),
      h('div', { class: 'controls' },
        h('div', { class: 'control-row' }, control('rv-t0', 'State 0: angle (°)', t0), control('rv-l0', 'State 0: length (0 to 1)', l0)),
        h('div', { class: 'control-row' }, control('rv-t1', 'State 1: angle (°)', t1), control('rv-l1', 'State 1: length (0 to 1)', l1)),
        h('div', { class: 'action-row' }, run),
      ),
    ),
    out,
    h('details', { class: 'disclosure', id: 'rv-why' },
      h('summary', {}, 'Why no measurement at all can do better'),
      h('p', {}, 'Any strategy, however elaborate, ends in a yes/no decision, so it is a two-outcome measurement: two positive operators M0 + M1 = 1. Its success is ½ + ½·Tr((M0 − M1)(p0ρ0 − p1ρ1)), and since M0 − M1 has eigenvalues between −1 and 1, that trace is at most the trace norm. Equality needs M0 to project onto the positive eigenvectors of p0ρ0 − p1ρ1 — for a qubit, a measurement along one axis. That is Watrous’s proof of Theorem 3.4, in one paragraph.'),
      h('p', {}, 'The matrices on this page are complex in general: a state off the disc, with a y component, has an imaginary off-diagonal entry. The disc keeps to real states so the geometry is drawable; the lab’s unit tests and the Challenge use complex ones.'),
    ),
    threatModel({
      attacker: 'Any distinguisher holding one copy, with any measurement at all.',
      access: 'One copy of ρ0 or ρ1, equally likely.',
      trusted: 'Quantum mechanics: states are density matrices and outcomes follow the Born rule.',
      success: 'Beating ½ + ¼‖ρ0 − ρ1‖₁. The theorem says nobody can; the sweep checks it numerically for 3,600 axes.',
      notShown: 'Many copies (exhibit 05), or three or more states (exhibit 04 says why not).',
    }),
  );
  disc.draw({ r0: discPoint(0), r1: discPoint(90) });
  reveal();
}
