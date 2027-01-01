# NEW DEMO BRIEF — advantage-lens

Source: the owner's August 26, 2026 design conversation ("Math concepts in the book"), recovered verbatim
from that chat on 2026-12-31. The owner chose the discrimination-game direction over an SDP-certificate exhibit.
The accent and category were left open in August: assign them now against the hub catalog.

```
repo name:      crypto-lab-advantage-lens
short name:     Advantage lens
subtitle:       Holevo–Helstrom bound · two-state discrimination
one-liner:      Browser demo: two quantum states, one measurement axis you pick
                yourself, thousands of rounds to try — every axis loses to the
                same ceiling, and the ceiling is the trace distance.
concept:        The adversary's distinguishing advantage is not a vibe. It is a
                number with a proven maximum, and you can watch yourself fail to
                beat it.
primitives:     Holevo–Helstrom two-state discrimination (Watrous, "The Theory of
                Quantum Information", §3.1.1); trace norm ‖·‖₁; Bloch
                representation of qubit density operators; total variation
                distance for the classical warm-up.
--accent:       TBD — assign against neighbouring catalog cards.
favicon:        🎯   (proposal only)

in scope:
  - Two-state discrimination with arbitrary priors, qubits only.
  - Player-chosen projective measurement; empirical play against the bound.
  - Live trace-norm computation from the actual 2x2 Hermitian difference.
  - Classical warm-up (two biased coins) establishing "advantage" first.

non-goals:
  - Three or more states. No closed form exists; it becomes an SDP with no
    geometry. Say so in the exhibit; do not build it.
  - Any QKD protocol. TQI does not cover quantum cryptography and neither does
    this lab.
  - Mixed-state tomography, channel discrimination, entanglement.
  - Any claim that this demonstrates a cryptographic primitive. It demonstrates
    the definition underneath one.
```

## 1. SCOPE

Five acts on a single page.

1. Classical warm-up — two biased coins, guess which. Advantage = TV distance.
2. The game — Bloch disc, player picks the measurement axis, plays N rounds.
3. The reveal — optimal axis lies along r0 − r1; ceiling drawn and named.
4. Push it — orthogonal states, identical states, then unequal priors.
5. Why it matters — this is the advantage term in IND-CPA, generalized.

Helstrom: optimal success probability of distinguishing ρ₀, ρ₁ with priors p₀, p₁ is exactly
1/2 + ½‖p₀ρ₀ − p₁ρ₁‖₁ (equal priors: 1/2 + ¼‖ρ₀ − ρ₁‖₁), achieved by projecting onto the positive part of
p₀ρ₀ − p₁ρ₁. For a projective measurement along unit axis n on Bloch vectors r0, r1 with equal priors,
success = 1/2 + ¼|(r0 − r1)·n|.

## 2. SECURITY / CORRECTNESS INVARIANTS (invariants beat features)

- INV-1 The plotted empirical success rate must never APPEAR to exceed the ceiling. Draw the binomial
  confidence band. A lucky 20-round streak rendered as a line crossing the bound teaches the negation of the theorem.
- INV-2 Trace norm computed two independent ways — eigenvalues of the 2×2 Hermitian difference, and Euclidean
  distance between Bloch vectors — asserted equal to 1e-12 in the claims suite. No shared code path.
- INV-3 Theoretical per-axis success 1/2 + ¼|(r0 − r1)·n| must agree with the empirical rate within the
  confidence band at N ≥ 10000.
- INV-4 Ceiling = max over axes. Assert numerically by dense sweep, not by asserting the formula against itself.
- INV-5 Unequal priors use ‖p0·ρ0 − p1·ρ1‖₁, not the equal-prior form. A regression test with p0 = 0.9 must fail
  if the code drops the priors.

## 3. ARCHITECTURE

Static page. Complex 2×2 linear algebra hand-rolled (the eigendecomposition is teaching surface, not a dependency).
Randomness for the rounds per the template (crypto.getRandomValues in the shipped page; a seeded generator only
in tests). Everything is finite-dimensional, so the browser computes the ACTUAL trace norm of an ACTUAL density
matrix — state that in the README.

## 4. UI

Bloch disc as the control surface: the two states as points, the measurement axis as a draggable diameter, with a
slider/keyboard fallback. Round counter, running success rate, ceiling line always visible. Plain-language intro
before any matrix appears.

