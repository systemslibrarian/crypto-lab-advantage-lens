# Claims and their evidence — Advantage Lens

Every claim the page makes, how it is produced, the test that pins it, the source, and how far it can be read.

| Claim | Execution mode | Evidence (test name) | Source | Interpretation limit |
|---|---|---|---|---|
| Density matrices built from Bloch vectors equal the ket forms, complex entries included | computed | unit `the Bloch form and the ket form give the same matrices…` | Watrous 2018 (Pauli operators) | Qubits only |
| INV-2: ‖ρ0 − ρ1‖₁ by eigenvalues equals \|r0 − r1\|, and ‖p0ρ0 − p1ρ1‖₁ equals max(\|p0 − p1\|, \|p0·r0 − p1·r1\|), to 1e-12 | computed, two code paths | unit `known answers…`, `eigenvalue route and Euclidean route agree…`; claims `the reveal: the trace norm two independent ways (INV-2)…` (Jacobi on the real 4×4 embedding) | Watrous 2018, Thm 3.4 | — |
| The ceiling ½ + ½‖p0ρ0 − p1ρ1‖₁ and its projective measurement | computed | unit `known answers for equal priors…`, `the projector onto the positive part…` | Helstrom 1969; Holevo 1973; Watrous 2018 | One copy, two states |
| INV-4: no axis beats the ceiling; the best of a 3,600-axis sweep (20,000 on the sphere) meets it | computed | unit `a 3600-axis disc sweep…`, `a 20000-axis sphere sweep…`; claims (independent 7,200-axis sweep) | Watrous 2018, Thm 3.4 | Numerical, to the sweep's spacing |
| INV-5: priors stay inside the norm; p0 = 0.9 gives 0.952769…, not 0.853553… | computed | unit `INV-5…`; claims `push it: the priors stay inside the norm (INV-5)…` | Watrous 2018 | — |
| INV-1: every plotted rate carries its nominal 99.9% pointwise Wilson band; INV-3: 10,000 rounds agree with the exact per-axis value | computed + sampled | claims `the game…`, `two coins…` (band geometry and every interval recomputed) | Wilson 1927 | Sampling: each band is pointwise, for one look. Repeated looks increase the chance of a crossing; the plotted rate can end above the ceiling (the ceiling bounds a probability, not a measured proportion) |
| Crossings: the game counts rate and band crossings at every checkpoint, the last included, and states a union bound looks × 0.05% for a band crossing | computed | unit `A1 seed 4218: …` (a seeded optimal run whose final band lies wholly above the ceiling), `A1 a crossing of the rate alone…`; claims `the game…` (every count recomputed) | Wilson 1927; Armitage, McPherson and Rowe 1969 (repeated looks) | The union bound is nominal and conservative; no confidence sequence is claimed |
| Two coins: best success ½ + ½·TV | computed + sampled | unit `coins with heads 0.7 and 0.4…`; claims `two coins…` | Goldwasser and Micali 1984 | — |
| Challenge: the worked program meets the Helstrom value on all five exercises; the z-axis control meets its own closed form | computed + sampled | unit `the worked program wins exactly as predicted…` (200 × 200 tape grid); Python `test_worked_and_control_meet_their_predicted_success_exactly`; claims `the worked Python program meets the Helstrom value…` | Watrous 2018 | One copy; the description is public |
| Priors label: "the same because the priors are equal" only when p0 = ½; otherwise "coincides for this pair; not generally valid" | computed | unit `A4 orthogonal states with p0 = 0.9…`; claims `push it, review A4…` | Watrous 2018 (F2) | — |
| Majority voting over n copies succeeds with p0·Tail(n, q0) + p1·Tail(n, q1) | computed + sampled | unit `A3 an asymmetric mixed pair…` (enumerated for n = 1, 3, 5), `A3 unequal priors…`, `A3 a seeded 20000-game run…`; claims `the negative claim…` (q0, q1 by the Born rule here, every table row) | Independence given the hidden bit | Fixed-axis majority only; not the best local or adaptive strategy |
| The n-copy joint optimum ½ + ½√(1 − Fⁿ) | computed (analytic) | unit `overlap and the n-copy ceilings…`; claims `the negative claim…` (explicit 2ⁿ tensor products, n ≤ 5) | Watrous 2018, Thm 3.4 on ρ^⊗n | Analytic; the joint measurement is not implemented. Pure states only |
| Challenge axis: any three finite numbers, not all zero, become a unit axis (scaled by the largest component first); zero, NaN and ±Infinity are refused | computed | unit `A2 extreme finite axes…`, `A2 fails closed…`; Python `test_a2_…` (two tests) | — | — |
| Negative claim | computed + sampled | claims `the negative claim: every one-copy check passes and 25 copies beat the one-copy ceiling anyway` | Audenaert et al. 2007; Fuchs and van de Graaf 1999 | See below |

## Negative claim

> The one-copy numerical ceiling does not bound the many-copy experiment: here every check of the one-copy bound passes, and twenty-five copies, each measured on its own and majority-voted, still beat it.

Shown beside it: the Holevo–Helstrom theorem still applies, to the tensor-product state ρ_b⊗25, with a higher ceiling; identical states stay at ½ however many copies there are (computed on the page: 0.5000).

Fixture: exhibit 05, "Run one copy, then twenty-five". The pair is |0⟩ and the pure state 22.5° away (overlap F = cos²(π/16) ≈ 0.961940). Checks, all enforced: the trace norm two ways agree to 1e-12 ✓; the one-copy ceiling 0.597545 is the best of 3,600 axes and none exceeds it ✓; 4,000 one-copy rounds at the optimal axis are consistent with the ceiling ✓; the 25-copy run stays under the 25-copy ceiling 0.894002 (analytic; not implemented) ✓ — **EVERY ONE-COPY CHECK PASSED — AND 25 COPIES BEAT THE ONE-COPY CEILING**. Majority voting over 25 separately measured copies succeeds with probability 0.840097 exactly (p0·Tail(q0) + p1·Tail(q1), q0 = q1 for this symmetric pair); the claims suite checks that the measured 99.9% interval lies wholly above 0.597545, and recomputes the n-copy ceilings from explicit 2ⁿ-dimensional tensor products.

## Mutations

`scripts/mutate.mjs`: 24 of 24 killed (`mutations/observed.json`; M18–M24 come from the outside review of 2026-12-31, `docs/review-2026-12-31.md`). `mutations/check-student-challenge.mjs`: 15 of 15 killed (`docs/evidence/student-challenge-mutations.json`).
