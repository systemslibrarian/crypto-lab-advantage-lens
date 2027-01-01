# Advantage Lens

**Holevo–Helstrom bound · two-state discrimination**

Browser-based two-state quantum discrimination — the Holevo–Helstrom ceiling, the trace norm of real 2×2 density matrices computed two ways and a measurement axis you pick yourself side by side, with Born-rule rounds under Wilson bands, a 3,600-axis sweep, unequal priors, and 25 copies that beat the one-copy bound

## What It Is

A challenger prepares one of two qubit states, ρ0 or ρ1, and hands you one copy. You measure it once and guess which. The **Holevo–Helstrom theorem** (Watrous, *The Theory of Quantum Information*, Theorem 3.4) says no measurement of any kind guesses right with probability above **½ + ½‖p0ρ0 − p1ρ1‖₁**, and that projecting onto the positive part of p0ρ0 − p1ρ1 reaches it. With equal priors the best advantage, 2 × success − 1, is the **trace distance** ½‖ρ0 − ρ1‖₁ — the quantum version of the advantage term in IND-CPA.

Everything here is finite-dimensional, so the browser computes the **actual trace norm of actual density matrices**: every state is a 2×2 complex matrix ½(1 + xσx + yσy + zσz), the trace norm is computed from its eigenvalues (route A) and, separately, as the Euclidean distance between Bloch vectors (route B), and every measurement outcome is sampled from the Born rule Tr(Π₊ρ) with `crypto.getRandomValues`. The linear algebra is hand-rolled; it is the teaching surface, not a dependency.

What is simulated: the qubit. Outcomes are drawn from their exact probabilities, not measured on quantum hardware. **Not production cryptography — a teaching demo.** It demonstrates the definition underneath security proofs, not any cryptographic primitive.

## Exhibits

1. **Two coins** — the classical warm-up. Two biased coins, four guess rules; the best success is ½ + ½ × total variation distance. Every run is drawn with its 99.9% Wilson band.
2. **The game** — the Bloch disc as the control surface: drag the measurement axis (or use the slider), play 20 to 10,000 rounds, and watch the running rate with its band against your axis's exact value and the ceiling.
3. **The reveal** — ρ0, ρ1 and ρ0 − ρ1 as matrices, their eigenvalues, the trace norm two ways, and a 3,600-axis sweep whose maximum is the ceiling; the optimal axis runs along r0 − r1.
4. **Push it** — orthogonal states (ceiling exactly 1), identical states (every axis gives ½), an axis perpendicular to r0 − r1 (exactly ½), unequal priors (the priors stay inside the norm; the equal-prior formula is wrong), and a prior of 1.
5. **Why it matters** — the chosen-plaintext game beside this one, and the negative claim: every one-copy check passes, and 25 copies beat the one-copy ceiling. The one-copy numerical ceiling does not bound the many-copy experiment; the theorem still bounds the 25-copy state, with a higher, analytically computed ceiling.
6. **Challenge** — a Python Distinguish game: read the public description, measure your one copy along any axis, guess the bit. Five exercises, each with a Helstrom prediction.

## When to Use It

- To see that "advantage" is a number with a proof, not a feeling — and to practise computing it.
- To check intuition about measurements: why the best axis is r0 − r1, why mixed states are harder to tell apart, when priors make measuring pointless.
- Do **not** use it to judge the security of any cryptosystem, or as a model of quantum key distribution. A small advantage against one copy or one measurement is not a security proof; exhibit 05 shows why.

## Live Demo

https://systemslibrarian.github.io/crypto-lab-advantage-lens/ — pick an axis, play rounds, sweep every axis, break the edge cases, run the many-copies fixture, and write your own distinguisher in Python.

## What Can Go Wrong

- **Reading a lucky streak as a broken bound.** A running rate can sit above the ceiling — at the optimal axis it ends above it about half the time — because the ceiling bounds a probability, not the proportion one run measures. Each band is a nominal 99.9% pointwise Wilson interval, always drawn with the line (INV-1); it is not a simultaneous band, and repeated looks increase the chance of a crossing. The page says when the rate or a whole band crosses, and gives a union bound over the run's looks for how rare a band crossing should be.
- **Dropping the priors.** ½ + ¼‖ρ0 − ρ1‖₁ is only the equal-prior case; with p0 = 0.9 it gives 0.8536 where the truth is 0.9528 (INV-5).
- **Treating a one-copy bound as a general one.** With n copies of two distinct states the best success grows toward 1; identical states stay at ½ however many copies there are.
- **Averaging a majority vote over the hidden bit.** Every copy comes from the same bit, so a majority of n one-copy guesses succeeds with p0·Tail(n, q0) + p1·Tail(n, q1), where q0 and q1 are the per-copy successes under each state — not Tail(n, average success). The two agree only when q0 = q1.
- **Three or more states.** No closed form in general; the lab does not pretend otherwise.

