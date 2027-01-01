import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import 'crypto-lab-hidden-bit/experiments/style.css';
import { createDistinguishGame, EXERCISES, SETUP_LIMIT, type ExerciseId } from './challenge/distinguish-game';
import { withReading } from './reading';

export const PYTHON_WORKED = `import math


def adversary(oracle) -> int:
    s = oracle.setup()
    r0, r1, p0 = s["r0"], s["r1"], s["p0"]
    p1 = 1 - p0
    # p0*rho0 - p1*rho1 = ((p0 - p1)*I + v.sigma) / 2, with v = p0*r0 - p1*r1.
    v = [p0 * a - p1 * b for a, b in zip(r0, r1)]
    length = math.sqrt(sum(x * x for x in v))
    c = p0 - p1
    # Its eigenvalues are (c + length)/2 and (c - length)/2.
    # Neither negative: no measurement beats guessing 0. Neither positive: guess 1.
    if length <= abs(c):
        return 0 if c >= 0 else 1
    # Otherwise measure along v, the positive eigenvector: +1 means state 0.
    outcome = oracle.measure([x / length for x in v])
    return 0 if outcome == 1 else 1
`;

export const PYTHON_CONTROL = `def adversary(oracle) -> int:
    # Control: ignore the states, measure along z and read +1 as state 0.
    outcome = oracle.measure([0, 0, 1])
    return 0 if outcome == 1 else 1
`;

export const PYTHON_STARTER = `def adversary(oracle) -> int:
    s = oracle.setup()
    # s["r0"], s["r1"]: the Bloch vectors [x, y, z] of state 0 and state 1.
    # s["p0"]: the prior of state 0; state 1 has 1 - p0.
    # oracle.measure([x, y, z]) measures your ONE copy along that axis
    # and returns +1 or -1. You may call it once per game.
    # TODO: choose the axis and the guess rule. This measures along x
    # and reads +1 as state 0.
    outcome = oracle.measure([1, 0, 0])
    return 0 if outcome == 1 else 1
`;

const JS_WORKED = `async function adversary(oracle) {
  const s = await oracle.setup();
  const p1 = 1 - s.p0;
  const v = s.r0.map((a, i) => s.p0 * a - p1 * s.r1[i]);
  const length = Math.hypot(...v);
  const c = s.p0 - p1;
  if (length <= Math.abs(c)) return c >= 0 ? 0 : 1;
  return (await oracle.measure(v.map((x) => x / length))) === 1 ? 0 : 1;
}`;
const JS_CONTROL = `async function adversary(oracle) {
  return (await oracle.measure([0, 0, 1])) === 1 ? 0 : 1;
}`;
const starter = `async function adversary(oracle) {
  const s = await oracle.setup();
  return (await oracle.measure([1, 0, 0])) === 1 ? 0 : 1;
}`;

const apiHint = 'async function adversary(oracle) returns 0 or 1. await oracle.setup() returns { r0, r1, p0 }; await oracle.measure([x, y, z]) returns +1 or −1, once per game.';
const pythonApiHint = `def adversary(oracle) -> int: return your guess, 0 or 1. oracle.setup() returns {"r0": [x, y, z], "r1": [x, y, z], "p0": float}, the public description, at most ${SETUP_LIMIT} times. oracle.measure([x, y, z]) measures your one copy along that axis (normalised for you) and returns 1 or -1; call it at most once.`;

const QUICK_REFERENCE: readonly [string, string][] = [
  ['Follow the starter', 'Your function is <code>def adversary(oracle) -&gt; int</code>. It returns your guess: <code>0</code> for state 0, <code>1</code> for state 1.'],
  ['Synchronous functions', 'Call the oracle without <code>await</code>: <code>s = oracle.setup()</code>, <code>o = oracle.measure([0, 0, 1])</code>. A program that starts with <code>async def</code> must write <code>await</code> before each call.'],
  ['Return shapes', '<code>oracle.setup()</code> returns a dict of lists and a float; <code>oracle.measure(axis)</code> returns the integer <code>1</code> or <code>-1</code>. <code>import math</code> works for square roots.'],
  ['Bytes:', ''],
  ['Helpers:', ''],
  ['Compare bytes', ''],
];

