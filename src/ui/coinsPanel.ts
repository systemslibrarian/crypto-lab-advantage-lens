import { coinGuess, coinSuccess, coinTv, playCoins, type CoinRule } from '../quantum/games';
import { DEFAULT_RNG } from '../rng';
import { runningChart } from './chart';
import { control, evidenceRetired, h, numberInput, onValueChange, panelIntro, rawData, readNumber, select, selectWrap, threatModel, verdict } from './dom';
import { num, prob } from './fmt';

const RULES: [CoinRule, string][] = [
  ['heads-a', 'Heads: say A. Tails: say B.'],
  ['heads-b', 'Heads: say B. Tails: say A.'],
  ['always-a', 'Ignore the flip: always say A.'],
  ['always-b', 'Ignore the flip: always say B.'],
];
const ROUNDS: [string, string][] = [['20', '20 rounds'], ['100', '100 rounds'], ['1000', '1,000 rounds'], ['10000', '10,000 rounds']];

/** Pr[say A | coin A] − Pr[say A | coin B] for a rule, exactly. */
function advantageOf(a: number, b: number, rule: CoinRule): number {
  const sayA = (p: number): number => (coinGuess(rule, true) === 0 ? p : 0) + (coinGuess(rule, false) === 0 ? 1 - p : 0);
  return sayA(a) - sayA(b);
}

export function renderCoinsPanel(root: HTMLElement): void {
  const a = numberInput('cn-a', '70', 6);
  const b = numberInput('cn-b', '40', 6);
  const rule = select('cn-rule', RULES, 'heads-a');
  const n = select('cn-n', ROUNDS, '1000');
  const run = h('button', { type: 'button', class: 'btn btn-primary', id: 'cn-run' }, 'Play');
  const out = h('div', { id: 'cn-out', class: 'output', 'aria-live': 'polite' });

  function play(): void {
    const pa = readNumber(a, 0, 100);
    const pb = readNumber(b, 0, 100);
    if (pa === null || pb === null) {
      out.replaceChildren(verdict('fail', 'REFUSED — each coin’s chance of heads must be a number from 0 to 100.'));
      out.querySelector('.verdict')?.setAttribute('data-verdict', 'refused-input');
      return;
    }
    const A = pa / 100;
    const B = pb / 100;
    const r = rule.value as CoinRule;
    const rounds = Number(n.value);
    const tv = coinTv(A, B);
    const ceiling = 0.5 + tv / 2;
    const theory = coinSuccess(A, B, r);
    const res = playCoins(A, B, r, rounds, DEFAULT_RNG);
    const agrees = res.lo <= theory + 1e-12 && theory <= res.hi + 1e-12;
    const sayA = (row: [number, number]): number => row[0] / Math.max(1, row[0] + row[1]);
    out.replaceChildren(
      h('dl', { class: 'readout', id: 'cn-readout' },
        h('dt', {}, 'Distance between the coins (total variation, |A − B|)'), h('dd', { 'data-field': 'tv' }, prob(tv)),
        h('dt', {}, 'Best possible success: ½ + ½ × distance'), h('dd', { 'data-field': 'ceiling' }, prob(ceiling)),
        h('dt', {}, 'Your rule’s exact success'), h('dd', { 'data-field': 'theory' }, prob(theory)),
        h('dt', {}, `Measured over ${rounds.toLocaleString('en-US')} rounds`), h('dd', { 'data-field': 'rate' }, `${res.wins} right, ${prob(res.rate)}; 99.9% interval ${prob(res.lo)} to ${prob(res.hi)}`),
        h('dt', {}, 'Your advantage: Pr[say A | coin A] − Pr[say A | coin B]'), h('dd', { 'data-field': 'advantage' }, `measured ${num(sayA(res.counts[0]) - sayA(res.counts[1]))}; exact ${num(advantageOf(A, B, r))}`),
      ),
      runningChart(res.checkpoints, { id: 'cn-chart', ceiling, theory, ceilingLabel: 'the ceiling, ½ + ½ × distance', what: 'Two coins', bandLabel: '99.9% Wilson band' }),
      agrees
        ? verdict('pass', `AGREES — the exact success of your rule, ${prob(theory)}, lies inside the measured 99.9% interval. ${theory >= ceiling - 1e-12 ? 'Your rule is the best one: it reaches the ceiling.' : `The best rule would reach ${prob(ceiling)}.`}`)
        : verdict('alarm', `OUTSIDE THE BAND — the measured interval ${prob(res.lo)} to ${prob(res.hi)} misses the exact ${prob(theory)}. A nominal 99.9% interval misses about once in a thousand runs at a single look, and more often over repeated runs; run again.`),
      rawData('cn-raw', 'The run as data', { a: A, b: B, rule: r, tv, ceiling, theory, rounds, wins: res.wins, counts: res.counts, bandZ: 3.2905267314919255, checkpoints: res.checkpoints }),
    );
    out.querySelector('.verdict')?.setAttribute('data-verdict', agrees ? 'agrees' : 'outside-band');
  }

  const retire = (): void => {
    if (out.querySelector('.verdict')) out.replaceChildren(evidenceRetired('The settings changed. The result above was retired; press Play for a new run.'));
  };
  for (const el of [a, b, rule, n]) onValueChange(el, retire);
  run.addEventListener('click', play);

  root.replaceChildren(
    panelIntro(
      'Two coins',
      'Someone picks one of two coins at random, flips it out of sight and tells you only how it landed. Coin A lands heads more often than coin B. Your job: say which coin it was. You will be right more than half the time — but how much more, at best?',
      'That margin is the adversary’s advantage, the number every security definition limits. For two coins it has a formula: the best possible success is ½ + ½ × (the distance between the two coins’ odds). Pick a rule and play; the band around your line shows how far chance alone could move it.',
    ),
    h('div', { class: 'controls' },
      h('div', { class: 'control-row' },
        control('cn-a', 'Coin A: chance of heads (%)', a),
        control('cn-b', 'Coin B: chance of heads (%)', b),
      ),
      control('cn-rule', 'Your rule', selectWrap(rule)),
      control('cn-n', 'How many rounds', selectWrap(n)),
      h('div', { class: 'action-row' }, run),
    ),
    out,
    threatModel({
      attacker: 'A guesser who sees one flip and knows both coins’ odds.',
      access: 'One outcome per round: heads or tails.',
      trusted: 'The coin is chosen fairly, and the flip is the only clue.',
      success: 'Naming the coin more often than half the time.',
      notShown: 'Anything about many flips of the same coin: each round here is one flip of a freshly chosen coin.',
    }),
  );
  play();
}
