# Claims and their evidence — Advantage Lens

Every claim the page makes, how it is produced, the test that pins it, the source, and how far it can be read.

| Claim | Execution mode | Evidence (test name) | Source | Interpretation limit |
|---|---|---|---|---|
| Density matrices built from Bloch vectors equal the ket forms, complex entries included | computed | unit `the Bloch form and the ket form give the same matrices…` | Watrous 2018 (Pauli operators) | Qubits only |
| INV-2: ‖ρ0 − ρ1‖₁ by eigenvalues equals \|r0 − r1\|, and ‖p0ρ0 − p1ρ1‖₁ equals max(\|p0 − p1\|, \|p0·r0 − p1·r1\|), to 1e-12 | computed, two code paths | unit `known answers…`, `eigenvalue route and Euclidean route agree…`; claims `the reveal: the trace norm two independent ways (INV-2)…` (Jacobi on the real 4×4 embedding) | Watrous 2018, Thm 3.4 | — |
| The ceiling ½ + ½‖p0ρ0 − p1ρ1‖₁ and its projective measurement | computed | unit `known answers for equal priors…`, `the projector onto the positive part…` | Helstrom 1969; Holevo 1973; Watrous 2018 | One copy, two states |
| INV-4: no axis beats the ceiling; the best of a 3,600-axis sweep (20,000 on the sphere) meets it | computed | unit `a 3600-axis disc sweep…`, `a 20000-axis sphere sweep…`; claims (independent 7,200-axis sweep) | Watrous 2018, Thm 3.4 | Numerical, to the sweep's spacing |
| INV-5: priors stay inside the norm; p0 = 0.9 gives 0.952769…, not 0.853553… | computed | unit `INV-5…`; claims `push it: the priors stay inside the norm (INV-5)…` | Watrous 2018 | — |
| INV-1: every plotted rate carries its 99.9% Wilson band; INV-3: 10,000 rounds agree with the exact per-axis value | computed + sampled | claims `the game…`, `two coins…` (band geometry and every interval recomputed) | Wilson 1927 | Sampling: a band misses about once in a thousand looks |
| Two coins: best success ½ + ½·TV | computed + sampled | unit `coins with heads 0.7 and 0.4…`; claims `two coins…` | Goldwasser and Micali 1984 | — |
| Challenge: the worked program meets the Helstrom value on all five exercises; the z-axis control meets its own closed form | computed + sampled | unit `the worked program wins exactly as predicted…` (200 × 200 tape grid); Python `test_worked_and_control_meet_their_predicted_success_exactly`; claims `the worked Python program meets the Helstrom value…` | Watrous 2018 | One copy; the description is public |
| Negative claim | computed + sampled | claims `the negative claim: every one-copy check passes and 25 copies beat the one-copy ceiling anyway` | Audenaert et al. 2007; Fuchs and van de Graaf 1999 | See below |

## Negative claim

> The Helstrom ceiling bounds an adversary who holds one copy of the state. It says nothing about an adversary who holds many copies of the same state: here every check of the one-copy bound passes, and twenty-five copies, each measured on its own and majority-voted, still beat it.

Fixture: exhibit 05, "Run one copy, then twenty-five". The pair is |0⟩ and the pure state 22.5° away (overlap F = cos²(π/16) ≈ 0.961940). Checks, all enforced: the trace norm two ways agree to 1e-12 ✓; the one-copy ceiling 0.597545 is the best of 3,600 axes and none exceeds it ✓; 4,000 one-copy rounds at the optimal axis are consistent with the ceiling ✓; the 25-copy run stays under the 25-copy ceiling 0.894002 ✓ — **EVERY ONE-COPY CHECK PASSED — AND 25 COPIES BEAT THE CEILING**. Majority voting over 25 separately measured copies succeeds with probability 0.840097 exactly; the claims suite checks that the measured 99.9% interval lies wholly above 0.597545, and recomputes the n-copy ceilings from explicit 2ⁿ-dimensional tensor products.

## Mutations

`scripts/mutate.mjs` and `mutations/check-student-challenge.mjs`: counts are in `mutations/observed.json` and `docs/evidence/student-challenge-mutations.json`, written by the runners.
