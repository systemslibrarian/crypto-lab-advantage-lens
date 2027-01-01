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
5. **Why it matters** — the chosen-plaintext game beside this one, and the negative claim: every one-copy check passes, and 25 copies beat the one-copy ceiling.
6. **Challenge** — a Python Distinguish game: read the public description, measure your one copy along any axis, guess the bit. Five exercises, each with a Helstrom prediction.

## When to Use It

- To see that "advantage" is a number with a proof, not a feeling — and to practise computing it.
- To check intuition about measurements: why the best axis is r0 − r1, why mixed states are harder to tell apart, when priors make measuring pointless.
- Do **not** use it to judge the security of any cryptosystem, or as a model of quantum key distribution. A small advantage against one copy or one measurement is not a security proof; exhibit 05 shows why.

## Live Demo

https://systemslibrarian.github.io/crypto-lab-advantage-lens/ — pick an axis, play rounds, sweep every axis, break the edge cases, run the many-copies fixture, and write your own distinguisher in Python.

## What Can Go Wrong

- **Reading a lucky streak as a broken bound.** After 20 rounds a running rate can sit above the ceiling. The band is drawn wide (99.9%) and always with the line (INV-1), and the page says when a checkpoint sits above.
- **Dropping the priors.** ½ + ¼‖ρ0 − ρ1‖₁ is only the equal-prior case; with p0 = 0.9 it gives 0.8536 where the truth is 0.9528 (INV-5).
- **Treating a one-copy bound as a general one.** With n copies the best success grows toward 1.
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

COUNTS_PLACEHOLDER

## Claim-to-evidence table

The full table is in [claims.md](claims.md).

## Negative claim

> The Helstrom ceiling bounds an adversary who holds one copy of the state. It says nothing about an adversary who holds many copies of the same state: here every check of the one-copy bound passes, and twenty-five copies, each measured on its own and majority-voted, still beat it.

Evidence fixture (exhibit 05): |0⟩ against the pure state 22.5° away. The two trace-norm routes agree, the one-copy ceiling 0.597545 is the best of 3,600 axes, 4,000 one-copy rounds are consistent with it, and the 25-copy run stays under its own ceiling 0.894002 — **EVERY ONE-COPY CHECK PASSED — AND 25 COPIES BEAT THE CEILING**: majority voting succeeds with probability 0.840097, and the measured interval lies wholly above 0.597545.

## Notes on the brief

The brief is the owner's August design, finished in place: [docs/brief.md](docs/brief.md). Decisions: [docs/decisions.md](docs/decisions.md). Accuracy review: [docs/accuracy-findings.md](docs/accuracy-findings.md). DOI checks: [docs/doi-verification.json](docs/doi-verification.json).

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
- **Many copies.** K. M. R. Audenaert, J. Calsamiglia, R. Muñoz-Tapia, E. Bagan, Ll. Masanes, A. Acin and F. Verstraete, “Discriminating States: The Quantum Chernoff Bound,” Physical Review Letters 98(16), 2007, article 160501. [doi:10.1103/PhysRevLett.98.160501](https://doi.org/10.1103/PhysRevLett.98.160501). Why it matters: With many copies the error probability falls exponentially, at a rate given by the quantum Chernoff bound — the reason a one-copy ceiling says nothing about an adversary holding many copies.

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
