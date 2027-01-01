import { discAxis } from '../quantum/bloch';
import { playRounds } from '../quantum/games';
import { helstrom, successOf, type Strategy } from '../quantum/helstrom';
import { GAME_PRESETS, pairOf, type GamePresetId } from '../quantum/scenarios';
import { DEFAULT_RNG } from '../rng';
import { runningChart } from './chart';
import { blochDisc } from './disc';
import { control, evidenceRetired, h, note, onValueChange, panelIntro, rawData, select, selectWrap, threatModel, verdict } from './dom';
import { normDeg, prob } from './fmt';

const ROUNDS: [string, string][] = [['20', '20 rounds'], ['100', '100 rounds'], ['1000', '1,000 rounds'], ['10000', '10,000 rounds']];

/** The axis exhibit 03 marks as "your axis from exhibit 02". */
export let lastGameAxis: number | undefined;

export function renderGamePanel(root: HTMLElement): void {
  const preset = select('gm-preset', Object.entries(GAME_PRESETS).map(([k, v]) => [k, v.label]), 'zero-plus');
  const slider = h('input', { id: 'gm-axis', type: 'range', min: '0', max: '359', step: '1', value: '0', class: 'range' }) as HTMLInputElement;
  const angleOut = h('output', { id: 'gm-axis-value', for: 'gm-axis' }, '0°');
  const n = select('gm-n', ROUNDS, '1000');
  const run = h('button', { type: 'button', class: 'btn btn-primary', id: 'gm-run' }, 'Play');
  const out = h('div', { id: 'gm-out', class: 'output', 'aria-live': 'polite' });
  const live = h('p', { class: 'help', id: 'gm-live' });
  const disc = blochDisc('The Bloch disc: the two states as points and your measurement axis as a diameter, its + end marked by a dot.', (deg) => {
    slider.value = String(deg);
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });

  const pair = () => pairOf(GAME_PRESETS[preset.value as GamePresetId]);
  const axisDeg = (): number => normDeg(Number(slider.value));
  const strategy = (): Strategy => ({ axis: discAxis(axisDeg()), onPlus: 0, onMinus: 1 });

  function redraw(): void {
    const p = pair();
    angleOut.textContent = `${axisDeg()}°`;
    disc.draw({ r0: p.r0, r1: p.r1, axisDeg: axisDeg() });
    live.textContent = `Axis ${axisDeg()}°: exact success ${prob(successOf(p, strategy()))} if you read + as state 0.`;
  }

  function play(): void {
    const p = pair();
    const s = strategy();
    const rounds = Number(n.value);
    const h0 = helstrom(p);
    const ceiling = h0.success;
    const theory = successOf(p, s);
    const res = playRounds(p, s, rounds, DEFAULT_RNG);
    lastGameAxis = axisDeg();
    const agrees = res.lo <= theory + 1e-12 && theory <= res.hi + 1e-12;
    const above = res.checkpoints.filter((c) => c.rate > ceiling);
    const bandAbove = res.checkpoints.filter((c) => c.lo > ceiling);
    const optimal = ceiling - theory < 1e-9;
    out.replaceChildren(
      h('dl', { class: 'readout', id: 'gm-readout' },
        h('dt', {}, 'Your axis'), h('dd', { 'data-field': 'axis' }, `${axisDeg()}° — outcome + means state 0`),
        h('dt', {}, 'Exact success of your axis'), h('dd', { 'data-field': 'theory' }, prob(theory)),
        h('dt', {}, `Measured over ${rounds.toLocaleString('en-US')} rounds`), h('dd', { 'data-field': 'rate' }, `${res.wins} right, ${prob(res.rate)}; 99.9% interval ${prob(res.lo)} to ${prob(res.hi)}`),
        h('dt', {}, 'The ceiling (named in exhibit 03)'), h('dd', { 'data-field': 'ceiling' }, prob(ceiling)),
      ),
      runningChart(res.checkpoints, { id: 'gm-chart', ceiling, theory, ceilingLabel: 'the ceiling', what: 'The game', bandLabel: '99.9% Wilson band' }),
      above.length > 0
        ? h('p', { class: 'callout callout-info', id: 'gm-above', 'data-above': String(above.length), 'data-band-above': String(bandAbove.length) },
            `At ${above.length} of ${res.checkpoints.length} checkpoints the running rate sits above the ceiling. That is chance, not a broken bound: ${bandAbove.length === 0 ? 'at every one of them the band still reaches down to the ceiling.' : `at ${bandAbove.length} of them even the 99.9% band sits above it, which a theorem-respecting game does about once in a thousand looks — the rate falls back as rounds accumulate.`}`)
        : '',
      agrees
        ? verdict('pass', `AGREES — your axis’s exact success, ${prob(theory)}, lies inside the measured interval. ${optimal ? 'Your axis reaches the ceiling: no axis does better.' : `It is ${prob(ceiling - theory)} below the ceiling.`}`)
        : verdict('alarm', `OUTSIDE THE BAND — the interval ${prob(res.lo)} to ${prob(res.hi)} misses the exact ${prob(theory)}. At 99.9% this happens about once in a thousand runs; play again.`),
      rawData('gm-raw', 'The run as data', {
        r0: p.r0, r1: p.r1, p0: p.p0, axisDeg: axisDeg(), axis: s.axis, rule: '+ means state 0',
        theory, ceiling, rounds, wins: res.wins, counts: res.counts, bandZ: 3.2905267314919255, checkpoints: res.checkpoints,
      }),
    );
    out.querySelector('.verdict')?.setAttribute('data-verdict', agrees ? 'agrees' : 'outside-band');
  }

  const retire = (): void => {
    if (out.querySelector('.verdict')) out.replaceChildren(evidenceRetired('The axis or the states changed. The result above was retired; press Play for a new run.'));
  };
  slider.addEventListener('input', redraw);
  preset.addEventListener('change', redraw);
  for (const el of [slider, preset, n]) onValueChange(el, retire);
  run.addEventListener('click', play);

  root.replaceChildren(
    panelIntro(
      'The game',
      'A qubit can be prepared in many states, but you can never read its state directly. You can only measure it, and a measurement gives one of two answers. Here a challenger secretly prepares one of two states — equally likely — and hands you the qubit. You measure it once and guess which state it was.',
      'The disc is a map of qubit states: pure states on the rim, mixed (noisier) ones inside. Your measurement is a line through the centre; one end is marked +. Drag on the disc or use the slider to turn it, then play. Try to beat the ceiling.',
    ),
    h('div', { class: 'game-grid' },
      h('div', { class: 'disc-box' }, disc.svg, live),
      h('div', { class: 'controls' },
        control('gm-preset', 'The two states', selectWrap(preset)),
        h('div', { class: 'control' }, h('label', { for: 'gm-axis' }, 'Measurement axis (degrees from |0⟩ toward |+⟩)'), h('div', { class: 'input-row' }, slider, angleOut)),
        control('gm-n', 'How many rounds', selectWrap(n)),
        h('div', { class: 'action-row' }, run),
      ),
    ),
    out,
    note('info', 'The measurement outcome is sampled from the Born rule, Pr[+] = Tr(Π₊ρ), on the actual 2×2 density matrix of the state, with crypto.getRandomValues. The band is a Wilson interval at 99.9%, drawn wide because a running rate is looked at many times.'),
    threatModel({
      attacker: 'A distinguisher who knows both states and holds one copy of the qubit.',
      access: 'One projective measurement along an axis of the disc, and its outcome.',
      trusted: 'The challenger chooses the state fairly; the qubit is the only clue.',
      success: 'Naming the prepared state more often than half the time.',
      notShown: 'Axes off the disc, or measurements with more than two outcomes. Exhibit 03 explains why neither beats the ceiling.',
    }),
  );
  redraw();
  play();
}
