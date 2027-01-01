# Decisions taken while building (2026-12-31)

Recorded instead of stopping to ask, as the build instructions require.

1. **Category and accent.** POST-QUANTUM | ATTACKS recommended (matches Shor/Grover; Hidden Bit is ATTACKS). Accent gold `#f2c14e`, light `#8a6100`, chosen against the live accents of eight neighbouring labs (docs/brief.md). The card itself is the hub session's job.
2. **"Hidden priors and states" in the Challenge.** The Challenge keeps the hidden *bit* secret and publishes the two states and the prior through `oracle.setup()` (Kerckhoffs: the scheme is public, the secret is not). Without the description no program could compute the Helstrom measurement, and the prediction for each exercise would not be a well-defined optimum. The qubit itself is hidden in the only way physics allows: one copy, one measurement.
3. **Unequal priors in a Distinguish game.** The shared component's signed advantage is 2 × success − 1. With unequal priors that equals ‖p0ρ0 − p1ρ1‖₁ at the optimum, which includes |p0 − p1| earned by the prior alone. Each exercise's metric explanation says so.
4. **Band width.** Running charts use a 99.9% Wilson band (z = 3.2905) because a running rate is looked at at ~80 checkpoints; a 95% band would visibly exclude a true ceiling often enough to read as a beaten theorem (INV-1). When a checkpoint's band does sit above the ceiling, the page says how often that happens by chance.
5. **The disc is the x–z great circle.** Real density matrices keep the geometry drawable; complex states (y components) are covered by the unit tests, the sphere sweep and the Challenge (`pure-pair` uses |+i⟩, `mixed-pair` a y component).
6. **Negative claim.** Chosen: "the one-copy Helstrom bound says nothing about many copies". It can be computed exactly (pure-state n-copy formula, checked against explicit 2ⁿ×2ⁿ tensor products) and sampled honestly (25 separately measured copies, majority vote — a strategy weaker than the optimal joint measurement, so beating the one-copy ceiling with it is conservative).
7. **Fidelity.** Used only in exhibit 05 (pure-state overlap). The Fuchs–van de Graaf inequality overlay for mixed states stays an extension seam, as the brief says.
8. **SDP certificate view.** Deferred (brief §7).
