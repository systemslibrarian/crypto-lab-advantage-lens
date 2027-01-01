import math


def adversary(oracle) -> int:
    s = oracle.setup()
    r0, r1, p0 = s["r0"], s["r1"], s["p0"]
    p1 = 1 - p0
    # p0*rho0 - p1*rho1 = ((p0 - p1)*I + v.sigma) / 2, with v = p0*r0 - p1*r1.
    v = [p0 * a - p1 * b for a, b in zip(r0, r1)]
    length = math.sqrt(sum(x * x for x in v))
    c = p0 - p1
    # Its eigenvalues are (c + length)/2 and (c - length)/2.
    # Neither negative: no measurement beats guessing 0. Neither positive: guess 1.
    if length <= abs(c):
        return 0 if c >= 0 else 1
    # Otherwise measure along v, the positive eigenvector: +1 means state 0.
    outcome = oracle.measure([x / length for x in v])
    return 0 if outcome == 1 else 1