## Real-World Usage

Trace distance is how quantum cryptography states security: a key is ε-secure when its state is within trace distance ε of an ideal one, so that no measurement tells them apart with advantage above ε. The same one-copy/many-copies distinction is why security proofs count queries and samples. This lab stops at the definition; it builds no protocol.

## How to Run Locally

```bash
npm ci
npm run dev          # http://localhost:5173/crypto-lab-advantage-lens/
npm test             # unit tests (Vitest)
npm run test:e2e:all # accessibility gate + claims suite (Playwright, builds first)
npm run test:python  # native Python kit and shared fixtures
npm run test:mutations
npm run test:student-mutations
```

## Build & Verify

- **Unit tests (Vitest): 38 tests in 5 files** — density matrices from Bloch vectors against ket forms (complex entries); the trace norm by eigenvalues against the Bloch distance on known answers and 2,000 random pairs with priors (INV-2, 1e-12); the Helstrom ceiling for equal and unequal priors (INV-5: p0 = 0.9 gives 0.952769…, not 0.853553…); the optimal projector; per-axis values (0.75 on z, exactly ½ perpendicular); identical and orthogonal edge cases; 3,600-axis disc and 20,000-axis sphere sweeps (INV-4); seeded rounds inside their bands (INV-3); the coins; the n-copy ceilings and majority voting; the outside review's regressions (a seeded optimal run whose final band lies wholly above the ceiling, the crossing counts and their pointwise wording; majority voting as p0·Tail(q0) + p1·Tail(q1) against enumeration for an asymmetric mixed pair; identical states at ½ for any n; the prior label for orthogonal states at p0 = 0.9; extreme, subnormal, zero, NaN and infinite Challenge axes); the Challenge game on a 200 × 200 tape grid, its oracle, its fail-closed paths and its shared fixtures; the reading list. Every expected value was derived outside the implementation (docs/brief.md, ACCEPTANCE CHECKS).
- **Native Python kit: 18 tests** — an independent implementation (Pauli matrices with Python complex numbers); exact success of the worked program and the control against the closed forms; a 4,000-axis sphere sweep under the ceiling; 30 of the page's games replayed tape for tape; an oracle that offers `setup` and `measure` and nothing else in a separate process; caught misuse; answers sent as on the page; async programs; the 4-second limit and the `run_game.py` command; extreme finite axes scaled as on the page, and zero, NaN, infinite and oversized-int axes refused. Passes on `python3` and Python 3.14.
- **Claims suite (Playwright): 21 tests** — six displayed-claim tests that re-derive the page from the evidence each exhibit publishes (every Wilson interval recomputed and the band drawn for every rate point, INV-1; Born probabilities by explicit complex products; eigenvalues by a Jacobi solver on the real 4×4 embedding, INV-2; an independent 7,200-axis sweep, INV-4; every push-it case including INV-5, and the prior label for orthogonal states at unequal priors; every crossing count recomputed from the published checkpoints; n-copy ceilings from explicit 2ⁿ×2ⁿ tensor products and the negative-claim fixture), the reading section, and 14 Challenge tests (the worked program against every Helstrom value, the Wilson interval, fail-closed paths, lifecycle, sharing, lazy assets and accessibility states).
- **Maintenance controls: 12 tests** on the workflow, pinning and provenance, run before every build.
- **Mutation ledgers: 39 of 39 killed** — 24 in `scripts/mutate.mjs` (route A loses |b|², route B loses y, the ceiling drops the priors, Π₊ reversed, a half-circle sweep, state 0 for both bits, a halved Wilson radius, an empty band, a halved TV distance, the n-copy exponent off by one, a backwards majority vote, both §4.1d bites, the wrong eigenvector, a success that ignores priors, a fair bit whatever the prior, an accessibility bite, and seven from the outside review: the final checkpoint left out of the crossing count, a band crossing judged by the rate, the pointwise sentence dropped, majority success from the averaged success, "the priors are equal" whenever the formulas coincide, the old negative-claim wording, and the identical-states value computed for the fixture) and 15 in `mutations/check-student-challenge.mjs` (inverted scorer, the bit ignoring the prior, both bits preparing state 0, an unnormalised axis, setup leaking the bit, a second measurement, zero and non-finite axes, an overflowing axis accepted as [0, 0, 0], a tiny nonzero axis refused, setup arguments, one setup too many, any number as a guess, sticky failure, the random source). Evidence in `mutations/observed.json` and `docs/evidence/student-challenge-mutations.json`.
- **Accessibility gate: 4 full-drive tests** — axe-core WCAG 2.1 A/AA, arithmetic and non-text contrast, reflow at 380px, scroll-region and focus oracles over every driven state in dark and light.

