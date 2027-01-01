"""Independent check of review finding A3 and the reviewer's 25-copy figures.

Not the lab's code: kets, Pauli sums and Born probabilities are built here with
mpmath at 50 digits. Run with `python3 -I many_copies_check.py`.

1. The fixture |0> vs cos(pi/16)|0> + sin(pi/16)|1>, equal priors:
   - one-copy optimum from the eigenvalues of 1/2 rho0 - 1/2 rho1 (2x2);
   - n-copy optimum (joint measurement) from explicit 2^n tensor products for
     n = 1..9 (numpy eigvalsh), and for n = 25 from the 2x2 Gram-matrix
     representation of the two n-copy kets (they span a 2-dimensional space);
   - 25-copy majority of independent optimal one-copy guesses by dynamic
     programming over vote counts (not a binomial formula).
2. Majority voting with conditional successes q0 != q1: the formula
   p0*Tail(n, q0) + p1*Tail(n, q1) against brute-force enumeration of all 2^n
   outcome strings for n = 1, 3, 5, and the averaged Tail(n, (q0+q1)/2) it replaces.
"""
import itertools
import mpmath as mp
import numpy as np

mp.mp.dps = 50
PAULI = [mp.matrix([[0, 1], [1, 0]]), mp.matrix([[0, -1j], [1j, 0]]), mp.matrix([[1, 0], [0, -1]])]
I2 = mp.eye(2)


def rho(r):
    m = I2.copy()
    for k in range(3):
        m += r[k] * PAULI[k]
    return m / 2


def born_plus(r, n):
    """Tr(P rho) with P = (I + n.sigma)/2, by explicit product."""
    m = rho(n) * rho(r)
    return mp.re(m[0, 0] + m[1, 1])


def helstrom(r0, r1, p0):
    d = p0 * rho(r0) - (1 - p0) * rho(r1)
    ev = mp.eighe(d)[0]
    return mp.mpf(1) / 2 + sum(abs(mp.re(x)) for x in ev) / 2, d


def tail_dp(n, q):
    """Pr[more than n/2 of n independent votes are right], by convolution."""
    dist = [mp.mpf(1)]
    for _ in range(n):
        nxt = [mp.mpf(0)] * (len(dist) + 1)
        for k, pk in enumerate(dist):
            nxt[k + 1] += pk * q
            nxt[k] += pk * (1 - q)
        dist = nxt
    return sum(pk for k, pk in enumerate(dist) if 2 * k > n)


def majority_enumerated(q0, q1, p0, n):
    """Sum over every string of n outcomes: the majority guess against the bit."""
    total = mp.mpf(0)
    for bit, q, prior in ((0, q0, p0), (1, q1, 1 - p0)):
        for votes in itertools.product((0, 1), repeat=n):  # 1 = this copy voted for the right bit
            pr = mp.mpf(1)
            for v in votes:
                pr *= q if v else 1 - q
            if 2 * sum(votes) > n:
                total += prior * pr
    return total


# ── 1. The fixture ──────────────────────────────────────────────────────────
th = mp.pi / 16
k0 = mp.matrix([1, 0])
k1 = mp.matrix([mp.cos(th), mp.sin(th)])
F = abs((k0.T * k1)[0]) ** 2
r0 = [0, 0, 1]
r1 = [mp.sin(2 * th), 0, mp.cos(2 * th)]  # the Bloch vector of k1: 22.5 degrees from z toward x
print("overlap F =", mp.nstr(F, 17), " cos^2(pi/16) =", mp.nstr(mp.cos(th) ** 2, 17))
one, d = helstrom(r0, r1, mp.mpf(1) / 2)
print("one-copy optimum          ", mp.nstr(one, 17))
# the optimal axis and its conditional successes
ev, vec = mp.eighe(d)
v = vec[:, 1] if mp.re(ev[1]) > 0 else vec[:, 0]
P = v * v.H
axis = [mp.re((P * PAULI[k])[0, 0] + (P * PAULI[k])[1, 1]) for k in range(3)]
q0 = born_plus(r0, axis)
q1 = 1 - born_plus(r1, axis)
print("optimal axis              ", [mp.nstr(a, 12) for a in axis], " q0 =", mp.nstr(q0, 17), " q1 =", mp.nstr(q1, 17))
print("25-copy majority (DP)     ", mp.nstr(tail_dp(25, q0) / 2 + tail_dp(25, q1) / 2, 17))

a = np.array([1.0, 0.0])
b = np.array([float(mp.cos(th)), float(mp.sin(th))])
A, B = a, b
for n in range(1, 10):
    if n > 1:
        A, B = np.kron(A, a), np.kron(B, b)
    M = 0.5 * np.outer(A, A) - 0.5 * np.outer(B, B)
    tensor = 0.5 + 0.5 * np.abs(np.linalg.eigvalsh(M)).sum()
    print(f"n = {n}: joint optimum, explicit 2^{n} tensor product {tensor:.15f}   closed form {float(0.5 + 0.5 * mp.sqrt(1 - F ** n)):.15f}")
# n = 25: the two 25-copy kets have inner product c = <k0|k1>^25 and span 2 dimensions.
c = (k0.T * k1)[0] ** 25
G = mp.matrix([[1, 0], [c, mp.sqrt(1 - c * c)]])  # rows: the two kets in an orthonormal basis of their span
M25 = (G[0, :].T * G[0, :] - G[1, :].T * G[1, :]) / 2
print("25-copy joint optimum (Gram)", mp.nstr(mp.mpf(1) / 2 + sum(abs(x) for x in mp.eigsy(M25)[0]) / 2, 17))

# ── 2. Conditional successes that differ ────────────────────────────────────
print()
for name, s0, s1, p0 in (
    ("asymmetric mixed pair [0,0,0.9] vs [0,0,-0.3], p0 = 0.5", [0, 0, mp.mpf("0.9")], [0, 0, mp.mpf("-0.3")], mp.mpf("0.5")),
    ("mixed pair [0.3,-0.2,0.5] vs [-0.1,0.7,0.2], p0 = 0.4", [mp.mpf("0.3"), mp.mpf("-0.2"), mp.mpf("0.5")], [mp.mpf("-0.1"), mp.mpf("0.7"), mp.mpf("0.2")], mp.mpf("0.4")),
    ("the fixture, p0 = 0.5", r0, r1, mp.mpf("0.5")),
):
    best, d = helstrom(s0, s1, p0)
    ev, vec = mp.eighe(d)
    v = vec[:, 1] if mp.re(ev[1]) > 0 else vec[:, 0]
    P = v * v.H
    ax = [mp.re((P * PAULI[k])[0, 0] + (P * PAULI[k])[1, 1]) for k in range(3)]
    c0 = born_plus(s0, ax)
    c1 = 1 - born_plus(s1, ax)
    print(name)
    print("  one-copy optimum", mp.nstr(best, 15), " axis", [mp.nstr(x, 12) for x in ax], " q0", mp.nstr(c0, 15), " q1", mp.nstr(c1, 15))
    for n in (1, 3, 5, 25):
        formula = p0 * tail_dp(n, c0) + (1 - p0) * tail_dp(n, c1)
        averaged = tail_dp(n, p0 * c0 + (1 - p0) * c1)
        enum = majority_enumerated(c0, c1, p0, n) if n <= 5 else None
        print(f"  n = {n:2d}: p0*Tail(q0) + p1*Tail(q1) = {mp.nstr(formula, 15)}   enumerated {mp.nstr(enum, 15) if enum is not None else '(not enumerated)'}   averaged Tail = {mp.nstr(averaged, 15)}")