function adaptQuickReference(panel: HTMLElement): void {
  const helpers = panel.querySelector<HTMLElement>('#student-python-helpers-help');
  if (helpers) {
    helpers.textContent = 'This game deals in numbers, not bytes: the byte helpers the shared workspace offers are not needed here.';
    helpers.dataset.labReference = 'advantage-lens';
  }
  for (const item of panel.querySelectorAll<HTMLLIElement>('#student-python-reference li')) {
    const text = item.textContent ?? '';
    const match = QUICK_REFERENCE.find(([start]) => text.startsWith(start));
    if (!match) continue;
    if (match[1]) {
      item.innerHTML = match[1];
      item.dataset.labReference = 'advantage-lens';
    } else item.remove();
  }
}

/**
 * Predictions, written from the closed forms before the game was coded and
 * checked by an independent script (docs/brief.md §ACCEPTANCE CHECKS). They are
 * typed here, never computed from the challenger.
 */
const EXPLAIN: Readonly<Record<ExerciseId, { best: string; why: string; control: string }>> = {
  'pure-pair': {
    best: '85.36% (signed advantage 0.7071)',
    why: 'Equal priors, |0⟩ against |+i⟩: |r0 − r1| = √2, so the ceiling is ½ + √2/4. Measuring along r0 − r1 reaches it; no axis does better.',
    control: 'Success 75%: along z, |0⟩ always gives +1 and |+i⟩ gives +1 half the time.',
  },
  'mixed-pair': {
    best: '75% (signed advantage 0.5)',
    why: 'Neither state is pure, and |r0 − r1| = 1 exactly, so the ceiling is ½ + ¼ = 0.75. Mixed states are closer together than pure ones; the bound still holds.',
    control: 'Success 70%: z sees only the z parts, 0 and −0.8.',
  },
  'tilted-prior': {
    best: '89.53% (signed advantage 0.7906)',
    why: 'With p0 = 0.75 the ceiling is ½ + ½‖0.75ρ0 − 0.25ρ1‖₁ = ½ + ½|0.75·r0 − 0.25·r1|. The best axis is no longer r0 − r1, and dropping the priors gives the wrong number.',
    control: 'Success 87.5%: z is close to the best axis here, but not on it.',
  },
  'prior-wins': {
    best: '90% (signed advantage 0.8)',
    why: 'The states are faint (|r| = 0.3) and the prior is 9 to 1. Both eigenvalues of 0.9ρ0 − 0.1ρ1 are positive, so no measurement helps: always answer 0. The worked program never measures.',
    control: 'Success 65%: measuring and trusting the outcome throws away the prior.',
  },
  identical: {
    best: '50% (signed advantage 0)',
    why: 'Both bits prepare the same state, so ρ0 − ρ1 = 0 and every measurement gives the same statistics for both. No program does better than a coin.',
    control: 'Success 50%.',
  },
};

