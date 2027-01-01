# Accuracy findings — Advantage Lens (2026-12-31)

Claims checked against the sources the lab cites. Dispositions: **fixed** (wording changed before
first commit), **no change** (checked and correct), **recorded** (a limit stated rather than changed).

| # | Claim on the page | Source read | Finding | Disposition |
|---|---|---|---|---|
| A1 | Best success ½ + ½‖p0ρ0 − p1ρ1‖₁, achieved by projecting onto the positive part | Watrous, TQI, Theorem 3.4, eqs. (3.11)–(3.20) (author's draft) | Matches, including that a projective measurement attains it and that no multi-outcome strategy does better (text after eq. 3.20). | no change |
| A2 | Attribution "Holevo–Helstrom" | Watrous §3.5 | Watrous credits Helstrom (1967, Information and Control) for projective measurements and Holevo (1972) for general ones. The owner asked for Helstrom 1969 (J. Stat. Phys., a review) and Holevo 1973 (J. Multivariate Anal.); both DOIs verified. Notes for those two entries name Watrous's attribution rather than claiming the 1969/1973 papers are the originals. | fixed (notes reworded) |
| A3 | "Watrous: the Bloch representation" | TQI full text search | TQI uses the Pauli operators but never the name "Bloch". The Watrous note now says the book builds states from the Pauli operators and that the disc is that coordinate picture. | fixed |
| A4 | Helstrom 1969 note content | Not read (paywalled; no OpenAlex abstract) | Note limited to "a review of quantum detection theory" and the problem it poses; no section-level claim. | recorded |
| A5 | "Beyond two states: no closed form in general; SDP" | Bae and Kwek 2015, §1–2 (arXiv 1707.02571) | "Optimal quantum state discrimination is generally difficult apart from the case of two-state discrimination"; "analytical solution … is only known in some specific cases"; SDP as the general numerical method. Page wording says "in general no closed form", matching. | no change |
| A6 | n copies: error falls exponentially (quantum Chernoff bound) | Audenaert et al. 2007 (arXiv quant-ph/0610027), abstract and intro | Matches: asymptotically many copies, minimal error exponent identified. The page's n = 25 numbers come from the exact pure-state formula, not from the asymptotic bound. | no change |
| A7 | Trace norm gives the error probability exactly; fidelity multiplies over copies | Fuchs and van de Graaf 1999 (arXiv), Definitions 3–4, eq. for P_E, and the overlap/B discussion | Matches (P_E expressed through the trace norm; B multiplicative over tensor products). | no change |
| A8 | Goldwasser and Micali: advantage as a gap between two worlds | GM 1984 polynomial security (definition via the difference of output probabilities) | Matches in substance; the page says "indistinguishability … advantage as the gap", modern wording for their definition. | no change |
| A9 | "The ceiling is the trace distance" (one-liner) | Watrous Thm 3.4 with λ = ½ | With equal priors the best signed advantage 2P − 1 = ½‖ρ0 − ρ1‖₁, the trace distance. The one-liner is about equal priors; exhibit 04 states the prior form. | no change |
| A10 | Wilson interval as the band | Wilson 1927 | The page uses the score interval at z = 3.2905 (99.9%) for running charts and the shared component's 95% for the Challenge; both are labelled. | no change |

No finding required a change to pinned vectors, KATs or tested headline claims.