## Claim-to-evidence table

The full table is in [claims.md](claims.md).

## Negative claim

> The one-copy numerical ceiling does not bound the many-copy experiment: here every check of the one-copy bound passes, and twenty-five copies, each measured on its own and majority-voted, still beat it.

What it does not say: the Holevo–Helstrom theorem still applies, to the tensor-product state ρ_b⊗25, whose ceiling is higher (0.894002, computed analytically; the page does not implement that joint measurement). More copies help only when the states differ: identical states stay at ½ however many copies there are. The fixed-axis majority vote is one simple strategy, not necessarily the best one that measures the copies one at a time.

Evidence fixture (exhibit 05): |0⟩ against the pure state 22.5° away. The two trace-norm routes agree, the one-copy ceiling 0.597545 is the best of 3,600 axes, 4,000 one-copy rounds are consistent with it, and the 25-copy run stays under its own ceiling 0.894002 — **EVERY ONE-COPY CHECK PASSED — AND 25 COPIES BEAT THE ONE-COPY CEILING**: majority voting succeeds with probability 0.840097 exactly (p0·Tail(q0) + p1·Tail(q1) with q0 = q1 = 0.597545 for this symmetric pair), and the measured interval lies wholly above 0.597545.

## Notes on the brief

The brief is the owner's August design, finished in place: [docs/brief.md](docs/brief.md). Decisions: [docs/decisions.md](docs/decisions.md). Accuracy review: [docs/accuracy-findings.md](docs/accuracy-findings.md). Outside review of 2026-12-31 (findings A1–A5, what was checked and what changed): [docs/review-2026-12-31.md](docs/review-2026-12-31.md). DOI checks: [docs/doi-verification.json](docs/doi-verification.json).

## Performance

Everything runs on the main thread. 10,000 rounds take a few milliseconds; the 3,600-axis sweep is a few thousand 2×2 matrix products; the many-copies fixture samples 100,000 measurements in well under a second.

## Non-goals

Three or more states, quantum key distribution, channel discrimination, entanglement, tomography, the SDP certificate view and the Fuchs–van de Graaf overlay for mixed states (extension seams).