function exercise(id: ExerciseId): StudentExercise<0 | 1> {
  const ex = EXERCISES[id];
  const e = EXPLAIN[id];
  return {
    id,
    label: ex.label,
    description: `Each game hides a bit b, with Pr[b = 0] = ${ex.p0}, and prepares one qubit: state 0 has Bloch vector [${ex.r0.join(', ')}], state 1 has [${ex.r1.join(', ')}]. Measure it once and guess b.`,
    inputHint: 'oracle.setup() returns the two Bloch vectors and the prior; oracle.measure([x, y, z]) returns +1 or −1, once.',
    apiHint,
    metric: {
      kind: 'distinguishing',
      explanation: `Success rate = right guesses ÷ games. Signed advantage = 2 × success − 1; at the best measurement it equals ‖p0ρ0 − p1ρ1‖₁, which with equal priors is the trace distance. With unequal priors, always naming the likelier state already earns |p0 − p1| of it. The 95% interval is the Wilson interval. The best possible success here: ${e.best}.`,
    },
    card: withReading('challenge', {
      construction: ex.label,
      game: 'Each game is real: a hidden bit from crypto.getRandomValues, one copy of a qubit state, and a measurement outcome sampled from the Born rule Tr(Π₊ρ) on the actual 2×2 density matrix. The states and the prior are public; the bit is not.',
      budget: `One measurement per game; setup at most ${SETUP_LIMIT} times.`,
      predict: 'Before you run: for each exercise, compute ½ + ½‖p0ρ0 − p1ρ1‖₁. Which axis reaches it, and when is measuring pointless?',
    }),
    starter,
    python: { starter: PYTHON_STARTER, apiHint: pythonApiHint },
    worked: {
      source: JS_WORKED,
      pythonSource: PYTHON_WORKED,
      title: 'Project onto the positive part of p0ρ0 − p1ρ1 (the Helstrom measurement)',
      prediction: `Success ${e.best}.`,
      explanation: e.why,
      extension: {
        source: JS_CONTROL,
        pythonSource: PYTHON_CONTROL,
        title: 'Control: always measure along z',
        prediction: e.control,
        explanation: 'The control is a fixed axis that ignores the states and the prior. It never beats the ceiling, and it reaches it only by luck of geometry.',
      },
    },
    createGame: () => createDistinguishGame(id),
  };
}

export const advantageExercises: readonly StudentExercise<0 | 1>[] = (Object.keys(EXERCISES) as ExerciseId[]).map(exercise);

export function mountAdvantageChallenge(panel: HTMLElement): void {
  mountStudentWorkspace(panel, {
    exercises: advantageExercises,
    kind: 'Distinguish',
    level: 'Advanced',
    goal: 'Distinguish two quantum states: write a Python program that picks a measurement and a guess rule — and find out that no program beats the Helstrom ceiling.',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    intro: 'A challenger flips a hidden bit and hands you one qubit prepared in state 0 or state 1. You know both states and how likely each is, and you may measure the qubit once, along any axis. Then you name the bit. Five exercises; for each, the best possible success has a formula, and your program can only meet it.',
    rules: `oracle.setup() takes no arguments, at most ${SETUP_LIMIT} times. oracle.measure([x, y, z]) takes three finite numbers, not all zero, at most once. Return 0 or 1. A second measurement, a bad axis, a malformed answer, an error or a timeout stops the whole batch.`,
    runtimeHint: 'Each game runs your program again from the start, with a new hidden bit and a new measurement outcome. Python runs in a separate worker. A game that takes longer than 4 seconds stops the worker; the next Run starts a new one.',
    traceHint: 'The record shows, for each game, the description you read, the axis you measured along and the outcome.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Before running, compute the Helstrom value ½ + ½‖p0ρ0 − p1ρ1‖₁ for each exercise, by hand or with exhibit 04.',
        'Run the starter, the worked program and the control on each exercise. Does each Wilson interval reach down to your value? Each is a nominal 95% interval for one run, so over many runs expect an occasional miss by chance.',
        'In prior-wins the worked program never measures. Explain why, from the eigenvalues of 0.9ρ0 − 0.1ρ1.',
        'Exhibit 05 gives an adversary 25 copies. Say why the one-copy ceiling you computed does not bound that experiment, and what the theorem says about the 25-copy state instead.',
      ],
      handIn: 'Hand in your Python program, your predictions, the measured success rates with their intervals, and one paragraph on what the Helstrom ceiling does and does not bound.',
      link: { href: 'https://github.com/systemslibrarian/crypto-lab-advantage-lens/blob/main/docs/attack-challenge.md', label: 'Instructor and student worksheet' },
    },
    defaultTrials: 200,
    maxTrials: 1000,
    pythonKit: { href: 'advantage-lens-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'advantage-lens-distinguishing-experiment.json',
    onMount: adaptQuickReference,
  });
}
