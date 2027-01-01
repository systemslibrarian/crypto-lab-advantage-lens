/**
 * The Bloch disc: the x–z great circle of the Bloch ball, |0⟩ at the top,
 * |+⟩ on the right. States are points (pure on the rim, mixed inside); a
 * projective measurement is a diameter, its + end marked. The player's axis
 * and the optimal axis are drawn in the same colour family at different
 * weights. Dragging on the disc turns the player's axis; the range slider
 * beside it is the keyboard route to the same control.
 */
import type { Vec3 } from '../quantum/matrix';
import { s } from './chart';

const SIZE = 240;
const C = SIZE / 2;
const RAD = 92;
const px = (r: Vec3): [number, number] => [C + RAD * r[0], C - RAD * r[2]];
const f = (x: number): string => x.toFixed(2);

export interface DiscState {
  readonly r0: Vec3;
  readonly r1: Vec3;
  /** The player's axis, degrees from +z toward +x; its + end is marked. */
  readonly axisDeg?: number;
  /** The optimal axis, if it should be shown. */
  readonly optimalDeg?: number | null;
}

/** An SVG disc. `onAngle` (if given) receives the angle under the pointer while dragging. */
export function blochDisc(label: string, onAngle?: (deg: number) => void): { svg: SVGSVGElement; draw: (state: DiscState) => void } {
  const svg = s('svg', { class: 'disc', viewBox: `0 0 ${SIZE} ${SIZE}`, role: 'img', 'aria-label': label }) as SVGSVGElement;
  const layer = s('g', { class: 'disc-layer' });
  svg.append(
    s('circle', { class: 'disc-rim', cx: C, cy: C, r: RAD }),
    s('line', { class: 'disc-guide', x1: C, x2: C, y1: C - RAD, y2: C + RAD }),
    s('line', { class: 'disc-guide', x1: C - RAD, x2: C + RAD, y1: C, y2: C }),
    s('text', { class: 'disc-label', x: C, y: C - RAD - 8, 'text-anchor': 'middle' }, '|0⟩'),
    s('text', { class: 'disc-label', x: C, y: C + RAD + 18, 'text-anchor': 'middle' }, '|1⟩'),
    s('text', { class: 'disc-label', x: C + RAD + 6, y: C + 4, 'text-anchor': 'start' }, '|+⟩'),
    s('text', { class: 'disc-label', x: C - RAD - 6, y: C + 4, 'text-anchor': 'end' }, '|−⟩'),
    layer,
  );
  if (onAngle) {
    svg.classList.add('draggable');
    const angleAt = (e: PointerEvent): number => {
      const box = svg.getBoundingClientRect();
      const x = ((e.clientX - box.left) / box.width) * SIZE - C;
      const y = ((e.clientY - box.top) / box.height) * SIZE - C;
      return Math.round(((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360);
    };
    let dragging = false;
    svg.addEventListener('pointerdown', (e) => {
      dragging = true;
      svg.setPointerCapture(e.pointerId);
      onAngle(angleAt(e));
    });
    svg.addEventListener('pointermove', (e) => {
      if (dragging) onAngle(angleAt(e));
    });
    const stop = (): void => {
      dragging = false;
    };
    svg.addEventListener('pointerup', stop);
    svg.addEventListener('pointercancel', stop);
  }
  const diameter = (deg: number, cls: string): SVGElement => {
    const t = (deg * Math.PI) / 180;
    const [x1, y1] = [C + RAD * Math.sin(t), C - RAD * Math.cos(t)];
    const [x2, y2] = [C - RAD * Math.sin(t), C + RAD * Math.cos(t)];
    return s('g', { class: cls, 'data-deg': deg.toFixed(3) },
      s('line', { x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2) }),
      s('circle', { class: 'plus-end', cx: f(x1), cy: f(y1), r: cls === 'axis-optimal' ? 6 : 5 }),
    );
  };
  const draw = (st: DiscState): void => {
    const parts: SVGElement[] = [];
    if (st.optimalDeg !== undefined && st.optimalDeg !== null) parts.push(diameter(st.optimalDeg, 'axis-optimal'));
    if (st.axisDeg !== undefined) parts.push(diameter(st.axisDeg, 'axis-player'));
    for (const [r, name, cls] of [[st.r0, '0', 'state state0'], [st.r1, '1', 'state state1']] as const) {
      const [x, y] = px(r);
      parts.push(s('circle', { class: cls, cx: f(x), cy: f(y), r: 7 }));
      // The label sits on the centre side of its point, clear of the rim labels; state 1's on the other side when the two coincide.
      const d = Math.hypot(x - C, y - C);
      const [ux, uy] = d > 1 ? [(x - C) / d, (y - C) / d] : [0.7, -0.7];
      const k = name === '1' && Math.hypot(...px(st.r0).map((v, i) => v - [x, y][i])) < 16 ? -22 : 22;
      parts.push(s('text', { class: 'state-label', x: f(x - k * ux), y: f(y - k * uy + 4), 'text-anchor': 'middle' }, `ρ${name === '0' ? '₀' : '₁'}`));
    }
    layer.replaceChildren(...parts);
  };
  return { svg, draw };
}