## 5. VISUAL SEMANTICS

- Ceiling line: one colour, never crossed, never animated.
- Player's axis and the optimal axis: same visual family, different weight — comparable at a glance.
- Confidence band: neutral fill, not alarm-coloured.
- No decorative motion.

## 6. EDGE CASES

- Identical states: advantage 0, ceiling 1/2, every axis optimal. Must not divide by |r0 − r1|.
- Orthogonal pure states: ceiling 1.0. Guard the display against 1.0000001.
- Axis exactly perpendicular to r0 − r1: success exactly 1/2. Show it.
- Prior of 0 or 1: the optimal strategy ignores the measurement. Allow it.
- Very small N: the band is wide. Do not hide this (INV-1).

## 7. EXTENSION SEAMS

- The SDP view (primal/dual, verifiable optimality certificate) — deferred.
- Fidelity overlay with the Fuchs–van de Graaf inequalities.

## Mechanisms to use, not reinvent

e2e/claims.spec.ts (§4.1b cross-checks; §4.1d negative-claim fixture), §4.1c mutations, the §4 a11y gate,
the §5 README sections. Do NOT introduce CLAIMS.yaml, THREAT-MODEL.md or a second-language verifier.

Category placement is unresolved: grep the hub CATEGORIES and choose; report the choice.

---

## Completed 2026-12-31 (build session)

Everything above this line is the owner's August brief, verbatim. The sections below finish it in
place, following the build guide's "Labs with no brief yet" rules (the August brief predates the
FACTS / ACCEPTANCE CHECKS / mutations / §4.1d requirements). Decisions taken while finishing it are
in `docs/decisions.md`.

### Assigned fields

| Field | Value |
|---|---|
| H1 / short name | Advantage Lens |
| Subtitle | Holevo–Helstrom bound · two-state discrimination |
| Category | **POST-QUANTUM \| ATTACKS** — the hub files its quantum labs under POST-QUANTUM (BB84: POST-QUANTUM \| KEY EXCHANGE; Shor, Grover: POST-QUANTUM \| ATTACKS) and distinguishers under ATTACKS (Hidden Bit). A catalog-session decision; recorded here as the recommendation. |
| `--accent` | dark `#f2c14e` (gold), light audit palette `#8a6100`. Live neighbours checked 2026-12-31: Hidden Bit `#e4572e`, E91 `#4dc3f7`, Quantum Link `#65e6c6`, Quantum Entropy `#6154dc`, Wiretap Channel `#6ec8f5`, KDM Gate `#88d147`, Secure Aggregation `#c58cf5`, Byzantine Broadcast `#f88199` — no gold among them. Light `#8a6100`: 3.35:1 against the bar `#0b1512`, white text on it 5.54:1. |
| Favicon | 🎯 (kept) |
| Port | 4771 |
| Level | Advanced |
| Challenge | Distinguish, Tier A (the win condition is a distinguishing result) |

### SCOPE as built (exhibits in order)

1. **Two coins** — two biased coins, four guess rules, N rounds; best success ½ + ½·TV.
2. **The game** — Bloch disc, draggable axis (slider fallback), three state presets, N rounds sampled from the Born rule; ceiling always drawn.
3. **The reveal** — ρ0, ρ1, ρ0 − ρ1 shown; eigenvalues; trace norm two ways; 3,600-axis sweep; optimal axis drawn.
4. **Push it** — orthogonal, identical, perpendicular axis, unequal priors (editable p0), prior 1; 10,000 rounds each; the three-or-more-states non-goal stated.
5. **Why it matters** — the IND-CPA game beside this one; the §4.1d fixture (one copy, then 25).
6. **Challenge** — Python Distinguish game, five exercises.

### FACTS (each verified against the source named; DOIs in `docs/doi-verification.json`)

