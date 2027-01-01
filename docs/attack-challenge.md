# Challenge: which state did the challenger prepare?

The Challenge tab and the Python kit run the same game. A challenger flips a
hidden bit b, with Pr[b = 0] = p0, and hands you one qubit prepared in state
ρ_b. You know both states and the prior. You may measure the qubit once, along
any axis, and then you name b.

## Game contract

- **One game.** The page draws 8 random bytes with one
  `crypto.getRandomValues` call, the kit with one `secrets.token_bytes` call:
  two 32-bit big-endian uniforms u1 and u2. b = 0 exactly when u1 < p0; a
  measurement gives +1 exactly when u2 < Tr(Π₊ρ_b), where Π₊ = (1 + n·σ)/2.
- **Exercises.** `pure-pair` (|0⟩ and |+i⟩, equal priors), `mixed-pair`
  (r0 = [0, 0.6, 0], r1 = [0, 0, −0.8], equal priors), `tilted-prior`
  (|0⟩ and |+⟩, p0 = 0.75), `prior-wins` (r0 = [0, 0, 0.3], r1 = [0, 0, −0.3],
  p0 = 0.9) and `identical` (one state, [0.6, 0, 0.8], for both bits).
- **Oracle.** `oracle.setup()` returns `{"r0": [x, y, z], "r1": [x, y, z],
  "p0": float}`, the public description (at most 4 calls).
  `oracle.measure([x, y, z])` measures the one copy along that axis
  (normalised by the oracle) and returns `1` or `-1`; at most one call.
- **Answer.** `0` or `1` (`True`/`False` count as 1/0). You win when it is b.
- **Fail-closed.** A second measurement, an axis that is not three finite
  numbers with nonzero length, `setup` with arguments or more than 4 times, a
  malformed answer, an exception or a time-out (4 seconds per game) stops the
  batch, and the batch gives no success rate.

The page samples from the actual 2×2 density matrices (`src/quantum/matrix.ts`);
the kit builds its own matrices from the Pauli operators with Python complex
numbers. `python/fixtures/cases.json` pins 30 of the page's games — tape,
axis, Born probability, outcome, guess and result — and the kit reproduces each.

## Predictions derived before implementation

The Holevo–Helstrom theorem (Watrous, Theorem 3.4) gives the best success
½ + ½‖p0ρ0 − p1ρ1‖₁. For qubits, p0ρ0 − p1ρ1 = ((p0 − p1)·1 + v·σ)/2 with
v = p0·r0 − p1·r1, whose eigenvalues are ((p0 − p1) ± |v|)/2, so the trace norm
is max(|p0 − p1|, |v|).

| Exercise | v | max(\|p0 − p1\|, \|v\|) | Best success | z-axis control |
|---|---|---|---|---|
| `pure-pair` | (0, −½, ½) | √2/2 | ½ + √2/4 ≈ 0.853553 | 0.75 |
| `mixed-pair` | (0, 0.3, 0.4) | 0.5 | 0.75 | 0.70 |
| `tilted-prior` | (−0.25, 0, 0.75) | √0.625 ≈ 0.790569 | ≈ 0.895285 | 0.875 |
| `prior-wins` | (0, 0, 0.3) | 0.8 (the prior) | 0.9 | 0.65 |
| `identical` | (0, 0, 0) | 0 | 0.5 | 0.5 |

The control measures along z and reads +1 as state 0: its success is
p0·(1 + z0)/2 + p1·(1 − z1)/2. In `prior-wins` both eigenvalues are positive,
so the best strategy measures nothing and always answers 0.

- **Worked program** (project onto the positive part of p0ρ0 − p1ρ1) reaches
  the best success in every row. **Control** reaches the last column.

The unit suite plays both programs through the page's challenger on a 200 × 200
grid of tapes (each success within 1/200 of the value above); the Python suite
computes their exact success with its own Born rule and runs them through the
separate-process runner.

## Negative controls and interpretation

- A broken rule ends the run and is never counted as a loss.
- With unequal priors the signed advantage 2 × success − 1 includes what the
  prior alone gives: in `prior-wins`, always answering 0 earns 0.8 of it.
- No program beats the best-success column in probability. A measured rate
  slightly above it is sampling noise, and its Wilson interval usually reaches
  down to the value — usually, not always: the interval is a nominal 95%
  interval for one run, so over many runs an occasional miss is expected by
  chance.
- These results concern one copy. Exhibit 05 shows 25 copies beating the
  one-copy ceiling: the one-copy numerical ceiling does not bound the many-copy
  experiment. The theorem still applies to the 25-copy state, with its own
  higher ceiling, and identical states stay at ½ however many copies there are.

## Further reading

- **Indistinguishability.** Goldwasser and Micali, “Probabilistic Encryption,” Journal of Computer and System Sciences, 1984. [doi:10.1016/0022-0000(84)90070-9](https://doi.org/10.1016/0022-0000(84)90070-9)
- **The band.** Wilson, “Probable Inference, the Law of Succession, and Statistical Inference,” Journal of the American Statistical Association, 1927. [doi:10.1080/01621459.1927.10502953](https://doi.org/10.1080/01621459.1927.10502953)
- **General measurements.** Holevo, “Statistical Decision Theory for Quantum Systems,” Journal of Multivariate Analysis, 1973. [doi:10.1016/0047-259X(73)90028-6](https://doi.org/10.1016/0047-259X(73)90028-6)
- **Beyond two states.** Bae and Kwek, “Quantum State Discrimination and Its Applications,” Journal of Physics A, 2015. [doi:10.1088/1751-8113/48/8/083001](https://doi.org/10.1088/1751-8113/48/8/083001)
- **Trace distance and fidelity.** Fuchs and van de Graaf, “Cryptographic Distinguishability Measures for Quantum-Mechanical States,” IEEE Transactions on Information Theory, 1999. [doi:10.1109/18.761271](https://doi.org/10.1109/18.761271)
- **Many copies.** Audenaert et al., “Discriminating States: The Quantum Chernoff Bound,” Physical Review Letters, 2007. [doi:10.1103/PhysRevLett.98.160501](https://doi.org/10.1103/PhysRevLett.98.160501)
- **Detection theory.** Helstrom, “Quantum Detection and Estimation Theory,” Journal of Statistical Physics, 1969. [doi:10.1007/BF01007479](https://doi.org/10.1007/BF01007479)
- **The theorem.** Watrous, The Theory of Quantum Information, Cambridge University Press, 2018. [doi:10.1017/9781316848142](https://doi.org/10.1017/9781316848142)