## Further Reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Indistinguishability.** Shafi Goldwasser and Silvio Micali, “Probabilistic Encryption,” Journal of Computer and System Sciences 28(2), 1984, pp. 270–299. [doi:10.1016/0022-0000(84)90070-9](https://doi.org/10.1016/0022-0000(84)90070-9). Two coins: Security as indistinguishability: an adversary who must tell two encryptions apart, and its advantage as the gap between its guessing behaviour in the two worlds. Two coins are the smallest such game. Why it matters: The indistinguishability definition this exhibit generalises: semantic security asks that no efficient adversary tell two encryptions apart with more than negligible advantage.
- **Detection theory.** Carl W. Helstrom, “Quantum Detection and Estimation Theory,” Journal of Statistical Physics 1(2), 1969, pp. 231–252. [doi:10.1007/BF01007479](https://doi.org/10.1007/BF01007479). The game: A review of quantum detection theory: deciding between hypotheses about a quantum system by measuring it, and choosing the measurement that makes a wrong decision least likely. The reveal: The decision between two quantum states, whose answer — a projection chosen from the two density operators and their priors — this exhibit finds by sweeping. Watrous credits the projective case to Helstrom’s 1967 paper. Challenge: The detection problem the game poses: one copy, one measurement, one decision between two known states.
- **The theorem.** John Watrous, The Theory of Quantum Information, Cambridge University Press, 2018. [doi:10.1017/9781316848142](https://doi.org/10.1017/9781316848142). The game: Density operators, measurements, and the Pauli operators from which this page builds every qubit state as ½(1 + xσx + yσy + zσz) and every measurement along an axis as a projector of the same form. The book does not use the name Bloch; the disc is that coordinate picture. The reveal: Theorem 3.4, the Holevo–Helstrom theorem: no measurement guesses better than ½ + ½‖λρ0 − (1 − λ)ρ1‖₁, and projecting onto the positive part of that operator achieves it. Section 3.5 credits Helstrom (1967) for projective measurements and Holevo (1972) for general ones. Push it: The theorem carries the priors inside the norm, ‖λρ0 − (1 − λ)ρ1‖₁; dropping them gives a different, wrong number. Its proof splits that operator into positive and negative parts, which is why a prior can outweigh any measurement. Challenge: The theorem every exercise’s prediction comes from, with the projective measurement that achieves it.
- **The band.** Edwin B. Wilson, “Probable Inference, the Law of Succession, and Statistical Inference,” Journal of the American Statistical Association 22(158), 1927, pp. 209–212. [doi:10.1080/01621459.1927.10502953](https://doi.org/10.1080/01621459.1927.10502953). The game: The score interval behind every band on the page: it stays inside 0 to 1 and is honest at small samples, where a lucky streak is still possible.
- **General measurements.** A. S. Holevo, “Statistical Decision Theory for Quantum Systems,” Journal of Multivariate Analysis 3(4), 1973, pp. 337–394. [doi:10.1016/0047-259X(73)90028-6](https://doi.org/10.1016/0047-259X(73)90028-6). The reveal: Statistical decision theory for quantum systems with general measurements: the setting in which the bound covers every strategy, not only measuring along an axis. Watrous credits the general case to Holevo’s 1972 paper.
- **Beyond two states.** Joonwoo Bae and Leong-Chuan Kwek, “Quantum State Discrimination and Its Applications,” Journal of Physics A: Mathematical and Theoretical 48(8), 2015, article 083001. [doi:10.1088/1751-8113/48/8/083001](https://doi.org/10.1088/1751-8113/48/8/083001). Push it: A review of state discrimination: optimal discrimination is generally difficult beyond two states, analytic solutions are known only in special cases, and semidefinite programming is the general numerical method — why this lab stops at two.
- **Trace distance and fidelity.** C. A. Fuchs and J. van de Graaf, “Cryptographic Distinguishability Measures for Quantum-Mechanical States,” IEEE Transactions on Information Theory 45(4), 1999, pp. 1216–1227. [doi:10.1109/18.761271](https://doi.org/10.1109/18.761271). Why it matters: Four measures of how distinguishable two quantum states are, from a cryptographer’s point of view: the probability of error, which the trace norm gives exactly, and the fidelity, which multiplies over copies, with inequalities linking them.
- **Many copies.** K. M. R. Audenaert, J. Calsamiglia, R. Muñoz-Tapia, E. Bagan, Ll. Masanes, A. Acin and F. Verstraete, “Discriminating States: The Quantum Chernoff Bound,” Physical Review Letters 98(16), 2007, article 160501. [doi:10.1103/PhysRevLett.98.160501](https://doi.org/10.1103/PhysRevLett.98.160501). Why it matters: With many copies of two distinct states the error probability falls exponentially, at a rate given by the quantum Chernoff bound — the reason the one-copy numerical ceiling does not bound the many-copy experiment.

<!-- END GENERATED FURTHER READING -->

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Hidden Bit](https://systemslibrarian.github.io/crypto-lab-hidden-bit/)
- [KDM Gate](https://systemslibrarian.github.io/crypto-lab-kdm-gate/)
- [BB84](https://systemslibrarian.github.io/crypto-lab-bb84/)
- [E91](https://systemslibrarian.github.io/crypto-lab-e91/)

<!-- END GENERATED RELATED DEMOS -->

## Challenge and Python kit

The final tab uses the shared Challenge component and self-hosted Pyodide. Your Python `adversary(oracle)` may call `oracle.setup()` for the two Bloch vectors and the prior, calls `oracle.measure([x, y, z])` at most once, and returns 0 or 1.

- **Two pure states, equal priors:** best success 85.36%.
- **Two mixed states, equal priors:** 75%.
- **Two pure states, prior 3 to 1:** 89.53%.
- **Two faint states, prior 9 to 1:** 90% — by never measuring.
- **One state, prepared for both bits:** 50%.

Download `advantage-lens-python-kit.zip` from the panel for `oracle.py`, `run_game.py`, the starter, worked solutions, shared fixtures and native tests. The contract and derivations are in [docs/attack-challenge.md](docs/attack-challenge.md).

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