- F1 Holevo–Helstrom: for ρ0, ρ1 and prior λ, every measurement µ has λ⟨µ(0), ρ0⟩ + (1 − λ)⟨µ(1), ρ1⟩ ≤ ½ + ½‖λρ0 − (1 − λ)ρ1‖₁, with equality for the projection onto the image of the positive part of λρ0 − (1 − λ)ρ1. Watrous, *The Theory of Quantum Information* (CUP 2018), Theorem 3.4 and eqs. (3.16)–(3.20) — read in the author's free draft. Watrous §3.5 credits Helstrom (1967) for projective measurements and Holevo (1972) for general ones; the lab cites Helstrom 1969 and Holevo 1973 as the owner asked (see `docs/accuracy-findings.md`).
- F2 Qubit: ρ = ½(1 + xσx + yσy + zσz), |r| ≤ 1; ρ0 − ρ1 = ½(r0 − r1)·σ has eigenvalues ±½|r0 − r1|, so ‖ρ0 − ρ1‖₁ = |r0 − r1|. With priors, p0ρ0 − p1ρ1 = ½((p0 − p1)1 + v·σ), v = p0·r0 − p1·r1, eigenvalues ½((p0 − p1) ± |v|), so ‖·‖₁ = max(|p0 − p1|, |v|). (Derived by hand from σ·a having eigenvalues ±|a|.)
- F3 Projective measurement along unit n: Π₊ = ½(1 + n·σ), Pr[+ | ρ] = Tr(Π₊ρ) = ½(1 + n·r). Equal priors, rule "+ means 0": success ½ + ¼ n·(r0 − r1).
- F4 Pure states: n copies of pure states are pure with overlap |⟨ψ0|ψ1⟩|ⁿ, and for pure states with equal priors the best success is ½ + ½√(1 − F), F = |⟨ψ0|ψ1⟩|². Fuchs and van de Graaf (IEEE TIT 45(4), 1999; arXiv copy in the Master Catalog, ARX-quant-ph-9712042v2) relate the error probability to the trace norm and note the fidelity's multiplicativity over copies. Audenaert et al. (PRL 98, 160501, 2007) give the asymptotic exponential decay of the n-copy error (quantum Chernoff bound).
- F5 Three or more states: optimal discrimination is generally difficult beyond two states; semidefinite programming is the general numerical method (Bae and Kwek, J. Phys. A 48, 083001, 2015, §2; catalog ARX-1707.02571v2).
- F6 Advantage as a gap between guessing behaviour in two worlds: Goldwasser and Micali, JCSS 28(2), 1984 (catalog CL18657).
- F7 Wilson score interval: Wilson, JASA 22(158), 1927.

### ACCEPTANCE CHECKS (expected values derived independently)

Derived by hand from F2–F4 and confirmed with a separate numpy script (explicit kets and Pauli sums,
`numpy.linalg.eigvalsh`, explicit 2ⁿ×2ⁿ tensor products), never from this implementation:

| Check | Expected |
|---|---|
| ‖ρ0 − ρ1‖₁, \|0⟩ vs \|+⟩ and \|0⟩ vs \|+i⟩ | √2 = 1.414213562373095 |
| orthogonal / identical / mixed pair [0, 0.6, 0] vs [0, 0, −0.8] | 2 / 0 / 1 |
| ceiling, \|0⟩ vs \|+⟩, equal priors | 0.853553390593274 |
| ceiling, p0 = 0.9 (INV-5) / dropped-prior form | 0.952769256906871 / 0.8535533905932737 |
| ceiling, p0 = 0.75 | 0.895284707521047 |
| faint pair [0,0,±0.3], p0 = 0.9 | 0.9, no measurement |
| z axis on \|0⟩, \|+⟩ / axis at 45° | 0.75 / exactly 0.5 |
| coins 0.7, 0.4 | TV 0.3, ceiling 0.65 |
| fixture F = cos²(π/16) | 0.9619397662556434 |
| fixture one-copy ceiling | 0.5975451610080642 |
| n-copy ceilings n = 1…5, 7 | 0.597545, 0.636631, 0.665748, 0.689584, 0.709974, 0.743854 |
| n = 25 ceiling (analytic, not implemented) / majority of 25 | 0.8940017744455127 / 0.8400971018346536 |
| fixture per-copy conditional successes q0, q1 (review A3) | 0.5975451610080642 each (symmetric pair) |
| majority, asymmetric pair [0,0,0.9] vs [0,0,−0.3], p0 = ½: q0, q1; n = 1, 3, 5, 25 (A3) | 0.95, 0.65; 0.8, 0.8555, 0.88183625, 0.969777543198534 (averaged form at n = 3: 0.896, wrong) |
| majority, [0.3,−0.2,0.5] vs [−0.1,0.7,0.2], p0 = 0.4, n = 3 (A3) | 0.856193896797173 |
| identical states, any n (A5) | ½ |
| orthogonal states, p0 = 0.9: ceiling / equal-prior form / label (A4) | 1 / 1 / "coincides for this pair; not generally valid" |
| seeded optimal run (seed 4218, 1,000 rounds, \|0⟩ vs \|+⟩): final 99.9% band wholly above 0.853553 (A1) | 893 of 1,000; Wilson lower end 0.8565 |
| Challenge axis [MAX_VALUE ×3] / [3, 4, 0] / [0, 0, 0] (A2) | [1/√3 ×3] / [0.6, 0.8, 0] / refused |
| Challenge best success: pure-pair, mixed-pair, tilted-prior, prior-wins, identical | 0.853553, 0.75, 0.895285, 0.9, 0.5 |
| Challenge z-axis control | 0.75, 0.70, 0.875, 0.65, 0.5 |

