import {
  readingEntries,
  withReadingNotes,
  type ReadingData,
  type ReadingPaper,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';
import readingList from './reading.json';

/** One record of src/reading.json, the page's Further reading list. That list is written into
 * index.html and README.md by scripts/reading-sync.mjs (npm run reading:write). */
export interface ReadingRecord {
  readonly label: string;
  readonly citation: string;
  readonly doi: string | null;
  readonly catalogId: string | null;
  readonly checkedUtc: string;
  readonly officialSource?: string;
  readonly linkLabel?: string;
  readonly noDoiReason?: string;
  readonly note: string;
}

export const READING_LIST: readonly ReadingRecord[] = readingList;

/** The Challenge card also points at papers from inside its own panel. It names each paper by its
 * DOI in the Further reading list, with the short name the card's links show. */

const GM = '10.1016/0022-0000(84)90070-9';
const HELSTROM = '10.1007/BF01007479';
const HOLEVO = '10.1016/0047-259X(73)90028-6';
const WATROUS = '10.1017/9781316848142';
const WILSON = '10.1080/01621459.1927.10502953';
const BAE = '10.1088/1751-8113/48/8/083001';
const FVDG = '10.1109/18.761271';
const AUDENAERT = '10.1103/PhysRevLett.98.160501';
const SHORT_NAMES: Readonly<Record<string, string>> = {
  [GM]: 'Goldwasser and Micali (JCSS 1984)',
  [HELSTROM]: 'Helstrom (J. Stat. Phys. 1969)',
  [WATROUS]: 'Watrous, The Theory of Quantum Information (2018)',
  [WILSON]: 'Wilson (JASA 1927)',
  [HOLEVO]: 'Holevo (J. Multivariate Anal. 1973)',
  [BAE]: 'Bae and Kwek (J. Phys. A 2015)',
  [FVDG]: 'Fuchs and van de Graaf (IEEE TIT 1999)',
  [AUDENAERT]: 'Audenaert et al. (PRL 2007)',
};

const keyOf = (record: ReadingRecord): string => record.doi ?? record.officialSource ?? '';

function paperFromList(key: string): ReadingPaper {
  const record = READING_LIST.find((entry) => keyOf(entry) === key);
  const short = SHORT_NAMES[key];
  if (!record || !short) throw new Error(`An exhibit cites ${key}, which is not in src/reading.json.`);
  return {
    ...(record.doi ? { doi: record.doi } : { url: record.officialSource }),
    cite: record.citation.replace(/\.$/, ''),
    short,
    library: record.catalogId ?? key,
    checkedUtc: record.checkedUtc,
  };
}

/** Exhibit id (an element id on the page) to the Further reading entries its panel cites, with the
 * panel's own sentence. The same sentences, each after its exhibit label, make up those entries'
 * notes in src/reading.json. */
export const EXHIBIT_NOTES = {
  'panel-coins': [
    { paper: GM, why: 'Security as indistinguishability: an adversary who must tell two encryptions apart, and its advantage as the gap between its guessing behaviour in the two worlds. Two coins are the smallest such game.' },
  ],
  'panel-game': [
    { paper: HELSTROM, why: 'A review of quantum detection theory: deciding between hypotheses about a quantum system by measuring it, and choosing the measurement that makes a wrong decision least likely.' },
    { paper: WATROUS, why: 'Density operators, measurements, and the Pauli operators from which this page builds every qubit state as ½(1 + xσx + yσy + zσz) and every measurement along an axis as a projector of the same form. The book does not use the name Bloch; the disc is that coordinate picture.' },
    { paper: WILSON, why: 'The score interval behind every band on the page: it stays inside 0 to 1 and is honest at small samples, where a lucky streak is still possible.' },
  ],
  'panel-reveal': [
    { paper: WATROUS, why: 'Theorem 3.4, the Holevo–Helstrom theorem: no measurement guesses better than ½ + ½‖λρ0 − (1 − λ)ρ1‖₁, and projecting onto the positive part of that operator achieves it. Section 3.5 credits Helstrom (1967) for projective measurements and Holevo (1972) for general ones.' },
    { paper: HELSTROM, why: 'The decision between two quantum states, whose answer — a projection chosen from the two density operators and their priors — this exhibit finds by sweeping. Watrous credits the projective case to Helstrom’s 1967 paper.' },
    { paper: HOLEVO, why: 'Statistical decision theory for quantum systems with general measurements: the setting in which the bound covers every strategy, not only measuring along an axis. Watrous credits the general case to Holevo’s 1972 paper.' },
  ],
  'panel-push': [
    { paper: WATROUS, why: 'The theorem carries the priors inside the norm, ‖λρ0 − (1 − λ)ρ1‖₁; dropping them gives a different, wrong number. Its proof splits that operator into positive and negative parts, which is why a prior can outweigh any measurement.' },
    { paper: BAE, why: 'A review of state discrimination: optimal discrimination is generally difficult beyond two states, analytic solutions are known only in special cases, and semidefinite programming is the general numerical method — why this lab stops at two.' },
  ],
  'panel-matters': [
    { paper: GM, why: 'The indistinguishability definition this exhibit generalises: semantic security asks that no efficient adversary tell two encryptions apart with more than negligible advantage.' },
    { paper: FVDG, why: 'Four measures of how distinguishable two quantum states are, from a cryptographer’s point of view: the probability of error, which the trace norm gives exactly, and the fidelity, which multiplies over copies, with inequalities linking them.' },
    { paper: AUDENAERT, why: 'With many copies of two distinct states the error probability falls exponentially, at a rate given by the quantum Chernoff bound — the reason the one-copy numerical ceiling does not bound the many-copy experiment.' },
  ],
  challenge: [
    { paper: WATROUS, why: 'The theorem every exercise’s prediction comes from, with the projective measurement that achieves it.' },
    { paper: HELSTROM, why: 'The detection problem the game poses: one copy, one measurement, one decision between two known states.' },
  ],
} as const;

/** The exhibit names that head each note in the Further reading list. */
export const EXHIBIT_LABELS: Readonly<Record<keyof typeof EXHIBIT_NOTES, string>> = {
  'panel-coins': 'Two coins',
  'panel-game': 'The game',
  'panel-reveal': 'The reveal',
  'panel-push': 'Push it',
  'panel-matters': 'Why it matters',
  challenge: 'Challenge',
};

const EXHIBIT_READING: ReadingData = {
  papers: Object.fromEntries(Object.keys(SHORT_NAMES).map((key) => [key, paperFromList(key)])),
  exhibits: EXHIBIT_NOTES,
  labels: EXHIBIT_LABELS,
};

export function withReading(id: keyof typeof EXHIBIT_NOTES, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(EXHIBIT_READING, id, card);
}

/** The papers the exhibits cite, each with its exhibit notes. */
export function readingSources() {
  return readingEntries(EXHIBIT_READING);
}
