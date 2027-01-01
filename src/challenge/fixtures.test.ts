/**
 * Shared browser/Python fixtures: games the page's challenger played, with the
 * tape each game drew, the axis each program sent, the Born probability the
 * challenger sampled from, the outcome, the guess and the result. The Python
 * kit recomputes every probability with its own 2×2 complex arithmetic and
 * replays every tape through its own game and programs; both must agree.
 * Regenerate with WRITE_FIXTURES=1 npx vitest run src/challenge/fixtures.test.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXERCISES, GAME_BYTES, bitOf, createDistinguishGame, outcomeProbability, parseAxis, type ExerciseId } from './distinguish-game';
import { control, worked } from './strategies';
import { seededBytes } from '../testing/seeded';

const FILE = resolve('python/fixtures/cases.json');
const hex = (b: Uint8Array): string => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

interface Recorded { axis: number[] | null; pPlus: [number, number] | null; outcome: number | null; guess: 0 | 1; won: boolean }

async function record(id: ExerciseId, program: typeof worked, bytes: Uint8Array): Promise<Recorded> {
  const game = await createDistinguishGame(id, { randomBytes: () => bytes });
  let axis: number[] | null = null;
  let outcome: number | null = null;
  const oracle = {
    setup: () => game.oracles.setup([]),
    measure: async (a: number[]) => {
      axis = [...parseAxis(a)!];
      outcome = (await game.oracles.measure(a)) as number;
      return outcome;
    },
  };
  const guess = await program(oracle);
  const won = (await game.finish(guess)).won;
  const pPlus = axis ? ([outcomeProbability(id, 0, axis), outcomeProbability(id, 1, axis)] as [number, number]) : null;
  return { axis, pPlus, outcome, guess, won };
}

describe('shared browser/Python fixtures', () => {
  it('cases.json: real games, the tape each drew, every axis, Born probability, outcome and result', async () => {
    if (process.env.WRITE_FIXTURES) {
      const cases = [];
      for (const id of Object.keys(EXERCISES) as ExerciseId[]) {
        const draw = seededBytes(1000 + id.length);
        for (let g = 0; g < 6; g++) {
          const bytes = draw(GAME_BYTES);
          cases.push({ exercise: id, bytes: hex(bytes), bit: bitOf(id, bytes), worked: await record(id, worked, bytes), control: await record(id, control, bytes) });
        }
      }
      writeFileSync(FILE, `${JSON.stringify({ cases }, null, 1)}\n`);
    }
    const data = JSON.parse(readFileSync(FILE, 'utf8')) as { cases: { exercise: ExerciseId; bytes: string; bit: 0 | 1; worked: Recorded; control: Recorded }[] };
    expect(data.cases).toHaveLength(30);
    // Replaying each recorded tape through the page's challenger gives the recorded result.
    for (const c of data.cases) {
      const bytes = Uint8Array.from(c.bytes.match(/../g)!.map((h) => parseInt(h, 16)));
      expect(bitOf(c.exercise, bytes)).toBe(c.bit);
      for (const [program, rec] of [[worked, c.worked], [control, c.control]] as const) {
        expect(await record(c.exercise, program, bytes)).toEqual(rec);
        expect(rec.won).toBe(rec.guess === c.bit);
      }
    }
    // prior-wins: the worked program never measures; identical: it never needs to.
    expect(data.cases.filter((c) => c.exercise === 'prior-wins').every((c) => c.worked.axis === null && c.worked.guess === 0)).toBe(true);
  });
});
