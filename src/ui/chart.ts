/**
 * The page's figures, drawn from the lab's own computed data.
 *
 * INV-1: an empirical success rate is only ever drawn together with its
 * confidence band. `bandedRate` is the one function that draws a rate line,
 * and it draws the band first, in the same group; nothing else in the lab
 * draws one. The ceiling is one colour, one straight line, never animated.
 */
import type { Checkpoint } from '../quantum/games';
import { h } from './dom';
import { prob } from './fmt';

const NS = 'http://www.w3.org/2000/svg';
type SvgAttrs = Record<string, string | number>;

export function s(tag: string, attrs: SvgAttrs = {}, ...children: (SVGElement | string)[]): SVGElement {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  for (const c of children) node.append(typeof c === 'string' ? document.createTextNode(c) : c);
  return node;
}

const W = 560;
const H = 260;
const L = 52;
const R = 528;
const T = 14;
const B = 222;

const yOf = (p: number): number => B - (B - T) * Math.min(1, Math.max(0, p));
const fix = (x: number): string => x.toFixed(2);

function frame(yTicks: readonly number[]): SVGElement[] {
  const out: SVGElement[] = [];
  for (const t of yTicks) {
    out.push(s('line', { class: 'grid', x1: L, x2: R, y1: fix(yOf(t)), y2: fix(yOf(t)) }));
    out.push(s('text', { class: 'tick', x: L - 6, y: fix(yOf(t) + 4), 'text-anchor': 'end' }, t.toFixed(2)));
  }
  out.push(s('line', { class: 'axis', x1: L, x2: L, y1: T, y2: B }));
  out.push(s('line', { class: 'axis', x1: L, x2: R, y1: B, y2: B }));
  return out;
}

/** The band (Wilson interval at every checkpoint) and the running rate, always together. */
export function bandedRate(points: readonly Checkpoint[], xOf: (n: number) => number): SVGElement {
  const upper = points.map((p) => `${fix(xOf(p.n))},${fix(yOf(p.hi))}`);
  const lower = [...points].reverse().map((p) => `${fix(xOf(p.n))},${fix(yOf(p.lo))}`);
  const band = s('polygon', { class: 'band', points: [...upper, ...lower].join(' '), 'data-band': points.length });
  const line = s('polyline', { class: 'rate', points: points.map((p) => `${fix(xOf(p.n))},${fix(yOf(p.rate))}`).join(' '), 'data-line': points.length });
  return s('g', { class: 'banded', 'data-points': points.length }, band, line);
}

export interface RunningOptions {
  readonly id: string;
  readonly ceiling: number;
  /** The exact success of the strategy being played, drawn dashed. */
  readonly theory: number;
  readonly ceilingLabel?: string;
  readonly what: string;
  readonly bandLabel: string;
}

/** Running success rate against rounds (log scale), with its band, the strategy's exact value and the ceiling. */
export function runningChart(points: readonly Checkpoint[], o: RunningOptions): HTMLElement {
  const nMax = points.at(-1)!.n;
  const span = Math.log10(Math.max(10, nMax));
  const xOf = (n: number): number => L + ((R - L) * Math.log10(n)) / span;
  const xTicks = [1, 10, 100, 1000, 10000, 100000].filter((t) => t <= Math.max(10, nMax));
  const last = points.at(-1)!;
  const svg = s(
    'svg',
    {
      class: 'chart running',
      viewBox: `0 0 ${W} ${H}`,
      role: 'img',
      'aria-label': `${o.what}: running success rate over ${nMax} rounds, final ${prob(last.rate)}, ${o.bandLabel} ${prob(last.lo)} to ${prob(last.hi)}. Exact success of this strategy ${prob(o.theory)}. ${o.ceilingLabel ?? 'Ceiling'} ${prob(o.ceiling)}.`,
      'data-ceiling': o.ceiling,
      'data-theory': o.theory,
    },
    ...frame([0, 0.25, 0.5, 0.75, 1]),
    ...xTicks.map((t) => s('text', { class: 'tick', x: fix(xOf(t)), y: B + 16, 'text-anchor': 'middle' }, t.toLocaleString('en-US'))),
    s('text', { class: 'tick', x: fix((L + R) / 2), y: H - 4, 'text-anchor': 'middle' }, 'rounds played (log scale)'),
    bandedRate(points, xOf),
    s('line', { class: 'theory-line', x1: L, x2: R, y1: fix(yOf(o.theory)), y2: fix(yOf(o.theory)) }),
    s('line', { class: 'ceiling-line', x1: L, x2: R, y1: fix(yOf(o.ceiling)), y2: fix(yOf(o.ceiling)), 'data-ceiling': o.ceiling }),
  );
  return h(
    'figure',
    { class: 'chart-box', id: o.id },
    svg,
    legend([
      ['swatch-rate', 'measured success rate'],
      ['swatch-band', o.bandLabel],
      ['swatch-theory', 'exact success of this strategy'],
      ['swatch-ceiling', o.ceilingLabel ?? 'the ceiling'],
    ]),
  );
}

export function legend(items: readonly [string, string][]): HTMLElement {
  return h('ul', { class: 'legend', role: 'list' }, ...items.map(([cls, text]) => h('li', {}, h('span', { class: `swatch ${cls}`, 'aria-hidden': 'true' }), text)));
}

export interface SweepOptions {
  readonly id: string;
  readonly ceiling: number;
  readonly argmax: number;
  readonly mark?: number;
}