### Mutations (concrete patches in `scripts/mutate.mjs` and `mutations/check-student-challenge.mjs`)

Page: route A loses |b|²; route B loses y; the ceiling drops the priors; Π₊ points the wrong way;
the sweep covers half the circle; the game measures state 0 for both bits; the Wilson radius is
halved; the band is drawn empty (INV-1); the coins' TV is halved; the n-copy ceiling uses n + 1;
the majority vote is read backwards; the negative-claim text is removed; a fixture check is switched
off; the optimal axis takes the wrong eigenvector; a strategy's success ignores priors; the game's
bit ignores the prior; a contrast token is darkened (gate bite). Added after the outside review of
2026-12-31: the final checkpoint left out of the band-crossing count; a band crossing judged by the rate; the
pointwise sentence dropped; majority success from the averaged one-copy success; "the priors are equal"
whenever the formulas coincide; the old negative-claim wording; the identical-states value computed for the
fixture pair.
Challenge: inverted scorer; bit ignores prior; both bits prepare state 0; axis not normalised;
setup reveals the bit by its order; a second measurement allowed; zero axis accepted; non-finite
axis accepted; setup with arguments accepted; one setup too many; any number accepted as a guess;
sticky failure forgotten; randomness not read as drawn; (review A2) an overflowing axis accepted as
[0, 0, 0]; a tiny nonzero axis refused as zero.

### §4.1d NEGATIVE CLAIM

> The one-copy numerical ceiling does not bound the many-copy experiment: here every check of the one-copy bound passes, and twenty-five copies, each measured on its own and majority-voted, still beat it.

(Reworded after the outside review of 2026-12-31, A5. The first version said the ceiling "says nothing about
an adversary who holds many copies". The page now also states that the theorem still applies to the
tensor-product state ρ_b⊗25, with a higher ceiling, and that identical states stay at ½ however many copies.)

Fixture: exhibit 05, button "Run one copy, then twenty-five" — |0⟩ against the pure state 22.5° away.
Every enforced check green (two-route trace norm; sweep maximum; 4,000 one-copy rounds consistent
with the ceiling; the 25-copy run under its own 25-copy ceiling, which is analytic and not implemented), and the
25-copy majority-vote interval lies wholly above the one-copy ceiling. Scoped to the construction on the page: it says
nothing about any cryptosystem, and no claim is made that one copy is ever the right model.

### Review of 2026-12-31 — notes on the invariants

The outside review's findings A1–A5 and what changed are in `docs/review-2026-12-31.md`. Two notes on the
owner's August text above, which stays verbatim:

- **INV-1** asks that the rate never *appear* to exceed the ceiling. A plotted rate can and does exceed it — at
  the optimal axis it ends above the ceiling about half the time, because the ceiling bounds a probability, not
  a measured proportion. What the page enforces is the operational sense: the rate is never drawn without its
  band, each band is labelled a nominal 99.9% pointwise Wilson interval, and the page says when the rate or a
  whole band crosses, that repeated looks increase the chance of that, and how rare a band crossing should be
  (a union bound over the run's looks). It no longer says the rate "falls back".
- **The Challenge's axis** is any three finite numbers, not all zero. It is divided by its largest component
  before normalising, in the page and in the Python kit alike, so no finite input can overflow to [0, 0, 0].

