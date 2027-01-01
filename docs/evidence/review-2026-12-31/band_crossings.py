"""Independent check of review finding A1: how often a theorem-respecting run's
99.9% Wilson band sits wholly above the true success, at one look and over the
page's ~80 looks. Not the lab's code. Run with `python3 -I band_crossings.py`.

The true success is the ceiling itself (the optimal axis, |0> vs |+>, equal
priors: 0.853553...), so every crossing is chance. Part 1 is exact (binomial
sums, no sampling); part 2 simulates 200,000 runs per round count with numpy.
"""
import math
import numpy as np

Z = 3.2905267314919255
P = 0.5 + math.sqrt(2) / 4


def wilson_lo(k, n):
    p = k / n
    d = 1 + Z * Z / n
    c = p + Z * Z / (2 * n)
    r = Z * math.sqrt(p * (1 - p) / n + Z * Z / (4 * n * n))
    return max(0.0, (c - r) / d)


def checkpoints(n, k=80):
    return sorted({max(1, round(n ** (i / (k - 1)))) for i in range(k)} | {n})


def exact_above(n):
    """Pr[Wilson lower bound > P] for Binomial(n, P), summed exactly."""
    logp = lambda k: math.lgamma(n + 1) - math.lgamma(k + 1) - math.lgamma(n - k + 1) + k * math.log(P) + (n - k) * math.log(1 - P)
    return sum(math.exp(logp(k)) for k in range(n + 1) if wilson_lo(k, n) > P)


print("Part 1 — one look, exact: Pr[the band lies wholly above the true success]")
for n in (20, 100, 1000, 10000):
    print(f"  n = {n:5d}: {exact_above(n):.6f}   (nominal one-sided rate 0.000500)")

print("\nPart 2 — the page's looks, simulated (200,000 runs each, seed 20261231)")
rng = np.random.default_rng(20261231)
for n in (100, 1000, 10000):
    marks = checkpoints(n)
    runs = 200_000
    any_above = np.zeros(runs, dtype=bool)
    rate_above_any = np.zeros(runs, dtype=bool)
    final_above = None
    wins = np.zeros(runs, dtype=np.int64)
    last = 0
    for m in marks:
        wins += rng.binomial(m - last, P, size=runs)
        last = m
        lo = np.array([wilson_lo(k, m) for k in range(m + 1)])[wins]
        above = lo > P
        any_above |= above
        rate_above_any |= wins / m > P
        final_above = above
    bound = len(marks) * 0.0005
    print(f"  n = {n:5d}, {len(marks)} looks: some band wholly above {any_above.mean():.5f}; "
          f"final band above {final_above.mean():.5f}; rate above at some look {rate_above_any.mean():.3f}; "
          f"final rate above {(wins / n > P).mean():.3f}; "
          f"union bound {len(marks)} x 0.0005 = {bound:.3f}")