/** Exact success of every axis on the disc (rule: + means state 0) against the axis angle, with the ceiling. */
export function sweepChart(angles: readonly number[], success: readonly number[], o: SweepOptions): HTMLElement {
  const xOf = (deg: number): number => L + ((R - L) * deg) / 360;
  const step = Math.max(1, Math.floor(angles.length / 720));
  const pts: string[] = [];
  for (let i = 0; i < angles.length; i += step) pts.push(`${fix(xOf(angles[i]))},${fix(yOf(success[i]))}`);
  const svg = s(
    'svg',
    {
      class: 'chart sweep',
      viewBox: `0 0 ${W} ${H}`,
      role: 'img',
      'aria-label': `Exact success of ${angles.length} measurement axes around the disc. The highest, ${prob(Math.max(...success))}, is at ${o.argmax.toFixed(1)} degrees; the ceiling is ${prob(o.ceiling)}.`,
    },
    ...frame([0, 0.25, 0.5, 0.75, 1]),
    ...[0, 90, 180, 270, 360].map((t) => s('text', { class: 'tick', x: fix(xOf(t)), y: B + 16, 'text-anchor': 'middle' }, `${t}°`)),
    s('text', { class: 'tick', x: fix((L + R) / 2), y: H - 4, 'text-anchor': 'middle' }, 'measurement axis angle (from |0⟩ toward |+⟩)'),
    s('polyline', { class: 'curve', points: pts.join(' ') }),
    s('line', { class: 'ceiling-line', x1: L, x2: R, y1: fix(yOf(o.ceiling)), y2: fix(yOf(o.ceiling)) }),
    s('line', { class: 'argmax-line', x1: fix(xOf(o.argmax)), x2: fix(xOf(o.argmax)), y1: T, y2: B }),
    ...(o.mark === undefined ? [] : [s('line', { class: 'mark-line', x1: fix(xOf(o.mark)), x2: fix(xOf(o.mark)), y1: T, y2: B })]),
  );
  return h(
    'figure',
    { class: 'chart-box', id: o.id },
    svg,
    legend([
      ['swatch-curve', 'exact success of each axis'],
      ['swatch-ceiling', 'the Helstrom ceiling'],
      ['swatch-argmax', 'the best axis the sweep found'],
      ...(o.mark === undefined ? [] : ([['swatch-mark', 'your axis from exhibit 02']] as [string, string][])),
    ]),
  );
}

export interface CopiesPoint {
  readonly n: number;
  readonly collective: number;
  readonly majority: number;
}

/** Success against the number of copies: the n-copy ceiling, majority voting, the one-copy ceiling, and the measured 25-copy run with its band. */
export function copiesChart(rows: readonly CopiesPoint[], oneCopy: number, run: { n: number; rate: number; lo: number; hi: number }, id: string): HTMLElement {
  const nMax = rows.at(-1)!.n;
  const xOf = (n: number): number => L + ((R - L) * (n - 1)) / (nMax - 1);
  const line = (key: 'collective' | 'majority') => rows.map((r) => `${fix(xOf(r.n))},${fix(yOf(r[key]))}`).join(' ');
  const svg = s(
    'svg',
    {
      class: 'chart copies',
      viewBox: `0 0 ${W} ${H}`,
      role: 'img',
      'aria-label': `Best success against the number of copies, 1 to ${nMax}. One copy: ceiling ${prob(oneCopy)}. With ${run.n} copies majority voting measured ${prob(run.rate)}, band ${prob(run.lo)} to ${prob(run.hi)}, under the ${run.n}-copy ceiling ${prob(rows.at(-1)!.collective)} (analytic; that joint measurement is not implemented).`,
    },
    ...frame([0, 0.25, 0.5, 0.75, 1]),
    ...rows.filter((r) => r.n === 1 || r.n % 4 === 1).map((r) => s('text', { class: 'tick', x: fix(xOf(r.n)), y: B + 16, 'text-anchor': 'middle' }, String(r.n))),
    s('text', { class: 'tick', x: fix((L + R) / 2), y: H - 4, 'text-anchor': 'middle' }, 'copies of the state'),
    s('polyline', { class: 'curve', points: line('collective') }),
    s('polyline', { class: 'majority-line', points: line('majority') }),
    s('line', { class: 'ceiling-line', x1: L, x2: R, y1: fix(yOf(oneCopy)), y2: fix(yOf(oneCopy)) }),
    s('g', { class: 'banded', 'data-points': 1 },
      s('line', { class: 'band-bar', x1: fix(xOf(run.n) - 8), x2: fix(xOf(run.n) - 8), y1: fix(yOf(run.hi)), y2: fix(yOf(run.lo)), 'data-band': 1 }),
      s('circle', { class: 'rate-dot', cx: fix(xOf(run.n) - 8), cy: fix(yOf(run.rate)), r: 4, 'data-line': 1 }),
    ),
  );
  return h(
    'figure',
    { class: 'chart-box', id },
    svg,
    legend([
      ['swatch-curve', 'best joint measurement of n copies (Helstrom on the n-copy state; analytic, not implemented)'],
      ['swatch-majority', 'measure each copy, majority vote (exact)'],
      ['swatch-ceiling', 'the one-copy ceiling'],
      ['swatch-rate', `measured: ${run.n} copies, majority vote, with its band`],
    ]),
  );
}
